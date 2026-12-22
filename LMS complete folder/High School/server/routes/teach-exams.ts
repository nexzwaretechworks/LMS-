import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { Fail, STAFF, audit, body, id, notFound, route, type User } from '../http';
import { classStudents, dateText, notify } from '../notify';
import { canTeach, canTeachSubject, chapterForStaff, teachingOf } from '../scope';
import { afterRelease, attemptReview, settle } from './exams';

export const teachExams = Router();

const examFor = async (db: Db, user: User, eid: string, lock = false) => {
  const e = await db.one(
    `select e.*, s.name as subject, s.grade, (select coalesce(array_agg(class_id::text), '{}') from exam_classes where exam_id = e.id) as classes, (select count(*) from attempts where exam_id = e.id)::int as attempts
     from exams e join subjects s on s.id = e.subject_id where e.id = $1 ${lock ? 'for update of e' : ''}`, [eid]);
  if (!e) throw notFound();
  await canTeachSubject(db, user, e.subject_id);
  return e;
};
/** Classes whose students this teacher may see for the subject. */
const myClasses = async (db: Db, user: User, subjectId: string) => (await teachingOf(db, user)).filter((t) => t.subject_id === subjectId).map((t) => t.class_id);

teachExams.get('/teach/exams', route(STAFF, async ({ user, db }) => {
  const subjects = [...new Set((await teachingOf(db, user)).map((t) => t.subject_id))];
  return db.all(
    `select e.id, e.kind, e.title, e.status, e.opens_at, e.closes_at, e.minutes, e.release, e.released_at, s.name as subject, s.grade, c.n,
       (select string_agg(k.grade || '-' || k.section, ', ' order by k.section) from exam_classes x join classes k on k.id = x.class_id where x.exam_id = e.id) as classes,
       (select count(*) from exam_questions where exam_id = e.id)::int as questions, (select coalesce(sum(marks), 0) from exam_questions where exam_id = e.id)::int as marks,
       (select count(*) from attempts where exam_id = e.id and status <> 'in_progress')::int as submitted, (select count(*) from attempts where exam_id = e.id and status = 'marking')::int as to_mark
     from exams e join subjects s on s.id = e.subject_id left join chapters c on c.id = e.chapter_id where s.id = any($1::uuid[]) and e.status <> 'withdrawn' order by e.kind desc, e.created_at desc`, [subjects]);
}));

