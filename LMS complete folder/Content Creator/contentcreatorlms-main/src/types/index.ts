// Shared domain types. IDs and shapes are kept compatible with the Super Admin portal
// (creator, curriculum and content types) so both portals can later share an API.
import type {
  MediaType, MediaStatus, LessonType, StudentCan, ResourceFile, VideoContent, Lesson, CourseChapter, CourseStatus, VersionEntry, Course, CourseStats,
} from '@als/content';
import { CONTENT_CREATOR_APP_KEYS, CREATOR_PERMISSION_KEYS, CREATOR_PERMISSION_LABELS, type ContentCreatorAppPermissionKey } from '@als/content';

export type CreatorStatus = 'Active' | 'Suspended' | 'Invited';

/**
 * Permission names used in this portal's code. They are the Super Admin permissions, under this
 * portal's own names: the mapping (and the labels) live in @als/content (access.ts), so
 * Super Admin and this portal cannot drift apart.
 */
export type PermissionKey = ContentCreatorAppPermissionKey;

export const PERMISSION_LABELS = Object.fromEntries(
  CREATOR_PERMISSION_KEYS.map((k) => [CONTENT_CREATOR_APP_KEYS[k], CREATOR_PERMISSION_LABELS[k]]),
) as Record<PermissionKey, string>;

export interface Creator {
  id: string; // ALS-CC-001
  name: string;
  displayName: string;
  email: string;
  mobile: string;
  bio: string;
  photo?: string;
  board: string;
  subject: string;
  classes: number[];
  syllabusVersion: string;
  status: CreatorStatus;
  permissions: Record<PermissionKey, boolean>;
  /** When Super Admin last changed the permissions (mock: set by POST /dev/access). */
  permissionsUpdatedAt?: string;
  password: string; // demo only, never do this for real
  mustChangePassword: boolean;
  allocatedBy: string;
  createdAt: string;
  lastLoginAt?: string;
}

export type PublicCreator = Omit<Creator, 'password'>;

/**
 * What the session keeps (and persists in localStorage): the profile without the password and
 * without permissions. Permissions are loaded from GET /me/access and held in memory only
 * (store/access.ts), so a stored session can never grant anything.
 */
export type SessionCreator = Omit<Creator, 'password' | 'permissions'>;

export interface SyllabusChapter {
  id: string; // SYL-MATH-4-06
  board: string;
  subject: string;
  classNo: number;
  number: number;
  title: string;
}

export interface Curriculum {
  board: string;
  syllabusVersion: string;
  syllabusStatus: 'Approved';
  subject: string;
  chapters: SyllabusChapter[];
  xpRules: XpRules;
}

export interface XpRules {
  theory: number;
  video: number;
  game: number;
  quiz: number;
  badge: { name: string; afterGames: number };
}

// Academic content model: defined ONCE in the shared ALS content contract (@als/content, folder
// LMS complete folder/shared/als-content) and used unchanged here, so Content Creator and every LMS
// follow the same structure. Edit the model there, not here.
export type {
  MediaType, MediaStatus, LessonType, StudentCan, ResourceFile, VideoContent, Lesson, CourseChapter, CourseStatus, VersionEntry, Course, CourseStats,
};

export type SubmissionStatus = 'Submitted' | 'In review' | 'Changes requested' | 'Approved' | 'Published' | 'Withdrawn';

export interface ReviewComment {
  id: string;
  authorId: string;
  authorName: string;
  location: string;
  lessonId?: string;
  text: string;
  status: 'Open' | 'Resolved';
  at: string;
  replies: { authorName: string; text: string; at: string }[];
}

export interface Submission {
  id: string; // SUB-0001
  courseId: string;
  creatorId: string;
  version: number;
  submittedAt: string;
  status: SubmissionStatus;
  reviewerId: string;
  reviewerName: string;
  note: string;
  reason?: string;
  decidedAt?: string;
  comments: ReviewComment[];
}

export interface GameTemplate {
  id: TemplateId;
  name: string;
  description: string;
  classMin: number;
  classMax: number;
  enabledBySuperAdmin: boolean;
}

export type TemplateId = 'match-pairs' | 'drag-drop' | 'memory-cards' | 'math-challenge' | 'word-puzzle' | 'quiz-challenge';

export interface CardSide {
  kind: 'text' | 'image';
  text: string; // for image cards this is the description / alt text
}

export interface GamePair {
  id: string;
  a: CardSide;
  b: CardSide;
}

export interface GameConfig {
  pairs: GamePair[]; // match pairs, memory cards
  items: { id: string; text: string; targetId: string }[]; // drag and drop
  targets: { id: string; label: string }[];
  range: { min: number; max: number; ops: ('+' | '-' | '×' | '÷')[]; count: number }; // math challenge
  words: { id: string; word: string; clue: string }[]; // word puzzle
  questionIds: string[]; // quiz challenge
}

