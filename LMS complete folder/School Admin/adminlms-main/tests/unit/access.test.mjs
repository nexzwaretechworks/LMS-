// Account permissions (src/app/permissions.ts + generated src/app/access-keys.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// permissions.js reads the ALS_ACCESS global, as it does in the browser (script order in index.html).
globalThis.ALS_ACCESS = require('../../js/access-keys.js');
const AdminAccess = require('../../js/permissions.js');

const KEYS = ['dashboard', 'teachers', 'students', 'classes', 'reports', 'settings'];
const perms = (on) => Object.fromEntries(KEYS.map((k) => [k, on.includes(k)]));

test('uses the six Super Admin keys and labels', () => {
  assert.deepEqual([...AdminAccess.KEYS], KEYS);
  assert.equal(AdminAccess.LABELS.teachers, 'Teacher management');
  assert.equal(AdminAccess.LABELS.settings, 'School settings');
});

test('generated keys match the shared package', { skip: !existsSync(join(root, '..', '..', 'shared', 'als-content', 'src', 'access.ts')) && 'shared folder not present' }, async () => {
  const shared = await import(pathToFileURL(join(root, '..', '..', 'shared', 'als-content', 'src', 'access.ts')).href);
  assert.deepEqual([...AdminAccess.KEYS], [...shared.SCHOOL_ADMIN_PERMISSION_KEYS]);
  assert.deepEqual({ ...AdminAccess.LABELS }, { ...shared.SCHOOL_ADMIN_PERMISSION_LABELS });
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'sync-access.mjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('reads untrusted permissions deny-by-default', () => {
  const p = AdminAccess.readPermissions({ dashboard: true, teachers: 'yes', extra: true });
  assert.deepEqual(p, perms(['dashboard']));
  assert.throws(() => AdminAccess.parseAccess({ role: 'creator', accountId: 'x' }));
  const parsed = AdminAccess.parseAccess({ role: 'school_admin', accountId: 'A1', status: '??', permissions: { reports: true } });
  assert.equal(parsed.status, 'suspended');
  assert.deepEqual(parsed.permissions, perms(['reports']));
});

test('mock accounts mirror the Super Admin seed and preset combinations', () => {
  assert.deepEqual(AdminAccess.mockAccess('lakshmi.n@greenfield.demo').permissions, perms(KEYS));
  assert.deepEqual(AdminAccess.mockAccess('joseph.d@stmarys.demo').permissions, perms(['dashboard', 'teachers', 'students', 'classes', 'reports']));
  assert.deepEqual(AdminAccess.mockAccess('Vignesh.R@oakridge.demo').permissions, perms(['dashboard', 'teachers', 'classes', 'reports']));
  assert.equal(AdminAccess.mockAccess('deepa.s@brightfuture.demo').status, 'suspended');
  assert.deepEqual(AdminAccess.mockAccess('admin.none@als.demo').permissions, perms([]));
  assert.deepEqual(AdminAccess.mockAccess('admin.teachers@als.demo').permissions, perms(['teachers']));
  // Any other email keeps the original demo: everything granted.
  assert.deepEqual(AdminAccess.mockAccess('someone@school.edu').permissions, perms(KEYS));
});

test('route rules', () => {
  const none = perms([]);
  const all = perms(KEYS);
  for (const r of ['dashboard', 'users', 'academic', 'academic/classes', 'academic/create-class', 'reports', 'school', 'settings', 'settings/roles']) {
    assert.equal(AdminAccess.canOpen(r, all), true, r);
    assert.equal(AdminAccess.canOpen(r, none), false, r);
  }
  // Pages without a permission of their own stay open.
  for (const r of ['parents', 'content', 'content/upload', 'learning', 'communication', 'subscription', 'audit']) assert.equal(AdminAccess.canOpen(r, none), true, r);
  // Users opens with either Teacher or Student management; each tab needs its own.
  assert.equal(AdminAccess.canOpen('users', perms(['teachers'])), true);
  assert.equal(AdminAccess.canUseUserTab('teachers', perms(['teachers'])), true);
  assert.equal(AdminAccess.canUseUserTab('students', perms(['teachers'])), false);
  assert.equal(AdminAccess.canUseUserTab('admins', perms(['teachers'])), false);
  assert.equal(AdminAccess.canUseUserTab('admins', perms(['settings'])), true);
  // Landing page when Dashboard access is off.
  const order = ['dashboard', 'users', 'parents', 'school', 'academic', 'reports'];
  assert.equal(AdminAccess.firstAllowed(order, perms(['reports'])), 'parents');
  assert.equal(AdminAccess.firstAllowed(['dashboard', 'reports'], perms(['reports'])), 'reports');
  assert.equal(AdminAccess.firstAllowed(['dashboard'], none), null);
  assert.deepEqual(AdminAccess.labelsFor(AdminAccess.required('users')), ['Teacher management', 'Student management']);
});

test('load() uses the mock directory and stores nothing', async () => {
  const p = await AdminAccess.load('admin.reports@als.demo');
  assert.equal(p.role, 'school_admin');
  assert.deepEqual(p.permissions, perms(['dashboard', 'reports']));
});
