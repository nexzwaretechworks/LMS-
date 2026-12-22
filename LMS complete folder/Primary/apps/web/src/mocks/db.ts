// In-browser stand-in for the backend's database. Mock-only code: the app never imports this.
// State is kept in localStorage so a page refresh behaves like a real server (exam resume, sessions).
import type * as T from '@als/api-client';
import {
  SCHOOLS, USERS, buildContent, seedExams, seedAssignments, seedSubmissions, at, BADGES, EARNED_BADGE_DAYS, CERTIFICATES,
  TEACHER, DEMO_LEADERBOARD, displayName, toIso,
  type ContentSet, type MockUser, type School, type QuizAttemptRecord, type ExamRecord, type ExamAttemptRecord,
  type AssignmentRecord, type SubmissionRecord,
} from './seed';
import { mockSettings } from './settings';

const KEY = 'als-mock-db-v1';

export interface StudentState {
  /** chapterId -> number of steps completed (0..4) */
  journey: Record<string, number>;
  rewardClaimed: Record<string, boolean>;
  videoPos: Record<string, number>;
  videoDone: Record<string, boolean>;
  bookmarks: string[];
  points: number;
  stars: number;
  prefs: T.Preferences;
  readNotifications: string[];
  lumiUsedToday: number;
  lumiDay: string;
  reminders: string[];
  completedLessons: { lessonId: string; at: string }[];
  processedEvents: string[];
  password: string;
  mustChangePassword: boolean;
}

export type LumiConversationRecord = T.LumiConversation & { userId: string; messages?: T.LumiMessage[] };

/** Seeded conversations for the demo student, with real sources from their Class 3 lessons. */
function seedLumi(): LumiConversationRecord[] {
  const lessons = contentFor('ALS001', 3)?.lessons ?? [];
  const src = (re: RegExp): T.LumiSource[] =>
    lessons.filter((l) => re.test(l.title)).slice(0, 1).map((l) => ({ lessonId: l.id, title: l.title, subjectName: l.subjectName }));
  const conv = (id: string, mode: T.LumiConversation['mode'], q: string, a: string, sources: T.LumiSource[], updatedAt: string, title = q, visual: T.LumiMessage['visual'] = null): LumiConversationRecord => ({
    id, userId: 'S1001', title, mode, updatedAt, messageCount: 2,
    messages: [
      { id: `${id}-m1`, role: 'student', text: q, createdAt: updatedAt, sources: [], flagged: false, input: 'text', visual: null },
      { id: `${id}-m2`, role: 'lumi', text: a, createdAt: updatedAt, sources, flagged: false, input: 'text', visual },
    ],
  });
  return [
    conv('conv-1', 'doubt', 'Why does it rain?', 'It rains because tiny water droplets in the clouds join together, become heavy, and fall down as rain. 🌧️', src(/water/i), at(0, 10, 24), undefined, 'rain-cycle'),
    conv('conv-2', 'explain', 'Explain Photosynthesis in simple words.', 'Photosynthesis is how green plants make their own food. They use **sunlight**, **water** and **carbon dioxide**, and give out oxygen. 🌱', src(/plant/i), at(0, 9, 30), 'Explain Photosynthesis', 'photosynthesis'),
    conv('conv-3', 'practice', 'Give me practice questions on addition', "Let's practise! Try this one:\n\n1. What is **245 + 132**?\n2. Add the ones first, then the tens, then the hundreds.", src(/addition/i), at(-1, 17, 15), 'Practice – Addition'),
    conv('conv-4', 'notes', 'Give me short notes on Division', '**Division** means sharing equally.\n\n- 12 ÷ 3 = 4 means 12 shared into 3 groups gives 4 in each.\n- The answer is called the **quotient**.', [], at(-1, 16, 20)),
  ];
}

