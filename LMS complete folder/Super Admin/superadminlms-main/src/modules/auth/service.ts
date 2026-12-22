import { api } from '@/services/apiClient';
import { readDb } from '@/store/demoDb';
import type { LoginResult, Session } from '@/types';

/**
 * Frontend-only sign-in, used until backend authentication is connected.
 * It sends no request and checks no credentials: any well-formed email and password opens the console.
 * The demo data still needs an acting Super Admin, so the session uses the first active one.
 * To connect the backend, call `login` below from the login form and use the session it returns.
 */
export async function signInLocally(_email: string, _password: string): Promise<Session> {
  const user = readDb().superAdmins.find((a) => a.status === 'active');
  if (!user) throw new Error('No active Super Admin in the demo data.');
  return { token: `demo.${user.id}`, user, signedInAt: new Date().toISOString() };
}

/** Backend sign-in (currently answered by the mock API). Not called by the login form yet. */
export const login = (userId: string, password: string) =>
  api.post<LoginResult>('/auth/login', { userId, password });
export const setFirstPassword = (ticket: string, password: string) =>
  api.post<Session>('/auth/first-password', { ticket, password });
export const requestRecovery = (userId: string) =>
  api.post<{ ok: true }>('/auth/forgot-password', { userId });
