/**
 * Middle School LMS content service: published content of the MIDDLE level only (Classes 6–8).
 *
 * Source:
 *   mock (today)  this portal's own demo content (./mockSource.ts).
 *   api           the centralized ALS backend. This portal is a plain script bundle without Vite
 *                 env, so the address is read from a global set before dist/bundle.js loads:
 *                   <script>window.ALS_ENV = { VITE_ALS_API_BASE_URL: "https://api.als.example/api" };</script>
 *
 * Screens do not use this service yet: they still render from LMS_DATA.
 * Contract, endpoints and switch-over steps: LMS complete folder/shared/als-content/README.md.
 */
import { chooseContentSource, createLevelContentService, createMemoryContentSource, type EnvLike } from "@als/content";
import { middleMockCourses } from "./mockSource";

const env: EnvLike | undefined = typeof window !== "undefined" ? (window as unknown as { ALS_ENV?: EnvLike }).ALS_ENV : undefined;

export const middleContent = createLevelContentService({
  level: "middle",
  source: chooseContentSource(env, () => createMemoryContentSource(middleMockCourses)),
});
