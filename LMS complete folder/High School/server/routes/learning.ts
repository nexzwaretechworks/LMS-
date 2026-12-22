import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { filePath } from '../files';
import { ANY, Fail, STUDENT, body, id, limit, notFound, route, type User } from '../http';
import { chapterStates, checkCompletion, covered, logActivity, mergeRanges, streakOf, type Range } from '../learning';
import { mailReady } from '../mail';
import { NOTE_TYPES, defaultPref } from '../notify';
import { studentGrade, teachingOf } from '../scope';
import { lumiStatus } from '../lumi';
import { assignmentsFor } from './assignments';
import { examsFor, testsFor } from './exams';
import { liveFor } from './live';
import { correct, publicQuestion, showAnswer } from '../questions';

export const learning = Router();

const resourceRows = (db: Db, user: User, where: string, args: unknown[]) => db.all(
  `select r.id, r.kind, r.title, r.units, r.file_id, c.n, c.title as chapter, s.code, s.name as subject,
     coalesce(p.pct, 0) as pct, coalesce(p.position, 0) as position, p.completed_at, p.updated_at, b.at as saved, r.status
   from resources r join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id
   join classes k on k.id = $2 and k.grade = s.grade
   left join resource_progress p on p.resource_id = r.id and p.user_id = $1
   left join bookmarks b on b.resource_id = r.id and b.user_id = $1
   where ${where}`, [user.id, user.classId, ...args]);

const badges = (x: { done: number; high: number; best: number; pages: number; solved: number; rank: number | null; early: number }) => ({
  star: x.done >= 5, crown: x.high >= 1, flame: x.best >= 7, book: x.pages >= 10, target: x.solved >= 20, bolt: x.best >= 5, medal: x.rank !== null && x.rank <= 10, rocket: x.early >= 3,
});

/** Everything the student pages need to draw without waiting. No answers, no join links. */
learning.get('/me', route(STUDENT, async ({ user, db }) => {
  const u = (await db.one('select * from users where id = $1', [user.id]))!;
  const cls = await studentGrade(db, user);
  const subjects = await db.all('select id, code, name, short, note from subjects where grade = $1 order by position', [cls.grade]);
  const chapters = await chapterStates(db, user);
  const lessons = await db.all(
    `select distinct on (c.id) s.code, c.n, r.id, r.content from resources r join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id
     where s.grade = $1 and r.kind = 'lesson' and r.status = 'approved' order by c.id, r.position, r.created_at`, [cls.grade]);
  const tests = await testsFor(db, user);
  const streak = await streakOf(db, user);
  const count = (await db.one(
    `select coalesce((select sum(points) from points where user_id = $1), 0)::int as points,
       (select count(*) from practice_solved where user_id = $1)::int as solved,
       coalesce((select sum((x->>1)::numeric - (x->>0)::numeric) from resource_progress p join resources r on r.id = p.resource_id and r.kind = 'lesson', jsonb_array_elements(p.seen) x where p.user_id = $1), 0)::int as pages,
       (select count(*) from submissions s join assignments a on a.id = s.assignment_id where s.user_id = $1 and s.submitted_at < a.due_at - interval '1 day')::int as early`, [user.id]))!;
  const rank = tests.length ? (await db.one(
    `select r from (select user_id, rank() over (order by avg(best) desc)::int as r from (
       select a.user_id, a.exam_id, max(a.score / nullif(a.max_score, 0)) as best from attempts a join exams e on e.id = a.exam_id join users u on u.id = a.user_id
       where u.class_id = $2 and a.status = 'marked' and (e.release = 'auto' or e.released_at is not null) group by 1, 2) x group by user_id) y where user_id = $1`, [user.id, user.classId]))?.r ?? null : null;
  const prefs = await db.all('select type, in_app, email from notification_prefs where user_id = $1', [user.id]);
  return {
    student: { id: u.login_id, email: u.email ?? '', name: u.name, cls: cls.grade, section: cls.section, avatar: u.avatar, rollNo: u.roll_no ?? '', guardian: u.guardian, phone: u.phone },
    subjects: subjects.map((s) => ({ id: s.code, uid: s.id, name: s.name, short: s.short, note: s.note ?? undefined, chapters: chapters.filter((c) => c.code === s.code).map((c) => c.title) })),
    chapters: Object.fromEntries(chapters.map(({ code, ...c }) => [`${code}-${c.n}`, c])),
    lessons: Object.fromEntries(lessons.map((l) => [`${l.code}-${l.n}`, l.content])),
    resources: await resourceRows(db, user, `r.status = 'approved' order by s.position, c.n, r.position, r.created_at`, []),
    notes: Object.fromEntries((await db.all('select s.code, c.n, o.body from notes o join chapters c on c.id = o.chapter_id join subjects s on s.id = c.subject_id where o.user_id = $1', [user.id])).map((x) => [`${x.code}-${x.n}`, x.body])),
    tests, exams: await examsFor(db, user), assignments: await assignmentsFor(db, user), live: await liveFor(db, user),
    points: count.points, streak: streak.streak, activeDays: streak.week, rank,
    badges: badges({ done: chapters.filter((c) => c.completed).length, high: tests.filter((t) => t.score >= 80).length, best: streak.best, pages: count.pages, solved: count.solved, rank, early: count.early }),
    certificates: await db.all('select public_id as id, title, holder, issued_on as date, revoked_at as revoked from certificates where user_id = $1 order by issued_on desc, public_id', [user.id]),
    prefs: Object.fromEntries(NOTE_TYPES.map((t) => { const p = prefs.find((x) => x.type === t) ?? defaultPref(t); return [t, { in_app: p.in_app, email: p.email }]; })),
    connected: { email: mailReady(), ...lumiStatus() },
  };
}));

