import { expect, test } from '@playwright/test';
import { login } from './helpers';

const LIVE = '/student/primary/live';

test('live class: reminder, get-ready check, join opens the provider room in a new tab', async ({ page, context }) => {
  await login(page, 'aarav', 'mock-latency=0&mock-reset=1&mock-live-now=1');
  await page.goto(LIVE);
  await page.getByRole('link', { name: /Upcoming Classes/ }).click();

  // Reminder toggles and survives a reload (saved by the API).
  const science = page.getByRole('listitem').filter({ hasText: 'Science – Plants' });
  await science.getByRole('button', { name: '🔔 Remind Me' }).click();
  await expect(science.getByRole('button', { name: '✅ Reminder On' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Science – Plants' }).getByRole('button', { name: '✅ Reminder On' })).toBeVisible();

  // The live class: get ready, then join.
  await page.getByRole('link', { name: 'Join Maths – Addition' }).click();
  await expect(page.getByRole('heading', { name: 'Get Ready for the Live Class!' })).toBeVisible();
  await expect(page.getByText('Off when you join')).toBeVisible();
  await expect(page.getByText('Muted when you join')).toBeVisible();

  const popupPromise = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Join Now ▶' }).click();
  const room = await popupPromise;
  await room.waitForURL(/mock-live-room\.html\?session=/);
  await expect(room.getByRole('heading', { name: 'Mock live classroom' })).toBeVisible();
  await expect(room.locator('#session')).toHaveText('als001-g3-live-maths');
  // No opener: the room cannot reach back into the portal tab.
  expect(await room.evaluate(() => window.opener)).toBeNull();
  // The fake in-app room (screen-share, open chat) is gone from the portal.
  await expect(page.getByRole('button', { name: /Share Screen/i })).toHaveCount(0);
});

test('a class that has not started cannot be joined yet', async ({ page }) => {
  await login(page, 'aarav', 'mock-latency=0&mock-reset=1&mock-live-now=0');
  await page.goto(`${LIVE}/als001-g3-live-science`);
  await expect(page.getByText('You can join 10 minutes before the class starts.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join Live Class ▶' })).toHaveCount(0);
  // Typing the join URL directly goes back to the details.
  await page.goto(`${LIVE}/als001-g3-live-science/join`);
  await expect(page).toHaveURL(new RegExp(`${LIVE}/als001-g3-live-science$`));
});

test('only teacher-approved recordings can be watched', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LIVE}/classes?tab=completed`);
  const evs = page.getByRole('listitem').filter({ hasText: 'EVS – Water' });
  await expect(evs.getByText('Recording not shared yet')).toBeVisible();
  await expect(evs.getByRole('link', { name: /Watch/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Recordings' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'EVS – Water' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Watch Maths – Addition' }).click();
  await page.getByRole('button', { name: /Play recording/ }).click();
  await expect(page.getByLabel('Maths – Addition recording')).toBeVisible();
  await expect(page.getByRole('link', { name: /Class Notes\.pdf/ })).toBeVisible();
});

test('another school’s live class is not shown', async ({ page }) => {
  await login(page, 'ishaan');
  await page.goto(`${LIVE}/als001-g3-live-maths`);
  await expect(page.getByRole('heading', { name: "We couldn't find this class" })).toBeVisible();
});