interface DbState {
  version: 1;
  /** token -> userId (access tokens) */
  tokens: Record<string, string>;
  students: Record<string, StudentState>;
  quizAttempts: QuizAttemptRecord[];
  examAttempts: ExamAttemptRecord[];
  submissions: SubmissionRecord[];
  uploads: Record<string, { userId: string; name: string; size: number; type: string; purpose: string; done: boolean }>;
  lumiConversations: Record<string, LumiConversationRecord[]>;
  escalations: { userId: string; conversationId: string; at: string }[];
  lumiFeedback: { userId: string; messageId: string; helpful: boolean }[];
  savedNotes: { userId: string; lessonId: string }[];
}

/* ------------------------------------------------------------------ static content (regenerated, deterministic) */
const contentCache = new Map<string, ContentSet>();
export function contentFor(schoolId: string, grade: number): ContentSet | null {
  const school = SCHOOLS.find((s) => s.id === schoolId);
  if (!school) return null;
  const key = `${schoolId}:${grade}`;
  if (!contentCache.has(key)) contentCache.set(key, buildContent(school, grade));
  return contentCache.get(key)!;
}
export const schoolById = (id: string): School | undefined => SCHOOLS.find((s) => s.id === id);
export const userById = (id: string): MockUser | undefined => USERS.find((u) => u.id === id);

/** Who owns a content id. Used to return 403 for another school's (or another class's) content. */
export function ownerOfContent(contentId: string): { schoolId: string; grade: number } | null {
  for (const school of SCHOOLS) {
    for (const grade of [1, 2, 3, 4, 5, 6]) {
      const c = contentFor(school.id, grade)!;
      if (
        c.subjects.some((s) => s.id === contentId) ||
        c.chapters.some((s) => s.id === contentId) ||
        c.lessons.some((s) => s.id === contentId) ||
        c.quizzes.some((s) => s.id === contentId)
      )
        return { schoolId: school.id, grade };
    }
  }
  return null;
}

const examCache = new Map<string, ExamRecord[]>();
export function examsFor(schoolId: string, grade: number): ExamRecord[] {
  const key = `${schoolId}:${grade}`;
  if (!examCache.has(key)) {
    const c = contentFor(schoolId, grade)!;
    const sid = (k: string) => c.subjects.find((s) => s.theme === k)?.id ?? c.subjects[0]!.id;
    examCache.set(key, seedExams(schoolById(schoolId)!, grade).map((e) => ({ ...e, subjectId: sid(e.subjectId) })));
  }
  return examCache.get(key)!;
}
export function allExams(): ExamRecord[] {
  return SCHOOLS.flatMap((s) => [1, 2, 3, 4, 5, 6].flatMap((g) => examsFor(s.id, g)));
}

const asgCache = new Map<string, AssignmentRecord[]>();
export function assignmentsFor(schoolId: string, grade: number): AssignmentRecord[] {
  const key = `${schoolId}:${grade}`;
  if (!asgCache.has(key)) {
    const c = contentFor(schoolId, grade)!;
    const sid = (k: string) => c.subjects.find((s) => s.theme === k)?.id ?? c.subjects[0]!.id;
    asgCache.set(key, seedAssignments(schoolById(schoolId)!, grade, sid('maths'), sid('evs'), sid('english')));
  }
  return asgCache.get(key)!;
}
export function allAssignments(): AssignmentRecord[] {
  return SCHOOLS.flatMap((s) => [1, 2, 3, 4, 5, 6].flatMap((g) => assignmentsFor(s.id, g)));
}

