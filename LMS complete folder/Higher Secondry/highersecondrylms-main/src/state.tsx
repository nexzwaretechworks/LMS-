import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CHAPTERS, STREAMS, SUBJECT_NAMES, type Cls, type GoalId, type Stream, type SubjectId } from './data/subjects';
import { mentorFor } from './data/lms';

export type Step = 'concepts' | 'lecture' | 'notes' | 'practice';
export const STEPS: { id: Step; name: string; weight: number }[] = [
  { id: 'concepts', name: 'Concepts', weight: 40 },
  { id: 'lecture', name: 'Lecture', weight: 25 },
  { id: 'notes', name: 'Notes', weight: 15 },
  { id: 'practice', name: 'Practice', weight: 20 },
];

export interface Attempt { id: string; kind: 'practice' | 'quiz' | 'mock'; cls: Cls; stream: Stream; sid: SubjectId | null; title: string; correct: number; total: number; marks?: string; at: string }
export interface Task { id: string; date: string; title: string; minutes: number; done: boolean; sid?: SubjectId; kind?: 'study' | 'revision' | 'exam' }
export interface Source { sid: SubjectId; n: number; subject: string; chapter: string }
export interface Message { from: 'me' | 'buddy'; text: string; link?: { to: string; label: string }; source?: Source; grounded?: boolean }
export interface MentorMsg { from: 'me' | 'mentor'; text: string; at: string }
export type MentorStatus = 'pending' | 'answered' | 'resolved';
export interface MentorQuestion { id: string; subject: string; sid?: SubjectId; chapter?: number; text: string; at: string; status: MentorStatus; mentor: string; thread: MentorMsg[]; replyDue?: number }
export type BookmarkKind = 'lesson' | 'notes' | 'video' | 'material' | 'paper' | 'question';
export interface Bookmark { id: string; kind: BookmarkKind; title: string; sub: string; to: string; at: string }
export type NoticeType = 'exam' | 'assignment' | 'live' | 'mentor' | 'system';
export interface Notice { id: string; type: NoticeType; title: string; text: string; to: string; at: string; read: boolean }
export interface Assignment { id: string; cls: Cls; sid: SubjectId; chapter: number; title: string; brief: string; due: string; max: number; status: 'pending' | 'submitted' | 'graded'; score?: number; feedback?: string; answer?: string; file?: string; submittedAt?: string }
export interface ExamItem { qid: string; sid: SubjectId; options: string[]; answer: string; chosen?: string; marked?: boolean }
export interface ExamResult { id: string; examId: string; title: string; type: string; cls: Cls; stream: Stream; items: ExamItem[]; correct: number; wrong: number; skipped: number; marks: number; max: number; seconds: number; used: number; at: string }
export interface ExamDraft { examId: string; items: ExamItem[]; visited: string[]; at: number; endAt: number; savedAt: string }
export interface LumiMsg { id: string; from: 'me' | 'lumi'; text: string; at: string; image?: string; imageName?: string; link?: { to: string; label: string }; source?: Source; grounded?: boolean; safety?: 'unsafe' | 'integrity' | 'offcourse'; error?: boolean; escalated?: boolean }
export interface Thread { id: string; title: string; msgs: LumiMsg[]; at: string }
export interface Ticket { id: string; topic: string; text: string; at: string; status: 'open' | 'closed' }

interface Data {
  cls: Cls; stream: Stream; goals: GoalId[]; setupDone: boolean;
  steps: Record<string, Step[]>;
  doneAt: Record<string, string>;
  revision: Record<string, boolean[]>;
  attempts: Attempt[];
  tasks: Task[];
  week: { chapters: number; tests: number };
  days: string[];
  goalList: { id: string; text: string; done: boolean }[];
  habits: Record<string, string[]>;
  focus: Record<string, number>;
  myNotes: Record<string, string>;
  chat: Message[];
  mentor: MentorQuestion[];
  readNotices: string[];
  prefs: Prefs;
  photo?: string;
  /* ALS additions (v2) */
  v?: number;
  bookmarks: Bookmark[];
  resDone: Record<string, string>;
  notices: Notice[];
  assignments: Assignment[];
  exams: ExamResult[];
  drafts: Record<string, ExamDraft>;
  threads: Thread[];
  reminders: string[];
  watched: string[];
  subjectGoals: Partial<Record<SubjectId, number>>;
  tickets: Ticket[];
}
export interface Prefs { plan: boolean; tests: boolean; quotes: boolean; exam: boolean; assignment: boolean; live: boolean; mentor: boolean; email: boolean; sms: boolean }
export interface User { name: string; email: string; mobile: string }

