/* School Admin and creator account management against the mock API. */
import { CREATOR_PERMISSION_KEYS, SCHOOL_ADMIN_PERMISSION_KEYS } from '@als/content';
import { beforeEach, describe, expect, it } from 'vitest';
import { login } from '@/modules/auth/service';
import { DEFAULT_PERMISSIONS, PERMISSIONS } from '@/modules/content-creators/permissions';
import {
  createCreator,
  getCreator,
  listCreators,
  updateCreator,
  updatePermissions,
} from '@/modules/content-creators/service';
import { getDashboard } from '@/modules/dashboard/service';
import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS } from '@/modules/school-admins/permissions';
import {
  createSchoolAdmin,
  getSchoolAdmin,
  listSchoolAdmins,
  updateAdminPermissions,
  updateSchoolAdmin,
} from '@/modules/school-admins/service';
import { saveSettings } from '@/modules/settings/service';
import { resendInvitation, setAccountStatus } from '@/services/accounts';
import { useAuth } from '@/store/auth';

const person = { name: 'Asha Menon', email: 'asha.m@lotus.demo', mobile: '+91 90000 00090' };
const admin = async (id: string) => (await listSchoolAdmins()).find((a) => a.id === id)!;

beforeEach(async () => {
  const result = await login('ALS-SA-001', 'Admin@123');
  if (result.kind !== 'session') throw new Error('expected a session');
  useAuth.getState().signIn(result.session, false);
});

describe('permission catalogs', () => {
  it('use exactly the keys shared with the School Admin and Content Creator portals', () => {
    expect(ADMIN_PERMISSIONS.map((p) => p.key)).toEqual([...SCHOOL_ADMIN_PERMISSION_KEYS]);
    expect(PERMISSIONS.map((p) => p.key).sort()).toEqual([...CREATOR_PERMISSION_KEYS].sort());
    expect(Object.keys(DEFAULT_PERMISSIONS).sort()).toEqual([...CREATOR_PERMISSION_KEYS].sort());
  });
});

