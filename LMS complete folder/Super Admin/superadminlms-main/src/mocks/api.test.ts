import { beforeEach, describe, expect, it } from 'vitest';
import { login } from '@/modules/auth/service';
import { createCreator, listCreators } from '@/modules/content-creators/service';
import { listContent, reviewContent } from '@/modules/content-library/service';
import { createPackage, listPackages } from '@/modules/packages/service';
import { createSchool, listSchoolAdmins, listSchools, suspendSchool } from '@/modules/schools/service';
import { assignPackages, listSubscriptions, setSeatLimit } from '@/modules/subscriptions/service';
import { getUsers } from '@/modules/users/service';
import { useAuth } from '@/store/auth';
import { addMonths, today } from '@/utils/dates';

async function signIn() {
  const result = await login('ALS-SA-001', 'Admin@123');
  if (result.kind !== 'session') throw new Error('expected a session');
  useAuth.getState().signIn(result.session, false);
}

const newSchool = (packageIds: string[]) => ({
  school: {
    name: 'Maple Leaf',
    city: 'Chennai',
    address: '24 Lake View Road',
    contactPerson: '',
    phone: '+91 90000 00009',
    email: 'office@maple.demo',
    boardId: 'cbse',
    academicYear: '2026–27',
    classes: [1, 2],
  },
  plan: { packageIds, seatLimit: 300, startsAt: today(), endsAt: addMonths(today(), 12) },
  admin: { name: 'Nisha Verma', email: 'nisha@maple.demo', mobile: '+91 90000 00010' },
});

describe('signed out', () => {
  it('rejects every data request', async () => {
    await expect(listSchools()).rejects.toMatchObject({ status: 401 });
  });
  it('rejects a wrong password and an unknown ID with the same message', async () => {
    const message = (id: string) =>
      login(id, 'nope').then(
        () => '',
        (e: Error) => e.message,
      );
    expect(await message('ALS-SA-001')).not.toBe('');
    expect(await message('ALS-SA-001')).toBe(await message('ALS-SA-999'));
  });
  it('gives the second account no session until its password is changed', async () => {
    const result = await login('ALS-SA-002', 'Temp@123');
    expect(result.kind).not.toBe('session');
    expect(result).not.toHaveProperty('session');
  });
});

describe('signed in', () => {
  beforeEach(signIn);

  it('creates a school, its admin and its subscription together', async () => {
    const pkg = (await listPackages()).find((p) => p.status === 'published')!;
    const made = await createSchool(newSchool([pkg.id]));
    expect(made).toMatchObject({ schoolId: 'ALS-SCH-0009', adminId: 'ALS-SCH-0009-ADM01' });
    expect((await listSchools()).some((s) => s.id === made.schoolId)).toBe(true);
    expect((await listSchoolAdmins()).some((a) => a.id === made.adminId)).toBe(true);
    expect(JSON.stringify(await getUsers())).toContain(made.adminId);
    expect((await listSubscriptions()).find((s) => s.schoolId === made.schoolId)).toMatchObject({
      seatLimit: 300,
    });
  });

  it('refuses a draft package and saves nothing', async () => {
    const draft = (await listPackages()).find((p) => p.status === 'draft')!;
    const before = (await listSchools()).length;
    await expect(createSchool(newSchool([draft.id]))).rejects.toThrow();
    expect(await listSchools()).toHaveLength(before);
  });

  it('stores the allocation and permissions of a creator', async () => {
    const allocation = { boardId: 'cbse', classes: [4], subjects: ['Mathematics'] };
    const { permissions } = (await listCreators())[0];
    const made = await createCreator({
      name: 'Lavanya K',
      email: 'lavanya@als.demo',
      mobile: '+91 90000 00026',
      allocation,
      permissions,
    });
    expect((await listCreators()).find((c) => c.id === made.id)).toMatchObject({ allocation, permissions });
  });

  it('needs a reason to request changes, and only packages published content', async () => {
    const item = (await listContent()).find((c) => c.status === 'in_review')!;
    await expect(reviewContent(item.id, 'request_changes', ' ')).rejects.toThrow();
    const input = {
      name: 'Booster',
      description: '',
      boardIds: [item.boardId],
      classes: [item.classNo],
      subjects: [item.subject],
      courseIds: [item.id],
      features: (await listPackages())[0].features,
      seatLimit: 100,
      validityMonths: 12,
      status: 'published' as const,
    };
    await expect(createPackage(input)).rejects.toThrow();
    await reviewContent(item.id, 'approve', '');
    const pkg = await createPackage(input);
    const school = (await listSubscriptions())[0];
    await assignPackages({
      schoolId: school.schoolId,
      packageIds: [pkg.id],
      seatLimit: school.seatLimit,
      mode: 'replace',
    });
    expect((await listSubscriptions()).find((s) => s.schoolId === school.schoolId)!.packageNames).toEqual([
      'Booster',
    ]);
  });

  it('does not set a seat limit below the seats in use', async () => {
    const plan = (await listSubscriptions()).find((s) => s.seatsUsed > 1)!;
    await expect(setSeatLimit(plan.id, plan.seatsUsed - 1)).rejects.toThrow();
  });

  it('suspends a school', async () => {
    expect(await suspendSchool('ALS-SCH-0007')).toMatchObject({ status: 'suspended' });
  });
});
