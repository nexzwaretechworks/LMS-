import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SettingsProvider } from '@/hooks/useSettings';
import { routes } from '@/routes/routes';
import './index.css';

const root = createRoot(document.getElementById('root')!);

async function startMocks() {
  if (import.meta.env.VITE_USE_MOCKS === 'false') return;
  const { worker } = await import('@/mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
}

startMocks().then(
  () => {
    const router = createBrowserRouter(routes);
    root.render(
      <StrictMode>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={200}>
            <SettingsProvider>
              <RouterProvider
                router={router}
                future={{ v7_startTransition: true }}
                fallbackElement={<p className="p-8 text-muted">Loading…</p>}
              />
            </SettingsProvider>
            <Toaster />
          </TooltipProvider>
        </MotionConfig>
      </StrictMode>,
    );
  },
  () =>
    root.render(
      <main className="mx-auto max-w-lg p-8">
        <h1 className="mb-2 text-2xl">The demo data service could not start</h1>
        <p className="text-muted">
          This demo uses a browser service worker. Open it on localhost or over HTTPS, outside a private
          window, then reload the page.
        </p>
      </main>,
    ),
);
