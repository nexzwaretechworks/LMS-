import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATOR_PERMISSION_KEYS, CONTENT_CREATOR_APP_KEYS, SCHOOL_ADMIN_PERMISSION_KEYS, SCHOOL_ADMIN_PERMISSION_LABELS,
  CREATOR_PERMISSION_LABELS, readPermissionSet, toContentCreatorPermissions, fromContentCreatorPermissions,
  allPermissions, ACCESS_ENDPOINTS,
} from '../src';

test('access: every key has a label, and Content Creator names are one-to-one', () => {
  assert.deepEqual(Object.keys(SCHOOL_ADMIN_PERMISSION_LABELS), [...SCHOOL_ADMIN_PERMISSION_KEYS]);
  assert.deepEqual(Object.keys(CREATOR_PERMISSION_LABELS).sort(), [...CREATOR_PERMISSION_KEYS].sort());
  const names = Object.values(CONTENT_CREATOR_APP_KEYS);
  assert.equal(new Set(names).size, CREATOR_PERMISSION_KEYS.length);
  // The five names Content Creator had before access management must not change.
  assert.deepEqual(names.slice(0, 5), ['createCourses', 'uploadMedia', 'configureGames', 'quizzes', 'publishDirectly']);
  assert.equal(ACCESS_ENDPOINTS.me(), '/me/access');
});

test('access: untrusted input is denied by default', () => {
  const read = readPermissionSet(SCHOOL_ADMIN_PERMISSION_KEYS, { dashboard: true, reports: 'yes', admin: true });
  assert.deepEqual(read, { dashboard: true, teachers: false, students: false, classes: false, reports: false, settings: false });
  assert.deepEqual(readPermissionSet(SCHOOL_ADMIN_PERMISSION_KEYS, null), allPermissions(SCHOOL_ADMIN_PERMISSION_KEYS, false));
});

test('access: Content Creator names convert both ways', () => {
  const canonical = { ...allPermissions(CREATOR_PERMISSION_KEYS, true), publish: false, library: false };
  const app = toContentCreatorPermissions(canonical);
  assert.equal(app.publishDirectly, false); assert.equal(app.viewLibrary, false); assert.equal(app.createCourses, true);
  assert.deepEqual(fromContentCreatorPermissions(app), canonical);
  assert.deepEqual(fromContentCreatorPermissions({ createCourses: true }), { ...allPermissions(CREATOR_PERMISSION_KEYS, false), courses: true });
});
