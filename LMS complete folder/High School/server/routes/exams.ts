import { Router } from 'express';
import { z } from 'zod';
import { awardCertificate } from '../certificates';
import type { Db, Row } from '../db';
import { Fail, STUDENT, body, id, limit, notFound, route, type User } from '../http';
import { checkCompletion, logActivity } from '../learning';
import { notify } from '../notify';
import { correct, isBlank, showAnswer, showValue } from '../questions';

export const exams = Router();

/** Seconds after the deadline in which an answer already on its way is still accepted. */
export const GRACE = 5;
const RELEASED = `(e.release = 'auto' or e.released_at is not null)`;
/** Chapter tests are for everyone in the class year. Exams are for the chosen classes. $1 is the student's class. */
const MINE = `e.status = 'published' and s.grade = (select grade from classes where id = $1)
  and (e.kind = 'chapter_test' or exists (select 1 from exam_classes x where x.exam_id = e.id and x.class_id = $1))`;

export async function examsFor(db: Db, user: User, only?: string) {
  const rows = await db.all(
    `select e.id, e.kind, e.title, e.instructions, e.opens_at, e.closes_at, e.minutes, e.attempts_allowed, e.pass_mark, s.code, s.name as subject, c.n,
       q.questions, q.marks, a.used, a.open_id, a.open_deadline, a.answered, a.last_id, a.last_status, a.best, ${RELEASED} as released
     from exams e join subjects s on s.id = e.subject_id left join chapters c on c.id = e.chapter_id
     left join lateral (select count(*)::int as questions, coalesce(sum(marks), 0)::int as marks from exam_questions where exam_id = e.id) q on true
     left join lateral (
       select count(*)::int as used, (array_agg(a.id order by a.n desc))[1] as last_id, (array_agg(a.status order by a.n desc))[1] as last_status,
         max(a.id::text) filter (where a.status = 'in_progress') as open_id, max(a.deadline) filter (where a.status = 'in_progress') as open_deadline,
         max(floor(a.score / nullif(a.max_score, 0) * 100)) filter (where a.status = 'marked')::int as best,
         (select count(*) from answers w join attempts o on o.id = w.attempt_id where o.exam_id = e.id and o.user_id = $2 and o.status = 'in_progress' and w.value is not null and w.value not in ('null', '""', '[]'))::int as answered
       from attempts a where a.exam_id = e.id and a.user_id = $2) a on true
     where ${MINE} and ($3::uuid is null or e.id = $3) order by e.kind desc, coalesce(e.opens_at, e.created_at), s.position, c.n`, [user.classId, user.id, only ?? null]);
  const now = Date.now();
  return rows.map(({ released, ...e }): Row => {
    const live = e.open_id && e.open_deadline.getTime() > now;
    const left = e.attempts_allowed === 0 || e.used < e.attempts_allowed;
    const state = live ? 'in_progress' : e.opens_at && e.opens_at > now ? 'upcoming' : e.closes_at && e.closes_at <= now ? (e.used ? 'done' : 'closed') : left ? 'open' : 'done';
    return { ...e, best: released ? e.best : null, state, waiting: !!e.used && !live && (e.last_status !== 'marked' || !released) };
  });
}

/** Best released score in each test or exam. */
export async function testsFor(db: Db, user: User) {
  return db.all<{ id: string; attempt: string; subject: string; title: string; score: number; at: Date; kind: string }>(
    `select * from (select distinct on (e.id) e.id, a.id as attempt, s.code as subject, e.title, e.kind, floor(a.score / nullif(a.max_score, 0) * 100)::int as score, a.submitted_at as at
       from attempts a join exams e on e.id = a.exam_id join subjects s on s.id = e.subject_id
       where a.user_id = $1 and a.status = 'marked' and ${RELEASED} order by e.id, a.score desc, a.n desc) x order by at desc`, [user.id]);
}

/** The student an attempt belongs to, for work done by the timer or a teacher. */
export async function studentUser(db: Db, userId: string): Promise<User> {
  const u = (await db.one('select u.*, t.timezone, t.settings from users u join tenants t on t.id = u.tenant_id where u.id = $1', [userId]))!;
  return { id: u.id, tenantId: u.tenant_id, role: u.role, name: u.name, loginId: u.login_id, classId: u.class_id, mustChange: false, wellbeingLead: false, timezone: u.timezone, settings: u.settings, session: '' };
}

