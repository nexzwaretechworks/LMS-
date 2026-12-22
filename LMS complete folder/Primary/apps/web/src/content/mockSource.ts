/**
 * MOCK ONLY: the Primary portal's EXISTING demo content (src/mocks/seed.ts, unchanged) presented in
 * the shared ALS content structure (@als/content). Nothing is copied: it calls the seed's own
 * buildContent() for the demo school, Classes 1–5. Replaced by the backend in 'api' mode.
 */
import { buildMockPublishedCourses, classesOfLevel, type MockSubjectContent, type PublishedCourse } from '@als/content';
import { buildContent, SCHOOLS } from '@/mocks/seed';

const DEMO_SCHOOL_ID = 'ALS001';

export function primaryMockCourses(): PublishedCourse[] {
  const school = SCHOOLS.find((s) => s.id === DEMO_SCHOOL_ID) ?? SCHOOLS[0];
  if (!school) return [];
  const items: MockSubjectContent[] = [];
  for (const grade of classesOfLevel('primary')) {
    const set = buildContent(school, grade);
    for (const subject of set.subjects) {
      const chapters = set.chapters.filter((c) => c.subjectId === subject.id);
      items.push({
        classNo: grade,
        subject: subject.theme, // the seed's subject key: 'maths', 'english', 'evs', …
        description: subject.description,
        chapters: chapters.map((ch) => ({
          number: ch.number,
          title: ch.title,
          sections: set.lessons
            .filter((l) => l.chapterId === ch.id)
            .map((l) => ({
              title: l.title,
              lessons: [
                { type: 'theory' as const, title: l.title },
                { type: 'video' as const, title: l.video.title, estMinutes: Math.max(1, Math.round(l.video.durationSec / 60)) },
                { type: 'game' as const, title: l.game.title },
                { type: 'quiz' as const, title: l.challenge.title },
              ],
            })),
        })),
      });
    }
  }
  return buildMockPublishedCourses({ level: 'primary', board: 'CBSE', items });
}
