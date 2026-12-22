import type { Allocation, ContentType, DateRange, QuestionType, Role } from '@/types';

export const formatNumber = (n: number) => n.toLocaleString('en-US');

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/** [1,2,3,5] -> "1–3, 5" */
export function classRange(classes: number[]): string {
  const sorted = [...new Set(classes)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (sorted[i + 1] === sorted[i] + 1) i++;
    parts.push(start === sorted[i] ? `${start}` : `${start}–${sorted[i]}`);
  }
  return parts.join(', ');
}

export const classesLabel = (classes: number[]) =>
  classes.length === 0
    ? 'No classes'
    : `${classes.length === 1 ? 'Class' : 'Classes'} ${classRange(classes)}`;

export const bandLabel = (classNo: number) =>
  classNo <= 5 ? 'Primary' : classNo <= 8 ? 'Middle' : classNo <= 10 ? 'High' : 'Hr. Sec.';

export const allocationLabel = (a: Allocation, boardName: string) =>
  `${boardName} · ${a.subjects.join(', ')} · ${classesLabel(a.classes)}`;

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${formatNumber(n)} ${n === 1 ? one : many}`;

export const ALL_CLASSES = Array.from({ length: 12 }, (_, i) => i + 1);

export const CLASS_OPTIONS = ALL_CLASSES.map((n) => ({ value: String(n), label: `Class ${n}` }));

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  creator: 'Content Creator',
  school_admin: 'School Admin',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  theory: 'Theory',
  video: 'Video',
  pdf: 'PDF',
  ppt: 'PPT',
  word: 'Word',
  scorm: 'SCORM',
  audio: 'Audio',
  game: 'Game',
  quiz: 'Quiz',
  assessment: 'Assessment',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'Multiple choice',
  true_false: 'True or false',
  fill: 'Fill in the blank',
  match: 'Match',
};

export const RANGE_LABELS: Record<DateRange, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
  year: 'This year',
};

export const rangePhrase = (range: DateRange) =>
  range === 'year' ? 'this year' : `last ${RANGE_LABELS[range]}`;

export const toOptions = <K extends string>(labels: Record<K, string>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }));
