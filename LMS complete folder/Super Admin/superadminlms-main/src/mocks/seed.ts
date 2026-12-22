import { DEFAULT_POLICIES } from '@/config/policies';
import type {
  AccountStatus,
  ActivityEntry,
  ContentItem,
  ContentStatus,
  ContentType,
  Creator,
  DemoDb,
  Package,
  Parent,
  Permissions,
  School,
  SchoolAdmin,
  SchoolAdminPermissions,
  Student,
  Subscription,
  Teacher,
} from '@/types';
import { addDays, today } from '@/utils/dates';
import { BOARDS, createChapters } from './curriculumSeed';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const pad = (n: number, width: number) => String(n).padStart(width, '0');
/** Timestamp some hours ago. Dates are relative, so the demo looks current whenever it is seeded. */
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const day = (offset: number) => addDays(today(), offset);

/* ---------- Schools ---------- */

type SchoolRow = [
  name: string,
  boardId: string,
  city: string,
  address: string,
  contact: string,
  domain: string,
  classes: number[],
  students: number,
  teachers: number,
  lifecycle: School['lifecycle'],
  createdDaysAgo: number,
  metrics: [completion: number, quiz: number, views: number],
  admin: [
    name: string,
    emailName: string,
    status: AccountStatus,
    lastActiveHours: number | null,
    /** dashboard, teachers, students, classes, reports, settings as 1 or 0 */
    permissions: string,
  ],
];

const adminPermissions = (flags: string): SchoolAdminPermissions => ({
  dashboard: flags[0] === '1',
  teachers: flags[1] === '1',
  students: flags[2] === '1',
  classes: flags[3] === '1',
  reports: flags[4] === '1',
  settings: flags[5] === '1',
});

// prettier-ignore
const SCHOOLS: SchoolRow[] = [
  ['Greenfield Public School', 'cbse', 'Chennai', '12 Park Road, Anna Nagar', 'Dr. Meenakshi Iyer', 'greenfield', range(1, 8), 1240, 48, 'active', 556, [72, 78, 48200], ['Lakshmi Narayanan', 'lakshmi.n', 'active', 2, '111111']],
  ["St. Mary's Matriculation", 'state', 'Madurai', '4 Church Street, K. Pudur', 'Sr. Agnes Mary', 'stmarys', range(1, 10), 860, 36, 'active', 344, [65, 70, 30100], ['Joseph Daniel', 'joseph.d', 'active', 5, '111110']],
  ['Sunrise Vidyalaya', 'cbse', 'Coimbatore', '88 Avinashi Road, Peelamedu', 'R. Senthil Kumar', 'sunrise', range(1, 5), 540, 22, 'active', 353, [58, 66, 16900], ['Kavitha Rajan', 'kavitha.r', 'active', 26, '111111']],
  ['Lotus International', 'cbse', 'Bengaluru', '21 100 Feet Road, Indiranagar', 'Nandini Rao', 'lotus', range(6, 10), 1020, 41, 'active', 223, [69, 74, 39800], ['Farhan Ali', 'farhan.a', 'active', 3, '111111']],
  ['Riverdale Matric Hr. Sec.', 'state', 'Trichy', '9 Cauvery Road, Srirangam', 'P. Murugesan', 'riverdale', range(6, 12), 410, 19, 'suspended', 157, [51, 62, 9700], ['Suresh Babu', 'suresh.b', 'active', 300, '111111']],
  ['Vidya Mandir Matric', 'state', 'Salem', '31 Omalur Main Road', 'Geetha Selvam', 'vidyamandir', range(1, 8), 0, 0, 'setup', 87, [0, 0, 0], ['Anitha Mohan', 'anitha.m', 'invited', null, '111111']],
  ['Oakridge Academy', 'cbse', 'Puducherry', '17 Mission Street, White Town', 'Claire Fernandes', 'oakridge', range(1, 5), 690, 28, 'active', 66, [61, 68, 22400], ['Vignesh Raj', 'vignesh.r', 'active', 20, '110110']],
  ['Bright Future School', 'icse', 'Vellore', '5 Katpadi Road', 'S. Parthiban', 'brightfuture', range(1, 8), 320, 15, 'active', 26, [44, 59, 8200], ['Deepa Shankar', 'deepa.s', 'suspended', 190, '111111']],
];

