/**
 * High School LMS content service: published content of the HIGH level only (Classes 9–10).
 *
 * Source:
 *   mock (today)  this portal's own syllabus data (./mockSource.ts), loaded on first use.
 *   api           the centralized ALS backend at VITE_ALS_API_BASE_URL (e.g. https://api.als.example/api).
 *
 * Screens do not use this service yet: they still use the portal's in-browser data layer (src/mock).
 * Contract, endpoints and switch-over steps: LMS complete folder/shared/als-content/README.md.
 */
import { chooseContentSource, createLevelContentService, createMemoryContentSource } from '@als/content';

export const highSchoolContent = createLevelContentService({
  level: 'high',
  source: chooseContentSource(import.meta.env, () =>
    createMemoryContentSource(() => import('./mockSource').then((m) => m.highSchoolMockCourses()))),
});
