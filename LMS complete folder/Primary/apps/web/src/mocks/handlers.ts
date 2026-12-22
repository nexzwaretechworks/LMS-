// MSW handlers implementing docs/api-contract.md against the in-browser mock database.
// Mock-only: the app talks to these exactly as it would to the real API.
import { http, HttpResponse, delay, type HttpResponseResolver } from 'msw';
import type * as T from '@als/api-client';
import {
  db, save, student, contentFor, schoolById, userById, ownerOfContent, journeyFor, chapterView, chapterLocked, badgesFor,
  leaderboardFor, certificatesFor, findCertificate, examsFor, allExams, assignmentsFor, allAssignments, liveSessionsFor,
  type StudentState,
} from './db';
import { USERS, displayName, at, toIso, VIDEO_URL, type MockUser, type School, type ContentSet, type QuizQuestion, type QuizAttemptRecord, type ExamAttemptRecord } from './seed';
import { mockSettings, updateMockSettings } from './settings';

/* ------------------------------------------------------------------ helpers */
const json = <B extends object>(body: B, status = 200) => HttpResponse.json(body as never, { status });
const err = (status: number, code: string, message: string, extra: object = {}) => json({ error: { code, message }, ...extra }, status);
const nowIso = () => toIso(new Date());
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const REFRESH_KEY = 'als-mock-refresh-session'; // stands in for an httpOnly cookie

interface Ctx {
  user: MockUser;
  school: School;
  content: ContentSet;
  st: StudentState;
}

async function gate(request: Request): Promise<Response | null> {
  if (mockSettings.offline) return HttpResponse.error();
  if (mockSettings.latency) await delay(300 + Math.floor(Math.random() * 500));
  if (mockSettings.failPath && mockSettings.failTimes > 0 && new URL(request.url).pathname.startsWith(mockSettings.failPath)) {
    updateMockSettings({ failTimes: mockSettings.failTimes - 1 });
    return err(500, 'server_error', 'Simulated server error.');
  }
  return null;
}

function authenticate(request: Request, allowExpired = false): Ctx | Response {
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const userId = token ? db().tokens[token] : undefined;
  const user = userId ? userById(userId) : undefined;
  if (!user) return err(401, 'unauthorized', 'Please log in again.');
  const school = schoolById(user.schoolId)!;
  if (school.subscriptionExpired && !allowExpired)
    return err(402, 'subscription_expired', "Your school's ALS subscription has ended.", { subscriptionExpired: true });
  return { user, school, content: contentFor(user.schoolId, user.grade)!, st: student(user.id) };
}

type Handler = (ctx: Ctx, info: Parameters<HttpResponseResolver>[0]) => Response | Promise<Response>;

function authed(fn: Handler, opts: { allowExpired?: boolean } = {}): HttpResponseResolver {
  return async (info) => {
    const blocked = await gate(info.request);
    if (blocked) return blocked;
    const ctx = authenticate(info.request, opts.allowExpired);
    if (ctx instanceof Response) return ctx;
    const res = await fn(ctx, info);
    save();
    return res;
  };
}

function publicRoute(fn: (info: Parameters<HttpResponseResolver>[0]) => Response | Promise<Response>): HttpResponseResolver {
  return async (info) => {
    const blocked = await gate(info.request);
    if (blocked) return blocked;
    const res = await fn(info);
    save();
    return res;
  };
}

/** 403 unless the content id belongs to this student's school and class. 404 if it doesn't exist at all. */
function checkOwnership(ctx: Ctx, contentId: string): Response | null {
  const owner = ownerOfContent(contentId);
  if (!owner) return err(404, 'not_found', 'We could not find that.');
  if (owner.schoolId !== ctx.user.schoolId || owner.grade !== ctx.user.grade)
    return err(403, 'forbidden', 'This belongs to another school or class.');
  return null;
}

