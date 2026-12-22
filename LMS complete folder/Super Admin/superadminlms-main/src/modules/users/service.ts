import { api } from '@/services/apiClient';
import type { ActivityEntry, UsersData } from '@/types';

export const getUsers = () => api.get<UsersData>('/users');
export const listActivity = () => api.get<ActivityEntry[]>('/activity');
