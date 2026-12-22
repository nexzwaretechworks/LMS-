import type { SearchResult } from '@/types';
import { api } from './apiClient';

export const searchRecords = (q: string) => api.get<SearchResult[]>('/search', { q });
