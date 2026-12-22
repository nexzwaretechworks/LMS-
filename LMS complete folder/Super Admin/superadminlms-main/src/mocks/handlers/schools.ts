import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS } from '@/modules/school-admins/permissions';
import { readDb, writeDb } from '@/store/demoDb';
import type {
  AdminInput,
  CreateSchoolAdminInput,
  CreateSchoolInput,
  CreateSchoolResult,
  DemoDb,
  SchoolAdminDetail,
  SchoolAdminPermissions,
  SchoolDetail,
  SchoolInput,
  SchoolLifecycle,
  SuperAdmin,
  UpdateSchoolAdminInput,
} from '@/types';
import { daysBetween } from '@/utils/dates';
import { nextAdminId, nextId, nextSchoolId, temporaryPassword } from '@/utils/ids';
import { today } from '@/utils/dates';
import { assertEmailFree, endpoint, find, log, permissionChanges, Problem, readPermissions } from '../http';
import { clampPercent, packageView, schoolAdminView, schoolView, wobble } from '../selectors';

const getSchool = (db: DemoDb, id: string) => find(db.schools, (s) => s.id === id, 'This school');

export function assertAssignable(db: DemoDb, packageIds: string[], alreadyHeld: string[] = []) {
  if (packageIds.length === 0) throw new Problem(422, 'Select at least one package.');
  for (const id of packageIds) {
    const pkg = find(db.packages, (p) => p.id === id, 'This package');
    if (pkg.status !== 'published' && !alreadyHeld.includes(id)) {
      throw new Problem(422, `${pkg.name} is a draft. Publish it before assigning it.`);
    }
  }
}

const getAdmin = (db: DemoDb, id: string) => find(db.schoolAdmins, (a) => a.id === id, 'This School Admin');

function addAdmin(
  db: DemoDb,
  actor: SuperAdmin,
  schoolId: string,
  { name, email, mobile }: AdminInput,
  permissions: SchoolAdminPermissions = DEFAULT_ADMIN_PERMISSIONS,
) {
  assertEmailFree(db, email);
  const id = nextAdminId(schoolId, db.schoolAdmins.map((a) => a.id)); // prettier-ignore
  db.schoolAdmins.push({
    id,
    schoolId,
    name,
    email,
    mobile,
    status: 'invited',
    lastActive: null,
    permissions: readPermissions(ADMIN_PERMISSIONS, permissions),
  });
  log(db, actor, 'School Admins', `School Admin ${name} was invited`, {
    schoolId,
    adminId: id,
    account: 'school_admin',
  });
  return id;
}

function planName(startsAt: string, endsAt: string) {
  const days = daysBetween(startsAt, endsAt);
  return days >= 350 && days <= 380 ? 'Annual plan' : days < 120 ? 'Short plan' : 'Custom plan';
}

const LIFECYCLE_TEXT: Record<SchoolLifecycle, string> = {
  active: 'was activated',
  setup: 'was reactivated',
  suspended: 'was suspended',
};

function setLifecycle(id: string, next: SchoolLifecycle, actor: SuperAdmin) {
  return writeDb((db) => {
    const school = getSchool(db, id);
    if (next === 'suspended' && school.lifecycle !== 'suspended') school.resumeAs = school.lifecycle;
    school.lifecycle = next;
    log(db, actor, 'Schools', `${school.name} ${LIFECYCLE_TEXT[next]}`, { schoolId: id });
    return schoolView(db, school);
  });
}

