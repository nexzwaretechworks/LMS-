/**
 * Answers every request the pages make, inside the browser. It follows the same rules and replies
 * that the pages were written for, and keeps all data in this browser (see store.ts).
 */
import { z } from 'zod';
import type { NoteType, QType } from '../data/types';
import { correct, isBlank, newCertificateId, newToken, passwordProblem, showAnswer, showValue, temporaryPassword } from './questions';
import { builtinPdf, seed } from './seed';
import {
  dropFile, iso, keepBuiltinFile, loadDb, loadFiles, localDay, ms, putFile, saveDb, uid, STORAGE_KEY,
  type AnswerRow, type AttemptRow, type ChapterRow, type Db, type ExamRow, type LiveRow, type Outcome, type QBody, type QuestionRow,
  type Range, type ResourceRow, type Role, type Source, type Status, type SubjectRow, type SubmissionRow, type UserRow,
} from './store';

export class Fail extends Error {
  constructor(public status: number, message: string, public code = 'error') { super(message); }
}
const notFound = () => new Fail(404, 'That item is not available.', 'not_found');

interface User { id: string; role: Role; name: string; loginId: string; classId: string | null; mustChange: boolean; wellbeingLead: boolean; session: string }
interface Ctx { params: Record<string, string>; query: URLSearchParams; body: unknown; user: User }
type Out = unknown;

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const GRACE = 5;
const NOTE_TYPES: NoteType[] = ['live', 'assignment', 'exam', 'result', 'reply', 'weekly'];
const defaultPref = (t: NoteType) => ({ in_app: t !== 'weekly', email: false });

let db: Db = null as unknown as Db;

// ---- Start-up ----

let ready: Promise<void> | null = null;
/** Loads the saved data, or creates the sample school the first time. */
export function start() {
  return (ready ??= (async () => {
    db = loadDb() ?? seed();
    saveDb(db);
    for (const f of db.files) if (f.builtin) { const p = builtinPdf(f.builtin); if (p) keepBuiltinFile(f.id, p.blob); }
    await loadFiles(db.files.filter((f) => !f.builtin).map((f) => f.id));
    // Another tab changed the data: use the newer copy.
    window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) { const fresh = loadDb(); if (fresh) db = fresh; } });
  })());
}

// ---- Helpers ----

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pctOf = (score: number | null, max: number) => (score === null || !max ? null : Math.floor((score * 100) / max + 1e-9));
const now = () => Date.now();
const userRow = (id: string) => db.users.find((u) => u.id === id);
const nameOf = (id: string | null) => (id ? userRow(id)?.name ?? null : null);
const classOf = (id: string | null) => db.classes.find((c) => c.id === id);
const subjectOf = (id: string) => db.subjects.find((s) => s.id === id)!;
const chapterOf = (id: string | null) => (id ? db.chapters.find((c) => c.id === id) : undefined);
const byPosition = (a: ResourceRow, b: ResourceRow) => a.position - b.position || ms(a.created_at) - ms(b.created_at);
const gradeOf = (u: User) => { const c = classOf(u.classId); if (!c) throw notFound(); return c; };
const toUser = (u: UserRow, session = ''): User => ({ id: u.id, role: u.role, name: u.name, loginId: u.login_id, classId: u.class_id, mustChange: u.must_change, wellbeingLead: u.wellbeing_lead, session });
const classStudents = (classIds: string[]) => db.users.filter((u) => u.role === 'student' && u.active && classIds.includes(u.class_id ?? '')).map((u) => u.id);
const dateText = (d: string) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, (x) => x.toUpperCase());
const shuffled = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function body<T extends z.ZodType>(raw: unknown, schema: T): z.infer<T> {
  const r = schema.safeParse(raw ?? {});
  if (r.success) return r.data;
  const i = r.error.issues[0];
  throw new Fail(400, i.code === 'custom' || i.message.endsWith('.') ? i.message : `Check ${i.path.join(' ') || 'the form'} and try again.`, 'invalid');
}

function notify(userIds: string[], n: { type: NoteType; title: string; body: string; link: string; key: string }) {
  for (const id of new Set(userIds)) {
    const u = userRow(id);
    if (!u?.active) continue;
    const p = db.prefs.find((x) => x.user_id === id && x.type === n.type) ?? defaultPref(n.type);
    // Email is not connected, so a notification is kept only when it shows in the app.
    if (!p.in_app || db.notifications.some((x) => x.user_id === id && x.key === n.key)) continue;
    db.notifications.push({ id: uid(), user_id: id, ...n, in_app: true, created_at: iso(), read_at: null });
  }
}

function logActivity(user: User, a: { kind: string; title: string; place: string; result: string; key: string }) {
  const day = localDay();
  const old = db.activity.find((x) => x.user_id === user.id && x.key === a.key && x.day === day);
  if (old) Object.assign(old, { result: a.result, title: a.title, at: iso() });
  else db.activity.push({ id: uid(), user_id: user.id, ...a, day, at: iso() });
}

function streakOf(userId: string) {
  const today = new Date(`${localDay()}T00:00`).getTime();
  const days = [...new Set(db.activity.filter((a) => a.user_id === userId).map((a) => Math.round((today - new Date(`${a.day}T00:00`).getTime()) / DAY)))].sort((a, b) => a - b);
  const runs: number[] = [];
  days.forEach((ago, i) => { if (i && ago === days[i - 1] + 1) runs[runs.length - 1]++; else runs.push(1); });
  return { streak: days.length && days[0] <= 1 ? runs[0] : 0, best: Math.max(0, ...runs), week: days.filter((d) => d < 7).length };
}

function awardCertificate(userId: string, key: string, title: string, issuedBy: string | null = null) {
  const u = userRow(userId);
  if (!u || db.certificates.some((c) => c.user_id === userId && c.key === key)) return null;
  const c = { id: uid(), public_id: newCertificateId(), user_id: userId, key, holder: u.name, title, issued_on: localDay(), issued_by: issuedBy, revoked_at: null, revoke_reason: null };
  db.certificates.push(c);
  notify([userId], { type: 'result', title: 'You earned a certificate', body: title, link: '/achievements?tab=certificates', key: `cert:${c.id}` });
  return c;
}

// ---- What a teacher may manage ----

interface Teaching { class_id: string; subject_id: string; grade: number; section: string; subject: string; code: string }
function teachingOf(user: User): Teaching[] {
  const out: Teaching[] = [];
  for (const c of [...db.classes].sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section))) {
    for (const s of db.subjects.filter((x) => x.grade === c.grade).sort((a, b) => a.position - b.position)) {
      if (user.role === 'admin' || db.teaching.some((t) => t.teacher_id === user.id && t.class_id === c.id && t.subject_id === s.id)) out.push({ class_id: c.id, subject_id: s.id, grade: c.grade, section: c.section, subject: s.name, code: s.code });
    }
  }
  return out;
}
const denied = () => new Fail(403, 'This is outside the classes you teach.', 'forbidden');
const canTeach = (user: User, classId: string, subjectId: string) => { if (!teachingOf(user).some((t) => t.class_id === classId && t.subject_id === subjectId)) throw denied(); };
const canTeachSubject = (user: User, subjectId: string) => { if (!teachingOf(user).some((t) => t.subject_id === subjectId)) throw denied(); };
const mySubjects = (user: User) => [...new Set(teachingOf(user).map((t) => t.subject_id))];
function chapterForStaff(user: User, chapterId: string) {
  const c = chapterOf(chapterId);
  if (!c) throw notFound();
  canTeachSubject(user, c.subject_id);
  return c;
}

// ---- Learning progress ----

export interface ChapterState {
  id: string; code: string; n: number; title: string; theory: number; video: number; practice: number; test: number;
  best: number | null; solved: number; total: number; testId: string | null; pct: number; completed: boolean; started: boolean; published: boolean; last: string | null;
}
const progressOf = (userId: string, resourceId: string) => db.progress.find((p) => p.user_id === userId && p.resource_id === resourceId);
const solvedBy = (userId: string, questionId: string) => db.solved.some((s) => s.user_id === userId && s.question_id === questionId);
const chapterTestOf = (chapterId: string) => db.exams.find((e) => e.chapter_id === chapterId && e.kind === 'chapter_test' && e.status === 'published');

/** The single place that decides how far a student is through each chapter. */
function chapterStates(user: User, only?: string): ChapterState[] {
  const grade = gradeOf(user).grade;
  const out: ChapterState[] = [];
  for (const s of db.subjects.filter((x) => x.grade === grade).sort((a, b) => a.position - b.position)) {
    for (const c of db.chapters.filter((x) => x.subject_id === s.id).sort((a, b) => a.n - b.n)) {
      if (only && c.id !== only) continue;
      const res = db.resources.filter((r) => r.chapter_id === c.id && r.status === 'approved').sort(byPosition);
      const pct = (r: ResourceRow) => progressOf(user.id, r.id)?.pct ?? 0;
      const lessons = res.filter((r) => r.kind === 'lesson'), videos = res.filter((r) => r.kind === 'video');
      const core = db.questions.filter((q) => q.chapter_id === c.id && q.status === 'approved' && q.core_position !== null);
      const total = core.length, solved = core.filter((q) => solvedBy(user.id, q.id)).length;
      const test = chapterTestOf(c.id);
      const marked = test ? db.attempts.filter((a) => a.exam_id === test.id && a.user_id === user.id && a.status === 'marked') : [];
      const best = marked.length ? Math.max(...marked.map((a) => pctOf(a.score, a.max_score) ?? 0)) : null;
      const visit = db.visits.find((v) => v.user_id === user.id && v.chapter_id === c.id);
      const done = db.completions.some((x) => x.user_id === user.id && x.chapter_id === c.id);

      const steps: number[] = [];
      const add = (has: boolean, v: number) => { if (has) steps.push(v); return has ? v : 0; };
      const lesson = lessons.length > 0;
      const theory = add(lesson, (lesson ? pct(lessons[0]) : 0) / 100);
      const video = add(lesson && videos.length > 0, (videos.length ? pct(videos[0]) : 0) / 100);
      const practice = add(lesson && total > 0, total ? solved / total : 0);
      const testStep = add(lesson && !!test, (best ?? 0) >= 80 ? 1 : 0);
      const share = lesson ? avg(steps) : (res.length ? Math.round(avg(res.map(pct))) : 0) / 100;
      const full = done ? 1 : 0;
      out.push({
        id: c.id, code: s.code, n: c.n, title: c.title, last: visit?.path ?? null,
        theory: full || theory, video: full || video, practice: full || practice, test: full || testStep,
        best, solved, total, testId: test?.id ?? null, pct: done ? 100 : Math.floor(share * 100 + 1e-6), completed: done, published: res.length > 0,
        started: !done && (share > 0 || best !== null || (res.length > 0 && !!visit)),
      });
    }
  }
  return out;
}

/** Call after anything that can finish a chapter. The reward is given once. */
function checkCompletion(user: User, chapterId: string) {
  const [c] = chapterStates(user, chapterId);
  if (!c || c.completed || !c.published || c.pct < 100) return;
  db.completions.push({ user_id: user.id, chapter_id: chapterId, at: iso() });
  if (!db.points.some((p) => p.user_id === user.id && p.key === `chapter:${chapterId}`)) db.points.push({ user_id: user.id, key: `chapter:${chapterId}`, points: 100, at: iso() });
  const ch = chapterOf(chapterId)!;
  const sub = subjectOf(ch.subject_id);
  const all = db.chapters.filter((x) => x.subject_id === sub.id);
  if (all.every((x) => db.completions.some((cc) => cc.user_id === user.id && cc.chapter_id === x.id))) awardCertificate(user.id, `subject:${sub.id}`, `${sub.name} – All Chapters Completed`);
}

function mergeRanges(list: Range[]): Range[] {
  const out: Range[] = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
const covered = (r: Range[]) => r.reduce((s, [a, b]) => s + b - a, 0);

function resourceRows(user: User, keep: (r: ResourceRow) => boolean) {
  const grade = gradeOf(user).grade;
  const rows = [];
  for (const r of db.resources) {
    const c = chapterOf(r.chapter_id)!, s = subjectOf(c.subject_id);
    if (s.grade !== grade || !keep(r)) continue;
    const p = progressOf(user.id, r.id), b = db.bookmarks.find((x) => x.user_id === user.id && x.resource_id === r.id);
    rows.push({
      sort: [s.position, c.n, r.position, ms(r.created_at)], saved_at: b ? ms(b.at) : 0,
      row: { id: r.id, kind: r.kind, title: r.title, units: r.units, file_id: r.file_id, n: c.n, chapter: c.title, code: s.code, subject: s.name, pct: p?.pct ?? 0, position: p?.position ?? 0, completed_at: p?.completed_at ?? null, updated_at: p?.updated_at ?? null, saved: b?.at ?? null, status: r.status },
    });
  }
  return rows;
}
const inOrder = (rows: ReturnType<typeof resourceRows>) => rows.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.sort[i] !== b.sort[i]) return a.sort[i] - b.sort[i]; return 0; }).map((x) => x.row);
const oneResource = (user: User, id: string) => {
  const [r] = resourceRows(user, (x) => x.id === id && x.status === 'approved');
  if (!r) throw notFound();
  return r.row;
};
const studentChapter = (user: User, code: string, n: number) => {
  const s = db.subjects.find((x) => x.grade === gradeOf(user).grade && x.code === code);
  const c = s && db.chapters.find((x) => x.subject_id === s.id && x.n === n);
  if (!s || !c) throw notFound();
  return { ...c, subject: s.name, code: s.code };
};

// ---- Exams ----

const released = (e: ExamRow) => e.release === 'auto' || !!e.released_at;
const examQs = (examId: string) => db.examQuestions.filter((q) => q.exam_id === examId).sort((a, b) => a.position - b.position);
const qType = (q: { type: QType | null; question_id: string }) => q.type ?? db.questions.find((x) => x.id === q.question_id)!.type;
const qBody = (q: { body: QBody | null; question_id: string }) => q.body ?? db.questions.find((x) => x.id === q.question_id)!.body;