export function liveSessionsFor(user: MockUser): (T.LiveSession & { schoolId: string })[] {
  const c = contentFor(user.schoolId, user.grade)!;
  const p = `${user.schoolId.toLowerCase()}-g${user.grade}-`;
  const sub = (k: string) => c.subjects.find((s) => s.theme === k) ?? c.subjects[0]!;
  const cls = `Class ${user.grade}`;
  const mk = (id: string, k: string, title: string, chapter: number, day: number, h: number, m: number, status: T.LiveSession['status'], { recordingApproved, ...extra }: Partial<T.LiveSession> & { recordingApproved?: boolean } = {}) => {
    const s = sub(k);
    return {
      id: `${p}${id}`, schoolId: user.schoolId, title, subjectId: s.id, subjectName: s.name, subjectTheme: s.theme,
      classLabel: `${cls} • Chapter ${chapter}`, teacherName: TEACHER, startsAt: at(day, h, m), endsAt: at(day, h, m + 45),
      status, reminderSet: false, attended: status === 'completed', recordingId: status === 'completed' && recordingApproved !== false ? `${p}rec-${id}` : null,
      topicPreview: null, ...extra,
    };
  };
  return [
    mockSettings.liveNow
      ? { ...mk('live-maths', 'maths', 'Maths – Addition', 2, 0, 16, 0, 'upcoming', { topicPreview: '234 + 125 = ?' }), startsAt: toIso(new Date(Date.now() - 5 * 60_000)), endsAt: toIso(new Date(Date.now() + 40 * 60_000)) }
      : mk('live-maths', 'maths', 'Maths – Addition', 2, 0, 16, 0, 'upcoming', { topicPreview: '234 + 125 = ?' }),
    mk('live-english', 'english', 'English – Grammar', 1, 0, 17, 0, 'upcoming'),
    mk('live-science', 'science', 'Science – Plants', 3, 1, 11, 0, 'upcoming'),
    mk('done-maths', 'maths', 'Maths – Addition', 2, -1, 11, 0, 'completed'),
    mk('done-english', 'english', 'English – Grammar', 1, -2, 15, 0, 'completed'),
    mk('done-science', 'science', 'Science – Plants', 3, -3, 11, 0, 'completed'),
    // Teacher has not approved this recording yet, so the server sends no recordingId.
    mk('done-evs', 'evs', 'EVS – Water', 2, -4, 11, 0, 'completed', { recordingApproved: false }),
  ];
}

/* ------------------------------------------------------------------ persisted state */
function freshStudent(u: MockUser): StudentState {
  const c = contentFor(u.schoolId, u.grade);
  const journey: Record<string, number> = {};
  c?.chapters.forEach((ch) => (journey[ch.id] = ch.status === 'completed' ? 4 : ch.status === 'in_progress' ? 2 : 0));
  const isDemo = u.id === 'S1001';
  return {
    journey,
    rewardClaimed: Object.fromEntries((c?.chapters ?? []).filter((ch) => ch.status === 'completed').map((ch) => [ch.id, true])),
    videoPos: {},
    videoDone: {},
    bookmarks: isDemo ? ['numbers-place-value-1'] : [],
    points: isDemo ? 1250 : 400,
    stars: isDemo ? 320 : 90,
    prefs: { sound: false, textSize: 'normal', readAloud: false, reducedMotion: false, leaderboardOptOut: false },
    readNotifications: [],
    lumiUsedToday: 0,
    lumiDay: new Date().toDateString(),
    reminders: [],
    completedLessons: (c?.chapters ?? []).filter((ch) => ch.status === 'completed').map((ch, i) => ({ lessonId: `${ch.id}-1`, at: at(-10 - i, 17) })),
    processedEvents: [],
    password: u.password,
    mustChangePassword: u.mustChangePassword,
  };
}

function seedQuizHistory(u: MockUser): QuizAttemptRecord[] {
  if (u.id !== 'S1001') return [];
  const c = contentFor(u.schoolId, u.grade)!;
  const rows: [string, string, number, number, number][] = [
    ['addition-chapter', 'Addition – Chapter Quiz', 8, -1, 456],
    ['numbers-place-value-chapter', 'Numbers – Chapter Quiz', 10, -4, 384],
    ['weekly', 'Weekly Challenge', 7, -6, 512],
    ['subtraction-practice', 'Subtraction – Practice', 9, -8, 421],
  ];
  return rows.map(([quizId, name, score, day, secs], i) => {
    const quiz = c.quizzes.find((q) => q.id === quizId)!;
    const answers: Record<string, string> = {};
    quiz.questions.forEach((q, qi) => {
      const wrong = q.options.find((o) => o.id !== q.answerOptionId)!;
      answers[q.id] = qi < score ? q.answerOptionId : wrong.id;
    });
    const submittedAt = at(day, 16, 10);
    const started = new Date(new Date(submittedAt).getTime() - secs * 1000);
    return {
      attemptId: `seed-attempt-${i + 1}`, quizId, userId: u.id, name, questions: quiz.questions, answers,
      startedAt: started.toISOString(), endsAt: submittedAt, submittedAt, submitKey: `seed-${i}`,
    };
  });
}

