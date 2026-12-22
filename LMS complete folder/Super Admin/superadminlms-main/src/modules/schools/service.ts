import { api, seg } from '@/services/apiClient';
import type {
  AdminInput,
  CreateSchoolInput,
  CreateSchoolResult,
  SchoolAdminView,
  SchoolDetail,
  SchoolInput,
  SchoolView,
} from '@/types';

export const listSchools = () => api.get<SchoolView[]>('/schools');
export const getSchool = (id: string) => api.get<SchoolDetail>(`/schools/${seg(id)}`);
export const getNextSchoolIds = () => api.get<{ schoolId: string; adminId: string }>('/schools/next-id');
export const createSchool = (input: CreateSchoolInput) => api.post<CreateSchoolResult>('/schools', input);
export const updateSchool = (id: string, input: SchoolInput) =>
  api.put<SchoolView>(`/schools/${seg(id)}`, input);
export const suspendSchool = (id: string) => api.post<SchoolView>(`/schools/${seg(id)}/suspend`);
export const reactivateSchool = (id: string) => api.post<SchoolView>(`/schools/${seg(id)}/reactivate`);
export const completeSetup = (id: string) => api.post<SchoolView>(`/schools/${seg(id)}/complete-setup`);
export const listSchoolAdmins = () => api.get<SchoolAdminView[]>('/school-admins');
export const addSchoolAdmin = (schoolId: string, input: AdminInput) =>
  api.post<{ id: string; temporaryPassword: string }>(`/schools/${seg(schoolId)}/admins`, input);
