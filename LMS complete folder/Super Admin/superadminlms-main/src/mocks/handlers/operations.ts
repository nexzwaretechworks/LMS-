/* Subscriptions, gamification, assessments, reports, users, notifications and search. */
import { readDb, writeDb } from '@/store/demoDb';
import type {
  AccountStatus,
  Announcement,
  AnnouncementInput,
  DateRange,
  DemoDb,
  ExamSettings,
  Gamification,
  ReportTab,
  Role,
  SearchResult,
  UserRecord,
  UsersData,
} from '@/types';
import { addMonths, formatDate, today } from '@/utils/dates';
import { allocationLabel, classesLabel, formatNumber, ROLE_LABELS } from '@/utils/format';
import { nextId, temporaryPassword } from '@/utils/ids';
import { endpoint, find, log, Problem } from '../http';
import { buildDashboard, buildReport } from '../reporting';
import { boardName, schoolAdminView, schoolView, subscriptionView } from '../selectors';
import { assertAssignable } from './schools';

const getSubscription = (db: DemoDb, id: string) => find(db.subscriptions, (s) => s.id === id, 'This plan');

function assertSeats(db: DemoDb, schoolId: string, seatLimit: number) {
  const used = find(db.schools, (s) => s.id === schoolId, 'This school').studentCount;
  if (seatLimit < used) {
    throw new Problem(422, `${formatNumber(used)} seats are in use, so the limit cannot be lower.`);
  }
}

export const subscriptionHandlers = [
  endpoint('get', '/subscriptions', () => {
    const db = readDb();
    return db.subscriptions.map((s) => subscriptionView(db, s));
  }),
  /** Creates the school's plan, or updates it when one exists. */
  endpoint('post', '/subscriptions/assign', ({ body, actor }) => {
    const { schoolId, packageIds, seatLimit, mode } = body as {
      schoolId: string;
      packageIds: string[];
      seatLimit: number;
      mode: 'add' | 'replace';
    };
    return writeDb((db) => {
      const school = find(db.schools, (s) => s.id === schoolId, 'This school');
      let plan = db.subscriptions.find((s) => s.schoolId === schoolId);
      assertAssignable(db, packageIds, plan?.packageIds);
      assertSeats(db, schoolId, seatLimit);
      const oneTerm = () => ({
        startsAt: today(),
        endsAt: addMonths(today(), db.settings.policies.defaultValidityMonths),
        payment: 'pending' as const,
      });
      if (!plan) {
        plan = {
          id: nextId('SUB-', db.subscriptions.map((s) => s.id), 4), // prettier-ignore
          schoolId,
          planName: 'Annual plan',
          packageIds: [],
          seatLimit,
          suspended: false,
          ...oneTerm(),
        };
        db.subscriptions.push(plan);
      } else if (mode === 'add' && plan.endsAt < today()) {
        // Assigning to a school whose plan has ended starts a new term.
        Object.assign(plan, oneTerm());
        plan.packageIds = [];
      }
      plan.packageIds = mode === 'add' ? [...new Set([...plan.packageIds, ...packageIds])] : packageIds;
      plan.seatLimit = seatLimit;
      const names = packageIds.map((id) => db.packages.find((p) => p.id === id)?.name).join(' and ');
      log(db, actor, 'Subscriptions', `${names} assigned to ${school.name}`, { schoolId });
      return subscriptionView(db, plan);
    });
  }),
  endpoint('post', '/subscriptions/:id/renew', ({ params, body, actor }) => {
    const { endsAt } = body as { endsAt: string };
    return writeDb((db) => {
      const plan = getSubscription(db, params.id);
      if (endsAt <= today() || endsAt <= plan.endsAt) {
        throw new Problem(422, 'The new end date must be later than today and the current end date.');
      }
      if (plan.endsAt < today()) plan.startsAt = today();
      plan.endsAt = endsAt;
      plan.payment = 'pending';
      const view = subscriptionView(db, plan);
      log(db, actor, 'Subscriptions', `${view.schoolName} renewed until ${formatDate(endsAt)}`, {
        schoolId: plan.schoolId,
      });
      return view;
    });
  }),
  endpoint('post', '/subscriptions/:id/limit', ({ params, body, actor }) => {
    const { seatLimit } = body as { seatLimit: number };
    return writeDb((db) => {
      const plan = getSubscription(db, params.id);
      assertSeats(db, plan.schoolId, seatLimit);
      plan.seatLimit = seatLimit;
      const view = subscriptionView(db, plan);
      log(db, actor, 'Subscriptions', `Seat limit for ${view.schoolName} set to ${formatNumber(seatLimit)}`, {
        schoolId: plan.schoolId,
      });
      return view;
    });
  }),
  endpoint('post', '/subscriptions/:id/suspension', ({ params, body, actor }) => {
    const { suspended } = body as { suspended: boolean };
    return writeDb((db) => {
      const plan = getSubscription(db, params.id);
      plan.suspended = suspended;
      const view = subscriptionView(db, plan);
      log(
        db,
        actor,
        'Subscriptions',
        `Plan for ${view.schoolName} was ${suspended ? 'suspended' : 'resumed'}`,
        {
          schoolId: plan.schoolId,
        },
      );
      return view;
    });
  }),
];

