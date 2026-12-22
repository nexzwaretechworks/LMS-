import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiError, configureApi, hasAccessToken, kindForStatus, onApiEvent, setAccessToken, ChangePasswordRequestSchema, PortfolioSchema, ProgressReportSchema } from '@als/api-client';
import { request } from '../../packages/api-client/src/client';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('kindForStatus: the error contract the screens switch on', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [402, 'subscription_expired'],
    [423, 'subscription_expired'],
    [429, 'rate_limited'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'invalid'],
    [500, 'server'],
    [503, 'server'],
  ] as const)('%i → %s', (status, kind) => expect(kindForStatus(status)).toBe(kind));
  it('subscriptionExpired flag wins over the status', () => expect(kindForStatus(403, true)).toBe('subscription_expired'));
  it('only server and offline errors are retried automatically', () => {
    expect(new ApiError('server', 500, 'x', 'x').retryable).toBe(true);
    expect(new ApiError('offline', 0, 'x', 'x').retryable).toBe(true);
    expect(new ApiError('forbidden', 403, 'x', 'x').retryable).toBe(false);
  });
});

describe('request()', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    configureApi({ baseUrl: '' });
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    setAccessToken('secret-token');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
  });

  it('sends the bearer token and validates the response with the schema', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { n: 1 }));
    await expect(request(z.object({ n: z.number() }), 'GET', '/api/x')).resolves.toEqual({ n: 1 });
    const headers = new Headers(fetchMock.mock.calls[0]![1]!.headers);
    expect(headers.get('Authorization')).toBe('Bearer secret-token');
  });

  it('a response that breaks the contract is a "contract" error, and the payload is not logged', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(json(200, { n: 'not-a-number', secretName: 'Aarav' }));
    await expect(request(z.object({ n: z.number() }), 'GET', '/api/x')).rejects.toMatchObject({ kind: 'contract' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('Aarav');
    log.mockRestore();
  });

  it('401 → one refresh; if that fails the token is dropped and session-expired is emitted', async () => {
    const events: string[] = [];
    const off = onApiEvent((e) => events.push(e));
    fetchMock.mockResolvedValueOnce(json(401, { error: { code: 'unauthorized', message: 'x' } })); // the call
    fetchMock.mockResolvedValueOnce(json(401, { error: { code: 'no_session', message: 'x' } })); // refresh
    await expect(request(z.object({}), 'GET', '/api/x')).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(fetchMock.mock.calls[1]![0]).toContain('/api/auth/refresh');
    expect(hasAccessToken()).toBe(false);
    expect(events).toContain('session-expired');
    off();
  });

  it('401 → refresh succeeds → the call is retried once with the new token', async () => {
    fetchMock.mockResolvedValueOnce(json(401, {}));
    fetchMock.mockResolvedValueOnce(json(200, { token: 'fresh' }));
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await expect(request(z.object({ ok: z.boolean() }), 'GET', '/api/x')).resolves.toEqual({ ok: true });
    expect(new Headers(fetchMock.mock.calls[2]![1]!.headers).get('Authorization')).toBe('Bearer fresh');
  });

  it('subscriptionExpired in an error body → subscription_expired + event', async () => {
    const events: string[] = [];
    const off = onApiEvent((e) => events.push(e));
    fetchMock.mockResolvedValueOnce(json(403, { error: { code: 'expired', message: 'Plan ended' }, subscriptionExpired: true }));
    await expect(request(z.object({}), 'GET', '/api/x')).rejects.toMatchObject({ kind: 'subscription_expired', message: 'Plan ended' });
    expect(events).toContain('subscription-expired');
    off();
  });

  it('a network failure is "offline"', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(request(z.object({}), 'GET', '/api/x')).rejects.toMatchObject({ kind: 'offline' });
  });
});

describe('schemas', () => {
  it('password rules: 8+ characters, a letter and a number, confirmed, not the old one', () => {
    const ok = { currentPassword: 'Learn@123', newPassword: 'Rainbow2026', confirmPassword: 'Rainbow2026' };
    expect(ChangePasswordRequestSchema.safeParse(ok).success).toBe(true);
    expect(ChangePasswordRequestSchema.safeParse({ ...ok, newPassword: 'short1', confirmPassword: 'short1' }).success).toBe(false);
    expect(ChangePasswordRequestSchema.safeParse({ ...ok, newPassword: 'nonumbers', confirmPassword: 'nonumbers' }).success).toBe(false);
    expect(ChangePasswordRequestSchema.safeParse({ ...ok, confirmPassword: 'Different1' }).success).toBe(false);
    expect(ChangePasswordRequestSchema.safeParse({ ...ok, newPassword: 'Learn@123', confirmPassword: 'Learn@123' }).success).toBe(false);
  });
  it('report scores may be null (nothing marked) but never out of range', () => {
    const base = { period: 'weekly', subjectScores: [{ subjectId: 's', name: 'Maths', theme: 'maths', percent: null }], overallScore: null, changeVsLastPeriod: null };
    expect(ProgressReportSchema.safeParse(base).success).toBe(true);
    expect(ProgressReportSchema.safeParse({ ...base, overallScore: 140 }).success).toBe(false);
    expect(ProgressReportSchema.safeParse({ ...base, period: 'yearly' }).success).toBe(false);
  });
  it('portfolio items must say which class they were done in', () => {
    const lesson = { lessonId: 'l', title: 't', subjectName: 's', completedAt: '2026-11-20T10:00:00.000Z' };
    expect(PortfolioSchema.safeParse({ completedLessons: [lesson], submissions: [], certificates: [] }).success).toBe(false);
    expect(PortfolioSchema.safeParse({ completedLessons: [{ ...lesson, grade: 3 }], submissions: [], certificates: [] }).success).toBe(true);
  });
});