/** Runs once the student is allowed to see a result. */
export async function afterRelease(db: Db, attemptId: string) {
  const a = (await db.one(
    `select a.*, e.title, e.kind, e.chapter_id, e.certificate, e.pass_mark, s.name as subject, floor(a.score / nullif(a.max_score, 0) * 100)::int as pct
     from attempts a join exams e on e.id = a.exam_id join subjects s on s.id = e.subject_id where a.id = $1 and a.status = 'marked' and ${RELEASED}`, [attemptId]));
  if (!a) return;
  const user = await studentUser(db, a.user_id);
  await notify(db, [user.id], { type: 'result', title: `Test result: ${a.pct}%`, body: a.title, link: `/attempts/${a.id}/result`, key: `result:${a.id}` });
  if (a.kind === 'chapter_test') await checkCompletion(db, user, a.chapter_id);
  if (a.certificate && a.pct >= a.pass_mark) await awardCertificate(db, user.id, `exam:${a.exam_id}`, a.title, user.timezone);
}

/** Adds up marks. Written answers left blank get 0; the rest wait for a teacher. */
export async function settle(db: Db, attemptId: string) {
  const r = (await db.one('select coalesce(sum(marks), 0) as score, count(*) filter (where marks is null)::int as open from answers where attempt_id = $1', [attemptId]))!;
  await db.one(`update attempts set score = $2, status = $3 where id = $1`, [attemptId, r.open ? null : r.score, r.open ? 'marking' : 'marked']);
  return r.open === 0;
}

/** Safe to call twice, from two devices, or at the same moment as the timer: only the first call does anything. */
export async function submitAttempt(db: Db, attemptId: string, by: 'student' | 'timer') {
  const a = await db.one(`update attempts set status = 'marking', submitted_at = least(now(), deadline), submitted_by = $2 where id = $1 and status = 'in_progress' returning *`, [attemptId, by]);
  if (!a) return;
  const qs = await db.all('select q.id, q.type, q.body, q.marks, a.value from exam_questions q left join answers a on a.exam_question_id = q.id and a.attempt_id = $1 where q.exam_id = $2', [a.id, a.exam_id]);
  for (const q of qs) {
    const blank = isBlank(q.value);
    const ok = blank ? false : correct(q.type, q.body, q.value);
    await db.one(
      `insert into answers (attempt_id, exam_question_id, marks) values ($1, $2, $3) on conflict (attempt_id, exam_question_id) do update set marks = excluded.marks`,
      [a.id, q.id, ok === null ? null : ok ? q.marks : 0]);
  }
  await settle(db, a.id);
  const e = (await db.one('select e.title, s.name from exams e join subjects s on s.id = e.subject_id where e.id = $1', [a.exam_id]))!;
  await logActivity(db, await studentUser(db, a.user_id), { kind: 'exam', title: `Took ${e.title}`, place: e.name, result: 'Submitted', key: `attempt:${a.id}` });
  await afterRelease(db, a.id);
}

const oneExam = async (db: Db, user: User, eid: string) => {
  const [e] = await examsFor(db, user, eid);
  if (!e) throw notFound();
  return e;
};

exams.get('/exams/:id', route(STUDENT, async ({ req, user, db }) => {
  const e = await oneExam(db, user, id(req));
  const sections = await db.all(`select type, count(*)::int as questions, sum(marks)::int as marks from exam_questions where exam_id = $1 group by type order by min(position)`, [e.id]);
  const attempts = await db.all(`select a.id, a.n, a.submitted_at, a.status, case when ${RELEASED} and a.status = 'marked' then floor(a.score / nullif(a.max_score, 0) * 100)::int end as score from attempts a join exams e on e.id = a.exam_id where a.exam_id = $1 and a.user_id = $2 and a.status <> 'in_progress' order by a.n desc`, [e.id, user.id]);
  return { ...e, sections, attempts, now: new Date() };
}));

const shuffled = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