export const learningHandlers = [
  endpoint('get', '/gamification', () => readDb().gamification),
  endpoint('patch', '/gamification', ({ body, actor }) =>
    writeDb((db) => {
      const changes = body as Partial<Gamification>;
      Object.assign(db.gamification, changes);
      log(db, actor, 'Gamification', `Gamification settings saved: ${Object.keys(changes).join(', ')}`);
      return db.gamification;
    }),
  ),
  endpoint('get', '/assessments', () => readDb().assessments),
  endpoint('put', '/assessments/settings', ({ body, actor }) =>
    writeDb((db) => {
      db.assessments.examSettings = body as ExamSettings;
      log(db, actor, 'Assessments', 'Exam settings saved');
      return db.assessments.examSettings;
    }),
  ),
  endpoint('get', '/dashboard', ({ query }) =>
    buildDashboard(readDb(), (query.get('range') ?? '30d') as DateRange),
  ),
  endpoint('get', '/reports/:tab', ({ params, query }) =>
    buildReport(readDb(), params.tab as ReportTab, {
      range: (query.get('range') ?? '30d') as DateRange,
      board: query.get('board') ?? '',
      classNo: query.get('class') ?? '',
      subject: query.get('subject') ?? '',
      status: query.get('status') ?? '',
    }),
  ),
];

/* ---------- Users ---------- */