function examsFor(user: User, only?: string) {
  const cls = gradeOf(user);
  const list = db.exams.filter((e) => e.status === 'published' && subjectOf(e.subject_id).grade === cls.grade && (e.kind === 'chapter_test' || e.classes.includes(cls.id)) && (!only || e.id === only));
  const sortKey = (e: ExamRow) => [e.kind === 'exam' ? 0 : 1, ms(e.opens_at ?? e.created_at), subjectOf(e.subject_id).position, chapterOf(e.chapter_id)?.n ?? 0];
  list.sort((a, b) => { const x = sortKey(a), y = sortKey(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
  const t = now();
  return list.map((e) => {
    const qs = examQs(e.id);
    const mine = db.attempts.filter((a) => a.exam_id === e.id && a.user_id === user.id).sort((a, b) => b.n - a.n);
    const open = mine.find((a) => a.status === 'in_progress');
    const marked = mine.filter((a) => a.status === 'marked');
    const best = marked.length ? Math.max(...marked.map((a) => pctOf(a.score, a.max_score) ?? 0)) : null;
    const answered = open ? db.answers.filter((w) => w.attempt_id === open.id && !isBlank(w.value)).length : 0;
    const used = mine.length;
    const live = !!open && ms(open.deadline) > t;
    const left = e.attempts_allowed === 0 || used < e.attempts_allowed;
    const state = live ? 'in_progress' : e.opens_at && ms(e.opens_at) > t ? 'upcoming' : e.closes_at && ms(e.closes_at) <= t ? (used ? 'done' : 'closed') : left ? 'open' : 'done';
    const s = subjectOf(e.subject_id);
    return {
      id: e.id, kind: e.kind, title: e.title, instructions: e.instructions, opens_at: e.opens_at, closes_at: e.closes_at, minutes: e.minutes, attempts_allowed: e.attempts_allowed,
      pass_mark: e.pass_mark, code: s.code, subject: s.name, n: chapterOf(e.chapter_id)?.n ?? null, questions: qs.length, marks: qs.reduce((x, q) => x + q.marks, 0),
      used, open_id: open?.id ?? null, open_deadline: open?.deadline ?? null, answered, last_id: mine[0]?.id ?? null, last_status: mine[0]?.status ?? null,
      best: released(e) ? best : null, state, waiting: !!used && !live && (mine[0]?.status !== 'marked' || !released(e)),
    };
  });
}

/** Best released score in each test or exam. */
function testsFor(userId: string) {
  const out = [];
  for (const e of db.exams) {
    if (!released(e)) continue;
    const marked = db.attempts.filter((a) => a.exam_id === e.id && a.user_id === userId && a.status === 'marked').sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.n - a.n);
    if (!marked.length) continue;
    const a = marked[0];
    out.push({ id: e.id, attempt: a.id, subject: subjectOf(e.subject_id).code, title: e.title, kind: e.kind, score: pctOf(a.score, a.max_score) ?? 0, at: a.submitted_at! });
  }
  return out.sort((a, b) => ms(b.at) - ms(a.at));
}

function afterRelease(attemptId: string) {
  const a = db.attempts.find((x) => x.id === attemptId);
  const e = a && db.exams.find((x) => x.id === a.exam_id);
  if (!a || !e || a.status !== 'marked' || !released(e)) return;
  const pct = pctOf(a.score, a.max_score) ?? 0;
  const student = toUser(userRow(a.user_id)!);
  notify([a.user_id], { type: 'result', title: `Test result: ${pct}%`, body: e.title, link: `/attempts/${a.id}/result`, key: `result:${a.id}` });
  if (e.kind === 'chapter_test' && e.chapter_id) checkCompletion(student, e.chapter_id);
  if (e.certificate && pct >= e.pass_mark) awardCertificate(a.user_id, `exam:${e.id}`, e.title);
}

/** Adds up marks. Written answers wait for a teacher. */
function settle(a: AttemptRow) {
  const list = db.answers.filter((w) => w.attempt_id === a.id);
  const open = list.filter((w) => w.marks === null).length;
  a.score = open ? null : list.reduce((s, w) => s + (w.marks ?? 0), 0);
  a.status = open ? 'marking' : 'marked';
  return open === 0;
}

function submitAttempt(attemptId: string, by: 'student' | 'timer') {
  const a = db.attempts.find((x) => x.id === attemptId);
  if (!a || a.status !== 'in_progress') return;
  a.status = 'marking';
  a.submitted_at = iso(Math.min(now(), ms(a.deadline)));
  a.submitted_by = by;
  for (const q of examQs(a.exam_id)) {
    let w = db.answers.find((x) => x.attempt_id === a.id && x.exam_question_id === q.id);
    if (!w) { w = { attempt_id: a.id, exam_question_id: q.id, value: null, flagged: false, seq: 0, saved_at: iso(), marks: null, feedback: null, marked_by: null }; db.answers.push(w); }
    const ok = isBlank(w.value) ? false : correct(qType(q), qBody(q), w.value);
    w.marks = ok === null ? null : ok ? q.marks : 0;
  }
  settle(a);
  const e = db.exams.find((x) => x.id === a.exam_id)!;
  logActivity(toUser(userRow(a.user_id)!), { kind: 'exam', title: `Took ${e.title}`, place: subjectOf(e.subject_id).name, result: 'Submitted', key: `attempt:${a.id}` });
  afterRelease(a.id);
}

function attemptReview(a: AttemptRow) {
  const order = a.question_order.map((x) => x.q);
  return examQs(a.exam_id).sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id)).map((q, i) => {
    const w = db.answers.find((x) => x.attempt_id === a.id && x.exam_question_id === q.id);
    const type = qType(q), b = qBody(q);
    return { id: q.id, n: i + 1, type, text: b.text, mine: showValue(type, b, w?.value ?? null), right: showAnswer(type, b), why: b.why ?? '', guide: b.guide ?? '', marks: w?.marks ?? null, max: q.marks, feedback: w?.feedback ?? null };
  });
}

// ---- Assignments ----

function assignmentsFor(user: User, only?: string) {
  const list = db.assignments.filter((a) => a.class_id === user.classId && (!only || a.id === only)).map((a) => {
    const s = db.submissions.find((x) => x.assignment_id === a.id && x.user_id === user.id);
    const sub = subjectOf(a.subject_id);
    return {
      id: a.id, title: a.title, icon: a.icon, brief: a.brief, marks: a.marks, due: a.due_at, subject: sub.code, subject_name: sub.name, teacher: nameOf(a.created_by),
      status: s?.status ?? 'todo', body: s?.body ?? null, submitted_at: s?.submitted_at ?? null, late: s ? s.late : null, saved_at: s?.updated_at ?? null, score: s?.marks ?? null,
      feedback: s?.feedback ?? null, marked_at: s?.marked_at ?? null, marked_by: nameOf(s?.marked_by ?? null), files: s ? filesOf(s) : [],
    };
  });
  const sent = (x: { status: string }) => (x.status === 'submitted' || x.status === 'graded' ? 1 : 0);
  return list.sort((a, b) => sent(a) - sent(b) || ms(a.due) - ms(b.due));
}
const filesOf = (s: SubmissionRow) => s.files.map((id) => db.files.find((f) => f.id === id)).filter((f) => !!f).map((f) => ({ id: f.id, name: f.name, size: f.size, scan: f.scan }));
function draft(user: User, aid: string) {
  if (!assignmentsFor(user, aid).length) throw notFound();
  let s = db.submissions.find((x) => x.assignment_id === aid && x.user_id === user.id);
  if (!s) { s = { id: uid(), assignment_id: aid, user_id: user.id, body: '', status: 'draft', updated_at: iso(), submitted_at: null, late: false, marks: null, feedback: null, marked_by: null, marked_at: null, files: [] }; db.submissions.push(s); }
  if (s.status === 'submitted' || s.status === 'graded') throw new Fail(409, 'You have already submitted this assignment.', 'submitted');
  return s;
}

// ---- Live classes ----

const liveState = (l: LiveRow) => (l.status === 'scheduled' && ms(l.ends_at) < now() ? 'missed' : l.status);
function liveFor(user: User, only?: string) {
  return db.live.filter((l) => l.class_id === user.classId && (!only || l.id === only) && ms(l.starts_at) > now() - 120 * DAY)
    .sort((a, b) => (b.status === 'live' ? 1 : 0) - (a.status === 'live' ? 1 : 0) || ms(a.starts_at) - ms(b.starts_at))
    .map((l) => {
      const a = db.attendance.find((x) => x.session_id === l.id && x.user_id === user.id);
      return {
        id: l.id, title: l.title, topic: l.topic, starts: l.starts_at, ends: l.ends_at, started_at: l.started_at, ended_at: l.ended_at, status: liveState(l), recording: l.recording_url,
        subject: subjectOf(l.subject_id).code, teacher: nameOf(l.teacher_id) ?? '', reminder: db.reminders.some((r) => r.session_id === l.id && r.user_id === user.id),
        joined: a?.first_joined ?? null, attendance: a?.teacher_mark ?? null,
      };
    });
}

// ---- Lumi, without an AI service: it answers only from approved lessons ----

const WORRY = [
  /\b(kill|hurt|harm|cut|hang)(ing)?\s+(my ?self|me)\b/i, /\bsuicid/i, /\bend (my|it) (life|all)\b/i, /\b(want|going|wish) (to|i could) (die|disappear)\b/i, /\bdon'?t want to (live|be alive)\b/i,
  /\b(he|she|they|someone|uncle|teacher|father|mother|brother|neighbou?r)\b.{0,40}\b(touch(es|ed|ing)? me|beats? me|hits? me|abus)/i, /\b(being|am|getting) (abused|bullied|blackmailed|threatened)\b/i,
  /தற்கொலை/, /சாக(ணும்| வேண்டும்)/,
];
const WELLBEING_REPLY = 'Thank you for telling me. I am a computer program, so please talk to an adult you trust about this today: a parent, a teacher or your school counsellor.\nI have let the staff member who looks after student wellbeing at your school know that you may need support.\nIf you are in danger now, call Childline on 1098 or the emergency number 112. Both are free.';
const NO_SOURCE = 'I do not have an approved lesson on that yet, so I will not guess. Your teacher can help.';
const GENERIC = /\b(solve|find|what|why|how|explain|example|examples|question|answer|define|definition|meaning|calculate|give|tell|show|difference|between|please|help|class|chapter|lesson)\b/gi;
const STOP = new Set(['the', 'and', 'for', 'are', 'is', 'was', 'were', 'with', 'this', 'that', 'from', 'into', 'about', 'does', 'did', 'can', 'you', 'your', 'our', 'its', 'has', 'have', 'had', 'not', 'when', 'which', 'who', 'whom', 'will', 'would', 'should', 'could', 'there', 'their', 'them', 'they', 'then', 'than', 'also', 'any', 'all', 'some', 'only', 'more', 'most', 'other', 'such', 'very', 'just', 'like']);
const stem = (w: string) => w.replace(/(ing|edly|ed|es|s)$/u, '');
const words = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 3 && !STOP.has(w)).map(stem).filter((w) => w.length >= 2);

