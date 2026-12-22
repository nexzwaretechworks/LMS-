/**
 * Academic content data model: the one agreed structure for Content Creator and every LMS.
 *
 * AUTHORING MODEL (Course > CourseChapter > Lesson) is exactly the model Content Creator already
 * uses; Content Creator's src/types re-exports these types instead of defining its own copies.
 * Field names stay compatible with the Super Admin portal (board, subject, classNo).
 *
 * DELIVERY MODEL (PublishedCourse) is what an LMS receives: only a published version of a course,
 * already tagged with its school level, class id and standard subject id.
 */
import type { ClassId, ClassNo, SchoolLevelId } from './levels';

// ------------------------------------------------------------------ media (used by lessons)
export type MediaType = 'video' | 'image' | 'pdf' | 'ppt' | 'word' | 'scorm' | 'audio';
export type MediaStatus = 'Ready' | 'Uploading' | 'Processing' | 'Flagged';

// ------------------------------------------------------------------ authoring model
export type LessonType = 'theory' | 'video' | 'resource' | 'game' | 'quiz';

export type StudentCan = 'View' | 'View and download' | 'Download' | 'Launch package' | 'Listen';

export interface ResourceFile {
  id: string;
  mediaId?: string;
  name: string;
  kind: MediaType;
  sizeMb: number;
  studentCan: StudentCan;
  status: MediaStatus;
}

export interface VideoContent {
  source: 'upload' | 'library' | 'youtube';
  mediaIds: string[];
  youtubeUrl?: string;
  duration?: string; // m:ss
  captionsFile?: string;
  completionPercent: number;
  thumbnail?: string;
}

export interface Lesson {
  id: string; // LSN-0001
  type: LessonType;
  title: string;
  estMinutes: number;
  updatedAt: string;
  theoryHtml?: string;
  video?: VideoContent;
  resources?: ResourceFile[];
  gameId?: string;
  quizId?: string;
}

export interface CourseChapter {
  id: string; // CH-0001
  title: string;
  lessons: Lesson[];
}

/** Workflow status of a course's working version. */
export type CourseStatus = 'Draft' | 'Submitted' | 'In review' | 'Changes requested' | 'Published';

export interface VersionEntry {
  version: number;
  status: 'Draft' | 'Submitted' | 'In review' | 'Changes requested' | 'Approved' | 'Published' | 'Withdrawn' | 'Superseded';
  at: string;
  note: string;
  submissionId?: string;
  snapshot?: CourseChapter[];
}

export interface CourseStats {
  learners: number;
  schools: number;
  rating: number;
  completion: number; // %
  avgScore: number; // %
  gamesPlayed: number;
  journey: { theory: number; video: number; game: number; quiz: number };
}

export interface Course {
  id: string; // CRS-0001
  creatorId: string;
  title: string;
  description: string;
  board: string;
  subject: string;
  classNo: number;
  syllabusChapterId: string;
  coverColor: string;
  coverImage?: string;
  status: CourseStatus;
  version: number; // working version
  liveVersion?: number; // currently published version, if any
  availableForPackages: boolean;
  chapters: CourseChapter[];
  versions: VersionEntry[];
  createdAt: string;
  updatedAt: string;
  lastEditedLessonId?: string;
  stats?: CourseStats;
}

// ------------------------------------------------------------------ authoring commands (request bodies)
/** Create: a new course starts as Draft, version 1. */
export interface CreateCourseInput {
  classNo: number;
  syllabusChapterId: string;
  title: string;
  description: string;
  coverImage?: string;
}

/** Edit / Save draft: any subset; the server keeps the course in (or returns it to) its working version. */
export interface UpdateCourseInput {
  title?: string;
  description?: string;
  chapters?: CourseChapter[];
  lastEditedLessonId?: string;
  /** Activity-log label for the change, e.g. 'Saved draft'. */
  logAction?: string;
}

/** Publish request: published directly if the creator may, otherwise submitted for review. */
export interface SubmitCourseInput {
  note: string;
}

// ------------------------------------------------------------------ visibility
/**
 * Draft and published content are separate states.
 *   'draft'     every working state (Draft, Submitted, In review, Changes requested): only the
 *               authoring side (Content Creator, reviewers) may see it.
 *   'published' a version that was published: the only thing an LMS may show.
 * A course being edited after publishing has BOTH: the LMS keeps seeing `liveVersion` while the
 * creator edits the next version as a draft.
 */
export type Visibility = 'draft' | 'published';

export function visibilityOf(status: CourseStatus): Visibility {
  return status === 'Published' ? 'published' : 'draft';
}

/** True when a course has a version an LMS may show (published now, or a live version behind a new draft). */
export function hasPublishedVersion(c: Pick<Course, 'status' | 'liveVersion'>): boolean {
  return c.status === 'Published' || (typeof c.liveVersion === 'number' && c.liveVersion > 0);
}

// ------------------------------------------------------------------ delivery model (LMS)
export interface PublishedLesson {
  id: string; // LSN-0001
  type: LessonType;
  title: string;
  estMinutes: number;
  theoryHtml?: string;
  video?: VideoContent;
  resources?: ResourceFile[];
  gameId?: string;
  quizId?: string;
}

export interface PublishedChapter {
  id: string; // CH-0001
  /** 1-based position in the course. */
  number: number;
  title: string;
  lessons: PublishedLesson[];
}

/**
 * One published version of a course, as an LMS receives it. Never contains draft content.
 * A course covers ONE syllabus chapter (as in Content Creator): level > class > subject > syllabus
 * chapter (this course) > course chapters (sections) > lessons.
 */
export interface PublishedCourse {
  id: string; // CRS-0001
  version: number; // the published version these chapters belong to
  visibility: 'published';
  level: SchoolLevelId;
  classNo: ClassNo;
  classId: ClassId;
  /** Standard subject id from SUBJECTS ('maths', 'science', …). */
  subjectId: string;
  /** Display name, e.g. 'Mathematics'. */
  subject: string;
  board: string;
  syllabusChapterId: string;
  /** The syllabus chapter's number within its subject and class (from syllabusChapterId). */
  syllabusChapterNumber: number;
  title: string;
  description: string;
  coverColor?: string;
  coverImage?: string;
  chapters: PublishedChapter[];
  publishedAt: string;
}

/** Filters an LMS may ask for. `level` is always set by the LMS's own content service. */
export interface PublishedCourseQuery {
  level: SchoolLevelId;
  classId?: ClassId;
  subjectId?: string;
}