const TEACHER_NAMES = [
  'Revathi S', 'Manoj Pillai', 'Shalini Devi', 'Ganesh R', 'Fathima Begum', 'Prakash N', 'Uma Maheswari',
  'Stephen Raj', 'Nithya K', 'Balaji V', 'Sudha Rani', 'Harish Menon', 'Janani P', 'Robert Xavier',
  'Vimala T', 'Ashok Kumar', 'Preethi G', 'Dinesh Babu', 'Kalai Selvi', 'Mohan Das', 'Swathi R',
]; // prettier-ignore
const STUDENT_NAMES = [
  'Aarav S', 'Diya K', 'Ishaan R', 'Meera J', 'Kabir T', 'Anika V', 'Rohan M', 'Sanjana P', 'Arjun B',
  'Keerthi L', 'Nikhil A', 'Tara G', 'Vikram C', 'Pooja N', 'Aditya H', 'Lavanya D', 'Siddharth E',
  'Riya F', 'Karthika W', 'Yusuf A', 'Nila S', 'Dev R', 'Maya K', 'Surya P', 'Hari V', 'Amrita J',
  'Joel D', 'Sneha T', 'Varun L', 'Zara M', 'Akash B', 'Ila C', 'Rahul G', 'Nandita E', 'Omar F',
  'Pavithra H', 'Gautam I', 'Shreya O', 'Tarun Q', 'Vani U', 'Kiran Y', 'Leela Z',
]; // prettier-ignore

function createSchools() {
  const schools: School[] = [];
  const schoolAdmins: SchoolAdmin[] = [];
  const teachers: Teacher[] = [];
  const students: Student[] = [];
  let teacherIndex = 0;
  let studentIndex = 0;

  SCHOOLS.forEach((row, index) => {
    const [name, boardId, city, address, contactPerson, domain, classes, studentCount, teacherCount] = row;
    const [, , , , , , , , , lifecycle, createdDaysAgo, [completion, quiz, views], admin] = row;
    const id = `ALS-SCH-${pad(index + 1, 4)}`;
    schools.push({
      id,
      name,
      boardId,
      city,
      address: `${address}, ${city}`,
      contactPerson,
      phone: `+91 90000 ${pad(index + 1, 5)}`,
      email: `office@${domain}.demo`,
      academicYear: '2026–27',
      classes,
      studentCount,
      teacherCount,
      lifecycle,
      createdAt: day(-createdDaysAgo),
      metrics: { completion, quiz, views },
    });
    schoolAdmins.push({
      id: `${id}-ADM01`,
      schoolId: id,
      name: admin[0],
      email: `${admin[1]}@${domain}.demo`,
      mobile: `+91 90000 ${pad(index + 11, 5)}`,
      status: admin[2],
      lastActive: admin[3] === null ? null : ago(admin[3]),
      permissions: adminPermissions(admin[4]),
    });
    if (studentCount === 0) return;

    const subjects = BOARDS.find((b) => b.id === boardId)!.subjects.filter((s) =>
      s.classes.some((c) => classes.includes(c)),
    );
    for (let i = 0; i < 3; i++) {
      const teacherName = TEACHER_NAMES[teacherIndex++];
      const subject = subjects[(i * 2 + 1) % subjects.length];
      teachers.push({
        id: `${id}-T${pad(i + 1, 3)}`,
        schoolId: id,
        name: teacherName,
        email: `${teacherName.toLowerCase().replace(/\s+/g, '.')}@${domain}.demo`,
        subject: subject.name,
        classes: subject.classes.filter((c) => classes.includes(c)).slice(i, i + 3),
        status: 'active',
        lastActive: ago(3 + i * 9),
      });
    }
    const fixed: [number, number][] = [[4, 84], [4, 91], [6, 67], [8, 76], [6, 58], [8, 88]]; // prettier-ignore
    for (let i = 0; i < 6; i++) {
      const [classNo, studentCompletion] =
        index === 0
          ? fixed[i]
          : [classes[(i * 2) % classes.length], Math.min(98, completion - 14 + ((i * 11 + index * 5) % 34))];
      students.push({
        id: `${id}-S${pad(i + 1, 3)}`,
        schoolId: id,
        name: STUDENT_NAMES[studentIndex++],
        classNo,
        completion: studentCompletion,
        status: 'active',
        lastActive: ago(1 + i * 7),
      });
    }
  });
  return { schools, schoolAdmins, teachers, students };
}

