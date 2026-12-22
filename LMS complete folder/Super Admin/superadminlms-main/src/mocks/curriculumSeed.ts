import type { Board, Chapter, ChapterStatus } from '@/types';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const subject = (boardId: string, name: string, from: number, to: number) => ({
  id: `${boardId}-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`,
  name,
  classes: range(from, to),
});

export const BOARDS: Board[] = [
  {
    id: 'cbse',
    name: 'CBSE',
    fullName: 'CBSE',
    versions: [
      { id: 'cbse-v3', label: '2026–27 · v3' },
      { id: 'cbse-v2', label: '2025–26 · v2' },
    ],
    subjects: [
      subject('cbse', 'English', 1, 12),
      subject('cbse', 'Hindi', 1, 10),
      subject('cbse', 'Mathematics', 1, 12),
      subject('cbse', 'EVS', 1, 5),
      subject('cbse', 'Science', 6, 10),
      subject('cbse', 'Social Science', 6, 10),
      subject('cbse', 'Computer Science', 6, 12),
      subject('cbse', 'Physics', 11, 12),
      subject('cbse', 'Chemistry', 11, 12),
      subject('cbse', 'Biology', 11, 12),
    ],
  },
  {
    id: 'state',
    name: 'State Board',
    fullName: 'State Board (Matriculation)',
    versions: [{ id: 'state-v2', label: '2026–27 · v2' }],
    subjects: [
      subject('state', 'Tamil', 1, 12),
      subject('state', 'English', 1, 12),
      subject('state', 'Mathematics', 1, 12),
      subject('state', 'Science', 1, 10),
      subject('state', 'Social Science', 3, 10),
      subject('state', 'Physics', 11, 12),
      subject('state', 'Chemistry', 11, 12),
      subject('state', 'Commerce', 11, 12),
    ],
  },
  {
    id: 'icse',
    name: 'ICSE',
    fullName: 'ICSE',
    versions: [{ id: 'icse-v1', label: '2026–27 · v1' }],
    subjects: [
      subject('icse', 'English', 1, 12),
      subject('icse', 'Hindi', 1, 10),
      subject('icse', 'Mathematics', 1, 12),
      subject('icse', 'EVS', 1, 5),
      subject('icse', 'History and Civics', 6, 10),
      subject('icse', 'Geography', 6, 10),
      subject('icse', 'Physics', 6, 12),
      subject('icse', 'Chemistry', 6, 12),
      subject('icse', 'Biology', 6, 12),
    ],
  },
];

/** Sample chapter names per subject: primary, middle, secondary and above. */
const CHAPTERS: Record<string, [string[], string[], string[]]> = {
  Mathematics: [
    [
      'Numbers and Counting',
      'Addition and Subtraction',
      'Multiplication',
      'Shapes and Patterns',
      'Measurement',
    ],
    ['Integers', 'Fractions and Decimals', 'Algebraic Expressions', 'Lines and Angles', 'Data Handling'],
    ['Number Systems', 'Linear Equations', 'Triangles', 'Trigonometry', 'Statistics'],
  ],
  English: [
    ['Phonics and Sounds', 'Rhyming Words', 'Naming Words', 'Reading Comprehension'],
    ['Reading for Meaning', 'Tenses', 'Letter Writing', 'Poetry'],
    ['Prose', 'Poetry Analysis', 'Grammar in Use', 'Writing Skills'],
  ],
  Science: [
    ['Our Body', 'Plants Around Us', 'Air and Water', 'Light and Shadows'],
    ['States of Matter', 'Cell Structure', 'Light and Shadows', 'Motion and Measurement'],
    ['Light: Reflection and Refraction', 'Chemical Reactions', 'Life Processes', 'Electricity'],
  ],
  Physics: [
    ['Forces Around Us'],
    ['Force and Pressure', 'Heat', 'Sound'],
    ['Motion in a Straight Line', 'Laws of Motion', 'Work, Energy and Power', 'Waves'],
  ],
};
const OTHER: [string[], string[], string[]] = [
  ['Getting Started', 'People and Places', 'Everyday Life', 'Review and Practice'],
  ['Foundations', 'Key Ideas', 'Case Studies', 'Review and Practice'],
  ['Core Concepts', 'Applications', 'Case Studies', 'Exam Practice'],
];

const CLASS_4_MATHS: [string, number, ChapterStatus][] = [
  ['Numbers up to 10,000', 3, 'published'],
  ['Addition and Subtraction', 4, 'published'],
  ['Multiplication', 5, 'published'],
  ['Fractions', 3, 'in_review'],
  ['Shapes and Patterns', 0, 'not_started'],
  ['Measurement', 0, 'not_started'],
];

export function createChapters(): Chapter[] {
  const chapters: Chapter[] = [];
  for (const board of BOARDS) {
    board.versions.forEach((version, versionIndex) => {
      for (const s of board.subjects) {
        for (const classNo of s.classes) {
          const band = classNo <= 5 ? 0 : classNo <= 8 ? 1 : 2;
          const rows: [string, number, ChapterStatus][] =
            board.id === 'cbse' && s.name === 'Mathematics' && classNo === 4
              ? CLASS_4_MATHS
              : (CHAPTERS[s.name] ?? OTHER)[band].map((title, i) => {
                  const done = versionIndex > 0 || i < (classNo <= 8 ? 2 : 1);
                  return [title, done ? 3 + ((classNo + i) % 3) : 0, done ? 'published' : 'not_started'];
                });
          rows.forEach(([title, lessons, status], i) =>
            chapters.push({
              id: `${version.id}-${s.id}-${classNo}-${i + 1}`,
              boardId: board.id,
              versionId: version.id,
              classNo,
              subjectId: s.id,
              title,
              lessons,
              status,
            }),
          );
        }
      }
    });
  }
  return chapters;
}
