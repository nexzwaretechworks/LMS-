/*
 * School Admin accounts and their permissions. Pages call only these functions; the paths are the
 * contract with the future ALS backend (see README, "Account and permission endpoints").
 */
import { api, seg } from '@/services/apiClient';
import type {
  CreateSchoolAdminInput,
  SchoolAdminDetail,
  SchoolAdminPermissions,
  SchoolAdminView,
  UpdateSchoolAdminInput,
} from '@/types';

export { listSchoolAdmins } from '@/modules/schools/service';

export const getSchoolAdmin = (id: string) => api.get<SchoolAdminDetail>(`/school-admins/${seg(id)}`);
export const getNextAdminId = (schoolId: string) =>
  api.get<{ id: string }>('/school-admins/next-id', { school: schoolId });
export const createSchoolAdmin = (input: CreateSchoolAdminInput) =>
  api.post<{ id: string; temporaryPassword: string }>('/school-admins', input);
export const updateSchoolAdmin = (id: string, input: UpdateSchoolAdminInput) =>
  api.put<SchoolAdminView>(`/school-admins/${seg(id)}`, input);
export const updateAdminPermissions = (id: string, permissions: SchoolAdminPermissions) =>
  api.put<SchoolAdminView>(`/school-admins/${seg(id)}/permissions`, permissions);
