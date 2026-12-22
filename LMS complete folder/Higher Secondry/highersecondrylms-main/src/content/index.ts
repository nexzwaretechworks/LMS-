/**
 * Higher Secondary LMS content service: published content of the HIGHER-SECONDARY level only
 * (Classes 11–12).
 *
 * Source:
 *   mock (today)  this portal's own syllabus data (./mockSource.ts), loaded on first use.
 *   api           the centralized ALS backend at VITE_ALS_API_BASE_URL (e.g. https://api.als.example/api).
 *
 * Screens do not use this service yet: they still render from the portal's local demo data.
 * Contract, endpoints and switch-over steps: LMS complete folder/shared/als-content/README.md.
 */
import { chooseContentSource, createLevelContentService, createMemoryContentSource } from '@als/content';

export const higherSecondaryContent = createLevelContentService({
  level: 'higher-secondary',
  source: chooseContentSource(import.meta.env, () =>
    createMemoryContentSource(() => import('./mockSource').then((m) => m.higherSecondaryMockCourses()))),
});
