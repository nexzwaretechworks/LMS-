import { api } from '@/services/apiClient';
import type { Settings, SuperAdmin } from '@/types';

type DeepPartial<T> = { [K in keyof T]?: Partial<T[K]> };

export const getSettings = () => api.get<Settings>('/settings');
export const saveSettings = (changes: DeepPartial<Settings>) => api.patch<Settings>('/settings', changes);
export const saveProfile = (input: Pick<SuperAdmin, 'name' | 'email' | 'mobile' | 'photoName'>) =>
  api.put<SuperAdmin>('/me', input);
export const changePassword = (current: string, password: string) =>
  api.put<{ ok: true }>('/me/password', { current, password });
export const resetDemoData = () => api.post<SuperAdmin>('/demo/reset');
