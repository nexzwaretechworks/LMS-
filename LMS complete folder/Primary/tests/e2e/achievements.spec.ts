import { expect, test } from '@playwright/test';
import { login } from './helpers';

const ACH = '/student/primary/achievements';

test('class-only leaderboard: first name + initial, no school or all-students ranking', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${ACH}/leaderboard`);
  await expect(page.getByRole('heading', { name: 'Class Leaderboard' })).toBeVisible();
  await expect(page.getByText('Class 3A • This week')).toBeVisible();
  await expect(page.getByText(/My School|All Students/)).toHaveCount(0);
  const rows = page.getByRole('row');
  await expect(rows).toHaveCount(6); // header + 5 classmates
  await expect(page.getByRole('row', { name: /Aarav S\. \(You\)/ })).toBeVisible();
  // Names are first name + one initial only.
  for (const name of await page.locator('.av-lb-student').allInnerTexts()) expect(name.replace(/\s*\(You\)/, '').trim()).toMatch(/^\S+ [A-Z]\.$/);
  await expect(page.getByText('My Rank : 3')).toBeVisible();
});

test('badges, points and virtual-only rewards come from the API', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(ACH);
  await expect(page.getByRole('link', { name: /My Badges 4 of 8 badges earned/ })).toBeVisible();
  await page.getByRole('link', { name: /My Badges/ }).click();
  await page.getByRole('link', { name: 'Locked', exact: true }).click();
  await page.getByRole('link', { name: '7 Day Streak: locked' }).click();
  await expect(page.getByRole('heading', { name: '7 Day Streak' })).toBeVisible();
  await expect(page.getByText('🔒 Locked')).toBeVisible();
  await page.goto(`${ACH}/rewards`);
  await expect(page.getByText('20 of 30 chapters done – 10 to go!')).toBeVisible();
  // Phase 1: rewards are virtual only.
  await expect(page.getByText(/redeem|shop|coupon|exchange/i)).toHaveCount(0);
});

test('certificate shows a QR code that opens the public verify page', async ({ page, context }) => {
  await login(page, 'aarav');
  await page.goto(`${ACH}/certificates`);
  await page.getByRole('button', { name: 'View Maths – Chapter Completion certificate' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Aarav Sharma')).toBeVisible();
  await expect(dialog.getByRole('img', { name: /QR code to check this certificate, code ALS-7Q4K-2M9P/ })).toBeVisible();

  const verify = context.waitForEvent('page');
  await dialog.getByRole('link', { name: 'Code: ALS-7Q4K-2M9P' }).click();
  const pub = await verify;
  await expect(pub.getByRole('heading', { name: 'Certificate verified ✓' })).toBeVisible();
  await expect(pub.getByText('Green Valley Primary School')).toBeVisible();
  // The public page shows only first name + initial.
  await expect(pub.getByText('Aarav S.')).toBeVisible();
  await expect(pub.getByText('Aarav Sharma')).toHaveCount(0);

  const download = page.waitForEvent('download');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Download Maths – Chapter Completion' }).click();
  expect((await download).suggestedFilename()).toBe('Certificate - Maths - Chapter Completion.png');
});

test('verify page: revoked and unknown codes are not valid (no login needed)', async ({ page }) => {
  await page.goto('/certificates/verify/ALS-5R0V-K3D1?mock-latency=0');
  await expect(page.getByText('This certificate has been withdrawn by the school.')).toBeVisible();
  await page.goto('/certificates/verify/ALS-NOPE-0000?mock-latency=0');
  await expect(page.getByText('No certificate has this code.')).toBeVisible();
});
