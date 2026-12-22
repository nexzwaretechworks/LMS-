import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configureApi } from '@als/api-client';
import { API_BASE_URL, API_MODE } from './app/env';
import { App } from './app/App';
import { listenForInstallPrompt } from './app/install';

async function start() {
  listenForInstallPrompt();
  configureApi({ baseUrl: API_MODE === 'live' ? API_BASE_URL : '' });
  if (import.meta.env.VITE_API_MODE !== 'live') {
    // Dynamic import keeps the whole mock layer out of the live bundle.
    const { startMockApi } = await import('./mocks/browser');
    await startMockApi();
  } else if ('serviceWorker' in navigator) {
    // PWA service worker (app shell only). Not registered in mock mode: MSW needs the same scope.
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({ immediate: true });
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
