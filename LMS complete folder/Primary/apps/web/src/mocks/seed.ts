// Fictional seed data for the mock API. All names and schools are invented.
// School A's Class 3 student (Aarav) reproduces the approved demo's content so visual parity can be checked.
import type * as T from '@als/api-client';

/* ------------------------------------------------------------------ time helpers */
/** ISO string for "today + dayOffset at hh:mm" in the browser's local time zone. */
export function at(dayOffset: number, hh = 9, mm = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hh, mm, 0, 0);
  return toIso(d);
}
export function minutesFromNow(min: number): string {
  return toIso(new Date(Date.now() + min * 60_000));
}
export function toIso(d: Date): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${pad(off / 60)}:${pad(off % 60)}`;
}

/* ------------------------------------------------------------------ tenants + users */
export interface School {
  id: string;
  name: string;
  subscriptionExpired: boolean;
  /** Subjects in the school's active package (entitlement). */
  subjects: string[];
}

export const SCHOOLS: School[] = [
  { id: 'ALS001', name: 'Green Valley Primary School', subscriptionExpired: false, subjects: ['maths', 'english', 'evs', 'science', 'tamil', 'art'] },
  { id: 'ALS002', name: 'Riverside Academy', subscriptionExpired: false, subjects: ['maths', 'english', 'evs'] },
  { id: 'ALS003', name: 'Hilltop Public School', subscriptionExpired: true, subjects: ['maths', 'english'] },
];

export interface MockUser {
  id: string;
  schoolId: string;
  password: string;
  firstName: string;
  lastName: string;
  grade: number;
  section: string;
  avatar: string | null;
  mustChangePassword: boolean;
}

export const USERS: MockUser[] = [
  { id: 'S1001', schoolId: 'ALS001', password: 'Learn@123', firstName: 'Aarav', lastName: 'Sharma', grade: 3, section: 'A', avatar: 'aarav', mustChangePassword: false },
  { id: 'S1002', schoolId: 'ALS001', password: 'Welcome1', firstName: 'Diya', lastName: 'Menon', grade: 1, section: 'B', avatar: null, mustChangePassword: true },
  { id: 'S1003', schoolId: 'ALS001', password: 'Learn@123', firstName: 'Kabir', lastName: 'Rao', grade: 5, section: 'A', avatar: null, mustChangePassword: false },
  { id: 'S1006', schoolId: 'ALS001', password: 'Learn@123', firstName: 'Meera', lastName: 'Iyer', grade: 6, section: 'A', avatar: null, mustChangePassword: false },
  { id: 'S2001', schoolId: 'ALS002', password: 'Learn@123', firstName: 'Ishaan', lastName: 'Patel', grade: 3, section: 'A', avatar: null, mustChangePassword: false },
  { id: 'S2002', schoolId: 'ALS002', password: 'Learn@123', firstName: 'Anika', lastName: 'Bose', grade: 2, section: 'C', avatar: null, mustChangePassword: false },
  { id: 'S3001', schoolId: 'ALS003', password: 'Learn@123', firstName: 'Rohan', lastName: 'Das', grade: 4, section: 'A', avatar: null, mustChangePassword: false },
];

export const displayName = (u: Pick<MockUser, 'firstName' | 'lastName'>) => `${u.firstName} ${u.lastName.charAt(0)}.`;

/* ------------------------------------------------------------------ content */
export interface ContentSet {
  key: string; // `${schoolId}:${grade}`
  schoolId: string;
  grade: number;
  subjects: T.Subject[];
  chapters: T.Chapter[];
  lessons: T.Lesson[];
  quizzes: (T.QuizSummary & { questions: QuizQuestion[] })[];
}

export interface QuizQuestion extends T.ChoiceQuestion {
  answerOptionId: string;
  equation: string;
  explanation: string;
}

const SUBJECT_META: Record<string, { name: string; displayName: string; description: string; chapters: string[] }> = {
  maths: { name: 'Maths', displayName: 'Maths', description: 'Numbers & operations', chapters: ['Numbers and Place Value', 'Addition', 'Subtraction', 'Multiplication', 'Division'] },
  english: { name: 'English', displayName: 'English', description: 'Reading & grammar', chapters: ['Alphabet and Phonics', 'Naming Words', 'Action Words', 'Reading Stories'] },
  evs: { name: 'EVS', displayName: 'EVS', description: 'Our environment', chapters: ['My Family', 'Plants Around Us', 'Water', 'My Neighbourhood'] },
  science: { name: 'Science', displayName: 'Science', description: 'Explore & discover', chapters: ['Living and Non-living', 'Plants', 'Animals', 'Air and Water'] },
  tamil: { name: 'Tamil', displayName: 'தமிழ்', description: 'தமிழ் கற்போம்', chapters: ['உயிர் எழுத்துக்கள்', 'மெய் எழுத்துக்கள்', 'சொற்கள்', 'கதைகள்'] },
  art: { name: 'Art & Craft', displayName: 'Art & Craft', description: 'Draw & create', chapters: ['Colours', 'Shapes', 'Paper Craft', 'Clay Modelling'] },
};

const SUBJECT_PERCENT: Record<string, number> = { maths: 80, english: 60, evs: 70, science: 50, tamil: 40, art: 30 };

/** Chapter ids for the demo student's Maths, kept readable because they appear in URLs. */
const DEMO_MATHS_IDS = ['numbers-place-value', 'addition', 'subtraction', 'multiplication', 'division'];

export const VIDEO_URL = '/mock-media/lesson-video.webm';

function opt(qid: string, labels: (string | number)[]) {
  return labels.map((l, i) => ({ id: `${qid}-o${i}`, label: String(l) }));
}

function practiceQ(qid: string, prompt: string, labels: (string | number)[], answer: string | number, okText: string): T.PracticeQuestion {
  const options = opt(qid, labels);
  return {
    id: qid,
    prompt,
    options,
    answerOptionId: options.find((o) => o.label === String(answer))!.id,
    feedbackCorrect: okText,
    feedbackWrong: 'Oops! Not quite. Try again 💪',
  };
}

function additionQuestion(qid: string, a: number, b: number, fixed?: number[]): QuizQuestion {
  const ans = a + b;
  const labels = fixed ?? [ans, ans + 1, ans - 1 > 0 ? ans - 1 : ans + 2, ans + 10];
  const options = opt(qid, labels);
  return {
    id: qid,
    prompt: `What is ${a} + ${b} ?`,
    options,
    answerOptionId: options.find((o) => o.label === String(ans))!.id,
    equation: `${a} + ${b} = ${ans}`,
    explanation: `${a} + ${b} means we add ${a} and ${b}. So, ${a} + ${b} = ${ans}`,
  };
}

function textQuestion(qid: string, prompt: string, labels: (string | number)[], answer: string | number, equation: string, explanation: string): QuizQuestion {
  const options = opt(qid, labels);
  return { id: qid, prompt, options, answerOptionId: options.find((o) => o.label === String(answer))!.id, equation, explanation };
}

const NUMBERS_BANK = (p: string): QuizQuestion[] => [
  textQuestion(`${p}1`, 'What number comes after 99 ?', [98, 100, 101, 90], 100, 'After 99 comes 100', 'When we count 97, 98, 99… the next number is 100.'),
  textQuestion(`${p}2`, 'What is the place value of 5 in 352 ?', [5, 50, 500, 35], 50, '5 in 352 = 50', 'In 352, the 5 is in the tens place, so its value is 5 tens = 50.'),
  textQuestion(`${p}3`, 'Which number is the biggest ?', [305, 350, 503, 53], 503, '503 is the biggest', 'Compare the hundreds first: 5 hundreds is more than 3 hundreds, so 503 is the biggest.'),
  textQuestion(`${p}4`, 'Which number is the smallest ?', [199, 209, 290, 921], 199, '199 is the smallest', '199 has only 1 hundred, fewer than the others, so 199 is the smallest.'),
  textQuestion(`${p}5`, 'How many tens are in 70 ?', [7, 70, 10, 17], 7, '70 = 7 tens', '70 is made of 7 groups of 10, so there are 7 tens.'),
  textQuestion(`${p}6`, 'What number is 4 hundreds, 2 tens and 6 ones ?', [246, 426, 642, 462], 426, '400 + 20 + 6 = 426', '4 hundreds = 400, 2 tens = 20, 6 ones = 6. Together: 426.'),
  textQuestion(`${p}7`, 'What number comes just before 300 ?', [301, 290, 299, 200], 299, 'Before 300 comes 299', 'Counting backwards from 300, the number just before is 299.'),
  textQuestion(`${p}8`, 'What is the place value of 8 in 816 ?', [8, 80, 800, 16], 800, '8 in 816 = 800', 'The 8 is in the hundreds place, so its value is 800.'),
  textQuestion(`${p}9`, 'Which number is even ?', [35, 48, 57, 91], 48, '48 is even', 'Even numbers end in 0, 2, 4, 6 or 8. 48 ends in 8, so it is even.'),
  textQuestion(`${p}10`, 'What is 10 more than 245 ?', [246, 255, 345, 235], 255, '245 + 10 = 255', 'Adding 10 increases the tens digit by 1: 245 → 255.'),
];

const ADDITION_BANK = (p: string): QuizQuestion[] =>
  [[4, 3, [4, 7, 8, 17]], [5, 2], [6, 3], [8, 4], [7, 5], [9, 6], [12, 5], [15, 4], [23, 14], [36, 21]].map(([a, b, fixed], i) =>
    additionQuestion(`${p}${i + 1}`, a as number, b as number, fixed as number[] | undefined),
  );

const WEEKLY_BANK = (p: string): QuizQuestion[] => [
  additionQuestion(`${p}1`, 9, 8),
  textQuestion(`${p}2`, 'What is 15 − 7 ?', [8, 9, 7, 6], 8, '15 − 7 = 8', 'Start at 15 and count back 7: 14, 13, 12, 11, 10, 9, 8.'),
  textQuestion(`${p}3`, 'What is 3 × 4 ?', [12, 7, 10, 14], 12, '3 × 4 = 12', '3 × 4 means 3 groups of 4: 4 + 4 + 4 = 12.'),
  textQuestion(`${p}4`, 'What is 20 − 9 ?', [11, 9, 12, 29], 11, '20 − 9 = 11', 'Take 10 from 20 to get 10, then add 1 back: 11.'),
  additionQuestion(`${p}5`, 25, 13),
  textQuestion(`${p}6`, 'What is 5 × 2 ?', [10, 7, 12, 52], 10, '5 × 2 = 10', '5 × 2 means 5 groups of 2: 2 + 2 + 2 + 2 + 2 = 10.'),
  textQuestion(`${p}7`, 'What is 50 − 20 ?', [30, 70, 20, 25], 30, '50 − 20 = 30', '5 tens take away 2 tens leaves 3 tens = 30.'),
  additionQuestion(`${p}8`, 46, 32),
  textQuestion(`${p}9`, 'What is 12 ÷ 3 ?', [4, 3, 6, 9], 4, '12 ÷ 3 = 4', 'Share 12 into 3 equal groups: each group gets 4.'),
  textQuestion(`${p}10`, 'What is double 15 ?', [30, 25, 15, 35], 30, '15 + 15 = 30', 'Double means add the number to itself: 15 + 15 = 30.'),
];

function genericBank(p: string, subject: string, chapter: string): QuizQuestion[] {
  return Array.from({ length: 5 }, (_, i) =>
    textQuestion(`${p}${i + 1}`, `${chapter}: question ${i + 1}. Which answer is right?`, ['This one', 'Not this', 'Nope', 'Try again'], 'This one', `${subject} – ${chapter}`, 'Read the lesson again to see why.'),
  );
}

function lessonFor(subjectId: string, subjectName: string, ch: T.Chapter, demoAddition: boolean): T.Lesson {
  const lessonId = `${ch.id}-1`;
  if (demoAddition) {
    return {
      id: lessonId,
      chapterId: ch.id,
      subjectId,
      title: 'Addition',
      chapterTitle: ch.title,
      subjectName,
      theory: {
        blocks: [
          { type: 'heading', text: 'What is Addition?' },
          { type: 'paragraph', text: 'Addition means putting two or more numbers together.' },
          { type: 'picture-sum', terms: [{ count: 2, art: 'apple', label: '2 Apples' }, { count: 1, art: 'apple', label: '1 Apple' }], result: { count: 3, art: 'apple', label: '3 Apples' } },
          { type: 'equation', text: '2 + 1 = 3' },
        ],
      },
      video: { title: 'Addition – Video Lesson', url: VIDEO_URL, posterUrl: null, durationSec: 300, resumeAtSec: 154, completed: false },
      game: { title: 'Addition Practice', scoreBefore: 2, scoreTotal: 5, questions: [practiceQ(`${lessonId}-g1`, 'What is 4 + 2 ?', [5, 6, 7], 6, 'Great job! 4 + 2 = 6 🎉')] },
      challenge: { title: 'Class Challenge', questions: [practiceQ(`${lessonId}-c1`, 'Q1. What is 7 + 3 ?', [8, 9, 10, 11], 10, 'Brilliant! 7 + 3 = 10 🏆')] },
      resources: [
        { id: `${lessonId}-r1`, title: 'Addition worksheet', kind: 'worksheet', url: '/mock-media/worksheet.pdf', sizeLabel: '120 KB' },
      ],
      bookmarked: false,
    };
  }
  return {
    id: lessonId,
    chapterId: ch.id,
    subjectId,
    title: ch.title,
    chapterTitle: ch.title,
    subjectName,
    theory: { blocks: [{ type: 'heading', text: `What is ${ch.title}?` }, { type: 'paragraph', text: `Let's learn about ${ch.title} step by step.` }, { type: 'tip', text: 'Take your time and ask Lumi if you get stuck.' }] },
    video: { title: `${ch.title} – Video Lesson`, url: VIDEO_URL, posterUrl: null, durationSec: 300, resumeAtSec: 0, completed: false },
    game: { title: `${ch.title} Practice`, scoreBefore: 0, scoreTotal: 5, questions: [practiceQ(`${lessonId}-g1`, 'What is 2 + 2 ?', [3, 4, 5], 4, 'Great job! 2 + 2 = 4 🎉')] },
    challenge: { title: 'Class Challenge', questions: [practiceQ(`${lessonId}-c1`, 'Q1. What is 5 + 5 ?', [9, 10, 11, 12], 10, 'Brilliant! 5 + 5 = 10 🏆')] },
    resources: [],
    bookmarked: false,
  };
}

