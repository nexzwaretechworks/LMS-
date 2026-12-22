import { api, seg } from '@/services/apiClient';
import type { ContentItem } from '@/types';

export const listContent = () => api.get<ContentItem[]>('/content');
export const reviewContent = (id: string, decision: 'approve' | 'request_changes', reason = '') =>
  api.post<ContentItem>(`/content/${seg(id)}/review`, { decision, reason });
