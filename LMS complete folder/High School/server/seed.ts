import type { ClassNo, Lesson, Question } from '../src/data/types';
import { LESSONS } from './content/lessons';
import { SUBJECTS } from './content/subjects';
import type { Db } from './db';
import { indexResource } from './lumi';
import { hashPassword, temporaryPassword } from './security';

/** From here on this transaction follows the same per-school rules as the running app. */
async function enter(db: Db, tenantId: string) {
  await db.one(`select set_config('app.tenant', $1, true)`, [tenantId]);
  await db.one('set local role lms_app');
}

export async function useSchool(db: Db, slug: string): Promise<string> {
  const t = await db.one('select id from tenants where slug = $1', [slug]);
  if (!t) throw new Error(`There is no school called "${slug}".`);
  await enter(db, t.id);
  return t.id;
}

const questionBody = ([text, options, answer, why]: Question) => JSON.stringify({ text, options, answer, why });

/** Seconds of the built-in animated lesson: one scene of 6 seconds each (see VideoPage). */
const sceneSeconds = (l: Lesson) => (6 + (l.figure ? 1 : 0)) * 6;

/** Adds the subjects, the chapter names and the lessons that were already in this app. It writes no new lesson content. */
export async function addSchool(db: Db, slug: string, name: string, settings = {}) {
  const t = (await db.one('insert into tenants (slug, name, settings) values ($1, $2, $3) returning id', [slug, name, JSON.stringify(settings)]))!;
  await enter(db, t.id);
  for (const grade of [9, 10] as ClassNo[]) {
    for (const [p, s] of SUBJECTS[grade].entries()) {
      const sub = (await db.one('insert into subjects (grade, code, name, short, note, position) values ($1, $2, $3, $4, $5, $6) returning id', [grade, s.id, s.name, s.short, s.note ?? null, p]))!;
      for (const [i, title] of s.chapters.entries()) {
        const n = i + 1;
        const ch = (await db.one('insert into chapters (subject_id, n, title) values ($1, $2, $3) returning id', [sub.id, n, title]))!;
        const l = LESSONS[`${grade}-${s.id}-${n}`];
        if (!l) continue;
        const { practice, test, videoUrl: _unused, ...content } = l;
        const lesson = (await db.one(`insert into resources (chapter_id, kind, title, content, units, status, position) values ($1, 'lesson', $2, $3, 3, 'approved', 1) returning id`, [ch.id, title, JSON.stringify(content)]))!;
        await indexResource(db, lesson.id);
        await db.one(`insert into resources (chapter_id, kind, title, units, status, position) values ($1, 'video', $2, $3, 'approved', 2)`, [ch.id, `${title} – Video Lesson`, sceneSeconds(l)]);
        const add = (q: Question, use: string, core: number | null) => db.one(`insert into questions (chapter_id, type, difficulty, use_in, core_position, body, status) values ($1, 'single', 'medium', $2, $3, $4, 'approved') returning id`, [ch.id, use, core, questionBody(q)]);
        for (const [k, q] of practice.entries()) await add(q, 'practice', k + 1);
        const e = (await db.one(`insert into exams (kind, title, subject_id, chapter_id, minutes, attempts_allowed, status) values ('chapter_test', $1, $2, $3, $4, 0, 'published') returning id`, [`${title} – Chapter Test`, sub.id, ch.id, test.length]))!;
        for (const [k, q] of test.entries()) await db.one(`insert into exam_questions (exam_id, question_id, position, marks, type, body) values ($1, $2, $3, 1, 'single', $4)`, [e.id, (await add(q, 'exam', null))!.id, k + 1, questionBody(q)]);
      }
    }
  }
  return t.id as string;
}

export const addClass = (db: Db, grade: number, section: string) => db.one('insert into classes (grade, section) values ($1, $2) returning id', [grade, section.toUpperCase()]);

