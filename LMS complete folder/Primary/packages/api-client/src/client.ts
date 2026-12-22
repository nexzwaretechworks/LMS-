import { z } from 'zod';
import { ApiErrorBodySchema } from './schemas';

/** Every failure the UI needs to tell apart. Screens switch on `kind`, never on raw status codes. */
export type ApiErrorKind =
  | 'unauthorized' // 401 after a failed refresh -> go to login
  | 'forbidden' // 403 -> no-access screen
  | 'subscription_expired' // 402 / 423 / subscriptionExpired flag
  | 'rate_limited' // 429 -> limit reached
  | 'not_found'
  | 'conflict' // 409, e.g. exam already submitted
  | 'invalid' // 400 / 422
  | 'server' // 5xx
  | 'offline' // browser is offline or the request never reached a server
  | 'contract'; // response did not match the schema (backend drift)

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code: string;
  constructor(kind: ApiErrorKind, status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
  /** Worth retrying automatically (TanStack Query retry predicate). */
  get retryable(): boolean {
    return this.kind === 'server' || this.kind === 'offline';
  }
}

export function kindForStatus(status: number, subscriptionExpired = false): ApiErrorKind {
  if (subscriptionExpired || status === 402 || status === 423) return 'subscription_expired';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status === 400 || status === 422) return 'invalid';
  return 'server';
}

export type ApiEvent = 'session-expired' | 'subscription-expired';

interface Config {
  baseUrl: string;
}

const config: Config = { baseUrl: '' };
/** Access token lives in memory only. It is never written to storage and never logged. */
let accessToken: string | null = null;
const listeners = new Set<(e: ApiEvent) => void>();
let refreshing: Promise<'ok' | 'denied' | 'offline'> | null = null;

export function configureApi(c: Partial<Config>): void {
  Object.assign(config, c);
}
export function setAccessToken(token: string | null): void {
  accessToken = token;
}
export function hasAccessToken(): boolean {
  return accessToken !== null;
}
export function onApiEvent(fn: (e: ApiEvent) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit(e: ApiEvent) {
  listeners.forEach((fn) => fn(e));
}

export function newIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
  /** Public endpoints (login, certificate verify) skip the auth header and refresh. */
  auth?: boolean;
}

async function rawFetch(method: string, path: string, opts: RequestOptions): Promise<Response> {
  if (isOffline()) throw new ApiError('offline', 0, 'offline', 'You are offline');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    return await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      credentials: 'include', // httpOnly refresh cookie
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new ApiError('offline', 0, 'network', 'Could not reach the server');
  }
}

/** Single-flight refresh: concurrent 401s share one refresh call. */
export async function refreshSession(): Promise<boolean> {
  return (await refreshSessionResult()) === 'ok';
}

/** Like refreshSession, but tells "no session" apart from "could not reach the server" (start-up while offline). */
export function refreshSessionResult(): Promise<'ok' | 'denied' | 'offline'> {
  refreshing ??= (async () => {
    try {
      const res = await rawFetch('POST', '/api/auth/refresh', { auth: false });
      if (!res.ok) return res.status >= 500 ? 'offline' : 'denied';
      const parsed = z.object({ token: z.string().min(1) }).safeParse(await res.json());
      if (!parsed.success) return 'denied';
      accessToken = parsed.data.token;
      return 'ok';
    } catch {
      return 'offline';
    } finally {
      queueMicrotask(() => (refreshing = null));
    }
  })();
  return refreshing;
}

async function toApiError(res: Response): Promise<ApiError> {
  let code = `http_${res.status}`;
  let message = res.statusText || 'Request failed';
  let subscriptionExpired = false;
  try {
    const body = ApiErrorBodySchema.safeParse(await res.json());
    if (body.success) {
      code = body.data.error.code;
      message = body.data.error.message;
      subscriptionExpired = body.data.subscriptionExpired === true;
    }
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(kindForStatus(res.status, subscriptionExpired), res.status, code, message);
}

export async function request<S extends z.ZodTypeAny>(
  schema: S,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  opts: RequestOptions = {},
): Promise<z.output<S>> {
  let res = await rawFetch(method, path, opts);
  if (res.status === 401 && opts.auth !== false) {
    if (await refreshSession()) res = await rawFetch(method, path, opts);
    if (res.status === 401) {
      accessToken = null;
      emit('session-expired');
    }
  }
  if (!res.ok) {
    const err = await toApiError(res);
    if (err.kind === 'subscription_expired') emit('subscription-expired');
    throw err;
  }
  const json: unknown = res.status === 204 ? {} : await res.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    // Log the shape problem for developers; never the payload (it may hold personal data).
    console.error(`[api] ${method} ${path} response did not match the contract`, parsed.error.issues.slice(0, 5));
    throw new ApiError('contract', res.status, 'contract_mismatch', 'Unexpected response from the server');
  }
  return parsed.data;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

/** PUTs a file to a signed URL with progress events (fetch has no upload progress). */
export function uploadToSignedUrl(
  url: string,
  file: Blob,
  opts: { method?: 'PUT' | 'POST'; headers?: Record<string, string>; onProgress?: (p: UploadProgress) => void; signal?: AbortSignal } = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isOffline()) return reject(new ApiError('offline', 0, 'offline', 'You are offline'));
    const xhr = new XMLHttpRequest();
    xhr.open(opts.method ?? 'PUT', url);
    Object.entries(opts.headers ?? {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    if (file.type) xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.({ loaded: e.loaded, total: e.total, percent: Math.round((e.loaded / e.total) * 100) });
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new ApiError(kindForStatus(xhr.status), xhr.status, `upload_${xhr.status}`, 'Upload failed'));
    xhr.onerror = () => reject(new ApiError('offline', 0, 'network', 'Upload failed – check your connection'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    opts.signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(file);
  });
}
