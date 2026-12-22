import { lazy, Suspense, useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { createQueryClient, onApiEvent } from '@als/api-client';
import { router } from './router';
import { useSession } from './session';
import { OfflineBanner } from './OfflineBanner';

const queryClient = createQueryClient();
// Statically replaced at build time, so live builds contain no mock code at all.
const MockPanel = import.meta.env.VITE_API_MODE === 'live' ? null : lazy(() => import('./MockPanel').then((m) => ({ default: m.MockPanel })));

export function App() {
  const boot = useSession((s) => s.boot);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    void boot().finally(() => setBooted(true));
    return onApiEvent((e) => {
      if (e === 'session-expired') {
        queryClient.clear();
        useSession.getState().signedOut('expired');
      } else if (e === 'subscription-expired') {
        void useSession.getState().loadMe().catch(() => undefined);
      }
    });
  }, [boot]);

  if (!booted) return <div className="als-boot" role="status" aria-live="polite">Loading ALS…</div>;
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <OfflineBanner />
      {MockPanel && (
        <Suspense fallback={null}>
          <MockPanel />
        </Suspense>
      )}
    </QueryClientProvider>
  );
}

export { queryClient };
