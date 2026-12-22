import { expect, test } from '@playwright/test';
import { login } from './helpers';

const ASG = '/student/primary/assignments';
// A 1×1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('student answers, uploads a photo with file checks, hands in once, then sees marks and feedback', async ({ page }) => {
  await login(page, 'aarav', 'mock-latency=0&mock-reset=1&mock-grade-delay=4');
  await page.goto(ASG);
  await page.getByRole('link', { name: /To Do/ }).click();
  await page.getByRole('link', { name: /Maths Worksheet – Addition — To Do/ }).click();
  await expect(page.getByRole('heading', { name: 'Maths Worksheet – Addition' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Assignment ▶' }).click();

  // 5 questions; answer 4 right and 1 wrong. Enter moves on.
  const answers = ['339', '377', '492', '670', '280'];
  for (const [i, a] of answers.entries()) {
    await expect(page.getByText(`Q ${i + 1} of 5`)).toBeVisible();
    await page.getByLabel(`Your answer to question ${i + 1}`).fill(a);
    await page.getByLabel(`Your answer to question ${i + 1}`).press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Ready to Submit?' })).toBeVisible();
  await expect(page.getByText('5 out of 5')).toBeVisible();

  // Answers survive a reload (draft in sessionStorage).
  await page.reload();
  await expect(page.getByText('5 out of 5')).toBeVisible();

  // File checks: wrong type and too big are refused before upload.
  const input = page.getByTestId('asg-file-input');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await expect(page.getByRole('alert')).toContainText('is not a JPG, PNG, WebP, PDF file');
  await input.setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(11 * 1024 * 1024, 1) });
  await expect(page.getByRole('alert')).toContainText('Files must be smaller than 10 MB');

  // A real upload through the signed URL.
  await input.setInputFiles({ name: 'my-work.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('✅ my-work.png')).toBeVisible();

  await page.getByRole('button', { name: 'Submit Assignment ▶' }).click();
  await expect(page.getByRole('heading', { name: 'Assignment Submitted!' })).toBeVisible();
  await expect(page.getByText('Status: In Review')).toBeVisible();
  await expect(page.getByText('my-work.png')).toBeVisible();

  // The submit screen cannot be reached again for handed-in work.
  await page.goto(`${page.url()}/submit`);
  await expect(page.getByRole('heading', { name: 'Assignment Submitted!' })).toBeVisible();

  // The mock teacher marks it after 4 s.
  await page.waitForTimeout(4500);
  await page.getByRole('button', { name: 'Check for Result ▶' }).click();
  await expect(page.getByRole('heading', { name: 'Assignment Result' })).toBeVisible();
  await expect(page.getByText('8 / 10')).toBeVisible();
  await expect(page.getByText('Teacher says:')).toBeVisible();

  await page.getByRole('link', { name: '👁️ View Answers' }).click();
  await page.getByRole('button', { name: 'Question 4, answered' }).click();
  await expect(page.getByText('✕ Your answer: 670 • Correct answer: 674')).toBeVisible();

  await page.goto(`${ASG}/mine`);
  const row = page.getByRole('row', { name: /Maths Worksheet – Addition/ });
  await expect(row.getByText('Graded')).toBeVisible();
  await expect(row.getByText('8 / 10')).toBeVisible();
});

test('another school cannot open this class’s assignment', async ({ page }) => {
  await login(page, 'ishaan');
  await page.goto(`${ASG}/als001-g3-asg-maths-add`);
  await expect(page.getByRole('heading', { name: "You can't open this page" })).toBeVisible();
});
