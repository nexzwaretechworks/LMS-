/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** "mock" runs the MSW mock API in the browser; "live" talks to VITE_API_BASE_URL. */
  readonly VITE_API_MODE?: 'mock' | 'live';
  /** Base URL of the real API in live mode, e.g. https://api.als.example. Empty = same origin. */
  readonly VITE_API_BASE_URL?: string;
  /** The centralized ALS backend incl. /api, e.g. https://api.als.example/api (shared content service, @als/content). */
  readonly VITE_ALS_API_BASE_URL?: string;
  /** Feature flags (default on): Ask Lumi voice and photo questions for Classes 1–5. */
  readonly VITE_FLAG_LUMI_VOICE?: string;
  readonly VITE_FLAG_LUMI_PHOTO?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
