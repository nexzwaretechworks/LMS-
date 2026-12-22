import { Lock, ShieldX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePermission } from '@/hooks/useCreator';
import { useAccess } from '@/store/access';
import { useCrumbs } from '@/store/chrome';
import { PERMISSION_LABELS, type PermissionKey } from '@/types';
import { cn } from '@/utils/cn';

export const permissionReason = (key: PermissionKey) => `${PERMISSION_LABELS[key]} is not granted for your account. Ask your Super Admin.`;

/**
 * Renders children when the creator has the permission. Otherwise renders `fallback`
 * (typically the same control disabled with a reason). UI-only: real enforcement is a backend task.
 */
export function PermissionGate({ permission, children, fallback }: { permission: PermissionKey; children: ReactNode; fallback?: (reason: string) => ReactNode }) {
  const ok = usePermission(permission);
  if (ok) return <>{children}</>;
  return <>{fallback ? fallback(permissionReason(permission)) : null}</>;
}

export function PermissionBanner({ permission, className }: { permission: PermissionKey; className?: string }) {
  const ok = usePermission(permission);
  if (ok) return null;
  return (
    <div role="status" className={cn('mb-5 flex items-start gap-3 rounded-card border border-line bg-neutral-soft px-4 py-3 text-sm text-neutral', className)}>
      <Lock className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong className="font-semibold text-ink">{PERMISSION_LABELS[permission]} is locked.</strong> Your Super Admin has not granted this permission, so you can look
        but not create or change anything here. Use “Request change” on My Allocation to ask for it.
      </p>
    </div>
  );
}

/** Shown in place of a page the account may not open (also when the URL is typed directly). */
export function AccessDenied({ permissions }: { permissions: PermissionKey[] }) {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Access denied' }]);
  const names = permissions.map((k) => PERMISSION_LABELS[k]).join(' or ');
  return (
    <div role="alert" className="flex flex-col items-center py-20 text-center">
      <ShieldX className="size-14 text-primary" aria-hidden />
      <h1 className="mt-4 font-heading text-2xl font-bold">Access denied</h1>
      <p className="mt-2 max-w-md text-muted">
        This page needs the <strong className="font-semibold text-ink">{names}</strong> permission, which your Super Admin has not granted to your account.
        Use “Request change” on My Allocation to ask for it.
      </p>
      <Link to="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-ctl bg-primary px-4 font-semibold text-white hover:bg-primary-hover">
        Go to the dashboard
      </Link>
    </div>
  );
}

/**
 * Route guard: renders the page only when the account has at least one of `anyOf`.
 * UI-only: the API refuses the same requests on its own.
 */
export function RequirePermission({ anyOf, children }: { anyOf: PermissionKey[]; children: ReactNode }) {
  const ok = useAccess((s) => anyOf.some((k) => s.access?.permissions[k] === true));
  return ok ? <>{children}</> : <AccessDenied permissions={anyOf} />;
}