learning.put('/me/profile', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ guardian: z.string().trim().max(120), phone: z.string().trim().max(30).regex(/^[\d +()-]*$/, 'Use only digits, spaces and + in the phone number.') }));
  await db.one('update users set guardian = $2, phone = $3 where id = $1', [user.id, b.guardian, b.phone]);
}));

const chapterOf = async (db: Db, user: User, code: string, n: number) => {
  const c = await db.one('select c.id, c.title, c.n, s.name as subject from chapters c join subjects s on s.id = c.subject_id join classes k on k.id = $1 and k.grade = s.grade where s.code = $2 and c.n = $3', [user.classId, code, n]);
  if (!c) throw notFound();
  return c;
};
const Chapter = z.object({ subject: z.string().max(40), n: z.number().int().positive() });

learning.put('/notes', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, Chapter.extend({ body: z.string().max(20_000, 'Notes can be up to 20,000 characters.') }));
  const c = await chapterOf(db, user, b.subject, b.n);
  await db.one('insert into notes (user_id, chapter_id, body) values ($1, $2, $3) on conflict (user_id, chapter_id) do update set body = excluded.body, updated_at = now()', [user.id, c.id, b.body]);
}));
learning.put('/visits', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, Chapter.extend({ path: z.string().max(200).regex(/^\/(learning|quizzes)\/[\w/-]+$/) }));
  const c = await chapterOf(db, user, b.subject, b.n);
  await db.one('insert into chapter_visits (user_id, chapter_id, path) values ($1, $2, $3) on conflict (user_id, chapter_id) do update set path = excluded.path, at = now()', [user.id, c.id, b.path]);
}));

const oneResource = async (db: Db, user: User, rid: string) => {
  const [r] = await resourceRows(db, user, `r.id = $3 and r.status = 'approved'`, [rid]);
  if (!r) throw notFound();
  return r;
};

learning.post('/resources/:id/progress', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ position: z.number().min(0), seen: z.array(z.tuple([z.number().min(0), z.number().min(0)])).max(50) }));
  const r = await oneResource(db, user, id(req));
  await db.one('insert into resource_progress (user_id, resource_id, updated_at) values ($1, $2, now() - interval \'12 seconds\') on conflict do nothing', [user.id, r.id]);
  const p = (await db.one('select seen, pct, completed_at, extract(epoch from now() - updated_at)::float as ago from resource_progress where user_id = $1 and resource_id = $2 for update', [user.id, r.id]))!;
  const fresh = b.seen.map(([x, y]): Range => [Math.min(x, r.units), Math.min(y, r.units)]).filter(([x, y]) => y > x);
  let seen = mergeRanges([...(p.seen as Range[]), ...fresh]);
  // Nobody can watch more than real time allows (double speed plus a little slack for a slow connection).
  if (r.kind === 'video' && covered(seen) - covered(p.seen) > p.ago * 2.2 + 5) seen = p.seen;
  const got = covered(seen);
  const pct = r.kind === 'video' && got >= r.units * 0.95 ? 100 : Math.min(100, Math.floor((got / r.units) * 100 + 1e-6));
  const done = pct >= 100;
  await db.one(
    `update resource_progress set seen = $3, position = $4, pct = greatest(pct, $5), updated_at = now(), completed_at = coalesce(completed_at, case when $6 then now() end) where user_id = $1 and resource_id = $2`,
    [user.id, r.id, JSON.stringify(seen), Math.min(b.position, r.units), pct, done]);
  const result = done ? 'Completed' : r.kind === 'pdf' ? `${Math.round(got)} of ${r.units} pages` : `${pct}%`;
  if (pct > 0) await logActivity(db, user, { kind: r.kind, title: `${r.kind === 'video' ? 'Watched' : 'Read'} ${r.title}`, place: `${r.subject} Ch. ${r.n}`, result, key: `resource:${r.id}` });
  if (done && !p.completed_at) await checkCompletion(db, user, (await db.one('select chapter_id from resources where id = $1', [r.id]))!.chapter_id);
  return { pct: Math.max(pct, p.pct), completed: done || !!p.completed_at };
}));