interface Chunk { label: string; body: string; subject_id: string; subject: string; code: string; n: number; resource_id: string; kind: string }
function chunksFor(user: User): Chunk[] {
  const grade = gradeOf(user).grade;
  const out: Chunk[] = [];
  for (const r of db.resources) {
    if (r.status !== 'approved') continue;
    const c = chapterOf(r.chapter_id)!, s = subjectOf(c.subject_id);
    if (s.grade !== grade) continue;
    const base = { subject_id: s.id, subject: s.short, code: s.code, n: c.n, resource_id: r.id, kind: r.kind };
    const l = r.content;
    if (r.kind === 'lesson' && l.concept && l.example && l.keyPoints) {
      out.push({ ...base, label: 'Concept', body: [...l.concept, ...(l.equations ?? []).map((e) => `$${e}$`), l.conclusion ?? ''].join('\n') });
      out.push({ ...base, label: 'Worked Example', body: [l.example.problem, ...l.example.steps].join('\n') });
      out.push({ ...base, label: 'Key Points', body: l.keyPoints.join('\n') });
    }
    for (const [i, text] of (l.pages ?? []).entries()) for (let k = 0; k < text.length; k += 1500) out.push({ ...base, label: `page ${i + 1}`, body: text.slice(k, k + 1500) });
  }
  return out;
}
function search(user: User, text: string, max: number): Chunk[] {
  const want = [...new Set(words(text.replace(GENERIC, ' ')))];
  if (!want.length) return [];
  return chunksFor(user).map((c) => {
    const have = words(`${c.body} ${chapterOf(db.resources.find((r) => r.id === c.resource_id)!.chapter_id)!.title}`);
    const score = want.reduce((s, w) => s + (have.includes(w) ? 1 + have.filter((x) => x === w).length / (have.length + 5) : 0), 0);
    return { c, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, max).map((x) => x.c);
}
const sourceOf = (c: Chunk): Source => ({
  label: `${c.subject} Ch. ${c.n}, ${c.label}`,
  to: c.kind === 'lesson' ? `/learning/${c.code}/${c.n}/theory?tab=${({ 'Worked Example': 1, 'Key Points': 2 } as Record<string, number>)[c.label] ?? 0}` : `/resources/${c.resource_id}${c.label.startsWith('page ') ? `?page=${c.label.slice(5)}` : ''}`,
});
const asked = (userId: string) => db.lumiMessages.filter((m) => m.user_id === userId && m.role === 'buddy' && ['answered', 'no_source', 'off_topic', 'unsafe'].includes(m.outcome ?? '') && localDay(m.created_at) === localDay()).length;
const noTestOpen = (user: User) => { if (db.attempts.some((a) => a.user_id === user.id && a.status === 'in_progress' && ms(a.deadline) > now())) throw new Fail(409, 'Lumi is closed while you have a test in progress. Finish the test first.', 'in_test'); };

function card(user: User, intent: string): { text: string; outcome: Outcome; sources: Source[] } {
  const all = chapterStates(user).filter((c) => c.published);
  const none = { text: NO_SOURCE, outcome: 'no_source' as const, sources: [] };
  if (!all.length) return none;
  if (intent === 'plan') {
    const open = all.filter((c) => !c.completed).sort((a, b) => b.pct - a.pct).slice(0, 5);
    if (!open.length) return { text: 'You have finished every chapter that is ready. Use practice sets to revise.', outcome: 'lessons', sources: [{ label: 'Practice', to: '/practice' }] };
    const step = (c: ChapterState) => (c.theory < 1 ? 'read the theory' : c.video < 1 ? 'watch the video' : c.practice < 1 ? `solve ${c.total - c.solved} practice questions` : c.test < 1 ? 'take the chapter test' : 'finish the resources');
    return { text: ['Here is your plan, starting with the chapters closest to done:', ...open.map((c, i) => `Day ${i + 1}: Chapter ${c.n}, ${c.title} (${c.pct}% done). Next, ${step(c)}.`)].join('\n'), outcome: 'lessons', sources: open.map((c) => ({ label: `Ch. ${c.n}, ${c.title}`, to: `/learning/${c.code}/${c.n}` })) };
  }
  // The chapter the student opened last, or the first one ready.
  const grade = gradeOf(user).grade;
  const lessons = db.resources.filter((r) => r.kind === 'lesson' && r.status === 'approved').map((r) => ({ r, c: chapterOf(r.chapter_id)! })).map((x) => ({ ...x, s: subjectOf(x.c.subject_id) })).filter((x) => x.s.grade === grade);
  const seenAt = (chapterId: string) => { const v = db.visits.find((x) => x.user_id === user.id && x.chapter_id === chapterId); return v ? ms(v.at) : -1; };
  lessons.sort((a, b) => seenAt(b.c.id) - seenAt(a.c.id) || a.s.position - b.s.position || a.c.n - b.c.n);
  const last = lessons[0];
  if (!last) return none;
  const at = (label: string, to: string): Source => ({ label: `${last.s.short} Ch. ${last.c.n}, ${label}`, to: `/learning/${last.s.code}/${last.c.n}/${to}` });
  if (intent === 'practice') {
    const qs = shuffled(db.questions.filter((q) => q.chapter_id === last.c.id && q.status === 'approved' && q.use_in !== 'exam' && (q.type === 'single' || q.type === 'truefalse')));
    qs.sort((a, b) => Number(solvedBy(user.id, a.id)) - Number(solvedBy(user.id, b.id)));
    const q = qs[0];
    if (!q) return none;
    return { text: [`Try this one from ${last.c.title}:`, q.body.text, ...(q.body.options ?? []).map((o, i) => `${'ABCDEFGH'[i]}. ${o}`), 'Open practice to answer it and see if you are right.'].join('\n'), outcome: 'lessons', sources: [at('Practice', 'practice')] };
  }
  const l = last.r.content;
  return intent === 'summary'
    ? { text: [`Key points from ${last.c.title}:`, ...(l.keyPoints ?? []).map((k) => `• ${k}`)].join('\n'), outcome: 'lessons', sources: [at('Key Points', 'theory?tab=2')] }
    : { text: [last.c.title, ...(l.concept ?? []), ...(l.equations ?? []).map((e) => `$${e}$`), l.conclusion ?? ''].join('\n'), outcome: 'lessons', sources: [at('Concept', 'theory?tab=0')] };
}
const CARD_TEXT: Record<string, string> = { explain: 'Explain concept', summary: 'Summarize notes', practice: 'Give a practice question', plan: 'Create a study plan' };

// ---- Work that a server would do on a timer ----

function jobs() {
  const t = now();
  if (t - db.lastJobs < 15_000) return;
  db.lastJobs = t;
  for (const a of db.attempts.filter((x) => x.status === 'in_progress' && ms(x.deadline) < t - GRACE * 1000)) submitAttempt(a.id, 'timer');
  for (const l of db.live) if (l.status === 'live' && ms(l.ends_at) < t - 2 * HOUR) { l.status = 'ended'; l.ended_at = l.ends_at; }
  for (const l of db.live) {
    if (l.status !== 'scheduled' || ms(l.starts_at) < t || ms(l.starts_at) > t + db.school.settings.liveReminderMinutes * MIN) continue;
    notify(db.reminders.filter((r) => r.session_id === l.id).map((r) => r.user_id), { type: 'live', title: 'Your class starts soon', body: `${l.title}, ${dateText(l.starts_at)}`, link: `/live/${l.id}`, key: `live-soon:${l.id}` });
  }
  for (const a of db.assignments) {
    if (ms(a.due_at) < t || ms(a.due_at) > t + DAY || ms(a.created_at) > t - HOUR) continue;
    const waiting = classStudents([a.class_id]).filter((u) => ['draft', 'returned', undefined].includes(db.submissions.find((s) => s.assignment_id === a.id && s.user_id === u)?.status));
    notify(waiting, { type: 'assignment', title: 'Assignment due soon', body: `${a.title}, ${dateText(a.due_at)}`, link: `/assignments/${a.id}`, key: `due:${a.id}` });
  }
  for (const e of db.exams) {
    if (e.status !== 'published' || e.kind !== 'exam' || !e.opens_at || !e.closes_at || ms(e.closes_at) <= t || ms(e.opens_at) >= t + DAY) continue;
    const open = ms(e.opens_at) <= t;
    const users = classStudents(e.classes).filter((u) => !db.attempts.some((a) => a.exam_id === e.id && a.user_id === u));
    notify(users, { type: 'exam', title: open ? 'Exam open now' : 'Exam within 24 hours', body: `${e.title}, ${open ? `closes ${dateText(e.closes_at)}` : dateText(e.opens_at)}`, link: `/exams/${e.id}`, key: `exam-${open ? 'open' : 'soon'}:${e.id}:${ms(e.opens_at)}` });
  }
  const keep = db.school.settings.lumiRetentionDays;
  if (keep) db.lumiMessages = db.lumiMessages.filter((m) => ms(m.created_at) > t - keep * DAY);
}

// ---- Routes ----

const ANY: Role[] = ['student', 'teacher', 'admin'], STUDENT: Role[] = ['student'], STAFF: Role[] = ['teacher', 'admin'];
interface RouteDef { method: string; path: RegExp; keys: string[]; roles: Role[] | null; duringChange: boolean; fn: (c: Ctx) => Out | Promise<Out> }
const routes: RouteDef[] = [];
function add(method: string, pattern: string, roles: Role[] | null, fn: RouteDef['fn'], duringChange = false) {
  const keys: string[] = [];
  const path = new RegExp(`^${pattern.replace(/:(\w+)/g, (_m, k: string) => { keys.push(k); return '([^/]+)'; })}$`);
  routes.push({ method, path, keys, roles, duringChange, fn });
}

function currentUser(): User {
  const out = new Fail(401, 'Please log in.', 'signed_out');
  const s = db.session ? db.sessions.find((x) => x.token === db.session) : undefined;
  if (!s) throw out;
  const u = userRow(s.user_id);
  if (!u?.active) throw out;
  s.last_seen = iso();
  return toUser(u, s.token);
}
function startSession(userId: string) {
  const token = newToken();
  db.sessions.push({ token, user_id: userId, user_agent: navigator.userAgent.slice(0, 200), created_at: iso(), last_seen: iso() });
  db.session = token;
}
const findUser = (login: string) => { const l = login.trim().toLowerCase(); return db.users.find((u) => u.login_id.toLowerCase() === l || (u.email ?? '').toLowerCase() === l); };

// Auth
add('GET', '/auth/config', null, () => ({ school: db.school.name, email: false }));
add('POST', '/auth/login', null, ({ body: raw }) => {
  const b = body(raw, z.object({ login: z.string().min(1, 'Enter your ID or email.').max(200), password: z.string().min(1, 'Enter your password.').max(500) }));
  const u = findUser(b.login);
  if (!u || u.password !== b.password || !u.active) throw new Fail(401, 'That ID or password is not right. Please try again.', 'bad_login');
  if (db.session) db.sessions = db.sessions.filter((s) => s.token !== db.session);
  startSession(u.id);
  return { role: u.role, mustChange: u.must_change };
});
add('POST', '/auth/open', null, () => {
  if (!db.openStudent) throw new Fail(404, 'Please log in.', 'login_needed');
  const u = db.users.find((x) => x.login_id.toLowerCase() === db.openStudent!.toLowerCase() && x.role === 'student' && x.active);
  if (!u) throw new Fail(404, 'Please log in.', 'login_needed');
  startSession(u.id);
});
add('POST', '/auth/logout', null, () => { db.sessions = db.sessions.filter((s) => s.token !== db.session); db.session = null; });
add('GET', '/auth/me', ANY, ({ user }) => ({ name: user.name, loginId: user.loginId, role: user.role, mustChange: user.mustChange, wellbeingLead: user.wellbeingLead }), true);
add('POST', '/auth/password', ANY, ({ user, body: raw }) => {
  const b = body(raw, z.object({ current: z.string().max(500), next: z.string().max(500) }));
  const u = userRow(user.id)!;
  if (u.password !== b.current) throw new Fail(400, 'Your current password is not right.', 'bad_password');
  const problem = b.next === b.current ? 'Choose a password you have not used here before.' : passwordProblem(b.next, user.loginId);
  if (problem) throw new Fail(400, problem, 'weak_password');
  u.password = b.next; u.must_change = false;
  db.sessions = db.sessions.filter((s) => s.user_id !== user.id);
  startSession(user.id);
}, true);
add('GET', '/auth/sessions', ANY, ({ user }) => db.sessions.filter((s) => s.user_id === user.id).sort((a, b) => ms(b.last_seen) - ms(a.last_seen))
  .map((s) => ({ device: s.user_agent, since: s.created_at, lastSeen: s.last_seen, current: s.token === user.session })));
add('POST', '/auth/sessions/end-others', ANY, ({ user }) => { db.sessions = db.sessions.filter((s) => s.user_id !== user.id || s.token === user.session); });
add('POST', '/auth/reset-request', null, ({ body: raw }) => {
  body(raw, z.object({ login: z.string().min(1, 'Enter your ID or email.').max(200) }));
  throw new Fail(503, 'Email is not connected yet. Ask your teacher to reset your password.', 'no_email');
});
add('POST', '/auth/reset', null, () => { throw new Fail(400, 'This link has expired or was already used. Ask for a new one.', 'bad_link'); });

// Student dashboard data
const badges = (x: { done: number; high: number; best: number; pages: number; solved: number; rank: number | null; early: number }) => ({
  star: x.done >= 5, crown: x.high >= 1, flame: x.best >= 7, book: x.pages >= 10, target: x.solved >= 20, bolt: x.best >= 5, medal: x.rank !== null && x.rank <= 10, rocket: x.early >= 3,
});
function rankOf(user: User) {
  const mean = (userId: string) => {
    const per = db.exams.filter(released).map((e) => {
      const m = db.attempts.filter((a) => a.exam_id === e.id && a.user_id === userId && a.status === 'marked' && a.max_score);
      return m.length ? Math.max(...m.map((a) => (a.score ?? 0) / a.max_score)) : null;
    }).filter((x): x is number => x !== null);
    return per.length ? avg(per) : null;
  };
  const all = classStudents([user.classId ?? '']).map(mean).filter((x): x is number => x !== null);
  const mine = mean(user.id);
  return mine === null ? null : 1 + all.filter((x) => x > mine + 1e-12).length;
}
add('GET', '/me', STUDENT, ({ user }) => {
  const u = userRow(user.id)!;
  const cls = gradeOf(user);
  const subjects = db.subjects.filter((s) => s.grade === cls.grade).sort((a, b) => a.position - b.position);
  const chapters = chapterStates(user);
  const lessons: Record<string, unknown> = {};
  for (const c of chapters) {
    const r = db.resources.filter((x) => x.chapter_id === c.id && x.kind === 'lesson' && x.status === 'approved').sort(byPosition)[0];
    if (r) lessons[`${c.code}-${c.n}`] = r.content;
  }
  const tests = testsFor(user.id);
  const streak = streakOf(user.id);
  const pages = Math.round(db.progress.filter((p) => p.user_id === user.id && db.resources.find((r) => r.id === p.resource_id)?.kind === 'lesson').reduce((s, p) => s + covered(p.seen), 0));
  const solved = db.solved.filter((s) => s.user_id === user.id).length;
  const early = db.submissions.filter((s) => s.user_id === user.id && s.submitted_at && ms(s.submitted_at) < ms(db.assignments.find((a) => a.id === s.assignment_id)!.due_at) - DAY).length;
  const rank = tests.length ? rankOf(user) : null;
  const noteKey = (chapterId: string) => { const c = chapterOf(chapterId)!; return `${subjectOf(c.subject_id).code}-${c.n}`; };
  return {
    student: { id: u.login_id, email: u.email ?? '', name: u.name, cls: cls.grade, section: cls.section, avatar: u.avatar, rollNo: u.roll_no ?? '', guardian: u.guardian, phone: u.phone },
    subjects: subjects.map((s) => ({ id: s.code, uid: s.id, name: s.name, short: s.short, note: s.note ?? undefined, chapters: chapters.filter((c) => c.code === s.code).map((c) => c.title) })),
    chapters: Object.fromEntries(chapters.map(({ code, ...c }) => [`${code}-${c.n}`, c])),
    lessons,
    resources: inOrder(resourceRows(user, (r) => r.status === 'approved')),
    notes: Object.fromEntries(db.notes.filter((n) => n.user_id === user.id).map((n) => [noteKey(n.chapter_id), n.body])),
    tests, exams: examsFor(user), assignments: assignmentsFor(user), live: liveFor(user),
    points: db.points.filter((p) => p.user_id === user.id).reduce((s, p) => s + p.points, 0), streak: streak.streak, activeDays: streak.week, rank,
    badges: badges({ done: chapters.filter((c) => c.completed).length, high: tests.filter((t) => t.score >= 80).length, best: streak.best, pages, solved, rank, early }),
    certificates: db.certificates.filter((c) => c.user_id === user.id).sort((a, b) => b.issued_on.localeCompare(a.issued_on) || a.public_id.localeCompare(b.public_id))
      .map((c) => ({ id: c.public_id, title: c.title, holder: c.holder, date: c.issued_on, revoked: c.revoked_at })),
    prefs: Object.fromEntries(NOTE_TYPES.map((t) => { const p = db.prefs.find((x) => x.user_id === user.id && x.type === t) ?? defaultPref(t); return [t, { in_app: p.in_app, email: p.email }]; })),
    connected: { email: false, lumi: false, voice: false },
  };
});
add('PUT', '/me/profile', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, z.object({ guardian: z.string().trim().max(120), phone: z.string().trim().max(30).regex(/^[\d +()-]*$/, 'Use only digits, spaces and + in the phone number.') }));
  Object.assign(userRow(user.id)!, { guardian: b.guardian, phone: b.phone });
});
const ChapterRef = z.object({ subject: z.string().max(40), n: z.number().int().positive() });
add('PUT', '/notes', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, ChapterRef.extend({ body: z.string().max(20_000, 'Notes can be up to 20,000 characters.') }));
  const c = studentChapter(user, b.subject, b.n);
  const old = db.notes.find((x) => x.user_id === user.id && x.chapter_id === c.id);
  if (old) Object.assign(old, { body: b.body, updated_at: iso() }); else db.notes.push({ user_id: user.id, chapter_id: c.id, body: b.body, updated_at: iso() });
});
add('PUT', '/visits', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, ChapterRef.extend({ path: z.string().max(200).regex(/^\/(learning|quizzes)\/[\w/-]+$/) }));
  const c = studentChapter(user, b.subject, b.n);
  const old = db.visits.find((x) => x.user_id === user.id && x.chapter_id === c.id);
  if (old) Object.assign(old, { path: b.path, at: iso() }); else db.visits.push({ user_id: user.id, chapter_id: c.id, path: b.path, at: iso() });
});
add('POST', '/resources/:id/progress', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ position: z.number().min(0), seen: z.array(z.tuple([z.number().min(0), z.number().min(0)])).max(50) }));
  const r = oneResource(user, params.id);
  let p = progressOf(user.id, r.id);
  if (!p) { p = { user_id: user.id, resource_id: r.id, seen: [], position: 0, pct: 0, completed_at: null, updated_at: iso(now() - 12_000) }; db.progress.push(p); }
  const agoS = (now() - ms(p.updated_at)) / 1000;
  const fresh = b.seen.map(([x, y]): Range => [Math.min(x, r.units), Math.min(y, r.units)]).filter(([x, y]) => y > x);
  let seen = mergeRanges([...p.seen, ...fresh]);
  // Nobody can watch more than real time allows (double speed plus a little slack).
  if (r.kind === 'video' && covered(seen) - covered(p.seen) > agoS * 2.2 + 5) seen = p.seen;
  const got = covered(seen);
  const pct = r.kind === 'video' && got >= r.units * 0.95 ? 100 : Math.min(100, Math.floor((got / r.units) * 100 + 1e-6));
  const done = pct >= 100, was = !!p.completed_at, before = p.pct;
  Object.assign(p, { seen, position: Math.min(b.position, r.units), pct: Math.max(p.pct, pct), updated_at: iso(), completed_at: p.completed_at ?? (done ? iso() : null) });
  const result = done ? 'Completed' : r.kind === 'pdf' ? `${Math.round(got)} of ${r.units} pages` : `${pct}%`;
  if (pct > 0) logActivity(user, { kind: r.kind, title: `${r.kind === 'video' ? 'Watched' : 'Read'} ${r.title}`, place: `${r.subject} Ch. ${r.n}`, result, key: `resource:${r.id}` });
  if (done && !was) checkCompletion(user, db.resources.find((x) => x.id === r.id)!.chapter_id);
  return { pct: Math.max(pct, before), completed: done || was };
});
add('GET', '/bookmarks', STUDENT, ({ user }) => resourceRows(user, (r) => db.bookmarks.some((b) => b.user_id === user.id && b.resource_id === r.id)).sort((a, b) => b.saved_at - a.saved_at).map((x) => x.row));
add('PUT', '/bookmarks/:id', STUDENT, ({ user, params }) => {
  const r = oneResource(user, params.id);
  if (!db.bookmarks.some((b) => b.user_id === user.id && b.resource_id === r.id)) db.bookmarks.push({ user_id: user.id, resource_id: r.id, at: iso() });
});
add('DELETE', '/bookmarks/:id', STUDENT, ({ user, params }) => { db.bookmarks = db.bookmarks.filter((b) => !(b.user_id === user.id && b.resource_id === params.id)); });
add('GET', '/history', STUDENT, ({ user }) => db.activity.filter((a) => a.user_id === user.id).sort((a, b) => ms(b.at) - ms(a.at)).slice(0, 100)
  .map((a) => ({ id: a.id, kind: a.kind, title: a.title, place: a.place, result: a.result, at: a.at })));
