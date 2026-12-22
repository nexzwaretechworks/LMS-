import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { filePath, readPdf, removeFile, store } from '../files';
import { Fail, STAFF, audit, body, id, limit, notFound, route, slowRoute, type User } from '../http';
import { indexResource } from '../lumi';
import { QuestionInput } from '../questions';
import { chapterForStaff, teachingOf } from '../scope';
import { hashPassword, temporaryPassword } from '../security';

export const teach = Router();

const mySubjects = async (db: Db, user: User) => [...new Set((await teachingOf(db, user)).map((t) => t.subject_id))];

teach.get('/teach/me', route(STAFF, async ({ user, db }) => {
  const scope = await teachingOf(db, user);
  const subjects = [...new Set(scope.map((t) => t.subject_id))];
  return {
    teaching: scope,
    chapters: await db.all('select id, subject_id, n, title from chapters where subject_id = any($1::uuid[]) order by n', [subjects]),
    counts: await db.one(
      `select
         (select count(*) from submissions s join assignments a on a.id = s.assignment_id join unnest($1::uuid[], $2::uuid[]) x(c, b) on x.c = a.class_id and x.b = a.subject_id where s.status = 'submitted')::int as submissions,
         (select count(*) from questions q join chapters c on c.id = q.chapter_id where c.subject_id = any($3::uuid[]) and q.status = 'review' and q.created_by is distinct from $4)::int as review,
         (select count(*) from resources r join chapters c on c.id = r.chapter_id where c.subject_id = any($3::uuid[]) and r.status = 'review' and r.created_by is distinct from $4)::int as materials,
         (select count(distinct a.id) from attempts a join exams e on e.id = a.exam_id join users u on u.id = a.user_id join unnest($1::uuid[], $2::uuid[]) x(c, b) on x.c = u.class_id and x.b = e.subject_id where a.status = 'marking')::int as marking,
         (select count(*) from lumi_questions l join users u on u.id = l.user_id where l.replied_at is null and case when l.kind = 'wellbeing' then $5 else exists (select 1 from unnest($1::uuid[], $2::uuid[]) x(c, b) where x.c = u.class_id and (l.subject_id is null or x.b = l.subject_id)) end)::int as lumi`,
      [scope.map((t) => t.class_id), scope.map((t) => t.subject_id), subjects, user.id, user.wellbeingLead]),
  };
}));

teach.post('/teach/students/:id/reset-password', route(STAFF, async ({ req, user, db }) => {
  await limit(`staff-reset:${user.id}`, 60, 3600);
  const s = await db.one(`select id, class_id from users where id = $1 and role = 'student'`, [id(req)]);
  if (!s || !(await teachingOf(db, user)).some((t) => t.class_id === s.class_id)) throw notFound();
  const password = temporaryPassword();
  await db.one('update users set password_hash = $2, must_change = true where id = $1', [s.id, await hashPassword(password)]);
  await db.one('delete from sessions where user_id = $1', [s.id]);
  await audit(db, user.id, 'password.reset_by_staff', s.id);
  return { password };
}));

// ---- Approval, shared by questions and materials ----
const Review = z.object({ action: z.enum(['send', 'approve', 'return', 'withdraw']), note: z.string().trim().max(1000).default('') });
function nextStatus(user: User, x: { status: string; created_by: string | null }, b: z.infer<typeof Review>) {
  const stale = new Fail(409, 'This has already changed. Refresh the page.', 'stale');
  if (b.action === 'send') { if (x.status !== 'draft') throw stale; return 'review'; }
  if (b.action === 'withdraw') { if (x.status === 'withdrawn') throw stale; return 'withdrawn'; }
  if (x.status !== 'review') throw stale;
  if (b.action === 'approve' && x.created_by === user.id) throw new Fail(403, 'Another teacher must approve your work.', 'own_work');
  if (b.action === 'return' && !b.note) throw new Fail(400, 'Say what needs to change.', 'invalid');
  return b.action === 'approve' ? 'approved' : 'draft';
}

// ---- Question bank ----
const bank = (db: Db, subjects: string[], only: string | null = null) => db.all(
  `select q.id, q.type, q.category, q.difficulty, q.marks, q.body, q.use_in, q.status, q.review_note, q.version, q.created_by, u.name as author, q.core_position is not null as core,
     c.id as chapter_id, c.n, c.title as chapter, s.id as subject_id, s.name as subject, s.grade,
     (select count(*) from exam_questions x join exams e on e.id = x.exam_id where x.question_id = q.id)::int as exams
   from questions q join chapters c on c.id = q.chapter_id join subjects s on s.id = c.subject_id left join users u on u.id = q.created_by
   where s.id = any($1::uuid[]) and ($2::uuid is null or q.id = $2) order by s.grade, s.position, c.n, q.core_position nulls last, q.created_at`, [subjects, only]);
const oneQuestion = async (db: Db, user: User, qid: string) => {
  await db.one('select 1 from questions where id = $1 for update', [qid]);
  const [q] = await bank(db, await mySubjects(db, user), qid);
  if (!q) throw notFound();
  return q;
};
const twin = async (db: Db, chapter: string, text: string, not: string | null) => {
  if (await db.one(`select 1 as ok from questions where chapter_id = $1 and lower(body->>'text') = lower($2) and status <> 'withdrawn' and id is distinct from $3`, [chapter, text, not])) throw new Fail(409, 'This chapter already has a question with the same words.', 'duplicate');
};

