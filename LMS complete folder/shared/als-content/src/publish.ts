/**
 * Authoring -> delivery: how a Content Creator course becomes what an LMS may show.
 * The backend must apply the same rule when it answers the LMS delivery endpoints (see README).
 */
import { isClassNo, levelForClass, toClassId } from './levels';
import type { Course, CourseChapter, PublishedCourse } from './models';
import { parseSyllabusChapterId } from './ids';
import { findSubject } from './subjects';

/** The chapters of the version an LMS may show, or null if nothing is published. */
export function publishedChapters(course: Course): CourseChapter[] | null {
  if (course.status === 'Published') return course.chapters;
  if (typeof course.liveVersion !== 'number') return null;
  const live = course.versions.find((v) => v.version === course.liveVersion && v.status === 'Published');
  return live?.snapshot ?? null;
}

/**
 * The published read model of a course, or null when it has no published version, its class is
 * outside 1–12 or its subject is not in the SUBJECTS registry. Draft content is never included:
 * a course that is being edited after publishing yields its LIVE version, not the working draft.
 */
export function toPublishedCourse(course: Course): PublishedCourse | null {
  const chapters = publishedChapters(course);
  if (!chapters) return null;
  if (!isClassNo(course.classNo)) return null;
  const level = levelForClass(course.classNo);
  const subject = findSubject(course.subject);
  if (!level || !subject) return null;
  const version = course.status === 'Published' ? course.version : (course.liveVersion as number);
  const publishedAt = course.versions.find((v) => v.version === version && v.status === 'Published')?.at ?? course.updatedAt;
  return {
    id: course.id,
    version,
    visibility: 'published',
    level,
    classNo: course.classNo,
    classId: toClassId(course.classNo),
    subjectId: subject.id,
    subject: subject.name,
    board: course.board,
    syllabusChapterId: course.syllabusChapterId,
    syllabusChapterNumber: parseSyllabusChapterId(course.syllabusChapterId)?.chapterNumber ?? 0,
    title: course.title,
    description: course.description,
    coverColor: course.coverColor,
    coverImage: course.coverImage,
    chapters: chapters.map((ch, i) => ({
      id: ch.id,
      number: i + 1,
      title: ch.title,
      lessons: ch.lessons.map((l) => ({
        id: l.id, type: l.type, title: l.title, estMinutes: l.estMinutes,
        theoryHtml: l.theoryHtml, video: l.video, resources: l.resources, gameId: l.gameId, quizId: l.quizId,
      })),
    })),
    publishedAt,
  };
}