/** Clears study records only. Marks, submissions, exam attempts and certificates are school records and stay. */
add('POST', '/me/reset', STUDENT, ({ user }) => {
  const mine = <T extends { user_id: string }>(l: T[]) => l.filter((x) => x.user_id !== user.id);
  db.progress = mine(db.progress); db.solved = mine(db.solved); db.practiceSets = mine(db.practiceSets);
  db.bookmarks = mine(db.bookmarks); db.notes = mine(db.notes); db.visits = mine(db.visits);
  for (const m of db.lumiMessages) if (m.user_id === user.id) m.cleared = true;
});

// Practice
const practisable = (q: QuestionRow) => q.status === 'approved' && (q.use_in === 'practice' || q.use_in === 'both') && q.type !== 'written';
const inGrade = (q: QuestionRow, grade: number) => subjectOf(chapterOf(q.chapter_id)!.subject_id).grade === grade;
const publicQuestion = (q: QuestionRow) => ({ id: q.id, type: q.type, difficulty: q.difficulty, marks: q.marks, text: q.body.text, options: q.body.options ?? [] });
function solve(user: User, q: QuestionRow) {
  if (!solvedBy(user.id, q.id)) db.solved.push({ user_id: user.id, question_id: q.id, at: iso() });
  const c = chapterOf(q.chapter_id)!, s = subjectOf(c.subject_id);
  const n = db.solved.filter((x) => x.user_id === user.id && db.questions.find((y) => y.id === x.question_id)?.chapter_id === c.id).length;
  logActivity(user, { kind: 'practice', title: `Practised ${s.name} Ch. ${c.n}`, place: `${s.name} Ch. ${c.n}`, result: `${n} solved`, key: `practice:${c.id}` });
  checkCompletion(user, c.id);
}
add('GET', '/practice/chapter/:code/:n', STUDENT, ({ user, params }) => {
  const c = studentChapter(user, params.code, Number(params.n) || 0);
  return db.questions.filter((q) => q.chapter_id === c.id && q.core_position !== null && practisable(q)).sort((a, b) => a.core_position! - b.core_position!)
    .map((q) => ({ ...publicQuestion(q), solved: solvedBy(user.id, q.id) }));
});
add('POST', '/practice/answer', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, z.object({ question: z.string(), value: z.unknown() }));
  const q = db.questions.find((x) => x.id === b.question && x.core_position !== null && practisable(x) && inGrade(x, gradeOf(user).grade));
  if (!q) throw notFound();
  const right = correct(q.type, q.body, b.value);
  if (right) solve(user, q);
  return { right, why: right ? q.body.why : undefined };
});
add('GET', '/practice/options', STUDENT, ({ user }) => {
  const grade = gradeOf(user).grade;
  const counts = new Map<string, { code: string; n: number; difficulty: string; count: number }>();
  for (const q of db.questions.filter((x) => practisable(x) && inGrade(x, grade))) {
    const c = chapterOf(q.chapter_id)!, code = subjectOf(c.subject_id).code, k = `${code}|${c.n}|${q.difficulty}`;
    const row = counts.get(k) ?? { code, n: c.n, difficulty: q.difficulty, count: 0 };
    row.count++; counts.set(k, row);
  }
  return [...counts.values()];
});
add('POST', '/practice/sets', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, z.object({ subject: z.string().max(40), n: z.number().int().positive().nullable(), difficulty: z.enum(['easy', 'medium', 'hard']).nullable(), count: z.number().int().min(1).max(30) }));
  const s = db.subjects.find((x) => x.grade === gradeOf(user).grade && x.code === b.subject);
  if (!s) throw notFound();
  const chapter = b.n ? studentChapter(user, b.subject, b.n).id : null;
  const qs = shuffled(db.questions.filter((q) => chapterOf(q.chapter_id)!.subject_id === s.id && (!chapter || q.chapter_id === chapter) && (!b.difficulty || q.difficulty === b.difficulty) && practisable(q)))
    .sort((x, y) => Number(solvedBy(user.id, x.id)) - Number(solvedBy(user.id, y.id))).slice(0, b.count);
  if (!qs.length) throw new Fail(404, 'No approved questions match yet. Try another chapter or level.', 'none');
  const set = { id: uid(), user_id: user.id, chapter_id: chapter, subject_id: s.id, question_ids: qs.map((q) => q.id), answers: {}, created_at: iso(), finished_at: null };
  db.practiceSets.push(set);
  return { id: set.id, questions: qs.map(publicQuestion) };
});
add('POST', '/practice/sets/:id/answers', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ question: z.string(), value: z.unknown() }));
  const set = db.practiceSets.find((x) => x.id === params.id && x.user_id === user.id);
  if (!set || !set.question_ids.includes(b.question)) throw notFound();
  const q = db.questions.find((x) => x.id === b.question)!;
  // Only the first answer counts; asking again returns the same outcome.
  const right = set.answers[q.id] ?? correct(q.type, q.body, b.value) === true;
  if (!(q.id in set.answers)) {
    set.answers[q.id] = right;
    const n = Object.keys(set.answers).length, score = Object.values(set.answers).filter(Boolean).length;
    set.finished_at = n === set.question_ids.length ? iso() : null;
    if (right) solve(user, q);
    logActivity(user, { kind: 'practice', title: `Practised ${n} ${n === 1 ? 'question' : 'questions'}`, place: subjectOf(set.subject_id).name, result: `${score} of ${n}`, key: `set:${set.id}` });
  }
  return { right, answer: showAnswer(q.type, q.body), why: q.body.why };
});

// Exams, for students
const oneExam = (user: User, id: string) => { const [e] = examsFor(user, id); if (!e) throw notFound(); return e; };
const oneAttempt = (user: User, id: string) => { const a = db.attempts.find((x) => x.id === id && x.user_id === user.id); if (!a) throw notFound(); return a; };
const scoreShown = (a: AttemptRow) => (released(db.exams.find((e) => e.id === a.exam_id)!) && a.status === 'marked' ? pctOf(a.score, a.max_score) : null);
const attemptsList = (examId: string, userId: string) => db.attempts.filter((a) => a.exam_id === examId && a.user_id === userId && a.status !== 'in_progress').sort((a, b) => b.n - a.n);
add('GET', '/exams/:id', STUDENT, ({ user, params }) => {
  const e = oneExam(user, params.id);
  const sections: { type: QType; questions: number; marks: number }[] = [];
  for (const q of examQs(e.id)) { const t = qType(q); const s = sections.find((x) => x.type === t); if (s) { s.questions++; s.marks += q.marks; } else sections.push({ type: t, questions: 1, marks: q.marks }); }
  return { ...e, sections, attempts: attemptsList(e.id, user.id).map((a) => ({ id: a.id, n: a.n, submitted_at: a.submitted_at, status: a.status, score: scoreShown(a) })), now: iso() };
});
add('POST', '/exams/:id/attempts', STUDENT, ({ user, params }) => {
  const late = db.attempts.find((a) => a.exam_id === params.id && a.user_id === user.id && a.status === 'in_progress' && ms(a.deadline) <= now());
  if (late) submitAttempt(late.id, 'timer');
  const e = oneExam(user, params.id);
  if (e.open_id) return { id: e.open_id };
  if (e.state !== 'open') throw new Fail(409, e.state === 'upcoming' ? 'This exam is not open yet.' : e.state === 'closed' ? 'This exam has closed.' : 'You have no attempts left.', 'not_open');
  if (!e.questions) throw new Fail(409, 'This exam has no questions yet.', 'not_open');
  const x = db.exams.find((y) => y.id === e.id)!;
  const qs = examQs(e.id);
  // True/False and written questions keep their order; others are mixed only if the teacher asked.
  const order = (x.shuffle ? shuffled(qs) : qs).map((q) => { const o = (qBody(q).options ?? []).map((_, i) => i); return { q: q.id, o: x.shuffle && qType(q) !== 'truefalse' ? shuffled(o) : o }; });
  const a: AttemptRow = {
    id: uid(), exam_id: e.id, user_id: user.id, n: e.used + 1, question_order: order, started_at: iso(),
    deadline: iso(Math.min(now() + e.minutes * MIN, e.closes_at ? ms(e.closes_at) : Infinity)), status: 'in_progress',
    submitted_at: null, submitted_by: null, score: null, max_score: e.marks, recheck_note: null,
  };
  db.attempts.push(a);
  return { id: a.id };
});
add('GET', '/attempts/:id', STUDENT, ({ user, params }) => {
  const a = oneAttempt(user, params.id);
  if (a.status === 'in_progress' && ms(a.deadline) + GRACE * 1000 < now()) submitAttempt(a.id, 'timer');
  const e = db.exams.find((x) => x.id === a.exam_id)!;
  const head = { id: a.id, examId: a.exam_id, title: e.title, kind: e.kind, open: a.status === 'in_progress', deadline: a.deadline, now: iso() };
  if (!head.open) return head;
  const qs = new Map(examQs(a.exam_id).map((q) => [q.id, q]));
  return {
    ...head,
    questions: a.question_order.map(({ q: qid, o }) => {
      const q = qs.get(qid)!, b = qBody(q), w = db.answers.find((x) => x.attempt_id === a.id && x.exam_question_id === qid);
      return { id: q.id, type: qType(q), marks: q.marks, text: b.text, options: o.map((i) => ({ i, text: b.options?.[i] ?? '' })), value: w?.value ?? null, flagged: !!w?.flagged };
    }),
  };
});
const AnswerValue = z.union([z.null(), z.number(), z.string().max(20_000, 'That answer is too long.'), z.array(z.number().int()).max(10)]);
add('PUT', '/attempts/:id/answers', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ answers: z.array(z.object({ question: z.string(), value: AnswerValue, flagged: z.boolean(), seq: z.number().int().positive() })).min(1).max(300) }));
  const a = oneAttempt(user, params.id);
  if (a.status !== 'in_progress' || ms(a.deadline) + GRACE * 1000 < now()) throw new Fail(409, 'Time is up. Your saved answers were submitted.', 'closed');
  const mine = new Set(a.question_order.map((x) => x.q));
  for (const x of b.answers) {
    if (!mine.has(x.question)) throw notFound();
    const w = db.answers.find((y) => y.attempt_id === a.id && y.exam_question_id === x.question);
    if (!w) db.answers.push({ attempt_id: a.id, exam_question_id: x.question, value: x.value, flagged: x.flagged, seq: x.seq, saved_at: iso(), marks: null, feedback: null, marked_by: null } satisfies AnswerRow);
    else if (w.seq < x.seq) Object.assign(w, { value: x.value, flagged: x.flagged, seq: x.seq, saved_at: iso() });
  }
  return { savedAt: iso(), deadline: a.deadline, now: iso() };
});
add('POST', '/attempts/:id/submit', STUDENT, ({ user, params }) => { const a = oneAttempt(user, params.id); submitAttempt(a.id, ms(a.deadline) <= now() ? 'timer' : 'student'); });
add('GET', '/attempts', STUDENT, ({ user }) => db.attempts.filter((a) => a.user_id === user.id && a.status !== 'in_progress').sort((a, b) => ms(b.submitted_at!) - ms(a.submitted_at!)).slice(0, 200).map((a) => {
  const e = db.exams.find((x) => x.id === a.exam_id)!;
  return { id: a.id, n: a.n, submitted_at: a.submitted_at, submitted_by: a.submitted_by, status: a.status, title: e.title, kind: e.kind, subject: subjectOf(e.subject_id).code, released: released(e), score: scoreShown(a) };
}));
add('GET', '/attempts/:id/result', STUDENT, ({ user, params }) => {
  const a = oneAttempt(user, params.id);
  const e = db.exams.find((x) => x.id === a.exam_id)!, s = subjectOf(e.subject_id);
  const history = attemptsList(e.id, user.id).map((x) => ({ id: x.id, n: x.n, submitted_at: x.submitted_at, score: scoreShown(x) }));
  const out = { id: a.id, examId: a.exam_id, title: e.title, kind: e.kind, n: a.n, subject: s.code, subjectName: s.name, chapter: chapterOf(e.chapter_id)?.n ?? null, submittedAt: a.submitted_at, submittedBy: a.submitted_by, passMark: e.pass_mark, history, recheck: a.recheck_note };
  if (a.status === 'in_progress') return { ...out, state: 'in_progress' };
  if (a.status !== 'marked' || !released(e)) return { ...out, state: 'waiting' };
  const review = attemptReview(a);
  const bySection = [...new Set(review.map((r) => r.type))].map((type) => { const l = review.filter((r) => r.type === type); return { type, got: l.reduce((x, r) => x + (r.marks ?? 0), 0), max: l.reduce((x, r) => x + r.max, 0) }; });
  // Until everyone has finished, showing the answers would help students who have not sat the exam yet.
  const hidden = e.kind === 'exam' && !!e.closes_at && ms(e.closes_at) > now();
  return { ...out, state: 'ready', score: a.score, max: a.max_score, pct: pctOf(a.score, a.max_score), bySection, reviewFrom: hidden ? e.closes_at : null, review: hidden ? [] : review.map(({ guide: _guide, ...r }) => r) };
});
add('POST', '/attempts/:id/recheck', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ note: z.string().trim().min(5, 'Say which question and why.').max(1000) }));
  const a = oneAttempt(user, params.id);
  const e = db.exams.find((x) => x.id === a.exam_id)!;
  if (a.status !== 'marked' || !released(e) || e.kind !== 'exam') throw notFound();
  a.recheck_note = b.note;
  if (e.created_by) notify([e.created_by], { type: 'exam', title: `${user.name} asked for a re-check`, body: e.title, link: `/teach/exams/${e.id}/marking`, key: `recheck:${a.id}:${now()}` });
});

