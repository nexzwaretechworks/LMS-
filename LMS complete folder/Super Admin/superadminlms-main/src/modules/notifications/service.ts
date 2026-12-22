import { api, seg } from '@/services/apiClient';
import type { Alert, Announcement, AnnouncementInput } from '@/types';

export const listAlerts = () => api.get<Alert[]>('/alerts');
/** Marks one alert as read, or all of them when no ID is given. */
export const markAlertsRead = (id?: string) => api.post<{ ok: true }>('/alerts/read', { id });
export const listAnnouncements = () => api.get<Announcement[]>('/announcements');
export const createAnnouncement = (input: AnnouncementInput) =>
  api.post<Announcement>('/announcements', input);
export const publishAnnouncement = (id: string) =>
  api.post<Announcement>(`/announcements/${seg(id)}/publish`);