const ExamInput = z.object({
  kind: z.enum(['exam', 'chapter_test']), title: z.string().trim().min(3, 'Write a title.').max(200), subjectId: z.uuid('Choose a subject.'), chapterId: z.uuid().nullable(), instructions: z.string().trim().max(4000),
  opens: z.coerce.date('Choose when the exam opens.').nullable(), closes: z.coerce.date('Choose when the exam closes.').nullable(),
  minutes: z.number().int().min(1, 'Set the time allowed.').max(300, 'An exam can be up to 300 minutes.'), attempts: z.number().int().min(0).max(20), passMark: z.number().int().min(0).max(100),
  shuffle: z.boolean(), release: z.enum(['auto', 'manual']), certificate: z.boolean(), classes: z.array(z.uuid()).max(50), questions: z.array(z.object({ id: z.uuid(), marks: z.number().int().min(1).max(50) })).max(300),
});
async function save(db: Db, user: User, b: z.infer<typeof ExamInput>, eid: string | null) {
  await canTeachSubject(db, user, b.subjectId);
  for (const c of b.classes) await canTeach(db, user, c, b.subjectId);
  if (b.opens && b.closes && b.closes <= b.opens) throw new Fail(400, 'The exam must close after it opens.', 'invalid');
  if (b.kind === 'chapter_test' && !b.chapterId) throw new Fail(400, 'Choose the chapter for this test.', 'invalid');
  if (b.chapterId && (await chapterForStaff(db, user, b.chapterId)).subject_id !== b.subjectId) throw new Fail(400, 'That chapter belongs to another subject.', 'invalid');
  const ok = await db.all(`select q.id from questions q join chapters c on c.id = q.chapter_id where q.id = any($1::uuid[]) and c.subject_id = $2 and q.status = 'approved' and q.use_in in ('exam', 'both')`, [b.questions.map((q) => q.id), b.subjectId]);
  if (ok.length !== b.questions.length) throw new Fail(400, 'Use each approved exam question from this subject only once.', 'invalid');
  const v = [b.kind, b.title, b.subjectId, b.chapterId, b.instructions, b.opens, b.closes, b.minutes, b.attempts, b.passMark, b.shuffle, b.release, b.certificate];
  const e = (eid
    ? await db.one('update exams set kind = $2, title = $3, subject_id = $4, chapter_id = $5, instructions = $6, opens_at = $7, closes_at = $8, minutes = $9, attempts_allowed = $10, pass_mark = $11, shuffle = $12, release = $13, certificate = $14 where id = $1 returning id', [eid, ...v])
    : await db.one('insert into exams (kind, title, subject_id, chapter_id, instructions, opens_at, closes_at, minutes, attempts_allowed, pass_mark, shuffle, release, certificate, created_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id', [...v, user.id]))!;
  await db.one('delete from exam_classes where exam_id = $1', [e.id]);
  await db.one('delete from exam_questions where exam_id = $1', [e.id]);
  await db.one('insert into exam_classes (exam_id, class_id) select $1, unnest($2::uuid[])', [e.id, [...new Set(b.classes)]]);
  await db.one('insert into exam_questions (exam_id, question_id, marks, position) select $1, q, m, n from unnest($2::uuid[], $3::int[]) with ordinality x(q, m, n)', [e.id, b.questions.map((q) => q.id), b.questions.map((q) => q.marks)]);
  return e;
}
teachExams.post('/teach/exams', route(STAFF, async ({ req, user, db }) => save(db, user, body(req, ExamInput), null)));
teachExams.put('/teach/exams/:id', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req), true);
  if (e.status !== 'draft') throw new Fail(409, 'Move this exam back to draft before changing it.', 'published');
  return save(db, user, body(req, ExamInput), e.id);
}));
teachExams.get('/teach/exams/:id', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req));
  return { ...e, questions: await db.all('select x.question_id as id, x.marks, coalesce(x.type, q.type) as type, coalesce(x.body, q.body) as body, q.difficulty from exam_questions x join questions q on q.id = x.question_id where x.exam_id = $1 order by x.position', [e.id]) };
}));
teachExams.post('/teach/exams/:id/publish', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req), true);
  const bad = (m: string) => new Fail(400, m, 'invalid');
  if (e.status !== 'draft') throw new Fail(409, 'This exam is already published.', 'stale');
  if (e.kind === 'exam') {
    if (!e.classes.length) throw bad('Choose at least one class.');
    if (!e.opens_at || !e.closes_at) throw bad('Set when the exam opens and closes.');
    if (e.closes_at < new Date()) throw bad('The closing time has already passed.');
    for (const c of e.classes) await canTeach(db, user, c, e.subject_id);
  } else if (await db.one(`select 1 as ok from exams where chapter_id = $1 and kind = 'chapter_test' and status = 'published'`, [e.chapter_id])) throw new Fail(409, 'This chapter already has a published test.', 'duplicate');
  const n = (await db.one(`select count(*)::int as n, count(*) filter (where q.status <> 'approved')::int as bad from exam_questions x join questions q on q.id = x.question_id where x.exam_id = $1`, [e.id]))!;
  if (!n.n) throw bad('Add at least one question.');
  if (n.bad) throw bad('One of the questions is no longer approved. Remove it or approve it again.');
  await db.one('update exam_questions x set type = q.type, body = q.body from questions q where q.id = x.question_id and x.exam_id = $1', [e.id]);
  await db.one(`update exams set status = 'published', released_at = null where id = $1`, [e.id]);
  if (e.kind === 'exam') await notify(db, await classStudents(db, e.classes), { type: 'exam', title: 'Exam scheduled', body: `${e.title}, ${dateText(e.opens_at, user.timezone)}`, link: `/exams/${e.id}`, key: `exam:${e.id}:${e.opens_at.getTime()}` });
  await audit(db, user.id, 'exam.published', e.id);
}));
teachExams.post('/teach/exams/:id/unpublish', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req), true);
  if (e.attempts) throw new Fail(409, 'Students have already started this exam, so it cannot be changed.', 'started');
  await db.one(`update exams set status = 'draft' where id = $1`, [e.id]);
  await audit(db, user.id, 'exam.unpublished', e.id);
}));
teachExams.delete('/teach/exams/:id', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req), true);
  if (e.status !== 'draft' || e.attempts) throw new Fail(409, 'Only a draft can be deleted.', 'published');
  await db.one('delete from exams where id = $1', [e.id]);
  await audit(db, user.id, 'exam.deleted', e.id, { title: e.title });
}));