const PARENTS: Parent[] = [
  { email: 'sundar.parent@mail.demo', name: 'Sundar S', childIds: ['ALS-SCH-0001-S001'], status: 'active', lastActive: ago(12) },
  { email: 'kamala.parent@mail.demo', name: 'Kamala K', childIds: ['ALS-SCH-0001-S002'], status: 'active', lastActive: ago(30) },
  { email: 'rajesh.parent@mail.demo', name: 'Rajesh M', childIds: ['ALS-SCH-0002-S001', 'ALS-SCH-0002-S003'], status: 'active', lastActive: ago(52) },
]; // prettier-ignore

/* ---------- Creators ---------- */

/** courses, media, games, quizzes, publish, edit, drafts, submit, library as 1 or 0 */
const permissions = (flags: string): Permissions => ({
  courses: flags[0] === '1',
  media: flags[1] === '1',
  games: flags[2] === '1',
  quizzes: flags[3] === '1',
  publish: flags[4] === '1',
  edit: flags[5] === '1',
  drafts: flags[6] === '1',
  submit: flags[7] === '1',
  library: flags[8] === '1',
});

const creator = (
  n: number,
  name: string,
  emailName: string,
  allocation: Creator['allocation'],
  flags: string,
  status: AccountStatus,
  lastActive: string | null,
): Creator => ({
  id: `ALS-CC-${pad(n, 3)}`,
  name,
  email: `${emailName}@als.demo`,
  mobile: `+91 90000 ${pad(n + 20, 5)}`,
  allocation,
  permissions: permissions(flags),
  status,
  lastActive,
});

// prettier-ignore
const createCreators = (): Creator[] => [
  creator(1, 'Priya Raman', 'priya.r', { boardId: 'cbse', classes: range(1, 5), subjects: ['Mathematics'] }, '111101111', 'active', ago(4)),
  creator(2, 'Arun Kumar', 'arun.k', { boardId: 'cbse', classes: range(6, 8), subjects: ['Science'] }, '111101111', 'active', ago(6)),
  creator(3, 'Meena Lakshmi', 'meena.l', { boardId: 'state', classes: range(1, 5), subjects: ['English'] }, '111001111', 'active', ago(27)),
  creator(4, 'Karthik S', 'karthik.s', { boardId: 'cbse', classes: [11, 12], subjects: ['Physics'] }, '110101111', 'suspended', ago(60)),
  creator(5, 'Divya N', 'divya.n', { boardId: 'cbse', classes: range(6, 8), subjects: ['Social Science'] }, '100001100', 'invited', null),
];

/* ---------- Content ---------- */

type ContentRow = [
  title: string,
  type: ContentType,
  boardId: string,
  classNo: number,
  subject: string,
  chapter: string,
  author: number | null,
  status: ContentStatus,
  version: number,
  updatedDaysAgo: number,
  views: number,
  summary: string,
];

