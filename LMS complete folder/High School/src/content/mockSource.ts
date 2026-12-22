/**
 * MOCK ONLY: the High School portal's EXISTING syllabus data (src/data/subjects.ts, unchanged)
 * presented in the shared ALS content structure (@als/content). Nothing is copied: Classes 9 and 10,
 * one published course per chapter. Replaced by the backend in 'api' mode.
 */
import { buildMockPublishedCourses, type MockSubjectContent, type PublishedCourse } from '@als/content';
import { SUBJECTS } from '../data/subjects';

export function highSchoolMockCourses(): PublishedCourse[] {
  const items: MockSubjectContent[] = [];
  for (const [cls, subjects] of Object.entries(SUBJECTS)) {
    for (const s of subjects) items.push({ classNo: Number(cls), subject: s.id, chapters: s.chapters });
  }
  return buildMockPublishedCourses({ level: 'high', board: 'CBSE', items });
}
