/* Shared domain types. These are the contracts a future API client must keep. */

import type {
  CreatorPermissionKey,
  SchoolAdminPermissionKey as SharedSchoolAdminPermissionKey,
  SchoolLevelId,
} from '@als/content';

export type { SchoolLevelId };

export type ID = string;
/** Calendar date, YYYY-MM-DD */
export type ISODate = string;
/** Timestamp, ISO 8601 */
export type ISODateTime = string;

export type Role = 'super_admin' | 'creator' | 'school_admin' | 'teacher' | 'student' | 'parent';
export type AccountStatus = 'active' | 'invited' | 'suspended';
export type DateRange = '7d' | '30d' | '90d' | 'year';

export interface SuperAdmin {
  id: ID;
  name: string;
  email: string;
  mobile: string;
  status: AccountStatus;
  lastActive: ISODateTime | null;
  photoName?: string;
}

export interface Session {
  token: string;
  user: SuperAdmin;
  signedInAt: ISODateTime;
}

export type LoginResult =
  { kind: 'session'; session: Session } | { kind: 'password_change'; ticket: string; name: string };

/* ---------- Schools ---------- */

export type SchoolLifecycle = 'active' | 'setup' | 'suspended';
export type SchoolStatus = 'active' | 'expiring' | 'expired' | 'setup' | 'suspended';

export interface School {
  id: ID;
  name: string;
  boardId: ID;
  city: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  logoName?: string;
  academicYear: string;
  classes: number[];
  studentCount: number;
  teacherCount: number;
  lifecycle: SchoolLifecycle;
  /** Lifecycle to return to when a suspended school is reactivated. */
  resumeAs?: 'active' | 'setup';
  createdAt: ISODate;
  metrics: { completion: number; quiz: number; views: number };
}

export interface SchoolView extends School {
  /** Derived from the lifecycle and the plan's end date. */
  status: SchoolStatus;
  boardName: string;
  subscription: SubscriptionView | null;
}

/* ---------- Access control ---------- */

/**
 * What Super Admin can switch on or off for one School Admin account. Keys are defined once for all
 * portals in @als/content (access.ts). Frontends only shape the UI; enforcement is a backend task.
 */
export type SchoolAdminPermissionKey = SharedSchoolAdminPermissionKey;
export type SchoolAdminPermissions = Record<SchoolAdminPermissionKey, boolean>;

/** The two account types Super Admin manages access for. */
export type ManagedRole = Extract<Role, 'school_admin' | 'creator'>;

export interface AccountCounts {
  total: number;
  active: number;
  /** Deactivated (suspended), including School Admins of a suspended school. */
  inactive: number;
  /** Invited and not signed in yet. */
  invited: number;
}

export interface AccountSummary {
  schoolAdmins: AccountCounts;
  creators: AccountCounts;
  /** Account and permission changes, newest first. */
  recent: ActivityEntry[];
}

export interface SchoolAdmin {
  id: ID;
  schoolId: ID;
  name: string;
  email: string;
  mobile: string;
  status: AccountStatus;
  lastActive: ISODateTime | null;
  permissions: SchoolAdminPermissions;
}

export interface SchoolAdminView extends SchoolAdmin {
  schoolName: string;
  /** Set when the status cannot be changed, with the reason. */
  statusLocked?: string;
}

export interface SchoolAdminDetail extends SchoolAdminView {
  /** The admin's own account history, newest first. */
  activity: ActivityEntry[];
}

/** Body of POST /school-admins. Permissions left out get the defaults. */
export type CreateSchoolAdminInput = AdminInput & { schoolId: ID; permissions?: SchoolAdminPermissions };

/** Body of PUT /school-admins/:id. Moving an admin keeps their ID, sign-in and history. */
export type UpdateSchoolAdminInput = AdminInput & { schoolId: ID };

export interface Teacher {
  id: ID;
  schoolId: ID;
  name: string;
  email: string;
  subject: string;
  classes: number[];
  status: AccountStatus;
  lastActive: ISODateTime | null;
}

export interface Student {
  id: ID;
  schoolId: ID;
  name: string;
  classNo: number;
  completion: number;
  status: AccountStatus;
  lastActive: ISODateTime | null;
}

export interface Parent {
  /** Parents are identified by their registered email. */
  email: string;
  name: string;
  childIds: ID[];
  status: AccountStatus;
  lastActive: ISODateTime | null;
}

export interface SchoolDetail {
  school: SchoolView;
  admins: SchoolAdminView[];
  teachers: Teacher[];
  students: Student[];
  packages: PackageView[];
  completionByClass: { classNo: number; completion: number }[];
  logs: ActivityEntry[];
  nextAdminId: ID;
}

export interface SchoolInput {
  name: string;
  city: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  logoName?: string;
}

export interface AdminInput {
  name: string;
  email: string;
  mobile: string;
}

export interface CreateSchoolInput {
  school: SchoolInput & { boardId: ID; academicYear: string; classes: number[] };
  plan: { packageIds: ID[]; seatLimit: number; startsAt: ISODate; endsAt: ISODate };
  admin: AdminInput;
}

