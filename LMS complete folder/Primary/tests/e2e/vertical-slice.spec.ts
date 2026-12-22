import { expect, test } from '@playwright/test';
import { headerPoints, login } from './helpers';

// First vertical slice from the brief: a School A student opens a Maths chapter, completes theory, video and
// the quiz steps, and sees XP go up. A School B student opening the School A lesson URL sees the no-access screen.

test('School A student completes theory, video, game and challenge and earns XP', async ({ page }) => {
  await login(page, 'aarav', 'mock-latency=0&mock-reset=1&mock-journey=0');
  const before = await headerPoints(page);

  // Maths → Addition chapter journey.
  await page.getByRole('region', { name: 'Explore Your Subjects' }).getByRole('link', { name: 'Maths' }).click();
  await expect(page.getByRole('heading', { name: 'Maths chapters' })).toBeAttached();
  await page.getByRole('button', { name: /Chapter 2: Addition/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Addition' })).toBeVisible();
  await expect(page.getByText('Start the chapter! Only Theory is available now.')).toBeVisible();

  // Video is locked until theory is done (lock comes from the API journey).
  await page.getByRole('button', { name: 'Video: Locked' }).click();
  await expect(page.getByRole('dialog')).toContainText('Video Lesson Locked');
  await page.keyboard.press('Escape');

  // Theory.
  await page.getByRole('button', { name: 'Theory: Ready' }).click();
  await expect(page.getByRole('heading', { name: 'What is Addition?' })).toBeVisible();
  await page.getByRole('button', { name: 'Complete & Continue >' }).click();
  await expect(page.getByText('+10 XP')).toBeVisible();
  await expect(page.getByText('Theory Completed! Video Unlocked!')).toBeVisible();

  // Video: real player; jump near the end, play to the end, then mark complete.
  await page.getByRole('button', { name: 'Video: Ready' }).click();
  const done = page.getByRole('button', { name: '✓ Mark as Completed' });
  await expect(done).toHaveAttribute('aria-disabled', 'true');
  const video = page.locator('video');
  // Resumes where the student stopped last time (02:34 in the seed data).
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => Math.floor(v.currentTime))).toBe(154);
  await expect(page.getByText('02:34 / 05:00')).toBeVisible();
  await video.evaluate((v: HTMLVideoElement) => (v.currentTime = v.duration - 2));
  await page.getByRole('button', { name: /Play/ }).click();
  await expect(done).toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 });
  await done.click();
  await expect(page.getByText('Video Completed! Game Practice Unlocked!')).toBeVisible();

  // Game practice: a wrong answer, then the right one.
  await page.getByRole('button', { name: 'Game Practice: Ready' }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await expect(page.getByText('Oops! Not quite. Try again 💪')).toBeVisible();
  await page.getByRole('button', { name: /^6/ }).click();
  await expect(page.getByText('Great job! 4 + 2 = 6 🎉')).toBeVisible();
  await page.getByRole('button', { name: 'Continue to Challenge >' }).click();

  // Class challenge.
  await expect(page.getByRole('heading', { name: 'Q1. What is 7 + 3 ?' })).toBeVisible();
  await page.getByRole('button', { name: /^10/ }).click();
  await page.getByRole('button', { name: 'Finish >' }).click();
  await expect(page.getByText('Chapter Completed!')).toBeVisible();

  // XP went up on the dashboard (4 steps × 10 XP).
  await page.getByRole('link', { name: 'Home' }).first().click();
  await expect.poll(() => headerPoints(page)).toBe(before + 40);
});

test('School B student opening a School A lesson URL sees the no-access screen', async ({ page }) => {
  await login(page, 'ishaan');
  await page.goto('/student/primary/lesson/addition-1/theory');
  await expect(page.getByRole('heading', { name: "You can't open this page" })).toBeVisible();
  await expect(page.getByText('What is Addition?')).toHaveCount(0);
});