// prettier-ignore
const CONTENT: ContentRow[] = [
  ['Fractions: Visual Models', 'theory', 'cbse', 4, 'Mathematics', 'Fractions', 1, 'in_review', 3, 3, 0, 'Theory with 4 worked examples'],
  ['States of Matter', 'video', 'cbse', 6, 'Science', 'States of Matter', 2, 'in_review', 2, 2, 0, 'Video lesson, 8 min 20 s, with captions'],
  ['Phonics Match Pairs', 'game', 'state', 1, 'English', 'Phonics and Sounds', 3, 'in_review', 1, 1, 0, 'Match Pairs template with 12 sound cards'],
  ['Shapes Around Us', 'theory', 'cbse', 4, 'Mathematics', 'Shapes and Patterns', 1, 'published', 4, 18, 6420, 'Theory with 6 illustrations'],
  ['Plant Cells Explained', 'video', 'cbse', 6, 'Science', 'Cell Structure', 2, 'published', 2, 24, 8150, 'Video lesson, 6 min 45 s, with captions'],
  ['Multiplication Quiz Challenge', 'quiz', 'cbse', 4, 'Mathematics', 'Multiplication', 1, 'published', 3, 33, 5380, '10 multiple-choice questions with streaks'],
  ['Light and Shadows Worksheet', 'pdf', 'cbse', 6, 'Science', 'Light and Shadows', 2, 'draft', 1, 5, 0, 'Printable worksheet, 3 pages'],
  ['Motion in a Straight Line', 'scorm', 'cbse', 11, 'Physics', 'Motion in a Straight Line', 4, 'draft', 1, 9, 0, 'SCORM 1.2 module with 5 screens'],
  ['Rhyming Words Memory Game', 'game', 'state', 1, 'English', 'Rhyming Words', 3, 'published', 2, 41, 4770, 'Memory Cards template with 8 pairs'],
  ['Integers on a Number Line', 'ppt', 'cbse', 7, 'Mathematics', 'Integers', null, 'published', 1, 58, 3910, 'Slide deck, 14 slides'],
  ['Light: Reflection and Refraction', 'theory', 'cbse', 10, 'Science', 'Light: Reflection and Refraction', null, 'published', 2, 75, 5240, 'Theory with ray diagrams and 5 worked examples'],
  ['Linear Equations Revision Notes', 'word', 'state', 9, 'Mathematics', 'Linear Equations', null, 'published', 1, 80, 2860, 'Word document, 6 pages'],
  ['Laws of Motion Practice Test', 'assessment', 'cbse', 11, 'Physics', 'Laws of Motion', 4, 'published', 1, 96, 1140, '20 questions, 40 marks, 60 minutes'],
  ['Sounds of the Alphabet', 'audio', 'state', 1, 'English', 'Phonics and Sounds', 3, 'changes_requested', 2, 7, 0, 'Audio lesson, 4 min 10 s'],
];

function createContent(creators: Creator[]): ContentItem[] {
  return CONTENT.map((row, index) => {
    const [title, type, boardId, classNo, subject, chapter, author, status, version, days, views, summary] =
      row;
    const writer = author === null ? null : creators[author - 1];
    const authorName = writer?.name ?? 'ALS Editorial';
    const updatedAt = ago(days * 24);
    return {
      id: `CNT-${pad(index + 1, 3)}`,
      title,
      type,
      boardId,
      classNo,
      subject,
      chapter,
      authorId: writer?.id ?? null,
      authorName,
      status,
      summary,
      views,
      versions: Array.from({ length: version }, (_, i) => ({
        version: version - i,
        author: authorName,
        at: ago((days + i * 3) * 24),
      })),
      updatedAt,
      publishedAt: status === 'published' ? updatedAt : null,
      ...(status === 'changes_requested' && {
        reviewNote: 'Record the vowel sounds again with less background noise.',
      }),
    };
  });
}

