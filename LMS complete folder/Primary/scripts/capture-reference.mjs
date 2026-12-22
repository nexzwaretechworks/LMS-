// Captures reference screenshots of the ORIGINAL demo (read-only; it is served, never modified).
// Usage: node scripts/capture-reference.mjs [path-to-original]
// Output:
//   tests/visual/reference/<viewport>/<screen>.png         full page, zoom-to-fit hack disabled (parity baseline)
//   tests/visual/reference/original-zoom/<viewport>/<screen>.png  viewport only, exactly as the demo ships
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import handler from 'serve-handler';
import { chromium } from '@playwright/test';
import { SCREENS, VIEWPORTS } from './screens.mjs';

const ORIGINAL =
  process.argv[2] ??
  path.resolve(process.cwd(), '../primaryschoollms-main (1)/primaryschoollms-main');
const OUT = path.resolve('tests/visual/reference');
if (!fs.existsSync(path.join(ORIGINAL, 'index.html'))) {
  console.error('Original demo not found at', ORIGINAL);
  process.exit(1);
}

const server = http.createServer((req, res) => handler(req, res, { public: ORIGINAL }));
await new Promise((r) => server.listen(4599, r));

// Deterministic Math.random (quiz option shuffles) and a frozen clock.
const SEED = `(() => { let s = 42; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();`;
// Stops the original fit-to-frame IIFE: its DOMContentLoaded handler throws on its first observe().
const NO_FIT = `(() => { const o = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (t, ...a) {
    if (t && t.classList && t.classList.contains('main-dashboard-panel')) throw new Error('fit-frame disabled');
    return o.call(this, t, ...a);
  }; })();`;

const browser = await chromium.launch();
let count = 0;
for (const mode of ['baseline', 'original-zoom']) {
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' });
    await ctx.addInitScript(SEED);
    if (mode === 'baseline') await ctx.addInitScript(NO_FIT);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => {
      if (!String(e).includes('fit-frame disabled')) console.warn(`[${vp.name}] page error:`, e.message);
    });
    const dir = mode === 'baseline' ? path.join(OUT, vp.name) : path.join(OUT, 'original-zoom', vp.name);
    fs.mkdirSync(dir, { recursive: true });
    for (const s of SCREENS) {
      await page.goto('http://localhost:4599/index.html', { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(s.orig);
      await page.waitForTimeout(350);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: path.join(dir, `${s.id}.png`),
        fullPage: mode === 'baseline',
        animations: 'disabled',
      });
      count++;
    }
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(`Captured ${count} screenshots into ${OUT}`);
