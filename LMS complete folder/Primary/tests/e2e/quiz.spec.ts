import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/** Reads "What is 4 + 3 ?" and returns the sum, so the test can choose right or wrong on purpose. */
async function sumOnScreen(page: Page) {
  const text = await page.locator('.qz-question').innerText();
  const [, a, b] = text.match(/(\d+)\s*\+\s*(\d+)/) ?? [];
  return Number(a) + Number(b);
}

test('chapter quiz: server-checked answers, feedback screens, result, review and history', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto('/student/primary/quizzes');
  await page.getByRole('button', { name: /Chapter Quiz/ }).click();
  await page.getByRole('button', { name: 'Maths' }).click();
  await page.getByRole('button', { name: /Chapter 2 – Addition/ }).click();
  await expect(page.getByRole('heading', { name: 'Chapter Quiz – Addition' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Quiz ▶' }).click();

  // Q1: right answer → "Great Job!" screen.
  await expect(page.getByText('Q 1 of 10')).toBeVisible();
  await expect(page.getByRole('timer')).toContainText(/0?9:5\d|10:00/);
  const s1 = await sumOnScreen(page);
  await page.getByRole('group').getByRole('button', { name: String(s1), exact: true }).click();
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByRole('heading', { name: 'Great Job!' })).toBeVisible();
  await expect(page.getByText(`= ${s1}`)).toBeVisible();
  await page.getByRole('button', { name: /Next Question/ }).click();

  // Q2: wrong answer → "Oops" screen with the right answer and explanation.
  const s2 = await sumOnScreen(page);
  const wrong = page.getByRole('group').getByRole('button').filter({ hasNotText: new RegExp(`^${s2}$`) }).first();
  await wrong.click();
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByAltText('Oops! Not Quite.')).toBeVisible();
  await expect(page.getByText('The correct answer is')).toContainText(String(s2));
  await expect(page.getByText('💡 Explanation:')).toBeVisible();
  await page.getByRole('button', { name: /Next Question/ }).click();

  // Remaining 8 answered correctly.
  for (let i = 3; i <= 10; i++) {
    await expect(page.getByText(`Q ${i} of 10`)).toBeVisible();
    const s = await sumOnScreen(page);
    await page.getByRole('group').getByRole('button', { name: String(s), exact: true }).click();
    await page.getByRole('button', { name: 'Next ›' }).click();
    await page.getByRole('button', { name: i === 10 ? /See My Score/ : /Next Question/ }).click();
  }

  // Result from the server.
  await expect(page).toHaveURL(/\/quizzes\/attempts\//);
  await expect(page.getByText('9 / 10')).toBeVisible();
  await expect(page.getByRole('img', { name: '3 of 3 stars' })).toBeVisible();

  // Review shows the wrong answer on question 2.
  await page.getByRole('button', { name: 'Review Answers' }).click();
  await expect(page.getByText('Review 1 of 10')).toBeVisible();
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByText(/You answered .*\. The correct answer is/)).toBeVisible();

  // History (from /api/attempts/mine) lists the new attempt first.
  await page.goto('/student/primary/quizzes/results');
  await expect(page.getByRole('row').nth(1)).toContainText('9 / 10');
});

test('locked chapter quiz explains why it is locked', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto('/student/primary/quizzes/subjects/maths?mode=chapter');
  await page.getByRole('button', { name: /Chapter 4 – Multiplication/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Quiz Locked');
});
