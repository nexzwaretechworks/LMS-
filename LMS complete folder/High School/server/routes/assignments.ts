import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { removeFile, store } from '../files';
import { Fail, STAFF, STUDENT, audit, body, id, limit, notFound, route, slowRoute, type User } from '../http';
import { logActivity } from '../learning';
import { classStudents, dateText, notify } from '../notify';
import { canTeach, teachingOf } from '../scope';

export const assignments = Router();
const MAX_FILES = 5, MAX_MB = 10;

const FILES = `(select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'size', f.size, 'scan', f.scan) order by f.created_at), '[]') from submission_files x join files f on f.id = x.file_id where x.submission_id = s.id)`;

export async function assignmentsFor(db: Db, user: User, only?: string) {
  return db.all(
    `select a.id, a.title, a.icon, a.brief, a.marks, a.due_at as due, b.code as subject, b.name as subject_name, t.name as teacher,
       coalesce(s.status, 'todo') as status, s.body, s.submitted_at, s.late, s.updated_at as saved_at, s.marks as score, s.feedback, s.marked_at, m.name as marked_by,
       case when s.id is null then '[]'::jsonb else ${FILES} end as files
     from assignments a join subjects b on b.id = a.subject_id left join users t on t.id = a.created_by
     left join submissions s on s.assignment_id = a.id and s.user_id = $1 left join users m on m.id = s.marked_by
     where a.class_id = $2 and ($3::uuid is null or a.id = $3) order by (coalesce(s.status, 'todo') in ('submitted', 'graded')), a.due_at`, [user.id, user.classId, only ?? null]);
}
const mine = async (db: Db, user: User, aid: string) => {
  const [a] = await assignmentsFor(db, user, aid);
  if (!a) throw notFound();
  return a;
};
/** The student's draft, created when first needed and locked while it changes. */
async function draft(db: Db, user: User, aid: string) {
  await mine(db, user, aid);
  await db.one('insert into submissions (assignment_id, user_id) values ($1, $2) on conflict do nothing', [aid, user.id]);
  const s = (await db.one('select * from submissions where assignment_id = $1 and user_id = $2 for update', [aid, user.id]))!;
  if (s.status === 'submitted' || s.status === 'graded') throw new Fail(409, 'You have already submitted this assignment.', 'submitted');
  return s;
}
const Text = z.object({ body: z.string().max(50_000, 'That answer is too long. Attach it as a file.') });

assignments.put('/assignments/:id/draft', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, Text);
  const s = await draft(db, user, id(req));
  return db.one('update submissions set body = $2, updated_at = now() where id = $1 returning updated_at as saved_at', [s.id, b.body]);
}));

assignments.post('/assignments/:id/files', slowRoute(STUDENT, async ({ req, user, tx }) => {
  const aid = id(req);
  await limit(`upload:${user.id}`, 40, 600);
  await tx((db) => draft(db, user, aid));
  const f = await store(req, user.tenantId, ['pdf', 'docx', 'image'], MAX_MB);
  try {
    return await tx(async (db) => {
      const s = await draft(db, user, aid);
      const n = (await db.one('select count(*)::int as n from submission_files where submission_id = $1', [s.id]))!.n;
      if (n >= MAX_FILES) throw new Fail(409, `You can attach up to ${MAX_FILES} files.`, 'too_many_files');
      await db.one(`insert into files (id, owner_id, purpose, name, mime, size, sha256, scan) values ($1, $2, 'submission', $3, $4, $5, $6, $7)`, [f.id, user.id, f.name, f.mime, f.size, f.sha256, f.scan]);
      await db.one('insert into submission_files (submission_id, file_id) values ($1, $2)', [s.id, f.id]);
      await db.one('update submissions set updated_at = now() where id = $1', [s.id]);
      return { id: f.id, name: f.name, size: f.size, scan: f.scan };
    });
  } catch (e) { await removeFile(user.tenantId, f.id); throw e; }
}));
assignments.delete('/assignments/:id/files/:file', slowRoute(STUDENT, async ({ req, user, tx }) => {
  const fid = id(req, 'file');
  await tx(async (db) => {
    const s = await draft(db, user, id(req));
    const gone = await db.one('delete from files f using submission_files x where x.file_id = f.id and x.submission_id = $1 and f.id = $2 returning f.id', [s.id, fid]);
    if (!gone) throw notFound();
  });
  await removeFile(user.tenantId, fid);
}));

assignments.post('/assignments/:id/submit', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, Text);
  const aid = id(req);
  const s = await draft(db, user, aid);
  const n = (await db.one('select count(*)::int as n from submission_files where submission_id = $1', [s.id]))!.n;
  if (!b.body.trim() && !n) throw new Fail(400, 'Write an answer or attach a file first.', 'empty');
  const a = await mine(db, user, aid);
  await db.one(`update submissions set body = $2, status = 'submitted', submitted_at = now(), updated_at = now(), late = now() > $3 where id = $1`, [s.id, b.body.trim(), a.due]);
  await logActivity(db, user, { kind: 'assignment', title: `Submitted ${a.title}`, place: a.subject_name, result: new Date() > a.due ? 'Late' : 'On time', key: `assignment:${aid}` });
  const t = (await db.one('select created_by from assignments where id = $1', [aid]))!.created_by;
  if (t) await notify(db, [t], { type: 'assignment', title: `${user.name} submitted an assignment`, body: a.title, link: `/teach/assignments/${aid}`, key: `submitted:${s.id}:${Date.now()}` });
}));

