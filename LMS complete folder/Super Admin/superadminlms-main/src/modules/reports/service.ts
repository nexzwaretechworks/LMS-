import { api } from '@/services/apiClient';
import type { Report, ReportFilters, ReportTab } from '@/types';

export const getReport = (tab: ReportTab, f: ReportFilters) =>
  api.get<Report>(`/reports/${tab}`, {
    range: f.range,
    board: f.board,
    class: f.classNo,
    subject: f.subject,
    status: f.status,
  });
