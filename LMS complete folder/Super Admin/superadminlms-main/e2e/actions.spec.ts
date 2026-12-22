import type { Page } from '@playwright/test';
import { expect, openDashboard, test, toast } from './fixtures';

/** The actions that the acceptance flows do not already use. Each one saves and is checked again. */
test.beforeEach(({ page }) => openDashboard(page));

const main = (page: Page) => page.getByRole('main');
const dialog = (page: Page) => page.getByRole('dialog').last();

test('schools: edit, change package, renew, add admin, reset password, finish setup', async ({ page }) => {
  await page.goto('/schools');
  const choose = async (school: string, action: string) => {
    await page.getByRole('button', { name: `More actions for ${school}` }).click();
    await page.getByRole('menuitem', { name: action }).click();
  };
  await choose('Lotus International', 'Edit school');
  await dialog(page).getByLabel('City').fill('Mysuru');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Lotus International/ })).toContainText('Mysuru');

  await choose('Lotus International', 'Change package');
  await dialog(page)
    .getByLabel(/High School Ready/)
    .check();
  await dialog(page).getByRole('button', { name: 'Save packages' }).click();
  await toast(page, 'Lotus International now has Middle Achiever and High School Ready');

  await choose('Lotus International', 'Renew plan');
  await dialog(page).getByRole('button', { name: 'Renew', exact: true }).click();
  await toast(page, /Lotus International renewed until/);

  // Finishing setup needs a plan, and the menu says so.
  await page.getByRole('button', { name: 'More actions for Vidya Mandir Matric' }).click();
  await expect(page.getByRole('menuitem', { name: /Finish setup .+/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.getByRole('menu')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await choose('Vidya Mandir Matric', 'Assign package');
  await dialog(page)
    .getByLabel(/Primary Explorer/)
    .check();
  await dialog(page).getByRole('button', { name: 'Save packages' }).click();
  await toast(page, 'Vidya Mandir Matric now has Primary Explorer');
  await choose('Vidya Mandir Matric', 'Finish setup');
  await dialog(page).getByRole('button', { name: 'Make active' }).click();
  await expect(page.getByRole('row', { name: /Vidya Mandir/ })).toContainText('Active');

  await choose('Lotus International', 'Manage admin');
  await page.getByRole('button', { name: 'Add admin' }).click();
  await main(page).getByLabel('Full name').fill('Second Admin');
  await main(page).getByLabel('Email').fill('second@lotus.demo');
  await main(page).getByLabel('Mobile').fill('+91 90000 00077');
  await main(page).getByRole('button', { name: 'Add admin' }).click();
  await expect(page.getByRole('row', { name: /Second Admin/ })).toContainText('ALS-SCH-0004-ADM02');
});

test('creators: allocation, permissions, password reset, suspend', async ({ page }) => {
  await page.goto('/creators?tab=permissions&group=Content+types');
  const box = page.getByRole('checkbox', { name: 'Upload media for Divya N' });
  await box.click();
  await expect(box).toBeChecked();
  await page.waitForTimeout(800);
  await page.reload();
  await expect(box).toBeChecked();

  await page.goto('/creators/ALS-CC-001');
  await dialog(page).getByRole('button', { name: 'Edit allocation' }).click();
  await dialog(page).getByRole('button', { name: 'Class 5', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Save allocation' }).click();
  await toast(page, 'Allocation for Priya Raman saved');
  await expect(dialog(page)).toContainText('Classes 1–4');
  await dialog(page).getByRole('button', { name: 'Reset password' }).click();
  await dialog(page).getByRole('button').last().click();
  await toast(page, 'Temporary password issued (simulated)');
  await page.goto('/creators/ALS-CC-001');
  await dialog(page).getByRole('button', { name: 'Suspend' }).click();
  await expect(dialog(page)).toContainText('Suspend Priya Raman?');
  await dialog(page)
    .getByRole('button', { name: /Suspend/ })
    .click();
  await toast(page, 'Priya Raman suspended');
});

test('curriculum: board, subject and chapter', async ({ page }) => {
  await page.goto('/curriculum');
  await page.getByRole('button', { name: 'Add subject' }).click();
  await dialog(page).getByLabel('Subject name').fill('Robotics');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Robotics added to CBSE');
  await page.getByRole('button', { name: 'Robotics' }).click();
  await page.getByRole('button', { name: 'Add chapter' }).first().click();
  await dialog(page).getByLabel('Chapter name').fill('Sensors');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Sensors/ })).toContainText('Not started');
  await page.getByRole('button', { name: 'Add board' }).click();
  await dialog(page).getByLabel('Board name').fill('Cambridge');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Cambridge added');
});

test('subscriptions: upgrade, limit, billing, suspend and resume', async ({ page }) => {
  await page.goto('/subscriptions');
  const act = (name: string) => page.getByRole('button', { name: `${name}: Oakridge Academy` }).click();
  await act('Upgrade');
  await dialog(page)
    .getByLabel(/Middle Achiever/)
    .check();
  await dialog(page).getByRole('button', { name: 'Save packages' }).click();
  await toast(page, /Oakridge Academy now has/);
  await act('Limits');
  await dialog(page).getByLabel('Seats').fill('10');
  await dialog(page).getByRole('button', { name: 'Save limit' }).click();
  await expect(dialog(page)).toContainText(/690 seats are in use/);
  await dialog(page).getByLabel('Seats').fill('900');
  await dialog(page).getByRole('button', { name: 'Save limit' }).click();
  await expect(page.getByRole('row', { name: /Oakridge/ })).toContainText('690 / 900');
  await act('Billing');
  await expect(dialog(page)).toContainText('Mock invoice');
  await page.keyboard.press('Escape');
  await act('Suspend');
  await dialog(page)
    .getByRole('button', { name: /Suspend/ })
    .click();
  await toast(page, 'Plan for Oakridge Academy suspended');
  await page.getByRole('tab', { name: /Suspended/ }).click();
  await page.getByRole('button', { name: /Resume: Oakridge/ }).click();
  await dialog(page)
    .getByRole('button', { name: /Resume/ })
    .click();
  await toast(page, 'Plan for Oakridge Academy resumed');
});

