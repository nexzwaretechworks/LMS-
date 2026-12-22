import { useRef, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/store/auth';

/** Sends visitors without a session to the login page and remembers the page they asked for. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const session = useAuth((s) => s.session);
  const location = useLocation();
  const hadSession = useRef(Boolean(session));
  if (!session) {
    // After a logout the next sign-in starts at the dashboard.
    const from = hadSession.current ? undefined : location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <>{children}</>;
}