describe('School Admins', () => {
  it('adds an admin to any school, with default or chosen permissions', async () => {
    const made = await createSchoolAdmin({ ...person, schoolId: 'ALS-SCH-0004' });
    expect(made.id).toBe('ALS-SCH-0004-ADM02');
    expect(await admin(made.id)).toMatchObject({
      schoolName: 'Lotus International',
      status: 'invited',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    });
    const limited = { ...DEFAULT_ADMIN_PERMISSIONS, settings: false, reports: false };
    const second = await createSchoolAdmin({
      name: 'Ravi K',
      email: 'ravi.k@lotus.demo',
      mobile: '+91 90000 00091',
      schoolId: 'ALS-SCH-0004',
      permissions: limited,
    });
    expect((await admin(second.id)).permissions).toEqual(limited);
  });

  it('rejects an email that another account already uses, and an unknown school', async () => {
    await expect(
      createSchoolAdmin({ ...person, email: 'priya.r@als.demo', schoolId: 'ALS-SCH-0004' }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(createSchoolAdmin({ ...person, schoolId: 'ALS-SCH-9999' })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('edits details and moves an admin to another school without changing the ID', async () => {
    const { id } = await createSchoolAdmin({ ...person, schoolId: 'ALS-SCH-0004' });
    await updateSchoolAdmin(id, { ...person, name: 'Asha M', schoolId: 'ALS-SCH-0001' });
    expect(await admin(id)).toMatchObject({ id, name: 'Asha M', schoolId: 'ALS-SCH-0001' });
    const detail = await getSchoolAdmin(id);
    expect(detail.activity[0].text).toContain('moved from Lotus International to Greenfield Public School');
  });

  it('does not move the only admin of a school', async () => {
    const only = await admin('ALS-SCH-0003-ADM01');
    await expect(
      updateSchoolAdmin(only.id, {
        name: only.name,
        email: only.email,
        mobile: only.mobile,
        schoolId: 'ALS-SCH-0001',
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('grants and revokes single permissions and records the change', async () => {
    const before = await admin('ALS-SCH-0001-ADM01');
    await updateAdminPermissions(before.id, { ...before.permissions, reports: false });
    expect((await admin(before.id)).permissions).toEqual({ ...before.permissions, reports: false });
    const { activity } = await getSchoolAdmin(before.id);
    expect(activity[0]).toMatchObject({
      account: 'school_admin',
      text: expect.stringContaining('Reports access off'),
    });
    await expect(updateAdminPermissions(before.id, { dashboard: true } as never)).rejects.toMatchObject({
      status: 422,
    });
  });

  it('deactivates and activates, but not while the school is suspended', async () => {
    await setAccountStatus('school_admin', 'ALS-SCH-0001-ADM01', 'suspended');
    expect((await admin('ALS-SCH-0001-ADM01')).status).toBe('suspended');
    await setAccountStatus('school_admin', 'ALS-SCH-0001-ADM01', 'active');
    expect((await admin('ALS-SCH-0001-ADM01')).status).toBe('active');
    const locked = await admin('ALS-SCH-0005-ADM01');
    expect(locked.statusLocked).toMatch(/suspended/);
    await expect(setAccountStatus('school_admin', locked.id, 'active')).rejects.toMatchObject({
      status: 422,
    });
  });

  it('resends an invitation only to an account that has not accepted it', async () => {
    await expect(resendInvitation('school_admin', 'ALS-SCH-0006-ADM01')).resolves.toBeTruthy();
    await expect(resendInvitation('school_admin', 'ALS-SCH-0001-ADM01')).rejects.toMatchObject({
      status: 422,
    });
  });
});

describe('Content Creators', () => {
  it('derives school levels from the allocated classes', async () => {
    const made = await createCreator({
      name: 'Lavanya K',
      email: 'lavanya@als.demo',
      mobile: '+91 90000 00026',
      allocation: { boardId: 'cbse', classes: [5, 6, 11], subjects: ['Mathematics'] },
      permissions: DEFAULT_PERMISSIONS,
    });
    expect(made.levels).toEqual(['primary', 'middle', 'higher-secondary']);
    const filtered = (await listCreators()).filter((c) => c.levels.includes('higher-secondary'));
    expect(filtered.map((c) => c.id)).toEqual(['ALS-CC-004', made.id]);
  });

  it('edits creator details and keeps the email unique', async () => {
    await updateCreator('ALS-CC-001', {
      name: 'Priya R',
      email: 'priya.r@als.demo',
      mobile: '+91 90000 00021',
    });
    expect((await getCreator('ALS-CC-001')).name).toBe('Priya R');
    await expect(
      updateCreator('ALS-CC-001', { name: 'Priya R', email: 'arun.k@als.demo', mobile: '+91 90000 00021' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('counts created, edited, draft, submitted and published content', async () => {
    const priya = await getCreator('ALS-CC-001');
    expect(priya.contentStats).toEqual({
      created: 3,
      edited: 3,
      draft: 0,
      submitted: 1,
      changesRequested: 0,
      published: 2,
    });
    expect((await getCreator('ALS-CC-002')).contentStats).toMatchObject({ draft: 1, submitted: 1 });
  });

  it('turns single permissions on and off, and blocks a new publish grant when approval is required', async () => {
    const c = await getCreator('ALS-CC-002');
    await updatePermissions(c.id, { ...c.permissions, submit: false });
    expect((await getCreator(c.id)).permissions.submit).toBe(false);
    await saveSettings({ policies: { publishing: 'approval_required' } });
    await expect(updatePermissions(c.id, { ...c.permissions, publish: true })).rejects.toMatchObject({
      status: 422,
    });
  });
});

describe('dashboard', () => {
  it('counts School Admin and creator accounts and lists account changes', async () => {
    const { accounts } = await getDashboard('30d');
    expect(accounts.schoolAdmins).toEqual({ total: 8, active: 5, inactive: 2, invited: 1 });
    expect(accounts.creators).toEqual({ total: 5, active: 3, inactive: 1, invited: 1 });
    expect(accounts.recent.every((a) => a.account)).toBe(true);
    await setAccountStatus('creator', 'ALS-CC-001', 'suspended');
    const after = await getDashboard('30d');
    expect(after.accounts.creators.active).toBe(2);
    expect(after.accounts.recent[0].text).toBe('Creator Priya Raman was suspended');
  });
});
