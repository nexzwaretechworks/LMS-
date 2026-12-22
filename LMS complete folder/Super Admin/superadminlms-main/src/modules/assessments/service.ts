import { api } from '@/services/apiClient';
import type { AssessmentsData, ExamSettings } from '@/types';

export const getAssessments = () => api.get<AssessmentsData>('/assessments');
export const saveExamSettings = (settings: ExamSettings) =>
  api.put<ExamSettings>('/assessments/settings', settings);
