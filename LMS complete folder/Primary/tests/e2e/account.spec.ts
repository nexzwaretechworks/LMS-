import { expect, test } from '@playwright/test';
import { login } from './helpers';

const R = '/student/primary';

test('notifications: bell count, open one (marks read), mark all as read', async ({ page }) => {
  await login(page, 'aarav');
  // The bell lives in the Home page's top bar.
  const bell = page.getByRole('complementary', { name: 'My progress summary' }).getByRole('link', { name: /^Notifications/ });
  await expect(bell).toHaveAccessibleName('Notifications, 3 unread');
  await bell.click();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('You have 3 new messages.')).toBeVisible();

  // Opening a notification marks it read on the server and goes to its page.
  await page.getByRole('button', { name: /New: .*is due tomorrow/ }).click();
  await expect(page).toHaveURL(/\/assignments\/[^/]+$/);
  await page.goto(R);
  await expect(bell).toHaveAccessibleName('Notifications, 2 unread');

  await page.goto(`${R}/notifications?show=unread`);
  await expect(page.locator('.als-notif-item')).toHaveCount(2);
  await page.getByRole('button', { name: '✓ Mark all as read' }).click();
  await expect(page.getByRole('heading', { name: 'No new messages' })).toBeVisible();
  await page.goto(R);
  await expect(bell).toHaveAccessibleName('Notifications');
  // Saved on the server: still read after a reload.
  await page.goto(`${R}/notifications`);
  await page.reload();
  await expect(page.getByText("You're all caught up!")).toBeVisible();
});

test('profile settings are saved through the API and applied', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/profile`);
  await expect(page.getByRole('heading', { name: 'Aarav Sharma' })).toBeVisible();
  await expect(page.getByText('Student ID: S1001')).toBeVisible();

  const sound = page.getByRole('switch', { name: 'Sound effects' });
  await expect(sound).toHaveAttribute('aria-checked', 'false'); // off by default
  await sound.click();
  await expect(sound).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('switch', { name: 'Hide me on the class leaderboard' }).click();
  await page.getByRole('radio', { name: 'Extra large' }).click();
  await expect(page.locator('html')).toHaveClass(/als-text-extra-large/);
  await page.getByRole('switch', { name: 'Less movement' }).click();
  await expect(page.locator('html')).toHaveClass(/als-reduced-motion/);

  await page.reload();
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Hide me on the class leaderboard' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Extra large' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveClass(/als-text-extra-large/);

  // Opted out: classmates see "Hidden", the student still sees their own row.
  await page.goto(`${R}/achievements/leaderboard`);
  await expect(page.getByRole('row', { name: /\(You\)/ })).toBeVisible();
});

test('change password from settings, then log out clears the session', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/profile`);
  await page.getByRole('link', { name: /Change my password/ }).click();
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible();
  await page.getByLabel('Current password').fill('Learn@123');
  await page.getByLabel('New password').fill('short');
  await page.getByLabel('Type it again').fill('short');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Use at least 8 characters')).toBeVisible();
  await page.getByLabel('New password').fill('Rainbow2026');
  await page.getByLabel('Type it again').fill('Rainbow2026');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(new RegExp(`${R}$`));

  await page.goto(`${R}/profile`);
  await page.getByRole('button', { name: /Log out/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login/);
  // The session is gone: the portal sends us back to the login page.
  await page.goto(R);
  await expect(page).toHaveURL(/\/login/);
  // The new password works, the old one does not.
  await page.getByLabel('School ID').fill('ALS001');
  await page.getByLabel('Student ID').fill('S1001');
  await page.getByLabel('Password').fill('Learn@123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Password').fill('Rainbow2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${R}$`));
});

test('portfolio lists finished work by class, read-only', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${R}/progress`);
  await page.getByRole('link', { name: /My Portfolio/ }).click();
  await expect(page.getByRole('heading', { name: 'My Portfolio' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Class 3 (this year)' })).toBeVisible();
  await expect(page.locator('.timeline-row').first()).toBeVisible();
  await page.getByRole('tab', { name: /Assignments/ }).click();
  await expect(page.getByRole('tab', { name: /Assignments/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.als-pf-mark').first()).toHaveText(/\d+ \/ \d+|In review/);
  await page.getByRole('tab', { name: /Certificates/ }).click();
  await expect(page.locator('.timeline-row').first()).toBeVisible();
});

test('promoted Class 6 student keeps read-only access to Primary work', async ({ page }) => {
  await login(page, 'meera');
  await expect(page).toHaveURL(/\/student\/middle/);
  await expect(page.getByRole('heading', { name: 'My Primary work (Classes 1–5)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Class 5' })).toBeVisible();
  await expect(page.locator('.als-history li').first()).toBeVisible();
  // The Primary portal itself is not hers any more.
  await page.goto(R);
  await expect(page).toHaveURL(/\/student\/middle/);
});