// ---- Teachers ----
const forStaff = async (db: Db, user: User, aid: string) => {
  const a = await db.one('select a.*, c.grade, c.section, b.name as subject from assignments a join classes c on c.id = a.class_id join subjects b on b.id = a.subject_id where a.id = $1', [aid]);
  if (!a) throw notFound();
  await canTeach(db, user, a.class_id, a.subject_id);
  return a;
};
assignments.get('/teach/assignments', route(STAFF, async ({ user, db }) => {
  const scope = await teachingOf(db, user);
  return db.all(
    `select a.id, a.title, a.due_at as due, a.marks, c.grade, c.section, b.name as subject, count(u.id)::int as students,
       count(s.id) filter (where s.status = 'submitted')::int as to_mark, count(s.id) filter (where s.status = 'graded')::int as graded
     from assignments a join classes c on c.id = a.class_id join subjects b on b.id = a.subject_id
     join unnest($1::uuid[], $2::uuid[]) x(class_id, subject_id) on x.class_id = a.class_id and x.subject_id = a.subject_id
     left join users u on u.class_id = a.class_id and u.role = 'student' and u.active left join submissions s on s.assignment_id = a.id and s.user_id = u.id
     group by a.id, c.id, b.id order by a.due_at desc`, [scope.map((t) => t.class_id), scope.map((t) => t.subject_id)]);
}));
const Input = z.object({
  classId: z.uuid('Choose a class.'), subjectId: z.uuid('Choose a subject.'), title: z.string().trim().min(3, 'Write a title.').max(200), icon: z.enum(['sheet', 'clipboard', 'essay', 'map']),
  brief: z.array(z.string().trim().min(1).max(1000)).min(1, 'Write the instructions.').max(30), marks: z.number().int().min(1, 'Marks must be 1 or more.').max(500), due: z.coerce.date('Choose a due date and time.'),
});
assignments.post('/teach/assignments', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, Input);
  await canTeach(db, user, b.classId, b.subjectId);
  if (b.due < new Date()) throw new Fail(400, 'Choose a due date in the future.', 'invalid');
  const a = (await db.one('insert into assignments (class_id, subject_id, title, icon, brief, marks, due_at, created_by) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id', [b.classId, b.subjectId, b.title, b.icon, JSON.stringify(b.brief), b.marks, b.due, user.id]))!;
  await notify(db, await classStudents(db, [b.classId]), { type: 'assignment', title: 'New assignment', body: `${b.title}, due ${dateText(b.due, user.timezone)}`, link: `/assignments/${a.id}`, key: `assignment:${a.id}` });
  await audit(db, user.id, 'assignment.created', a.id);
  return a;
}));
assignments.get('/teach/assignments/:id', route(STAFF, async ({ req, user, db }) => {
  const a = await forStaff(db, user, id(req));
  const students = await db.all(
    `select u.id as student_id, u.name, u.roll_no, s.id, s.submitted_at, s.late, s.marks, s.feedback, case when s.status = 'draft' then null else s.status end as status,
       case when s.status in ('submitted', 'graded') then s.body end as body, case when s.status in ('submitted', 'graded') then ${FILES} else '[]'::jsonb end as files
     from users u left join submissions s on s.user_id = u.id and s.assignment_id = $1 where u.class_id = $2 and u.role = 'student' and u.active order by s.submitted_at nulls last, u.name`, [a.id, a.class_id]);
  return { id: a.id, title: a.title, marks: a.marks, due: a.due_at, brief: a.brief, grade: a.grade, section: a.section, subject: a.subject, students };
}));
assignments.put('/teach/submissions/:id', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ action: z.enum(['grade', 'return']), marks: z.number().min(0, 'Marks cannot be below 0.').optional(), feedback: z.string().trim().max(4000) }));
  const s = await db.one('select * from submissions where id = $1 for update', [id(req)]);
  if (!s) throw notFound();
  const a = await forStaff(db, user, s.assignment_id);
  if (s.status !== 'submitted' && s.status !== 'graded') throw new Fail(409, 'The student has not submitted this yet.', 'not_submitted');
  const link = `/assignments/${a.id}`;
  if (b.action === 'return') {
    if (!b.feedback) throw new Fail(400, 'Tell the student what to change.', 'invalid');
    await db.one(`update submissions set status = 'returned', feedback = $2, marks = null, marked_by = $3, marked_at = now() where id = $1`, [s.id, b.feedback, user.id]);
    await notify(db, [s.user_id], { type: 'result', title: 'Assignment returned for changes', body: a.title, link, key: `returned:${s.id}:${Date.now()}` });
  } else {
    if (b.marks === undefined) throw new Fail(400, 'Enter the marks.', 'invalid');
    if (b.marks > a.marks) throw new Fail(400, `This assignment is out of ${a.marks}.`, 'invalid');
    await db.one(`update submissions set status = 'graded', marks = $2, feedback = $3, marked_by = $4, marked_at = now() where id = $1`, [s.id, b.marks, b.feedback, user.id]);
    await notify(db, [s.user_id], { type: 'result', title: `Assignment graded: ${b.marks}/${a.marks}`, body: a.title, link, key: `graded:${s.id}:${Date.now()}` });
  }
  await audit(db, user.id, `submission.${b.action}`, s.id, { marks: b.marks, before: s.marks });
}));
assignments.post('/teach/assignments/:id/remind', route(STAFF, async ({ req, user, db }) => {
  const a = await forStaff(db, user, id(req));
  const missing = (await db.all(`select u.id from users u left join submissions s on s.user_id = u.id and s.assignment_id = $1 where u.class_id = $2 and u.role = 'student' and u.active and coalesce(s.status, 'draft') in ('draft', 'returned')`, [a.id, a.class_id])).map((u) => u.id);
  await notify(db, missing, { type: 'assignment', title: 'Your teacher is waiting for your work', body: a.title, link: `/assignments/${a.id}`, key: `nudge:${a.id}:${new Date().toISOString().slice(0, 10)}` });
  return { count: missing.length };
}));