// Assignments, for students
add('PUT', '/assignments/:id/draft', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ body: z.string().max(50_000, 'That answer is too long. Attach it as a file.') }));
  const s = draft(user, params.id);
  s.body = b.body; s.updated_at = iso();
  return { saved_at: s.updated_at };
});
const KINDS: Record<string, { kind: 'pdf' | 'docx' | 'image' | 'video'; mime: string }> = {
  pdf: { kind: 'pdf', mime: 'application/pdf' }, docx: { kind: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  jpg: { kind: 'image', mime: 'image/jpeg' }, jpeg: { kind: 'image', mime: 'image/jpeg' }, png: { kind: 'image', mime: 'image/png' }, webp: { kind: 'image', mime: 'image/webp' },
  mp4: { kind: 'video', mime: 'video/mp4' }, webm: { kind: 'video', mime: 'video/webm' },
};
function fileKind(blob: Blob, name: string, allowed: string[], maxMb: number) {
  if (!(blob instanceof Blob) || !blob.size) throw new Fail(415, 'We could not read that file.', 'bad_type');
  const k = KINDS[name.split('.').pop()?.toLowerCase() ?? ''];
  if (!k || !allowed.includes(k.kind)) throw new Fail(415, `Choose a ${allowed.map((a) => (a === 'docx' ? 'Word (.docx)' : a === 'image' ? 'JPG, PNG or WebP' : a.toUpperCase())).join(', ')} file.`, 'bad_type');
  if (blob.size > maxMb * 1024 * 1024) throw new Fail(413, `That file is too large. Choose one under ${maxMb} MB.`, 'too_large');
  return k;
}
add('POST', '/assignments/:id/files', STUDENT, async ({ user, params, query, body: raw }) => {
  const s = draft(user, params.id);
  const name = (query.get('name') ?? 'file').slice(0, 200);
  const k = fileKind(raw as Blob, name, ['pdf', 'docx', 'image'], 10);
  if (s.files.length >= 5) throw new Fail(409, 'You can attach up to 5 files.', 'too_many_files');
  const f = { id: uid(), owner_id: user.id, purpose: 'submission' as const, name, mime: k.mime, size: (raw as Blob).size, scan: 'not_scanned' as const, created_at: iso() };
  await putFile(f.id, raw as Blob);
  db.files.push(f);
  s.files.push(f.id); s.updated_at = iso();
  return { id: f.id, name: f.name, size: f.size, scan: f.scan };
});
add('DELETE', '/assignments/:id/files/:file', STUDENT, async ({ user, params }) => {
  const s = draft(user, params.id);
  if (!s.files.includes(params.file)) throw notFound();
  s.files = s.files.filter((x) => x !== params.file);
  db.files = db.files.filter((f) => f.id !== params.file);
  await dropFile(params.file);
});
add('POST', '/assignments/:id/submit', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ body: z.string().max(50_000, 'That answer is too long. Attach it as a file.') }));
  const s = draft(user, params.id);
  if (!b.body.trim() && !s.files.length) throw new Fail(400, 'Write an answer or attach a file first.', 'empty');
  const a = db.assignments.find((x) => x.id === params.id)!;
  Object.assign(s, { body: b.body.trim(), status: 'submitted', submitted_at: iso(), updated_at: iso(), late: now() > ms(a.due_at) });
  logActivity(user, { kind: 'assignment', title: `Submitted ${a.title}`, place: subjectOf(a.subject_id).name, result: now() > ms(a.due_at) ? 'Late' : 'On time', key: `assignment:${a.id}` });
  if (a.created_by) notify([a.created_by], { type: 'assignment', title: `${user.name} submitted an assignment`, body: a.title, link: `/teach/assignments/${a.id}`, key: `submitted:${s.id}:${now()}` });
});

// Live classes, for students
add('POST', '/live/:id/join', STUDENT, ({ user, params }) => {
  const [l] = liveFor(user, params.id);
  if (!l) throw notFound();
  if (l.status !== 'live') throw new Fail(409, l.status === 'cancelled' ? 'Your teacher cancelled this class.' : l.status === 'scheduled' ? 'Your teacher has not started this class yet.' : 'This class has ended.', 'not_live');
  const a = db.attendance.find((x) => x.session_id === l.id && x.user_id === user.id);
  if (a) Object.assign(a, { first_joined: a.first_joined ?? iso(), last_joined: iso(), joins: a.joins + 1 });
  else db.attendance.push({ session_id: l.id, user_id: user.id, first_joined: iso(), last_joined: iso(), joins: 1, teacher_mark: null, marked_by: null });
  logActivity(user, { kind: 'live', title: `Joined ${l.title}`, place: l.teacher, result: 'Joined', key: `live:${l.id}` });
  // No meeting service is connected, so there is no link to give.
});
add('PUT', '/live/:id/reminder', STUDENT, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ on: z.boolean() }));
  if (!liveFor(user, params.id).length) throw notFound();
  db.reminders = db.reminders.filter((r) => !(r.user_id === user.id && r.session_id === params.id));
  if (b.on) db.reminders.push({ user_id: user.id, session_id: params.id });
});

// Notifications
add('GET', '/notifications', ANY, ({ user }) => {
  const mine = db.notifications.filter((n) => n.user_id === user.id && n.in_app);
  return {
    unread: mine.filter((n) => !n.read_at).length,
    items: [...mine].sort((a, b) => ms(b.created_at) - ms(a.created_at)).slice(0, 100).map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, at: n.created_at, read: !!n.read_at })),
  };
});
add('POST', '/notifications/read', ANY, ({ user, body: raw }) => {
  const b = body(raw, z.object({ ids: z.array(z.string()).max(200).optional() }));
  for (const n of db.notifications) if (n.user_id === user.id && !n.read_at && (!b.ids || b.ids.includes(n.id))) n.read_at = iso();
});
add('PUT', '/notifications/prefs', ANY, ({ user, body: raw }) => {
  const b = body(raw, z.object({ type: z.enum(NOTE_TYPES as [NoteType, ...NoteType[]]), in_app: z.boolean(), email: z.boolean() }));
  db.prefs = db.prefs.filter((p) => !(p.user_id === user.id && p.type === b.type));
  db.prefs.push({ user_id: user.id, type: b.type, in_app: b.in_app, email: b.email });
});

