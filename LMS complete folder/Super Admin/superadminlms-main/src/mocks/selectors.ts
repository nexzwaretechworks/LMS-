/* Derived values the real backend would compute. */
import { SCHOOL_EXPIRING_DAYS, SUBSCRIPTION_EXPIRING_DAYS } from '@/config/policies';
import type {
  AccountCounts,
  AccountStatus,
  ContentStats,
  Creator,
  CreatorView,
  DemoDb,
  Package,
  PackageView,
  School,
  SchoolAdmin,
  SchoolAdminView,
  SchoolStatus,
  SchoolView,
  Subscription,
  SubscriptionStatus,
  SubscriptionView,
} from '@/types';
import { levelsOfClasses } from '@/modules/content-creators/levels';
import { daysUntil } from '@/utils/dates';

export const boardName = (db: DemoDb, id: string) => db.boards.find((b) => b.id === id)?.name ?? id;

export function subscriptionView(db: DemoDb, s: Subscription): SubscriptionView {
  const school = db.schools.find((x) => x.id === s.schoolId);
  const daysLeft = daysUntil(s.endsAt);
  const status: SubscriptionStatus = s.suspended
    ? 'suspended'
    : daysLeft < 0
      ? 'expired'
      : daysLeft <= SUBSCRIPTION_EXPIRING_DAYS
        ? 'expiring'
        : 'active';
  return {
    ...s,
    status,
    daysLeft,
    seatsUsed: school?.studentCount ?? 0,
    schoolName: school?.name ?? s.schoolId,
    packageNames: s.packageIds.map((id) => db.packages.find((p) => p.id === id)?.name ?? id),
  };
}

export function schoolView(db: DemoDb, school: School): SchoolView {
  const stored = db.subscriptions.find((s) => s.schoolId === school.id);
  const subscription = stored ? subscriptionView(db, stored) : null;
  let status: SchoolStatus = school.lifecycle;
  if (status === 'active' && subscription) {
    if (subscription.daysLeft < 0) status = 'expired';
    else if (subscription.daysLeft <= SCHOOL_EXPIRING_DAYS) status = 'expiring';
  }
  return { ...school, status, boardName: boardName(db, school.boardId), subscription };
}

/** Accounts of a suspended school cannot sign in, whatever their own status is. */
export function schoolAdminView(db: DemoDb, admin: SchoolAdmin): SchoolAdminView {
  const school = db.schools.find((s) => s.id === admin.schoolId);
  const suspended = school?.lifecycle === 'suspended';
  return {
    ...admin,
    status: suspended ? 'suspended' : admin.status,
    schoolName: school?.name ?? admin.schoolId,
    ...(suspended && { statusLocked: `${school.name} is suspended. Reactivate the school first.` }),
  };
}

export function contentStats(db: DemoDb, creatorId: string): ContentStats {
  const items = db.content.filter((x) => x.authorId === creatorId);
  const count = (status: string) => items.filter((x) => x.status === status).length;
  return {
    created: items.length,
    edited: items.filter((x) => x.versions.length > 1).length,
    draft: count('draft'),
    submitted: count('in_review'),
    changesRequested: count('changes_requested'),
    published: count('published'),
  };
}

export const creatorView = (db: DemoDb, c: Creator): CreatorView => ({
  ...c,
  boardName: boardName(db, c.allocation.boardId),
  courseCount: db.content.filter((x) => x.authorId === c.id).length,
  levels: levelsOfClasses(c.allocation.classes),
  contentStats: contentStats(db, c.id),
});

export function accountCounts(list: { status: AccountStatus }[]): AccountCounts {
  const count = (status: AccountStatus) => list.filter((a) => a.status === status).length;
  return {
    total: list.length,
    active: count('active'),
    inactive: count('suspended'),
    invited: count('invited'),
  };
}

export const packageView = (db: DemoDb, p: Package): PackageView => ({
  ...p,
  schoolCount: db.subscriptions.filter((s) => s.packageIds.includes(p.id)).length,
  courses: db.content.filter((c) => p.courseIds.includes(c.id)),
});

/** Splits a school's students over its classes. The parts always add up to the total. */
export function studentsInClass(school: School, classNo: number): number {
  const index = school.classes.indexOf(classNo);
  if (index < 0) return 0;
  const base = Math.floor(school.studentCount / school.classes.length);
  return base + (index < school.studentCount % school.classes.length ? 1 : 0);
}

/** Small, stable variation so demo figures differ by class and subject but never change at random. */
export function wobble(key: string, spread: number): number {
  let h = 7;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % (spread * 2 + 1)) - spread;
}

export const clampPercent = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