const DATA = 'lu-hss-data-demo';
const USER = 'lu-hss-demo';
const STUDENT: User = { name: 'Aarav Sharma', email: 'aarav@example.com', mobile: '9000000001' };

/* ---------- dates ---------- */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayPlus = (n: number, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
export const today = () => iso(new Date());
export const toDate = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtDate = (s: string) => toDate(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/^(\w+) /, '$1, ');
export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);
export const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------- storage ---------- */
function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; }
}

const blank = (): Data => ({
  cls: 12, stream: 'science', goals: ['board'], setupDone: false, steps: {}, doneAt: {}, revision: {}, attempts: [], tasks: [],
  week: { chapters: 5, tests: 3 }, days: [], goalList: [], habits: {}, focus: {}, myNotes: {}, chat: [], mentor: [], readNotices: [],
  prefs: { plan: true, tests: true, quotes: true, exam: true, assignment: true, live: true, mentor: true, email: false, sms: false },
  v: 0, bookmarks: [], resDone: {}, notices: [], assignments: [], exams: [], drafts: {}, threads: [], reminders: [], watched: [], subjectGoals: {}, tickets: [],
});

const VERSION = 2;
const stamp = (n: number, h = 10) => `${dayPlus(n)}T${String(h).padStart(2, '0')}:00:00`;

