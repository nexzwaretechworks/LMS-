import { expect, type Page } from '@playwright/test';

export const STUDENTS = {
  aarav: { school: 'ALS001', id: 'S1001', password: 'Learn@123' }, // School A, Class 3 (demo student)
  diya: { school: 'ALS001', id: 'S1002', password: 'Welcome1' }, // School A, Class 1, must change password
  meera: { school: 'ALS001', id: 'S1006', password: 'Learn@123' }, // School A, Class 6 (other band)
  ishaan: { school: 'ALS002', id: 'S2001', password: 'Learn@123' }, // School B, Class 3
  rohan: { school: 'ALS003', id: 'S3001', password: 'Learn@123' }, // expired school
} as const;

/** Signs in through the real login form. `query` adds mock switches (fresh data, no latency by default). */
export async function login(page: Page, who: keyof typeof STUDENTS, query = 'mock-latency=0&mock-reset=1') {
  const s = STUDENTS[who];
  await page.goto(`/login?${query}`);
  await page.getByLabel('School ID').fill(s.school);
  await page.getByLabel('Student ID').fill(s.id);
  await page.getByLabel('Password').fill(s.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Points shown in the top bar ("1,250 Points"). */
export async function headerPoints(page: Page): Promise<number> {
  const text = await page.locator('.als-points-value').first().innerText();
  return Number(text.replace(/[^0-9]/g, ''));
}
