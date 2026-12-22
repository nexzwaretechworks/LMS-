import { CREATOR_PERMISSION_LABELS as LABEL } from '@als/content';
import type { PermissionDef } from '@/config/permissions';
import type { PermissionKey, Permissions } from '@/types';

export const WORKFLOW = 'Content workflow';
export const CONTENT_TYPES = 'Content types';

export const PERMISSIONS: PermissionDef<PermissionKey>[] = [
  {
    key: 'courses',
    group: WORKFLOW,
    short: 'Create content',
    title: LABEL.courses,
    detail: 'Start new courses, chapters and lessons',
  },
  {
    key: 'edit',
    group: WORKFLOW,
    short: 'Edit content',
    title: LABEL.edit,
    detail: 'Change existing courses and lessons',
  },
  {
    key: 'drafts',
    group: WORKFLOW,
    short: 'Save drafts',
    title: LABEL.drafts,
    detail: 'Keep unfinished work as a draft',
  },
  {
    key: 'submit',
    group: WORKFLOW,
    short: 'Submit for approval',
    title: LABEL.submit,
    detail: 'Send finished work to the review queue',
  },
  {
    key: 'publish',
    group: WORKFLOW,
    short: 'Publish content',
    title: LABEL.publish,
    detail: 'Publish without review. Off until the rule is confirmed',
  },
  {
    key: 'library',
    group: WORKFLOW,
    short: 'View library',
    title: LABEL.library,
    detail: 'Open the Media Library and choose files from it',
  },
  {
    key: 'media',
    group: CONTENT_TYPES,
    short: 'Upload media',
    title: LABEL.media,
    detail: 'Video, PDF, PPT, Word, SCORM and audio',
  },
  {
    key: 'games',
    group: CONTENT_TYPES,
    short: 'Configure games',
    title: LABEL.games,
    detail: 'Add questions and assets to reusable game templates',
  },
  {
    key: 'quizzes',
    group: CONTENT_TYPES,
    short: 'Quizzes and tests',
    title: LABEL.quizzes,
    detail: 'Question bank items and tests',
  },
];

export const DEFAULT_PERMISSIONS: Permissions = {
  courses: true,
  edit: true,
  drafts: true,
  submit: true,
  publish: false,
  library: true,
  media: true,
  games: true,
  quizzes: true,
};

/** Content Creator portal's own names for these keys (createCourses, editContent, ...). */
export { CONTENT_CREATOR_APP_KEYS } from '@als/content';

export const APPROVAL_REQUIRED =
  'Platform rules require approval. Change this in Settings, Roles and permissions.';
