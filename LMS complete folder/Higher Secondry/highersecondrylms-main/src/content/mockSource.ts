/**
 * MOCK ONLY: the Higher Secondary portal's EXISTING syllabus data (src/data/subjects.ts, unchanged)
 * presented in the shared ALS content structure (@als/content). Nothing is copied: Classes 11 and
 * 12, every subject of every stream, one published course per chapter.
 * Replaced by the backend in 'api' mode.
 */
import { buildMockPublishedCourses, type MockSubjectContent, type PublishedCourse } from '@als/content';
import { CHAPTERS, type Cls, type SubjectId } from '../data/subjects';

export function higherSecondaryMockCourses(): PublishedCourse[] {
  const items: MockSubjectContent[] = [];
  for (const cls of [11, 12] as Cls[]) {
    for (const [sid, chapters] of Object.entries(CHAPTERS[cls]) as [SubjectId, string[]][]) {
      items.push({ classNo: cls, subject: sid, chapters });
    }
  }
  return buildMockPublishedCourses({ level: 'higher-secondary', board: 'CBSE', items });
}
