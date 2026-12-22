import { resolveApiConfig } from '@als/content';
import { currentCreatorId } from '@/store/session';

/**
 * API address. Mock mode (VITE_ALS_API_BASE_URL unset, today): `/api` on this origin, answered by
 * the in-browser mock API. API mode: the centralized ALS backend at VITE_ALS_API_BASE_URL.
 */
export const apiConfig = resolveApiConfig(import.meta.env);

/** Fired on window after any 403 response. */
export const FORBIDDEN_EVENT = 'als:forbidden';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

function base(): string {
  return apiConfig.baseUrl ?? `${window.location.origin}/api`;
}

/** Mock-only: `?mockError=1` in the page URL makes GET requests fail so error states can be tested. */
function mockErrorOn(): boolean {
  return new URLSearchParams(window.location.search).get('mockError') === '1';
}

/**
 * Demo only. The mock API normally runs in a service worker. Some browsers leave the page
 * outside the worker's control (hard refresh with Ctrl+F5, embedded preview panes, private
 * windows), and /api calls would then reach the dev server and fail with 404. In that case
 * the same mock handlers answer the request inside the page. Remove with the mock API.
 */
function mockWorkerInControl(): boolean {
  if (apiConfig.mode === 'api') return true; // real backend: plain fetch, no mock fallback
  if (import.meta.env.MODE === 'test') return true; // tests intercept fetch with MSW's Node server
  return typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;
}

async function resolveInPage(url: string, init: RequestInit): Promise<Response> {
  const [{ getResponse }, { handlers }] = await Promise.all([import('msw'), import('@/mocks/handlers')]);
  const res = await getResponse(handlers, new Request(url, init));
  return res ?? new Response(JSON.stringify({ message: 'Not found.' }), { status: 404, headers: { 'content-type': 'application/json' } });
}

export async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'x-creator-id': currentCreatorId() };
  if (body !== undefined) headers['content-type'] = 'application/json';
  // The access check is exempt so ?mockError=1 still shows each page's own error state.
  if (method === 'GET' && apiConfig.mode === 'mock' && mockErrorOn() && path !== '/me/access') headers['x-mock-error'] = '1';
  const init: RequestInit = { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined };
  let res: Response;
  try {
    res = mockWorkerInControl() ? await fetch(`${base()}${path}`, init) : await resolveInPage(`${base()}${path}`, init);
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and retry.');
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string; details?: unknown };
  // A 403 can mean Super Admin changed this account's permissions: the access store re-reads them.
  if (res.status === 403 && path !== '/me/access' && typeof window !== 'undefined') window.dispatchEvent(new Event(FORBIDDEN_EVENT));
  if (!res.ok) throw new ApiError(res.status, data.message ?? `Something went wrong (${res.status}). Reload the page and try again.`, data.details);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};
