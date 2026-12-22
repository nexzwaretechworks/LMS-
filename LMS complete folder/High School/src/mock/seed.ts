/** The sample school the app starts with. Dates are set relative to the moment the data is first created. */
import { LESSONS } from '../data/lessons';
import { SUBJECTS } from '../data/subjects';
import type { ClassNo, Lesson, NoteType, QType, Question } from '../data/types';
import { makePdf } from './pdf';
import { correct, newCertificateId } from './questions';
import {
  DB_VERSION, iso, localDay, uid,
  type AttemptRow, type Db, type ExamRow, type QBody, type QuestionRow, type SubmissionRow, type UserRow, type Value,
} from './store';

export const DEMO_PASSWORD = 'mango-river-kite';
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** Seconds of the built-in animated lesson: one scene of 6 seconds each (see VideoPage). */
const sceneSeconds = (l: Lesson) => (6 + (l.figure ? 1 : 0)) * 6;

/** Sample chapter notes, made from the lesson text, so the PDF reader has something to open. */
export function builtinPdf(key: string) {
  const [, lessonKey, title] = key.match(/^notes:([^|]+)\|(.*)$/) ?? [];
  const l = LESSONS[lessonKey ?? ''];
  if (!l) return null;
  return makePdf([
    { title, lines: [...l.concept, ...(l.equations ?? []), l.conclusion] },
    { title: 'Worked Example', lines: [l.example.problem, ...l.example.steps.map((s, i) => `Step ${i + 1}: ${s}`)] },
    { title: 'Key Points and Practice', lines: [...l.keyPoints.map((k) => `- ${k}`), '', ...l.practice.map(([q, o], i) => `${i + 1}. ${q}  (${o.join(' / ')})`)] },
  ]);
}