function linkChapters(content: ContentItem[]) {
  const chapters = createChapters();
  for (const item of content) {
    const board = BOARDS.find((b) => b.id === item.boardId)!;
    const subjectId = board.subjects.find((s) => s.name === item.subject)!.id;
    const chapter = chapters.find(
      (c) =>
        c.versionId === board.versions[0].id &&
        c.classNo === item.classNo &&
        c.subjectId === subjectId &&
        c.title === item.chapter,
    );
    if (!chapter || chapter.status === 'published') continue;
    chapter.status = item.status === 'changes_requested' ? 'draft' : item.status;
    chapter.lessons = Math.max(chapter.lessons, 1);
  }
  return chapters;
}

/* ---------- Packages and subscriptions ---------- */

const features = (games: boolean, xp: boolean, competitions: boolean, treasure: boolean) => ({
  games,
  xp,
  assessments: true,
  competitions,
  treasure,
});

// prettier-ignore
const createPackages = (): Package[] => [
  { id: 'PKG-001', name: 'Primary Explorer', description: 'Theory, videos and playful practice games with XP and badges.', boardIds: ['cbse', 'state', 'icse'], classes: range(1, 5), subjects: ['Mathematics', 'English', 'EVS'], courseIds: ['CNT-004', 'CNT-006', 'CNT-009'], features: features(true, true, true, true), seatLimit: 1500, validityMonths: 12, status: 'published', createdAt: day(-560) },
  { id: 'PKG-002', name: 'Middle Achiever', description: 'Concept videos, quizzes and competitions with a calmer style.', boardIds: ['cbse', 'state', 'icse'], classes: [6, 7, 8], subjects: ['Mathematics', 'Science', 'Social Science'], courseIds: ['CNT-005', 'CNT-010'], features: features(true, true, true, false), seatLimit: 1500, validityMonths: 12, status: 'published', createdAt: day(-548) },
  { id: 'PKG-003', name: 'High School Ready', description: 'Board-exam aligned lessons, practice tests and analytics.', boardIds: ['cbse', 'state'], classes: [9, 10], subjects: ['Mathematics', 'Science'], courseIds: ['CNT-011', 'CNT-012'], features: features(false, true, false, false), seatLimit: 1000, validityMonths: 12, status: 'published', createdAt: day(-420) },
  { id: 'PKG-004', name: 'Higher Secondary Pro', description: 'Stream-wise courses and assessment practice.', boardIds: ['cbse'], classes: [11, 12], subjects: ['Physics'], courseIds: ['CNT-013'], features: features(false, false, false, false), seatLimit: 800, validityMonths: 12, status: 'draft', createdAt: day(-40) },
];

const subscription = (
  n: number,
  school: number,
  packageIds: string[],
  start: number,
  end: number,
  seatLimit: number,
  payment: Subscription['payment'],
  planName = 'Annual plan',
): Subscription => ({
  id: `SUB-${pad(n, 4)}`,
  schoolId: `ALS-SCH-${pad(school, 4)}`,
  planName,
  packageIds,
  startsAt: day(start),
  endsAt: day(end),
  seatLimit,
  payment,
  suspended: false,
});

const createSubscriptions = (): Subscription[] => [
  subscription(1, 1, ['PKG-001', 'PKG-002'], -192, 172, 1500, 'paid'),
  subscription(2, 2, ['PKG-002'], -344, 21, 900, 'paid'),
  subscription(3, 3, ['PKG-001'], -353, 12, 600, 'pending'),
  subscription(4, 4, ['PKG-002'], -223, 141, 1100, 'paid'),
  subscription(5, 5, ['PKG-003'], -157, -10, 450, 'overdue', 'Term plan'),
  subscription(6, 7, ['PKG-001'], -66, 111, 800, 'paid', 'Half-year plan'),
  subscription(7, 8, ['PKG-001'], -26, -6, 350, 'overdue', 'Pilot plan'),
];

/* ---------- Everything else ---------- */

