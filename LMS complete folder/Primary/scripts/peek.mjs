// Dev helper: log in as a mock student and screenshot routes. Usage: node scripts/peek.mjs <outDir> <route> [route...]
// Env: PEEK_USER=ALS001/S1001/Learn@123  PEEK_W=1440 PEEK_H=900  PEEK_BASE=http://localhost:5173
import { chromium } from 'playwright';
const [outDir, ...routes] = process.argv.slice(2);
const base = process.env.PEEK_BASE ?? 'http://localhost:5173';
const [school, user, pass] = (process.env.PEEK_USER ?? 'ALS001/S1001/Learn@123').split('/');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +(process.env.PEEK_W ?? 1440), height: +(process.env.PEEK_H ?? 900) }, timezoneId: 'Asia/Kolkata' });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(`${base}/login?mock-latency=0&mock-reset=1`);
await page.getByLabel('School ID').fill(school);
await page.getByLabel('Student ID').fill(user);
await page.getByLabel('Password').fill(pass);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 }).catch(() => logs.push('login did not navigate'));
console.log('after login:', page.url());
for (const r of routes) {
  await page.goto(base + r);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  const name = r.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'root';
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: process.env.PEEK_FULL === '1' });
  console.log('shot', r, '->', page.url());
}
console.log(logs.slice(0, 30).join('\n'));
await browser.close();
