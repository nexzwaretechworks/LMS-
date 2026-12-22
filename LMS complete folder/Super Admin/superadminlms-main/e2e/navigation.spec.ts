import { expect, openDashboard, test } from './fixtures';

const PAGES = [
  '/dashboard',
  '/schools',
  '/schools?tab=admins',
  '/schools?tab=admins&admin=ALS-SCH-0001-ADM01',
  '/schools?tab=admin-permissions',
  '/schools/new',
  '/schools/ALS-SCH-0001',
  '/creators',
  '/creators?tab=permissions',
  '/creators?tab=content',
  '/creators?tab=activity',
  '/creators/new',
  '/creators/ALS-CC-001',
  '/curriculum',
  '/library',
  '/packages',
  '/packages/new',
  '/subscriptions',
  '/gamification',
  '/assessments',
  '/reports',
  '/users',
  '/notifications',
  '/settings',
  '/settings/security',
  '/settings/branding',
  '/settings/academic',
  '/settings/notifications',
  '/settings/roles',
  '/settings/audit',
  '/settings/integrations',
  '/settings/reset',
];

test('every link on every page opens a real page', async ({ page }) => {
  test.setTimeout(300_000);
  await openDashboard(page);
  const seen = new Set<string>();
  const queue = [...PAGES];
  while (queue.length) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    await page.goto(path);
    await expect(page.locator('h1').first(), path).toBeVisible();
    await expect(page.locator('[aria-busy=true]'), path).toHaveCount(0);
    await expect(page.getByText(/page not found|something went wrong|could not load/i), path).toHaveCount(0);
    const links = await page
      .locator('a[href^="/"]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    queue.push(...links.filter((l) => !seen.has(l)));
  }
  expect(seen.size).toBeGreaterThan(PAGES.length);
  console.log(`${seen.size} addresses opened`);
});

test('every tab can be opened and is kept in the address', async ({ page }) => {
  test.setTimeout(180_000);
  await openDashboard(page);
  for (const path of [
    '/schools',
    '/schools/ALS-SCH-0001',
    '/creators',
    '/library',
    '/subscriptions',
    '/gamification',
    '/assessments',
    '/reports',
    '/users',
    '/notifications',
  ]) {
    await page.goto(path);
    const tabs = page.getByRole('tab');
    await expect(tabs.first()).toBeVisible();
    for (let i = (await tabs.count()) - 1; i >= 0; i--) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
      const name = (await tabs.nth(i).textContent())!;
      await page.reload();
      await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
    }
  }
});

test('filters, search and paging live in the address', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/schools');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(page).toHaveURL(/page=2/);
  await page.getByPlaceholder('Search by name, ID or city').fill('lotus');
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('row', { name: /Lotus/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('row', { name: /Lotus/ })).toBeVisible();
  await page.getByPlaceholder('Search by name, ID or city').fill('zzz');
  await expect(page.getByRole('button', { name: /clear/i }).first()).toBeVisible();
});

test('lists show an error with Retry', async ({ page, problems }) => {
  await openDashboard(page);
  for (const path of [
    '/dashboard',
    '/schools',
    '/creators',
    '/curriculum',
    '/library',
    '/packages',
    '/subscriptions',
    '/gamification',
    '/assessments',
    '/reports',
    '/users',
    '/notifications',
    '/settings/audit',
  ]) {
    await page.goto(`${path}?mockError=1`);
    const retry = page.getByRole('button', { name: 'Retry' }).first();
    await expect(retry, path).toBeVisible();
  }
  // Failed requests are logged by the browser itself.
  expect(problems.filter((p) => !/status of 5\d\d/.test(p))).toEqual([]);
  problems.length = 0;
});

test('global search opens a record from the keyboard', async ({ page }) => {
  await openDashboard(page);
  await page.getByPlaceholder(/Search schools, creators/).fill('Greenfield');
  await expect(page.getByRole('option', { name: /Greenfield Public School/ }).first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Greenfield Public School' })).toBeVisible();
});

test('leaving a half-finished creator asks first', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/creators/new');
  await page.getByLabel('Full name').fill('Someone');
  await page.getByRole('link', { name: 'Curriculum' }).click();
  await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toBeVisible();
  await expect(page).toHaveURL(/creators\/new/);
});

test('disabled buttons explain why', async ({ page }) => {
  test.setTimeout(120_000);
  await openDashboard(page);
  let explained = 0;
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
    // Plain disabled buttons are only paging, and controls whose own text says why.
    for (const text of await page.locator('main button:disabled').allTextContents()) {
      expect(text, path).toMatch(/^Previous$|^Next$|unavailable|Publish it first/);
    }
    for (const button of await page.locator('main button[aria-disabled=true]').all()) {
      await button.focus();
      await expect(button, path).toHaveAttribute('aria-describedby', /./);
      const id = (await button.getAttribute('aria-describedby')) ?? '';
      await expect(page.locator(`[id="${id}"]`), path).not.toBeEmpty();
      explained++;
    }
  }
  expect(explained).toBeGreaterThan(0);
});

for (const [name, width, height] of [
  ['phone', 360, 740],
  ['tablet', 820, 1100],
  ['small laptop', 1200, 800],
] as const) {
  test(`no page scrolls sideways on a ${name}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await openDashboard(page);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('h1').first(), path).toBeVisible();
      await expect(page.locator('[aria-busy=true]'), path).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        path,
      ).toBeLessThanOrEqual(0);
    }
  });
}

test('phone: menu slides in, rows are cards with actions in a bottom sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDashboard(page);
  await page.getByRole('button', { name: /menu/i }).first().click();
  await page.getByRole('dialog').getByRole('link', { name: 'School Management' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByRole('button', { name: /actions for Oakridge/i }).click();
  await expect(page.getByRole('dialog')).toContainText('Suspend school');
});
