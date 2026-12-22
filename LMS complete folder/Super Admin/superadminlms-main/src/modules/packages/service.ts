import { api, seg } from '@/services/apiClient';
import type { Package, PackageInput, PackageView } from '@/types';

type Save = PackageInput & { status: Package['status'] };

export const listPackages = () => api.get<PackageView[]>('/packages');
export const getPackage = (id: string) => api.get<PackageView>(`/packages/${seg(id)}`);
export const createPackage = (input: Save) => api.post<PackageView>('/packages', input);
export const updatePackage = (id: string, input: Save) => api.put<PackageView>(`/packages/${seg(id)}`, input);