teach.get('/teach/questions', route(STAFF, async ({ user, db }) => (await bank(db, await mySubjects(db, user))).map(({ created_by, ...q }) => ({ ...q, mine: created_by === user.id }))));
teach.post('/teach/questions', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, QuestionInput);
  await chapterForStaff(db, user, b.chapterId);
  await twin(db, b.chapterId, b.body.text, null);
  const q = (await db.one('insert into questions (chapter_id, type, category, difficulty, marks, use_in, body, created_by) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id', [b.chapterId, b.type, b.category, b.difficulty, b.marks, b.useIn, JSON.stringify(b.body), user.id]))!;
  await audit(db, user.id, 'question.created', q.id);
  return q;
}));
/** A changed question goes back to draft and needs approval again. Published exams keep their own copy. */
teach.put('/teach/questions/:id', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, QuestionInput);
  const q = await oneQuestion(db, user, id(req));
  await chapterForStaff(db, user, b.chapterId);
  await twin(db, b.chapterId, b.body.text, q.id);
  if (q.core && (b.chapterId !== q.chapter_id || b.type === 'written' || b.useIn === 'exam')) throw new Fail(409, 'This question is part of the chapter’s practice step. It must stay in this chapter as an auto-marked practice question.', 'core');
  await db.one(
    `update questions set chapter_id = $2, type = $3, category = $4, difficulty = $5, marks = $6, use_in = $7, body = $8, status = 'draft', review_note = null, version = version + 1, created_by = $9, updated_at = now() where id = $1`,
    [q.id, b.chapterId, b.type, b.category, b.difficulty, b.marks, b.useIn, JSON.stringify(b.body), user.id]);
  await audit(db, user.id, 'question.changed', q.id, { version: q.version + 1 });
}));
teach.post('/teach/questions/:id/review', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, Review);
  const q = await oneQuestion(db, user, id(req));
  const status = nextStatus(user, q as any, b);
  await db.one(`update questions set status = $2, review_note = $3, reviewed_by = case when $2 = 'approved' then $4::uuid else reviewed_by end, updated_at = now() where id = $1`, [q.id, status, b.note || null, user.id]);
  await audit(db, user.id, `question.${b.action}`, q.id);
}));

// ---- Learning materials (PDFs and videos) ----
teach.get('/teach/materials', route(STAFF, async ({ user, db }) => db.all(
  `select r.id, r.kind, r.title, r.units, r.status, r.file_id, r.created_by is not distinct from $2 as mine, u.name as author, c.id as chapter_id, c.n, c.title as chapter, c.subject_id, s.name as subject, s.grade, f.scan
   from resources r join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id left join users u on u.id = r.created_by left join files f on f.id = r.file_id
   where s.id = any($1::uuid[]) order by r.status = 'review' desc, s.grade, s.position, c.n, r.position, r.created_at`, [await mySubjects(db, user), user.id])));
teach.post('/teach/materials', slowRoute(STAFF, async ({ req, user, tx }) => {
  const q = z.object({ chapter: z.uuid('Choose a chapter.'), title: z.string().trim().min(3, 'Write a title.').max(200), seconds: z.coerce.number().int().min(1).max(6 * 3600).optional() }).safeParse(req.query);
  if (!q.success) throw new Fail(400, q.error.issues[0].message, 'invalid');
  await limit(`upload:${user.id}`, 40, 600);
  await tx((db) => chapterForStaff(db, user, q.data.chapter));
  const f = await store(req, user.tenantId, ['pdf', 'video'], 500);
  try {
    if (f.kind === 'pdf' && f.size > 50 * 1024 * 1024) throw new Fail(413, 'That PDF is too large. Choose one under 50 MB.', 'too_large');
    const pages = f.kind === 'pdf' ? await readPdf(filePath(user.tenantId, f.id)) : null;
    const units = pages ? pages.length : q.data.seconds;
    if (!units) throw new Fail(400, 'We could not read the length of that video.', 'invalid');
    return await tx(async (db) => {
      await db.one(`insert into files (id, owner_id, purpose, name, mime, size, sha256, scan) values ($1, $2, 'resource', $3, $4, $5, $6, $7)`, [f.id, user.id, f.name, f.mime, f.size, f.sha256, f.scan]);
      const r = (await db.one(`insert into resources (chapter_id, kind, title, content, file_id, units, status, created_by) values ($1, $2, $3, $4, $5, $6, 'review', $7) returning id`, [q.data.chapter, f.kind, q.data.title, JSON.stringify(pages ? { pages } : {}), f.id, units, user.id]))!;
      await audit(db, user.id, 'material.uploaded', r.id);
      return r;
    });
  } catch (e) { await removeFile(user.tenantId, f.id); throw e; }
}));
teach.post('/teach/materials/:id/review', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, Review);
  const r = await db.one('select * from resources where id = $1 for update', [id(req)]);
  if (!r) throw notFound();
  await chapterForStaff(db, user, r.chapter_id);
  await db.one('update resources set status = $2, reviewed_by = $3 where id = $1', [r.id, nextStatus(user, r as any, b), user.id]);
  await indexResource(db, r.id);
  await audit(db, user.id, `material.${b.action}`, r.id);
}));