function listUsers(db: DemoDb): UserRecord[] {
  const schoolOf = (id: string) => db.schools.find((s) => s.id === id);
  const locked = (schoolId: string) =>
    schoolOf(schoolId)?.lifecycle === 'suspended'
      ? {
          blockedReason: 'The school is suspended. Reactivate the school first.',
          status: 'suspended' as const,
        }
      : {};
  return [
    ...db.superAdmins.map((a): UserRecord => ({
      id: a.id,
      role: 'super_admin',
      name: a.name,
      email: a.email,
      scope: 'Whole platform',
      status: a.status,
      lastActive: a.lastActive,
      manage: { label: 'Roles and permissions', to: '/settings/roles' },
    })),
    ...db.schoolAdmins.map((a): UserRecord => {
      const view = schoolAdminView(db, a);
      return {
        id: a.id,
        role: 'school_admin',
        name: a.name,
        email: a.email,
        scope: view.schoolName,
        status: a.status,
        lastActive: a.lastActive,
        manage: { label: 'Manage in School Management', to: `/schools/${a.schoolId}?tab=admins` },
        ...locked(a.schoolId),
      };
    }),
    ...db.creators.map((c): UserRecord => ({
      id: c.id,
      role: 'creator',
      name: c.name,
      email: c.email,
      scope: allocationLabel(c.allocation, boardName(db, c.allocation.boardId)),
      status: c.status,
      lastActive: c.lastActive,
      manage: { label: 'Manage in Content Creators', to: `/creators/${c.id}` },
    })),
    ...db.teachers.map((t): UserRecord => ({
      id: t.id,
      role: 'teacher',
      name: t.name,
      email: t.email,
      scope: `${schoolOf(t.schoolId)?.name} · ${t.subject}`,
      status: t.status,
      lastActive: t.lastActive,
      manage: { label: 'View in School Management', to: `/schools/${t.schoolId}?tab=teachers` },
      ...locked(t.schoolId),
    })),
    ...db.students.map((s): UserRecord => ({
      id: s.id,
      role: 'student',
      name: s.name,
      email: '',
      scope: `${schoolOf(s.schoolId)?.name} · Class ${s.classNo}`,
      status: s.status,
      lastActive: s.lastActive,
      manage: { label: 'View in School Management', to: `/schools/${s.schoolId}?tab=students` },
      ...locked(s.schoolId),
    })),
    ...db.parents.map((p): UserRecord => ({
      id: p.email,
      role: 'parent',
      name: p.name,
      email: p.email,
      scope: `Parent of ${p.childIds.map((id) => db.students.find((s) => s.id === id)?.name ?? id).join(' and ')}`,
      status: p.status,
      lastActive: p.lastActive,
      manage: null,
    })),
  ];
}

const LISTS = {
  super_admin: 'superAdmins',
  school_admin: 'schoolAdmins',
  creator: 'creators',
  teacher: 'teachers',
  student: 'students',
} as const;

function findAccount(db: DemoDb, role: Role, id: string): { name: string; status: AccountStatus } {
  if (role === 'parent') return find(db.parents, (p) => p.email === id, 'This parent');
  const list: { id: string; name: string; status: AccountStatus }[] = db[LISTS[role]];
  return find(list, (a) => a.id === id, 'This account');
}

const accountLinks = (db: DemoDb, role: Role, id: string) =>
  role === 'creator'
    ? { creatorId: id, account: 'creator' as const }
    : role === 'school_admin'
      ? {
          schoolId: db.schoolAdmins.find((a) => a.id === id)?.schoolId,
          adminId: id,
          account: 'school_admin' as const,
        }
      : role === 'teacher' || role === 'student'
        ? { schoolId: db[LISTS[role]].find((a) => a.id === id)?.schoolId }
        : {};

const MODULES: Partial<Record<Role, string>> = {
  creator: 'Content Creators',
  school_admin: 'School Admins',
};

export const userHandlers = [
  endpoint('get', '/users', (): UsersData => {
    const db = readDb();
    return {
      users: listUsers(db),
      reported: {
        teachers: db.schools.reduce((n, s) => n + s.teacherCount, 0),
        students: db.schools.reduce((n, s) => n + s.studentCount, 0),
      },
    };
  }),
  endpoint('post', '/users/:role/:id/status', ({ params, body, actor }) => {
    const { status } = body as { status: 'active' | 'suspended' };
    const role = params.role as Role;
    return writeDb((db) => {
      if (params.id === actor.id) throw new Problem(422, 'You cannot deactivate your own account.');
      const user = find(listUsers(db), (u) => u.role === role && u.id === params.id, 'This account');
      if (user.blockedReason) throw new Problem(422, user.blockedReason);
      const account = findAccount(db, role, params.id);
      account.status = status;
      const label = role === 'creator' ? 'Creator' : ROLE_LABELS[role];
      const off = role === 'school_admin' ? 'deactivated' : 'suspended';
      log(
        db,
        actor,
        MODULES[role] ?? 'Users',
        `${label} ${account.name} was ${status === 'active' ? 'activated' : off}`,
        accountLinks(db, role, params.id),
      );
      return { status };
    });
  }),
  endpoint('post', '/users/:role/:id/reset-password', ({ params, actor }) =>
    writeDb((db) => {
      const role = params.role as Role;
      const account = findAccount(db, role, params.id);
      log(
        db,
        actor,
        'Security',
        `Password reset for ${account.name} (simulated)`,
        accountLinks(db, role, params.id),
      );
      return { temporaryPassword: temporaryPassword() };
    }),
  ),
  // Simulated: no email is sent. A real backend issues a new expiring invitation link.
  endpoint('post', '/users/:role/:id/resend-invite', ({ params, actor }) =>
    writeDb((db) => {
      const role = params.role as Role;
      if (role !== 'creator' && role !== 'school_admin') {
        throw new Problem(422, 'Only School Admins and creators are invited from here.');
      }
      const account = findAccount(db, role, params.id);
      if (account.status !== 'invited') {
        throw new Problem(422, `${account.name} has already accepted the invitation.`);
      }
      log(
        db,
        actor,
        MODULES[role]!,
        `Invitation sent again to ${account.name} (simulated)`,
        accountLinks(db, role, params.id),
      );
      return { ok: true };
    }),
  ),
  endpoint('get', '/activity', () => readDb().activity),
];

