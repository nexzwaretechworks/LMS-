/* ==========================================================
   School Admin permission service (frontend only).

   Loads the signed-in School Admin's permissions, the six that Super Admin grants
   (keys and labels: access-keys.ts, generated from shared/als-content), and answers
   "may this account open this page?" for the router in app.ts.

   Source of the permissions:
   - Today (mock): MOCK_ACCOUNTS below, keyed by the email typed at login. It mirrors the
     School Admin accounts seeded in the Super Admin demo, plus preset demo accounts for
     trying permission combinations. Changes made in the Super Admin demo do NOT reach this
     portal: the two demos keep separate data in separate browsers/origins.
   - Later (backend): set LU_CONFIG.accessApiBaseUrl; load() then calls
     GET {accessApiBaseUrl}/me/access with the session cookie and validates the answer.

   Nothing here is written to localStorage or sessionStorage. Permissions are re-read on
   every page load and when the window regains focus.
   These checks only shape the UI. The backend must refuse every request the account is not
   permitted to make.
   ========================================================== */
const AdminAccess = (function () {
  type Perms = Record<SchoolAdminPermissionKey, boolean>;
  type Status = 'active' | 'invited' | 'suspended';
  /** Same shape as SchoolAdminAccess in shared/als-content/src/access.ts. */
  interface Profile {
    role: 'school_admin';
    accountId: string;
    name: string;
    email: string;
    status: Status;
    permissions: Perms;
    updatedAt: string;
    schoolId: string;
    schoolName: string;
  }

  const KEYS = ALS_ACCESS.keys;
  const LABELS: Record<SchoolAdminPermissionKey, string> = ALS_ACCESS.labels;

  /** A full permission record from untrusted input: unknown keys dropped, anything not `true` is false. */
  function readPermissions(input: unknown): Perms {
    const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
    const out = {} as Perms;
    for (const k of KEYS) out[k] = src[k] === true;
    return out;
  }
  const all = (on: boolean): Perms => readPermissions(Object.fromEntries(KEYS.map((k) => [k, on])));
  const fromFlags = (flags: string): Perms => readPermissions(Object.fromEntries(KEYS.map((k, i) => [k, flags[i] === '1'])));

  /** Validates a GET /me/access answer. Anything malformed denies access. */
  function parseAccess(input: unknown): Profile {
    const raw = (input && typeof input === 'object' ? input : {}) as Partial<Profile>;
    if (raw.role !== 'school_admin' || typeof raw.accountId !== 'string') throw new Error('The access response is not for a School Admin account.');
    const status: Status = raw.status === 'active' || raw.status === 'invited' || raw.status === 'suspended' ? raw.status : 'suspended';
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      role: 'school_admin', accountId: raw.accountId, name: str(raw.name), email: str(raw.email), status,
      permissions: readPermissions(raw.permissions), updatedAt: str(raw.updatedAt), schoolId: str(raw.schoolId), schoolName: str(raw.schoolName),
    };
  }

  /* ---------- Mock directory (temporary, frontend-only demo data) ----------
     [email, accountId, name, schoolId, schoolName, status, flags in key order:
      dashboard teachers students classes reports settings] */
  const MOCK_ACCOUNTS: [string, string, string, string, string, Status, string][] = [
    // Mirrors the Super Admin demo seed (src/mocks/seed.ts there).
    ['lakshmi.n@greenfield.demo', 'ALS-SCH-0001-ADM01', 'Lakshmi Narayanan', 'ALS-SCH-0001', 'Greenfield Public School', 'active', '111111'],
    ['joseph.d@stmarys.demo', 'ALS-SCH-0002-ADM01', 'Joseph Daniel', 'ALS-SCH-0002', "St. Mary's Matriculation", 'active', '111110'],
    ['kavitha.r@sunrise.demo', 'ALS-SCH-0003-ADM01', 'Kavitha Rajan', 'ALS-SCH-0003', 'Sunrise Vidyalaya', 'active', '111111'],
    ['farhan.a@lotus.demo', 'ALS-SCH-0004-ADM01', 'Farhan Ali', 'ALS-SCH-0004', 'Lotus International', 'active', '111111'],
    ['suresh.b@riverdale.demo', 'ALS-SCH-0005-ADM01', 'Suresh Babu', 'ALS-SCH-0005', 'Riverdale Matric Hr. Sec.', 'active', '111111'],
    ['anitha.m@vidyamandir.demo', 'ALS-SCH-0006-ADM01', 'Anitha Mohan', 'ALS-SCH-0006', 'Vidya Mandir Matric', 'invited', '111111'],
    ['vignesh.r@oakridge.demo', 'ALS-SCH-0007-ADM01', 'Vignesh Raj', 'ALS-SCH-0007', 'Oakridge Academy', 'active', '110110'],
    ['deepa.s@brightfuture.demo', 'ALS-SCH-0008-ADM01', 'Deepa Shankar', 'ALS-SCH-0008', 'Bright Future School', 'suspended', '111111'],
    // Preset demo accounts for trying permission combinations (any password).
    ['admin.all@als.demo', 'ALS-DEMO-ADM-ALL', 'Demo Admin (all permissions)', 'ALS-SCH-0001', 'Greenfield Public School', 'active', '111111'],
    ['admin.none@als.demo', 'ALS-DEMO-ADM-NONE', 'Demo Admin (no permissions)', 'ALS-SCH-0001', 'Greenfield Public School', 'active', '000000'],
    ['admin.teachers@als.demo', 'ALS-DEMO-ADM-TCH', 'Demo Admin (teachers only)', 'ALS-SCH-0001', 'Greenfield Public School', 'active', '010000'],
    ['admin.reports@als.demo', 'ALS-DEMO-ADM-RPT', 'Demo Admin (dashboard and reports)', 'ALS-SCH-0001', 'Greenfield Public School', 'active', '100010'],
    ['admin.suspended@als.demo', 'ALS-DEMO-ADM-SUS', 'Demo Admin (suspended)', 'ALS-SCH-0001', 'Greenfield Public School', 'suspended', '111111'],
  ];
  const MOCK_UPDATED_AT = '2026-12-01T09:00:00.000Z';

  /** Any other email keeps the original demo behaviour: every permission granted. */
  function mockAccess(email: string): Profile {
    const e = email.trim().toLowerCase();
    const row = MOCK_ACCOUNTS.find((a) => a[0] === e);
    if (!row) {
      return { role: 'school_admin', accountId: 'ALS-DEMO-ADM', name: 'School Admin', email: e, status: 'active', permissions: all(true), updatedAt: MOCK_UPDATED_AT, schoolId: 'ALS-SCH-0001', schoolName: 'Greenfield Public School' };
    }
    const [mail, accountId, name, schoolId, schoolName, status, flags] = row;
    return { role: 'school_admin', accountId, name, email: mail, status, permissions: fromFlags(flags), updatedAt: MOCK_UPDATED_AT, schoolId, schoolName };
  }

  /** The email of the demo session (set by login.ts). */
  function sessionEmail(): string {
    try {
      const raw = JSON.parse(sessionStorage.getItem('als.schoolAdmin.session') || '{}') as { email?: unknown };
      return typeof raw.email === 'string' ? raw.email : '';
    } catch { return ''; }
  }

  function apiBase(): string {
    const w = typeof window === 'undefined' ? undefined : (window as Window);
    return (w?.LU_CONFIG?.accessApiBaseUrl || '').replace(/\/+$/, '');
  }

  /** Loads the signed-in account's access: the backend when configured, otherwise the mock directory. */
  async function load(email: string = sessionEmail()): Promise<Profile> {
    const base = apiBase();
    if (!base) return mockAccess(email);
    const res = await fetch(base + ALS_ACCESS.endpoint, { credentials: 'include', headers: { accept: 'application/json' } });
    // 403: the account exists but is suspended. Nothing is granted.
    if (res.status === 403) return { role: 'school_admin', accountId: '', name: '', email, status: 'suspended', permissions: all(false), updatedAt: '', schoolId: '', schoolName: '' };
    if (!res.ok) throw new Error(`Could not load your permissions (${res.status}).`);
    return parseAccess(await res.json());
  }

  /* ---------- Route rules ----------
     Each page needs at least one of the listed permissions. Pages not listed (Parent Connect,
     Content Library, Learning & Activities, Communication, Subscription, Audit History) have no
     Super Admin permission of their own and stay open to every active School Admin. */
  const ROUTE_PERMISSIONS: Record<string, SchoolAdminPermissionKey[]> = {
    dashboard: ['dashboard'],
    users: ['teachers', 'students'],
    academic: ['classes'],
    'academic/classes': ['classes'],
    'academic/create-class': ['classes'],
    reports: ['reports'],
    school: ['settings'],
    settings: ['settings'],
    'settings/roles': ['settings'],
  };
  /** Tabs of the Users page. Administrators are managed with School settings (as Roles & Permissions). */
  const USER_TAB_PERMISSIONS: Record<string, SchoolAdminPermissionKey> = { students: 'students', teachers: 'teachers', admins: 'settings' };

  const required = (route: string): SchoolAdminPermissionKey[] => ROUTE_PERMISSIONS[route] || [];
  const canOpen = (route: string, p: Perms): boolean => { const need = required(route); return !need.length || need.some((k) => p[k]); };
  const canUseUserTab = (tab: string, p: Perms): boolean => { const k = USER_TAB_PERMISSIONS[tab]; return !k || p[k]; };
  /** The first page of `order` this account may open (the landing page when Dashboard access is off). */
  const firstAllowed = (order: string[], p: Perms): string | null => order.find((r) => canOpen(r, p)) ?? null;
  const labelsFor = (keys: SchoolAdminPermissionKey[]): string[] => keys.map((k) => LABELS[k]);

  return { KEYS, LABELS, readPermissions, parseAccess, mockAccess, load, required, canOpen, canUseUserTab, firstAllowed, labelsFor, ROUTE_PERMISSIONS, USER_TAB_PERMISSIONS, MOCK_ACCOUNTS };
})();

// Node (tests) loads this file as CommonJS; browsers get a global.
if (typeof module === 'object' && module && module.exports) module.exports = AdminAccess;
