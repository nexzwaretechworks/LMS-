/**
 * Content identifiers. The formats are the ones Content Creator already issues, so existing data
 * stays valid. The backend is expected to issue ids in the same formats (see README).
 *
 *   Course            CRS-0001
 *   Course chapter    CH-0001
 *   Lesson            LSN-0001
 *   Syllabus chapter  SYL-<SUBJECT CODE>-<CLASS>-<NN>   e.g. SYL-MATH-4-06 (Mathematics, Class 4, chapter 6)
 *
 * Portals that still use their own local ids (e.g. 'ch-1', 'maths') keep them in their mock data;
 * the mock content sources map them to these formats with the helpers below.
 */
import { isClassNo, type ClassNo } from './levels';
import { findSubject } from './subjects';

export const ID_PATTERNS = {
  course: /^CRS-\d{4,}$/,
  courseChapter: /^CH-\d{4,}$/,
  lesson: /^LSN-\d{4,}$/,
  syllabusChapter: /^SYL-[A-Z]{2,6}-(?:[1-9]|1[0-2])-\d{2,}$/,
} as const;

export type IdKind = keyof typeof ID_PATTERNS;

export function isId(kind: IdKind, v: unknown): v is string {
  return typeof v === 'string' && ID_PATTERNS[kind].test(v);
}

const pad = (n: number, width: number) => String(n).padStart(width, '0');

export const formatCourseId = (n: number) => `CRS-${pad(n, 4)}`;
export const formatCourseChapterId = (n: number) => `CH-${pad(n, 4)}`;
export const formatLessonId = (n: number) => `LSN-${pad(n, 4)}`;

/** SYL-MATH-4-06. `subject` may be any known id, code, name or alias. */
export function syllabusChapterId(subject: string, classNo: ClassNo, chapterNumber: number): string {
  const def = findSubject(subject);
  if (!def) throw new Error(`Unknown subject: ${subject}`);
  if (!isClassNo(classNo)) throw new Error(`Class must be 1-12, got ${String(classNo)}`);
  if (!Number.isInteger(chapterNumber) || chapterNumber < 1) throw new Error(`Chapter number must be 1 or more, got ${chapterNumber}`);
  return `SYL-${def.code}-${classNo}-${pad(chapterNumber, 2)}`;
}

/** SYL-MATH-4-06 -> { subjectCode: 'MATH', classNo: 4, chapterNumber: 6 }, or null. */
export function parseSyllabusChapterId(id: string): { subjectCode: string; classNo: ClassNo; chapterNumber: number } | null {
  const m = /^SYL-([A-Z]{2,6})-(\d{1,2})-(\d{2,})$/.exec(id);
  if (!m) return null;
  const classNo = Number(m[2]);
  if (!isClassNo(classNo)) return null;
  return { subjectCode: m[1] as string, classNo, chapterNumber: Number(m[3]) };
}
