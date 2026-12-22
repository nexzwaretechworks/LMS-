import { useDb } from '@/mocks/db';
import { api } from '@/services/http';
import { mutation } from '@/services/mutate';
import type { PublicCreator } from '@/types';

/**
 * Frontend-only sign-in, used until backend authentication is connected.
 * It sends no request and checks no credentials: any well-formed email and password opens the studio.
 * The demo data still needs an acting Content Creator, so the session uses the first active one.
 * To connect the backend, call `authService.login` from the login form and use the creator it returns.
 */
export async function signInLocally(_email: string, _password: string): Promise<PublicCreator> {
  const creator = useDb.getState().db.creators.find((c) => c.status === 'Active' && !c.mustChangePassword);
  if (!creator) throw new Error('No active Content Creator in the demo data.');
  const { password: _p, ...rest } = creator;
  return rest;
}

/** Backend calls (currently answered by the mock API). `login` is not called by the login form yet. */
export const authService = {
  login: (role: string, userId: string, password: string) =>
    api.post<{ creator: PublicCreator; mustChangePassword: boolean }>('/auth/login', { role, userId, password }),
  setFirstPassword: (creatorId: string, password: string) => api.post<{ creator: PublicCreator }>('/auth/first-password', { creatorId, password }),
  forgot: (userId: string) => api.post<{ message: string }>('/auth/forgot', { userId }),
  changePassword: (current: string, next: string) => mutation(api.post('/auth/change-password', { current, next })),
};
