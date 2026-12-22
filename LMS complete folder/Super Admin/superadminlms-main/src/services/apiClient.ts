import { useAuth } from '@/store/auth';

const BASE = import.meta.env.VITE_API_BASE_URL || window.location.origin;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Demo switch: add ?mockError=1 to any page URL and its data fails to load until Retry is pressed.
 * Use ?mockError=always to keep failing. The shell (settings, alerts, search) is left alone.
 */
const SHELL = /^\/(settings|alerts|search)/;
let retriedUrl: string | null = null;
export const allowRetry = () => (retriedUrl = window.location.pathname);

function simulateError(path: string) {
  const mode = new URLSearchParams(window.location.search).get('mockError');
  if (!mode || SHELL.test(path)) return false;
  return mode === 'always' || retriedUrl !== window.location.pathname;
}

type Params = Record<string, string | number | undefined>;

async function request<T>(method: string, path: string, options: { body?: unknown; params?: Params } = {}) {
  const url = new URL(`/api${path}`, BASE);
  Object.entries(options.params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  });
  const token = useAuth.getState().session?.token;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(method === 'GET' && simulateError(path) && { 'X-Mock-Error': '1' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const data = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    if (response.status === 401) useAuth.getState().signOut();
    const message = (data as { message?: string } | null)?.message;
    throw new ApiError(response.status, message ?? 'Something went wrong. Try again.');
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, params?: Params) => request<T>('GET', path, { params }),
  post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, { body }),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, { body }),
};

export const seg = encodeURIComponent;
