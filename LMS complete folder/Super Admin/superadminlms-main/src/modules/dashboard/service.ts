import { api } from '@/services/apiClient';
import type { DashboardData, DateRange } from '@/types';

export const getDashboard = (range: DateRange) => api.get<DashboardData>('/dashboard', { range });