export const notificationHandlers = [
  endpoint('get', '/alerts', () => readDb().alerts),
  endpoint('post', '/alerts/read', ({ body }) =>
    writeDb((db) => {
      const { id } = body as { id?: string };
      db.alerts.forEach((a) => {
        if (!id || a.id === id) a.read = true;
      });
    }),
  ),
  endpoint('get', '/announcements', () => readDb().announcements),
  endpoint('post', '/announcements', ({ body, actor }) =>
    writeDb((db) => {
      const input = body as AnnouncementInput;
      const item: Announcement = {
        id: nextId('ANN-', db.announcements.map((a) => a.id), 3), // prettier-ignore
        ...input,
        date: today(),
      };
      db.announcements.unshift(item);
      log(
        db,
        actor,
        'Notifications',
        `Announcement ${item.title} was ${item.status === 'draft' ? 'saved as a draft' : 'published (simulated)'}`,
      );
      return item;
    }),
  ),
  endpoint('post', '/announcements/:id/publish', ({ params, actor }) =>
    writeDb((db) => {
      const item = find(db.announcements, (a) => a.id === params.id, 'This announcement');
      item.status = 'published';
      item.date = today();
      log(db, actor, 'Notifications', `Announcement ${item.title} was published (simulated)`);
      return item;
    }),
  ),
  endpoint('get', '/search', ({ query }): SearchResult[] => {
    const db = readDb();
    const q = (query.get('q') ?? '').trim().toLowerCase();
    if (!q) return [];
    const hit = (...values: string[]) => values.some((v) => v.toLowerCase().includes(q));
    return [
      ...db.schools
        .filter((s) => hit(s.name, s.id, s.city))
        .slice(0, 5)
        .map((s): SearchResult => ({
          id: s.id,
          group: 'Schools',
          label: s.name,
          detail: `${s.id} · ${schoolView(db, s).boardName} · ${s.city}`,
          to: `/schools/${s.id}`,
        })),
      ...db.creators
        .filter((c) => hit(c.name, c.id, c.email))
        .slice(0, 5)
        .map((c): SearchResult => ({
          id: c.id,
          group: 'Creators',
          label: c.name,
          detail: `${c.id} · ${c.allocation.subjects.join(', ')}`,
          to: `/creators/${c.id}`,
        })),
      ...db.packages
        .filter((p) => hit(p.name, p.id))
        .slice(0, 5)
        .map((p): SearchResult => ({
          id: p.id,
          group: 'Packages',
          label: p.name,
          detail: `${classesLabel(p.classes)} · ${p.status === 'draft' ? 'Draft' : 'Published'}`,
          to: `/packages?view=${p.id}`,
        })),
    ];
  }),
];
