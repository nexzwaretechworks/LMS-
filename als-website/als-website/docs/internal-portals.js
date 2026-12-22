/**
 * Internal ALS portals: Super Admin, School Admin and Content Creator.
 *
 * These roles are NOT part of the public website. This file is deliberately not imported
 * anywhere in src/, so nothing here is shown on the site or included in its build.
 * Each portal keeps its own separate login page and URL in its own application
 * (superadminlms, adminlms, contentcreatorlms); authorised users reach them directly.
 * The entries are kept here, unchanged, as the record of those portals and their routes.
 */
export const INTERNAL_PORTAL_ROLES = [
  { id: 'super-admin', label: 'Super Admin Login', short: 'Super Admin', icon: 'shield', path: null,
    note: 'Super Admin portal (superadminlms) — its own /login route today.' },
  { id: 'school-admin', label: 'School Admin Login', short: 'School Admin', icon: 'school', path: null,
    note: 'School Admin portal (adminlms) — has no login screen yet.' },
  { id: 'content-creator', label: 'Content Creator Login', short: 'Content Creator', icon: 'pen', path: null,
    note: 'Content Creator portal (contentcreatorlms) — its own /login route today.' },
];
