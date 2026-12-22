/**
 * ALS portal configuration — the ONE place where login links are set.
 *
 * All ALS portals share one common deployed URL. Put it in ALS_BASE_URL,
 * e.g. 'https://your-als-domain.example' (no trailing slash).
 *
 * A login option only becomes a working link when BOTH are set:
 *   1. ALS_BASE_URL, and
 *   2. that role's `path` (the role-specific route on the common URL).
 * Until then the option stays visible and is shown as "Not connected".
 * Never fill a path with a guess: use only routes that exist on the deployment.
 *
 * Status at the time of writing (see README, "Integration status"):
 *   - No deployed URL was found in any portal repository.
 *   - The common login (Parent portal, /login) has a role selector, but every
 *     role other than Parent is told to "sign in on its own ALS portal",
 *     so role-specific routing does not exist yet.
 */

export const ALS_BASE_URL = '';

/**
 * The login options shown on the public website, in order: Teacher, Student, Parent.
 * These are the only portals the public site shows or links to.
 */
export const LOGIN_ROLES = [
  { id: 'teacher', label: 'Teacher Login', short: 'Teacher', icon: 'teacher', path: null,
    note: 'Teacher portal (teacherlms) — has no login screen yet.' },
  // ONE Student Login for Classes 1-12. It becomes a link (to the /student/ gateway)
  // only when STUDENT_AUTH.sessionEndpoint is configured; the gateway then routes
  // each signed-in student by the class on their account. Students never pick a level.
  { id: 'student', label: 'Student Login', short: 'Student', icon: 'student', gateway: '/student/', needsStudentAuth: true,
    note: 'One login for Classes 1-12; routed automatically by class after sign-in.' },
  { id: 'parent', label: 'Parent Login', short: 'Parent', icon: 'parent', path: null,
    note: 'Parent portal (parentslms) — /login route with role selector.' },
];

/** Alias used by the Login dropdown and footer. */
export const PUBLIC_LOGIN_ROLES = LOGIN_ROLES;

/**
 * Student school levels: used ONLY for automatic routing after sign-in and as
 * information on the homepage. They are never shown as login choices.
 * `path` = route of that level's learning space on ALS_BASE_URL.
 * classId values follow the contract in
 * adminlms/docs/primary-portal-integration.md: 'class-1' … 'class-12'.
 */
export const STUDENT_LEVELS = [
  { id: 'primary', label: 'Primary School', classes: 'Classes 1–5', from: 1, to: 5, path: null },
  { id: 'middle', label: 'Middle School', classes: 'Classes 6–8', from: 6, to: 8, path: null },
  { id: 'high', label: 'High School', classes: 'Classes 9–10', from: 9, to: 10, path: null },
  { id: 'higher-secondary', label: 'Higher Secondary', classes: 'Classes 11–12', from: 11, to: 12, path: null },
];

/**
 * Student account lookup (central student authentication).
 * When the shared ALS auth API exists, set `sessionEndpoint` to an endpoint on
 * ALS_BASE_URL that returns the signed-in student's context, e.g.
 *   GET /api/students/me  ->  { "classId": "class-7", ... }
 * (cookie session, `credentials: 'include'`). The gateway then routes the
 * student automatically. `loginPath` is where to send a student who is not
 * signed in yet. While `sessionEndpoint` is empty, Student Login is shown as
 * "Not connected" everywhere. There is no manual level picker.
 */
export const STUDENT_AUTH = {
  sessionEndpoint: '',
  loginPath: '',
};

/** Public contact details. All contact data found in the portals was demo data. */
export const CONTACT = {
  email: '',
  phone: '',
  address: '',
};

// ---------------------------------------------------------------------------

const join = (base, path) => `${base.replace(/\/+$/, '')}/${String(path).replace(/^\/+/, '')}`;

/** Resolved URL for a role or level, or null if it is not connected. */
export function resolveUrl(entry) {
  if (!ALS_BASE_URL || !entry || !entry.path) return null;
  return join(ALS_BASE_URL, entry.path);
}

export function resolveStudentAuth(key) {
  const p = STUDENT_AUTH[key];
  if (!ALS_BASE_URL || !p) return null;
  return join(ALS_BASE_URL, p);
}

/** 'class-7' | 'Class 7' | 7 -> level object, or null. */
export function levelForClass(classId) {
  const m = String(classId ?? '').match(/(\d{1,2})/);
  if (!m) return null;
  const n = Number(m[1]);
  return STUDENT_LEVELS.find((l) => n >= l.from && n <= l.to) ?? null;
}