export function buildContent(school: School, grade: number): ContentSet {
  const isDemo = school.id === 'ALS001' && grade === 3;
  const prefix = isDemo ? '' : `${school.id.toLowerCase()}-g${grade}-`;
  const subjects: T.Subject[] = [];
  const chapters: T.Chapter[] = [];
  const lessons: T.Lesson[] = [];
  const quizzes: ContentSet['quizzes'] = [];

  for (const key of school.subjects) {
    const meta = SUBJECT_META[key]!;
    const subjectId = `${prefix}${key}`;
    subjects.push({ id: subjectId, name: meta.name, displayName: meta.displayName, description: meta.description, theme: key, progressPercent: SUBJECT_PERCENT[key] ?? 0 });
    meta.chapters.forEach((title, i) => {
      const id = isDemo && key === 'maths' ? DEMO_MATHS_IDS[i]! : `${subjectId}-ch${i + 1}`;
      const status: T.ChapterStatus = i === 0 ? 'completed' : i === 1 ? 'in_progress' : 'locked';
      const ch: T.Chapter = { id, subjectId, number: i + 1, title, status, progressPercent: i === 0 ? 100 : i === 1 ? 50 : 0 };
      chapters.push(ch);
      lessons.push(lessonFor(subjectId, meta.name, ch, isDemo && id === 'addition'));
    });

    // Quizzes: one chapter quiz + one practice quiz per chapter.
    for (const ch of chapters.filter((c) => c.subjectId === subjectId)) {
      const bank =
        key === 'maths' && ch.number === 1 ? NUMBERS_BANK : key === 'maths' && ch.number === 2 ? ADDITION_BANK : (p: string) => genericBank(p, meta.name, ch.title);
      for (const mode of ['chapter', 'practice'] as const) {
        const qid = `${ch.id}-${mode}`;
        const questions = bank(`${qid}-q`);
        quizzes.push({
          id: qid,
          title: `${mode === 'chapter' ? 'Chapter Quiz' : 'Practice Quiz'} – ${ch.title}`,
          subjectId,
          subjectName: meta.name,
          chapterId: ch.id,
          chapterNumber: ch.number,
          chapterTitle: ch.title,
          mode,
          questionCount: questions.length,
          totalMarks: questions.length,
          timeLimitSec: 600,
          status: ch.status === 'locked' ? 'locked' : ch.status === 'completed' ? 'completed' : 'available',
          questionType: 'Multiple Choice',
          questions,
        });
      }
    }
  }
  const mathsId = `${prefix}maths`;
  if (school.subjects.includes('maths')) {
    const questions = WEEKLY_BANK(`${prefix}weekly-q`);
    quizzes.push({
      id: `${prefix}weekly`, title: 'Weekly Challenge', subjectId: mathsId, subjectName: 'Maths', chapterId: null, chapterNumber: null, chapterTitle: null,
      mode: 'weekly', questionCount: questions.length, totalMarks: questions.length, timeLimitSec: 600, status: 'available', questionType: 'Multiple Choice', questions,
    });
  }
  return { key: `${school.id}:${grade}`, schoolId: school.id, grade, subjects, chapters, lessons, quizzes };
}

