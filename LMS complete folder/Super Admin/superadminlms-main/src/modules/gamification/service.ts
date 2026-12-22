import { api } from '@/services/apiClient';
import type { Gamification } from '@/types';

export const getGamification = () => api.get<Gamification>('/gamification');
export const saveGamification = (changes: Partial<Gamification>) =>
  api.patch<Gamification>('/gamification', changes);
