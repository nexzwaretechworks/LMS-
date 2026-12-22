/**
 * Content API endpoints: the ONLY place their paths are written. Paths are relative to the API base
 * URL (see config.ts), e.g. base 'https://api.als.example/api' + '/courses'.
 *
 * Authoring endpoints are the ones Content Creator already calls (answered today by its mock API).
 * Delivery endpoints are what the LMS portals will call; no frontend answers them yet: the LMS
 * content services use their mock source until a backend exists. Full contract: README.md.
 */
import type { PublishedCourseQuery } from './models';

const enc = encodeURIComponent;

export const CONTENT_ENDPOINTS = {
  authoring: {
    /** GET -> CourseSummary[] (the signed-in creator's courses, every status). */
    listCourses: () => '/courses',
    /** GET -> CourseSummary. */
    getCourse: (id: string) => `/courses/${enc(id)}`,
    /** POST CreateCourseInput -> CourseSummary (status Draft, version 1). */
    createCourse: () => '/courses',
    /** PATCH UpdateCourseInput -> CourseSummary. Edit and Save draft. */
    updateCourse: (id: string) => `/courses/${enc(id)}`,
    /** POST -> CourseSummary (a new Draft copy). */
    duplicateCourse: (id: string) => `/courses/${enc(id)}/duplicate`,
    /** DELETE -> {}. Drafts only. */
    deleteCourse: (id: string) => `/courses/${enc(id)}`,
    /** POST -> CourseSummary. Starts the next working version of a published course (live version stays published). */
    newVersion: (id: string) => `/courses/${enc(id)}/new-version`,
    /** POST { version } -> CourseSummary. Copies an earlier version into the working draft. */
    restoreVersion: (id: string) => `/courses/${enc(id)}/restore`,
    /** POST SubmitCourseInput -> { submission, course }. Publish: direct if permitted, else review. */
    submitCourse: (id: string) => `/courses/${enc(id)}/submit`,
    /** POST -> CourseSummary. Withdraws a pending submission back to Draft. */
    withdrawSubmission: (id: string) => `/courses/${enc(id)}/withdraw`,
  },
  delivery: {
    /** GET ?level&classId&subjectId -> PublishedCourse[]. Published versions only. */
    listPublishedCourses: (q: PublishedCourseQuery) => {
      const p = new URLSearchParams({ level: q.level });
      if (q.classId) p.set('classId', q.classId);
      if (q.subjectId) p.set('subjectId', q.subjectId);
      return `/content/published-courses?${p.toString()}`;
    },
    /** GET -> PublishedCourse, 404 if it has no published version. */
    getPublishedCourse: (id: string) => `/content/published-courses/${enc(id)}`,
  },
} as const;
