/**
 * Primary LMS content service: published content of the PRIMARY level only (Classes 1–5).
 *
 * Source:
 *   mock (today)  this portal's own demo content (./mockSource.ts), loaded on first use.
 *   api           the centralized ALS backend. Address: VITE_ALS_API_BASE_URL, or in this portal's
 *                 existing live mode (VITE_API_MODE=live) its VITE_API_BASE_URL + '/api', so one
 *                 variable is enough for the whole portal.
 *
 * Screens do not use this service yet: they still render from the portal's existing mock API.
 * Contract, endpoints and switch-over steps: LMS complete folder/shared/als-content/README.md.
 */
import { chooseContentSource, createLevelContentService, createMemoryContentSource } from '@als/content';
import { API_BASE_URL, API_MODE } from '@/app/env';

const env = {
  // VITE_API_BASE_URL is the server root (its paths start with /api); the shared base includes /api.
  VITE_ALS_API_BASE_URL: import.meta.env.VITE_ALS_API_BASE_URL ?? (API_MODE === 'live' ? `${API_BASE_URL}/api` : undefined),
};

export const primaryContent = createLevelContentService({
  level: 'primary',
  source: chooseContentSource(env, () =>
    createMemoryContentSource(() => import('./mockSource').then((m) => m.primaryMockCourses()))),
});
