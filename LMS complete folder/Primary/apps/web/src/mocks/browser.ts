// Starts the mock API in the browser (VITE_API_MODE=mock). Never bundled in live mode.
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { applyScenario } from './db';
import { updateMockSettings } from './settings';

export async function startMockApi(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  // Test/review switches: ?mock-latency=0, ?mock-offline=1, ?mock-grade-delay=0, ?mock-live-now=1, ?mock-lumi-limit=N, plus scenarios in db.ts.
  if (params.has('mock-latency')) updateMockSettings({ latency: params.get('mock-latency') !== '0' });
  if (params.has('mock-offline')) updateMockSettings({ offline: params.get('mock-offline') === '1' });
  if (params.has('mock-live-now')) updateMockSettings({ liveNow: params.get('mock-live-now') === '1' });
  if (params.has('mock-lumi-limit')) updateMockSettings({ lumiDailyLimit: Number(params.get('mock-lumi-limit')) || 20 });
  if (params.has('mock-fail')) {
    const [path = '', times = '1'] = (params.get('mock-fail') ?? '').split(':');
    updateMockSettings({ failPath: path, failTimes: path ? Number(times) || 1 : 0 });
  }
  if (params.has('mock-grade-delay')) updateMockSettings({ gradeDelaySec: Number(params.get('mock-grade-delay')) || 0 });
  applyScenario(params);
  const worker = setupWorker(...handlers);
  await worker.start({
    quiet: true,
    onUnhandledFrame: 'bypass',
    serviceWorker: { url: '/mock-sw.js' },
  });
}