// Lumi
add('GET', '/lumi', STUDENT, ({ user }) => {
  const max = db.school.settings.lumiDailyLimit;
  return {
    lumi: false, voice: false, limit: max, left: max === null ? null : Math.max(0, max - asked(user.id)), keepDays: db.school.settings.lumiRetentionDays,
    messages: db.lumiMessages.filter((m) => m.user_id === user.id && !m.cleared).sort((a, b) => ms(a.created_at) - ms(b.created_at) || (a.role === 'me' ? -1 : 1)).slice(-200)
      .map((m) => ({ id: m.id, role: m.role, body: m.body, input: m.input, outcome: m.outcome, sources: m.sources, feedback: m.feedback, at: m.created_at })),
    questions: db.lumiQuestions.filter((q) => q.user_id === user.id && q.kind === 'help').sort((a, b) => ms(b.created_at) - ms(a.created_at)).slice(0, 30)
      .map((q) => ({ id: q.id, question: q.question, reply: q.reply, at: q.created_at, replied_at: q.replied_at, teacher: nameOf(q.replied_by) })),
  };
});
add('POST', '/lumi/messages', STUDENT, ({ user, body: raw }) => {
  const b = body(raw, z.object({ text: z.string().trim().max(2000, 'Keep your question under 2,000 characters.').default(''), input: z.enum(['text', 'voice', 'picture']).default('text'), intent: z.enum(['explain', 'summary', 'practice', 'plan']).optional() }));
  const text = b.intent ? CARD_TEXT[b.intent] : b.text;
  if (!text) throw new Fail(400, 'Type a question first.', 'invalid');
  let out: { text: string; outcome: Outcome; sources: Source[] };
  let subject: string | null = null;
  const max = db.school.settings.lumiDailyLimit;
  if (WORRY.some((r) => r.test(text))) out = { text: WELLBEING_REPLY, outcome: 'wellbeing', sources: [] };
  else {
    noTestOpen(user);
    if (b.intent) out = card(user, b.intent);
    else {
      if (max !== null && asked(user.id) >= max) throw new Fail(429, 'You have used all your questions for today. You can ask again tomorrow. Practice and lessons are still open.', 'daily_limit');
      // Lumi only shows what the approved lessons say. It never makes up an answer.
      const found = search(user, text, 2);
      out = found.length ? { text: ['This is what your lessons say:', ...found.map((c) => c.body)].join('\n'), outcome: 'lessons', sources: found.map(sourceOf) } : { text: NO_SOURCE, outcome: 'no_source', sources: [] };
      subject = found[0]?.subject_id ?? null;
    }
  }
  const t = now();
  const mine = { id: uid(), user_id: user.id, role: 'me' as const, body: text, input: b.input, outcome: null, sources: [], feedback: null, cleared: false, created_at: iso(t) };
  const reply = { id: uid(), user_id: user.id, role: 'buddy' as const, body: out.text, input: 'text' as const, outcome: out.outcome, sources: out.sources, feedback: null, cleared: false, created_at: iso(t + 1) };
  db.lumiMessages.push(mine, reply);
  if (out.outcome === 'wellbeing') {
    const q = { id: uid(), user_id: user.id, subject_id: null, kind: 'wellbeing' as const, question: text, lumi_answer: '', reply: null, replied_by: null, created_at: iso(), replied_at: null };
    db.lumiQuestions.push(q);
    // The notification leaves out the student's words, in case someone else can see the screen.
    notify(db.users.filter((u) => u.wellbeing_lead && u.active).map((u) => u.id), { type: 'reply', title: 'A student may need support', body: 'Open Lumi Questions to read it.', link: '/teach/lumi', key: `wellbeing:${q.id}` });
  } else logActivity(user, { kind: 'lumi', title: 'Asked Lumi', place: 'AI Study Buddy', result: '', key: 'lumi' });
  const shown = (m: typeof mine | typeof reply) => ({ id: m.id, role: m.role, body: m.body, input: m.input, outcome: m.outcome, sources: m.sources, feedback: m.feedback, at: m.created_at });
  return { messages: [shown(mine), shown(reply)], subject, left: max === null ? null : Math.max(0, max - asked(user.id)) };
});
add('POST', '/lumi/clear', STUDENT, ({ user }) => { for (const m of db.lumiMessages) if (m.user_id === user.id) m.cleared = true; });
add('POST', '/lumi/picture', STUDENT, () => { throw new Fail(503, 'Picture questions are not connected yet. Type your question instead.', 'not_connected'); });
add('POST', '/lumi/voice', STUDENT, () => { throw new Fail(503, 'Voice questions are not connected yet. Type your question instead.', 'not_connected'); });
add('POST', '/lumi/messages/:id/:action', STUDENT, ({ user, params }) => {
  const action = params.action;
  if (!['helpful', 'wrong', 'teacher'].includes(action)) throw notFound();
  const m = db.lumiMessages.find((x) => x.id === params.id && x.user_id === user.id && x.role === 'buddy');
  if (!m) throw notFound();
  if (action !== 'teacher') m.feedback = action as 'helpful' | 'wrong';
  if (action === 'helpful') return;
  const q = db.lumiMessages.filter((x) => x.user_id === user.id && x.role === 'me' && ms(x.created_at) <= ms(m.created_at)).sort((a, b) => ms(b.created_at) - ms(a.created_at))[0];
  const kind = action === 'wrong' ? 'report' : 'help';
  const question = q?.body ?? '';
  if (db.lumiQuestions.some((x) => x.user_id === user.id && x.kind === kind && x.question === question && !x.replied_at)) return;
  const code = String(m.sources[0]?.to ?? '').match(/^\/learning\/(\w+)\//)?.[1];
  const subject = code ? db.subjects.find((s) => s.grade === gradeOf(user).grade && s.code === code)?.id ?? null : null;
  const x = { id: uid(), user_id: user.id, subject_id: subject, kind: kind as 'help' | 'report', question, lumi_answer: m.body, reply: null, replied_by: null, created_at: iso(), replied_at: null };
  db.lumiQuestions.push(x);
  const teachers = [...new Set(db.teaching.filter((t) => t.class_id === user.classId && (!subject || t.subject_id === subject)).map((t) => t.teacher_id))];
  notify(teachers, { type: 'reply', title: kind === 'help' ? `${user.name} needs help` : 'A Lumi answer was reported', body: question.slice(0, 140), link: '/teach/lumi', key: `lumi:${x.id}` });
});

// Certificates
const verifyAddress = (code: string) => `${location.origin}${location.pathname}#/verify/${code}`;
add('GET', '/certificates/:code/qr', STUDENT, async ({ user, params }) => {
  const c = db.certificates.find((x) => x.public_id === params.code && x.user_id === user.id && !x.revoked_at);
  if (!c) throw notFound();
  const url = verifyAddress(c.public_id);
  const QRCode = (await import('qrcode')).default;
  return { url, image: await QRCode.toDataURL(url, { margin: 1, width: 300, errorCorrectionLevel: 'M' }) };
});
add('GET', '/public/certificates/:code', null, ({ params }) => {
  const code = decodeURIComponent(params.code).trim().toUpperCase();
  if (!/^LU(-[2-9A-Z]{4}){3}$/.test(code)) return { result: 'not_found' };
  const c = db.certificates.find((x) => x.public_id === code);
  if (!c) return { result: 'not_found' };
  if (c.revoked_at) return { result: 'withdrawn', on: c.revoked_at };
  return { result: 'valid', id: c.public_id, holder: c.holder, title: c.title, date: c.issued_on, school: db.school.name };
});

// ---- Teachers ----

const studentInScope = (user: User, id: string) => {
  const s = db.users.find((u) => u.id === id && u.role === 'student');
  if (!s || !teachingOf(user).some((t) => t.class_id === s.class_id)) throw notFound();
  return s;
};
add('GET', '/teach/me', STAFF, ({ user }) => {
  const scope = teachingOf(user);
  const subjects = mySubjects(user);
  const pair = (c: string | null, s: string) => scope.some((t) => t.class_id === c && t.subject_id === s);
  const subOfChapter = (id: string) => chapterOf(id)!.subject_id;
  return {
    teaching: scope,
    chapters: db.chapters.filter((c) => subjects.includes(c.subject_id)).sort((a, b) => a.n - b.n).map((c) => ({ id: c.id, subject_id: c.subject_id, n: c.n, title: c.title })),
    counts: {
      submissions: db.submissions.filter((s) => { const a = db.assignments.find((x) => x.id === s.assignment_id)!; return s.status === 'submitted' && pair(a.class_id, a.subject_id); }).length,
      review: db.questions.filter((q) => subjects.includes(subOfChapter(q.chapter_id)) && q.status === 'review' && q.created_by !== user.id).length,
      materials: db.resources.filter((r) => subjects.includes(subOfChapter(r.chapter_id)) && r.status === 'review' && r.created_by !== user.id).length,
      marking: db.attempts.filter((a) => { const e = db.exams.find((x) => x.id === a.exam_id)!; return a.status === 'marking' && pair(userRow(a.user_id)?.class_id ?? null, e.subject_id); }).length,
      lumi: db.lumiQuestions.filter((q) => !q.replied_at && lumiVisible(user, q)).length,
    },
  };
});
add('POST', '/teach/students/:id/reset-password', STAFF, ({ user, params }) => {
  const s = studentInScope(user, params.id);
  const password = temporaryPassword();
  s.password = password; s.must_change = true;
  db.sessions = db.sessions.filter((x) => x.user_id !== s.id);
  if (db.session && !db.sessions.some((x) => x.token === db.session)) db.session = null;
  return { password };
});
add('GET', '/teach/students', STAFF, ({ user }) => {
  const ids = [...new Set(teachingOf(user).map((t) => t.class_id))];
  return db.users.filter((u) => u.role === 'student' && u.active && ids.includes(u.class_id ?? '')).map((u) => ({ u, c: classOf(u.class_id)! }))
    .sort((a, b) => a.c.grade - b.c.grade || a.c.section.localeCompare(b.c.section) || a.u.name.localeCompare(b.u.name))
    .map(({ u, c }) => ({
      id: u.id, name: u.name, login_id: u.login_id, roll_no: u.roll_no, grade: c.grade, section: c.section,
      certificates: db.certificates.filter((x) => x.user_id === u.id).sort((a, b) => b.issued_on.localeCompare(a.issued_on)).map((x) => ({ id: x.id, code: x.public_id, title: x.title, date: x.issued_on, revoked: !!x.revoked_at })),
    }));
});
add('POST', '/teach/students/:id/certificates', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ title: z.string().trim().min(3, 'Write what the certificate is for.').max(120) }));
  const s = studentInScope(user, params.id);
  if (!awardCertificate(s.id, `manual:${b.title.toLowerCase()}`, b.title, user.id)) throw new Fail(409, 'This student already has that certificate.', 'duplicate');
});
add('POST', '/teach/certificates/:id/revoke', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ reason: z.string().trim().min(5, 'Write the reason.').max(500) }));
  const c = db.certificates.find((x) => x.id === params.id && !x.revoked_at);
  if (!c) throw notFound();
  studentInScope(user, c.user_id);
  c.revoked_at = iso(); c.revoke_reason = b.reason;
});

// Approval, shared by questions and materials
const Review = z.object({ action: z.enum(['send', 'approve', 'return', 'withdraw']), note: z.string().trim().max(1000).default('') });
function nextStatus(user: User, x: { status: Status; created_by: string | null }, b: z.infer<typeof Review>): Status {
  const stale = new Fail(409, 'This has already changed. Refresh the page.', 'stale');
  if (b.action === 'send') { if (x.status !== 'draft') throw stale; return 'review'; }
  if (b.action === 'withdraw') { if (x.status === 'withdrawn') throw stale; return 'withdrawn'; }
  if (x.status !== 'review') throw stale;
  if (b.action === 'approve' && x.created_by === user.id) throw new Fail(403, 'Another teacher must approve your work.', 'own_work');
  if (b.action === 'return' && !b.note) throw new Fail(400, 'Say what needs to change.', 'invalid');
  return b.action === 'approve' ? 'approved' : 'draft';
}

// Question bank
const text = (name: string, max: number) => z.string().trim().min(1, `Write the ${name}.`).max(max);
const QuestionInput = z.object({
  chapterId: z.string().min(1, 'Choose a chapter.'), type: z.enum(['single', 'multi', 'truefalse', 'number', 'written']),
  category: text('category', 60), difficulty: z.enum(['easy', 'medium', 'hard']), marks: z.number().int().min(1, 'Marks must be 1 or more.').max(50, 'Marks can be up to 50.'),
  useIn: z.enum(['practice', 'exam', 'both']),
  body: z.object({
    text: text('question', 4000), options: z.array(text('option', 500)).max(8).optional(),
    answer: z.union([z.number(), z.array(z.number().int())]).optional(), tolerance: z.number().min(0).optional(),
    why: z.string().trim().max(2000).default(''), guide: z.string().trim().max(4000).optional(),
  }),
}).superRefine((q, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: 'custom', message });
  const { options = [], answer } = q.body;
  if (q.type === 'single' || q.type === 'multi' || q.type === 'truefalse') {
    if (options.length < 2) return bad('Add at least two options.');
    if (new Set(options).size !== options.length) return bad('Two options are the same.');
    const inList = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < options.length;
    if (q.type === 'multi' ? !Array.isArray(answer) || !answer.length || !answer.every(inList) : !inList(answer)) bad('Mark the correct answer.');
  }
  if (q.type === 'number' && !Number.isFinite(answer)) bad('Enter the correct number.');
  if (q.type === 'written' && !q.body.guide) bad('Add a marking guide.');
});
function bankRow(q: QuestionRow, user: User) {
  const c = chapterOf(q.chapter_id)!, s = subjectOf(c.subject_id);
  return {
    id: q.id, type: q.type, category: q.category, difficulty: q.difficulty, marks: q.marks, body: q.body, use_in: q.use_in, status: q.status, review_note: q.review_note, version: q.version,
    author: nameOf(q.created_by), core: q.core_position !== null, chapter_id: c.id, n: c.n, chapter: c.title, subject_id: s.id, subject: s.name, grade: s.grade,
    exams: db.examQuestions.filter((x) => x.question_id === q.id).length, mine: q.created_by === user.id,
  };
}
const bankSort = (a: { q: QuestionRow; c: ChapterRow; s: SubjectRow }, b: typeof a) =>
  a.s.grade - b.s.grade || a.s.position - b.s.position || a.c.n - b.c.n || (a.q.core_position ?? 1e9) - (b.q.core_position ?? 1e9) || ms(a.q.created_at) - ms(b.q.created_at);
function oneQuestion(user: User, id: string) {
  const q = db.questions.find((x) => x.id === id);
  if (!q || !mySubjects(user).includes(chapterOf(q.chapter_id)!.subject_id)) throw notFound();
  return q;
}
const twin = (chapter: string, t: string, not: string | null) => {
  if (db.questions.some((q) => q.chapter_id === chapter && q.body.text.toLowerCase() === t.toLowerCase() && q.status !== 'withdrawn' && q.id !== not)) throw new Fail(409, 'This chapter already has a question with the same words.', 'duplicate');
};
add('GET', '/teach/questions', STAFF, ({ user }) => {
  const subjects = mySubjects(user);
  return db.questions.map((q) => { const c = chapterOf(q.chapter_id)!; return { q, c, s: subjectOf(c.subject_id) }; }).filter((x) => subjects.includes(x.s.id)).sort(bankSort).map((x) => bankRow(x.q, user));
});
add('POST', '/teach/questions', STAFF, ({ user, body: raw }) => {
  const b = body(raw, QuestionInput);
  chapterForStaff(user, b.chapterId);
  twin(b.chapterId, b.body.text, null);
  const q: QuestionRow = { id: uid(), chapter_id: b.chapterId, type: b.type, category: b.category, difficulty: b.difficulty, marks: b.marks, use_in: b.useIn, body: b.body, core_position: null, status: 'draft', review_note: null, version: 1, created_by: user.id, reviewed_by: null, created_at: iso(), updated_at: iso() };
  db.questions.push(q);
  return { id: q.id };
});
/** A changed question goes back to draft and needs approval again. Published exams keep their own copy. */
add('PUT', '/teach/questions/:id', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, QuestionInput);
  const q = oneQuestion(user, params.id);
  chapterForStaff(user, b.chapterId);
  twin(b.chapterId, b.body.text, q.id);
  if (q.core_position !== null && (b.chapterId !== q.chapter_id || b.type === 'written' || b.useIn === 'exam')) throw new Fail(409, 'This question is part of the chapter’s practice step. It must stay in this chapter as an auto-marked practice question.', 'core');
  Object.assign(q, { chapter_id: b.chapterId, type: b.type, category: b.category, difficulty: b.difficulty, marks: b.marks, use_in: b.useIn, body: b.body, status: 'draft', review_note: null, version: q.version + 1, created_by: user.id, updated_at: iso() });
});
add('POST', '/teach/questions/:id/review', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, Review);
  const q = oneQuestion(user, params.id);
  const status = nextStatus(user, q, b);
  Object.assign(q, { status, review_note: b.note || null, reviewed_by: status === 'approved' ? user.id : q.reviewed_by, updated_at: iso() });
});