interface NewUser { login: string; name: string; role: string; email?: string; class?: string; roll?: string; guardian?: string; phone?: string; teaches?: string; wellbeing?: string; avatar?: string; password?: string }
export async function addUser(db: Db, u: NewUser) {
  const password = u.password ?? temporaryPassword();
  const klass = async (name: string) => {
    const [g, s] = name.trim().split('-');
    const c = await db.one('select id, grade from classes where grade = $1 and section = $2', [Number(g), s?.toUpperCase()]);
    if (!c) throw new Error(`${u.login}: there is no class "${name}".`);
    return c;
  };
  const row = (await db.one(
    `insert into users (login_id, name, role, email, class_id, roll_no, guardian, phone, avatar, wellbeing_lead, password_hash, must_change) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id`,
    [u.login, u.name, u.role, u.email || null, u.role === 'student' ? (await klass(u.class ?? '')).id : null, u.roll || null, u.guardian ?? '', u.phone ?? '', u.avatar ?? 'kavin', u.wellbeing === 'yes', await hashPassword(password), !u.password]))!;
  // "10-A maths; 10-B maths"
  for (const part of (u.teaches ?? '').split(';').filter((x) => x.trim())) {
    const [c, code] = part.trim().split(/\s+/);
    const k = await klass(c);
    const s = await db.one('select id from subjects where grade = $1 and code = $2', [k.grade, code]);
    if (!s) throw new Error(`${u.login}: there is no subject "${code}".`);
    await db.one('insert into teaching (teacher_id, class_id, subject_id) values ($1, $2, $3)', [row.id, k.id, s.id]);
  }
  return { id: row.id as string, login: u.login, password };
}

/** Reads a CSV with a header row. Values may be quoted. */
export async function importUsers(db: Db, csv: string) {
  const rows = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim()).map((l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1]?.replace(/""/g, '"') ?? m[2] ?? '').trim()));
  const head = rows.shift()?.map((h) => h.toLowerCase()) ?? [];
  for (const h of ['login', 'name', 'role']) if (!head.includes(h)) throw new Error(`The file needs a "${h}" column.`);
  const out = [];
  for (const r of rows) { const { password: _never, ...u } = Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])) as any; out.push(await addUser(db, u)); }
  return out;
}

export const DEMO_PASSWORD = 'mango-river-kite';

/** Development only: sample accounts and two assignments. No made-up progress, marks or certificates. */
export async function seedDemo(db: Db) {
  if (await db.one(`select 1 as ok from tenants where slug = 'demo'`)) { console.log('The sample school is already there.'); return; }
  // The Lumi numbers are starting values only. The client has not approved them.
  await addSchool(db, 'demo', 'ALS (sample school)', { lumiDailyLimit: 20, lumiRetentionDays: 90 });
  const a10 = (await addClass(db, 10, 'A'))!, b9 = (await addClass(db, 9, 'B'))!;
  const password = DEMO_PASSWORD;
  const all = (c: string, ...s: string[]) => s.map((x) => `${c} ${x}`).join(';');
  const priya = await addUser(db, { login: 'T-PRIYA', name: 'Ms. Priya S.', role: 'teacher', password, wellbeing: 'yes', teaches: `${all('10-A', 'maths', 'science')};${all('9-B', 'maths')}` });
  await addUser(db, { login: 'T-ARUN', name: 'Mr. Arun V.', role: 'teacher', password, teaches: `${all('10-A', 'maths', 'science', 'english', 'social', 'tamil')};${all('9-B', 'science', 'english', 'social', 'tamil')}` });
  await addUser(db, { login: 'LU10-045', name: 'Kavin R.', role: 'student', password, class: '10-A', roll: '45', avatar: 'kavin' });
  await addUser(db, { login: 'LU10-046', name: 'Divya S.', role: 'student', password, class: '10-A', roll: '46', avatar: 'meera' });
  await addUser(db, { login: 'LU09-032', name: 'Meera S.', role: 'student', password, class: '9-B', roll: '32', avatar: 'meera' });
  const maths = (g: number) => db.one('select id from subjects where grade = $1 and code = $2', [g, 'maths']);
  const add = (cls: string, sub: string, title: string, brief: string[], marks: number, days: number) =>
    db.one(`insert into assignments (class_id, subject_id, title, icon, brief, marks, due_at, created_by) values ($1, $2, $3, 'sheet', $4, $5, date_trunc('day', now()) + make_interval(days => $6, hours => 18, mins => 29), $7)`, [cls, sub, title, JSON.stringify(brief), marks, days, priya.id]);
  await add(a10.id, (await maths(10))!.id, 'Maths – Ch. 3 Practice Set', ['Solve questions 1–8 from the Chapter 3 practice set.', 'Use the substitution method for 1–4 and the elimination method for 5–8.', 'Draw a graph for question 8 and mark the point of intersection.'], 20, 3);
  await add(b9.id, (await maths(9))!.id, 'Maths – Ch. 4 Graph Sheet', ['Draw the graphs of three linear equations from the worksheet.', 'List four solutions for each equation.'], 15, 4);
  console.log(`Sample school ready. Password for every sample account: ${password}
  Students  LU10-045 (Kavin, 10-A)   LU10-046 (Divya, 10-A)   LU09-032 (Meera, 9-B)
  Teachers  T-PRIYA   T-ARUN`);
}
