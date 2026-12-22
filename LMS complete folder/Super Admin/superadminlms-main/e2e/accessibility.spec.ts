import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openDashboard, test } from './fixtures';

const PAGES = [
  '/dashboard',
  '/schools',
  '/schools?tab=admins',
  '/schools?tab=admins&admin=ALS-SCH-0001-ADM01',
  '/schools?tab=admins&admin=new',
  '/schools?tab=admin-permissions',
  '/schools/new',
  '/schools/ALS-SCH-0001',
  '/schools/ALS-SCH-0001?tab=students',
  '/creators',
  '/creators?tab=permissions',
  '/creators?tab=content',
  '/creators?tab=activity',
  '/creators/ALS-CC-001',
  '/curriculum',
  '/library',
  '/packages',
  '/packages/new',
  '/subscriptions',
  '/gamification',
  '/gamification?tab=xp',
  '/gamification?tab=badges',
  '/assessments',
  '/reports',
  '/users',
  '/notifications',
  '/settings',
  '/settings/security',
  '/settings/branding',
  '/settings/roles',
  '/settings/audit',
];

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('h1, [role=dialog]').first()).toBeVisible();
  await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
}

async function scan(page: Page) {
  await page.waitForTimeout(350); // Let fades finish, or contrast is measured half way.
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return violations.map(
    (v) =>
      `${v.id}: ${v.nodes
        .slice(0, 3)
        .map((n) => `${n.target} ${n.any[0]?.message ?? ''}`)
        .join(' | ')}`,
  );
}

for (const [name, width, height] of [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
] as const) {
  test(`no WCAG A or AA problems found by axe on ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
    expect.soft(await scan(page), '/login').toEqual([]);
    await openDashboard(page);
    for (const path of PAGES) {
      await open(page, path);
      expect.soft(await scan(page), path).toEqual([]);
    }
  });
}

test('dialogs pass axe, keep focus inside and close with Escape', async ({ page }) => {
  await openDashboard(page);
  for (const [path, button] of [
    ['/packages', 'Assign to school: Primary Explorer'],
    ['/library', /Fractions: Visual Models/],
    ['/curriculum', 'Add subject'],
    ['/gamification', /Preview/],
  ] as const) {
    await open(page, path);
    const trigger = page.getByRole('main').getByRole('button', { name: button }).first();
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect.soft(await scan(page), `${path} dialog`).toEqual([]);
    for (let i = 0; i < 15; i++) await page.keyboard.press('Tab');
    expect(await dialog.evaluate((d) => d.contains(document.activeElement)), path).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger, path).toBeFocused();
  }
});

test.describe('touch screens', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  // Switches look 24 px high; their ::after area makes the target 44 px.
  test('buttons and fields are at least 44 px high', async ({ page }) => {
    test.setTimeout(120_000);
    await openDashboard(page);
    for (const path of PAGES) {
      await open(page, path);
      const small = await page
        .locator(
          'button:visible:not([role=switch]), select:visible, input:visible:not([type=checkbox]):not([type=file]):not([type=color])',
        )
        .evaluateAll((els) =>
          els
            .filter(
              (e) =>
                e.getBoundingClientRect().height < 43.5 &&
                !e.closest('.sr-only') &&
                e.getBoundingClientRect().width > 2,
            )
            .map(
              (e) =>
                `${e.tagName} ${e.getAttribute('aria-label') ?? e.textContent} ${e.getBoundingClientRect().height}`,
            ),
        );
      expect.soft([...new Set(small)], path).toEqual([]);
    }
  });
});

test('the collapsed tablet sidebar names its links and marks the current one', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await openDashboard(page);
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'School Management' });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await link.hover();
  await expect(page.getByRole('tooltip')).toHaveText('School Management');
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
});
