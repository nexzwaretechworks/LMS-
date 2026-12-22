/**
 * Mock data for the ALS Higher Secondary features (teachers, mentors, exams, certificates, papers).
 * Frontend only: replace these with responses from your API when it is ready.
 */
import { EXAMS } from './content';
import { QUESTIONS, poolOf, type Question } from './questions';
import { CHAPTERS, SUBJECT_NAMES, topicsOf, type Cls, type Stream, type SubjectId } from './subjects';

export const BRAND = {
  name: 'Athena Learning Solutions',
  full: 'Athena Learning Solutions',
  level: 'HIGHER SECONDARY • CLASSES 11–12',
  subtitle: 'Learning Management System',
  tagline: 'Learn • Practise • Achieve',
  mascot: 'Lumi',
};
const BASE = import.meta.env.BASE_URL;
/** Official ALS artwork copied from the ALS Middle School LMS. */
export const ASSET = {
  logo: `${BASE}assets/als-logo.png`,
  mascot: `${BASE}assets/als-hedgehog-mascot.webp`,
  mascotCut: `${BASE}assets/als-hedgehog-mascot-cutout.webp`,
};

/** Student record details that the API would provide. */
/**
 * The student's school record. Created and updated by the School Admin only;
 * the student portal reads it and never writes it. `cls` and `stream` are the
 * enrolled class and stream, which stay fixed while the student browses other
 * classes' material from the header or the Subjects page.
 */
export const PROFILE: {
  readonly studentId: string; readonly roll: string; readonly section: string; readonly school: string; readonly board: string; readonly year: string;
  readonly cls: Cls; readonly stream: Stream;
  readonly parent: { readonly name: string; readonly relation: string; readonly mobile: string; readonly email: string };
} = {
  studentId: 'ALS-HS-24-0142', roll: '12', section: 'A', school: 'ALS Higher Secondary School', board: 'CBSE',
  year: '2025–26', cls: 12, stream: 'science',
  parent: { name: 'Rajesh Sharma', relation: 'Father', mobile: '98xxxxxx21', email: 'rajesh.sharma@example.com' },
};

export interface Person { name: string; role: string; initials: string; exp: string }
const p = (name: string, role: string, exp: string): Person => ({ name, role, exp, initials: name.replace(/^(Dr|Mr|Ms|Mrs)\.\s*/, '').split(' ').map((x) => x[0]).join('').slice(0, 2) });

export const TEACHERS: Record<SubjectId, Person> = {
  physics: p('Dr. Meera Iyer', 'Physics faculty', '14 yrs'), chemistry: p('Mr. Arun Nair', 'Chemistry faculty', '11 yrs'),
  maths: p('Ms. Kavya Rao', 'Mathematics faculty', '9 yrs'), biology: p('Dr. Sana Qureshi', 'Biology faculty', '12 yrs'),
  english: p('Mrs. Nandini Menon', 'English faculty', '16 yrs'), accountancy: p('Mr. Vivek Jain', 'Accountancy faculty', '10 yrs'),
  business: p('Ms. Ritu Malhotra', 'Business Studies faculty', '8 yrs'), economics: p('Dr. Farhan Ali', 'Economics faculty', '13 yrs'),
  history: p('Mrs. Lakshmi Pillai', 'History faculty', '15 yrs'), polsci: p('Mr. Rohan Das', 'Political Science faculty', '7 yrs'),
  geography: p('Ms. Anjali Bose', 'Geography faculty', '9 yrs'),
};
export const GENERAL_MENTOR = p('Mr. Sanjay Kulkarni', 'Academic & career mentor', '18 yrs');
export const mentorFor = (sid?: SubjectId) => (sid ? TEACHERS[sid] : GENERAL_MENTOR);

/* ---------- difficulty for the teacher question bank ---------- */
export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTY: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
/** Stable difficulty per question until the bank sends its own tag. */
export function difficultyOf(q: Question): Difficulty {
  let h = 0;
  for (const c of q.id + q.q) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (['easy', 'medium', 'hard'] as const)[h % 3];
}
export const chaptersOfTopic = (cls: Cls, sid: SubjectId, topic: string) => topicsOf(cls, sid).find(([t]) => t === topic)?.[1] ?? [];
export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id);

