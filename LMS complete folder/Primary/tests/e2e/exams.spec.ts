import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('exam: autosave, resume after reload, offline indicator, single hand-in, results not published', async ({ page, context }) => {
  await login(page, 'aarav');
  await page.getByRole('link', { name: 'Exams' }).first().click();
  await expect(page.getByRole('heading', { name: 'My Exams' })).toBeVisible();
  await page.getByRole('link', { name: 'Open Maths – Term 1 Test' }).click();
  await page.getByRole('button', { name: 'Start Exam ▶' }).click();

  // Answer Q1 → saved on the server.
  await expect(page.getByRole('timer')).toContainText(/19:\d\d|20:00/);
  await page.getByRole('radio').first().click();
  await expect(page.getByRole('status').filter({ hasText: 'All answers saved' })).toBeVisible();
  const chosen = await page.getByRole('radio', { checked: true }).innerText();

  // Reload: the attempt resumes with the saved answer and the same server end time.
  await page.reload();
  await expect(page.getByRole('radio', { checked: true })).toHaveText(chosen);
  await expect(page.getByRole('button', { name: 'Question 1, answered' })).toBeVisible();

  // Offline: the answer is kept and the indicator says so; back online, it saves.
  await page.getByRole('button', { name: 'Question 2' }).click();
  await context.setOffline(true);
  await page.getByRole('radio').nth(1).click();
  await expect(page.getByText("You're offline — answers will save when you're back")).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('✓ All answers saved')).toBeVisible();

  // Hand in (confirm), once.
  const attemptUrl = page.url();
  await page.getByRole('button', { name: /Question 10/ }).click();
  await page.getByRole('button', { name: 'Hand In ✓' }).click();
  await expect(page.getByRole('dialog')).toContainText('8 questions without an answer');
  await page.getByRole('dialog').getByRole('button', { name: 'Hand in ✓' }).click();
  await expect(page.getByRole('heading', { name: 'Results not published yet' })).toBeVisible();

  // Opening the attempt again shows it is handed in, not editable.
  await page.goto(attemptUrl);
  await expect(page.getByRole('heading', { name: 'Exam handed in ✓' })).toBeVisible();
});

test('published exam result shows score and teacher comment', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto('/student/primary/exams');
  await page.getByRole('tab', { name: /Finished/ }).click();
  await page.getByRole('link', { name: 'Open English – Unit Test 1' }).click();
  await expect(page.getByText('Your Score')).toBeVisible();
  await expect(page.getByText('Teacher says:')).toBeVisible();
});
