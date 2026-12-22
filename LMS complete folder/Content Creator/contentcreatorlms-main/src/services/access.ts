import {
  ACCESS_ENDPOINTS,
  CREATOR_PERMISSION_KEYS,
  readPermissionSet,
  toContentCreatorPermissions,
  type AccessAccountStatus,
  type CreatorAccess,
} from '@als/content';
import type { PermissionKey } from '@/types';
import { api } from './http';

/**
 * Permission service: loads the signed-in account's permissions.
 *
 * GET /me/access answers with the shared `CreatorAccess` shape (see @als/content access.ts):
 * the Super Admin permission keys, which this file maps to this portal's own names.
 * Today the in-browser mock API answers. With VITE_ALS_API_BASE_URL set, the same call goes to
 * the ALS backend, which must enforce every permission on its own endpoints.
 * Nothing here is stored in localStorage or sessionStorage.
 */
export interface LoadedAccess {
  accountId: string;
  status: AccessAccountStatus;
  updatedAt: string;
  permissions: Record<PermissionKey, boolean>;
}

const STATUSES: AccessAccountStatus[] = ['active', 'invited', 'suspended'];

/** Validates an untrusted response. Anything missing or malformed denies access. */
export function parseCreatorAccess(input: unknown): LoadedAccess {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<CreatorAccess>;
  if (raw.role !== 'creator' || typeof raw.accountId !== 'string') throw new Error('The access response is not for a Content Creator account.');
  return {
    accountId: raw.accountId,
    status: STATUSES.includes(raw.status as AccessAccountStatus) ? (raw.status as AccessAccountStatus) : 'suspended',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    permissions: toContentCreatorPermissions(readPermissionSet(CREATOR_PERMISSION_KEYS, raw.permissions)),
  };
}

export const accessService = {
  me: async (): Promise<LoadedAccess> => parseCreatorAccess(await api.get<unknown>(ACCESS_ENDPOINTS.me())),
};