/** Sample records for the ALS features. Also added once to data saved by the earlier version. */
function seedV2(d: Data): Data {
  const subs = STREAMS[d.stream].subjects;
  const [a, b, c, e] = subs;
  const asg = (sid: SubjectId, chapter: number, title: string, brief: string, due: number, status: Assignment['status'], score?: number, feedback?: string): Assignment =>
    ({ id: uid(), cls: d.cls, sid, chapter, title, brief, due: dayPlus(due), max: 20, status, score, feedback, submittedAt: status !== 'pending' ? stamp(due - 2, 19) : undefined, answer: status !== 'pending' ? 'Submitted answer sheet.' : undefined });
  const ch = (sid: SubjectId, n: number) => CHAPTERS[d.cls][sid][n - 1] ?? 'Chapter';
  const mentorQ = (sid: SubjectId | undefined, subject: string, chapter: number | undefined, text: string, n: number, status: MentorStatus, reply?: string): MentorQuestion => {
    const m = mentorFor(sid).name;
    const thread: MentorMsg[] = [{ from: 'me', text, at: stamp(n, 18) }];
    if (reply) thread.push({ from: 'mentor', text: reply, at: stamp(n + 1, 11) });
    return { id: uid(), subject, sid, chapter, text, at: dayPlus(n), status, mentor: m, thread };
  };
  return {
    ...d, v: VERSION,
    assignments: d.assignments.length ? d.assignments : [
      asg(a, d.cls === 12 && a === 'physics' ? 9 : 2, `${ch(a, d.cls === 12 && a === 'physics' ? 9 : 2)} – Problem set`, 'Solve the ten numericals shared in class. Show each step and underline the final answer.', 2, 'pending'),
      asg(c, 7, `${ch(c, 7)} – Worksheet`, 'Complete the worksheet and write a short note on the method you used for each section.', 4, 'pending'),
      asg(b, 3, `${ch(b, 3)} – Short answers`, 'Answer the eight short-answer questions in 40–60 words each.', -3, 'submitted'),
      asg(e, 2, `${ch(e, 2)} – Case study`, 'Read the case and answer the four questions that follow.', -8, 'graded', 17, 'Clear answers. Add one diagram next time.'),
      asg(a, 1, `${ch(a, 1)} – Concept map`, 'Draw a concept map linking every key term in the chapter.', -14, 'graded', 15, 'Good links; two terms are missing.'),
    ],
    mentor: d.mentor.length ? d.mentor.map(normMentor) : [
      mentorQ(a, SUBJECT_NAMES[a], 2, `In ${ch(a, 2)}, why does the result change when the medium changes? I keep getting the sign wrong in numericals.`, -4, 'answered', 'Good question. Write the formula with the constant for the medium first, then substitute. Most sign errors come from the direction you take as positive — fix one direction at the start and stick to it. Try exercise 5 again and share your steps.'),
      mentorQ(undefined, 'Exam strategy', undefined, 'How should I split time between board revision and entrance practice in the last two months?', -10, 'resolved', 'Keep mornings for board subjects and evenings for entrance practice. From 30 days out, shift to 70% boards. Take one full mock every Sunday.'),
      mentorQ(b, SUBJECT_NAMES[b], 5, `Can you share a simple way to remember the key points of ${ch(b, 5)}?`, -1, 'pending'),
    ],
    notices: d.notices.length ? d.notices : [
      { id: uid(), type: 'exam', title: 'Unit Test 3 is open', text: `${SUBJECT_NAMES[a]} unit test closes in 2 days. 20 minutes.`, to: `/exams/ut-${a}`, at: stamp(-1, 9), read: false },
      { id: uid(), type: 'assignment', title: 'Assignment due in 2 days', text: `${SUBJECT_NAMES[a]} problem set is due ${fmtDate(dayPlus(2))}.`, to: '/assignments', at: stamp(0, 8), read: false },
      { id: uid(), type: 'live', title: 'Live doubt-clearing session today', text: `${SUBJECT_NAMES[a]} with ${mentorFor(a).name} at 7:00 pm.`, to: '/live', at: stamp(0, 7), read: false },
      { id: uid(), type: 'mentor', title: 'Your mentor replied', text: `${mentorFor(a).name} answered your ${SUBJECT_NAMES[a]} question.`, to: '/mentor', at: stamp(-3, 11), read: true },
      { id: uid(), type: 'assignment', title: 'Assignment graded', text: `${SUBJECT_NAMES[e]} case study: 17 / 20.`, to: '/assignments?tab=graded', at: stamp(-6, 16), read: true },
      { id: uid(), type: 'system', title: 'Welcome to Athena Learning Solutions', text: 'Higher Secondary • Classes 11–12. Your dashboard, exam centre and Ask Lumi are ready.', to: '/', at: stamp(-12, 9), read: true },
    ],
    threads: d.threads.length || !d.chat.length ? d.threads : [{ id: uid(), title: 'Earlier conversation', at: stamp(-1), msgs: d.chat.map((m) => ({ ...m, id: uid(), from: m.from === 'me' ? 'me' : 'lumi', at: stamp(-1) })) }],
    subjectGoals: Object.keys(d.subjectGoals).length ? d.subjectGoals : Object.fromEntries(subs.map((s, i) => [s, [6, 5, 6, 4, 3][i] ?? 4])),
    tasks: d.tasks.map((t) => (t.sid ? t : { ...t, sid: subs.find((s) => t.title.startsWith(SUBJECT_NAMES[s])) ?? (t.title.includes('Biology') ? subs.find((s) => s === 'biology') : undefined) })),
  };
}

/** Questions saved by the earlier version had no status or thread. */
function normMentor(m: Partial<MentorQuestion> & { id: string; subject: string; text: string; at: string }): MentorQuestion {
  return { status: 'pending', mentor: mentorFor(m.sid).name, thread: [{ from: 'me', text: m.text, at: `${m.at.slice(0, 10)}T12:00:00` }], ...m } as MentorQuestion;
}