/* ------------------------------------------------------------------ per-student seed state */
export interface QuizAttemptRecord {
  attemptId: string;
  quizId: string;
  userId: string;
  name: string;
  questions: QuizQuestion[];
  answers: Record<string, string>;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  submitKey: string | null;
}

export interface ExamRecord extends Omit<T.ExamSummary, 'status' | 'attemptId'> {
  schoolId: string;
  grade: number;
  questions: QuizQuestion[];
  resultPublished: boolean;
}

export interface ExamAttemptRecord {
  attemptId: string;
  examId: string;
  userId: string;
  serverEndsAt: string;
  answers: Record<string, string>;
  submittedAt: string | null;
  submitKey: string | null;
}

export interface AssignmentRecord extends Omit<T.Assignment, 'status' | 'submissionId' | 'marks' | 'feedback' | 'submittedAt'> {
  schoolId: string;
  grade: number;
  answerKey: Record<string, string>;
}

export interface SubmissionRecord extends T.Submission {
  userId: string;
  idempotencyKey: string;
  gradeAt: string; // when the (mock) teacher's marks become visible
}

export function seedExams(school: School, grade: number): ExamRecord[] {
  const p = `${school.id.toLowerCase()}-g${grade}-`;
  const mathsQs = ADDITION_BANK(`${p}exam-maths-q`);
  return [
    {
      id: `${p}exam-maths-t1`, schoolId: school.id, grade, title: 'Maths – Term 1 Test', subjectId: 'maths', subjectName: 'Maths',
      opensAt: minutesFromNow(-60), closesAt: at(2, 18), durationSec: 20 * 60, questionCount: mathsQs.length, totalMarks: mathsQs.length,
      instructions: ['Read each question carefully.', 'Tap one answer for each question. Your answers save by themselves.', 'The timer keeps going even if you close the page.', 'Press Submit when you have finished. You can only submit once.'],
      questions: mathsQs, resultPublished: false,
    },
    {
      id: `${p}exam-english-u1`, schoolId: school.id, grade, title: 'English – Unit Test 1', subjectId: 'english', subjectName: 'English',
      opensAt: at(-6, 10), closesAt: at(-6, 11), durationSec: 30 * 60, questionCount: 5, totalMarks: 20,
      instructions: ['Answer all questions.'], questions: genericBank(`${p}exam-eng-q`, 'English', 'Naming Words'), resultPublished: true,
    },
    {
      id: `${p}exam-evs-u1`, schoolId: school.id, grade, title: 'EVS – Unit Test 1', subjectId: 'evs', subjectName: 'EVS',
      opensAt: at(3, 10), closesAt: at(3, 11), durationSec: 30 * 60, questionCount: 5, totalMarks: 10,
      instructions: ['Answer all questions.'], questions: genericBank(`${p}exam-evs-q`, 'EVS', 'Water'), resultPublished: false,
    },
  ];
}

