/* Account actions shared by schools, creators and user management. */
import type { ManagedRole, Role } from '@/types';
import { api, seg } from './apiClient';

export const setAccountStatus = (role: Role, id: string, status: 'active' | 'suspended') =>
  api.post<{ status: string }>(`/users/${role}/${seg(id)}/status`, { status });

export const resetPassword = (role: Role, id: string) =>
  api.post<{ temporaryPassword: string }>(`/users/${role}/${seg(id)}/reset-password`);

/** Simulated in the demo: nothing is sent. */
export const resendInvitation = (role: ManagedRole, id: string) =>
  api.post<{ ok: true }>(`/users/${role}/${seg(id)}/resend-invite`);
