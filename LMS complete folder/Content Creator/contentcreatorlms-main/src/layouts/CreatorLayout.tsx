import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { ErrorState } from '@/components/common/States';
import { SkeletonRows } from '@/components/ui/skeleton';
import { FORBIDDEN_EVENT } from '@/services/http';
import { useAccess } from '@/store/access';
import { useSession } from '@/store/session';

/**
 * Loads the signed-in account's permissions (GET /me/access) before any page renders, and
 * re-reads them when the window regains focus and after any 403. A suspended account is signed out.
 */
function useAccountAccess(signedIn: boolean) {
  const status = useAccess((s) => s.status);
  const error = useAccess((s) => s.error);
  useEffect(() => {
    if (!signedIn) return;
    void useAccess.getState().load();
    const refresh = () => void useAccess.getState().refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener(FORBIDDEN_EVENT, refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener(FORBIDDEN_EVENT, refresh);
    };
  }, [signedIn]);
  useEffect(() => {
    if (status !== 'suspended') return;
    toast.error(error ?? 'Your account is suspended. Contact your Super Admin.');
    useSession.getState().signOut();
  }, [status, error]);
  return { status, error };
}

function AccessGate({ children }: { children: React.ReactNode }) {
  const creator = useSession((s) => s.creator);
  const { status, error } = useAccountAccess(!!creator);
  if (status === 'error') return <ErrorState message={error ?? 'Could not load your permissions.'} onRetry={() => void useAccess.getState().refresh()} className="m-6" />;
  if (status !== 'ready') return <SkeletonRows rows={6} className="p-6" />;
  return <>{children}</>;
}

/** Protected shell. No session → /login (remembering where the user was going). */
export function CreatorLayout() {
  const creator = useSession((s) => s.creator);
  const location = useLocation();
  if (!creator) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <AccessGate>
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only z-[100] rounded bg-primary px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-5 focus:outline-none md:px-7 md:py-7">
          <div key={location.pathname} className="mx-auto w-full max-w-content animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
    </AccessGate>
  );
}

/** Same guard without the admin shell (student preview). */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const creator = useSession((s) => s.creator);
  const location = useLocation();
  if (!creator) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <AccessGate>{children}</AccessGate>;
}
