import { api } from '@/services/http';
import type { SessionInfo } from '@/types';

export const authService = {
  /**
   * Frontend-only sign-in, used by the login form until a backend is connected.
   * Credentials are not checked: any well-formed email and password opens the demo parent.
   * To connect the backend, call `login` from the login form instead.
   */
  signInLocally: (_email: string, _password: string) => api.post<SessionInfo>('/auth/demo-login'),
  /** Credential-checked sign-in (answered by the mock API). Not called by the login form yet. */
  login: (email: string, password: string) => api.post<SessionInfo>('/auth/login', { email, password }),
  register: (input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    consent: boolean;
  }) => api.post<SessionInfo>('/auth/register', input),
  forgot: (email: string) => api.post<{ ok: true }>('/auth/forgot', { email }),
  logout: () => api.post<{ ok: true }>('/auth/logout'),
};