export interface CreateSchoolResult {
  schoolId: ID;
  schoolName: string;
  adminId: ID;
  temporaryPassword: string;
}

/* ---------- Creators ---------- */

/** Creator permission keys, defined once for all portals in @als/content (access.ts). */
export type PermissionKey = CreatorPermissionKey;
export type Permissions = Record<PermissionKey, boolean>;

export interface Allocation {
  boardId: ID;
  classes: number[];
  subjects: string[];
}

export interface Creator {
  id: ID;
  name: string;
  email: string;
  mobile: string;
  allocation: Allocation;
  permissions: Permissions;
  status: AccountStatus;
  lastActive: ISODateTime | null;
}

/** Counts of a creator's items in the Super Admin content library. */
export interface ContentStats {
  /** Every item they authored. */
  created: number;
  /** Items revised after their first version. */
  edited: number;
  draft: number;
  /** Waiting for review now. */
  submitted: number;
  changesRequested: number;
  published: number;
}

export interface CreatorView extends Creator {
  boardName: string;
  courseCount: number;
  /** Derived from allocation.classes, using the shared ALS level definition. */
  levels: SchoolLevelId[];
  contentStats: ContentStats;
}

/** Body of PUT /creators/:id. */
export type UpdateCreatorInput = AdminInput;

export interface CreatorDetail extends CreatorView {
  recentCourses: ContentItem[];
  activity: ActivityEntry[];
}

export type CreateCreatorInput = AdminInput & { allocation: Allocation; permissions: Permissions };

/* ---------- Curriculum ---------- */

export interface SyllabusVersion {
  id: ID;
  label: string;
}

export interface Subject {
  id: ID;
  name: string;
  classes: number[];
}

export interface Board {
  id: ID;
  /** Short label used in tables. */
  name: string;
  fullName: string;
  versions: SyllabusVersion[];
  subjects: Subject[];
}

export type ChapterStatus = 'published' | 'in_review' | 'draft' | 'not_started';

export interface Chapter {
  id: ID;
  boardId: ID;
  versionId: ID;
  classNo: number;
  subjectId: ID;
  title: string;
  lessons: number;
  status: ChapterStatus;
}

/* ---------- Content ---------- */

export type ContentType =
  'theory' | 'video' | 'pdf' | 'ppt' | 'word' | 'scorm' | 'audio' | 'game' | 'quiz' | 'assessment';
export type ContentStatus = 'draft' | 'in_review' | 'published' | 'changes_requested';

export interface ContentVersion {
  version: number;
  author: string;
  at: ISODateTime;
}

export interface ContentItem {
  id: ID;
  title: string;
  type: ContentType;
  boardId: ID;
  classNo: number;
  subject: string;
  chapter: string;
  authorId: ID | null;
  authorName: string;
  status: ContentStatus;
  summary: string;
  views: number;
  versions: ContentVersion[];
  updatedAt: ISODateTime;
  publishedAt: ISODateTime | null;
  reviewNote?: string;
}

/* ---------- Packages and subscriptions ---------- */

export type FeatureKey = 'games' | 'xp' | 'assessments' | 'competitions' | 'treasure';

export interface PackageInput {
  name: string;
  description: string;
  boardIds: ID[];
  classes: number[];
  subjects: string[];
  courseIds: ID[];
  features: Record<FeatureKey, boolean>;
  seatLimit: number;
  validityMonths: number;
}

export interface Package extends PackageInput {
  id: ID;
  status: 'draft' | 'published';
  createdAt: ISODate;
}

export interface PackageView extends Package {
  schoolCount: number;
  courses: ContentItem[];
}

export type PaymentStatus = 'paid' | 'pending' | 'overdue';
export type SubscriptionStatus = 'active' | 'expiring' | 'expired' | 'suspended';

export interface Subscription {
  id: ID;
  schoolId: ID;
  planName: string;
  packageIds: ID[];
  startsAt: ISODate;
  endsAt: ISODate;
  seatLimit: number;
  payment: PaymentStatus;
  suspended: boolean;
}

export interface SubscriptionView extends Subscription {
  status: SubscriptionStatus;
  daysLeft: number;
  seatsUsed: number;
  schoolName: string;
  packageNames: string[];
}

/* ---------- Gamification ---------- */

export interface GameTemplate {
  id: ID;
  name: string;
  description: string;
  ageGroup: string;
  enabled: boolean;
}

export interface XpRule {
  id: ID;
  activity: string;
  xp: number;
  /** null means no cap */
  dailyCap: number | null;
}

export interface Badge {
  id: ID;
  name: string;
  rule: string;
  enabled: boolean;
}

export interface Level {
  level: number;
  name: string;
  minXp: number;
}

export interface Competition {
  id: ID;
  name: string;
  classes: string;
  format: string;
  startsAt: ISODate;
  status: 'scheduled' | 'draft';
}

export interface Treasure {
  enabled: boolean;
  unlockRule: 'competition' | 'chapter' | 'level';
}

