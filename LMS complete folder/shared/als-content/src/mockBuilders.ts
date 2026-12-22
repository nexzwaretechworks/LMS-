/**
 * MOCK ONLY. Turns an LMS's existing local demo content (subjects with chapter titles) into the
 * shared PublishedCourse shape, so a mock content source can serve it through the same service the
 * backend will use later. Nothing here is shared between apps or sent anywhere.
 *
 * Mock ids are generated deterministically in the agreed formats (CRS-…, CH-…, LSN-…). Real ids
 * will be issued by the backend.
 */
import { syllabusChapterId } from './ids';
import { isClassInLevel, isClassNo, toClassId, type ClassNo, type SchoolLevelId } from './levels';
import type { LessonType, PublishedCourse } from './models';
import { findSubject, SUBJECTS } from './subjects';

export interface MockLesson {
  type: LessonType;
  title: string;
  estMinutes?: number;
}

export interface MockSyllabusChapter {
  /** 1-based; defaults to the position in the list. */
  number?: number;
  title: string;
  /** Sections of the course for this chapter. Omit when the LMS has no lesson-level demo data. */
  sections?: { title: string; lessons: MockLesson[] }[];
}

export interface MockSubjectContent {
  classNo: number;
  /** Any known subject id, code, name or alias ('maths', 'Mathematics', 'Maths', …). */
  subject: string;
  chapters: (string | MockSyllabusChapter)[];
  description?: string;
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');

/**
 * Builds published mock courses for one level: one course per syllabus chapter.
 * Throws if an entry's class is not in `level` or its subject is unknown, so mistakes surface in dev.
 */
export function buildMockPublishedCourses(opts: {
  level: SchoolLevelId;
  board: string;
  items: MockSubjectContent[];
  /** Fixed timestamp for the mock "published at". */
  publishedAt?: string;
}): PublishedCourse[] {
  const out: PublishedCourse[] = [];
  for (const item of opts.items) {
    if (!isClassNo(item.classNo) || !isClassInLevel(item.classNo, opts.level)) {
      throw new Error(`Mock content: class ${item.classNo} is not part of the ${opts.level} level`);
    }
    const subject = findSubject(item.subject);
    if (!subject) throw new Error(`Mock content: unknown subject "${item.subject}" (add it to SUBJECTS)`);
    const classNo = item.classNo as ClassNo;
    const subjectIdx = SUBJECTS.indexOf(subject) + 1;
    item.chapters.forEach((raw, i) => {
      const ch: MockSyllabusChapter = typeof raw === 'string' ? { title: raw } : raw;
      const number = ch.number ?? i + 1;
      const courseNo = `${pad(classNo, 2)}${pad(subjectIdx, 2)}${pad(number, 3)}`;
      out.push({
        id: `CRS-${courseNo}`,
        version: 1,
        visibility: 'published',
        level: opts.level,
        classNo,
        classId: toClassId(classNo),
        subjectId: subject.id,
        subject: subject.name,
        board: opts.board,
        syllabusChapterId: syllabusChapterId(subject.id, classNo, number),
        syllabusChapterNumber: number,
        title: ch.title,
        description: item.description ?? '',
        chapters: (ch.sections ?? []).map((s, si) => ({
          id: `CH-${courseNo}${pad(si + 1, 2)}`,
          number: si + 1,
          title: s.title,
          lessons: s.lessons.map((l, li) => ({
            id: `LSN-${courseNo}${pad(si + 1, 2)}${pad(li + 1, 2)}`,
            type: l.type,
            title: l.title,
            estMinutes: l.estMinutes ?? 10,
          })),
        })),
        publishedAt: opts.publishedAt ?? '2026-06-01T00:00:00.000Z',
      });
    });
  }
  return out;
}