learning.get('/bookmarks', route(STUDENT, async ({ user, db }) => resourceRows(db, user, 'b.at is not null order by b.at desc', [])));
learning.put('/bookmarks/:id', route(STUDENT, async ({ req, user, db }) => {
  const r = await oneResource(db, user, id(req));
  await db.one('insert into bookmarks (user_id, resource_id) values ($1, $2) on conflict do nothing', [user.id, r.id]);
}));
learning.delete('/bookmarks/:id', route(STUDENT, async ({ req, user, db }) => {
  await db.one('delete from bookmarks where user_id = $1 and resource_id = $2', [user.id, id(req)]);
}));

learning.get('/history', route(STUDENT, async ({ user, db }) =>
  db.all('select id, kind, title, place, result, at from activity where user_id = $1 order by at desc limit 100', [user.id])));

/** Clears study records only. Marks, submissions, exam attempts and certificates are school records and stay. */
learning.post('/me/reset', route(STUDENT, async ({ user, db }) => {
  for (const t of ['resource_progress', 'practice_solved', 'practice_sets', 'bookmarks', 'notes', 'chapter_visits']) await db.one(`delete from ${t} where user_id = $1`, [user.id]);
  await db.one('update lumi_messages set cleared = true where user_id = $1', [user.id]);
}));

