/**
 * Content API client for the future centralized backend. Base URL and auth come from the caller;
 * paths come from CONTENT_ENDPOINTS. Nothing here runs until an app is in 'api' mode.
 */
import { CONTENT_ENDPOINTS as E } from './endpoints';
import type { Course, CreateCourseInput, PublishedCourse, PublishedCourseQuery, SubmitCourseInput, UpdateCourseInput } from './models';

export class ContentApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ContentApiError';
    this.status = status;
    this.details = details;
  }
}

export interface ContentApiOptions {
  /** API base URL, e.g. from resolveApiConfig(). */
  baseUrl: string;
  /** Extra headers per request, e.g. { Authorization: 'Bearer …' }. */
  headers?: () => Record<string, string>;
  /** Defaults to 'include' (cookie sessions on the shared backend). */
  credentials?: RequestCredentials;
  /** Injectable for tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export function createContentApi(opts: ContentApiOptions) {
  const base = opts.baseUrl.replace(/\/+$/, '');
  const doFetch = opts.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers?.() ?? {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
      res = await doFetch(`${base}${path}`, {
        method, headers, credentials: opts.credentials ?? 'include',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ContentApiError(0, 'Could not reach the server. Check your connection and retry.');
    }
    const data = (await res.json().catch(() => ({}))) as { message?: string; details?: unknown };
    if (!res.ok) throw new ContentApiError(res.status, data.message ?? `Request failed (${res.status}).`, data.details);
    return data as T;
  }

  return {
    request,
    /** Content Creator side. */
    authoring: {
      listCourses: <T extends Course = Course>() => request<T[]>('GET', E.authoring.listCourses()),
      getCourse: <T extends Course = Course>(id: string) => request<T>('GET', E.authoring.getCourse(id)),
      createCourse: <T extends Course = Course>(input: CreateCourseInput) => request<T>('POST', E.authoring.createCourse(), input),
      updateCourse: <T extends Course = Course>(id: string, patch: UpdateCourseInput) => request<T>('PATCH', E.authoring.updateCourse(id), patch),
      saveDraft: <T extends Course = Course>(id: string, patch: UpdateCourseInput) =>
        request<T>('PATCH', E.authoring.updateCourse(id), { logAction: 'Saved draft', ...patch }),
      duplicateCourse: <T extends Course = Course>(id: string) => request<T>('POST', E.authoring.duplicateCourse(id), {}),
      deleteCourse: (id: string) => request<unknown>('DELETE', E.authoring.deleteCourse(id)),
      newVersion: <T extends Course = Course>(id: string) => request<T>('POST', E.authoring.newVersion(id), {}),
      restoreVersion: <T extends Course = Course>(id: string, version: number) => request<T>('POST', E.authoring.restoreVersion(id), { version }),
      submitCourse: <R = unknown>(id: string, input: SubmitCourseInput) => request<R>('POST', E.authoring.submitCourse(id), input),
      withdrawSubmission: <T extends Course = Course>(id: string) => request<T>('POST', E.authoring.withdrawSubmission(id), {}),
    },
    /** LMS side: published content only. */
    delivery: {
      listPublishedCourses: (q: PublishedCourseQuery) => request<PublishedCourse[]>('GET', E.delivery.listPublishedCourses(q)),
      getPublishedCourse: async (id: string): Promise<PublishedCourse | null> => {
        try { return await request<PublishedCourse>('GET', E.delivery.getPublishedCourse(id)); } catch (e) {
          if (e instanceof ContentApiError && e.status === 404) return null;
          throw e;
        }
      },
    },
  };
}

export type ContentApi = ReturnType<typeof createContentApi>;
