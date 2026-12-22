/**
 * MOCK ONLY: the Middle School portal's EXISTING demo content (src/data/lmsData.ts, unchanged)
 * presented in the shared ALS content structure (@als/content). Nothing is copied. The demo data
 * covers Class 7; each subject's chapters become one published course each.
 * Replaced by the backend in 'api' mode.
 */
import { buildMockPublishedCourses, parseClassNo, type MockSubjectContent, type PublishedCourse } from "@als/content";
import { LMS_DATA } from "../data/lmsData";

export function middleMockCourses(): PublishedCourse[] {
  const items: MockSubjectContent[] = [];
  for (const s of LMS_DATA.subjects) {
    const classNo = parseClassNo(s.classGrade);
    if (classNo === null) continue;
    items.push({
      classNo,
      subject: s.id, // 'science', 'maths', 'social', 'english', 'tamil'
      description: s.description,
      chapters: s.chapters.map((ch) => ({ number: ch.number, title: ch.title })),
    });
  }
  return buildMockPublishedCourses({ level: "middle", board: "CBSE", items });
}
