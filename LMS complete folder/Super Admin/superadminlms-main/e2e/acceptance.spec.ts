import { readFile } from 'node:fs/promises';
import { expect, openDashboard, signIn, test, toast } from './fixtures';

test.describe('1. Sign in', () => {
  test('any well-formed email and password opens the dashboard', async ({ page }) => {
    await openDashboard(page);
    await expect(page.getByText('Demo data', { exact: true })).toBeVisible();
  });

  test('invalid input stays on the sign-in page, and pages stay protected', async ({ page }) => {
    await signIn(page, 'not-an-email', 'x');
    await expect(page.getByText('Enter a valid email ID.')).toBeVisible();
    await expect(page.getByText(/incorrect/i)).toHaveCount(0);
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/schools');
    await expect(page).toHaveURL(/\/login/);
  });
});

test('2. Add School creates a linked school, admin and subscription', async ({ page }) => {
  await openDashboard(page);
  await page.getByRole('link', { name: 'Add School', exact: true }).click();
  const next = page.getByRole('button', { name: 'Next' });
  await next.click();
  await expect(page.getByText(/Enter the school name|Enter a school name/i)).toBeVisible();
  await page.getByLabel('School name').fill('Maple Leaf Public School');
  await page.getByLabel('City').fill('Chennai');
  await page.getByLabel('Address').fill('24 Lake View Road');
  await page.getByLabel('Phone').fill('+91 90000 00009');
  await page.getByLabel('School email').fill('office@mapleleaf.demo');
  await next.click();
  await page.getByRole('button', { name: 'Class 4', exact: true }).click();
  await page.reload(); // The draft survives a reload.
  await expect(page.getByRole('button', { name: 'Class 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await next.click();
  await expect(page.getByRole('button', { name: /Higher Secondary Pro/ })).toBeDisabled();
  await page.getByRole('button', { name: /Primary Explorer/ }).click();
  await page.getByLabel('Student limit').fill('600');
  await next.click();
  await page.getByLabel('Full name').fill('Nisha Verma');
  await page.getByLabel('Email').fill('nisha.v@mapleleaf.demo');
  await page.getByLabel('Mobile').fill('+91 90000 00010');
  await next.click();
  await page.getByRole('button', { name: 'Create School' }).click();
  await expect(page.getByText('Maple Leaf Public School is ready')).toBeVisible();
  await expect(page.getByText('ALS-SCH-0009-ADM01')).toBeVisible();
  await expect(page.getByText(/Simulated credential issue/)).toBeVisible();

  await page.getByRole('link', { name: 'Back to list' }).click();
  await expect(page.getByRole('row', { name: /Maple Leaf Public School/ })).toContainText('Setup');
  await page.getByRole('tab', { name: /School Admins/ }).click();
  await expect(page.getByRole('row', { name: /Nisha Verma/ })).toContainText('Maple Leaf');
  await page.getByRole('link', { name: 'User Management' }).click();
  await page.getByRole('tab', { name: /School Admins/ }).click();
  await expect(page.getByRole('row', { name: /Nisha Verma/ })).toBeVisible();
  await page.getByRole('link', { name: 'Subscriptions' }).click();
  const plan = page.getByRole('row', { name: /Maple Leaf/ });
  await expect(plan).toContainText('Primary Explorer');
  await expect(plan).toContainText('600');
});

test('3. Add Creator stores the allocation and permissions', async ({ page }) => {
  await openDashboard(page);
  await page.getByRole('link', { name: 'Add Creator' }).click();
  const next = page.getByRole('button', { name: 'Next' });
  await page.getByLabel('Full name').fill('Lavanya Krishnan');
  await page.getByLabel('Email').fill('lavanya.k@als.demo');
  await page.getByLabel('Mobile').fill('+91 90000 00026');
  await next.click();
  await page.getByRole('button', { name: 'Class 4', exact: true }).click();
  await page.getByRole('button', { name: 'Mathematics' }).click();
  await next.click();
  await page.getByLabel('Configure games').setChecked(true);
  await page.getByLabel('Create quizzes and assessments').setChecked(false);
  await next.click();
  await page.locator('button[type=submit]').click();
  await expect(page.getByText('Lavanya Krishnan can start writing')).toBeVisible();

  await page.getByRole('link', { name: 'Back to creators' }).click();
  const row = page.getByRole('row', { name: /Lavanya Krishnan/ });
  await expect(row).toContainText('CBSE · Mathematics · Class 4');
  await page.getByRole('tab', { name: 'Permissions' }).click();
  await page.getByRole('button', { name: 'Content types' }).click();
  await expect(page.getByRole('checkbox', { name: 'Configure games for Lavanya Krishnan' })).toBeChecked();
  await expect(
    page.getByRole('checkbox', { name: 'Quizzes and tests for Lavanya Krishnan' }),
  ).not.toBeChecked();
  await page.getByRole('link', { name: 'User Management' }).click();
  await page.getByRole('tab', { name: /Creators/ }).click();
  await expect(page.getByRole('row', { name: /Lavanya Krishnan/ })).toBeVisible();
});

test('4. Approved content can be packaged, and assigning a package updates the plan', async ({ page }) => {
  await openDashboard(page);
  await page.getByRole('link', { name: 'Content Library' }).click();
  await page.getByRole('button', { name: /Fractions: Visual Models/ }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Approve and publish' }).click();
  await toast(page, /Fractions: Visual Models/);

  await page.goto('/packages/new');
  const next = page.getByRole('button', { name: 'Next' });
  await page.getByLabel('Package name').fill('Fractions Booster');
  await next.click();
  await page.getByRole('button', { name: 'CBSE' }).click();
  await page.getByRole('button', { name: 'Class 4', exact: true }).click();
  await page.getByRole('button', { name: 'Mathematics' }).click();
  await next.click();
  await page.getByLabel(/Fractions: Visual Models/).check();
  await next.click();
  await next.click();
  await page.getByRole('button', { name: /Publish/ }).click();
  await expect(page).toHaveURL(/\/packages$/);
  await page.getByRole('button', { name: 'Assign to school: Fractions Booster' }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('School')
    .selectOption({ label: 'Oakridge Academy' })
    .catch(async () => {
      const value = await dialog.locator('option', { hasText: 'Oakridge' }).getAttribute('value');
      await dialog.getByLabel('School').selectOption(value);
    });
  await dialog.getByRole('button', { name: 'Assign package' }).click();
  await toast(page, /Oakridge Academy now has/);
  await page.getByRole('link', { name: 'Subscriptions' }).click();
  await expect(page.getByRole('row', { name: /Oakridge/ })).toContainText('Fractions Booster');
});

test('Content sent back needs a reason', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/library');
  await page.getByRole('button', { name: /States of Matter/ }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Request changes' }).click();
  await expect(drawer.getByText('Give a reason so the creator knows what to change.')).toBeVisible();
  await drawer.getByLabel(/Reason/).fill('Please add captions.');
  await drawer.getByRole('button', { name: 'Request changes' }).click();
  await toast(page, 'Changes requested from Arun Kumar');
  await page.goto('/library');
  await expect(page.getByRole('button', { name: /States of Matter/ })).toContainText('Changes requested');
});

test('Suspending a school asks first, names it and can be undone', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/schools');
  const row = page.getByRole('row', { name: /Oakridge Academy/ });
  const menu = row.getByRole('button').last();
  await menu.click();
  await page.getByRole('menuitem', { name: 'Suspend school' }).click();
  await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toContainText(
    'Suspend Oakridge Academy?',
  );
  await page.keyboard.press('Escape');
  await expect(row).toContainText('Active');
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('menuitem', { name: 'Suspend school' }).click();
  await page.getByRole('button', { name: 'Suspend school' }).click();
  await expect(row).toContainText('Suspended');
  await menu.click();
  await page.getByRole('menuitem', { name: 'Reactivate school' }).click();
  await page.getByRole('button', { name: 'Reactivate school' }).click();
  await expect(row).toContainText('Active');
});

test('Renewing moves an expired plan back to Active', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/subscriptions?tab=expired');
  await page
    .getByRole('row', { name: /Bright Future/ })
    .getByRole('button', { name: /Renew/ })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Renew', exact: true }).click();
  await toast(page, /Bright Future School renewed until/);
  await page.getByRole('tab', { name: /Active/ }).click();
  await expect(page.getByRole('row', { name: /Bright Future/ })).toContainText('Pending');
});

test('CSV export is a real file and PDF stays disabled', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/reports?board=icse');
  await expect(page.getByRole('row', { name: /Bright Future School/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'PDF (unavailable in demo)' })).toBeDisabled();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  const text = await readFile(await download.path(), 'utf8');
  expect(text).toContain('Bright Future School');
  expect(text).not.toContain('Greenfield');
});

test('Reset demo data restores the sample records', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/library');
  await page.getByRole('button', { name: /Fractions: Visual Models/ }).click();
  await page.getByRole('button', { name: 'Approve and publish' }).click();
  await toast(page, /Fractions/);
  await page.goto('/settings/reset');
  await page.getByRole('main').getByRole('button', { name: /Reset/ }).click();
  await page
    .getByRole('dialog')
    .or(page.getByRole('alertdialog'))
    .getByRole('button', { name: /Reset/ })
    .click();
  await toast(page, /reset|restored/i);
  await page.goto('/library');
  await expect(page.getByRole('tab', { name: 'In Review (3)' })).toBeVisible();
});
