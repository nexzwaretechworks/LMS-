import express, { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { config } from '../config';
import { detect } from '../files';
import { Fail, STAFF, STUDENT, audit, body, id, limit, notFound, route, slowRoute, type User } from '../http';
import { chapterStates, logActivity } from '../learning';
import { REPLIES, WELLBEING_REPLY, answer, library, lumiStatus, readPicture, search, sourceOf, transcribe, worrying, type Outcome, type Source } from '../lumi';
import { notify } from '../notify';
import { studentGrade, teachingOf } from '../scope';

export const lumi = Router();

const asked = async (db: Db, user: User) => (await db.one(
  `select count(*)::int as n from lumi_messages where user_id = $1 and role = 'buddy' and outcome in ('answered', 'no_source', 'off_topic', 'unsafe') and (created_at at time zone $2)::date = (now() at time zone $2)::date`, [user.id, user.timezone]))!.n as number;
/** The school sets these in its settings. No value means no limit. */
const dailyLimit = (user: User): number | null => user.settings.lumiDailyLimit ?? null;

const noTestOpen = async (db: Db, user: User) => {
  if (await db.one(`select 1 as ok from attempts where user_id = $1 and status = 'in_progress' and deadline > now()`, [user.id])) throw new Fail(409, 'Lumi is closed while you have a test in progress. Finish the test first.', 'in_test');
};

lumi.get('/lumi', route(STUDENT, async ({ user, db }) => {
  const max = dailyLimit(user);
  return {
    ...lumiStatus(), limit: max, left: max === null ? null : Math.max(0, max - (await asked(db, user))), keepDays: user.settings.lumiRetentionDays ?? null,
    messages: await db.all('select id, role, body, input, outcome, sources, feedback, created_at as at from lumi_messages where user_id = $1 and not cleared order by created_at, role desc limit 200', [user.id]),
    questions: await db.all(`select q.id, q.question, q.reply, q.created_at as at, q.replied_at, u.name as teacher from lumi_questions q left join users u on u.id = q.replied_by where q.user_id = $1 and q.kind = 'help' order by q.created_at desc limit 30`, [user.id]),
  };
}));

/** The four cards. They use approved lessons and the student's own record, so they need no AI. */
async function card(db: Db, user: User, intent: string): Promise<{ text: string; outcome: Outcome; sources: Source[] }> {
  const all = (await chapterStates(db, user)).filter((c) => c.published);
  const none = { text: REPLIES.no_source, outcome: 'no_source' as const, sources: [] };
  if (!all.length) return none;
  if (intent === 'plan') {
    const open = all.filter((c) => !c.completed).sort((a, b) => b.pct - a.pct).slice(0, 5);
    if (!open.length) return { text: 'You have finished every chapter that is ready. Use practice sets to revise.', outcome: 'lessons', sources: [{ label: 'Practice', to: '/practice' }] };
    const step = (c: (typeof open)[number]) => (c.theory < 1 ? 'read the theory' : c.video < 1 ? 'watch the video' : c.practice < 1 ? `solve ${c.total - c.solved} practice questions` : c.test < 1 ? 'take the chapter test' : 'finish the resources');
    return { text: ['Here is your plan, starting with the chapters closest to done:', ...open.map((c, i) => `Day ${i + 1}: Chapter ${c.n}, ${c.title} (${c.pct}% done). Next, ${step(c)}.`)].join('\n'), outcome: 'lessons', sources: open.map((c) => ({ label: `Ch. ${c.n}, ${c.title}`, to: `/learning/${c.code}/${c.n}` })) };
  }
  // The chapter the student opened last, or the first one ready.
  const last = await db.one(
    `select r.content, c.id, c.n, c.title, s.code, s.short from resources r join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id join classes k on k.id = $1 and k.grade = s.grade
     left join chapter_visits v on v.chapter_id = c.id and v.user_id = $2 where r.kind = 'lesson' and r.status = 'approved' order by v.at desc nulls last, s.position, c.n limit 1`, [user.classId, user.id]);
  if (!last) return none;
  const at = (label: string, to: string): Source => ({ label: `${last.short} Ch. ${last.n}, ${label}`, to: `/learning/${last.code}/${last.n}/${to}` });
  if (intent === 'practice') {
    const q = await db.one(`select q.body from questions q left join practice_solved p on p.question_id = q.id and p.user_id = $2 where q.chapter_id = $1 and q.status = 'approved' and q.use_in in ('practice', 'both') and q.type in ('single', 'truefalse') order by p.at is not null, random() limit 1`, [last.id, user.id]);
    if (!q) return none;
    return { text: [`Try this one from ${last.title}:`, q.body.text, ...q.body.options.map((o: string, i: number) => `${'ABCDEFGH'[i]}. ${o}`), 'Open practice to answer it and see if you are right.'].join('\n'), outcome: 'lessons', sources: [at('Practice', 'practice')] };
  }
  const l = last.content;
  return intent === 'summary'
    ? { text: [`Key points from ${last.title}:`, ...l.keyPoints.map((k: string) => `• ${k}`)].join('\n'), outcome: 'lessons', sources: [at('Key Points', 'theory?tab=2')] }
    : { text: [last.title, ...l.concept, ...(l.equations ?? []).map((e: string) => `$${e}$`), l.conclusion].join('\n'), outcome: 'lessons', sources: [at('Concept', 'theory?tab=0')] };
}
const CARD_TEXT: Record<string, string> = { explain: 'Explain concept', summary: 'Summarize notes', practice: 'Give a practice question', plan: 'Create a study plan' };

lumi.post('/lumi/messages', slowRoute(STUDENT, async ({ req, user, tx }) => {
  const b = body(req, z.object({ text: z.string().trim().max(2000, 'Keep your question under 2,000 characters.').default(''), input: z.enum(['text', 'voice', 'picture']).default('text'), intent: z.enum(['explain', 'summary', 'practice', 'plan']).optional() }));
  const text = b.intent ? CARD_TEXT[b.intent] : b.text;
  if (!text) throw new Fail(400, 'Type a question first.', 'invalid');
  await limit(`lumi:${user.id}`, 12, 60);

  let out: { text: string; outcome: Outcome; sources: Source[] };
  let subject: string | null = null;
  if (worrying(text)) out = { text: WELLBEING_REPLY, outcome: 'wellbeing', sources: [] };
  else {
    const prep = await tx(async (db) => {
      await noTestOpen(db, user);
      if (b.intent) return { card: await card(db, user, b.intent) };
      const max = dailyLimit(user);
      if (max !== null && (await asked(db, user)) >= max) throw new Fail(429, 'You have used all your questions for today. You can ask again tomorrow. Practice and lessons are still open.', 'daily_limit');
      if (!config.anthropicKey) return { found: await search(db, user, text, 2) };
      return {
        grade: (await studentGrade(db, user)).grade, chunks: await library(db, user, text),
        history: (await db.all<{ role: 'me' | 'buddy'; body: string }>(`select role, body from (select role, body, created_at from lumi_messages where user_id = $1 and not cleared and (role = 'me' or outcome = 'answered') and created_at > now() - interval '2 hours' order by created_at desc limit 6) x order by created_at, role desc`, [user.id])),
      };
    });
    if (prep.card) out = prep.card;
    else if (prep.found) {
      // Without the AI service Lumi only shows what the approved lesson says. It never makes up an answer.
      out = prep.found.length ? { text: ['This is what your lessons say:', ...prep.found.map((c) => c.body)].join('\n'), outcome: 'lessons', sources: prep.found.map(sourceOf) } : { text: REPLIES.no_source, outcome: 'no_source', sources: [] };
      subject = prep.found[0]?.subject_id ?? null;
    } else if (!prep.chunks!.length) out = { text: REPLIES.no_source, outcome: 'no_source', sources: [] };
    else {
      while (prep.history![0]?.role === 'buddy') prep.history!.shift();
      const r = await answer(user, prep.grade!, prep.chunks!, prep.history!, text);
      out = { text: r.text, outcome: r.outcome, sources: r.used.map(sourceOf) };
      subject = r.used[0]?.subject_id ?? null;
    }
  }
  return tx(async (db) => {
    const mine = (await db.one(`insert into lumi_messages (user_id, role, body, input) values ($1, 'me', $2, $3) returning id, role, body, input, created_at as at`, [user.id, text, b.input]))!;
    const reply = (await db.one(`insert into lumi_messages (user_id, role, body, outcome, sources, created_at) values ($1, 'buddy', $2, $3, $4, clock_timestamp()) returning id, role, body, outcome, sources, created_at as at`, [user.id, out.text, out.outcome, JSON.stringify(out.sources)]))!;
    if (out.outcome === 'wellbeing') {
      const q = (await db.one(`insert into lumi_questions (user_id, kind, question) values ($1, 'wellbeing', $2) returning id`, [user.id, text]))!;
      const leads = (await db.all('select id from users where wellbeing_lead and active')).map((u) => u.id);
      if (!leads.length) console.error('A wellbeing concern was raised but this school has no wellbeing lead set.');
      // The notification leaves out the student's words, in case someone else can see the screen.
      await notify(db, leads, { type: 'reply', title: 'A student may need support', body: 'Open Lumi Questions to read it.', link: '/teach/lumi', key: `wellbeing:${q.id}` });
    } else await logActivity(db, user, { kind: 'lumi', title: 'Asked Lumi', place: 'AI Study Buddy', result: '', key: 'lumi' });
    const max = dailyLimit(user);
    return { messages: [mine, reply], subject, left: max === null ? null : Math.max(0, max - (await asked(db, user))) };
  });
}));

lumi.post('/lumi/clear', route(STUDENT, async ({ user, db }) => { await db.one('update lumi_messages set cleared = true where user_id = $1', [user.id]); }));

const bytes = (types: string[], mb: number) => express.raw({ type: types, limit: `${mb}mb` });
const readable = (req: express.Request) => { if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Fail(415, 'We could not read that file.', 'bad_type'); return req.body as Buffer; };

/** Reads the question from a photo so the student can check it before sending. The photo is not kept. */
lumi.post('/lumi/picture', bytes(['image/*'], 5), slowRoute(STUDENT, async ({ req, user, tx }) => {
  const data = readable(req);
  const type = detect(data.subarray(0, 16), ['image']);
  if (!config.anthropicKey) throw new Fail(503, 'Picture questions are not connected yet. Type your question instead.', 'not_connected');
  await tx((db) => noTestOpen(db, user));
  await limit(`picture:${user.id}`, 10, 600);
  return { text: await readPicture(data, type.mime) };
}));
lumi.post('/lumi/voice', bytes(['audio/*'], 5), slowRoute(STUDENT, async ({ req, user, tx }) => {
  const data = readable(req);
  if (!config.speechUrl) throw new Fail(503, 'Voice questions are not connected yet. Type your question instead.', 'not_connected');
  await tx((db) => noTestOpen(db, user));
  await limit(`voice:${user.id}`, 20, 600);
  return { text: (await transcribe(data, String(req.headers['content-type']))).slice(0, 2000) };
}));

/** Helpful, not right, or ask my teacher. The last two send the question on to a teacher. */
lumi.post('/lumi/messages/:id/:action', route(STUDENT, async ({ req, user, db }) => {
  const action = String(req.params.action);
  if (!['helpful', 'wrong', 'teacher'].includes(action)) throw notFound();
  const m = await db.one(`select * from lumi_messages where id = $1 and user_id = $2 and role = 'buddy'`, [id(req), user.id]);
  if (!m) throw notFound();
  if (action !== 'teacher') await db.one('update lumi_messages set feedback = $2 where id = $1', [m.id, action]);
  if (action === 'helpful') return;
  await limit(`escalate:${user.id}`, 15, 3600);
  const q = await db.one(`select body from lumi_messages where user_id = $1 and role = 'me' and created_at <= $2 order by created_at desc limit 1`, [user.id, m.created_at]);
  const kind = action === 'wrong' ? 'report' : 'help';
  if (await db.one('select 1 as ok from lumi_questions where user_id = $1 and kind = $2 and question = $3 and replied_at is null', [user.id, kind, q?.body ?? ''])) return;
  const code = String(m.sources[0]?.to ?? '').match(/^\/learning\/(\w+)\//)?.[1];
  const subject = code ? (await db.one('select s.id from subjects s join classes k on k.id = $1 and k.grade = s.grade where s.code = $2', [user.classId, code]))?.id : null;
  const x = (await db.one('insert into lumi_questions (user_id, subject_id, kind, question, lumi_answer) values ($1, $2, $3, $4, $5) returning id', [user.id, subject ?? null, kind, q?.body ?? '', m.body]))!;
  const teachers = (await db.all('select distinct teacher_id as id from teaching where class_id = $1 and ($2::uuid is null or subject_id = $2)', [user.classId, subject ?? null])).map((t) => t.id);
  await notify(db, teachers, { type: 'reply', title: kind === 'help' ? `${user.name} needs help` : 'A Lumi answer was reported', body: (q?.body ?? '').slice(0, 140), link: '/teach/lumi', key: `lumi:${x.id}` });
}));

// ---- Teachers ----
const VISIBLE = `case when q.kind = 'wellbeing' then $3 else exists (select 1 from unnest($1::uuid[], $2::uuid[]) x(c, s) where x.c = u.class_id and (q.subject_id is null or x.s = q.subject_id)) end`;
const scopeArgs = async (db: Db, user: User) => { const t = await teachingOf(db, user); return [t.map((x) => x.class_id), t.map((x) => x.subject_id), user.wellbeingLead]; };
lumi.get('/teach/lumi', route(STAFF, async ({ user, db }) => db.all(
  `select q.id, q.kind, q.question, q.lumi_answer as answer, q.reply, q.created_at as at, q.replied_at, r.name as replied_by, u.name as student, k.grade || '-' || k.section as class, s.name as subject
   from lumi_questions q join users u on u.id = q.user_id join classes k on k.id = u.class_id left join subjects s on s.id = q.subject_id left join users r on r.id = q.replied_by where ${VISIBLE}
   order by q.replied_at is not null, (q.kind = 'wellbeing') desc, q.created_at desc limit 200`, await scopeArgs(db, user))));
lumi.post('/teach/lumi/:id/reply', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ reply: z.string().trim().min(2, 'Write a reply.').max(4000) }));
  const q = await db.one(`select q.id, q.kind, q.user_id, q.question, q.replied_at from lumi_questions q join users u on u.id = q.user_id where ${VISIBLE} and q.id = $4 for update of q`, [...(await scopeArgs(db, user)), id(req)]);
  if (!q) throw notFound();
  if (q.replied_at) throw new Fail(409, 'Someone has already replied to this.', 'stale');
  await db.one('update lumi_questions set reply = $2, replied_by = $3, replied_at = now() where id = $1', [q.id, b.reply, user.id]);
  // A wellbeing note is the school's own record of what was done. It is not sent to the student.
  if (q.kind === 'help') await notify(db, [q.user_id], { type: 'reply', title: `${user.name} answered your question`, body: q.question.slice(0, 140), link: '/buddy?replies=1', key: `lumi-reply:${q.id}` });
  await audit(db, user.id, `lumi.${q.kind}.replied`, q.id);
}));
