import { expect, test as base, type Page } from '@playwright/test';

/** Every test fails if the page logs a console error or warning, or throws. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') problems.push(`${page.url()} ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`));
      await use(problems);
      expect(problems, 'console problems').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signIn(page: Page, id = 'admin@als.demo', password = 'any-password') {
  await page.goto('/login');
  await page.getByLabel('Email ID').fill(id);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

export async function openDashboard(page: Page) {
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Total schools')).toBeVisible();
}

export const toast = (page: Page, text: string | RegExp) =>
  expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();