function fresh(): DbState {
  const students: Record<string, StudentState> = {};
  USERS.forEach((u) => (students[u.id] = freshStudent(u)));
  return {
    version: 1,
    tokens: {},
    students,
    quizAttempts: USERS.flatMap(seedQuizHistory),
    examAttempts: [],
    submissions: USERS.flatMap((u) => seedSubmissions(u.id, `${u.schoolId.toLowerCase()}-g${u.grade}-`)),
    uploads: {},
    lumiConversations: { S1001: seedLumi() },
    escalations: [],
    lumiFeedback: [],
    savedNotes: [],
  };
}

let state: DbState | null = null;

export function db(): DbState {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DbState;
      if (parsed.version === 1) state = parsed;
    }
  } catch {
    /* corrupted mock state: start again */
  }
  state ??= fresh();
  return state;
}

export function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(db()));
  } catch {
    /* storage full or blocked: mock keeps working in memory */
  }
}

/** Ends every session on the fake server (tokens and the refresh "cookie"), so the next call gets a 401. */
export function expireSessions(): void {
  db().tokens = {};
  save();
  try {
    sessionStorage.removeItem('als-mock-refresh-session'); // REFRESH_KEY in handlers.ts
  } catch {
    /* blocked storage */
  }
}

export function resetDb(): void {
  state = fresh();
  save();
}

export function student(userId: string): StudentState {
  const s = db();
  s.students[userId] ??= freshStudent(userById(userId)!);
  const st = s.students[userId]!;
  const today = new Date().toDateString();
  if (st.lumiDay !== today) {
    st.lumiDay = today;
    st.lumiUsedToday = 0;
  }
  return st;
}

/* ------------------------------------------------------------------ derived views */
export function journeyFor(user: MockUser, chapterId: string): T.Journey | null {
  const c = contentFor(user.schoolId, user.grade)!;
  const ch = c.chapters.find((x) => x.id === chapterId);
  if (!ch) return null;
  const sub = c.subjects.find((s) => s.id === ch.subjectId)!;
  const st = student(user.id);
  const done = chapterLocked(user, ch) ? 0 : (st.journey[ch.id] ?? 0);
  const kinds = ['theory', 'video', 'game', 'challenge'] as const;
  const steps: T.JourneyStep[] = kinds.map((kind, i) => ({
    kind,
    status: chapterLocked(user, ch) ? 'locked' : i < done ? 'completed' : i === done ? 'available' : 'locked',
  }));
  const claimed = !!st.rewardClaimed[ch.id];
  steps.push({ kind: 'treasure', status: done >= 4 ? (claimed ? 'completed' : 'available') : 'locked' });
  return {
    chapterId: ch.id, chapterTitle: ch.title, subjectId: sub.id, subjectName: sub.name, lessonId: `${ch.id}-1`,
    steps, completedCount: Math.min(done, 4), totalCount: 4, rewardClaimed: claimed,
  };
}

/** A chapter is locked until the one before it is fully completed. */
export function chapterLocked(user: MockUser, ch: T.Chapter): boolean {
  if (ch.number === 1) return false;
  const c = contentFor(user.schoolId, user.grade)!;
  const prev = c.chapters.find((x) => x.subjectId === ch.subjectId && x.number === ch.number - 1);
  return !prev || (student(user.id).journey[prev.id] ?? 0) < 4;
}