const RAVI = { actorId: 'ALS-SA-001', actorName: 'Ravi Anand' };
// prettier-ignore
const createActivity = (): ActivityEntry[] => {
  const rows: Omit<ActivityEntry, 'id'>[] = [
    { at: ago(2), ...RAVI, text: 'Seat limit for Lotus International set to 1,100', module: 'Subscriptions', schoolId: 'ALS-SCH-0004' },
    { at: ago(4), actorId: 'ALS-CC-001', actorName: 'Priya Raman', text: 'Priya Raman submitted Fractions: Visual Models for review', module: 'Content Library', creatorId: 'ALS-CC-001' },
    { at: ago(28), actorId: null, actorName: 'System', text: 'Greenfield Public School passed 1,200 students', module: 'Schools', schoolId: 'ALS-SCH-0001' },
    { at: ago(30), ...RAVI, text: 'Permissions for Vignesh Raj were updated: Student management and School settings off', module: 'School Admins', schoolId: 'ALS-SCH-0007', adminId: 'ALS-SCH-0007-ADM01', account: 'school_admin' },
    { at: ago(50), ...RAVI, text: 'Creator Karthik S was suspended', module: 'Content Creators', creatorId: 'ALS-CC-004', account: 'creator' },
    { at: ago(52), actorId: 'ALS-CC-002', actorName: 'Arun Kumar', text: 'Arun Kumar submitted States of Matter for review', module: 'Content Library', creatorId: 'ALS-CC-002' },
    { at: ago(75), ...RAVI, text: 'Creator Divya N was invited', module: 'Content Creators', creatorId: 'ALS-CC-005', account: 'creator' },
    { at: ago(120), ...RAVI, text: 'School Admin Deepa Shankar was deactivated', module: 'School Admins', schoolId: 'ALS-SCH-0008', adminId: 'ALS-SCH-0008-ADM01', account: 'school_admin' },
    { at: ago(146), actorId: null, actorName: 'System', text: 'Bright Future School pilot plan expired', module: 'Subscriptions', schoolId: 'ALS-SCH-0008' },
    { at: ago(170), ...RAVI, text: 'Changes requested on Sounds of the Alphabet', module: 'Content Library', creatorId: 'ALS-CC-003' },
    { at: ago(230), ...RAVI, text: 'Riverdale Matric Hr. Sec. was suspended', module: 'Schools', schoolId: 'ALS-SCH-0005' },
    { at: ago(26 * 24), ...RAVI, text: 'Bright Future School was onboarded with Primary Explorer', module: 'Schools', schoolId: 'ALS-SCH-0008' },
    { at: ago(66 * 24), ...RAVI, text: 'Oakridge Academy was onboarded with Primary Explorer', module: 'Schools', schoolId: 'ALS-SCH-0007' },
    { at: ago(87 * 24), ...RAVI, text: 'Vidya Mandir Matric was added. No package yet', module: 'Schools', schoolId: 'ALS-SCH-0006' },
    { at: ago(87 * 24), ...RAVI, text: 'School Admin Anitha Mohan was invited', module: 'School Admins', schoolId: 'ALS-SCH-0006', adminId: 'ALS-SCH-0006-ADM01', account: 'school_admin' },
    { at: ago(192 * 24), ...RAVI, text: 'Greenfield Public School renewed for 12 months', module: 'Subscriptions', schoolId: 'ALS-SCH-0001' },
  ];
  return rows.map((r, i) => ({ id: `LOG-${pad(rows.length - i, 5)}`, ...r }));
};