/* ---------- native examinations ---------- */
export type ExamType = 'scheduled' | 'mock' | 'subject' | 'chapter';
export interface ExamDef {
  id: string; title: string; type: ExamType; sub: string; sids: SubjectId[]; topics?: string[];
  count: number; minutes: number; mark: number; minus: number; opens?: string; closes?: string;
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

export function examCatalog(cls: Cls, stream: Stream, subjects: SubjectId[]): ExamDef[] {
  const size = (sids: SubjectId[], topics?: string[], max = 15) => Math.min(max, poolOf({ cls, sids, topics }).length);
  const [a, b] = subjects;
  const scheduled: ExamDef[] = [
    { id: `ut-${a}`, title: `Unit Test 3 – ${SUBJECT_NAMES[a]}`, type: 'scheduled', sub: 'Teacher-set test • Chapters 1–4', sids: [a], count: size([a], undefined, 12), minutes: 20, mark: 1, minus: 0, opens: plus(-1), closes: plus(2) },
    { id: `ut-${b}`, title: `Unit Test 3 – ${SUBJECT_NAMES[b]}`, type: 'scheduled', sub: 'Teacher-set test • Chapters 1–4', sids: [b], count: size([b], undefined, 12), minutes: 20, mark: 1, minus: 0, opens: plus(3), closes: plus(5) },
    { id: 'preboard-1', title: `Pre-Board Examination 1 – Class ${cls}`, type: 'scheduled', sub: 'All subjects • Board pattern', sids: subjects, count: size(subjects, undefined, 30), minutes: 60, mark: 1, minus: 0, opens: plus(9), closes: plus(10) },
  ];
  const mocks: ExamDef[] = EXAMS.map((e) => ({ id: `mock-${e.id}`, title: `${e.name} Mock Test`, type: 'mock', sub: `${e.note} • +${e.mark}${e.minus ? ` / −${e.minus}` : ''} marking`, sids: e.sids[stream], count: size(e.sids[stream], undefined, 30), minutes: 45, mark: e.mark, minus: e.minus }));
  const bySubject: ExamDef[] = subjects.map((s) => ({ id: `sub-${s}`, title: `${SUBJECT_NAMES[s]} – Full Syllabus Test`, type: 'subject', sub: `All ${CHAPTERS[cls][s].length} chapters`, sids: [s], count: size([s]), minutes: 20, mark: 1, minus: 0 }));
  return [...scheduled, ...mocks, ...bySubject];
}

export function chapterExam(cls: Cls, sid: SubjectId, n: number): ExamDef {
  const topics = topicsOf(cls, sid).filter(([, ch]) => ch.includes(n)).map(([t]) => t);
  const count = Math.min(10, poolOf({ cls, sids: [sid], topics }).length);
  return { id: `ch-${sid}-${n}`, title: `${SUBJECT_NAMES[sid]} – Ch ${n}: ${CHAPTERS[cls][sid][n - 1]}`, type: 'chapter', sub: 'Chapter-wise test', sids: [sid], topics, count, minutes: Math.max(5, count * 1.5), mark: 1, minus: 0 };
}

export function findExam(id: string, cls: Cls, stream: Stream, subjects: SubjectId[]): ExamDef | undefined {
  const m = id.match(/^ch-([a-z]+)-(\d+)$/);
  if (m) {
    const sid = m[1] as SubjectId;
    return subjects.includes(sid) && CHAPTERS[cls][sid][Number(m[2]) - 1] ? chapterExam(cls, sid, Number(m[2])) : undefined;
  }
  return examCatalog(cls, stream, subjects).find((e) => e.id === id);
}

export const EXAM_RULES = [
  'The timer starts when you press Start and keeps running if you leave the page.',
  'Your answers are saved automatically on this device as you go.',
  'Use Mark for Review to come back to a question; marked answers are still scored.',
  'The test is submitted automatically when the time runs out.',
  'Do not refresh repeatedly or open the test in two tabs.',
];

/* ---------- previous year papers (pattern papers) ---------- */
export const PAPER_YEARS = [2025, 2024, 2023, 2022, 2021];
/** Questions for a practice paper in the pattern of a given year, picked steadily from the bank. */
export function paperQuestions(cls: Cls, sid: SubjectId, year: number): Question[] {
  const pool = poolOf({ cls, sids: [sid] });
  if (!pool.length) return [];
  const n = Math.min(10, pool.length);
  const start = (year * 7) % pool.length;
  return Array.from({ length: n }, (_, i) => pool[(start + i * 3) % pool.length]).filter((q, i, a) => a.indexOf(q) === i);
}

/* ---------- certificates ---------- */
export interface Certificate { id: string; title: string; issued: string; grade: string; by: string }
export const CERTIFICATES: Certificate[] = [
  { id: 'ALS-CERT-24-7Q3K9', title: 'Class 11 Science – Annual Course Completion', issued: '2025-04-12', grade: 'A1', by: 'ALS Higher Secondary School' },
  { id: 'ALS-CERT-25-M2X8P', title: 'Physics Olympiad Preparation Programme', issued: '2025-09-30', grade: 'Distinction', by: 'ALS Academic Cell' },
  { id: 'ALS-CERT-25-R5T1D', title: 'Board Exam Mock Series – Term 1', issued: '2025-11-20', grade: '82%', by: 'ALS Examination Cell' },
];

/* ---------- helpers ---------- */
export const initials = (name: string) => name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