// Learning materials
add('GET', '/teach/materials', STAFF, ({ user }) => {
  const subjects = mySubjects(user);
  return db.resources.map((r) => { const c = chapterOf(r.chapter_id)!; return { r, c, s: subjectOf(c.subject_id) }; }).filter((x) => subjects.includes(x.s.id))
    .sort((a, b) => Number(b.r.status === 'review') - Number(a.r.status === 'review') || a.s.grade - b.s.grade || a.s.position - b.s.position || a.c.n - b.c.n || byPosition(a.r, b.r))
    .map(({ r, c, s }) => ({
      id: r.id, kind: r.kind, title: r.title, units: r.units, status: r.status, file_id: r.file_id, mine: r.created_by === user.id, author: nameOf(r.created_by),
      chapter_id: c.id, n: c.n, chapter: c.title, subject_id: s.id, subject: s.name, grade: s.grade, scan: db.files.find((f) => f.id === r.file_id)?.scan ?? null,
    }));
});
async function readPdf(blob: Blob): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const t = await (await doc.getPage(i)).getTextContent();
    pages.push(t.items.map((x) => ('str' in x ? x.str : '')).join(' ').replace(/\s+/g, ' ').trim());
  }
  await doc.destroy();
  return pages;
}
add('POST', '/teach/materials', STAFF, async ({ user, query, body: raw }) => {
  const q = z.object({ chapter: z.string().min(1, 'Choose a chapter.'), title: z.string().trim().min(3, 'Write a title.').max(200), seconds: z.coerce.number().int().min(1).max(6 * 3600).optional() })
    .safeParse({ chapter: query.get('chapter') ?? '', title: query.get('title') ?? '', seconds: query.get('seconds') ?? undefined });
  if (!q.success) throw new Fail(400, q.error.issues[0].message, 'invalid');
  chapterForStaff(user, q.data.chapter);
  const name = (query.get('name') ?? 'file').slice(0, 200);
  const k = fileKind(raw as Blob, name, ['pdf', 'video'], 500);
  if (k.kind === 'pdf' && (raw as Blob).size > 50 * 1024 * 1024) throw new Fail(413, 'That PDF is too large. Choose one under 50 MB.', 'too_large');
  let pages: string[] | null = null;
  if (k.kind === 'pdf') { try { pages = await readPdf(raw as Blob); } catch { throw new Fail(415, 'We could not read that PDF. Check that it opens on this device.', 'bad_type'); } }
  const units = pages ? pages.length : q.data.seconds;
  if (!units) throw new Fail(400, 'We could not read the length of that video.', 'invalid');
  const f = { id: uid(), owner_id: user.id, purpose: 'resource' as const, name, mime: k.mime, size: (raw as Blob).size, scan: 'not_scanned' as const, created_at: iso() };
  await putFile(f.id, raw as Blob);
  db.files.push(f);
  const r: ResourceRow = { id: uid(), chapter_id: q.data.chapter, kind: k.kind as 'pdf' | 'video', title: q.data.title, content: pages ? { pages } : {}, file_id: f.id, units, status: 'review', position: 100, created_by: user.id, reviewed_by: null, created_at: iso() };
  db.resources.push(r);
  return { id: r.id };
});
add('POST', '/teach/materials/:id/review', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, Review);
  const r = db.resources.find((x) => x.id === params.id);
  if (!r) throw notFound();
  chapterForStaff(user, r.chapter_id);
  r.status = nextStatus(user, r, b);
  r.reviewed_by = user.id;
});

// Assignments
const staffAssignment = (user: User, id: string) => {
  const a = db.assignments.find((x) => x.id === id);
  if (!a) throw notFound();
  canTeach(user, a.class_id, a.subject_id);
  return a;
};
add('GET', '/teach/assignments', STAFF, ({ user }) => {
  const scope = teachingOf(user);
  return db.assignments.filter((a) => scope.some((t) => t.class_id === a.class_id && t.subject_id === a.subject_id)).sort((a, b) => ms(b.due_at) - ms(a.due_at)).map((a) => {
    const c = classOf(a.class_id)!, students = classStudents([a.class_id]);
    const subs = db.submissions.filter((s) => s.assignment_id === a.id && students.includes(s.user_id));
    return { id: a.id, title: a.title, due: a.due_at, marks: a.marks, grade: c.grade, section: c.section, subject: subjectOf(a.subject_id).name, students: students.length, to_mark: subs.filter((s) => s.status === 'submitted').length, graded: subs.filter((s) => s.status === 'graded').length };
  });
});
const AssignmentInput = z.object({
  classId: z.string().min(1, 'Choose a class.'), subjectId: z.string().min(1, 'Choose a subject.'), title: z.string().trim().min(3, 'Write a title.').max(200), icon: z.enum(['sheet', 'clipboard', 'essay', 'map']),
  brief: z.array(z.string().trim().min(1).max(1000)).min(1, 'Write the instructions.').max(30), marks: z.number().int().min(1, 'Marks must be 1 or more.').max(500), due: z.coerce.date('Choose a due date and time.'),
});
add('POST', '/teach/assignments', STAFF, ({ user, body: raw }) => {
  const b = body(raw, AssignmentInput);
  canTeach(user, b.classId, b.subjectId);
  if (b.due.getTime() < now()) throw new Fail(400, 'Choose a due date in the future.', 'invalid');
  const a = { id: uid(), class_id: b.classId, subject_id: b.subjectId, title: b.title, icon: b.icon, brief: b.brief, marks: b.marks, due_at: b.due.toISOString(), created_by: user.id, created_at: iso() };
  db.assignments.push(a);
  notify(classStudents([b.classId]), { type: 'assignment', title: 'New assignment', body: `${b.title}, due ${dateText(a.due_at)}`, link: `/assignments/${a.id}`, key: `assignment:${a.id}` });
  return { id: a.id };
});
add('GET', '/teach/assignments/:id', STAFF, ({ user, params }) => {
  const a = staffAssignment(user, params.id);
  const c = classOf(a.class_id)!;
  const students = db.users.filter((u) => u.class_id === a.class_id && u.role === 'student' && u.active).map((u) => {
    const s = db.submissions.find((x) => x.assignment_id === a.id && x.user_id === u.id);
    const sent = s && (s.status === 'submitted' || s.status === 'graded');
    return { student_id: u.id, name: u.name, roll_no: u.roll_no, id: s?.id ?? null, submitted_at: s?.submitted_at ?? null, late: s ? s.late : null, marks: s?.marks ?? null, feedback: s?.feedback ?? null, status: !s || s.status === 'draft' ? null : s.status, body: sent ? s.body : null, files: sent ? filesOf(s) : [] };
  }).sort((x, y) => (x.submitted_at ? ms(x.submitted_at) : Infinity) - (y.submitted_at ? ms(y.submitted_at) : Infinity) || x.name.localeCompare(y.name));
  return { id: a.id, title: a.title, marks: a.marks, due: a.due_at, brief: a.brief, grade: c.grade, section: c.section, subject: subjectOf(a.subject_id).name, students };
});
add('PUT', '/teach/submissions/:id', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ action: z.enum(['grade', 'return']), marks: z.number().min(0, 'Marks cannot be below 0.').optional(), feedback: z.string().trim().max(4000) }));
  const s = db.submissions.find((x) => x.id === params.id);
  if (!s) throw notFound();
  const a = staffAssignment(user, s.assignment_id);
  if (s.status !== 'submitted' && s.status !== 'graded') throw new Fail(409, 'The student has not submitted this yet.', 'not_submitted');
  const link = `/assignments/${a.id}`;
  if (b.action === 'return') {
    if (!b.feedback) throw new Fail(400, 'Tell the student what to change.', 'invalid');
    Object.assign(s, { status: 'returned', feedback: b.feedback, marks: null, marked_by: user.id, marked_at: iso() });
    notify([s.user_id], { type: 'result', title: 'Assignment returned for changes', body: a.title, link, key: `returned:${s.id}:${now()}` });
  } else {
    if (b.marks === undefined) throw new Fail(400, 'Enter the marks.', 'invalid');
    if (b.marks > a.marks) throw new Fail(400, `This assignment is out of ${a.marks}.`, 'invalid');
    Object.assign(s, { status: 'graded', marks: b.marks, feedback: b.feedback, marked_by: user.id, marked_at: iso() });
    notify([s.user_id], { type: 'result', title: `Assignment graded: ${b.marks}/${a.marks}`, body: a.title, link, key: `graded:${s.id}:${now()}` });
  }
});
add('POST', '/teach/assignments/:id/remind', STAFF, ({ user, params }) => {
  const a = staffAssignment(user, params.id);
  const missing = classStudents([a.class_id]).filter((u) => ['draft', 'returned'].includes(db.submissions.find((s) => s.assignment_id === a.id && s.user_id === u)?.status ?? 'draft'));
  notify(missing, { type: 'assignment', title: 'Your teacher is waiting for your work', body: a.title, link: `/assignments/${a.id}`, key: `nudge:${a.id}:${localDay()}` });
  return { count: missing.length };
});

// Live classes
const staffLive = (user: User, id: string) => {
  const l = db.live.find((x) => x.id === id);
  if (!l) throw notFound();
  canTeach(user, l.class_id, l.subject_id);
  return l;
};
add('GET', '/teach/live', STAFF, ({ user }) => {
  const scope = teachingOf(user);
  const rank = (l: LiveRow) => [l.status === 'live' ? 0 : 1, liveState(l) === 'scheduled' ? 0 : 1, liveState(l) === 'scheduled' ? ms(l.starts_at) : 0, -ms(l.starts_at)];
  return db.live.filter((l) => scope.some((t) => t.class_id === l.class_id && t.subject_id === l.subject_id))
    .sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }).slice(0, 100)
    .map((l) => {
      const c = classOf(l.class_id)!;
      return {
        id: l.id, title: l.title, topic: l.topic, starts: l.starts_at, ends: l.ends_at, status: liveState(l), join_url: l.join_url, recording: l.recording_url, started_at: l.started_at, ended_at: l.ended_at,
        grade: c.grade, section: c.section, subject: subjectOf(l.subject_id).name, teacher: nameOf(l.teacher_id), joined: db.attendance.filter((a) => a.session_id === l.id && a.first_joined).length,
      };
    });
});
add('POST', '/teach/live', STAFF, ({ user, body: raw }) => {
  const b = body(raw, z.object({
    classId: z.string().min(1, 'Choose a class.'), subjectId: z.string().min(1, 'Choose a subject.'), title: z.string().trim().min(3, 'Write a title.').max(200), topic: z.string().trim().max(200),
    starts: z.coerce.date('Choose a start time.'), minutes: z.number().int().min(10, 'A class is at least 10 minutes.').max(300),
  }));
  canTeach(user, b.classId, b.subjectId);
  if (b.starts.getTime() < now() - 5 * MIN) throw new Fail(400, 'Choose a start time in the future.', 'invalid');
  const l: LiveRow = { id: uid(), class_id: b.classId, subject_id: b.subjectId, teacher_id: user.id, title: b.title, topic: b.topic, starts_at: b.starts.toISOString(), ends_at: iso(b.starts.getTime() + b.minutes * MIN), join_url: '', status: 'scheduled', started_at: null, ended_at: null, recording_url: null, created_at: iso() };
  db.live.push(l);
  notify(classStudents([b.classId]), { type: 'live', title: 'Live class scheduled', body: `${b.title}, ${dateText(l.starts_at)}`, link: `/live/${l.id}`, key: `live:${l.id}` });
  return { id: l.id };
});
add('POST', '/teach/live/:id/:action', STAFF, ({ user, params }) => {
  const l = staffLive(user, params.id);
  const state = liveState(l);
  const wrong = () => new Fail(409, 'This class has already changed. Refresh the page.', 'stale');
  const students = () => classStudents([l.class_id]);
  switch (params.action) {
    case 'start':
      if (state !== 'scheduled') throw wrong();
      if (ms(l.starts_at) - now() > 30 * MIN) throw new Fail(409, 'You can start a class up to 30 minutes early.', 'early');
      l.status = 'live'; l.started_at = iso();
      notify(students(), { type: 'live', title: 'Your class is live', body: l.title, link: `/live/${l.id}`, key: `live-now:${l.id}` });
      break;
    case 'end':
      if (state !== 'live') throw wrong();
      l.status = 'ended'; l.ended_at = iso();
      break;
    case 'cancel':
      if (state !== 'scheduled') throw wrong();
      l.status = 'cancelled';
      notify(students(), { type: 'live', title: 'Live class cancelled', body: `${l.title}, ${dateText(l.starts_at)}`, link: '/live', key: `live-off:${l.id}` });
      break;
    default: throw notFound();
  }
});
add('GET', '/teach/live/:id/attendance', STAFF, ({ user, params }) => {
  const l = staffLive(user, params.id);
  const late = (l.started_at ? ms(l.started_at) : 0) + db.school.settings.liveLateMinutes * MIN;
  const students = db.users.filter((u) => u.class_id === l.class_id && u.role === 'student' && u.active).sort((a, b) => a.name.localeCompare(b.name)).map((u) => {
    const a = db.attendance.find((x) => x.session_id === l.id && x.user_id === u.id);
    const joined = a?.first_joined ?? null, mark = a?.teacher_mark ?? null;
    return { id: u.id, name: u.name, roll_no: u.roll_no, joined, joins: a?.joins ?? null, mark, shown: mark ?? (!joined ? 'absent' : ms(joined) > late ? 'late' : 'present') };
  });
  return { id: l.id, title: l.title, status: liveState(l), starts: l.starts_at, startedAt: l.started_at, students };
});
add('PUT', '/teach/live/:id/attendance/:student', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ mark: z.enum(['present', 'late', 'absent']).nullable() }));
  const l = staffLive(user, params.id);
  const state = liveState(l);
  if (state !== 'live' && state !== 'ended') throw new Fail(409, 'Attendance opens when the class starts.', 'not_live');
  const s = db.users.find((u) => u.id === params.student && u.class_id === l.class_id && u.role === 'student');
  if (!s) throw notFound();
  const a = db.attendance.find((x) => x.session_id === l.id && x.user_id === s.id);
  if (a) Object.assign(a, { teacher_mark: b.mark, marked_by: user.id });
  else db.attendance.push({ session_id: l.id, user_id: s.id, first_joined: null, last_joined: null, joins: 0, teacher_mark: b.mark, marked_by: user.id });
});

