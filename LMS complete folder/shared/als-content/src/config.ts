/**
 * API configuration. Every ALS frontend reads the ONE backend address from the same variable, so no
 * component ever contains a backend URL.
 *
 *   VITE_ALS_API_BASE_URL   e.g. https://api.als.example/api   (no trailing slash needed)
 *
 * Not set (today): 'mock' mode. Each app keeps using its own local mock data / mock API.
 * Set: 'api' mode. The content services call the backend at that address.
 *
 * Pass the app's env object (import.meta.env in Vite apps). Apps without Vite env (Middle) pass a
 * plain object, e.g. from a global set before the bundle loads.
 */

export type ApiMode = 'mock' | 'api';

export interface ApiConfig {
  mode: ApiMode;
  /** The backend base URL in 'api' mode, otherwise null. */
  baseUrl: string | null;
}

export type EnvLike = Record<string, string | boolean | undefined>;

export const API_BASE_URL_ENV = 'VITE_ALS_API_BASE_URL';

export function resolveApiConfig(env: EnvLike | null | undefined): ApiConfig {
  const raw = env?.[API_BASE_URL_ENV];
  const baseUrl = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  return baseUrl ? { mode: 'api', baseUrl } : { mode: 'mock', baseUrl: null };
}