export interface GameSettings {
  difficulty: 'Easy' | 'Medium' | 'Hard';
  timeLimit: 'No limit' | '1 min' | '2 min' | '5 min';
  attempts: 'Unlimited' | '1' | '2' | '3';
  shuffle: boolean;
  readAloud: boolean;
}

export interface GameActivity {
  id: string; // GAME-0001
  creatorId: string;
  templateId: TemplateId;
  title: string;
  classNo: number;
  courseId?: string;
  lessonId?: string;
  status: 'Draft' | 'Ready';
  config: GameConfig;
  settings: GameSettings;
  updatedAt: string;
}

export type QuestionType = 'mcq-single' | 'mcq-multi' | 'true-false' | 'fill-blank' | 'match' | 'short-answer' | 'ordering';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  'mcq-single': 'Multiple choice (one answer)',
  'mcq-multi': 'Multiple choice (multiple answers)',
  'true-false': 'True or false',
  'fill-blank': 'Fill in blank',
  match: 'Match',
  'short-answer': 'Short answer',
  ordering: 'Ordering',
};

export const QUESTION_TYPE_SHORT: Record<QuestionType, string> = {
  'mcq-single': 'MCQ',
  'mcq-multi': 'MCQ (multi)',
  'true-false': 'True or false',
  'fill-blank': 'Fill in blank',
  match: 'Match',
  'short-answer': 'Short answer',
  ordering: 'Ordering',
};

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type Bloom = 'Remember' | 'Understand' | 'Apply' | 'Analyse' | 'Evaluate' | 'Create';

export interface QuestionOption {
  id: string;
  text: string;
  correct: boolean;
  image?: string;
}

export interface Question {
  id: string; // Q-0001
  creatorId: string;
  classNo: number;
  syllabusChapterId: string;
  type: QuestionType;
  text: string;
  options: QuestionOption[]; // mcq, true/false
  answer: string; // fill in blank, short answer
  pairs: { id: string; left: string; right: string }[]; // match
  order: { id: string; text: string }[]; // ordering (correct order)
  marks: number;
  explanation: string;
  difficulty: Difficulty;
  bloom: Bloom;
  status: 'Draft' | 'In review' | 'Approved';
  correctRate?: number; // analytics, published only
  createdAt: string;
  updatedAt: string;
}

export interface Quiz {
  id: string; // QZ-0001
  creatorId: string;
  title: string;
  classNo: number;
  syllabusChapterId?: string;
  courseId?: string;
  lessonId?: string;
  kind: 'practice' | 'chapter-test';
  passMark: number;
  timeLimit: 'No limit' | '5 min' | '10 min' | '15 min' | '20 min' | '30 min';
  attempts: 'Unlimited' | '1' | '2' | '3';
  shuffle: boolean;
  showAnswers: boolean;
  questionIds: string[];
  status: 'Draft' | 'Ready';
  updatedAt: string;
}

// MediaType and MediaStatus: from @als/content (see the content model block above).

export interface MediaItem {
  id: string; // MED-0001
  creatorId: string;
  name: string;
  type: MediaType;
  sizeMb: number;
  status: MediaStatus;
  progress?: number;
  duration?: string;
  pages?: number;
  altText?: string;
  flaggedReason?: string;
  uploadedAt: string;
}

export type NotificationCategory = 'reviews' | 'announcements' | 'system';

export interface AppNotification {
  id: string;
  creatorId: string;
  category: NotificationCategory;
  tone: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  title: string;
  detail: string;
  at: string;
  read: boolean;
  link?: string;
}

export interface ActivityEntry {
  id: string;
  creatorId: string;
  at: string;
  action: string;
  target: string;
}

export interface AllocationRequest {
  id: string;
  creatorId: string;
  classes: number[];
  subjects: string[];
  reason: string;
  at: string;
}

export interface Preferences {
  creatorId: string;
  notifications: { reviews: boolean; announcements: boolean; system: boolean; emailDigest: boolean };
  editor: { autosaveSeconds: number; defaultLessonMinutes: number; spellcheckLang: 'en-IN' | 'en-GB' | 'en-US' | 'ta-IN' };
  twoStep: boolean;
}

export interface Session {
  id: string;
  creatorId: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface Db {
  seededAt: string;
  creators: Creator[];
  curricula: Curriculum[];
  templates: GameTemplate[];
  courses: Course[];
  submissions: Submission[];
  games: GameActivity[];
  quizzes: Quiz[];
  questions: Question[];
  media: MediaItem[];
  notifications: AppNotification[];
  activity: ActivityEntry[];
  allocationRequests: AllocationRequest[];
  preferences: Preferences[];
  sessions: Session[];
}

export interface SearchResult {
  kind: 'course' | 'lesson' | 'question' | 'media';
  id: string;
  title: string;
  subtitle: string;
  link: string;
}