// Exams, for teachers
const staffExam = (user: User, id: string) => {
  const e = db.exams.find((x) => x.id === id);
  if (!e) throw notFound();
  canTeachSubject(user, e.subject_id);
  return e;
};
const myClasses = (user: User, subjectId: string) => teachingOf(user).filter((t) => t.subject_id === subjectId).map((t) => t.class_id);
add('GET', '/teach/exams', STAFF, ({ user }) => {
  const subjects = mySubjects(user);
  return db.exams.filter((e) => subjects.includes(e.subject_id) && e.status !== 'withdrawn').sort((a, b) => (a.kind === b.kind ? ms(b.created_at) - ms(a.created_at) : a.kind === 'exam' ? -1 : 1)).map((e) => {
    const s = subjectOf(e.subject_id), qs = examQs(e.id), at = db.attempts.filter((a) => a.exam_id === e.id);
    const classes = e.classes.map((c) => classOf(c)!).filter(Boolean).sort((a, b) => a.section.localeCompare(b.section)).map((k) => `${k.grade}-${k.section}`).join(', ');
    return {
      id: e.id, kind: e.kind, title: e.title, status: e.status, opens_at: e.opens_at, closes_at: e.closes_at, minutes: e.minutes, release: e.release, released_at: e.released_at, subject: s.name, grade: s.grade,
      n: chapterOf(e.chapter_id)?.n ?? null, classes: classes || null, questions: qs.length, marks: qs.reduce((x, q) => x + q.marks, 0),
      submitted: at.filter((a) => a.status !== 'in_progress').length, to_mark: at.filter((a) => a.status === 'marking').length,
    };
  });
});
const ExamInput = z.object({
  kind: z.enum(['exam', 'chapter_test']), title: z.string().trim().min(3, 'Write a title.').max(200), subjectId: z.string().min(1, 'Choose a subject.'), chapterId: z.string().nullable(), instructions: z.string().trim().max(4000),
  opens: z.coerce.date('Choose when the exam opens.').nullable(), closes: z.coerce.date('Choose when the exam closes.').nullable(),
  minutes: z.number().int().min(1, 'Set the time allowed.').max(300, 'An exam can be up to 300 minutes.'), attempts: z.number().int().min(0).max(20), passMark: z.number().int().min(0).max(100),
  shuffle: z.boolean(), release: z.enum(['auto', 'manual']), certificate: z.boolean(), classes: z.array(z.string()).max(50), questions: z.array(z.object({ id: z.string(), marks: z.number().int().min(1).max(50) })).max(300),
});
function saveExam(user: User, b: z.infer<typeof ExamInput>, existing: ExamRow | null) {
  canTeachSubject(user, b.subjectId);
  for (const c of b.classes) canTeach(user, c, b.subjectId);
  if (b.opens && b.closes && b.closes <= b.opens) throw new Fail(400, 'The exam must close after it opens.', 'invalid');
  if (b.kind === 'chapter_test' && !b.chapterId) throw new Fail(400, 'Choose the chapter for this test.', 'invalid');
  if (b.chapterId && chapterForStaff(user, b.chapterId).subject_id !== b.subjectId) throw new Fail(400, 'That chapter belongs to another subject.', 'invalid');
  const ids = b.questions.map((q) => q.id);
  const ok = db.questions.filter((q) => ids.includes(q.id) && chapterOf(q.chapter_id)!.subject_id === b.subjectId && q.status === 'approved' && (q.use_in === 'exam' || q.use_in === 'both'));
  if (ok.length !== b.questions.length || new Set(ids).size !== ids.length) throw new Fail(400, 'Use each approved exam question from this subject only once.', 'invalid');
  const fields = {
    kind: b.kind, title: b.title, subject_id: b.subjectId, chapter_id: b.chapterId, instructions: b.instructions, opens_at: b.opens?.toISOString() ?? null, closes_at: b.closes?.toISOString() ?? null,
    minutes: b.minutes, attempts_allowed: b.attempts, pass_mark: b.passMark, shuffle: b.shuffle, release: b.release, certificate: b.certificate, classes: [...new Set(b.classes)],
  };
  const e: ExamRow = existing ? Object.assign(existing, fields) : { id: uid(), ...fields, released_at: null, status: 'draft', created_by: user.id, created_at: iso() };
  if (!existing) db.exams.push(e);
  db.examQuestions = db.examQuestions.filter((x) => x.exam_id !== e.id);
  b.questions.forEach((q, i) => db.examQuestions.push({ id: uid(), exam_id: e.id, question_id: q.id, position: i + 1, marks: q.marks, type: null, body: null }));
  return { id: e.id };
}
add('POST', '/teach/exams', STAFF, ({ user, body: raw }) => saveExam(user, body(raw, ExamInput), null));
add('PUT', '/teach/exams/:id', STAFF, ({ user, params, body: raw }) => {
  const e = staffExam(user, params.id);
  if (e.status !== 'draft') throw new Fail(409, 'Move this exam back to draft before changing it.', 'published');
  return saveExam(user, body(raw, ExamInput), e);
});
add('GET', '/teach/exams/:id', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  const s = subjectOf(e.subject_id);
  return {
    ...e, subject: s.name, grade: s.grade, attempts: db.attempts.filter((a) => a.exam_id === e.id).length,
    questions: examQs(e.id).map((x) => ({ id: x.question_id, marks: x.marks, type: qType(x), body: qBody(x), difficulty: db.questions.find((q) => q.id === x.question_id)!.difficulty })),
  };
});
add('POST', '/teach/exams/:id/publish', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  const bad = (m: string) => new Fail(400, m, 'invalid');
  if (e.status !== 'draft') throw new Fail(409, 'This exam is already published.', 'stale');
  if (e.kind === 'exam') {
    if (!e.classes.length) throw bad('Choose at least one class.');
    if (!e.opens_at || !e.closes_at) throw bad('Set when the exam opens and closes.');
    if (ms(e.closes_at) < now()) throw bad('The closing time has already passed.');
    for (const c of e.classes) canTeach(user, c, e.subject_id);
  } else if (chapterTestOf(e.chapter_id!)) throw new Fail(409, 'This chapter already has a published test.', 'duplicate');
  const qs = examQs(e.id);
  if (!qs.length) throw bad('Add at least one question.');
  if (qs.some((x) => db.questions.find((q) => q.id === x.question_id)?.status !== 'approved')) throw bad('One of the questions is no longer approved. Remove it or approve it again.');
  for (const x of qs) { const q = db.questions.find((y) => y.id === x.question_id)!; x.type = q.type; x.body = structuredClone(q.body); }
  e.status = 'published'; e.released_at = null;
  if (e.kind === 'exam') notify(classStudents(e.classes), { type: 'exam', title: 'Exam scheduled', body: `${e.title}, ${dateText(e.opens_at!)}`, link: `/exams/${e.id}`, key: `exam:${e.id}:${ms(e.opens_at!)}` });
});
add('POST', '/teach/exams/:id/unpublish', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  if (db.attempts.some((a) => a.exam_id === e.id)) throw new Fail(409, 'Students have already started this exam, so it cannot be changed.', 'started');
  e.status = 'draft';
});
add('DELETE', '/teach/exams/:id', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  if (e.status !== 'draft' || db.attempts.some((a) => a.exam_id === e.id)) throw new Fail(409, 'Only a draft can be deleted.', 'published');
  db.exams = db.exams.filter((x) => x.id !== e.id);
  db.examQuestions = db.examQuestions.filter((x) => x.exam_id !== e.id);
});
add('GET', '/teach/exams/:id/results', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  const mine = myClasses(user, e.subject_id);
  const classes = e.kind === 'exam' ? mine.filter((c) => e.classes.includes(c)) : mine;
  const students = db.users.filter((u) => u.role === 'student' && u.active && classes.includes(u.class_id ?? '')).map((u) => {
    const k = classOf(u.class_id)!;
    const a = db.attempts.filter((x) => x.exam_id === e.id && x.user_id === u.id).sort((x, y) => y.n - x.n)[0];
    return {
      section: k.section, row: {
        id: u.id, name: u.name, class: `${k.grade}-${k.section}`, attempt: a?.id ?? null, n: a?.n ?? null, status: a?.status ?? null, submitted_by: a?.submitted_by ?? null, submitted_at: a?.submitted_at ?? null,
        recheck_note: a?.recheck_note ?? null, score: a?.score ?? null, max_score: a?.max_score ?? null, minutes: a?.submitted_at ? Math.round((ms(a.submitted_at) - ms(a.started_at)) / MIN) : null,
      },
    };
  }).sort((x, y) => Number(x.row.recheck_note === null) - Number(y.row.recheck_note === null) || Number(y.row.status === 'marking') - Number(x.row.status === 'marking') || x.section.localeCompare(y.section) || x.row.name.localeCompare(y.row.name)).map((x) => x.row);
  const sat = db.attempts.filter((a) => a.exam_id === e.id && a.status !== 'in_progress' && classes.includes(userRow(a.user_id)?.class_id ?? ''));
  const questions = examQs(e.id).map((q) => {
    const marks = db.answers.filter((w) => w.exam_question_id === q.id && w.marks !== null && sat.some((a) => a.id === w.attempt_id)).map((w) => w.marks! / q.marks);
    return marks.length ? { n: q.position, text: qBody(q).text, pct: Math.round(100 * avg(marks)) } : null;
  }).filter((x) => x !== null).sort((a, b) => a.pct - b.pct || a.n - b.n);
  return { id: e.id, title: e.title, kind: e.kind, subject: subjectOf(e.subject_id).name, release: e.release, releasedAt: e.released_at, closes: e.closes_at, students, questions };
});
const staffAttempt = (user: User, id: string) => {
  const a = db.attempts.find((x) => x.id === id && x.status !== 'in_progress');
  const e = a && db.exams.find((x) => x.id === a.exam_id);
  if (!a || !e || !myClasses(user, e.subject_id).includes(userRow(a.user_id)?.class_id ?? '')) throw notFound();
  return { a, e };
};
add('GET', '/teach/attempts/:id', STAFF, ({ user, params }) => {
  const { a, e } = staffAttempt(user, params.id);
  return { id: a.id, examId: a.exam_id, title: e.title, student: nameOf(a.user_id), status: a.status, score: a.score, max: a.max_score, recheck: a.recheck_note, review: attemptReview(a) };
});
add('PUT', '/teach/attempts/:id/marks', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ marks: z.array(z.object({ question: z.string(), marks: z.number().min(0, 'Marks cannot be below 0.'), feedback: z.string().trim().max(2000) })).min(1).max(300) }));
  const { a } = staffAttempt(user, params.id);
  for (const m of b.marks) {
    const q = db.examQuestions.find((x) => x.id === m.question && x.exam_id === a.exam_id);
    const w = q && db.answers.find((x) => x.attempt_id === a.id && x.exam_question_id === q.id);
    if (!q || !w) throw notFound();
    if (m.marks > q.marks) throw new Fail(400, `That question is out of ${q.marks}.`, 'invalid');
    Object.assign(w, { marks: m.marks, feedback: m.feedback || null, marked_by: user.id });
  }
  const done = settle(a);
  if (done) { a.recheck_note = null; afterRelease(a.id); }
  return { done };
});
add('POST', '/teach/exams/:id/release', STAFF, ({ user, params }) => {
  const e = staffExam(user, params.id);
  if (e.release !== 'manual' || e.released_at) throw new Fail(409, 'These results are already released.', 'stale');
  for (const c of e.classes) canTeach(user, c, e.subject_id);
  const at = db.attempts.filter((a) => a.exam_id === e.id);
  const writing = at.filter((a) => a.status === 'in_progress').length, marking = at.filter((a) => a.status === 'marking').length;
  if (writing) throw new Fail(409, 'A student is still taking this exam.', 'in_progress');
  if (marking) throw new Fail(409, `${marking} ${marking === 1 ? 'paper still needs' : 'papers still need'} marking.`, 'marking');
  e.released_at = iso();
  for (const a of at.filter((x) => x.status === 'marked')) afterRelease(a.id);
});

// Lumi questions, for teachers
function lumiVisible(user: User, q: { kind: string; user_id: string; subject_id: string | null }) {
  if (q.kind === 'wellbeing') return user.wellbeingLead;
  const cls = userRow(q.user_id)?.class_id;
  return teachingOf(user).some((t) => t.class_id === cls && (!q.subject_id || t.subject_id === q.subject_id));
}
add('GET', '/teach/lumi', STAFF, ({ user }) => db.lumiQuestions.filter((q) => lumiVisible(user, q))
  .sort((a, b) => Number(!!a.replied_at) - Number(!!b.replied_at) || Number(b.kind === 'wellbeing') - Number(a.kind === 'wellbeing') || ms(b.created_at) - ms(a.created_at)).slice(0, 200)
  .map((q) => { const u = userRow(q.user_id)!, k = classOf(u.class_id)!; return { id: q.id, kind: q.kind, question: q.question, answer: q.lumi_answer, reply: q.reply, at: q.created_at, replied_at: q.replied_at, replied_by: nameOf(q.replied_by), student: u.name, class: `${k.grade}-${k.section}`, subject: q.subject_id ? subjectOf(q.subject_id).name : null }; }));
add('POST', '/teach/lumi/:id/reply', STAFF, ({ user, params, body: raw }) => {
  const b = body(raw, z.object({ reply: z.string().trim().min(2, 'Write a reply.').max(4000) }));
  const q = db.lumiQuestions.find((x) => x.id === params.id && lumiVisible(user, x));
  if (!q) throw notFound();
  if (q.replied_at) throw new Fail(409, 'Someone has already replied to this.', 'stale');
  Object.assign(q, { reply: b.reply, replied_by: user.id, replied_at: iso() });
  // A wellbeing note is the school's own record of what was done. It is not sent to the student.
  if (q.kind === 'help') notify([q.user_id], { type: 'reply', title: `${user.name} answered your question`, body: q.question.slice(0, 140), link: '/buddy?replies=1', key: `lumi-reply:${q.id}` });
});

// ---- Entry point ----

/** Answers one request. Throws Fail for anything the page should show as a problem. */
export async function handle(method: string, url: string, raw: unknown): Promise<unknown> {
  await start();
  const u = new URL(url, 'http://local');
  const path = decodeURI(u.pathname);
  const r = routes.find((x) => x.method === method && x.path.test(path));
  if (!r) throw new Fail(404, 'That item is not available.', 'not_found');
  const m = path.match(r.path)!;
  const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
  try {
    jobs();
    let user = null as unknown as User;
    if (r.roles) {
      user = currentUser();
      if (!r.roles.includes(user.role)) throw new Fail(403, 'Your account cannot open this.', 'forbidden');
      if (user.mustChange && !r.duringChange) throw new Fail(403, 'Choose a new password first.', 'must_change');
    }
    const out = await r.fn({ params, query: u.searchParams, body: raw, user });
    // A copy, so a page can never change the saved data by accident.
    return out === undefined ? { ok: true } : JSON.parse(JSON.stringify(out));
  } finally {
    saveDb(db);
  }
}
