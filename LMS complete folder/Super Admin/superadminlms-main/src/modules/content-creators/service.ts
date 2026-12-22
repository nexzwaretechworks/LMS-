import { api, seg } from '@/services/apiClient';
import type {
  Allocation,
  CreateCreatorInput,
  CreatorDetail,
  CreatorView,
  Permissions,
  UpdateCreatorInput,
} from '@/types';

export const listCreators = () => api.get<CreatorView[]>('/creators');
export const getCreator = (id: string) => api.get<CreatorDetail>(`/creators/${seg(id)}`);
export const getNextCreatorId = () => api.get<{ id: string }>('/creators/next-id');
export const createCreator = (input: CreateCreatorInput) => api.post<CreatorView>('/creators', input);
export const updateCreator = (id: string, input: UpdateCreatorInput) =>
  api.put<CreatorView>(`/creators/${seg(id)}`, input);
export const updateAllocation = (id: string, allocation: Allocation) =>
  api.put<CreatorView>(`/creators/${seg(id)}/allocation`, allocation);
export const updatePermissions = (id: string, permissions: Permissions) =>
  api.put<CreatorView>(`/creators/${seg(id)}/permissions`, permissions);
