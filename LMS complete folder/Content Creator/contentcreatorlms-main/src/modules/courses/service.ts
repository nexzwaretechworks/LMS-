import { CONTENT_ENDPOINTS, type CreateCourseInput, type UpdateCourseInput } from '@als/content';
import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { CourseSummary } from '@/types/api';
import type { Submission } from '@/types';

// Paths: the shared content endpoint map (@als/content), the contract the backend implements.
const E = CONTENT_ENDPOINTS.authoring;

export const courseService = {
  list: () => api.get<CourseSummary[]>(E.listCourses()),
  get: (id: string) => api.get<CourseSummary>(E.getCourse(id)),
  create: (input: CreateCourseInput) =>
    mutation(api.post<CourseSummary>(E.createCourse(), input)),
  update: (id: string, patch: UpdateCourseInput) =>
    mutation(api.patch<CourseSummary>(E.updateCourse(id), patch)),
  duplicate: (id: string) => mutation(api.post<CourseSummary>(E.duplicateCourse(id))),
  remove: (id: string) => mutation(api.del(E.deleteCourse(id))),
  newVersion: (id: string) => mutation(api.post<CourseSummary>(E.newVersion(id))),
  restore: (id: string, version: number) => mutation(api.post<CourseSummary>(E.restoreVersion(id), { version })),
  submit: (id: string, note: string) => mutation(api.post<{ submission: Submission; course: CourseSummary }>(E.submitCourse(id), { note })),
  withdraw: (id: string) => mutation(api.post<CourseSummary>(E.withdrawSubmission(id))),
};
