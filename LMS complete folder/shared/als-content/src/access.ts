/**
 * Account permissions: the one agreed definition for every ALS frontend.
 *
 *   Super Admin       grants them per account (School Admins, Content Creators).
 *   School Admin      reads SCHOOL_ADMIN_PERMISSION_KEYS for the signed-in admin.
 *   Content Creator   reads CREATOR_PERMISSION_KEYS, under its own names (CONTENT_CREATOR_APP_KEYS).
 *
 * The keys here are the wire format: the future ALS backend stores and returns exactly these.
 * Frontend checks only shape the UI. The backend must refuse every request the account is not
 * permitted to make, whatever the frontend shows.
 */

/* ---------------------------------------------------------------- School Admin */

export const SCHOOL_ADMIN_PERMISSION_KEYS = ['dashboard', 'teachers', 'students', 'classes', 'reports', 'settings'] as const;
export type SchoolAdminPermissionKey = (typeof SCHOOL_ADMIN_PERMISSION_KEYS)[number];

export const SCHOOL_ADMIN_PERMISSION_LABELS: Record<SchoolAdminPermissionKey, string> = {
  dashboard: 'Dashboard access',
  teachers: 'Teacher management',
  students: 'Student management',
  classes: 'Class management',
  reports: 'Reports access',
  settings: 'School settings',
};

/* ---------------------------------------------------------------- Content Creator */

/** The first five existed before; the last four were added with Super Admin access management. */
export const CREATOR_PERMISSION_KEYS = ['courses', 'media', 'games', 'quizzes', 'publish', 'edit', 'drafts', 'submit', 'library'] as const;
export type CreatorPermissionKey = (typeof CREATOR_PERMISSION_KEYS)[number];

export const CREATOR_PERMISSION_LABELS: Record<CreatorPermissionKey, string> = {
  courses: 'Create content',
  media: 'Upload videos and resources',
  games: 'Configure games',
  quizzes: 'Create quizzes and assessments',
  publish: 'Publish content',
  edit: 'Edit content',
  drafts: 'Save drafts',
  submit: 'Submit for approval',
  library: 'View content library',
};

/**
 * The names the Content Creator portal uses in its code for the same permissions.
 * The first five are the names it already had; the last four follow the same style.
 */
export const CONTENT_CREATOR_APP_KEYS = {
  courses: 'createCourses',
  media: 'uploadMedia',
  games: 'configureGames',
  quizzes: 'quizzes',
  publish: 'publishDirectly',
  edit: 'editContent',
  drafts: 'saveDrafts',
  submit: 'submitForApproval',
  library: 'viewLibrary',
} as const satisfies Record<CreatorPermissionKey, string>;

export type ContentCreatorAppPermissionKey = (typeof CONTENT_CREATOR_APP_KEYS)[CreatorPermissionKey];

/* ---------------------------------------------------------------- Signed-in account's access */

export type AccessRole = 'school_admin' | 'creator';
export type AccessAccountStatus = 'active' | 'invited' | 'suspended';

interface AccessBase<K extends string> {
  accountId: string;
  name: string;
  email: string;
  status: AccessAccountStatus;
  /** Every key of the role is present. A missing or non-boolean value is read as false. */
  permissions: Record<K, boolean>;
  /** When Super Admin last changed this account's permissions (ISO 8601). */
  updatedAt: string;
}

export interface SchoolAdminAccess extends AccessBase<SchoolAdminPermissionKey> {
  role: 'school_admin';
  schoolId: string;
  schoolName: string;
}

export interface CreatorAccess extends AccessBase<CreatorPermissionKey> {
  role: 'creator';
}

export type AccessProfile = SchoolAdminAccess | CreatorAccess;

/**
 * GET {base}/me/access -> AccessProfile of the signed-in account (from its session).
 * 401 when signed out; 403 with a message when the account is suspended.
 */
export const ACCESS_ENDPOINTS = {
  me: () => '/me/access',
} as const;

/* ---------------------------------------------------------------- Helpers */

/** A full permission record from untrusted input. Unknown keys are dropped; anything not `true` is false. */
export function readPermissionSet<K extends string>(keys: readonly K[], input: unknown): Record<K, boolean> {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out = {} as Record<K, boolean>;
  for (const key of keys) out[key] = source[key] === true;
  return out;
}

export const allPermissions = <K extends string>(keys: readonly K[], on: boolean): Record<K, boolean> =>
  Object.fromEntries(keys.map((k) => [k, on])) as Record<K, boolean>;

/** Backend (Super Admin) keys -> Content Creator's own names. */
export function toContentCreatorPermissions(p: Record<CreatorPermissionKey, boolean>): Record<ContentCreatorAppPermissionKey, boolean> {
  const out = {} as Record<ContentCreatorAppPermissionKey, boolean>;
  for (const key of CREATOR_PERMISSION_KEYS) out[CONTENT_CREATOR_APP_KEYS[key]] = p[key] === true;
  return out;
}

/** Content Creator's own names -> backend (Super Admin) keys. */
export function fromContentCreatorPermissions(p: Partial<Record<ContentCreatorAppPermissionKey, boolean>>): Record<CreatorPermissionKey, boolean> {
  const out = {} as Record<CreatorPermissionKey, boolean>;
  for (const key of CREATOR_PERMISSION_KEYS) out[key] = p[CONTENT_CREATOR_APP_KEYS[key]] === true;
  return out;
}