export interface Gamification {
  templates: GameTemplate[];
  xpRules: XpRule[];
  badges: Badge[];
  levels: Level[];
  competitions: Competition[];
  treasure: Treasure;
}

/* ---------- Assessments ---------- */

export interface Assessment {
  id: ID;
  title: string;
  boardId: ID;
  classNo: number;
  subject: string;
  questions: number;
  marks: number;
  minutes: number;
  averageScore: number | null;
  attempts: number;
  status: 'published' | 'draft' | 'scheduled';
  authorName: string;
}

export type QuestionType = 'mcq' | 'true_false' | 'fill' | 'match';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Question {
  id: ID;
  text: string;
  type: QuestionType;
  difficulty: Difficulty;
  subject: string;
  usedIn: number;
}

export interface ExamSettings {
  passPercent: number;
  durationMinutes: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  showResults: boolean;
  negativeMarking: boolean;
}

export interface AssessmentsData {
  assessments: Assessment[];
  questions: Question[];
  examSettings: ExamSettings;
}

/* ---------- Reports and dashboard ---------- */

export type ReportTab = 'growth' | 'content' | 'learning' | 'subscriptions';

export interface ReportFilters {
  range: DateRange;
  board: string;
  classNo: string;
  subject: string;
  status: string;
}

export type ReportCell = string | number;

export interface ReportColumn {
  key: string;
  label: string;
  format?: 'number' | 'percent' | 'date' | 'status';
}

export interface Report {
  kpis: { label: string; value: string }[];
  chart: { title: string; unit: '' | '%'; max?: number; rows: { label: string; value: number }[] };
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  /** What one row is, for "6 schools" style captions. */
  noun: [one: string, many: string];
}

export interface DashboardData {
  kpis: {
    key: string;
    label: string;
    value: number;
    delta: string;
    tone: 'success' | 'warning' | 'neutral';
    to: string;
  }[];
  growthCaption: string;
  growth: { label: string; value: number }[];
  engagement: { label: string; value: number }[];
  recentSchools: SchoolView[];
  reviews: ContentItem[];
  expiring: SubscriptionView[];
  activity: ActivityEntry[];
  accounts: AccountSummary;
}

/* ---------- Users, logs, notifications, settings ---------- */

export interface UserRecord {
  id: ID;
  role: Role;
  name: string;
  email: string;
  scope: string;
  status: AccountStatus;
  lastActive: ISODateTime | null;
  manage: { label: string; to: string } | null;
  /** When set, the status cannot be changed here and this says why. */
  blockedReason?: string;
}

export interface UsersData {
  users: UserRecord[];
  reported: { teachers: number; students: number };
}

export interface ActivityEntry {
  id: ID;
  at: ISODateTime;
  actorId: ID | null;
  actorName: string;
  text: string;
  module: string;
  schoolId?: ID;
  creatorId?: ID;
  adminId?: ID;
  /** Set on account and permission changes, so they can be listed together. */
  account?: ManagedRole;
}

export interface Alert {
  id: ID;
  title: string;
  detail: string;
  at: ISODateTime;
  read: boolean;
  to: string;
}

export interface Audience {
  kind: 'everyone' | 'role' | 'school';
  /** Role key or School ID */
  value?: string;
  label: string;
}

export interface Announcement {
  id: ID;
  title: string;
  message: string;
  audience: Audience;
  status: 'draft' | 'published';
  date: ISODate;
}

export type AnnouncementInput = Pick<Announcement, 'title' | 'message' | 'audience' | 'status'>;

export interface Policies {
  studentAccountsBy: 'school_admin' | 'teacher';
  publishing: 'per_creator' | 'approval_required';
  creatorLabel: 'Content Creator' | 'Course Creator';
  pricePlaceholder: string;
  defaultSeatLimit: number;
  defaultValidityMonths: number;
}

export interface Settings {
  branding: { logoName?: string; primary: string; navy: string };
  academic: { boardId: ID; academicYear: string; yearStartMonth: string };
  preferences: { approvals: boolean; expiring: boolean; newSchools: boolean; weeklyDigest: boolean };
  security: { twoStep: boolean };
  policies: Policies;
}

export interface SearchResult {
  id: string;
  group: 'Schools' | 'Creators' | 'Packages' | 'Pages';
  label: string;
  detail: string;
  to: string;
}

/** Everything the mock backend stores. */
export interface DemoDb {
  superAdmins: SuperAdmin[];
  credentials: Record<ID, { password: string; temporary: boolean }>;
  schools: School[];
  schoolAdmins: SchoolAdmin[];
  teachers: Teacher[];
  students: Student[];
  parents: Parent[];
  creators: Creator[];
  boards: Board[];
  chapters: Chapter[];
  content: ContentItem[];
  packages: Package[];
  subscriptions: Subscription[];
  gamification: Gamification;
  assessments: AssessmentsData;
  activity: ActivityEntry[];
  alerts: Alert[];
  announcements: Announcement[];
  settings: Settings;
}