export function createSeed(): DemoDb {
  const creators = createCreators();
  const content = createContent(creators);
  return {
    superAdmins: [
      { id: 'ALS-SA-001', name: 'Ravi Anand', email: 'ravi.a@als.demo', mobile: '+91 90000 00100', status: 'active', lastActive: ago(0) },
      { id: 'ALS-SA-002', name: 'Hema Krishnan', email: 'hema.k@als.demo', mobile: '+91 90000 00101', status: 'active', lastActive: ago(26) },
    ], // prettier-ignore
    credentials: {
      'ALS-SA-001': { password: 'Admin@123', temporary: false },
      'ALS-SA-002': { password: 'Temp@123', temporary: true },
    },
    ...createSchools(),
    parents: structuredClone(PARENTS),
    creators,
    boards: structuredClone(BOARDS),
    chapters: linkChapters(content),
    content,
    packages: createPackages(),
    subscriptions: createSubscriptions(),
    // prettier-ignore
    gamification: {
      templates: [
        { id: 'match', name: 'Match Pairs', description: 'Match terms to pictures or meanings', ageGroup: '1-5', enabled: true },
        { id: 'drag', name: 'Drag and Drop', description: 'Sort items into the right groups', ageGroup: '1-5', enabled: true },
        { id: 'memory', name: 'Memory Cards', description: 'Flip and remember pairs', ageGroup: '1-5', enabled: true },
        { id: 'math', name: 'Math Challenge', description: 'Timed arithmetic rounds', ageGroup: '1-5', enabled: true },
        { id: 'word', name: 'Word Puzzle', description: 'Find and build words', ageGroup: '1-5', enabled: false },
        { id: 'quiz', name: 'Quiz Challenge', description: 'Multiple choice with streaks', ageGroup: 'all', enabled: true },
      ],
      xpRules: [
        { id: 'theory', activity: 'Read a theory lesson', xp: 10, dailyCap: 100 },
        { id: 'video', activity: 'Watch a video', xp: 15, dailyCap: 120 },
        { id: 'game', activity: 'Finish a practice game', xp: 20, dailyCap: 200 },
        { id: 'quiz', activity: 'Pass a quiz', xp: 25, dailyCap: 150 },
        { id: 'competition', activity: 'Take part in a competition', xp: 50, dailyCap: null },
      ],
      badges: [
        { id: 'starter', name: 'First Steps', rule: 'Finish the first lesson', enabled: true },
        { id: 'streak', name: 'Seven-Day Streak', rule: 'Learn on 7 days in a row', enabled: true },
        { id: 'ace', name: 'Quiz Ace', rule: 'Score 90% or more in 5 quizzes', enabled: true },
        { id: 'master', name: 'Chapter Master', rule: 'Complete every activity in a chapter', enabled: true },
        { id: 'team', name: 'Team Player', rule: 'Join 3 competitions', enabled: false },
      ],
      levels: [
        { level: 1, name: 'Beginner', minXp: 0 },
        { level: 2, name: 'Explorer', minXp: 500 },
        { level: 3, name: 'Achiever', minXp: 1500 },
        { level: 4, name: 'Expert', minXp: 3500 },
        { level: 5, name: 'Champion', minXp: 7000 },
      ],
      competitions: [
        { id: 'CMP-001', name: 'Maths Sprint', classes: 'Classes 4–5', format: 'Math Challenge, 10 minutes', startsAt: day(19), status: 'scheduled' },
        { id: 'CMP-002', name: 'Science Quiz Week', classes: 'Classes 6–8', format: 'Quiz Challenge, 5 rounds', startsAt: day(40), status: 'draft' },
      ],
      treasure: { enabled: true, unlockRule: 'competition' },
    },
    // prettier-ignore
    assessments: {
      assessments: [
        { id: 'ASM-001', title: 'Fractions Unit Test', boardId: 'cbse', classNo: 4, subject: 'Mathematics', questions: 20, marks: 40, minutes: 45, averageScore: 78, attempts: 412, status: 'published', authorName: 'Priya Raman' },
        { id: 'ASM-002', title: 'Matter Around Us Quiz', boardId: 'cbse', classNo: 6, subject: 'Science', questions: 15, marks: 15, minutes: 20, averageScore: 71, attempts: 365, status: 'published', authorName: 'Arun Kumar' },
        { id: 'ASM-003', title: 'Reading Comprehension 2', boardId: 'state', classNo: 4, subject: 'English', questions: 10, marks: 20, minutes: 30, averageScore: null, attempts: 0, status: 'draft', authorName: 'Meena Lakshmi' },
        { id: 'ASM-004', title: 'Linear Equations Practice', boardId: 'state', classNo: 9, subject: 'Mathematics', questions: 25, marks: 50, minutes: 60, averageScore: null, attempts: 0, status: 'scheduled', authorName: 'ALS Editorial' },
        { id: 'ASM-005', title: 'Cell Structure Check', boardId: 'cbse', classNo: 6, subject: 'Science', questions: 12, marks: 24, minutes: 25, averageScore: 66, attempts: 298, status: 'published', authorName: 'Arun Kumar' },
      ],
      questions: [
        { id: 'QST-001', text: 'A pizza is cut into 8 slices. 3 are eaten. What fraction is left?', type: 'mcq', difficulty: 'easy', subject: 'Mathematics', usedIn: 6 },
        { id: 'QST-002', text: 'Water boils at 100 °C at sea level.', type: 'true_false', difficulty: 'easy', subject: 'Science', usedIn: 4 },
        { id: 'QST-003', text: 'Solve: 3x + 5 = 20', type: 'fill', difficulty: 'medium', subject: 'Mathematics', usedIn: 3 },
        { id: 'QST-004', text: 'Match each organelle to its function', type: 'match', difficulty: 'hard', subject: 'Science', usedIn: 2 },
        { id: 'QST-005', text: 'Which is the largest planet?', type: 'mcq', difficulty: 'easy', subject: 'Science', usedIn: 5 },
        { id: 'QST-006', text: 'Find the area of a triangle with base 6 cm and height 4 cm', type: 'fill', difficulty: 'medium', subject: 'Mathematics', usedIn: 3 },
      ],
      examSettings: { passPercent: 35, durationMinutes: 45, maxAttempts: 2, shuffleQuestions: true, showResults: true, negativeMarking: false },
    },
    activity: createActivity(),
    // prettier-ignore
    alerts: [
      { id: 'ALT-003', title: '3 items are waiting for review', detail: 'Fractions: Visual Models is the oldest', at: ago(4), read: false, to: '/library?tab=review' },
      { id: 'ALT-002', title: 'Sunrise Vidyalaya plan ends in 12 days', detail: 'Primary Explorer, 540 of 600 seats used', at: ago(9), read: false, to: '/subscriptions?tab=expiring' },
      { id: 'ALT-001', title: "St. Mary's Matriculation is close to its seat limit", detail: '860 of 900 seats used', at: ago(30), read: false, to: '/schools/ALS-SCH-0002?tab=subscription' },
    ],
    // prettier-ignore
    announcements: [
      { id: 'ANN-003', title: 'Term 2 content is live', message: 'New Classes 1–8 Maths and Science lessons are available in your packages.', audience: { kind: 'everyone', label: 'All roles' }, status: 'published', date: day(-8) },
      { id: 'ANN-002', title: 'Platform maintenance on Sunday', message: 'Sign-in may be unavailable from 6 to 7 AM.', audience: { kind: 'everyone', label: 'All roles' }, status: 'published', date: day(-12) },
      { id: 'ANN-001', title: 'Teacher training webinar', message: 'Join a 30-minute walkthrough of the new class reports.', audience: { kind: 'role', value: 'teacher', label: 'Teachers' }, status: 'draft', date: day(-2) },
    ],
    settings: {
      branding: { primary: '#1650D8', navy: '#103B73' },
      academic: { boardId: 'cbse', academicYear: '2026–27', yearStartMonth: 'June' },
      preferences: { approvals: true, expiring: true, newSchools: true, weeklyDigest: false },
      security: { twoStep: false },
      policies: { ...DEFAULT_POLICIES },
    },
  };
}
