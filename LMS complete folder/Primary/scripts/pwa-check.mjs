// PWA check on a live-mode build: the service worker installs, the manifest and its icons load,
// and nothing from /api or the mock layer is cached.
// Usage: (cd apps/web && VITE_API_MODE=live npx vite build --outDir <dir>) && node scripts/pwa-check.mjs <dir>
import http from 'node:http';
import handler from 'serve-handler';
import { chromium } from 'playwright';

const dir = process.argv[2];
if (!dir) throw new Error('Pass the live build folder.');
const PORT = 4611;
const server = http.createServer((req, res) => {
  // Stand-in backend: every API call says "not signed in", like a real server with no session cookie.
  if (req.url.startsWith('/api/')) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: { code: 'unauthorized', message: 'No session.' } }));
  }
  return handler(req, res, { public: dir, rewrites: [{ source: '!(assets|icons)/**', destination: '/index.html' }] });
});
await new Promise((r) => server.listen(PORT, r));
const base = `http://localhost:${PORT}`;
const browser = await chromium.launch();
const page = await browser.newPage();
const fails = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) fails.push(msg);
};

await page.goto(`${base}/login`);
await page.getByRole('heading', { name: 'Welcome back!' }).waitFor();
const sw = await page.evaluate(async () => {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 10000))]);
  return reg ? { scope: reg.scope, active: !!reg.active, script: reg.active?.scriptURL } : null;
});
check(!!sw?.active, `service worker active (${sw?.script ?? 'none'})`);

const manifest = await page.evaluate(async () => {
  const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
  return href ? (await fetch(href)).json() : null;
});
check(manifest?.display === 'standalone' && !!manifest?.start_url, 'manifest: standalone with start_url');
for (const i of manifest?.icons ?? []) {
  const res = await page.request.get(`${base}${i.src}`);
  check(res.ok() && (res.headers()['content-type'] ?? '').includes('png'), `icon ${i.src} (${i.sizes}, ${i.purpose})`);
}
check((manifest?.icons ?? []).some((i) => i.purpose === 'maskable'), 'has a maskable icon');

// Reload under the service worker, then look at every cached URL.
await page.reload();
await page.getByRole('heading', { name: 'Welcome back!' }).waitFor();
const cached = await page.evaluate(async () => {
  const out = [];
  for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) out.push(req.url);
  return out;
});
check(cached.length > 0, `app shell precached (${cached.length} entries)`);
const bad = cached.filter((u) => /\/api\/|mock|\/uploads?\//i.test(u));
check(bad.length === 0, `no API responses, private media or mock files cached${bad.length ? `: ${bad.slice(0, 3).join(', ')}` : ''}`);

// Offline: the shell still opens from the cache.
await page.context().setOffline(true);
await page.reload();
const shell = await page.getByRole('heading', { name: /Welcome back!|You're offline/ }).isVisible({ timeout: 10000 }).catch(() => false);
check(shell, 'app shell opens offline');
await page.context().setOffline(false);

await browser.close();
server.close();
console.log(fails.length ? `\n${fails.length} check(s) failed` : '\nAll PWA checks passed');
process.exit(fails.length ? 1 : 0);