/** Sample progress for the student, matching the figures in the design. */
function demoData(): Data {
  const d = blank();
  const all: Step[] = ['concepts', 'lecture', 'notes', 'practice'];
  const p65: Step[] = ['concepts', 'lecture'];
  const p80: Step[] = ['concepts', 'lecture', 'notes'];
  const fill = (sid: SubjectId, rows: (Step[] | 100)[]) => rows.forEach((r, i) => {
    const key = `12-${sid}-${i + 1}`;
    d.steps[key] = r === 100 ? all : r;
    if (r === 100) d.doneAt[key] = dayPlus(-20);
  });
  const full = (n: number) => Array<100>(n).fill(100);
  fill('physics', [100, 100, 100, p65, ['concepts'], 100, 100, 100, p80, 100, p65, 100, ['concepts']]);
  fill('chemistry', [...full(7), p80, p80]);
  fill('maths', [...full(7), p80, p65, p65]);
  fill('biology', [...full(11), ['concepts']]);
  fill('english', [...full(14), p80, p65]);
  d.doneAt['12-biology-11'] = dayPlus(-2);
  const rounds = (n: number) => [0, 1, 2, 3, 4].map((i) => i < n);
  d.revision = { '12-physics': rounds(3), '12-chemistry': rounds(4), '12-maths': rounds(3), '12-biology': rounds(4), '12-english': rounds(3) };
  const at = (n: number) => `${dayPlus(n)}T18:00:00`;
  const a = (kind: Attempt['kind'], sid: SubjectId | null, title: string, correct: number, total: number, n: number, marks?: string): Attempt =>
    ({ id: uid(), kind, cls: 12, stream: 'science', sid, title, correct, total, at: at(n), marks });
  d.attempts = [
    a('mock', null, 'Board Exam mock', 23, 30, -1, '23 / 30'), a('quiz', 'chemistry', 'Chemistry quiz', 8, 10, -3), a('quiz', 'physics', 'Physics quiz', 7, 10, -4),
    a('practice', 'physics', 'Ray Optics', 15, 20, -2), a('practice', 'chemistry', 'Electrochemical Cells', 16, 20, -5), a('practice', 'maths', 'Definite Integrals', 13, 20, -6),
    a('practice', 'biology', 'Evolution', 15, 20, -8), a('practice', 'english', 'Vistas', 11, 20, -9),
  ];
  const t = (n: number, title: string, minutes: number, done = false): Task => ({ id: uid(), date: dayPlus(n), title, minutes, done });
  d.tasks = [
    t(0, 'Physics: Ray Optics (Theory + Qs)', 90, true), t(0, 'Mathematics: Integrals (Practice)', 60), t(0, 'Chemistry: Aldehydes & Ketones', 60), t(0, 'Revise: Biology – Human Physiology', 60),
    t(1, 'Physics: Moving Charges (Notes + Qs)', 90), t(1, 'English: Article Writing', 45),
    t(2, 'Mathematics: Differential Equations', 60), t(2, 'Chemistry: Amines', 60),
    t(3, 'Biology: Ecosystem', 60), t(3, 'Physics: Nuclei', 60), t(4, 'Mathematics: Vector Algebra', 90),
    t(5, 'Full mock test and review', 180), t(6, 'Weekly revision', 120),
  ];
  d.days = Array.from({ length: 11 }, (_, i) => dayPlus(-1 - i));
  d.goalList = [
    { id: uid(), text: 'Score above 90% in boards', done: false }, { id: uid(), text: 'Finish the Physics syllabus', done: false }, { id: uid(), text: 'Write three mock tests', done: true },
  ];
  return d;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export type Status = 'Excellent' | 'Very Good' | 'On Track' | 'Needs Focus' | 'Not Started';
export const statusOf = (p: number): Status => (p >= 87 ? 'Excellent' : p >= 80 ? 'Very Good' : p >= 65 ? 'On Track' : p > 0 ? 'Needs Focus' : 'Not Started');

function useStore() {
  // Read-only on the student side: the record is maintained by the School Admin.
  const [user] = useState<User>(() => ({ ...STUDENT, ...read<Partial<User>>(USER) }));
  const [data, setData] = useState<Data>(() => {
    const saved = read<Partial<Data>>(DATA);
    let d: Data = { ...(saved ? blank() : demoData()), ...saved };
    d.prefs = { ...blank().prefs, ...saved?.prefs };
    if (d.v !== VERSION) d = seedV2(d);
    return d.days.includes(today()) ? d : { ...d, days: [today(), ...d.days] };
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try { localStorage.setItem(DATA, JSON.stringify(data)); } catch { setToast('Storage is full. Your latest change was not saved.'); }
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Simulated mentor replies: a pending question with replyDue gets an answer when the time comes.
  useEffect(() => {
    const due = data.mentor.filter((m) => m.status === 'pending' && m.replyDue);
    if (!due.length) return;
    const timers = due.map((m) => setTimeout(() => {
      const reply = `Thanks for asking. ${m.chapter && m.sid ? `For “${CHAPTERS[data.cls][m.sid][m.chapter - 1]}”, ` : ''}start from the key definitions in your notes, then try two solved examples before the exercise. If a step still feels unclear, reply here with where you got stuck and I will explain it with an example.`;
      setData((d) => ({
        ...d,
        mentor: d.mentor.map((x) => (x.id === m.id && x.status === 'pending' ? { ...x, status: 'answered', replyDue: undefined, thread: [...x.thread, { from: 'mentor', text: reply, at: new Date().toISOString().slice(0, 19) }] } : x)),
        notices: d.prefs.mentor ? [{ id: uid(), type: 'mentor', title: 'Your mentor replied', text: `${m.mentor} answered: “${m.text.slice(0, 60)}${m.text.length > 60 ? '…' : ''}”`, to: `/mentor?q=${m.id}`, at: new Date().toISOString().slice(0, 19), read: false }, ...d.notices] : d.notices,
      }));
    }, Math.max(500, (m.replyDue ?? 0) - Date.now())));
    return () => timers.forEach(clearTimeout);
  }, [data.mentor, data.cls]);

  const patch = useCallback((fn: (d: Data) => Partial<Data>) => setData((d) => ({ ...d, ...fn(d) })), []);

  const app = useMemo(() => {
    const { cls, stream } = data;
    const subjects = STREAMS[stream].subjects;
    const key = (sid: SubjectId, n: number) => `${cls}-${sid}-${n}`;
    const chapters = (sid: SubjectId) => CHAPTERS[cls][sid];
    const steps = (sid: SubjectId, n: number) => data.steps[key(sid, n)] ?? [];
    const chapterPct = (sid: SubjectId, n: number) => STEPS.reduce((s, x) => s + (steps(sid, n).includes(x.id) ? x.weight : 0), 0);
    const sum = (sid: SubjectId) => chapters(sid).reduce((s, _, i) => s + chapterPct(sid, i + 1), 0);
    const coverage = (sid: SubjectId) => Math.round(sum(sid) / chapters(sid).length);
    const completed = (sid: SubjectId) => chapters(sid).filter((_, i) => chapterPct(sid, i + 1) === 100).length;
    const revision = (sid: SubjectId) => data.revision[`${cls}-${sid}`] ?? [false, false, false, false, false];
    const rounds = (sid: SubjectId) => revision(sid).filter(Boolean).length;
    const mine = data.attempts.filter((a) => a.cls === cls && (a.sid === null ? a.stream === stream : subjects.includes(a.sid)));
    const acc = (list: Attempt[]) => pct(list.reduce((s, a) => s + a.correct, 0), list.reduce((s, a) => s + a.total, 0));
    const tests = mine.filter((a) => a.kind !== 'practice');
    const readiness = {
      coverage: Math.round(subjects.reduce((s, x) => s + sum(x), 0) / subjects.reduce((s, x) => s + chapters(x).length, 0)),
      practice: acc(mine.filter((a) => a.kind === 'practice')),
      revision: pct(subjects.reduce((s, x) => s + rounds(x), 0), subjects.length * 5),
      tests: acc(tests),
    };
    const total = Math.round((readiness.coverage + readiness.practice + readiness.revision + readiness.tests) / 4);
    const set = new Set(data.days);
    let streak = 0;
    while (set.has(dayPlus(-streak))) streak++;
    const since = dayPlus(-6);
    const weekChapters = Object.entries(data.doneAt).filter(([k, v]) => k.startsWith(`${cls}-`) && v >= since).length;
    const weekTests = tests.filter((a) => a.at.slice(0, 10) >= since).length;
    const weekPct = Math.round((Math.min(1, weekChapters / data.week.chapters) + Math.min(1, weekTests / data.week.tests)) * 50);
    const next = (sid: SubjectId) => Math.max(1, chapters(sid).findIndex((_, i) => chapterPct(sid, i + 1) < 100) + 1);
    return {
      user, data, cls, stream, subjects, chapters, steps, chapterPct, coverage, completed, revision, rounds, next,
      attempts: mine, tests, readiness, total, streak, weekChapters, weekTests, weekPct,
      todayTasks: data.tasks.filter((t) => t.date === today()),
      setStep: (sid: SubjectId, n: number, step: Step, on: boolean) => patch((d) => {
        const k = key(sid, n);
        const cur = d.steps[k] ?? [];
        const list = on ? [...new Set([...cur, step])] : cur.filter((s) => s !== step);
        const doneAt = { ...d.doneAt };
        if (list.length === STEPS.length) doneAt[k] ??= today(); else delete doneAt[k];
        return { steps: { ...d.steps, [k]: list }, doneAt };
      }),
      toggleRound: (sid: SubjectId, i: number) => patch((d) => ({ revision: { ...d.revision, [`${cls}-${sid}`]: revision(sid).map((v, j) => (j === i ? !v : v)) } })),
      addAttempt: (a: Omit<Attempt, 'id' | 'cls' | 'stream' | 'at'>) => patch((d) => ({ attempts: [{ ...a, id: uid(), cls, stream, at: `${today()}T${new Date().toTimeString().slice(0, 8)}` }, ...d.attempts] })),
      addTask: (t: Omit<Task, 'id' | 'done'>) => patch((d) => ({ tasks: [...d.tasks, { ...t, id: uid(), done: false }] })),
      editTask: (id: string, f: Partial<Task>) => patch((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...f } : t)) })),
      removeTask: (id: string) => patch((d) => ({ tasks: d.tasks.filter((t) => t.id !== id) })),
      /* bookmarks */
      isBookmarked: (to: string) => data.bookmarks.some((b) => b.to === to),
      toggleBookmark: (b: Omit<Bookmark, 'id' | 'at'>) => patch((d) => ({
        bookmarks: d.bookmarks.some((x) => x.to === b.to) ? d.bookmarks.filter((x) => x.to !== b.to) : [{ ...b, id: uid(), at: new Date().toISOString().slice(0, 19) }, ...d.bookmarks],
      })),
      /* resource-level completion */
      resKey: (sid: SubjectId, n: number, kind: string) => `${cls}-${sid}-${n}-${kind}`,
      isResDone: (k: string) => !!data.resDone[k],
      setResDone: (k: string, on: boolean) => patch((d) => { const r = { ...d.resDone }; if (on) r[k] = today(); else delete r[k]; return { resDone: r }; }),
      /* notifications */
      unread: data.notices.filter((n) => !n.read).length,
      addNotice: (n: Omit<Notice, 'id' | 'at' | 'read'>) => patch((d) => (d.prefs[n.type === 'system' ? 'plan' : n.type] === false ? {} : { notices: [{ ...n, id: uid(), at: new Date().toISOString().slice(0, 19), read: false }, ...d.notices].slice(0, 80) })),
      readNotice: (ids: string[] | 'all', read = true) => patch((d) => ({ notices: d.notices.map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, read } : n)) })),
      removeNotice: (id: string) => patch((d) => ({ notices: d.notices.filter((n) => n.id !== id) })),
      /* assignments for the current class and stream */
      assignments: data.assignments.filter((x) => x.cls === cls && subjects.includes(x.sid)),
      toggleReminder: (id: string) => patch((d) => ({ reminders: d.reminders.includes(id) ? d.reminders.filter((x) => x !== id) : [...d.reminders, id] })),
      /* exams */
      examResults: data.exams.filter((x) => x.cls === cls && x.stream === stream),
    };
  }, [user, data, patch]);

  return { app, toast, setToast, patch };
}

type Store = ReturnType<typeof useStore>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) { return <Ctx.Provider value={useStore()}>{children}</Ctx.Provider>; }
export function useSession() { const s = useContext(Ctx); if (!s) throw new Error('StoreProvider is missing'); return s; }
export function useApp() { return useSession().app; }
export type App = ReturnType<typeof useApp>;
