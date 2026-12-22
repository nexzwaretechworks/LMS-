import { expect, test } from '@playwright/test';
import { login, STUDENTS } from './helpers';

const R = '/student/primary';

test('401: an ended session goes back to login with a message, then returns', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/progress`);
  await page.getByRole('button', { name: /^Mock API/ }).click();
  await page.getByRole('button', { name: /End my session/ }).click();
  // Next API call: 401, the refresh fails too → login, with the reason.
  await page.getByRole('link', { name: /Overall Progress/ }).click();
  await expect(page).toHaveURL(/\/login\?.*expired=1/);
  await expect(page.getByText('Your session ended. Please sign in again.')).toBeVisible();
});

test('expired school sees the paused screen, not the portal', async ({ page }) => {
  const s = STUDENTS.rohan;
  await page.goto('/login?mock-latency=0&mock-reset=1');
  await page.getByLabel('School ID').fill(s.school);
  await page.getByLabel('Student ID').fill(s.id);
  await page.getByLabel('Password').fill(s.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Your school's access has paused" })).toBeVisible();
  await page.goto(`${R}/quizzes`);
  await expect(page.getByRole('heading', { name: "Your school's access has paused" })).toBeVisible();
});

test('first login forces a new password before anything else', async ({ page }) => {
  await login(page, 'diya');
  await expect(page).toHaveURL(/\/change-password/);
  await expect(page.getByRole('heading', { name: 'Make your own password' })).toBeVisible();
  await page.goto(R);
  await expect(page).toHaveURL(/\/change-password/);
  await page.getByLabel('Current password').fill(STUDENTS.diya.password);
  await page.getByLabel('New password').fill('Sunflower9');
  await page.getByLabel('Type it again').fill('Sunflower9');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(new RegExp(`${R}$`));
});

test('Class 6 student is routed to their own band', async ({ page }) => {
  await login(page, 'meera');
  await expect(page).toHaveURL(/\/student\/middle/);
  await expect(page.getByRole('heading', { name: 'Hi Meera!' })).toBeVisible();
});

test('offline: friendly message with Try again, recovers when back online', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/progress/overall?mock-offline=1`);
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /^Mock API/ }).click();
  await page.getByLabel('Simulate offline API').uncheck();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Overall Progress' })).toBeVisible();
});

test('5xx: "Something went wrong" with Try again, then the data loads', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/progress/overall?mock-latency=0&mock-fail=/api/progress/me:3`);
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('img', { name: /% completed/ })).toBeVisible();
});

test('unknown pages show "Page not found"', async ({ page }) => {
  await page.goto('/no-such-page?mock-latency=0');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