export function chapterView(user: MockUser, ch: T.Chapter): T.Chapter {
  const done = student(user.id).journey[ch.id] ?? 0;
  const locked = chapterLocked(user, ch);
  return {
    ...ch,
    status: locked ? 'locked' : done >= 4 ? 'completed' : done > 0 ? 'in_progress' : 'not_started',
    progressPercent: locked ? 0 : Math.round((Math.min(done, 4) / 4) * 100),
  };
}

export function badgesFor(userId: string): T.Badge[] {
  const isDemo = userId === 'S1001';
  return BADGES.map((b) => {
    const day = EARNED_BADGE_DAYS[b.id];
    const earned = isDemo ? day !== undefined : b.id === 'quick-learner';
    return { ...b, earned, earnedAt: earned ? at(day ?? -3, 12) : null, progress: earned ? null : b.progress };
  });
}

export function leaderboardFor(user: MockUser): T.Leaderboard {
  const me = student(user.id);
  const others = user.id === 'S1001'
    ? DEMO_LEADERBOARD.filter((r) => r.name !== '__me__')
    : USERS.filter((u) => u.schoolId === user.schoolId && u.grade === user.grade && u.section === user.section && u.id !== user.id && !student(u.id).prefs.leaderboardOptOut).map((u) => ({ name: displayName(u), avatar: null as string | null, points: student(u.id).points }));
  const rows = [...others.map((o) => ({ displayName: o.name, avatarUrl: o.avatar ? `avatar:${o.avatar}` : null, points: o.points, isMe: false })), { displayName: displayName(user), avatarUrl: user.avatar ? `avatar:${user.avatar}` : null, points: me.points, isMe: true }]
    .sort((a, b) => b.points - a.points)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  const mine = rows.find((r) => r.isMe)!;
  return { className: `Class ${user.grade}${user.section}`, period: 'This week', entries: rows, me: { rank: mine.rank, points: mine.points }, meHidden: me.prefs.leaderboardOptOut };
}

export function certificatesFor(user: MockUser): T.Certificate[] {
  if (user.id !== 'S1001') return [];
  const school = schoolById(user.schoolId)!;
  return CERTIFICATES.map((c) => ({ id: c.id, title: c.title, detail: c.detail, issuedAt: at(c.day, 12), studentName: `${user.firstName} ${user.lastName}`, schoolName: school.name, verifyCode: c.code }));
}

/** A certificate the school withdrew (issued by mistake): the verify page must say "revoked". */
export const REVOKED_CERTIFICATE = 'ALS-5R0V-K3D1';

export function findCertificate(code: string): { cert: T.Certificate; revoked: boolean } | null {
  if (code.toUpperCase() === REVOKED_CERTIFICATE) {
    const u = USERS[0]!;
    return { cert: { id: 'cert-revoked', title: 'Science – Chapter Completion', detail: '', issuedAt: at(-20, 12), studentName: displayName(u), schoolName: schoolById(u.schoolId)!.name, verifyCode: REVOKED_CERTIFICATE }, revoked: true };
  }
  for (const u of USERS) {
    const c = certificatesFor(u).find((x) => x.verifyCode.toUpperCase() === code.toUpperCase());
    if (c) return { cert: c, revoked: false };
  }
  return null;
}

/* ------------------------------------------------------------------ test scenarios (mock only) */
/**
 * Applied from URL parameters before the app starts, so tests and reviewers can put the mock "server" in a known state:
 *   ?mock-reset=1              wipe all mock data
 *   ?mock-journey=<0..4>       steps completed in the demo student's Addition chapter
 *   ?mock-claimed=1            treasure already claimed
 */
export function applyScenario(params: URLSearchParams): void {
  if (params.get('mock-reset') === '1') resetDb();
  const j = params.get('mock-journey');
  if (j !== null) {
    const st = student('S1001');
    st.journey.addition = Math.max(0, Math.min(4, Number(j)));
    st.rewardClaimed.addition = params.get('mock-claimed') === '1';
    save();
  }
}