exams.post('/exams/:id/attempts', route(STUDENT, async ({ req, user, db }) => {
  // One start at a time per student, so a double press cannot use two attempts.
  await db.one('select 1 from users where id = $1 for update', [user.id]);
  const late = await db.one(`select id from attempts where exam_id = $1 and user_id = $2 and status = 'in_progress' and deadline <= now()`, [id(req), user.id]);
  if (late) await submitAttempt(db, late.id, 'timer');
  const e = await oneExam(db, user, id(req));
  if (e.open_id) return { id: e.open_id };
  if (e.state !== 'open') throw new Fail(409, e.state === 'upcoming' ? 'This exam is not open yet.' : e.state === 'closed' ? 'This exam has closed.' : 'You have no attempts left.', 'not_open');
  if (!e.questions) throw new Fail(409, 'This exam has no questions yet.', 'not_open');
  const x = (await db.one('select shuffle from exams where id = $1', [e.id]))!;
  const qs = await db.all<{ id: string; type: string; body: any }>('select id, type, body from exam_questions where exam_id = $1 order by position', [e.id]);
  // True/False and written questions keep their order; others are mixed only if the teacher asked.
  const order = (x.shuffle ? shuffled(qs) : qs).map((q) => { const o = (q.body.options ?? []).map((_: string, i: number) => i); return { q: q.id, o: x.shuffle && q.type !== 'truefalse' ? shuffled(o) : o }; });
  return (await db.one(
    `insert into attempts (exam_id, user_id, n, question_order, deadline, max_score)
     values ($1, $2, $3, $4, least(now() + make_interval(mins => $5), $6::timestamptz), $7) returning id`,
    [e.id, user.id, e.used + 1, JSON.stringify(order), e.minutes, e.closes_at, e.marks]))!;
}));

const oneAttempt = async (db: Db, user: User, aid: string, lock = false) => {
  const a = await db.one(`select a.*, e.title, e.kind from attempts a join exams e on e.id = a.exam_id where a.id = $1 and a.user_id = $2 ${lock ? 'for share of a' : ''}`, [aid, user.id]);
  if (!a) throw notFound();
  return a;
};

exams.get('/attempts/:id', route(STUDENT, async ({ req, user, db }) => {
  let a = await oneAttempt(db, user, id(req));
  if (a.status === 'in_progress' && a.deadline.getTime() + GRACE * 1000 < Date.now()) { await submitAttempt(db, a.id, 'timer'); a = await oneAttempt(db, user, a.id); }
  const head = { id: a.id, examId: a.exam_id, title: a.title, kind: a.kind, open: a.status === 'in_progress', deadline: a.deadline, now: new Date() };
  if (!head.open) return head;
  const qs = new Map((await db.all('select q.*, a.value, a.flagged from exam_questions q left join answers a on a.exam_question_id = q.id and a.attempt_id = $1 where q.exam_id = $2', [a.id, a.exam_id])).map((q) => [q.id, q]));
  return {
    ...head,
    questions: (a.question_order as { q: string; o: number[] }[]).map(({ q: qid, o }) => {
      const q = qs.get(qid)!;
      return { id: q.id, type: q.type, marks: q.marks, text: q.body.text, options: o.map((i) => ({ i, text: q.body.options[i] })), value: q.value ?? null, flagged: !!q.flagged };
    }),
  };
}));

const Value = z.union([z.null(), z.number(), z.string().max(20_000, 'That answer is too long.'), z.array(z.number().int()).max(10)]);
exams.put('/attempts/:id/answers', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ answers: z.array(z.object({ question: z.uuid(), value: Value, flagged: z.boolean(), seq: z.number().int().positive() })).min(1).max(300) }));
  // Holding a shared lock keeps the timer from submitting between the check and the save.
  const a = await oneAttempt(db, user, id(req), true);
  if (a.status !== 'in_progress' || a.deadline.getTime() + GRACE * 1000 < Date.now()) throw new Fail(409, 'Time is up. Your saved answers were submitted.', 'closed');
  const mine = new Set((a.question_order as { q: string }[]).map((x) => x.q));
  for (const x of b.answers) {
    if (!mine.has(x.question)) throw notFound();
    await db.one(
      `insert into answers as w (attempt_id, exam_question_id, value, flagged, seq) values ($1, $2, $3, $4, $5)
       on conflict (attempt_id, exam_question_id) do update set value = excluded.value, flagged = excluded.flagged, seq = excluded.seq, saved_at = now() where w.seq < excluded.seq`,
      [a.id, x.question, JSON.stringify(x.value), x.flagged, x.seq]);
  }
  return { savedAt: new Date(), deadline: a.deadline, now: new Date() };
}));

exams.post('/attempts/:id/submit', route(STUDENT, async ({ req, user, db }) => {
  const a = await oneAttempt(db, user, id(req));
  await submitAttempt(db, a.id, a.deadline.getTime() <= Date.now() ? 'timer' : 'student');
}));