const param = (info: { params: Record<string, string | readonly string[] | undefined> }, k: string) => String(info.params[k] ?? '');
async function body<B>(request: Request): Promise<B> {
  try {
    return (await request.json()) as B;
  } catch {
    return {} as B;
  }
}
const stripQ = (q: QuizQuestion): T.ChoiceQuestion => ({ id: q.id, prompt: q.prompt, options: q.options });
const userView = (u: MockUser): T.User => ({
  id: u.id, firstName: u.firstName, lastName: u.lastName, displayName: displayName(u),
  avatarUrl: u.avatar ? `avatar:${u.avatar}` : null, className: `Class ${u.grade}`, section: u.section,
});
const issueToken = (userId: string) => {
  const token = `mock.${userId}.${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  db().tokens[token] = userId;
  return token;
};

/* ------------------------------------------------------------------ derived data */
function subjectPercent(ctx: Ctx, subjectId: string): number {
  const s = ctx.content.subjects.find((x) => x.id === subjectId);
  if (ctx.user.id === 'S1001' && s) return s.progressPercent;
  const chs = ctx.content.chapters.filter((c) => c.subjectId === subjectId);
  if (!chs.length) return 0;
  return Math.round(chs.reduce((n, c) => n + Math.min(ctx.st.journey[c.id] ?? 0, 4), 0) / (chs.length * 4) * 100);
}

function currentChapter(ctx: Ctx): T.Chapter | null {
  const views = ctx.content.chapters.map((c) => chapterView(ctx.user, c));
  return views.find((c) => c.status === 'in_progress') ?? views.find((c) => c.status === 'not_started') ?? null;
}

function assignmentStatus(ctx: Ctx, asgId: string) {
  const sub = db().submissions.find((s) => s.userId === ctx.user.id && s.assignmentId === asgId);
  if (!sub) return { status: 'todo' as const, sub: null };
  const graded = new Date(sub.gradeAt).getTime() <= Date.now();
  return { status: graded ? ('graded' as const) : ('submitted' as const), sub };
}

function assignmentView(ctx: Ctx, a: ReturnType<typeof assignmentsFor>[number]): T.Assignment {
  const { status, sub } = assignmentStatus(ctx, a.id);
  return {
    id: a.id, title: a.title, subjectId: a.subjectId, subjectName: a.subjectName, chapterTitle: a.chapterTitle, dueAt: a.dueAt,
    status, instructions: a.instructions, submissionType: a.submissionType, maxMarks: a.maxMarks, questions: a.questions, upload: a.upload,
    submissionId: sub?.id ?? null, marks: status === 'graded' ? sub!.marks : null, feedback: status === 'graded' ? sub!.feedback : null,
    submittedAt: sub?.submittedAt ?? null,
  };
}

function submissionView(ctx: Ctx, id: string): T.Submission | Response {
  const sub = db().submissions.find((s) => s.id === id);
  if (!sub) return err(404, 'not_found', 'Submission not found.');
  if (sub.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your submission.');
  const graded = new Date(sub.gradeAt).getTime() <= Date.now();
  const a = allAssignments().find((x) => x.id === sub.assignmentId);
  const review = graded && a && Object.keys(a.answerKey).length
    ? Object.entries(a.answerKey).map(([qid, ans]) => ({ questionId: qid, correct: (sub.answers[qid] ?? '').trim() === ans, correctAnswer: ans }))
    : null;
  const { userId: _u, idempotencyKey: _k, gradeAt: _g, ...rest } = sub;
  return { ...rest, status: graded ? 'graded' : 'submitted', marks: graded ? sub.marks : null, feedback: graded ? sub.feedback : null, review };
}

function liveView(ctx: Ctx) {
  const now = Date.now();
  return liveSessionsFor(ctx.user).map(({ schoolId: _s, ...s }) => {
    const start = new Date(s.startsAt).getTime();
    const end = new Date(s.endsAt).getTime();
    const status: T.LiveSession['status'] = s.status === 'completed' || now > end ? 'completed' : now >= start - 10 * 60_000 ? 'live' : 'upcoming';
    return { ...s, status, reminderSet: ctx.st.reminders.includes(s.id) };
  });
}

function notificationsFor(ctx: Ctx): T.AppNotification[] {
  const asg = assignmentsFor(ctx.user.schoolId, ctx.user.grade);
  const live = liveSessionsFor(ctx.user)[0];
  const exam = examsFor(ctx.user.schoolId, ctx.user.grade)[0];
  const rank = leaderboardFor(ctx.user).me?.rank ?? 0;
  const list: T.AppNotification[] = [
    { id: 'n-asg-1', kind: 'assignment', title: `${asg[0]!.title} is due tomorrow`, body: 'Due tomorrow at 11:59 PM. You can upload a photo of your work.', createdAt: at(0, 8, 0), read: false, link: `/assignments/${asg[0]!.id}` },
    { id: 'n-asg-2', kind: 'assignment', title: `${asg[1]!.title} is open`, body: 'Your teacher has set a new project.', createdAt: at(-1, 16, 0), read: false, link: `/assignments/${asg[1]!.id}` },
    { id: 'n-rank', kind: 'achievement', title: `You are number ${rank} in your class this week!`, body: 'Keep learning to move up the class leaderboard.', createdAt: at(-1, 12, 0), read: false, link: '/achievements/leaderboard' },
    { id: 'n-live', kind: 'live', title: `${live?.title ?? 'Live class'} today`, body: 'Your live class starts at 4:00 PM.', createdAt: at(-1, 9, 0), read: true, link: live ? `/live/${live.id}` : null },
    { id: 'n-exam', kind: 'exam', title: `${exam?.title ?? 'Exam'} is open`, body: 'You can start it any time before it closes.', createdAt: at(-2, 9, 0), read: true, link: exam ? `/exams/${exam.id}` : null },
  ];
  return list.map((n) => ({ ...n, read: n.read || ctx.st.readNotifications.includes(n.id) }));
}

function streakDays(ctx: Ctx) {
  return ctx.user.id === 'S1001' ? 5 : 2;
}

function streakWeek(days: number) {
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const todayIdx = (new Date().getDay() + 6) % 7; // Monday = 0
  return names.map((day, i) => ({ day, done: i <= todayIdx && i > todayIdx - days }));
}

/* ---------- portfolio helpers ---------- */
/** Work from the classes before this one (read-only history). The demo's promoted student (Meera, Class 6) has Class 5 work. */
function earlierClassHistory(ctx: Ctx): Pick<T.Portfolio, 'completedLessons' | 'submissions'> {
  if (ctx.user.id !== 'S1006') return { completedLessons: [], submissions: [] };
  const c5 = contentFor(ctx.user.schoolId, 5);
  if (!c5) return { completedLessons: [], submissions: [] };
  const byChapter = new Map<string, (typeof c5.lessons)[number]>();
  for (const l of c5.lessons) if (!byChapter.has(l.chapterId)) byChapter.set(l.chapterId, l);
  const firsts = [...byChapter.values()].slice(0, 8);
  const asg = assignmentsFor(ctx.user.schoolId, 5).slice(0, 3);
  return {
    completedLessons: firsts.map((l, i) => ({ lessonId: l.id, title: l.chapterTitle, subjectName: l.subjectName, completedAt: at(-220 + i * 12, 16), grade: 5 })),
    submissions: asg.map((a, i) => ({
      id: `hist-${a.id}`, assignmentId: a.id, title: a.title, subjectName: a.subjectName, submittedAt: at(-200 + i * 20, 17),
      status: 'graded' as const, marks: Math.max(1, a.maxMarks - i), maxMarks: a.maxMarks, grade: 5,
    })),
  };
}

/* ---------- progress helpers ---------- */
type GradedScore = { subjectId: string; kind: 'quiz' | 'exam' | 'assignment'; pct: number; t: number };

/** Older graded work for the demo student in the subjects the seeded quizzes do not cover, so reports have a history. */
function seededScoreHistory(ctx: Ctx): GradedScore[] {
  if (ctx.user.id !== 'S1001') return [];
  const sid = (k: string) => ctx.content.subjects.find((s) => s.theme === k)?.id;
  const rows: [string, number, number][] = [
    ['english', 78, -2], ['science', 72, -3], ['evs', 90, -2],
    ['english', 70, -9], ['science', 66, -10], ['evs', 84, -9],
    ['maths', 76, -40], ['english', 70, -40], ['science', 65, -41], ['evs', 80, -41],
  ];
  return rows.flatMap(([k, pct, day]) => {
    const id = sid(k);
    return id ? [{ subjectId: id, kind: 'assignment' as const, pct, t: new Date(at(day, 15)).getTime() }] : [];
  });
}

/** Every graded quiz, published exam and graded assignment of this student, as a percentage. */
function gradedScores(ctx: Ctx): GradedScore[] {
  const out: GradedScore[] = [];
  for (const a of db().quizAttempts) {
    if (a.userId !== ctx.user.id || !a.submittedAt) continue;
    const q = ctx.content.quizzes.find((x) => x.id === a.quizId);
    if (!q) continue;
    const r = quizResult(a);
    out.push({ subjectId: q.subjectId, kind: 'quiz', pct: (r.score / r.total) * 100, t: new Date(a.submittedAt).getTime() });
  }
  for (const e of db().examAttempts) {
    if (e.userId !== ctx.user.id || !e.submittedAt) continue;
    const exam = examsFor(ctx.user.schoolId, ctx.user.grade).find((x) => x.id === e.examId);
    if (!exam || !exam.resultPublished) continue;
    const correct = exam.questions.filter((q) => e.answers[q.id] === q.answerOptionId).length;
    out.push({ subjectId: exam.subjectId, kind: 'exam', pct: (correct / exam.questions.length) * 100, t: new Date(e.submittedAt).getTime() });
  }
  for (const a of assignmentsFor(ctx.user.schoolId, ctx.user.grade)) {
    const v = assignmentView(ctx, a);
    if (v.status !== 'graded' || v.marks === null || !v.submittedAt) continue;
    out.push({ subjectId: a.subjectId, kind: 'assignment', pct: (v.marks / a.maxMarks) * 100, t: new Date(v.submittedAt).getTime() });
  }
  return [...out, ...seededScoreHistory(ctx)];
}

/** What the student did, newest first, built from their own records. */
function activityFor(ctx: Ctx): T.Progress['activity'] {
  const items: T.Progress['activity'] = [];
  for (const c of ctx.st.completedLessons) {
    const l = ctx.content.lessons.find((x) => x.id === c.lessonId);
    if (l) items.push({ id: `act-lesson-${c.lessonId}-${c.at}`, kind: 'lesson', title: `${l.chapterTitle} Completed`, at: c.at });
  }
  for (const a of db().quizAttempts) {
    if (a.userId !== ctx.user.id || !a.submittedAt) continue;
    const r = quizResult(a);
    items.push({ id: `act-quiz-${a.attemptId}`, kind: 'quiz', title: `Quiz – ${a.name} Completed (${r.score}/${r.total})`, at: a.submittedAt });
  }
  for (const s of db().submissions) {
    if (s.userId !== ctx.user.id) continue;
    const a = assignmentsFor(ctx.user.schoolId, ctx.user.grade).find((x) => x.id === s.assignmentId);
    if (a) items.push({ id: `act-asg-${s.id}`, kind: 'assignment', title: `Assignment – ${a.title} Submitted`, at: s.submittedAt });
  }
  for (const e of db().examAttempts) {
    if (e.userId !== ctx.user.id || !e.submittedAt) continue;
    const exam = examsFor(ctx.user.schoolId, ctx.user.grade).find((x) => x.id === e.examId);
    if (exam) items.push({ id: `act-exam-${e.attemptId}`, kind: 'exam', title: `Exam – ${exam.title} Submitted`, at: e.submittedAt });
  }
  for (const l of liveView(ctx)) {
    if (l.attended) items.push({ id: `act-live-${l.id}`, kind: 'live', title: `Live Class – ${l.subjectName} Attended`, at: l.endsAt });
  }
  return items.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 20);
}

function quizStatus(ctx: Ctx, q: ContentSet['quizzes'][number]): T.QuizSummary['status'] {
  const ch = q.chapterId ? ctx.content.chapters.find((c) => c.id === q.chapterId) : null;
  if (ch && chapterLocked(ctx.user, ch)) return 'locked';
  const done = db().quizAttempts.some((a) => a.userId === ctx.user.id && a.quizId === q.id && a.submittedAt);
  return done ? 'completed' : 'available';
}

function quizResult(attempt: QuizAttemptRecord): T.QuizResult {
  const correct = attempt.questions.filter((q) => attempt.answers[q.id] === q.answerOptionId).length;
  const total = attempt.questions.length;
  const pct = correct / total;
  const secs = Math.max(0, Math.round((new Date(attempt.submittedAt!).getTime() - new Date(attempt.startedAt).getTime()) / 1000));
  return {
    attemptId: attempt.attemptId, quizId: attempt.quizId, title: attempt.name,
    score: correct, total, correct, wrong: total - correct, timeTakenSec: Math.min(secs, 600),
    stars: pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : pct >= 0.3 ? 1 : 0, xpAwarded: correct * 3, submittedAt: attempt.submittedAt!,
    review: attempt.questions.map((q) => ({ question: stripQ(q), chosenOptionId: attempt.answers[q.id] ?? null, correctOptionId: q.answerOptionId, explanation: q.explanation })),
  };
}

function examView(ctx: Ctx, e: ReturnType<typeof examsFor>[number]): T.ExamSummary {
  ensureSeedExamAttempt(ctx);
  const attempt = db().examAttempts.find((a) => a.userId === ctx.user.id && a.examId === e.id);
  if (attempt) autoSubmitIfExpired(attempt);
  const now = Date.now();
  let status: T.ExamSummary['status'];
  if (attempt?.submittedAt) status = e.resultPublished ? 'result_published' : 'submitted';
  else if (attempt) status = 'in_progress';
  else if (now < new Date(e.opensAt).getTime()) status = 'upcoming';
  else if (now > new Date(e.closesAt).getTime()) status = 'missed';
  else status = 'open';
  const { schoolId: _s, grade: _g, questions: _q, resultPublished: _r, ...rest } = e;
  return { ...rest, status, attemptId: attempt?.attemptId ?? null };
}

function ensureSeedExamAttempt(ctx: Ctx) {
  const eng = examsFor(ctx.user.schoolId, ctx.user.grade).find((e) => e.resultPublished);
  if (!eng || db().examAttempts.some((a) => a.examId === eng.id && a.userId === ctx.user.id)) return;
  db().examAttempts.push({
    attemptId: uid('exam-attempt'), examId: eng.id, userId: ctx.user.id, serverEndsAt: eng.closesAt,
    answers: Object.fromEntries(eng.questions.map((q, i) => [q.id, i === 0 ? q.options[1]!.id : q.answerOptionId])), submittedAt: at(-6, 10, 25), submitKey: 'seed',
  });
}

function autoSubmitIfExpired(a: ExamAttemptRecord) {
  // Server-authoritative timing: an attempt past its end time is submitted with whatever was saved.
  if (!a.submittedAt && Date.now() > new Date(a.serverEndsAt).getTime()) {
    a.submittedAt = a.serverEndsAt;
    a.submitKey = 'auto-timeout';
  }
}

/* ------------------------------------------------------------------ Ask Lumi (canned, safe) */
const BLOCKED = /\b(kill|hurt|weapon|address|phone number|password|stupid|hate)\b/i;

function lumiAnswer(ctx: Ctx, text: string): { answer: string; sources: T.LumiSource[]; visual?: T.LumiMessage['visual'] } {
  const lessons = ctx.content.lessons;
  const find = (pred: (l: T.Lesson) => boolean) => lessons.find(pred);
  const t = text.toLowerCase();
  if (/rain/.test(t))
    return { answer: 'It rains because tiny water droplets in the clouds join together, become heavy, and fall down as rain. 🌧️', sources: srcs(find((l) => /water/i.test(l.title))), visual: 'rain-cycle' };
  if (/photosynthesis|plant/.test(t))
    return { answer: 'Photosynthesis is how green plants make their own food. They use **sunlight**, **water** and **carbon dioxide**, and give out oxygen. 🌱', sources: srcs(find((l) => /plant/i.test(l.title))), visual: 'photosynthesis' };
  const add = t.match(/(\d+)\s*\+\s*(\d+)/);
  if (add) {
    const [a, b] = [Number(add[1]), Number(add[2])];
    return { answer: `Let's add step by step:\n\n1. Add the ones.\n2. Add the tens.\n3. Add the hundreds.\n\nSo **${a} + ${b} = ${a + b}**. 🌟`, sources: srcs(find((l) => /addition/i.test(l.title))) };
  }
  if (/add|plus|sum/.test(t))
    return { answer: 'Addition means putting numbers together to find the total. For example, **2 + 1 = 3**. 🍎', sources: srcs(find((l) => /addition/i.test(l.title))) };
  return { answer: "That's a great question! I can help with things from your lessons. Try asking about a topic from your subjects, or tap **Ask my teacher**. 😊", sources: [] };
}
const srcs = (l: T.Lesson | undefined): T.LumiSource[] => (l ? [{ lessonId: l.id, title: l.title, subjectName: l.subjectName }] : []);
const lumiLimit = () => mockSettings.lumiDailyLimit;

