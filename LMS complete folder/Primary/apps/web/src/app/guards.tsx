import { useEffect, useRef, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { bandForGrade, studentHomePath, type Band } from '@als/shared-types';
import { useSession } from './session';
import { SubscriptionExpiredPage, NoAccessPage, UnreachablePage } from '@/modules/auth/BlockedPages';

/**
 * Requires a session. There is no login page: when the session has ended, the app signs in again
 * with the default account (see session.ts). Also enforces the first-login password change and the expired-subscription screen.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status, me, boot } = useSession();
  const loc = useLocation();
  const tried = useRef(false);
  useEffect(() => {
    if (status === 'anonymous' && !tried.current) {
      tried.current = true;
      void boot();
    }
    if (status === 'authenticated') tried.current = false;
  }, [status, boot]);
  if (status === 'unreachable') return <UnreachablePage />;
  if (status !== 'authenticated' || !me) {
    const failed = status === 'anonymous' && tried.current;
    return <div className="als-boot" role="status" aria-live="polite">{failed ? 'Could not open the dashboard. Please reload the page.' : 'Loading ALS…'}</div>;
  }
  if (me.mustChangePassword && loc.pathname !== '/change-password') return <Navigate to="/change-password" replace />;
  if (me.subscriptionExpired) return <SubscriptionExpiredPage />;
  return <>{children}</>;
}

/** The UI is not security: this only routes students to the right portal. The API enforces access. */
export function RequireStudentBand({ band, children }: { band: Band; children: ReactNode }) {
  const me = useSession((s) => s.me)!;
  if (me.role !== 'student') return <NoAccessPage />;
  if (bandForGrade(me.enrolledGrade) !== band) return <Navigate to={studentHomePath(me.enrolledGrade)} replace />;
  return <>{children}</>;
}