export function seedAssignments(school: School, grade: number, mathsId: string, evsId: string, englishId: string): AssignmentRecord[] {
  const p = `${school.id.toLowerCase()}-g${grade}-`;
  const upload = { allowed: true, acceptedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], maxSizeMb: 10, maxFiles: 3 };
  const qs = [
    ['1. Add the following numbers:', '124 + 215 = ?', '339'],
    ['2. Add the following numbers:', '245 + 132 = ?', '377'],
    ['3. Add the following numbers:', '364 + 128 = ?', '492'],
    ['4. Find the sum:', '418 + 256 = ?', '674'],
    ['5. Ravi has 155 marbles and gets 125 more. Total marbles?', '155 + 125 = ?', '280'],
  ] as const;
  const base = (id: string, o: Partial<AssignmentRecord>): AssignmentRecord => ({
    id: `${p}${id}`, schoolId: school.id, grade, title: '', subjectId: mathsId, subjectName: 'Maths', chapterTitle: null, dueAt: at(1, 23, 59),
    instructions: 'Show your working for each question.', submissionType: 'Write / Upload', maxMarks: 10, questions: [], upload, answerKey: {}, ...o,
  });
  return [
    base('asg-maths-add', {
      title: 'Maths Worksheet – Addition', chapterTitle: 'Chapter 2 – Addition', dueAt: at(1, 23, 59),
      questions: qs.map(([title, prompt], i) => ({ id: `q${i + 1}`, title, prompt })),
      answerKey: Object.fromEntries(qs.map(([, , a], i) => [`q${i + 1}`, a])),
    }),
    base('asg-evs-env', {
      title: 'EVS – My Environment', subjectId: evsId, subjectName: 'EVS', chapterTitle: 'Chapter 4 – My Neighbourhood', dueAt: at(2, 23, 59),
      instructions: 'Draw or take a photo of three plants near your home and write their names.', questions: [],
    }),
    base('asg-maths-add-ch2', { title: 'Addition – Chapter 2', chapterTitle: 'Chapter 2 – Addition', dueAt: at(-1, 17) }),
    base('asg-maths-num-ch1', { title: 'Numbers – Chapter 1', chapterTitle: 'Chapter 1 – Numbers and Place Value', dueAt: at(-4, 17) }),
    base('asg-evs-worksheet', { title: 'Worksheet – EVS', subjectId: evsId, subjectName: 'EVS', chapterTitle: 'Chapter 2 – Plants Around Us', dueAt: at(-8, 17) }),
    base('asg-eng-reading', { title: 'Reading Practice', subjectId: englishId, subjectName: 'English', chapterTitle: 'Chapter 4 – Reading Stories', dueAt: at(-9, 17) }),
  ];
}

