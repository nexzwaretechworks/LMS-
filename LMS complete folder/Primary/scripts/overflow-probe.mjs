// Dev helper: list elements that stick out past the viewport (or are clipped by an ancestor) at a phone width.
// Usage: node scripts/overflow-probe.mjs <route> [route...]   Env: PEEK_W=390 PEEK_H=844
import { chromium } from 'playwright';
const routes = process.argv.slice(2);
const base = process.env.PEEK_BASE ?? 'http://localhost:5173';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +(process.env.PEEK_W ?? 390), height: +(process.env.PEEK_H ?? 844) } });
const page = await ctx.newPage();
await page.goto(`${base}/login?mock-latency=0&mock-reset=1`);
await page.getByLabel('School ID').fill('ALS001');
await page.getByLabel('Student ID').fill('S1001');
await page.getByLabel('Password').fill('Learn@123');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'));
for (const r of routes) {
  await page.goto(base + "/student/primary" + r);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const res = [];
    for (const el of document.querySelectorAll('main *')) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      if (b.right > vw + 1) {
        const p = el.parentElement;
        const pb = p.getBoundingClientRect();
        if (pb.right > vw + 1) continue; // report only the outermost offender
        res.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(b.right)} w=${Math.round(b.width)} display=${getComputedStyle(el).display} parentDisp=${getComputedStyle(p).display} gtc=${getComputedStyle(p).gridTemplateColumns}`);
      }
    }
    return { vw, res: res.slice(0, 12) };
  });
  console.log("\n##", r, page.url(), await page.locator("h1").first().textContent().catch(()=>"?"), "vw", out.vw); out.res.forEach((x) => console.log('  ', x));
}
await browser.close();
