import { api, seg } from '@/services/apiClient';
import type { SubscriptionView } from '@/types';

export interface AssignInput {
  schoolId: string;
  packageIds: string[];
  seatLimit: number;
  /** add keeps the packages the school already has, replace swaps them. */
  mode: 'add' | 'replace';
}

export const listSubscriptions = () => api.get<SubscriptionView[]>('/subscriptions');
export const assignPackages = (input: AssignInput) =>
  api.post<SubscriptionView>('/subscriptions/assign', input);
export const renewSubscription = (id: string, endsAt: string) =>
  api.post<SubscriptionView>(`/subscriptions/${seg(id)}/renew`, { endsAt });
export const setSeatLimit = (id: string, seatLimit: number) =>
  api.post<SubscriptionView>(`/subscriptions/${seg(id)}/limit`, { seatLimit });
export const setSuspension = (id: string, suspended: boolean) =>
  api.post<SubscriptionView>(`/subscriptions/${seg(id)}/suspension`, { suspended });