/** Past submissions so "My Assignments" has history. */
export function seedSubmissions(userId: string, p: string): SubmissionRecord[] {
  const s = (asg: string, day: number, marks: number | null, feedback: string | null): SubmissionRecord => ({
    id: `${p}sub-${asg}`, assignmentId: `${p}${asg}`, userId, status: marks === null ? 'submitted' : 'graded', submittedAt: at(day, 17, 30),
    files: [{ name: 'my-work.jpg', size: 245_000 }], answers: {}, marks, maxMarks: 10, feedback, review: null, idempotencyKey: `seed-${asg}`,
    gradeAt: marks === null ? at(30) : at(day, 18),
  });
  return [
    s('asg-maths-add-ch2', -1, 8, 'Good work! Check question 3 again – remember to carry over.'),
    s('asg-maths-num-ch1', -4, 10, 'Excellent! Every answer is correct. ⭐'),
    s('asg-evs-worksheet', -8, 7, 'Nice drawings. Label each plant next time.'),
    s('asg-eng-reading', -9, null, null),
  ];
}

export const TEACHER = 'Ms. Nandhini';

export const DEMO_LEADERBOARD = [
  { name: 'Arjun K.', avatar: 'arjun', points: 1450 },
  { name: 'Hasmitha R.', avatar: 'hasmitha', points: 1320 },
  { name: '__me__', avatar: 'aarav', points: 1250 },
  { name: 'Divya M.', avatar: 'divya', points: 1180 },
  { name: 'Rohit P.', avatar: 'rohit', points: 1100 },
];

