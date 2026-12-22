// First-load size check (budget: 3 MB). Serves apps/web/dist, signs in as the demo student, opens Home at
// 1440×900 with an empty cache and adds up the uncompressed size of every response the page received
// (an upper bound: a real server sends JS/CSS gzip- or brotli-compressed). Responses served through the MSW
// worker are counted too, which CDP transfer sizes would miss.
// The mock layer (MSW worker, fake server, mock media) is reported separately: a live build does not ship it.
// Usage: npm run build && node scripts/size-check.mjs [budgetMB=3]
import http from 'node:http';
import handler from 'serve-handler';
import { chromium } from 'playwright';

const BUDGET = Number(process.argv[2] ?? 3) * 1024 * 1024;
const PORT = 4610;
const server = http.createServer((req, res) =>
  handler(req, res, { public: 'apps/web/dist', rewrites: [{ source: '!(assets|icons|mock-media)/**', destination: '/index.html' }] }),
);
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const sizes = [];
const pending = [];
page.on('response', (res) => {
  pending.push(
    res.body().then(
      (b) => sizes.push({ url: res.url(), bytes: b.length }),
      () => {},
    ),
  );
});

const base = `http://localhost:${PORT}`;
await page.goto(`${base}/login?mock-latency=0&mock-reset=1`);
await page.getByLabel('School ID').fill('ALS001');
await page.getByLabel('Student ID').fill('S1001');
await page.getByLabel('Password').fill('Learn@123');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL(/\/student\/primary$/);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1000);
await Promise.all(pending);

const isMock = (u) => /mockServiceWorker\.js|mock-sw\.js|\/mock-media\/|\/assets\/(browser|db|handlers|seed)-[\w-]+\.js/.test(u);
const isApi = (u) => /\/api\//.test(u);
let app = 0, mock = 0;
const rows = [];
for (const s of sizes) {
  if (!s.url.startsWith(base) || isApi(s.url)) continue;
  if (isMock(s.url)) mock += s.bytes;
  else app += s.bytes;
  rows.push(s);
}
rows.sort((a, b) => b.bytes - a.bytes);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log('Largest first-load files:');
for (const r of rows.slice(0, 12)) console.log(`  ${kb(r.bytes).padStart(10)}  ${r.url.replace(base, '')}${isMock(r.url) ? '  (mock only)' : ''}`);
console.log(`\nApp (what a live build ships): ${kb(app)}  (${(app / 1024 / 1024).toFixed(2)} MB)`);
console.log(`Mock layer (not in a live build): ${kb(mock)}`);
console.log(`Budget: ${(BUDGET / 1024 / 1024).toFixed(1)} MB → ${app <= BUDGET ? 'PASS' : 'FAIL'}`);
await browser.close();
server.close();
process.exit(app <= BUDGET ? 0 : 1);