export function seed(): Db {
  const now = Date.now();
  const ago = (t: number) => iso(now - t);
  /** A clock time on a day counted from today, such as 18:29 three days from now. */
  const at = (days: number, h: number, m = 0) => { const d = new Date(now + days * DAY); d.setHours(h, m, 0, 0); return d.toISOString(); };

  const db: Db = {
    version: DB_VERSION,
    school: { name: 'ALS (sample school)', settings: { lumiDailyLimit: 20, lumiRetentionDays: 90, liveLateMinutes: 10, liveReminderMinutes: 15 } },
    openStudent: 'LU10-045', session: null, lastJobs: 0,
    classes: [], users: [], sessions: [], subjects: [], chapters: [], teaching: [], files: [], resources: [], progress: [], visits: [],
    completions: [], points: [], activity: [], bookmarks: [], notes: [], questions: [], solved: [], practiceSets: [], exams: [], examQuestions: [],
    attempts: [], answers: [], assignments: [], submissions: [], live: [], reminders: [], attendance: [], notifications: [], prefs: [],
    lumiMessages: [], lumiQuestions: [], certificates: [],
  };

  // ---- Classes, subjects and chapters ----
  const a10 = { id: uid(), grade: 10, section: 'A' }, b9 = { id: uid(), grade: 9, section: 'B' };
  db.classes.push(a10, b9);
  const subjectId: Record<string, string> = {};
  const chapterId: Record<string, string> = {};
  for (const grade of [9, 10] as ClassNo[]) {
    for (const [p, s] of SUBJECTS[grade].entries()) {
      const id = uid();
      subjectId[`${grade}-${s.id}`] = id;
      db.subjects.push({ id, grade, code: s.id, name: s.name, short: s.short, note: s.note ?? null, position: p });
      s.chapters.forEach((title, i) => { const c = { id: uid(), subject_id: id, n: i + 1, title }; chapterId[`${grade}-${s.id}-${i + 1}`] = c.id; db.chapters.push(c); });
    }
  }

  // ---- People ----
  const person = (u: Partial<UserRow> & Pick<UserRow, 'login_id' | 'name' | 'role'>): UserRow => {
    const row: UserRow = { id: uid(), email: null, class_id: null, roll_no: null, avatar: 'kavin', guardian: '', phone: '', password: DEMO_PASSWORD, must_change: false, active: true, wellbeing_lead: false, ...u };
    db.users.push(row);
    return row;
  };
  const priya = person({ login_id: 'T-PRIYA', name: 'Ms. Priya S.', role: 'teacher', email: 'priya.s@als-school.example', wellbeing_lead: true });
  const arun = person({ login_id: 'T-ARUN', name: 'Mr. Arun V.', role: 'teacher', email: 'arun.v@als-school.example' });
  const student = (login: string, name: string, cls: typeof a10, roll: string, avatar: UserRow['avatar'], guardian: string, phone: string) =>
    person({ login_id: login, name, role: 'student', class_id: cls.id, roll_no: roll, avatar, guardian, phone, email: `${name.split(' ')[0].toLowerCase()}.${login.slice(-3)}@als-school.example` });
  const kavin = student('LU10-045', 'Kavin R.', a10, '45', 'kavin', 'Ramesh K. (Father)', '+91 98765 43210');
  const divya = student('LU10-046', 'Divya S.', a10, '46', 'meera', 'Lakshmi S. (Mother)', '+91 98450 11223');
  const arjun = student('LU10-047', 'Arjun K.', a10, '47', 'kavin', 'Karthik M. (Father)', '+91 99620 33445');
  const nila = student('LU10-048', 'Nila M.', a10, '48', 'meera', 'Mala R. (Mother)', '+91 94440 55667');
  const rahul = student('LU10-049', 'Rahul P.', a10, '49', 'kavin', 'Prakash V. (Father)', '+91 90030 77889');
  student('LU10-050', 'Sneha V.', a10, '50', 'meera', 'Vani P. (Mother)', '+91 97100 99001');
  const meera = student('LU09-032', 'Meera S.', b9, '32', 'meera', 'Sundar R. (Father)', '+91 98840 12121');
  student('LU09-033', 'Vikram T.', b9, '33', 'kavin', 'Thomas J. (Father)', '+91 98410 34343');
  student('LU09-034', 'Anu J.', b9, '34', 'meera', 'Jaya L. (Mother)', '+91 90940 56565');

  const teach = (t: UserRow, cls: typeof a10, codes: string[]) => codes.forEach((c) => db.teaching.push({ teacher_id: t.id, class_id: cls.id, subject_id: subjectId[`${cls.grade}-${c}`] }));
  teach(priya, a10, ['maths', 'science']); teach(priya, b9, ['maths']);
  teach(arun, a10, ['maths', 'science', 'english', 'social', 'tamil']); teach(arun, b9, ['science', 'english', 'social', 'tamil']);
  const teacherOf = (code: string) => (code === 'maths' || code === 'science' ? priya : arun);

  // ---- Lessons, videos, practice questions and chapter tests from the app's own content ----
  const question = (chapter: string, type: QType, body: QBody, o: Partial<QuestionRow> = {}): QuestionRow => {
    const q: QuestionRow = {
      id: uid(), chapter_id: chapter, type, category: 'Concept', difficulty: 'medium', marks: 1, body, use_in: 'both', core_position: null, status: 'approved',
      review_note: null, version: 1, created_by: null, reviewed_by: null, created_at: ago(40 * DAY), updated_at: ago(40 * DAY), ...o,
    };
    db.questions.push(q);
    return q;
  };
  const single = ([text, options, answer, why]: Question): QBody => ({ text, options, answer, why });
  const lessonRes: Record<string, string> = {}, videoRes: Record<string, string> = {}, chapterTest: Record<string, string> = {};
  const corePractice: Record<string, string[]> = {}, testQs: Record<string, QuestionRow[]> = {};
  const exam = (e: Partial<ExamRow> & Pick<ExamRow, 'kind' | 'title' | 'subject_id' | 'minutes'>, qs: { q: QuestionRow; marks?: number }[]): ExamRow => {
    const row: ExamRow = {
      id: uid(), chapter_id: null, instructions: '', opens_at: null, closes_at: null, attempts_allowed: 1, pass_mark: 80, shuffle: false, release: 'auto',
      released_at: null, certificate: false, status: 'published', classes: [], created_by: null, created_at: ago(40 * DAY), ...e,
    };
    db.exams.push(row);
    qs.forEach(({ q, marks }, i) => db.examQuestions.push({ id: uid(), exam_id: row.id, question_id: q.id, position: i + 1, marks: marks ?? q.marks, type: row.status === 'published' ? q.type : null, body: row.status === 'published' ? structuredClone(q.body) : null }));
    return row;
  };
  for (const [key, l] of Object.entries(LESSONS)) {
    const [grade, code] = key.split('-');
    const ch = chapterId[key];
    if (!ch) continue;
    const title = db.chapters.find((c) => c.id === ch)!.title;
    const { practice, test, videoUrl: _unused, ...content } = l;
    const lesson = { id: uid(), chapter_id: ch, kind: 'lesson' as const, title, content, file_id: null, units: 3, status: 'approved' as const, position: 1, created_by: null, reviewed_by: null, created_at: ago(40 * DAY) };
    const video = { ...lesson, id: uid(), kind: 'video' as const, title: `${title} – Video Lesson`, content: {}, units: sceneSeconds(l), position: 2 };
    db.resources.push(lesson, video);
    lessonRes[key] = lesson.id; videoRes[key] = video.id;
    corePractice[key] = practice.map((q, k) => question(ch, 'single', single(q), { use_in: 'practice', core_position: k + 1 }).id);
    testQs[key] = test.map((q) => question(ch, 'single', single(q), { use_in: 'exam' }));
    chapterTest[key] = exam({ kind: 'chapter_test', title: `${title} – Chapter Test`, subject_id: subjectId[`${grade}-${code}`], chapter_id: ch, minutes: test.length, attempts_allowed: 0 }, testQs[key].map((q) => ({ q }))).id;
  }

  // ---- Sample PDFs made from the lesson text ----
  const pdf = (lessonKey: string, title: string, by: UserRow, reviewer: UserRow | null, status: 'approved' | 'review', days: number) => {
    const builtin = `notes:${lessonKey}|${title}`;
    const made = builtinPdf(builtin)!;
    const file = { id: uid(), owner_id: by.id, purpose: 'resource' as const, name: `${title}.pdf`, mime: 'application/pdf', size: made.blob.size, scan: 'clean' as const, created_at: ago(days * DAY), builtin };
    db.files.push(file);
    const r = { id: uid(), chapter_id: chapterId[lessonKey], kind: 'pdf' as const, title, content: { pages: made.text }, file_id: file.id, units: made.text.length, status, position: 3, created_by: by.id, reviewed_by: reviewer?.id ?? null, created_at: ago(days * DAY) };
    db.resources.push(r);
    return r;
  };
  const notes1 = pdf('10-maths-1', 'Real Numbers – Chapter Notes', priya, arun, 'approved', 30);
  pdf('10-maths-2', 'Polynomials – Chapter Notes', priya, arun, 'approved', 25);
  pdf('10-science-15', 'Our Environment – Revision Sheet', arun, null, 'review', 2);

  // ---- More bank questions, for practice sets and exams ----
  const ch = (k: string) => chapterId[k];
  const by = { created_by: priya.id, reviewed_by: arun.id };
  const E1 = question(ch('10-maths-1'), 'single', { text: 'The HCF of 26 and 91 is', options: ['13', '7', '26', '1'], answer: 0, why: '$26 = 2 × 13$ and $91 = 7 × 13$, so HCF = 13.' }, { ...by, difficulty: 'easy' });
  const E2 = question(ch('10-maths-1'), 'truefalse', { text: 'Every irrational number is a real number.', options: ['True', 'False'], answer: 0, why: 'Real numbers are made of the rational and the irrational numbers.' }, { ...by, difficulty: 'easy' });
  const E3 = question(ch('10-maths-1'), 'number', { text: 'Find the LCM of 6, 72 and 120.', answer: 360, why: '$6 = 2 × 3$, $72 = 2^3 × 3^2$, $120 = 2^3 × 3 × 5$, so LCM $= 2^3 × 3^2 × 5 = 360$.' }, { ...by, category: 'Calculation' });
  const E4 = question(ch('10-maths-1'), 'multi', { text: 'Which of these are irrational?', options: ['√2', '0.25', 'π', '√49'], answer: [0, 2], why: '√2 and π cannot be written as p/q. 0.25 = 1/4 and √49 = 7.' }, { ...by, difficulty: 'hard', marks: 2 });
  const E5 = question(ch('10-maths-2'), 'single', { text: 'How many zeroes can a quadratic polynomial have at most?', options: ['1', '2', '3', 'Any number'], answer: 1, why: 'A polynomial of degree $n$ has at most $n$ zeroes.' }, { ...by, difficulty: 'easy' });
  const E6 = question(ch('10-maths-2'), 'number', { text: 'If 1 is a zero of $x^2 − 3x + k$, find $k$.', answer: 2, why: '$1 − 3 + k = 0$ gives $k = 2$.' }, { ...by, category: 'Calculation' });
  const E7 = question(ch('10-maths-2'), 'truefalse', { text: 'The graph of a quadratic polynomial is a straight line.', options: ['True', 'False'], answer: 1, why: 'It is a parabola.' }, by);
  const E8 = question(ch('10-maths-2'), 'written', { text: 'Find a quadratic polynomial whose zeroes are 3 and −2. Show your working.', why: 'Sum = 1 and product = −6, so $x^2 − x − 6$.', guide: 'Sum of zeroes = 1 (1 mark). Product = −6 (1 mark). Polynomial $x^2 − x − 6$, or any non-zero multiple of it (1 mark).' }, { ...by, difficulty: 'hard', marks: 3, use_in: 'exam', category: 'Reasoning' });
  const E9 = question(ch('10-maths-3'), 'single', { text: 'The pair $x + y = 5$ and $x − y = 1$ has the solution', options: ['(3, 2)', '(2, 3)', '(4, 1)', '(1, 4)'], answer: 0, why: 'Adding gives $2x = 6$, so $x = 3$ and $y = 2$.' }, by);
  const E10 = question(ch('10-maths-3'), 'number', { text: 'Solve $2x + 3y = 12$ and $x − y = 1$. What is $x$?', answer: 3, why: '$x = y + 1$, so $2y + 2 + 3y = 12$, $y = 2$ and $x = 3$.' }, { ...by, difficulty: 'hard', marks: 2, category: 'Calculation' });
  const E11 = question(ch('10-maths-3'), 'written', { text: 'In two or three sentences, explain when a pair of linear equations has no solution.', why: 'The lines are parallel.', guide: 'Says the lines are parallel and never meet (1 mark). Gives $a_1/a_2 = b_1/b_2 ≠ c_1/c_2$ (1 mark).' }, { ...by, marks: 2, use_in: 'exam', category: 'Reasoning' });
  const E12 = question(ch('10-maths-4'), 'single', { text: 'The discriminant of $x^2 − 4x + 4$ is', options: ['0', '4', '8', '16'], answer: 0, why: '$b^2 − 4ac = 16 − 16 = 0$.' }, by);
  const E13 = question(ch('10-maths-4'), 'truefalse', { text: '$x^2 + 1 = 0$ has two real roots.', options: ['True', 'False'], answer: 1, why: 'The discriminant is −4, which is below 0.' }, { ...by, difficulty: 'easy' });
  const sci = { created_by: arun.id, reviewed_by: priya.id };
  const S1 = question(ch('10-science-15'), 'single', { text: 'Which of these is biodegradable?', options: ['Plastic bag', 'Glass bottle', 'Fruit peel', 'Aluminium foil'], answer: 2, why: 'Microbes can break down fruit peel.' }, { ...sci, difficulty: 'easy' });
  const S2 = question(ch('10-science-15'), 'truefalse', { text: 'Only about 10% of energy passes from one trophic level to the next.', options: ['True', 'False'], answer: 0, why: 'This is the 10 percent law.' }, sci);
  const S3 = question(ch('10-science-15'), 'written', { text: 'Why is the loss of the ozone layer a concern? Give two reasons.', why: 'Ozone shields the Earth from ultraviolet radiation.', guide: 'More UV radiation reaches the Earth (1 mark). One effect such as skin cancer, eye damage or harm to crops and plankton (1 mark).' }, { ...sci, marks: 2, use_in: 'exam', category: 'Reasoning' });
  const S4 = question(ch('10-science-15'), 'multi', { text: 'Which of these are decomposers?', options: ['Bacteria', 'Fungi', 'Grass', 'Deer'], answer: [0, 1], why: 'Bacteria and fungi break down dead matter.' }, { ...sci, marks: 2 });
  // Waiting for a second teacher.
  question(ch('10-maths-4'), 'single', { text: 'The roots of $x^2 − 5x + 6 = 0$ are', options: ['2 and 3', '−2 and −3', '1 and 6', '−1 and −6'], answer: 0, why: '$(x − 2)(x − 3) = 0$.' }, { created_by: arun.id, status: 'review', created_at: ago(DAY), updated_at: ago(DAY) });
  question(ch('10-science-15'), 'truefalse', { text: 'Most food chains have more than seven trophic levels.', options: ['True', 'False'], answer: 1, why: 'Energy runs out after three or four levels.' }, { created_by: arun.id, status: 'review', created_at: ago(2 * DAY), updated_at: ago(2 * DAY) });
  question(ch('10-maths-3'), 'single', { text: 'The lines $x + 2y = 4$ and $2x + 4y = 8$ are', options: ['intersecting', 'parallel', 'coincident', 'perpendicular'], answer: 2, why: 'All three ratios are equal.' }, { created_by: priya.id, status: 'review', created_at: ago(3 * HOUR), updated_at: ago(3 * HOUR) });
  question(ch('10-maths-2'), 'number', { text: 'Find the product of the zeroes of $3x^2 + 5x − 2$.', answer: -0.67, tolerance: 0.01, why: '$c/a = −2/3$.' }, { created_by: priya.id, status: 'draft', difficulty: 'hard', created_at: ago(HOUR), updated_at: ago(HOUR) });

  // ---- Exams ----
  const m10 = subjectId['10-maths'], s10 = subjectId['10-science'], m9 = subjectId['9-maths'];
  const diag = exam({ kind: 'exam', title: 'Mathematics – Diagnostic Test', subject_id: m10, instructions: 'Answer every question. Calculators are not allowed.', opens_at: at(-14, 9), closes_at: at(-12, 17), minutes: 20, pass_mark: 40, classes: [a10.id], created_by: priya.id, created_at: ago(20 * DAY) },
    [{ q: E1 }, { q: E2 }, { q: E3 }, { q: E5 }]);
  const unit = exam({ kind: 'exam', title: 'Mathematics – Unit Test 1', subject_id: m10, instructions: 'Chapters 1 to 3. Show your working in the written answers. Your teacher releases the results after marking.', opens_at: at(-1, 8), closes_at: at(2, 20), minutes: 30, pass_mark: 40, release: 'manual', classes: [a10.id], created_by: priya.id, created_at: ago(5 * DAY) },
    [{ q: E4 }, { q: E6 }, { q: E7 }, { q: E8 }, { q: E9 }, { q: E10 }, { q: E11 }]);
  exam({ kind: 'exam', title: 'Science – Our Environment Quiz', subject_id: s10, instructions: 'Two attempts are allowed. Score 50% or more to earn a certificate.', opens_at: at(3, 10), closes_at: at(3, 11, 30), minutes: 45, attempts_allowed: 2, pass_mark: 50, certificate: true, classes: [a10.id], created_by: arun.id, created_at: ago(DAY) },
    [{ q: S1 }, { q: S2 }, { q: S3 }, { q: S4 }]);
  exam({ kind: 'exam', title: 'Mathematics – Linear Equations Check', subject_id: m9, instructions: 'A short check on Chapter 4.', opens_at: ago(HOUR), closes_at: at(5, 18), minutes: 15, pass_mark: 50, classes: [b9.id], created_by: priya.id, created_at: ago(2 * DAY) },
    (testQs['9-maths-4'] ?? []).map((q) => ({ q })));
  exam({ kind: 'exam', title: 'Mathematics – Unit Test 2', subject_id: m10, instructions: 'Chapter 4.', minutes: 20, pass_mark: 40, status: 'draft', classes: [a10.id], created_by: priya.id, created_at: ago(HOUR) },
    [{ q: E12 }, { q: E13 }]);

  /** A finished attempt. `picks` holds each answer in question order; written answers get the marks given in `written`. */
  const sat = (examId: string, user: UserRow, n: number, picks: Value[], start: number, minutes: number, written: (number | null)[] = [], marker: UserRow | null = null) => {
    const e = db.exams.find((x) => x.id === examId)!;
    const qs = db.examQuestions.filter((q) => q.exam_id === examId).sort((a, b) => a.position - b.position);
    const a: AttemptRow = {
      id: uid(), exam_id: examId, user_id: user.id, n, question_order: qs.map((q) => ({ q: q.id, o: (q.body?.options ?? []).map((_, i) => i) })),
      started_at: iso(start), deadline: iso(Math.min(start + e.minutes * MIN, e.closes_at ? new Date(e.closes_at).getTime() : Infinity)), status: 'marked',
      submitted_at: iso(start + minutes * MIN), submitted_by: 'student', score: 0, max_score: qs.reduce((s, q) => s + q.marks, 0), recheck_note: null,
    };
    let w = 0, open = false, score = 0;
    qs.forEach((q, i) => {
      const value = picks[i] ?? null;
      const ok = q.type === 'written' ? null : correct(q.type!, q.body!, value);
      const marks = q.type === 'written' ? (written[w++] ?? null) : ok ? q.marks : 0;
      if (marks === null) open = true; else score += marks;
      db.answers.push({ attempt_id: a.id, exam_question_id: q.id, value, flagged: false, seq: 1, saved_at: a.submitted_at!, marks, feedback: null, marked_by: q.type === 'written' && marks !== null ? marker?.id ?? null : null });
    });
    a.status = open ? 'marking' : 'marked';
    a.score = open ? null : score;
    db.attempts.push(a);
    return a;
  };
  const rights = (key: string, wrong: number[] = []) => testQs[key].map((q, i) => (wrong.includes(i) ? ((q.body.answer as number) + 1) % (q.body.options?.length ?? 2) : (q.body.answer as number)));
  // Chapter tests
  sat(chapterTest['10-maths-1'], kavin, 1, rights('10-maths-1', [2]), now - 11 * DAY, 3);
  sat(chapterTest['10-maths-1'], kavin, 2, rights('10-maths-1'), now - 9 * DAY, 2);
  sat(chapterTest['10-english-9'], kavin, 1, rights('10-english-9'), now - 3 * DAY, 3);
  // Below the pass mark, so the chapter is still in progress.
  const sciLen = testQs['10-science-15'].length;
  const sciTest = sat(chapterTest['10-science-15'], kavin, 1, rights('10-science-15', Array.from({ length: Math.ceil(sciLen * 0.21) }, (_, i) => sciLen - 1 - i)), now - DAY - 2 * HOUR, 3);
  sat(chapterTest['10-maths-1'], divya, 1, rights('10-maths-1'), now - 6 * DAY, 2);
  sat(chapterTest['10-maths-1'], nila, 1, rights('10-maths-1', [1]), now - 5 * DAY, 3);
  // Diagnostic test: E1 13 → 0, E2 → 0, E3 → 360, E5 → 1
  const dStart = new Date(diag.opens_at!).getTime() + 2 * HOUR;
  sat(diag.id, kavin, 1, [0, 0, '300', 1], dStart, 16);
  sat(diag.id, divya, 1, [0, 0, '360', 1], dStart + 20 * MIN, 14);
  sat(diag.id, arjun, 1, [1, 0, '360', 2], dStart + 3 * HOUR, 19);
  sat(diag.id, nila, 1, [0, 1, '360', 1], dStart + DAY, 18);
  sat(diag.id, rahul, 1, [0, 0, '360', 1], dStart + DAY + HOUR, 17);
  // Unit Test 1: Divya waits for marking; Arjun is marked but the result is not released yet.
  const unitStart = new Date(unit.opens_at!).getTime() + 3 * HOUR;
  sat(unit.id, divya, 1, [[0, 2], '2', 1, 'Sum of zeroes = 3 + (−2) = 1. Product = 3 × (−2) = −6. So the polynomial is x² − x − 6.', 0, '3', 'The two lines are parallel, so they never meet. This happens when a1/a2 = b1/b2 but this is not equal to c1/c2.'], unitStart, 26);
  sat(unit.id, arjun, 1, [[0], '2', 1, 'x² − x + 6', 0, '2', 'When the lines are parallel.'], unitStart + HOUR, 28, [1, 1], priya);

  // ---- Kavin's learning record ----
  const progress = (resource: string, seen: [number, number][], units: number, days: number, position?: number) => {
    const got = seen.reduce((s, [a, b]) => s + b - a, 0);
    const pct = Math.min(100, Math.floor((got / units) * 100));
    db.progress.push({ user_id: kavin.id, resource_id: resource, seen, position: position ?? seen[seen.length - 1]?.[1] ?? 0, pct, completed_at: pct >= 100 ? ago(days * DAY) : null, updated_at: ago(days * DAY) });
  };
  const units = (r: string) => db.resources.find((x) => x.id === r)!.units;
  const fullLesson = (key: string, days: number) => {
    progress(lessonRes[key], [[0, 3]], 3, days + 1, 2);
    progress(videoRes[key], [[0, units(videoRes[key])]], units(videoRes[key]), days + 1);
    corePractice[key].forEach((q) => db.solved.push({ user_id: kavin.id, question_id: q, at: ago(days * DAY + HOUR) }));
  };
  fullLesson('10-maths-1', 9); fullLesson('10-english-9', 3); fullLesson('10-science-15', 1);
  for (const [key, days] of [['10-maths-1', 9], ['10-english-9', 3]] as const) {
    db.completions.push({ user_id: kavin.id, chapter_id: chapterId[key], at: ago(days * DAY) });
    db.points.push({ user_id: kavin.id, key: `chapter:${chapterId[key]}`, points: 100, at: ago(days * DAY) });
  }
  progress(lessonRes['10-maths-2'], [[0, 3]], 3, 0, 2);
  progress(videoRes['10-maths-2'], [[0, Math.floor(units(videoRes['10-maths-2']) / 2)]], units(videoRes['10-maths-2']), 0);
  corePractice['10-maths-2'].slice(0, 2).forEach((q) => db.solved.push({ user_id: kavin.id, question_id: q, at: ago(2 * HOUR) }));
  progress(lessonRes['10-maths-3'], [[0, 1]], 3, 1, 1);
  progress(notes1.id, [[0, 2]], notes1.units, 4, 2);
  const visit = (key: string, path: string, t: number) => db.visits.push({ user_id: kavin.id, chapter_id: chapterId[key], path, at: ago(t) });
  visit('10-maths-1', '/learning/maths/1/reward', 9 * DAY); visit('10-english-9', '/learning/english/9/reward', 3 * DAY);
  visit('10-science-15', '/quizzes/science/15', DAY); visit('10-maths-3', '/learning/maths/3/theory', DAY + 3 * HOUR);
  visit('10-social-13', '/learning/social/13', 2 * DAY); visit('10-maths-2', '/learning/maths/2/practice', 2 * HOUR);
  db.notes.push({ user_id: kavin.id, chapter_id: chapterId['10-maths-2'], body: 'Sum of zeroes = −b/a, product = c/a.\nCheck the signs carefully. Revise the example x² + 7x + 10 before the unit test.', updated_at: ago(2 * HOUR) });
  db.bookmarks.push({ user_id: kavin.id, resource_id: lessonRes['10-maths-2'], at: ago(2 * HOUR) }, { user_id: kavin.id, resource_id: notes1.id, at: ago(4 * DAY) });

  // History lines, one per item per day. Two runs of days give a current streak of 5 and a best of 7.
  const log = (days: number, kind: string, title: string, place: string, result: string, key: string, hour = 17) => {
    const t = new Date(now - days * DAY); t.setHours(hour, 15, 0, 0);
    const when = Math.min(t.getTime(), now - MIN);
    db.activity.push({ id: uid(), user_id: kavin.id, kind, title, place, result, key, day: localDay(when), at: iso(when) });
  };
  const L = (k: string) => db.chapters.find((c) => c.id === chapterId[k])!.title;
  log(0, 'practice', 'Practised Mathematics Ch. 2', 'Mathematics Ch. 2', '2 solved', `practice:${chapterId['10-maths-2']}`, 8);
  log(0, 'video', `Watched ${L('10-maths-2')} – Video Lesson`, 'Mathematics Ch. 2', '50%', `resource:${videoRes['10-maths-2']}`, 7);
  log(1, 'exam', `Took ${L('10-science-15')} – Chapter Test`, 'Science', 'Submitted', `attempt:${sciTest.id}`);
  log(1, 'lesson', `Read ${L('10-maths-3')}`, 'Mathematics Ch. 3', '33%', `resource:${lessonRes['10-maths-3']}`, 16);
  log(2, 'lesson', `Read ${L('10-science-15')}`, 'Science Ch. 15', 'Completed', `resource:${lessonRes['10-science-15']}`);
  log(2, 'live', 'Joined Real Numbers – Revision', 'Ms. Priya S.', 'Joined', 'live:revision', 11);
  log(3, 'exam', `Took ${L('10-english-9')} – Chapter Test`, 'English', 'Submitted', 'attempt:english');
  log(3, 'practice', 'Practised English Ch. 9', 'English Ch. 9', `${corePractice['10-english-9'].length} solved`, `practice:${chapterId['10-english-9']}`, 16);
  log(4, 'pdf', 'Read Real Numbers – Chapter Notes', 'Mathematics Ch. 1', `2 of ${notes1.units} pages`, `resource:${notes1.id}`);
  log(4, 'assignment', 'Submitted English – Formal Letter to the Editor', 'English', 'On time', 'assignment:letter', 19);
  for (let d = 7; d <= 13; d++) log(d, d % 2 ? 'lesson' : 'practice', d % 2 ? `Read ${L('10-maths-1')}` : 'Practised Mathematics Ch. 1', 'Mathematics Ch. 1', d === 9 ? 'Completed' : `${100 - (d - 7) * 10}%`, `day:${d}`);
  log(9, 'exam', `Took ${L('10-maths-1')} – Chapter Test`, 'Mathematics', 'Submitted', 'attempt:maths1', 18);
  log(12, 'exam', 'Took Mathematics – Diagnostic Test', 'Mathematics', 'Submitted', 'attempt:diag', 12);

  // ---- Assignments ----
  const assignment = (cls: typeof a10, code: string, title: string, icon: 'sheet' | 'clipboard' | 'essay' | 'map', brief: string[], marks: number, due: string, t: UserRow, made: number) => {
    const row = { id: uid(), class_id: cls.id, subject_id: subjectId[`${cls.grade}-${code}`], title, icon, brief, marks, due_at: due, created_by: t.id, created_at: ago(made) };
    db.assignments.push(row);
    return row;
  };
  const submit = (a: { id: string; due_at: string }, u: UserRow, s: Partial<SubmissionRow>) => {
    const row: SubmissionRow = { id: uid(), assignment_id: a.id, user_id: u.id, body: '', status: 'submitted', updated_at: s.submitted_at ?? ago(HOUR), submitted_at: null, late: false, marks: null, feedback: null, marked_by: null, marked_at: null, files: [], ...s };
    if (row.submitted_at) row.late = new Date(row.submitted_at) > new Date(a.due_at);
    db.submissions.push(row);
    return row;
  };
  const A1 = assignment(a10, 'maths', 'Maths – Ch. 3 Practice Set', 'sheet', ['Solve questions 1–8 from the Chapter 3 practice set.', 'Use the substitution method for 1–4 and the elimination method for 5–8.', 'Draw a graph for question 8 and mark the point of intersection.'], 20, at(3, 18, 29), priya, DAY);
  submit(A1, divya, { body: '1. x = 2, y = 3\n2. x = 4, y = −1\n3. x = 1, y = 1\n4. x = 5, y = 2\n5. x = 3, y = 2\n6. x = −1, y = 4\n7. x = 2, y = 2\n8. The lines meet at (2, 1). Graph attached in class.', submitted_at: ago(2 * HOUR) });
  submit(A1, arjun, { status: 'draft', body: '1. x = 2, y = 3\n2. x = 4, y = −1', updated_at: ago(5 * HOUR) });
  const A2 = assignment(a10, 'science', 'Science – Our Environment Poster', 'map', ['Draw a food web with at least eight living things from your area.', 'Label producers, consumers and decomposers.', 'Write three lines on how the 10 percent law affects the web.'], 25, at(-5, 18), priya, 12 * DAY);
  submit(A2, kavin, { body: 'My food web shows grass, neem tree, grasshopper, frog, snake, sparrow, kite, mushroom and bacteria. Producers are grass and the neem tree. Only about 10% of energy passes to each next level, so there are very few kites at the top.', submitted_at: at(-6, 20, 10), status: 'graded', marks: 22, feedback: 'A clear and colourful web. Add arrows that point the way energy flows to get full marks next time.', marked_by: priya.id, marked_at: ago(2 * DAY) });
  submit(A2, divya, { body: 'Food web of a pond: algae, water plants, insects, small fish, frog, heron, fungi. Decomposers return nutrients to the water.', submitted_at: at(-6, 18, 0), status: 'graded', marks: 24, feedback: 'Excellent labels.', marked_by: priya.id, marked_at: ago(2 * DAY) });
  submit(A2, arjun, { body: 'Food web: grass → goat → tiger. Mushrooms are decomposers.', submitted_at: at(-4, 9, 30) });
  submit(A2, nila, { body: 'Food web of our school garden with nine living things. Producers: hibiscus, grass. Top consumer: crow.', submitted_at: at(-5, 17, 45) });
  const A3 = assignment(a10, 'english', 'English – Formal Letter to the Editor', 'essay', ['Write a letter to the editor of a newspaper about plastic waste in your town.', 'Use the formal letter format taught in class.', 'Keep it between 120 and 150 words.'], 10, at(6, 18), arun, 3 * DAY);
  submit(A3, kavin, { body: 'The Editor,\nThe Hindu, Chennai\n\nSubject: Plastic waste near Anna Nagar market\n\nSir,\nThrough the columns of your newspaper I wish to draw attention to the plastic waste piling up near the market. It blocks drains and harms cattle. I request the authorities to place more bins and to stop the use of single-use carry bags.\n\nYours faithfully,\nKavin R.', submitted_at: ago(4 * DAY - 2 * HOUR) });
  const A4 = assignment(a10, 'social', 'Social – Power Sharing Case Study', 'clipboard', ['Read the Belgium case study in Chapter 13.', 'List the four ways power was shared in Belgium.', 'Compare it with one other country in 100 words.'], 15, at(2, 18), arun, 6 * DAY);
  submit(A4, kavin, { body: 'Belgium shared power between the central and state governments, and the Dutch and French speakers have equal ministers.', submitted_at: ago(3 * DAY), status: 'returned', feedback: 'Good start. Add the community government and Brussels, and compare with Sri Lanka as asked.', marked_by: arun.id, marked_at: ago(DAY) });
  assignment(a10, 'tamil', 'Tamil – கட்டுரை: என் பள்ளி', 'essay', ['உங்கள் பள்ளியைப் பற்றி 150 சொற்களில் ஒரு கட்டுரை எழுதுக.', 'முன்னுரை, பொருள், முடிவுரை என்று பிரித்து எழுதுக.'], 10, at(-2, 18), arun, 9 * DAY);
  assignment(b9, 'maths', 'Maths – Ch. 4 Graph Sheet', 'sheet', ['Draw the graphs of three linear equations from the worksheet.', 'List four solutions for each equation.'], 15, at(4, 18, 29), priya, DAY);

  // ---- Live classes ----
  const live = (code: string, title: string, topic: string, starts: number, minutes: number, status: 'scheduled' | 'live' | 'ended' | 'cancelled', extra: { recording_url?: string } = {}) => {
    const t = teacherOf(code);
    const row = {
      id: uid(), class_id: a10.id, subject_id: subjectId[`10-${code}`], teacher_id: t.id, title, topic, starts_at: iso(starts), ends_at: iso(starts + minutes * MIN),
      join_url: '', status, started_at: status === 'live' || status === 'ended' ? iso(starts + MIN) : null,
      ended_at: status === 'ended' ? iso(starts + minutes * MIN) : null, recording_url: extra.recording_url ?? null, created_at: iso(starts - 3 * DAY),
    };
    db.live.push(row);
    return row;
  };
  const liveNow = live('maths', 'Linear Equations: Elimination Method', 'Chapter 3, solving pairs by elimination', now - 10 * MIN, 60, 'live');
  const tomorrow = live('science', 'Our Environment – Food Chains', 'Chapter 15, trophic levels and the 10 percent law', new Date(at(1, 10)).getTime(), 45, 'scheduled');
  live('english', 'The Proposal – Reading and Discussion', 'Chapter 10, characters and humour', new Date(at(2, 11)).getTime(), 45, 'scheduled');
  const revision = live('maths', 'Real Numbers – Revision', 'Chapter 1, HCF and LCM', new Date(at(-2, 11)).getTime(), 50, 'ended', { recording_url: 'recorded' });
  live('social', 'Federalism', 'Chapter 14, tiers of government', new Date(at(-3, 14)).getTime(), 45, 'scheduled');
  live('tamil', 'இலக்கணம் – தொகைநிலைத் தொடர்கள்', 'பாடம் 11', new Date(at(1, 14)).getTime(), 40, 'cancelled');
  db.reminders.push({ user_id: kavin.id, session_id: tomorrow.id });
  const join = (s: { id: string; started_at: string | null }, u: UserRow, after: number) => { const t = iso(new Date(s.started_at!).getTime() + after * MIN); db.attendance.push({ session_id: s.id, user_id: u.id, first_joined: t, last_joined: t, joins: 1, teacher_mark: null, marked_by: null }); };
  join(revision, kavin, 2); join(revision, divya, 1); join(revision, arjun, 14); join(revision, rahul, 4);
  join(liveNow, divya, 1); join(liveNow, nila, 3);

  // ---- Lumi questions sent to teachers ----
  const m10Sub = subjectId['10-maths'];
  db.lumiQuestions.push(
    { id: uid(), user_id: kavin.id, subject_id: m10Sub, kind: 'help', question: 'How do I decide between substitution and elimination?', lumi_answer: ['This is what your lessons say:', ...(LESSONS['10-maths-3']?.concept ?? [])].join('\n'), reply: 'Use substitution when one equation already gives x or y on its own, like y = 2x + 1. Use elimination when the same variable has equal or easy-to-match coefficients, like 3x + 2y = 7 and 5x − 2y = 9. Try both on question 5 and see which is quicker.', replied_by: priya.id, created_at: ago(3 * DAY), replied_at: ago(2 * DAY) },
    { id: uid(), user_id: kavin.id, subject_id: m10Sub, kind: 'help', question: 'Is HCF × LCM = product true for three numbers too?', lumi_answer: 'This is what your lessons say: HCF(a, b) × LCM(a, b) = a × b', reply: null, replied_by: null, created_at: ago(5 * HOUR), replied_at: null },
    { id: uid(), user_id: divya.id, subject_id: subjectId['10-science'], kind: 'report', question: 'What is a trophic level?', lumi_answer: 'I do not have an approved lesson on that yet, so I will not guess. Your teacher can help.', reply: null, replied_by: null, created_at: ago(DAY), replied_at: null },
  );

  // ---- Certificates ----
  const certificate = (u: UserRow, title: string, days: number, t: UserRow | null) =>
    db.certificates.push({ id: uid(), public_id: newCertificateId(), user_id: u.id, key: `manual:${title.toLowerCase()}`, holder: u.name, title, issued_on: localDay(now - days * DAY), issued_by: t?.id ?? null, revoked_at: null, revoke_reason: null });
  certificate(kavin, 'Science Quiz Week – Class Winner', 20, arun);
  certificate(divya, 'Mathematics Olympiad – School Round Merit', 15, priya);
  certificate(meera, 'Best Project – Science Exhibition', 30, arun);

  // ---- Notifications ----
  // `key` matches the one the app itself would use, so the same event is never announced twice.
  const note = (u: UserRow, type: NoteType, title: string, body: string, link: string, t: number, read = false, key = `seed:${uid()}`) =>
    db.notifications.push({ id: uid(), user_id: u.id, type, title, body, link, key, in_app: true, created_at: ago(t), read_at: read ? ago(t - MIN) : null });
  note(kavin, 'result', 'You earned a certificate', 'Science Quiz Week – Class Winner', '/achievements?tab=certificates', 20 * DAY, true);
  note(kavin, 'result', 'Assignment graded: 22/25', 'Science – Our Environment Poster', `/assignments/${A2.id}`, 2 * DAY, true);
  note(kavin, 'result', 'Test result: 67%', `${L('10-science-15')} – Chapter Test`, `/attempts/${sciTest.id}/result`, DAY + HOUR, true);
  note(kavin, 'result', 'Assignment returned for changes', 'Social – Power Sharing Case Study', `/assignments/${A4.id}`, DAY);
  note(kavin, 'assignment', 'New assignment', `Maths – Ch. 3 Practice Set, due ${new Date(A1.due_at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}`, `/assignments/${A1.id}`, DAY - HOUR);
  for (const u of [kavin, nila, rahul]) note(u, 'exam', 'Exam open now', 'Mathematics – Unit Test 1', `/exams/${unit.id}`, 20 * HOUR, false, `exam-open:${unit.id}:${new Date(unit.opens_at!).getTime()}`);
  note(kavin, 'live', 'Live class scheduled', 'Our Environment – Food Chains, tomorrow 10:00 AM', `/live/${tomorrow.id}`, 6 * HOUR, true);
  note(kavin, 'live', 'Your class is live', liveNow.title, `/live/${liveNow.id}`, 9 * MIN);
  note(priya, 'assignment', 'Arjun K. submitted an assignment', 'Science – Our Environment Poster', `/teach/assignments/${A2.id}`, 4 * DAY, true);
  note(priya, 'assignment', 'Divya S. submitted an assignment', 'Maths – Ch. 3 Practice Set', `/teach/assignments/${A1.id}`, 2 * HOUR);
  note(priya, 'reply', 'Kavin R. needs help', 'Is HCF × LCM = product true for three numbers too?', '/teach/lumi', 5 * HOUR);
  note(arun, 'reply', 'A Lumi answer was reported', 'What is a trophic level?', '/teach/lumi', DAY);
  note(arun, 'assignment', 'Kavin R. submitted an assignment', 'English – Formal Letter to the Editor', `/teach/assignments/${A3.id}`, 4 * DAY);
  return db;
}