export const BADGES: Omit<T.Badge, 'earned' | 'earnedAt'>[] = [
  { id: 'quick-learner', name: 'Quick Learner', category: 'learning', description: 'Awarded for completing your first chapter!', points: 50, progress: null },
  { id: 'quiz-master', name: 'Quiz Master', category: 'quiz', description: 'Awarded for scoring 10/10 in a chapter quiz!', points: 40, progress: null },
  { id: 'task-completer', name: 'Task Completer', category: 'assignment', description: 'Awarded for submitting 5 assignments on time!', points: 30, progress: null },
  { id: 'class-star', name: 'Class Star', category: 'live', description: 'Awarded for joining 5 live classes!', points: 30, progress: null },
  { id: 'streak-7', name: '7 Day Streak', category: 'streak', description: 'Learn every day for 7 days in a row.', points: 40, progress: { have: 5, need: 7, unit: 'days' } },
  { id: 'subject-expert', name: 'Subject Expert', category: 'learning', description: 'Finish every chapter in one subject.', points: 100, progress: { have: 2, need: 5, unit: 'chapters' } },
  { id: 'top-performer', name: 'Top Performer', category: 'quiz', description: 'Reach Rank #1 on the class leaderboard.', points: 80, progress: { have: 3, need: 1, unit: 'rank' } },
  { id: 'learning-legend', name: 'Learning Legend', category: 'special', description: 'Reach Level 10 and earn every badge.', points: 200, progress: { have: 5, need: 10, unit: 'levels' } },
];
export const EARNED_BADGE_DAYS: Record<string, number> = { 'quick-learner': -1, 'quiz-master': -4, 'task-completer': -6, 'class-star': -8 };

export const CERTIFICATES = [
  { id: 'cert-1', title: 'Maths – Chapter Completion', detail: 'for completing Chapter 1: Numbers and Place Value', day: -1, code: 'ALS-7Q4K-2M9P' },
  { id: 'cert-2', title: 'Quiz Excellence', detail: 'for scoring 10 / 10 in the Numbers Chapter Quiz', day: -4, code: 'ALS-3H8T-6W1R' },
  { id: 'cert-3', title: 'Assignment Star', detail: 'for submitting every assignment on time this month', day: -8, code: 'ALS-9B2N-4X7D' },
];