// ---- Files ----
learning.get('/files/:id', route(ANY, async ({ req, res, user, db }) => {
  const f = await db.one('select * from files where id = $1', [id(req)]);
  if (!f) throw notFound();
  let ok = f.owner_id === user.id;
  if (!ok && f.purpose === 'resource') {
    const r = await db.one('select r.status, s.id, s.grade from resources r join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id where r.file_id = $1', [f.id]);
    if (r) ok = user.role === 'student' ? r.status === 'approved' && r.grade === (await studentGrade(db, user)).grade : (await teachingOf(db, user)).some((t) => t.subject_id === r.id);
  }
  if (!ok && f.purpose === 'submission' && user.role !== 'student') {
    const a = await db.one(`select a.class_id, a.subject_id from submission_files x join submissions s on s.id = x.submission_id join assignments a on a.id = s.assignment_id where x.file_id = $1 and s.status <> 'draft'`, [f.id]);
    if (a) ok = (await teachingOf(db, user)).some((t) => t.class_id === a.class_id && t.subject_id === a.subject_id);
  }
  if (!ok) throw notFound();
  await new Promise<void>((done, bad) => res.sendFile(filePath(user.tenantId, f.id), {
    dotfiles: 'allow', cacheControl: false, headers: {
      'Content-Type': f.mime, 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "sandbox; default-src 'none'",
      'Content-Disposition': `${f.purpose === 'resource' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    },
  }, (e) => (e && !res.headersSent ? bad(notFound()) : done())));
}));

// ---- Practice ----
const PRACTISABLE = `q.status = 'approved' and q.use_in in ('practice', 'both') and q.type <> 'written'`;

/** The chapter's own practice step. The student may try again until it is right. */
learning.get('/practice/chapter/:code/:n', route(STUDENT, async ({ req, user, db }) => {
  const c = await chapterOf(db, user, String(req.params.code), Number(req.params.n) || 0);
  const rows = await db.all(`select q.*, ps.at is not null as solved from questions q left join practice_solved ps on ps.question_id = q.id and ps.user_id = $2 where q.chapter_id = $1 and q.core_position is not null and ${PRACTISABLE} order by q.core_position`, [c.id, user.id]);
  return rows.map((q) => ({ ...publicQuestion(q), solved: q.solved }));
}));
const solve = async (db: Db, user: User, q: any) => {
  await db.one('insert into practice_solved (user_id, question_id) values ($1, $2) on conflict do nothing', [user.id, q.id]);
  const c = (await db.one('select c.id, c.n, s.name, (select count(*) from practice_solved p join questions x on x.id = p.question_id where x.chapter_id = c.id and p.user_id = $2)::int as solved from chapters c join subjects s on s.id = c.subject_id where c.id = $1', [q.chapter_id, user.id]))!;
  await logActivity(db, user, { kind: 'practice', title: `Practised ${c.name} Ch. ${c.n}`, place: `${c.name} Ch. ${c.n}`, result: `${c.solved} solved`, key: `practice:${c.id}` });
  await checkCompletion(db, user, c.id);
};
learning.post('/practice/answer', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ question: z.uuid(), value: z.unknown() }));
  await limit(`practice:${user.id}`, 120, 60);
  const q = await db.one(`select q.* from questions q join chapters c on c.id = q.chapter_id join subjects s on s.id = c.subject_id join classes k on k.id = $2 and k.grade = s.grade where q.id = $1 and q.core_position is not null and ${PRACTISABLE}`, [b.question, user.classId]);
  if (!q) throw notFound();
  const right = correct(q.type, q.body, b.value);
  if (right) await solve(db, user, q);
  return { right, why: right ? q.body.why : undefined };
}));

learning.get('/practice/options', route(STUDENT, async ({ user, db }) =>
  db.all(`select s.code, c.n, q.difficulty, count(*)::int as count from questions q join chapters c on c.id = q.chapter_id join subjects s on s.id = c.subject_id join classes k on k.id = $1 and k.grade = s.grade where ${PRACTISABLE} group by 1, 2, 3`, [user.classId])));

learning.post('/practice/sets', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ subject: z.string().max(40), n: z.number().int().positive().nullable(), difficulty: z.enum(['easy', 'medium', 'hard']).nullable(), count: z.number().int().min(1).max(30) }));
  const s = await db.one('select s.id from subjects s join classes k on k.id = $1 and k.grade = s.grade where s.code = $2', [user.classId, b.subject]);
  if (!s) throw notFound();
  const chapter = b.n ? (await chapterOf(db, user, b.subject, b.n)).id : null;
  // Unsolved questions first, then random.
  const qs = await db.all(
    `select q.* from questions q join chapters c on c.id = q.chapter_id left join practice_solved ps on ps.question_id = q.id and ps.user_id = $1
     where c.subject_id = $2 and ($3::uuid is null or c.id = $3) and ($4::text is null or q.difficulty = $4) and ${PRACTISABLE} order by ps.at is not null, random() limit $5`,
    [user.id, s.id, chapter, b.difficulty, b.count]);
  if (!qs.length) throw new Fail(404, 'No approved questions match yet. Try another chapter or level.', 'none');
  const set = (await db.one('insert into practice_sets (user_id, subject_id, chapter_id, question_ids) values ($1, $2, $3, $4) returning id', [user.id, s.id, chapter, qs.map((q) => q.id)]))!;
  return { id: set.id, questions: qs.map(publicQuestion) };
}));
learning.post('/practice/sets/:id/answers', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ question: z.uuid(), value: z.unknown() }));
  const set = await db.one('select p.*, s.name as subject from practice_sets p join subjects s on s.id = p.subject_id where p.id = $1 and p.user_id = $2 for update of p', [id(req), user.id]);
  if (!set || !set.question_ids.includes(b.question)) throw notFound();
  const q = (await db.one('select * from questions where id = $1', [b.question]))!;
  // Only the first answer counts; asking again returns the same outcome.
  const right = set.answers[q.id] ?? correct(q.type, q.body, b.value);
  if (!(q.id in set.answers)) {
    set.answers[q.id] = right;
    const n = Object.keys(set.answers).length, score = Object.values(set.answers).filter(Boolean).length;
    await db.one('update practice_sets set answers = $2, finished_at = case when $3 then now() end where id = $1', [set.id, JSON.stringify(set.answers), n === set.question_ids.length]);
    if (right) await solve(db, user, q);
    await logActivity(db, user, { kind: 'practice', title: `Practised ${n} ${n === 1 ? 'question' : 'questions'}`, place: set.subject, result: `${score} of ${n}`, key: `set:${set.id}` });
  }
  return { right, answer: showAnswer(q.type, q.body), why: q.body.why };
}));
