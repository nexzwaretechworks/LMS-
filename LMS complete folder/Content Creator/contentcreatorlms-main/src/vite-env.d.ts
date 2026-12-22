/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The centralized ALS backend, e.g. https://api.als.example/api. Unset = mock API (today). See @als/content. */
  readonly VITE_ALS_API_BASE_URL?: string;
}