/* ------------------------------------------------------------------ handlers */
export const handlers = [
  /* ---------- session ---------- */
  http.post('/api/auth/login', publicRoute(async ({ request }) => {
    const b = await body<T.LoginRequest>(request);
    const user = USERS.find((u) => u.schoolId.toLowerCase() === String(b.schoolId ?? '').trim().toLowerCase() && u.id.toLowerCase() === String(b.userId ?? '').trim().toLowerCase());
    if (!user || student(user.id).password !== b.password) return err(401, 'invalid_credentials', 'School ID, Student ID or password is not right.');
    const st = student(user.id);
    const token = issueToken(user.id);
    sessionStorage.setItem(REFRESH_KEY, user.id);
    return json<T.LoginResponse>({ token, user: userView(user), role: 'student', tenantId: user.schoolId, enrolledGrade: user.grade, mustChangePassword: st.mustChangePassword });
  })),
  http.post('/api/auth/refresh', publicRoute(() => {
    const userId = sessionStorage.getItem(REFRESH_KEY);
    if (!userId || !userById(userId)) return err(401, 'no_session', 'No session.');
    return json({ token: issueToken(userId) });
  })),
  http.post('/api/auth/logout', publicRoute(({ request }) => {
    const token = (request.headers.get('Authorization') ?? '').replace('Bearer ', '');
    delete db().tokens[token];
    sessionStorage.removeItem(REFRESH_KEY);
    return json({ ok: true });
  })),
  http.post('/api/auth/change-password', authed(async (ctx, { request }) => {
    const b = await body<{ currentPassword: string; newPassword: string }>(request);
    if (b.currentPassword !== ctx.st.password) return err(422, 'wrong_password', 'Your current password is not right.');
    if (!b.newPassword || b.newPassword.length < 8) return err(422, 'weak_password', 'Use at least 8 characters.');
    ctx.st.password = b.newPassword;
    ctx.st.mustChangePassword = false;
    return json({ ok: true });
  }, { allowExpired: true })),
  http.get('/api/me', authed((ctx) =>
    json<T.Me>({
      user: userView(ctx.user), role: 'student', tenantId: ctx.school.id, tenantName: ctx.school.name, enrolledGrade: ctx.user.grade,
      mustChangePassword: ctx.st.mustChangePassword, subscriptionExpired: ctx.school.subscriptionExpired,
      features: { lumiVoice: ctx.school.id !== 'ALS002', lumiPhoto: true },
    }), { allowExpired: true })),

  /* ---------- dashboard + content ---------- */
  http.get('/api/student/summary', authed((ctx) => {
    const ch = currentChapter(ctx);
    const plan = ch ? journeyFor(ctx.user, ch.id) : null;
    const nextStep = plan?.steps.find((s) => s.status === 'available');
    const sub = ch ? ctx.content.subjects.find((s) => s.id === ch.subjectId)! : null;
    const live = liveView(ctx).filter((s) => s.status !== 'completed').sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const today = new Date().toDateString();
    const todays = live.find((s) => new Date(s.startsAt).toDateString() === today && s.subjectId === ctx.content.subjects[0]?.id) ?? live[0] ?? null;
    const due: T.DueWork[] = [
      ...assignmentsFor(ctx.user.schoolId, ctx.user.grade).map((a) => assignmentView(ctx, a)).filter((a) => a.status === 'todo' && new Date(a.dueAt).getTime() > Date.now())
        .map((a) => ({ id: a.id, kind: 'assignment' as const, title: a.title, subjectId: a.subjectId, subjectTheme: ctx.content.subjects.find((s) => s.id === a.subjectId)?.theme ?? 'maths', dueAt: a.dueAt })),
    ].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const badges = badgesFor(ctx.user.id).filter((b) => b.earned);
    const board = leaderboardFor(ctx.user);
    return json<T.Summary>({
      greetingName: ctx.user.firstName, stars: ctx.st.stars, points: ctx.st.points, streakDays: streakDays(ctx), badgesEarned: badges.length,
      overallProgress: ctx.user.id === 'S1001' ? 65 : Math.round(ctx.content.subjects.reduce((n, s) => n + subjectPercent(ctx, s.id), 0) / Math.max(1, ctx.content.subjects.length)),
      unreadNotifications: notificationsFor(ctx).filter((n) => !n.read).length,
      continueLearning: ch && sub ? { lessonId: `${ch.id}-1`, chapterId: ch.id, subjectId: sub.id, title: ch.title, subjectName: sub.name, step: nextStep?.kind ?? 'theory' } : null,
      todayPlan: plan, dueWork: due, todayLiveClass: todays,
      bookmarks: ctx.st.bookmarks.map((lid) => ctx.content.lessons.find((l) => l.id === lid)).filter(Boolean).map((l) => ({ lessonId: l!.id, chapterId: l!.chapterId, subjectId: l!.subjectId, title: l!.title, subjectName: l!.subjectName })),
      subjectProgress: ctx.content.subjects.slice(0, 4).map((s) => ({ subjectId: s.id, name: s.name, theme: s.theme, percent: subjectPercent(ctx, s.id) })),
      streakWeek: streakWeek(streakDays(ctx)),
      recentBadges: [...badges].sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? '')).slice(0, 3).map((b) => ({ id: b.id, name: b.name })),
      podium: board.entries.slice(0, 3).map((e) => ({ rank: e.rank, displayName: e.displayName })),
    });
  })),
  http.get('/api/student/subjects', authed((ctx) => json(ctx.content.subjects.map((s) => ({ ...s, progressPercent: subjectPercent(ctx, s.id) }))))),
  http.get('/api/subjects/:id/chapters', authed((ctx, info) => {
    const id = param(info, 'id');
    const denied = checkOwnership(ctx, id);
    if (denied) return denied;
    const subject = ctx.content.subjects.find((s) => s.id === id)!;
    return json<T.ChaptersResponse>({
      subject: { ...subject, progressPercent: subjectPercent(ctx, id) }, className: `Class ${ctx.user.grade}`, overallPercent: subjectPercent(ctx, id),
      chapters: ctx.content.chapters.filter((c) => c.subjectId === id).map((c) => chapterView(ctx.user, c)),
    });
  })),
  http.get('/api/chapters/:id/journey', authed((ctx, info) => {
    const id = param(info, 'id');
    return checkOwnership(ctx, id) ?? json(journeyFor(ctx.user, id)!);
  })),
  http.get('/api/lessons/:id', authed((ctx, info) => {
    const id = param(info, 'id');
    const denied = checkOwnership(ctx, id);
    if (denied) return denied;
    const l = ctx.content.lessons.find((x) => x.id === id)!;
    const done = ctx.st.journey[l.chapterId] ?? 0;
    return json<T.Lesson>({
      ...l,
      video: { ...l.video, resumeAtSec: ctx.st.videoPos[id] ?? l.video.resumeAtSec, completed: !!ctx.st.videoDone[id] || done >= 2 },
      bookmarked: ctx.st.bookmarks.includes(id),
    });
  })),
  http.put('/api/lessons/:id/bookmark', authed(async (ctx, info) => {
    const id = param(info, 'id');
    const denied = checkOwnership(ctx, id);
    if (denied) return denied;
    const { bookmarked } = await body<{ bookmarked: boolean }>(info.request);
    ctx.st.bookmarks = ctx.st.bookmarks.filter((b) => b !== id).concat(bookmarked ? [id] : []);
    return json({ bookmarked: !!bookmarked });
  })),

  /* ---------- progress ---------- */
  http.post('/api/progress/events', authed(async (ctx, { request }) => {
    const ev = await body<T.ProgressEvent>(request);
    const denied = checkOwnership(ctx, ev.lessonId);
    if (denied) return denied;
    const lesson = ctx.content.lessons.find((l) => l.id === ev.lessonId)!;
    if (ev.type === 'video.progress') {
      ctx.st.videoPos[ev.lessonId] = ev.position;
      const completed = ev.duration > 0 && ev.position / ev.duration >= 0.9;
      if (completed) ctx.st.videoDone[ev.lessonId] = true;
      return json<T.ProgressEventResult>({ accepted: true, xpAwarded: 0, videoCompleted: !!ctx.st.videoDone[ev.lessonId] });
    }
    if (ctx.st.processedEvents.includes(ev.idempotencyKey))
      return json<T.ProgressEventResult>({ accepted: true, xpAwarded: 0, journey: journeyFor(ctx.user, lesson.chapterId)! });
    const journey = journeyFor(ctx.user, lesson.chapterId)!;
    const step = journey.steps.find((s) => s.kind === ev.step);
    if (!step || step.status === 'locked') return err(409, 'step_locked', 'Finish the earlier steps first.');
    if (ev.step === 'video' && !ctx.st.videoDone[ev.lessonId] && step.status !== 'completed')
      return err(409, 'video_not_finished', 'Watch the video to the end first.');
    let xp = 0;
    if (step.status === 'available') {
      if (ev.step === 'treasure') {
        ctx.st.rewardClaimed[lesson.chapterId] = true;
        xp = 50;
        ctx.st.stars += 50;
      } else {
        ctx.st.journey[lesson.chapterId] = (ctx.st.journey[lesson.chapterId] ?? 0) + 1;
        xp = 10;
        ctx.st.stars += 10;
        if (ctx.st.journey[lesson.chapterId] === 4) ctx.st.completedLessons.push({ lessonId: lesson.id, at: nowIso() });
      }
      ctx.st.points += xp;
    }
    ctx.st.processedEvents.push(ev.idempotencyKey);
    return json<T.ProgressEventResult>({ accepted: true, xpAwarded: xp, journey: journeyFor(ctx.user, lesson.chapterId)! });
  })),
  http.get('/api/progress/me', authed((ctx) => {
    const chapters = ctx.content.chapters.map((c) => chapterView(ctx.user, c));
    const asg = assignmentsFor(ctx.user.schoolId, ctx.user.grade).map((a) => assignmentView(ctx, a));
    const quizzesDone = new Set(db().quizAttempts.filter((a) => a.userId === ctx.user.id && a.submittedAt).map((a) => a.quizId)).size;
    const live = liveView(ctx);
    const scores = gradedScores(ctx);
    const subjects = ctx.content.subjects.map((s): T.SubjectProgress => {
      const chs = chapters.filter((c) => c.subjectId === s.id);
      const sa = asg.filter((a) => a.subjectId === s.id);
      const sl = live.filter((l) => l.subjectId === s.id);
      const quiz = scores.filter((x) => x.subjectId === s.id && x.kind === 'quiz');
      return {
        subjectId: s.id, name: s.name, theme: s.theme, percent: subjectPercent(ctx, s.id),
        chaptersDone: chs.filter((c) => c.status === 'completed').length, chaptersTotal: chs.length,
        avgQuizScore: quiz.length ? Math.round(quiz.reduce((n, x) => n + x.pct, 0) / quiz.length) / 10 : null, avgQuizOutOf: 10,
        assignmentsDone: sa.filter((a) => a.status !== 'todo').length, assignmentsTotal: sa.length,
        liveAttended: sl.filter((l) => l.attended).length, liveTotal: sl.length,
      };
    });
    const overallPercent = ctx.user.id === 'S1001' ? 65 : Math.round(subjects.reduce((n, s) => n + s.percent, 0) / Math.max(1, subjects.length));
    const activity = activityFor(ctx);
    const today = new Date().toDateString();
    const doneToday = (k: T.ProgressActivityKind) => activity.some((x) => x.kind === k && new Date(x.at).toDateString() === today);
    const days = streakDays(ctx);
    const ranked = [...subjects].filter((s) => s.chaptersTotal > 0).sort((x, y) => y.percent - x.percent);
    const best = ranked[0];
    const weakest = ranked.length > 1 ? ranked[ranked.length - 1] : undefined;
    const todo = asg.filter((a) => a.status === 'todo').length;
    const nextLive = live.filter((l) => l.status !== 'completed').sort((x, y) => x.startsAt.localeCompare(y.startsAt))[0];
    const insights: T.Progress['insights'] = [];
    if (best && best.percent > 0) insights.push({ tone: 'good', text: `You are doing great in ${best.name}! (${best.percent}%)` });
    if (weakest && best && weakest.percent < best.percent) insights.push({ tone: 'improve', text: `Try to improve in ${weakest.name}. (${weakest.percent}%)` });
    if (todo) insights.push({ tone: 'tip', text: `Complete ${todo} more assignment${todo === 1 ? '' : 's'} this week.` });
    if (nextLive) insights.push({ tone: 'tip', text: `Attend the next live class on ${nextLive.title}.` });
    if (!insights.length) insights.push({ tone: 'tip', text: 'Learn a little every day to grow your streak!' });
    const reached = [100, 75, 50, 25].find((m) => overallPercent >= m);
    return json<T.Progress>({
      overallPercent,
      chapters: { done: chapters.filter((c) => c.status === 'completed').length, total: chapters.length },
      quizzes: { done: quizzesDone, total: ctx.content.quizzes.length },
      assignments: { done: asg.filter((a) => a.status !== 'todo').length, total: asg.length },
      liveClasses: { done: live.filter((l) => l.attended).length, total: live.length },
      subjects,
      streak: {
        days, week: streakWeek(days),
        todayChecklist: [
          { kind: 'lesson', label: 'Learned a Lesson', done: doneToday('lesson') },
          { kind: 'quiz', label: 'Completed a Quiz', done: doneToday('quiz') },
          { kind: 'assignment', label: 'Submitted an Assignment', done: doneToday('assignment') },
          { kind: 'live', label: 'Attended a Live Class', done: doneToday('live') },
        ],
      },
      activity,
      insights,
      milestone: reached ? { percent: reached, reachedAt: at(-1, 17, 0) } : null,
    });
  })),

  http.get('/api/progress/report', authed((ctx, { request }) => {
    const period = new URL(request.url).searchParams.get('period') ?? 'weekly';
    if (period !== 'weekly' && period !== 'monthly' && period !== 'term') return err(400, 'invalid', 'period must be weekly, monthly or term.');
    const span = { weekly: 7, monthly: 30, term: 90 }[period] * 86_400_000;
    const now = Date.now();
    const scores = gradedScores(ctx);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((n, x) => n + x, 0) / xs.length) : null);
    const window = (from: number, to: number) =>
      ctx.content.subjects.map((s) => ({
        subjectId: s.id, name: s.name, theme: s.theme,
        percent: avg(scores.filter((x) => x.subjectId === s.id && x.t > from && x.t <= to).map((x) => x.pct)),
      }));
    const current = window(now - span, now);
    const previous = window(now - 2 * span, now - span);
    const overall = avg(current.flatMap((s) => (s.percent === null ? [] : [s.percent])));
    const before = avg(previous.flatMap((s) => (s.percent === null ? [] : [s.percent])));
    return json<T.ProgressReport>({
      period, subjectScores: current, overallScore: overall,
      changeVsLastPeriod: overall !== null && before !== null ? overall - before : null,
    });
  })),

  /* ---------- quizzes ---------- */
  http.get('/api/quizzes', authed((ctx, { request }) => {
    const subject = new URL(request.url).searchParams.get('subject');
    if (subject) {
      const denied = checkOwnership(ctx, subject);
      if (denied) return denied;
    }
    return json(ctx.content.quizzes.filter((q) => !subject || q.subjectId === subject).map(({ questions: _q, ...q }) => ({ ...q, status: quizStatus(ctx, { ...q, questions: _q }) })));
  })),
  http.post('/api/quizzes/:id/attempts', authed((ctx, info) => {
    const id = param(info, 'id');
    const denied = checkOwnership(ctx, id);
    if (denied) return denied;
    const quiz = ctx.content.quizzes.find((q) => q.id === id)!;
    if (quizStatus(ctx, quiz) === 'locked') return err(409, 'quiz_locked', 'Finish the chapter before this one to unlock this quiz.');
    const startedAt = nowIso();
    const endsAt = toIso(new Date(Date.now() + quiz.timeLimitSec * 1000));
    const name = quiz.mode === 'weekly' ? 'Weekly Challenge' : `${quiz.chapterTitle?.split(' ')[0]} – ${quiz.mode === 'chapter' ? 'Chapter Quiz' : 'Practice'}`;
    const attempt = { attemptId: uid('qa'), quizId: id, userId: ctx.user.id, name, questions: quiz.questions, answers: {}, startedAt, endsAt, submittedAt: null, submitKey: null };
    db().quizAttempts.push(attempt);
    const { questions, ...summary } = quiz;
    return json<T.QuizAttemptStart>({ attemptId: attempt.attemptId, quiz: { ...summary, status: quizStatus(ctx, quiz) }, questions: questions.map(stripQ), startedAt, endsAt, serverNow: startedAt });
  })),
  http.put('/api/attempts/:id/answers/:qid', authed(async (ctx, info) => {
    const a = db().quizAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your quiz.');
    if (a.submittedAt) return err(409, 'attempt_closed', 'This quiz is already finished.');
    const q = a.questions.find((x) => x.id === param(info, 'qid'));
    if (!q) return err(404, 'not_found', 'Question not found.');
    const { optionId } = await body<{ optionId: string }>(info.request);
    if (!q.options.some((o) => o.id === optionId)) return err(422, 'invalid_option', 'Pick one of the answers.');
    a.answers[q.id] ??= optionId; // first answer counts
    return json<T.QuizAnswerResult>({ questionId: q.id, correct: a.answers[q.id] === q.answerOptionId, correctOptionId: q.answerOptionId, equation: q.equation, explanation: q.explanation });
  })),
  http.post('/api/attempts/:id/submit', authed(async (ctx, info) => {
    const a = db().quizAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your quiz.');
    const { idempotencyKey } = await body<{ idempotencyKey: string }>(info.request);
    if (!a.submittedAt) {
      a.submittedAt = nowIso();
      a.submitKey = idempotencyKey;
      const r = quizResult(a);
      ctx.st.points += r.xpAwarded;
      ctx.st.stars += r.stars;
    }
    return json(quizResult(a));
  })),
  http.get('/api/attempts/mine', authed((ctx) =>
    json<T.QuizAttemptSummary[]>(db().quizAttempts.filter((a) => a.userId === ctx.user.id && a.submittedAt)
      .sort((x, y) => y.submittedAt!.localeCompare(x.submittedAt!))
      .map((a) => { const r = quizResult(a); return { attemptId: a.attemptId, quizId: a.quizId, name: a.name, score: r.score, total: r.total, submittedAt: a.submittedAt! }; })))),
  http.get('/api/attempts/:id', authed((ctx, info) => {
    const a = db().quizAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your quiz.');
    if (!a.submittedAt) return err(409, 'not_submitted', 'This quiz is not finished yet.');
    return json(quizResult(a));
  })),

  /* ---------- exams ---------- */
  http.get('/api/exams/mine', authed((ctx) => json(examsFor(ctx.user.schoolId, ctx.user.grade).map((e) => examView(ctx, e))))),
  http.post('/api/exams/:id/attempts', authed((ctx, info) => {
    const exam = allExams().find((e) => e.id === param(info, 'id'));
    if (!exam) return err(404, 'not_found', 'Exam not found.');
    if (exam.schoolId !== ctx.user.schoolId || exam.grade !== ctx.user.grade) return err(403, 'forbidden', 'This exam is not for your class.');
    const existing = db().examAttempts.find((a) => a.userId === ctx.user.id && a.examId === exam.id);
    if (existing) {
      autoSubmitIfExpired(existing);
      if (existing.submittedAt) return err(409, 'already_submitted', 'You have already finished this exam.');
      return json<T.ExamAttemptStart>({ attemptId: existing.attemptId, serverEndsAt: existing.serverEndsAt, serverNow: nowIso() });
    }
    const now = Date.now();
    if (now < new Date(exam.opensAt).getTime()) return err(409, 'not_open', 'This exam has not opened yet.');
    if (now > new Date(exam.closesAt).getTime()) return err(409, 'closed', 'This exam has closed.');
    const ends = Math.min(now + exam.durationSec * 1000, new Date(exam.closesAt).getTime());
    const attempt = { attemptId: uid('ea'), examId: exam.id, userId: ctx.user.id, serverEndsAt: toIso(new Date(ends)), answers: {}, submittedAt: null, submitKey: null };
    db().examAttempts.push(attempt);
    return json<T.ExamAttemptStart>({ attemptId: attempt.attemptId, serverEndsAt: attempt.serverEndsAt, serverNow: nowIso() }, 201);
  })),
  http.get('/api/exam-attempts/:id', authed((ctx, info) => {
    const a = db().examAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your exam.');
    autoSubmitIfExpired(a);
    const exam = allExams().find((e) => e.id === a.examId)!;
    return json<T.ExamAttempt>({
      attemptId: a.attemptId, examId: exam.id, title: exam.title, subjectName: exam.subjectName, status: a.submittedAt ? 'submitted' : 'in_progress',
      serverEndsAt: a.serverEndsAt, serverNow: nowIso(), questions: exam.questions.map(stripQ), answers: a.answers, submittedAt: a.submittedAt,
    });
  })),
  http.put('/api/exam-attempts/:id/answers/:qid', authed(async (ctx, info) => {
    const a = db().examAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your exam.');
    autoSubmitIfExpired(a);
    if (a.submittedAt) return err(409, 'attempt_closed', 'Time is up. Your saved answers were submitted.');
    const exam = allExams().find((e) => e.id === a.examId)!;
    const q = exam.questions.find((x) => x.id === param(info, 'qid'));
    if (!q) return err(404, 'not_found', 'Question not found.');
    const { optionId } = await body<{ optionId: string }>(info.request);
    if (!q.options.some((o) => o.id === optionId)) return err(422, 'invalid_option', 'Pick one of the answers.');
    a.answers[q.id] = optionId;
    return json({ questionId: q.id, savedAt: nowIso() });
  })),
  http.post('/api/exam-attempts/:id/submit', authed(async (ctx, info) => {
    const a = db().examAttempts.find((x) => x.attemptId === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Attempt not found.');
    if (a.userId !== ctx.user.id) return err(403, 'forbidden', 'This is not your exam.');
    const { idempotencyKey } = await body<{ idempotencyKey: string }>(info.request);
    autoSubmitIfExpired(a);
    if (a.submittedAt && a.submitKey !== idempotencyKey && a.submitKey !== 'auto-timeout')
      return err(409, 'already_submitted', 'You have already submitted this exam.');
    if (!a.submittedAt) {
      a.submittedAt = nowIso();
      a.submitKey = idempotencyKey;
    }
    return json({ attemptId: a.attemptId, status: 'submitted', submittedAt: a.submittedAt });
  })),
  http.get('/api/exams/:id/result', authed((ctx, info) => {
    const exam = allExams().find((e) => e.id === param(info, 'id'));
    if (!exam) return err(404, 'not_found', 'Exam not found.');
    if (exam.schoolId !== ctx.user.schoolId || exam.grade !== ctx.user.grade) return err(403, 'forbidden', 'This exam is not for your class.');
    ensureSeedExamAttempt(ctx);
    const a = db().examAttempts.find((x) => x.userId === ctx.user.id && x.examId === exam.id);
    if (!exam.resultPublished || !a?.submittedAt) return json<T.ExamResult>({ published: false, examId: exam.id, title: exam.title });
    const correct = exam.questions.filter((q) => a.answers[q.id] === q.answerOptionId).length;
    const score = Math.round((correct / exam.questions.length) * exam.totalMarks);
    return json<T.ExamResult>({ published: true, examId: exam.id, title: exam.title, score, total: exam.totalMarks, grade: score / exam.totalMarks >= 0.9 ? 'A+' : 'A', teacherComment: 'Well done! Keep reading every day.' });
  })),

  /* ---------- assignments + uploads ---------- */
  http.get('/api/assignments/mine', authed((ctx, { request }) => {
    const status = new URL(request.url).searchParams.get('status');
    const list = assignmentsFor(ctx.user.schoolId, ctx.user.grade).map((a) => assignmentView(ctx, a));
    return json(status ? list.filter((a) => a.status === status) : list);
  })),
  http.get('/api/assignments/:id', authed((ctx, info) => {
    const a = allAssignments().find((x) => x.id === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Assignment not found.');
    if (a.schoolId !== ctx.user.schoolId || a.grade !== ctx.user.grade) return err(403, 'forbidden', 'This assignment is for another class.');
    return json(assignmentView(ctx, a));
  })),
  http.post('/api/uploads/sign', authed(async (ctx, { request }) => {
    const b = await body<T.UploadSignRequest>(request);
    const rules: Record<string, { types: RegExp; maxMb: number }> = {
      assignment: { types: /^(image\/(jpeg|png|webp)|application\/pdf)$/, maxMb: 10 },
      'lumi-audio': { types: /^audio\/(webm|ogg|mp4|mpeg|wav)(;.*)?$/, maxMb: 5 },
      'lumi-image': { types: /^image\/(jpeg|png|webp)$/, maxMb: 8 },
    };
    const rule = rules[b.purpose];
    if (!rule) return err(422, 'invalid_purpose', 'Unknown upload type.');
    if (!rule.types.test(b.contentType)) return err(422, 'invalid_type', 'This kind of file is not allowed.');
    if (b.size > rule.maxMb * 1024 * 1024) return err(422, 'too_large', `Files must be smaller than ${rule.maxMb} MB.`);
    const uploadId = uid('up');
    db().uploads[uploadId] = { userId: ctx.user.id, name: b.fileName, size: b.size, type: b.contentType, purpose: b.purpose, done: false };
    return json<T.UploadSignResponse>({ uploadUrl: `/mock-upload/${uploadId}`, uploadId, method: 'PUT', headers: {} });
  })),
  http.put('/mock-upload/:id', async ({ params, request }) => {
    if (mockSettings.offline) return HttpResponse.error();
    const up = db().uploads[String(params.id)];
    if (!up) return new HttpResponse(null, { status: 404 });
    await request.arrayBuffer();
    if (mockSettings.latency) await delay(600);
    up.done = true;
    save();
    return new HttpResponse(null, { status: 200 });
  }),
  http.post('/api/assignments/:id/submissions', authed(async (ctx, info) => {
    const a = allAssignments().find((x) => x.id === param(info, 'id'));
    if (!a) return err(404, 'not_found', 'Assignment not found.');
    if (a.schoolId !== ctx.user.schoolId || a.grade !== ctx.user.grade) return err(403, 'forbidden', 'This assignment is for another class.');
    const b = await body<T.SubmissionRequest>(info.request);
    const existing = db().submissions.find((s) => s.userId === ctx.user.id && s.assignmentId === a.id);
    if (existing) {
      if (existing.idempotencyKey === b.idempotencyKey) return json(submissionView(ctx, existing.id) as T.Submission);
      return err(409, 'already_submitted', 'You have already handed this in.');
    }
    const files = (b.uploadIds ?? []).map((id) => db().uploads[id]);
    if (files.some((f) => !f || f.userId !== ctx.user.id || !f.done)) return err(422, 'invalid_upload', 'One of the files did not finish uploading.');
    if (!files.length && !Object.values(b.answers ?? {}).some((v) => v.trim())) return err(422, 'empty', 'Add your answers or a photo of your work.');
    const autoMarks = Object.keys(a.answerKey).length
      ? Object.entries(a.answerKey).filter(([q, ans]) => (b.answers?.[q] ?? '').trim() === ans).length * (a.maxMarks / Object.keys(a.answerKey).length)
      : 9;
    const sub = {
      id: uid('sub'), assignmentId: a.id, userId: ctx.user.id, status: 'submitted' as const, submittedAt: nowIso(),
      files: files.map((f) => ({ name: f!.name, size: f!.size })), answers: b.answers ?? {}, marks: Math.round(autoMarks), maxMarks: a.maxMarks,
      feedback: 'Well done! Neat work. ⭐', review: null, idempotencyKey: b.idempotencyKey,
      gradeAt: toIso(new Date(Date.now() + mockSettings.gradeDelaySec * 1000)),
    };
    db().submissions.push(sub);
    return json(submissionView(ctx, sub.id) as T.Submission, 201);
  })),
  http.get('/api/submissions/:id', authed((ctx, info) => {
    const v = submissionView(ctx, param(info, 'id'));
    return v instanceof Response ? v : json(v);
  })),

  /* ---------- live ---------- */
  http.get('/api/live-sessions/mine', authed((ctx) => json(liveView(ctx)))),
  http.post('/api/live-sessions/:id/join', authed((ctx, info) => {
    const s = liveView(ctx).find((x) => x.id === param(info, 'id'));
    if (!s) return ownerless(param(info, 'id'));
    if (s.status === 'completed') return err(409, 'ended', 'This class has ended. You can watch the recording.');
    if (s.status === 'upcoming') {
      const t = new Date(s.startsAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      return err(409, 'not_started', `This class starts at ${t}. You can join 10 minutes before.`);
    }
    return json({ joinUrl: `${location.origin}/mock-live-room.html?session=${encodeURIComponent(s.id)}` });
  })),
  http.post('/api/live-sessions/:id/reminder', authed(async (ctx, info) => {
    const id = param(info, 'id');
    if (!liveView(ctx).some((x) => x.id === id)) return ownerless(id);
    const { on } = await body<{ on: boolean }>(info.request);
    ctx.st.reminders = ctx.st.reminders.filter((r) => r !== id).concat(on ? [id] : []);
    return json({ reminderSet: !!on });
  })),
  http.get('/api/recordings/mine', authed((ctx) =>
    json<T.Recording[]>(liveView(ctx).filter((s) => s.recordingId).map((s) => ({
      id: s.recordingId!, sessionId: s.id, title: s.title, teacherName: s.teacherName, url: VIDEO_URL, durationSec: 300, recordedAt: s.startsAt,
      resources: [
        { id: `${s.id}-r1`, title: 'Class Notes.pdf', kind: 'pdf', url: '/mock-media/worksheet.pdf', sizeLabel: '240 KB' },
        { id: `${s.id}-r2`, title: 'Examples.ppt', kind: 'slides', url: '/mock-media/worksheet.pdf', sizeLabel: '1.2 MB' },
        { id: `${s.id}-r3`, title: 'Worksheet.pdf', kind: 'worksheet', url: '/mock-media/worksheet.pdf', sizeLabel: '120 KB' },
      ],
    }))))),

  /* ---------- Ask Lumi ---------- */
  http.post('/api/ai/lumi/messages', authed(async (ctx, { request }) => {
    const b = await body<T.LumiMessageRequest>(request);
    if (ctx.st.lumiUsedToday >= lumiLimit()) return err(429, 'daily_limit', "You've asked Lumi a lot today! Come back tomorrow, or ask your teacher.");
    let transcript: string | null = null;
    let text = (b.text ?? '').trim();
    if (b.audioUploadId) {
      const up = db().uploads[b.audioUploadId];
      if (!up || up.userId !== ctx.user.id || !up.done) return err(422, 'invalid_upload', 'Your voice note did not upload.');
      transcript = 'What is 245 + 132?';
      text = transcript;
    } else if (b.imageUploadId) {
      const up = db().uploads[b.imageUploadId];
      if (!up || up.userId !== ctx.user.id || !up.done) return err(422, 'invalid_upload', 'Your photo did not upload.');
      text = '245 + 132';
    }
    if (!text) return err(422, 'empty', 'Ask a question first.');
    ctx.st.lumiUsedToday += 1;
    const convs = (db().lumiConversations[ctx.user.id] ??= []);
    let conv = b.conversationId ? convs.find((c) => c.id === b.conversationId) : undefined;
    if (!conv) {
      conv = { id: uid('conv'), userId: ctx.user.id, title: text.slice(0, 60), mode: b.mode ?? 'doubt', updatedAt: nowIso(), messageCount: 0 };
      convs.unshift(conv);
    }
    const remainingToday = lumiLimit() - ctx.st.lumiUsedToday;
    const flagged = BLOCKED.test(text);
    let answer: string;
    let sources: T.LumiSource[] = [];
    let visual: T.LumiMessage['visual'] = null;
    if (flagged) {
      // Safety filter: no answer; the teacher is told (server-side escalation).
      answer = "Let's talk about that with your teacher. I've let them know you have a question. 💛";
      db().escalations.push({ userId: ctx.user.id, conversationId: conv.id, at: nowIso() });
    } else {
      const a = lumiAnswer(ctx, text);
      ({ answer, sources } = a);
      visual = a.visual ?? null;
      if (b.imageUploadId) answer = `I can see a maths question in your photo: **245 + 132**.\n\n${answer}`;
    }
    const input = b.audioUploadId ? 'voice' : b.imageUploadId ? 'photo' : 'text';
    const messageId = uid('msg');
    const now = nowIso();
    (conv.messages ??= []).push(
      { id: uid('msg'), role: 'student', text: b.imageUploadId ? '📷 Photo question' : text, createdAt: now, sources: [], flagged, input, visual: null },
      { id: messageId, role: 'lumi', text: answer, createdAt: now, sources, flagged, input: 'text', visual },
    );
    conv.messageCount = conv.messages.length;
    conv.updatedAt = now;
    return json<T.LumiMessageResponse>({ conversationId: conv.id, messageId, answer, sources, flagged, remainingToday, transcript, visual });
  })),
  http.post('/api/ai/lumi/escalate', authed(async (ctx, { request }) => {
    const b = await body<T.LumiEscalateRequest>(request);
    db().escalations.push({ userId: ctx.user.id, conversationId: b.conversationId, at: nowIso() });
    return json({ ticketId: uid('ticket'), status: 'sent' });
  })),
  http.get('/api/ai/lumi/conversations', authed((ctx) =>
    json((db().lumiConversations[ctx.user.id] ?? []).map(({ userId: _u, messages: _m, ...c }) => c)))),
  http.delete('/api/ai/lumi/conversations', authed((ctx) => {
    const deleted = (db().lumiConversations[ctx.user.id] ?? []).length;
    db().lumiConversations[ctx.user.id] = [];
    return json({ deleted });
  })),
  http.get('/api/ai/lumi/conversations/:id', authed((ctx, { params }) => {
    // Only the owner can read a conversation; anyone else gets the same answer as "no such conversation".
    const c = (db().lumiConversations[ctx.user.id] ?? []).find((x) => x.id === params.id);
    if (!c) return err(404, 'not_found', 'Conversation not found');
    const { userId: _u, messages = [], ...rest } = c;
    return json<T.LumiConversationDetail>({ ...rest, messages });
  })),
  http.post('/api/ai/lumi/feedback', authed(async (ctx, { request }) => {
    const b = await body<T.LumiFeedbackRequest>(request);
    (db().lumiFeedback ??= []).push({ userId: ctx.user.id, messageId: b.messageId, helpful: b.helpful });
    return json({ ok: true });
  })),
  http.post('/api/ai/lumi/notes/saved', authed(async (ctx, { request }) => {
    const { lessonId } = await body<{ lessonId: string }>(request);
    const denied = checkOwnership(ctx, lessonId);
    if (denied) return denied;
    const saved = (db().savedNotes ??= []);
    if (!saved.some((n) => n.userId === ctx.user.id && n.lessonId === lessonId)) saved.push({ userId: ctx.user.id, lessonId });
    return json({ saved: true });
  })),
  http.get('/api/ai/lumi/insights', authed((ctx) =>
    json<T.LumiInsights>({ masteryPercent: 85, doubtsAsked: 12, conceptsLearned: 8, practiceQuestions: 25, studyPlansCompleted: 3, suggestion: 'Revise Multiplication next to improve your score!', remainingToday: lumiLimit() - ctx.st.lumiUsedToday, dailyLimit: lumiLimit() }))),
  http.get('/api/ai/lumi/study-plan', authed((ctx) => {
    const l = ctx.content.lessons.find((x) => /addition/i.test(x.title)) ?? ctx.content.lessons[0]!;
    return json<T.LumiStudyPlan>({ items: [
      { id: 'p1', title: 'Learn – Addition & Subtraction', minutes: 20, kind: 'learn', lessonId: l.id },
      { id: 'p2', title: 'Practice – 10 Questions', minutes: 15, kind: 'practice', lessonId: l.id },
      { id: 'p3', title: 'Revise – Key Formulas', minutes: 10, kind: 'revise', lessonId: null },
      { id: 'p4', title: 'Quiz – Quick Test', minutes: 10, kind: 'quiz', lessonId: null },
    ] });
  })),
  http.get('/api/ai/lumi/notes', authed((ctx, { request }) => {
    const lessonId = new URL(request.url).searchParams.get('lessonId') ?? '';
    const denied = checkOwnership(ctx, lessonId);
    if (denied) return denied;
    const l = ctx.content.lessons.find((x) => x.id === lessonId)!;
    return json<T.LumiNotes>({ title: `Quick Notes – ${l.title}`, lessonId, example: /addition/i.test(l.title) ? '245 + 132 = 377' : null,
      points: /addition/i.test(l.title) ? ['Addition means finding the total.', 'Use the + (plus) sign.', 'We add two or more numbers.', 'The answer is called the sum.'] : [`${l.title} is part of ${l.subjectName}.`, 'Read the theory first.', 'Then try the practice game.'] });
  })),
  http.get('/api/ai/lumi/practice', authed((ctx, { request }) => {
    const lessonId = new URL(request.url).searchParams.get('lessonId') ?? '';
    const denied = checkOwnership(ctx, lessonId);
    if (denied) return denied;
    const l = ctx.content.lessons.find((x) => x.id === lessonId)!;
    const mk = (id: string, prompt: string, labels: number[], ans: number) => {
      const options = labels.map((v, i) => ({ id: `${id}-o${i}`, label: String(v) }));
      return { id, prompt, options, answerOptionId: options.find((o) => o.label === String(ans))!.id, feedbackCorrect: "Great! That's the correct answer! 🎉", feedbackWrong: 'Not quite. Try again! 💪' };
    };
    return json<T.LumiPractice>({ title: `Practice – ${l.title} (Class ${ctx.user.grade})`, questions: [
      mk('lp1', 'Q1. What is 245 + 132 ?', [367, 377, 347, 387], 377),
      mk('lp2', 'Q2. What is 120 + 215 ?', [335, 325, 345, 315], 335),
      mk('lp3', 'Q3. What is 403 + 196 ?', [599, 589, 609, 579], 599),
    ] });
  })),

  /* ---------- gamification, certificates, portfolio ---------- */
  http.get('/api/gamification/me', authed((ctx) => {
    const level = Math.floor(ctx.st.points / 300) + 1;
    const next = level * 300;
    // The demo student starts with 20 chapters done across the year (the demo's own figure).
    const done = ctx.content.chapters.filter((c) => (ctx.st.journey[c.id] ?? 0) >= 4).length + (ctx.user.id === 'S1001' ? 14 : 0);
    const MILESTONES = [5, 10, 20, 30, 50];
    // "Current" is the latest milestone reached (as in the demo); the next one is the reward to work towards.
    const reachedIdx = MILESTONES.reduce((acc, n, i) => (done >= n ? i : acc), -1);
    const target = MILESTONES[reachedIdx + 1] ?? null;
    return json<T.Gamification>({
      points: ctx.st.points, stars: ctx.st.stars, level, nextLevelPoints: next, levelProgressPercent: Math.round((ctx.st.points / next) * 100),
      streakDays: streakDays(ctx), classRank: leaderboardFor(ctx.user).me?.rank ?? null, badges: badgesFor(ctx.user.id),
      earnRules: [{ label: 'Finish a chapter', points: 50 }, { label: 'Quiz 10/10', points: 30 }, { label: 'Submit assignment', points: 20 }, { label: 'Daily streak', points: 10 }],
      milestones: MILESTONES.map((n, i) => ({ label: `${n} Chapters`, state: i < reachedIdx ? 'reached' : i === reachedIdx ? 'current' : 'upcoming' })),
      nextReward: target
        ? { title: 'Next Reward', detail: `Complete ${target} Chapters to earn the “Chapter Champion” Badge!`, progressLabel: `${done} of ${target} chapters done – ${target - done} to go!`, percent: Math.min(100, Math.round((done / target) * 100)) }
        : null,
    });
  })),
  http.get('/api/leaderboard/class', authed((ctx) => json(leaderboardFor(ctx.user)))),
  http.get('/api/certificates/mine', authed((ctx) => json(certificatesFor(ctx.user)))),
  http.get('/api/certificates/verify/:code', publicRoute(({ params }) => {
    const found = findCertificate(String(params.code));
    if (!found) return json<T.CertificateVerify>({ valid: false, reason: 'not_found' });
    const { cert, revoked } = found;
    if (revoked) return json<T.CertificateVerify>({ valid: false, reason: 'revoked' });
    // Public page: only first name + initial, never the child's full name.
    const [first = '', last = ''] = cert.studentName.split(' ');
    return json<T.CertificateVerify>({ valid: true, title: cert.title, studentName: `${first} ${last.charAt(0)}.`.trim(), schoolName: cert.schoolName, issuedAt: cert.issuedAt, revoked: false });
  })),
  http.get('/api/portfolio/me', authed((ctx) => {
    const lessons = ctx.st.completedLessons.map((c) => ({ c, l: ctx.content.lessons.find((l) => l.id === c.lessonId) })).filter((x) => x.l);
    const asg = assignmentsFor(ctx.user.schoolId, ctx.user.grade);
    const past = earlierClassHistory(ctx);
    return json<T.Portfolio>({
      completedLessons: [
        ...lessons.map(({ c, l }) => ({ lessonId: l!.id, title: l!.chapterTitle, subjectName: l!.subjectName, completedAt: c.at, grade: ctx.user.grade })),
        ...past.completedLessons,
      ],
      submissions: db().submissions.filter((s) => s.userId === ctx.user.id).map((s) => {
        const v = submissionView(ctx, s.id) as T.Submission;
        const a = asg.find((x) => x.id === s.assignmentId);
        return { id: s.id, assignmentId: s.assignmentId, title: a?.title ?? 'Assignment', subjectName: a?.subjectName ?? '', submittedAt: s.submittedAt, status: v.status, marks: v.marks, maxMarks: v.maxMarks, grade: ctx.user.grade };
      }).concat(past.submissions),
      certificates: certificatesFor(ctx.user),
    });
  })),

  /* ---------- notifications + preferences ---------- */
  http.get('/api/notifications', authed((ctx) => json(notificationsFor(ctx)))),
  http.post('/api/notifications/:id/read', authed((ctx, info) => {
    const id = param(info, 'id');
    if (!notificationsFor(ctx).some((n) => n.id === id)) return err(404, 'not_found', 'Notification not found.');
    if (!ctx.st.readNotifications.includes(id)) ctx.st.readNotifications.push(id);
    return json({ ok: true });
  })),
  http.post('/api/notifications/read-all', authed((ctx) => {
    for (const n of notificationsFor(ctx)) if (!ctx.st.readNotifications.includes(n.id)) ctx.st.readNotifications.push(n.id);
    return json({ ok: true });
  })),
  http.get('/api/me/preferences', authed((ctx) => json(ctx.st.prefs), { allowExpired: true })),
  http.put('/api/me/preferences', authed(async (ctx, { request }) => {
    const p = await body<T.Preferences>(request);
    ctx.st.prefs = { sound: !!p.sound, textSize: ['normal', 'large', 'extra-large'].includes(p.textSize) ? p.textSize : 'normal', readAloud: !!p.readAloud, reducedMotion: !!p.reducedMotion, leaderboardOptOut: !!p.leaderboardOptOut };
    return json(ctx.st.prefs);
  }, { allowExpired: true })),

  // Anything else under /api is a contract gap: fail loudly in development.
  http.all('/api/*', () => err(404, 'no_mock', 'No mock handler for this endpoint.')),
];

/** Live/reminder ids that are not this student's: 403 if they exist anywhere, else 404. */
function ownerless(id: string): Response {
  const exists = USERS.some((u) => liveSessionsFor(u).some((s) => s.id === id));
  return exists ? err(403, 'forbidden', 'This class is not yours.') : err(404, 'not_found', 'Class not found.');
}
