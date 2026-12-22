import { useMemo } from 'react';
import { useAccess } from '@/store/access';
import { useSession } from '@/store/session';
import type { PermissionKey, PublicCreator } from '@/types';

const NONE = {} as Record<PermissionKey, boolean>;

/**
 * The signed-in creator. `permissions` comes from the in-memory access store (GET /me/access),
 * not from the stored session, so it always reflects the last answer from the API.
 */
export function useCreator(): PublicCreator {
  const c = useSession((s) => s.creator);
  const permissions = useAccess((s) => s.access?.permissions ?? NONE);
  const me = useMemo(() => (c ? { ...c, permissions } : null), [c, permissions]);
  if (!me) throw new Error('useCreator used outside an authenticated route');
  return me;
}

export function usePermission(key: PermissionKey): boolean {
  return useAccess((s) => s.access?.permissions[key] === true);
}