test('gamification: templates, XP, badges, levels and treasure', async ({ page }) => {
  await page.goto('/gamification');
  await page.getByRole('button', { name: 'Enable Word Puzzle' }).click();
  await expect(page.getByRole('button', { name: 'Disable Word Puzzle' })).toBeVisible();
  await page.goto('/gamification?tab=xp');
  const xp = main(page).locator('input').first();
  await xp.fill('-1');
  await page.getByRole('button', { name: 'Save XP rules' }).click();
  await expect(xp).toHaveAttribute('aria-invalid', 'true');
  await xp.fill('12');
  await page.getByRole('button', { name: 'Save XP rules' }).click();
  await toast(page, 'XP rules saved');
  await page.reload();
  await expect(xp).toHaveValue('12');
  await page.goto('/gamification?tab=badges');
  await page.getByRole('switch', { name: 'Team Player badge' }).click();
  await toast(page, 'Team Player enabled');
  await page.getByRole('button', { name: 'Save levels' }).click();
  await toast(page, 'Levels saved');
  await page.goto('/gamification?tab=treasure');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await toast(page, 'Virtual treasure settings saved');
});

test('users: deactivate and activate; own account is protected', async ({ page }) => {
  await page.goto('/users?tab=teachers');
  await page.getByRole('tab', { name: /Teachers/ }).click();
  await page.locator('tbody button').first().click();
  await dialog(page).getByRole('button', { name: 'Deactivate' }).click();
  await dialog(page)
    .getByRole('button', { name: /Deactivate/ })
    .click();
  await toast(page, /deactivated/);
  await dialog(page).getByRole('button', { name: 'Activate' }).click();
  await dialog(page)
    .getByRole('button', { name: /Activate/ })
    .click();
  await toast(page, / activated/);
  await page.goto('/users');
  await page.getByRole('button', { name: 'Ravi Anand', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Deactivate' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

test('notifications: draft, publish and mark read', async ({ page }) => {
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'New announcement' }).click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Title').fill('Exam week');
  await page.getByLabel('Message').fill('Good luck to everyone.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await toast(page, 'Draft saved');
  await page.getByRole('tab', { name: /Drafts/ }).click();
  await page.getByRole('button', { name: 'Publish Exam week' }).click();
  await dialog(page)
    .getByRole('button', { name: /Publish/ })
    .click();
  await toast(page, 'Exam week published (simulated)');
  await page.getByRole('button', { name: /Notifications, 3 unread/ }).click();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByRole('button', { name: /Notifications, 0 unread/ })).toBeVisible();
});

test('settings and exam defaults save, and open decisions change the portal', async ({ page }) => {
  await page.goto('/assessments');
  await page.getByRole('tab', { name: 'Exam settings' }).click();
  await page.getByLabel('Pass mark (%)').fill('40');
  await page.getByRole('button', { name: 'Save exam settings' }).click();
  await toast(page, 'Exam settings saved');
  await page.goto('/settings/profile');
  await page.getByLabel('Full name').fill('Ravi Kumar');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('banner')).toContainText('Ravi Kumar');
  await page.goto('/settings/security');
  await page.getByLabel('Current password').fill('Admin@123');
  await page.getByLabel('New password', { exact: true }).fill('Newpass1');
  await page.getByLabel('Confirm new password').fill('Newpass1');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await toast(page, 'Password changed');
  for (const [path, message] of [
    ['branding', 'Branding saved'],
    ['academic', 'Academic defaults saved'],
  ] as const) {
    await page.goto(`/settings/${path}`);
    await main(page).getByRole('button', { name: 'Save changes' }).click();
    await toast(page, message);
  }
  await page.goto('/settings/roles');
  await page.getByLabel('Text shown instead of prices').fill('Price on request');
  await main(page).getByRole('button', { name: /Save/ }).click();
  await toast(page, 'Platform rules saved');
  await page.goto('/packages');
  await expect(page.getByText('Price on request').first()).toBeVisible();
});

test('packages: view, edit and save a draft', async ({ page }) => {
  await page.goto('/packages');
  await page.getByRole('button', { name: 'View Primary Explorer' }).click();
  await expect(dialog(page)).toContainText('Shapes Around Us');
  await page.keyboard.press('Escape');
  await page.goto('/packages/new');
  await page.getByLabel('Package name').fill('Idea');
  const next = page.getByRole('button', { name: 'Next' });
  await next.click();
  await page.getByRole('button', { name: 'CBSE' }).click();
  await page.getByRole('button', { name: 'Class 4', exact: true }).click();
  await page.getByRole('button', { name: 'Mathematics' }).click();
  for (let i = 0; i < 3; i++) await next.click();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: 'Idea' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit Idea' }).click();
  await expect(page.getByLabel('Package name')).toHaveValue('Idea');
});
