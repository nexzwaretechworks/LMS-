import { SCHOOL_ADMIN_PERMISSION_LABELS as LABEL } from '@als/content';
import type { PermissionDef } from '@/config/permissions';
import type { SchoolAdminPermissionKey, SchoolAdminPermissions } from '@/types';

const PORTAL = 'School Admin portal';

export const ADMIN_PERMISSIONS: PermissionDef<SchoolAdminPermissionKey>[] = [
  {
    key: 'dashboard',
    group: PORTAL,
    short: 'Dashboard',
    title: LABEL.dashboard,
    detail: 'See the school dashboard and its figures',
  },
  {
    key: 'teachers',
    group: PORTAL,
    short: 'Teachers',
    title: LABEL.teachers,
    detail: 'Add, edit and deactivate teacher accounts',
  },
  {
    key: 'students',
    group: PORTAL,
    short: 'Students',
    title: LABEL.students,
    detail: 'Enrol students and manage their records',
  },
  {
    key: 'classes',
    group: PORTAL,
    short: 'Classes',
    title: LABEL.classes,
    detail: 'Sections, timetables and teacher assignments',
  },
  {
    key: 'reports',
    group: PORTAL,
    short: 'Reports',
    title: LABEL.reports,
    detail: 'Progress, attendance and usage reports',
  },
  {
    key: 'settings',
    group: PORTAL,
    short: 'Settings',
    title: LABEL.settings,
    detail: 'School profile, academic year and school-level roles',
  },
];

export const DEFAULT_ADMIN_PERMISSIONS: SchoolAdminPermissions = {
  dashboard: true,
  teachers: true,
  students: true,
  classes: true,
  reports: true,
  settings: true,
};
