import type { Page } from '@playwright/test';
import { expect, openDashboard, test, toast } from './fixtures';

/** School Admin and Content Creator account and permission management. */
test.beforeEach(({ page }) => openDashboard(page));

const dialog = (page: Page) => page.getByRole('dialog').last();
const row = (page: Page, name: RegExp) => page.getByRole('row', { name });

test('dashboard shows account counts and its quick actions open the right screens', async ({ page }) => {
  const accounts = page.getByRole('region', { name: 'Accounts and access' });
  await expect(accounts.getByRole('link', { name: /Total School Admins\s*8/ })).toBeVisible();
  await expect(accounts.getByRole('link', { name: /Active School Admins\s*5/ })).toBeVisible();
  await expect(accounts.getByRole('link', { name: /Inactive School Admins\s*2/ })).toBeVisible();
  await expect(accounts.getByRole('link', { name: /Total Content Creators\s*5/ })).toBeVisible();
  await expect(accounts.getByRole('link', { name: /Active Content Creators\s*3/ })).toBeVisible();
  await expect(accounts.getByRole('link', { name: /Pending creator invitations\s*1/ })).toBeVisible();
  await expect(accounts.getByRole('region', { name: 'Recent account activity' })).toContainText(
    'Vignesh Raj',
  );

  await accounts.getByRole('link', { name: /Inactive School Admins/ }).click();
  await expect(page).toHaveURL(/tab=admins&status=suspended/);
  await expect(page.getByRole('row')).toHaveCount(3);

  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Add School Admin' }).click();
  await expect(dialog(page)).toContainText('Add School Admin');
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Admin permissions' }).click();
  await expect(page.getByRole('tab', { name: 'Admin Permissions' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Creator permissions' }).click();
  await expect(page.getByRole('tab', { name: 'Permissions' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Invite Creator' }).click();
  await expect(page).toHaveURL(/\/creators\/new$/);
});

test('School Admin: create with permissions, edit, move school, search and filter', async ({ page }) => {
  await page.goto('/schools?tab=admins');
  await page.getByRole('button', { name: 'Add School Admin' }).click();
  const form = dialog(page);
  await form.getByRole('button', { name: 'Add School Admin' }).click();
  await expect(form).toContainText('Choose a school.');
  await form
    .getByRole('combobox', { name: 'School' })
    .selectOption({ label: 'Lotus International, Bengaluru' });
  await form.getByLabel('Full name').fill('Asha Menon');
  await form.getByLabel('Email').fill('asha.m@lotus.demo');
  await form.getByLabel('Mobile').fill('+91 90000 00090');
  await expect(form).toContainText('ALS-SCH-0004-ADM02');
  await form.getByRole('switch', { name: 'School settings' }).click();
  await form.getByRole('button', { name: 'Add School Admin' }).click();
  await toast(page, 'Asha Menon added as School Admin');
  await expect(dialog(page)).toContainText('Temporary password');
  await dialog(page).getByRole('button', { name: 'Done' }).click();

  const asha = row(page, /Asha Menon/);
  await expect(asha).toContainText('Lotus International');
  await expect(asha).toContainText('5 of 6');
  await expect(asha).toContainText('Invited');

  await page.getByRole('button', { name: 'More actions for Asha Menon' }).click();
  await page.getByRole('menuitem', { name: 'Edit details' }).click();
  await dialog(page).getByLabel('Full name').fill('Asha M');
  await dialog(page)
    .getByRole('combobox', { name: 'School' })
    .selectOption({ label: 'Greenfield Public School, Chennai' });
  await expect(dialog(page)).toContainText('Their Admin ID ALS-SCH-0004-ADM02');
  await dialog(page).getByRole('button', { name: 'Save changes' }).click();
  await toast(page, 'Asha M saved');
  await expect(row(page, /Asha M/)).toContainText('Greenfield Public School');

  await page.getByPlaceholder('Search by admin, ID or school').fill('greenfield');
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByPlaceholder('Search by admin, ID or school').fill('');
  await page.getByLabel('Status').selectOption('invited');
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByLabel('School', { exact: true }).selectOption({ label: 'Vidya Mandir Matric' });
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page).toHaveURL(/school=ALS-SCH-0006/);
  await page.reload();
  await expect(row(page, /Anitha Mohan/)).toBeVisible();
});

test('School Admin: permissions, deactivate, activate, resend invitation, locked school', async ({
  page,
}) => {
  await page.goto('/schools?tab=admins');
  await page.getByRole('button', { name: 'Manage Lakshmi Narayanan' }).click();
  const drawer = dialog(page);
  const reports = drawer.getByRole('switch', { name: 'Reports access for Lakshmi Narayanan' });
  await expect(reports).toBeChecked();
  await reports.click();
  await toast(page, 'Permissions for Lakshmi Narayanan saved');
  await expect(reports).not.toBeChecked();
  await expect(drawer).toContainText('Reports access off');
  await page.reload();
  await expect(
    dialog(page).getByRole('switch', { name: 'Reports access for Lakshmi Narayanan' }),
  ).not.toBeChecked();

  await dialog(page).getByRole('button', { name: 'Deactivate' }).click();
  await dialog(page).getByRole('button', { name: 'Deactivate account' }).click();
  await toast(page, 'Lakshmi Narayanan deactivated');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(row(page, /Lakshmi Narayanan/)).toContainText('Suspended');
  await page.getByRole('button', { name: 'More actions for Lakshmi Narayanan' }).click();
  await page.getByRole('menuitem', { name: 'Activate' }).click();
  await dialog(page).getByRole('button', { name: 'Activate account' }).click();
  await expect(row(page, /Lakshmi Narayanan/)).toContainText('Active');

  await page.getByRole('button', { name: 'More actions for Anitha Mohan' }).click();
  await page.getByRole('menuitem', { name: 'Resend invitation' }).click();
  await dialog(page).getByRole('button', { name: 'Resend invitation' }).click();
  await toast(page, 'Invitation sent again (simulated)');

  await page.getByRole('button', { name: 'More actions for Suresh Babu' }).click();
  await expect(page.getByRole('menuitem', { name: /Activate/ })).toContainText('Reactivate the school first');
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Admin Permissions' }).click();
  const box = page.getByRole('checkbox', { name: 'Settings for Joseph Daniel' });
  await expect(box).not.toBeChecked();
  await box.click();
  await toast(page, 'Permissions for Joseph Daniel saved');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Settings for Joseph Daniel' })).toBeChecked();
});

test('Content Creator: levels, details, permissions, invitation, tracking and activity', async ({ page }) => {
  await page.goto('/creators');
  await page.getByLabel('School level').selectOption('higher-secondary');
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(row(page, /Karthik S/)).toContainText('Higher Secondary');
  await page.getByLabel('School level').selectOption('');

  await page.getByRole('link', { name: 'View Meena Lakshmi' }).click();
  await dialog(page).getByRole('button', { name: 'Edit allocation' }).click();
  await dialog(page)
    .getByRole('button', { name: /Middle School/ })
    .click();
  await expect(dialog(page).getByRole('button', { name: 'Class 7', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dialog(page).getByRole('button', { name: 'Save allocation' }).click();
  await toast(page, 'Allocation for Meena Lakshmi saved');
  await expect(dialog(page)).toContainText('Middle School');

  await dialog(page).getByRole('button', { name: 'Edit details' }).click();
  await dialog(page).getByLabel('Mobile').fill('+91 90000 00099');
  await dialog(page).getByRole('button', { name: 'Save details' }).click();
  await toast(page, 'Meena Lakshmi saved');

  const submit = page.getByRole('switch', { name: 'Submit for approval for Meena Lakshmi' });
  await submit.click();
  await toast(page, 'Permissions for Meena Lakshmi saved');
  await expect(submit).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Publish content for Meena Lakshmi' })).toBeVisible();

  await page.goto('/creators/ALS-CC-005');
  await dialog(page).getByRole('button', { name: 'Resend invitation' }).click();
  await dialog(page).getByRole('button', { name: 'Resend invitation' }).click();
  await toast(page, 'Invitation sent again (simulated)');

  await page.goto('/creators?tab=content');
  await expect(row(page, /Priya Raman/)).toContainText('3');
  await page.getByRole('tab', { name: 'Activity' }).click();
  await page.getByLabel('Kind').selectOption('account');
  await expect(page.getByRole('row', { name: /Permissions for Meena Lakshmi were updated/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /submitted Fractions/ })).toHaveCount(0);
  await page.getByLabel('Kind').selectOption('content');
  await expect(page.getByRole('row', { name: /submitted Fractions/ })).toBeVisible();
});