export const schoolHandlers = [
  endpoint('get', '/schools', () => {
    const db = readDb();
    return db.schools.map((s) => schoolView(db, s));
  }),
  endpoint('get', '/schools/next-id', () => {
    const schoolId = nextSchoolId(readDb().schools.map((s) => s.id));
    return { schoolId, adminId: nextAdminId(schoolId, []) };
  }),
  endpoint('post', '/schools', ({ body, actor }): CreateSchoolResult => {
    const { school, plan, admin } = body as CreateSchoolInput;
    return writeDb((db) => {
      assertAssignable(db, plan.packageIds);
      if (
        db.schools.some((s) => s.name.toLowerCase() === school.name.toLowerCase() && s.city === school.city)
      ) {
        throw new Problem(409, `${school.name} in ${school.city} already exists.`);
      }
      if (plan.endsAt <= plan.startsAt) throw new Problem(422, 'The plan must end after it starts.');
      const schoolId = nextSchoolId(db.schools.map((s) => s.id));
      db.schools.push({
        ...school,
        id: schoolId,
        studentCount: 0,
        teacherCount: 0,
        lifecycle: 'setup',
        createdAt: today(),
        metrics: { completion: 0, quiz: 0, views: 0 },
      });
      const adminId = addAdmin(db, actor, schoolId, admin);
      db.subscriptions.push({
        id: nextId('SUB-', db.subscriptions.map((s) => s.id), 4), // prettier-ignore
        schoolId,
        planName: planName(plan.startsAt, plan.endsAt),
        ...plan,
        payment: 'pending',
        suspended: false,
      });
      const names = plan.packageIds.map((id) => db.packages.find((p) => p.id === id)?.name);
      log(db, actor, 'Schools', `${school.name} was onboarded with ${names.join(' and ')}`, { schoolId });
      if (db.settings.preferences.newSchools) {
        db.alerts.unshift({
          id: nextId('ALT-', db.alerts.map((a) => a.id), 3), // prettier-ignore
          title: `${school.name} was added`,
          detail: `${admin.name} is invited as School Admin`,
          at: new Date().toISOString(),
          read: false,
          to: `/schools/${schoolId}`,
        });
      }
      return { schoolId, schoolName: school.name, adminId, temporaryPassword: temporaryPassword() };
    });
  }),
  endpoint('get', '/schools/:id', ({ params }): SchoolDetail => {
    const db = readDb();
    const school = schoolView(db, getSchool(db, params.id));
    return {
      school,
      admins: db.schoolAdmins.filter((a) => a.schoolId === school.id).map((a) => schoolAdminView(db, a)),
      teachers: db.teachers.filter((t) => t.schoolId === school.id),
      students: db.students.filter((s) => s.schoolId === school.id),
      packages: db.packages
        .filter((p) => school.subscription?.packageIds.includes(p.id))
        .map((p) => packageView(db, p)),
      completionByClass: school.studentCount
        ? school.classes.map((classNo) => ({
            classNo,
            completion: clampPercent(school.metrics.completion + wobble(`${school.id}${classNo}`, 9)),
          }))
        : [],
      logs: db.activity.filter((a) => a.schoolId === school.id),
      nextAdminId: nextAdminId(school.id, db.schoolAdmins.map((a) => a.id)), // prettier-ignore
    };
  }),
  endpoint('put', '/schools/:id', ({ params, body, actor }) =>
    writeDb((db) => {
      const school = getSchool(db, params.id);
      Object.assign(school, body as SchoolInput);
      log(db, actor, 'Schools', `${school.name} details were updated`, { schoolId: school.id });
      return schoolView(db, school);
    }),
  ),
  endpoint('post', '/schools/:id/suspend', ({ params, actor }) =>
    setLifecycle(params.id, 'suspended', actor),
  ),
  endpoint('post', '/schools/:id/reactivate', ({ params, actor }) =>
    setLifecycle(params.id, getSchool(readDb(), params.id).resumeAs ?? 'active', actor),
  ),
  endpoint('post', '/schools/:id/complete-setup', ({ params, actor }) => {
    const db = readDb();
    if (!schoolView(db, getSchool(db, params.id)).subscription) {
      throw new Problem(422, 'Assign a package before activating this school.');
    }
    return setLifecycle(params.id, 'active', actor);
  }),
  endpoint('post', '/schools/:id/admins', ({ params, body, actor }) =>
    writeDb((db) => {
      const school = getSchool(db, params.id);
      const input = body as AdminInput;
      const id = addAdmin(db, actor, school.id, input);
      return { id, temporaryPassword: temporaryPassword() };
    }),
  ),
  endpoint('get', '/school-admins', () => {
    const db = readDb();
    return db.schoolAdmins.map((a) => schoolAdminView(db, a));
  }),
  endpoint('get', '/school-admins/next-id', ({ query }) => {
    const db = readDb();
    const school = getSchool(db, query.get('school') ?? '');
    return { id: nextAdminId(school.id, db.schoolAdmins.map((a) => a.id)) }; // prettier-ignore
  }),
  endpoint('post', '/school-admins', ({ body, actor }) =>
    writeDb((db) => {
      const { schoolId, permissions, ...person } = body as CreateSchoolAdminInput;
      const school = getSchool(db, schoolId);
      const id = addAdmin(db, actor, school.id, person, permissions);
      return { id, temporaryPassword: temporaryPassword() };
    }),
  ),
  endpoint('get', '/school-admins/:id', ({ params }): SchoolAdminDetail => {
    const db = readDb();
    const admin = getAdmin(db, params.id);
    return {
      ...schoolAdminView(db, admin),
      activity: db.activity.filter((a) => a.adminId === admin.id).slice(0, 10),
    };
  }),
  endpoint('put', '/school-admins/:id', ({ params, body, actor }) =>
    writeDb((db) => {
      const { name, email, mobile, schoolId } = body as UpdateSchoolAdminInput;
      const admin = getAdmin(db, params.id);
      assertEmailFree(db, email, admin.id);
      const from = getSchool(db, admin.schoolId);
      const to = getSchool(db, schoolId);
      const moving = from.id !== to.id;
      if (moving && db.schoolAdmins.filter((a) => a.schoolId === from.id).length === 1) {
        throw new Problem(
          422,
          `${admin.name} is the only School Admin of ${from.name}. Add another admin there first.`,
        );
      }
      Object.assign(admin, { name, email, mobile, schoolId: to.id });
      const links = { schoolId: to.id, adminId: admin.id, account: 'school_admin' as const };
      if (moving) {
        log(
          db,
          actor,
          'School Admins',
          `School Admin ${name} was moved from ${from.name} to ${to.name}`,
          links,
        );
      } else {
        log(db, actor, 'School Admins', `Details of School Admin ${name} were updated`, links);
      }
      return schoolAdminView(db, admin);
    }),
  ),
  endpoint('put', '/school-admins/:id/permissions', ({ params, body, actor }) =>
    writeDb((db) => {
      const admin = getAdmin(db, params.id);
      const next = readPermissions(ADMIN_PERMISSIONS, body);
      const changes = permissionChanges(ADMIN_PERMISSIONS, admin.permissions, next);
      admin.permissions = next;
      if (changes) {
        log(db, actor, 'School Admins', `Permissions for ${admin.name} were updated: ${changes}`, {
          schoolId: admin.schoolId,
          adminId: admin.id,
          account: 'school_admin',
        });
      }
      return schoolAdminView(db, admin);
    }),
  ),
];
