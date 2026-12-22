import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

const PROG = '/student/primary/progress';

async function sumOnScreen(page: Page) {
  const text = await page.locator('.qz-question').innerText();
  const [, a, b] = text.match(/(\d+)\s*\+\s*(\d+)/) ?? [];
  return Number(a) + Number(b);
}

test('overall, subjects and one subject come from /api/progress/me', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(PROG);
  await expect(page.getByRole('heading', { name: 'My Progress' })).toBeAttached();
  await page.getByRole('link', { name: /Overall Progress/ }).click();
  await expect(page.getByRole('heading', { name: 'Overall Progress' })).toBeVisible();
  await expect(page.getByRole('img', { name: '65% completed' })).toBeVisible();
  await expect(page.locator('.summary-stat-box', { hasText: 'Quizzes Completed' })).toContainText(/\d+ \/ \d+/);

  // Milestone reached → celebration screen with the real figure.
  await page.getByRole('link', { name: /You reached the 50% milestone/ }).click();
  await expect(page.getByRole('heading', { name: /You have completed 50% of your learning/ })).toBeVisible();

  await page.goto(`${PROG}/subjects`);
  await expect(page.getByRole('heading', { name: 'Subject Progress' })).toBeVisible();
  await expect(page.locator('.subj-prog-row')).toHaveCount(6);
  await page.getByRole('link', { name: /^Maths: 80%/ }).click();
  await expect(page.getByRole('heading', { name: 'Maths – Progress' })).toBeVisible();
  // Average of the seeded maths quiz attempts, from the API.
  await expect(page.locator('.summary-stat-box', { hasText: 'Average Quiz Score' })).toContainText('8.8 / 10');
  // A subject with no quizzes says so instead of showing a made-up number.
  await page.goto(`${PROG}/subjects`);
  await page.getByRole('link', { name: /^Art & Craft/ }).click();
  await expect(page.locator('.summary-stat-box', { hasText: 'Average Quiz Score' })).toContainText('No quizzes yet');

  await page.goto(`${PROG}/subjects/not-a-subject`);
  await expect(page.getByRole('heading', { name: 'Subject not found' })).toBeVisible();
});

test('performance report switches period through the API', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${PROG}/report`);
  await expect(page.getByRole('heading', { name: 'Performance Report' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bar-col')).not.toHaveCount(0);
  await expect(page.getByText(/vs Last Week/)).toBeVisible();

  await page.getByRole('button', { name: 'Monthly' }).click();
  await expect(page).toHaveURL(/period=monthly/);
  await expect(page.getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/vs Last Month/)).toBeVisible();

  // Nothing before this term to compare with: no change pill rather than an invented one.
  await page.getByRole('button', { name: 'Term' }).click();
  await expect(page.locator('.overall-score-number')).toHaveText(/\d+%/);
  await expect(page.locator('.score-gain-pill')).toHaveCount(0);
});

test('a finished quiz shows up in activity, today\'s streak and the report', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${PROG}/streak`);
  await expect(page.getByRole('heading', { name: 'My Learning Streak' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Completed a Quiz' })).toContainText('not yet today');

  await page.goto('/student/primary/quizzes');
  await page.getByRole('button', { name: /Chapter Quiz/ }).click();
  await page.getByRole('button', { name: 'Maths' }).click();
  await page.getByRole('button', { name: /Chapter 2 – Addition/ }).click();
  await page.getByRole('button', { name: 'Start Quiz ▶' }).click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Q ${i} of 10`)).toBeVisible();
    const s = await sumOnScreen(page);
    await page.getByRole('group').getByRole('button', { name: String(s), exact: true }).click();
    await page.getByRole('button', { name: 'Next ›' }).click();
    await page.getByRole('button', { name: i === 10 ? /See My Score/ : /Next Question/ }).click();
  }
  await expect(page.getByText('10 / 10')).toBeVisible();

  await page.goto(`${PROG}/activity`);
  const first = page.locator('.timeline-row').first();
  await expect(first).toContainText('Quiz – Addition – Chapter Quiz Completed (10/10)');
  await expect(first).toContainText(/^.*Today, /);

  await page.goto(`${PROG}/streak`);
  await expect(page.getByRole('listitem').filter({ hasText: 'Completed a Quiz' })).toContainText('done today');
});

test('insights come from the student\'s own subjects and link to the study plan', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${PROG}/insights`);
  await expect(page.getByText('You are doing great in Maths! (80%)')).toBeVisible();
  await page.getByRole('link', { name: /Get Study Plan/ }).click();
  await expect(page).toHaveURL(/\/ask-lumi\/plan$/);
});

test('another school\'s student sees only their own marked work', async ({ page }) => {
  await login(page, 'ishaan');
  await page.goto(`${PROG}/report`);
  await expect(page.getByRole('heading', { name: 'Performance Report' })).toBeVisible();
  // School B has one graded maths assignment and nothing else: one bar, not the demo's four.
  await expect(page.locator('.bar-col')).toHaveCount(1);
  await expect(page.locator('.bar-col')).toContainText('Maths');
  await page.goto(`${PROG}/activity`);
  await expect(page.locator('.timeline-row').first()).toBeVisible();
  await expect(page.getByText(/Addition – Chapter Quiz Completed \(8\/10\)/)).toHaveCount(0); // Aarav's seeded quiz
});
