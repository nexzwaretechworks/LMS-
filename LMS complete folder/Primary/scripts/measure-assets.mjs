// Measures the largest CSS-pixel box each asset is displayed in, across every screen and viewport
// of the ORIGINAL demo, plus a few interaction states that swap images. Writes docs/asset-display-sizes.json.
import http from 'node:http';
import fs from 'node:fs';
import handler from 'serve-handler';
import { chromium } from '@playwright/test';
import { SCREENS, VIEWPORTS } from './screens.mjs';

const ORIGINAL = process.argv[2];
const server = http.createServer((req, res) => handler(req, res, { public: ORIGINAL }));
await new Promise((r) => server.listen(4598, r));
const NO_FIT = `(() => { const o = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (t, ...a) {
    if (t && t.classList && t.classList.contains('main-dashboard-panel')) throw new Error('fit-frame disabled');
    return o.call(this, t, ...a); }; })();`;

const extra = [
  // badge detail pages for every badge (uses *_lg.png variants)
  ...['quick-learner', 'quiz-master', 'task-completer', 'class-star', 'streak-7', 'subject-expert', 'top-performer', 'learning-legend']
    .map((b) => `switchView('achievements'); avShowBadge('${b}')`),
  "switchView('achievements'); avViewCert(0)",
];

const sizes = {};
const collect = () => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (el.tagName === 'IMG' && el.currentSrc && !el.currentSrc.startsWith('data:')) out.push([el.currentSrc, r.width, r.height]);
    const bg = getComputedStyle(el).backgroundImage;
    for (const m of bg.matchAll(/url\("([^"]+)"\)/g)) out.push([m[1], el.tagName === 'BODY' ? innerWidth : r.width, r.height]);
  }
  return out;
};
const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await ctx.addInitScript(NO_FIT);
  const page = await ctx.newPage();
  page.on('pageerror', () => {});
  await page.goto('http://localhost:4598/index.html', { waitUntil: 'networkidle' });
  for (const script of [...SCREENS.map((s) => s.orig), ...extra]) {
    await page.evaluate(script);
    await page.waitForTimeout(60);
    for (const [src, w, h] of await page.evaluate(collect)) {
      const rel = decodeURIComponent(new URL(src).pathname).replace(/^\//, '');
      const cur = sizes[rel] ?? [0, 0];
      sizes[rel] = [Math.max(cur[0], Math.ceil(w)), Math.max(cur[1], Math.ceil(h))];
    }
  }
  await ctx.close();
}
await browser.close();
server.close();
fs.writeFileSync('docs/asset-display-sizes.json', JSON.stringify(sizes, null, 1));
console.log('measured', Object.keys(sizes).length, 'assets');
