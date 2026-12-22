import { expect, test } from '@playwright/test';
import { login } from './helpers';

const LUMI = '/student/primary/ask-lumi';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('typed text is shown as text, never as HTML (the demo chat XSS)', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/chat`);
  const attack = '<img src=x onerror="window.__xss=1"> what is 245 + 132?';
  await page.getByLabel('Type your question for Lumi').fill(attack);
  await page.getByRole('button', { name: 'Send' }).click();
  const log = page.getByRole('log', { name: 'Conversation with Lumi' });
  // The student's message appears exactly as typed …
  await expect(log.getByText(attack)).toBeVisible();
  // … the answer's markdown is rendered safely (bold + numbered list) …
  await expect(log.locator('strong', { hasText: '245 + 132 = 377' })).toBeVisible();
  await expect(log.locator('ol > li')).toHaveCount(3);
  // … and nothing was injected.
  await expect(log.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  // Sources link back to the lesson; the conversation gets its own URL and appears in history.
  await expect(log.getByRole('link', { name: /Addition/ })).toBeVisible();
  await expect(page).toHaveURL(/\/ask-lumi\/chat\/conv-/);
  await expect(page.getByText(/19 questions left today/)).toBeVisible();
  await page.goto(`${LUMI}/history`);
  await expect(page.getByRole('link', { name: /what is 245/ })).toBeVisible();
});

test('a seeded conversation reopens with its picture, feedback and "Ask my teacher"', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/history`);
  await page.getByRole('link', { name: /Why does it rain\?/ }).click();
  await expect(page.getByText('It rains because tiny water droplets')).toBeVisible();
  await expect(page.getByRole('img', { name: /clouds, rain falling/ })).toBeVisible();
  const helped = page.getByRole('button', { name: 'This helped' });
  await helped.click();
  await expect(helped).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '🙋 Ask my teacher' }).click();
  await expect(page.getByRole('button', { name: '✅ Teacher told' })).toBeDisabled();
});

test('unsafe questions are not answered and the teacher is told', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/chat`);
  await page.getByLabel('Type your question for Lumi').fill('I hate my classmate');
  await page.keyboard.press('Enter');
  await expect(page.getByText("Let's talk about that with your teacher.")).toBeVisible();
  await expect(page.getByText('Your teacher has been told and will help you with this.')).toBeVisible();
});

test('photo question uploads through a signed URL', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/chat`);
  await page.getByTestId('lumi-photo-input').setInputFiles({ name: 'sum.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('I can see a maths question in your photo:')).toBeVisible();
  await page.getByTestId('lumi-photo-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await expect(page.getByText('Send a photo (JPG, PNG or WebP).')).toBeVisible();
});

test('daily limit (429) shows a friendly stop and offers the teacher', async ({ page }) => {
  await login(page, 'aarav', 'mock-latency=0&mock-reset=1&mock-lumi-limit=1');
  await page.goto(`${LUMI}/chat`);
  const box = page.getByLabel('Type your question for Lumi');
  await box.fill('Why does it rain?');
  await box.press('Enter');
  // The answer says 0 left, so the box is replaced straight away.
  await expect(page.getByRole('heading', { name: "That's all for today!" })).toBeVisible();
  await expect(box).toHaveCount(0);
  await page.getByRole('button', { name: '🙋 Ask my teacher' }).last().click();
  await expect(page.getByRole('button', { name: '✅ Teacher told' }).last()).toBeVisible();
  // A fresh visit knows the day's questions are used up.
  await page.goto(`${LUMI}/chat`);
  await expect(page.getByRole('heading', { name: "That's all for today!" })).toBeVisible();
});

test('practice, notes, plan and history work from the API (voice on for School A)', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/chat`);
  await expect(page.getByRole('button', { name: 'Hold to ask with your voice' })).toBeVisible();

  await page.goto(`${LUMI}/plan`);
  await page.getByRole('link', { name: /Practice – 10 Questions/ }).click();
  await expect(page.getByRole('heading', { name: 'Q1. What is 245 + 132 ?' })).toBeVisible();
  const next = page.getByRole('button', { name: 'Next ▶' });
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: '367', exact: true }).click();
  await expect(page.getByText('Not quite. Try again!')).toBeVisible();
  await page.getByRole('button', { name: '377', exact: true }).click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.getByRole('heading', { name: /Q2\./ })).toBeVisible();

  await page.goto(`${LUMI}/notes`);
  await expect(page.getByRole('heading', { name: /Quick Notes – / })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Notes' }).click();
  expect((await download).suggestedFilename()).toMatch(/^Quick Notes - .+\.txt$/);
  await page.getByRole('button', { name: 'Save to My Learning' }).click();
  await expect(page.getByRole('button', { name: 'Saved to My Learning' })).toBeDisabled();

  await page.goto(`${LUMI}/history`);
  await page.getByRole('button', { name: 'Delete all my conversations' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No conversations yet.')).toBeVisible();
});

test('School B has voice switched off and cannot read School A conversations', async ({ page }) => {
  await login(page, 'ishaan');
  await page.goto(`${LUMI}/chat`);
  await expect(page.getByLabel('Type your question for Lumi')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hold to ask with your voice' })).toHaveCount(0);
  await page.goto(`${LUMI}/chat/conv-1`);
  await expect(page.getByRole('heading', { name: "We couldn't find this conversation" })).toBeVisible();
});
