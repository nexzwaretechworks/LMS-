import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

const R = '/student/primary';
const PAGES = [
  '',
  '/learning',
  '/learning/maths/addition',
  '/lesson/addition-1/theory',
  '/quizzes',
  '/quizzes/addition-chapter',
  '/exams',
  '/assignments',
  '/live',
  '/progress/overall',
  '/progress/report',
  '/achievements',
  '/achievements/leaderboard',
  '/ask-lumi',
  '/ask-lumi/chat/conv-1',
  '/notifications',
  '/profile',
  '/portfolio',
];

async function ready(page: Page) {
  await expect(page.locator('#main-content')).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
}

test('every screen: one h1, images have alt text, controls have names', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, 'aarav');
  for (const p of PAGES) {
    await page.goto(R + p);
    await ready(page);
    await expect(page.locator('h1'), `${p}: exactly one h1`).toHaveCount(1);
    const noAlt = await page.locator('img:not([alt])').count();
    expect(noAlt, `${p}: images without alt`).toBe(0);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll('button, a[href], [role="switch"], [role="tab"], input, select, textarea')]
        .filter((el) => {
          const e = el as HTMLElement;
          if (e.closest('[data-mock-panel]') || e.offsetParent === null) return false;
          const label = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent?.trim() || e.getAttribute('title');
          const labelled = e.id && document.querySelector(`label[for="${e.id}"]`);
          return !label && !labelled && !e.closest('label');
        })
        .map((e) => e.outerHTML.slice(0, 80)),
    );
    expect(unnamed, `${p}: controls without an accessible name`).toEqual([]);
  }
});

test('200% browser zoom (C13): no sideways scrolling, text is not shrunk', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, 'aarav');
  // A 1440×900 laptop at 200% zoom lays out like a 720×450 CSS-pixel window.
  await page.setViewportSize({ width: 720, height: 450 });
  for (const p of ['', '/learning', '/quizzes', '/assignments', '/progress/report', '/achievements/leaderboard', '/ask-lumi/chat', '/profile']) {
    await page.goto(R + p);
    await ready(page);
    const { scroll, width, zoom, rootFont } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: window.innerWidth,
      zoom: getComputedStyle(document.body).zoom,
      rootFont: parseFloat(getComputedStyle(document.documentElement).fontSize),
    }));
    expect(scroll, `${p}: page wider than the window`).toBeLessThanOrEqual(width + 1);
    expect(zoom === '' || zoom === '1' || zoom === 'normal', `${p}: CSS zoom is ${zoom}`).toBe(true);
    expect(rootFont, `${p}: root font size`).toBeGreaterThanOrEqual(16);
  }
});

test('keyboard: skip link reaches the main content; switches work with Space', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/profile`);
  await ready(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
  const sound = page.getByRole('switch', { name: 'Sound effects' });
  await sound.focus();
  await page.keyboard.press('Space');
  await expect(sound).toHaveAttribute('aria-checked', 'true');
});

test('text size setting makes the text bigger everywhere', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/progress/overall`);
  await ready(page);
  const size = () => page.locator('h1').evaluate((h) => parseFloat(getComputedStyle(h).fontSize));
  const before = await size();
  await page.goto(`${R}/profile`);
  await page.getByRole('radio', { name: 'Extra large' }).click();
  await page.goto(`${R}/progress/overall`);
  await ready(page);
  expect(await size()).toBeGreaterThan(before);
});
