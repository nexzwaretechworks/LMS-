import { expect, test } from '@playwright/test';
import { login } from './helpers';

// Chromium's fake microphone, so hold-to-talk can record in a headless browser.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});

const LUMI = '/student/primary/ask-lumi';

test('hold to talk records, uploads and shows the transcript', async ({ page }) => {
  await login(page, 'aarav');
  await page.goto(`${LUMI}/chat`);
  const mic = page.getByRole('button', { name: 'Hold to ask with your voice' });
  const box = await mic.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await expect(page.getByRole('button', { name: 'Recording. Let go to send' })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  const log = page.getByRole('log', { name: 'Conversation with Lumi' });
  await expect(log.getByText('What is 245 + 132?')).toBeVisible();
  await expect(log.locator('strong', { hasText: '245 + 132 = 377' })).toBeVisible();
});
