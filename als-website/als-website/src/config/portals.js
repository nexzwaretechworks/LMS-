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
 * The common ALS sign-in page on this website. The Teacher, Student and Parent options of the
 * Login dropdown all open it. It is a front-end page only for now: it does not sign anyone in.
 */
export const COMMON_LOGIN_PATH = '/login';

/**
 * The login options shown on the public website, in order: Teacher, Student, Parent.
 * These are the only portals the public site shows or links to.
 */
export const LOGIN_ROLES = [
  // Teacher Login opens the common sign-in page with ?role=teacher. On the TEMPORARY demo
  // credentials (TEACHER_DEMO_LOGIN) it redirects to the existing Teacher Portal (TEACHER_PORTAL_URL).
  { id: 'teacher', label: 'Teacher Login', short: 'Teacher', icon: 'teacher', path: null,
    loginPath: '/login?role=teacher',
    note: 'Teacher portal (teacherlms) — demo sign-in on /login?role=teacher, then redirect.' },
  // ONE Student Login for Classes 1-12. It becomes a link (to the /student/ gateway)
  // only when STUDENT_AUTH.sessionEndpoint is configured; the gateway then routes
  // each signed-in student by the class on their account. Students never pick a level.
  // TEMPORARY DEMO: Student Login opens the common sign-in page with ?role=student. Each of the four
  // STUDENT_DEMO_LOGINS opens its own level's existing portal (STUDENT_LEVELS[].portal).
  { id: 'student', label: 'Student Login', short: 'Student', icon: 'student', gateway: '/student/', needsStudentAuth: true,
    loginPath: '/login?role=student',
    note: 'One login for Classes 1-12; routed automatically by class after sign-in.' },
  // Parent Login opens the common sign-in page with ?role=parent. On the TEMPORARY demo
  // credentials (PARENT_DEMO_LOGIN) it opens the existing Parent Portal (PARENT_PORTAL_URL).
  { id: 'parent', label: 'Parent Login', short: 'Parent', icon: 'parent', path: null,
    loginPath: '/login?role=parent',
    note: 'Parent portal (parentslms) — demo sign-in on /login?role=parent, then opens /parent/.' },
];

/**
 * The existing Teacher Portal (LMS complete folder/Teacher/teacherlms-main, React + Vite, HashRouter).
 * It is built with its own tooling into public/teacher/ (tools/build-teacher.mjs) and served by
 * THIS website at /teacher/: same origin and port, no separate Teacher Portal server.
 * The portal uses HashRouter; its Dashboard is the hash route '#/'.
 */
export const TEACHER_PORTAL_URL = '/teacher/#/';

/**
 * TEMPORARY DEMO CREDENTIALS: front-end check only, NOT real authentication.
 * Anyone can read these in the browser bundle. Remove this block when back-end sign-in is added.
 */
export const TEACHER_DEMO_LOGIN = {
  email: 'teacher@alsdemo.com',
  password: 'Teacher@123',
};

/**
 * The existing Parent Portal (LMS complete folder/Parent, React 18 + Vite 6, BrowserRouter).
 * Built with its own tooling into public/parent/ (tools/build-parent.mjs) and served by THIS
 * website at /parent/. '/parent/' redirects inside the portal to its Family overview (/parent/parent).
 */
export const PARENT_PORTAL_URL = '/parent/';

/**
 * TEMPORARY DEMO CREDENTIALS: front-end check only, NOT real authentication.
 * The password is never stored: after a match, /login keeps only a one-time
 * { role: 'parent', at } marker in sessionStorage, which the Parent Portal consumes to open its own
 * demo session. Remove this block when back-end sign-in is added.
 */
export const PARENT_DEMO_LOGIN = {
  email: 'parent@alsdemo.com',
  password: 'Parent@123',
};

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
  { id: 'primary', label: 'Primary School', classes: 'Classes 1–5', from: 1, to: 5, path: null, portal: '/primary/' },
  { id: 'middle', label: 'Middle School', classes: 'Classes 6–8', from: 6, to: 8, path: null, portal: '/middle/' },
  { id: 'high', label: 'High School', classes: 'Classes 9–10', from: 9, to: 10, path: null, portal: '/high-school/#/' },
  { id: 'higher-secondary', label: 'Higher Secondary', classes: 'Classes 11–12', from: 11, to: 12, path: null, portal: '/higher-secondary/#/' },
];
// `portal`: where the existing level portal is served by THIS website (built from its own source by
// tools/build-students.mjs). Primary redirects itself to its dashboard (/primary/student/primary);
// Middle opens on its Dashboard screen; High School and Higher Secondary open their dashboard at '#/'.

/**
 * TEMPORARY DEMO CREDENTIALS: front-end check only, NOT real authentication.
 * Anyone can read these in the browser bundle; nothing is stored. Each one opens its level's portal,
 * which then opens its own built-in demo student. Remove this block when back-end sign-in is added.
 * `level` is a STUDENT_LEVELS id.
 */
export const STUDENT_DEMO_LOGINS = [
  { level: 'primary', email: 'primary@alsdemo.com', password: 'Primary@123' },
  { level: 'middle', email: 'middle@alsdemo.com', password: 'Middle@123' },
  { level: 'high', email: 'highschool@alsdemo.com', password: 'High@123' },
  { level: 'higher-secondary', email: 'highersecondary@alsdemo.com', password: 'Higher@123' },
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