exams.get('/attempts', route(STUDENT, async ({ user, db }) => db.all(
  `select a.id, a.n, a.submitted_at, a.submitted_by, a.status, e.title, e.kind, s.code as subject, ${RELEASED} as released,
     case when ${RELEASED} and a.status = 'marked' then floor(a.score / nullif(a.max_score, 0) * 100)::int end as score
   from attempts a join exams e on e.id = a.exam_id join subjects s on s.id = e.subject_id where a.user_id = $1 and a.status <> 'in_progress' order by a.submitted_at desc limit 200`, [user.id])));

/** Shared by the student's result page and the teacher's view of one attempt. */
export async function attemptReview(db: Db, a: any) {
  const qs = await db.all(`select q.id, q.type, q.body, q.marks as max, w.value, w.marks, w.feedback from exam_questions q left join answers w on w.exam_question_id = q.id and w.attempt_id = $1 where q.exam_id = $2`, [a.id, a.exam_id]);
  const order = (a.question_order as { q: string }[]).map((x) => x.q);
  qs.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
  return qs.map((q, i) => ({ id: q.id, n: i + 1, type: q.type, text: q.body.text, mine: showValue(q.type, q.body, q.value), right: showAnswer(q.type, q.body), why: q.body.why ?? '', guide: q.body.guide ?? '', marks: q.marks, max: q.max, feedback: q.feedback }));
}

exams.get('/attempts/:id/result', route(STUDENT, async ({ req, user, db }) => {
  const a = await db.one(
    `select a.*, e.title, e.kind, e.pass_mark, e.closes_at, e.attempts_allowed, c.n as chapter, s.code, s.name as subject, ${RELEASED} as released
     from attempts a join exams e on e.id = a.exam_id join subjects s on s.id = e.subject_id left join chapters c on c.id = e.chapter_id where a.id = $1 and a.user_id = $2`, [id(req), user.id]);
  if (!a) throw notFound();
  const history = await db.all(`select a.id, a.n, a.submitted_at, case when ${RELEASED} and a.status = 'marked' then floor(a.score / nullif(a.max_score, 0) * 100)::int end as score from attempts a join exams e on e.id = a.exam_id where a.exam_id = $1 and a.user_id = $2 and a.status <> 'in_progress' order by a.n desc`, [a.exam_id, user.id]);
  const out = { id: a.id, examId: a.exam_id, title: a.title, kind: a.kind, n: a.n, subject: a.code, subjectName: a.subject, chapter: a.chapter, submittedAt: a.submitted_at, submittedBy: a.submitted_by, passMark: a.pass_mark, history, recheck: a.recheck_note };
  if (a.status === 'in_progress') return { ...out, state: 'in_progress' };
  if (a.status !== 'marked' || !a.released) return { ...out, state: 'waiting' };
  const review = await attemptReview(db, a);
  const bySection = [...new Set(review.map((r) => r.type))].map((type) => { const l = review.filter((r) => r.type === type); return { type, got: l.reduce((s, r) => s + (r.marks ?? 0), 0), max: l.reduce((s, r) => s + r.max, 0) }; });
  // Until everyone has finished, showing the answers would help students who have not sat the exam yet.
  const hidden = a.kind === 'exam' && a.closes_at && a.closes_at > new Date();
  return { ...out, state: 'ready', score: a.score, max: a.max_score, pct: Math.floor((a.score / a.max_score) * 100), bySection, reviewFrom: hidden ? a.closes_at : null, review: hidden ? [] : review.map(({ guide: _guide, ...r }) => r) };
}));

exams.post('/attempts/:id/recheck', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ note: z.string().trim().min(5, 'Say which question and why.').max(1000) }));
  await limit(`recheck:${user.id}`, 10, 3600);
  const a = await db.one(`update attempts a set recheck_note = $3 from exams e where e.id = a.exam_id and a.id = $1 and a.user_id = $2 and a.status = 'marked' and ${RELEASED} and e.kind = 'exam' returning e.created_by, e.title, e.id`, [id(req), user.id, b.note]);
  if (!a) throw notFound();
  if (a.created_by) await notify(db, [a.created_by], { type: 'exam', title: `${user.name} asked for a re-check`, body: a.title, link: `/teach/exams/${a.id}/marking`, key: `recheck:${req.params.id}:${Date.now()}` });
}));