/** Marking and results together: who sat it, what is left to mark, and which questions went badly. */
teachExams.get('/teach/exams/:id/results', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req));
  const mine = await myClasses(db, user, e.subject_id);
  const classes = e.kind === 'exam' ? mine.filter((c) => e.classes.includes(c)) : mine;
  const students = await db.all(
    `select u.id, u.name, k.grade || '-' || k.section as class, a.id as attempt, a.n, a.status, a.submitted_by, a.submitted_at, a.recheck_note, a.score, a.max_score, round(extract(epoch from a.submitted_at - a.started_at) / 60)::int as minutes
     from users u join classes k on k.id = u.class_id left join lateral (select * from attempts where exam_id = $1 and user_id = u.id order by n desc limit 1) a on true
     where u.role = 'student' and u.active and k.id = any($2::uuid[]) order by a.recheck_note is null, (a.status = 'marking') desc nulls last, k.section, u.name`, [e.id, classes]);
  const questions = await db.all(
    `select q.position as n, q.body->>'text' as text, round(100 * avg(w.marks / q.marks))::int as pct from exam_questions q join answers w on w.exam_question_id = q.id and w.marks is not null
     join attempts a on a.id = w.attempt_id and a.status <> 'in_progress' join users u on u.id = a.user_id and u.class_id = any($2::uuid[]) where q.exam_id = $1 group by q.id order by pct, n`, [e.id, classes]);
  return { id: e.id, title: e.title, kind: e.kind, subject: e.subject, release: e.release, releasedAt: e.released_at, closes: e.closes_at, students, questions };
}));
const attemptFor = async (db: Db, user: User, aid: string) => {
  const a = await db.one(`select a.*, u.name, u.class_id, e.subject_id, e.title from attempts a join users u on u.id = a.user_id join exams e on e.id = a.exam_id where a.id = $1 and a.status <> 'in_progress' for update of a`, [aid]);
  if (!a || !(await myClasses(db, user, a.subject_id)).includes(a.class_id)) throw notFound();
  return a;
};
teachExams.get('/teach/attempts/:id', route(STAFF, async ({ req, user, db }) => {
  const a = await attemptFor(db, user, id(req));
  return { id: a.id, examId: a.exam_id, title: a.title, student: a.name, status: a.status, score: a.score, max: a.max_score, recheck: a.recheck_note, review: await attemptReview(db, a) };
}));
teachExams.put('/teach/attempts/:id/marks', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ marks: z.array(z.object({ question: z.uuid(), marks: z.number().min(0, 'Marks cannot be below 0.'), feedback: z.string().trim().max(2000) })).min(1).max(300) }));
  const a = await attemptFor(db, user, id(req));
  for (const m of b.marks) {
    const q = await db.one('select q.marks, w.marks as before from exam_questions q join answers w on w.exam_question_id = q.id and w.attempt_id = $1 where q.id = $2', [a.id, m.question]);
    if (!q) throw notFound();
    if (m.marks > q.marks) throw new Fail(400, `That question is out of ${q.marks}.`, 'invalid');
    await db.one('update answers set marks = $3, feedback = $4, marked_by = $5 where attempt_id = $1 and exam_question_id = $2', [a.id, m.question, m.marks, m.feedback || null, user.id]);
    if (q.before !== m.marks) await audit(db, user.id, 'answer.marked', a.id, { question: m.question, before: q.before, after: m.marks });
  }
  const done = await settle(db, a.id);
  if (done) { await db.one('update attempts set recheck_note = null where id = $1', [a.id]); await afterRelease(db, a.id); }
  return { done };
}));
teachExams.post('/teach/exams/:id/release', route(STAFF, async ({ req, user, db }) => {
  const e = await examFor(db, user, id(req), true);
  if (e.release !== 'manual' || e.released_at) throw new Fail(409, 'These results are already released.', 'stale');
  for (const c of e.classes) await canTeach(db, user, c, e.subject_id);
  const left = (await db.one(`select count(*) filter (where status = 'marking')::int as marking, count(*) filter (where status = 'in_progress')::int as writing from attempts where exam_id = $1`, [e.id]))!;
  if (left.writing) throw new Fail(409, 'A student is still taking this exam.', 'in_progress');
  if (left.marking) throw new Fail(409, `${left.marking} ${left.marking === 1 ? 'paper still needs' : 'papers still need'} marking.`, 'marking');
  await db.one('update exams set released_at = now() where id = $1', [e.id]);
  for (const a of await db.all(`select id from attempts where exam_id = $1 and status = 'marked'`, [e.id])) await afterRelease(db, a.id);
  await audit(db, user.id, 'exam.released', e.id);
}));
