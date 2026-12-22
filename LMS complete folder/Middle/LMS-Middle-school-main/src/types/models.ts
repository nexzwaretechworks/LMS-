// ALS Middle School LMS – shared domain types
// ---------------------------------------------------------------------------
// Shapes of the demo data (src/data/*) and of the records the service layer
// (src/services/alsServices.ts) keeps in localStorage. When the real ALS APIs
// are wired in, these interfaces are the contract the screens rely on.
// ---------------------------------------------------------------------------

/** Generic string-keyed dictionary. */
export type Dict<T> = Record<string, T>;

// ---------------------------------------------------------------------------
// Enumerations (string literal unions keep the stored JSON human-readable)
// ---------------------------------------------------------------------------
export type ProgressStatus = "completed" | "in-progress" | "not-started";
export type ClassLevel = 6 | 7 | 8;
export type Difficulty = "easy" | "medium" | "hard";
export type ResourceType = "video" | "pdf" | "lesson" | "practice" | "worksheet";
export type QuestionType = "mcq" | "true_false" | "multi_select" | "fill_blank" | "short_answer";
export type AssignmentStatus = "todo" | "submitted" | "graded";
export type LiveClassStatus = "live" | "upcoming" | "completed" | "recording";
export type AttendanceStatus = "present" | "partial" | "absent";
export type CertificateStatus = "issued" | "revoked";
export type ThemeMode = "light" | "dark" | "system";
export type NotificationCategoryId = "assignment" | "exam" | "announcement" | "live" | "learning" | "result";

/** Screen ids used by the router (hash fragment, e.g. `#04`). */
export enum ScreenId {
  Login = "01",
  Dashboard = "02",
  MyLearning = "03",
  ChapterList = "04",
  VideoLesson = "05",
  Quiz = "06",
  Challenges = "07",
  Assignments = "08",
  Progress = "09",
  Achievements = "10",
  AiBuddy = "11",
  LiveClasses = "12",
  Profile = "13",
  Exams = "14",
  Bookmarks = "15",
  Notifications = "16",
  ParentConnect = "17",
  CertVerify = "18"
}

/** Event names published on the ALS_EVENTS bus. */
export enum AlsEvent {
  ResourcesChanged = "resources-changed",
  BookmarksChanged = "bookmarks-changed",
  ExamsChanged = "exams-changed",
  NotificationsChanged = "notifications-changed"
}

// ---------------------------------------------------------------------------
// Core LMS content (src/data/lmsData.ts)
// ---------------------------------------------------------------------------
export interface Student {
  name: string;
  grade: string;
  section: string;
  rollNo: string;
  school: string;
  email: string;
  phone: string;
  streakDays: number;
  points: number;
  avatarUrl: string;
  completedChapters: number;
  totalChapters: number;
  overallProgress: number;
  weeklyStudyHours: string;
  // Filled at runtime from the selected demo account / settings
  accountId?: string;
  classLevel?: number;
  theme?: string;
  // Profile & settings (Screen 13)
  academicYear?: string;
  medium?: string;
  status?: string;
  language?: string;
  downloadWifiOnly?: boolean;
  twoFactorAuth?: boolean;
  notifications?: NotificationPrefs;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  status: ProgressStatus;
  statusLabel: string;
  badgeColor: string;
  lessonsCount: number;
  quizzesCount: number;
  duration?: string;
  progress?: number;
  isCurrent?: boolean;
}

export interface Subject {
  id: string;
  title: string;
  classGrade: string;
  chaptersCount: number;
  progress: number;
  color: string;
  bgGradient: string;
  lightBg: string;
  borderColor: string;
  accentColor: string;
  iconType: string;
  description: string;
  chapters: Chapter[];
}

export interface OngoingChapter {
  id: string;
  subjectId: string;
  subjectTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  progress: number;
  iconType: string;
  accentColor: string;
}

export interface FinishedChapter {
  id: string;
  subjectId: string;
  subjectTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  iconType?: string;
  status?: string;
}

export interface LessonChecklistItem {
  id: string;
  title: string;
  done: boolean;
  meta: string;
  score?: string | null;
}

export interface KeyConcept {
  term: string;
  definition: string;
}

export interface LessonResourceItem {
  id: string;
  title: string;
  type: string;
  active: boolean;
  duration?: string;
  size?: string;
  pages?: number;
  count?: string;
  questions?: number;
  marks?: string;
}

export interface Lesson {
  subjectId: string;
  subjectName: string;
  chapterNumber: number;
  chapterTitle: string;
  duration: string;
  videoTitle: string;
  instructor: string;
  isCompleted: boolean;
  progress: number;
  theme: string;
  description: string;
  checklist: LessonChecklistItem[];
  keyConcepts?: KeyConcept[];
  resources?: LessonResourceItem[];
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  highlightOrganelle?: string;
}

export interface Challenge {
  id: string;
  title: string;
  subtitle: string;
  subject: string;
  points: number;
  icon: string;
  color: string;
  bgGradient: string;
  completed: boolean;
  requirement: string;
  [extra: string]: unknown;
}

export interface Assignment {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  dueFormatted: string;
  marks: number;
  status: AssignmentStatus;
  statusBadge: string;
  icon: string;
  instructions?: string;
  submissionFile?: string | null;
  score?: number;
  teacherFeedback?: string;
  [extra: string]: unknown;
}

export interface Achievement {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  badgeGradient: string;
  unlocked: boolean;
  unlockedDate?: string;
  progress?: string;
  description: string;
}

export interface LiveClass {
  id: string;
  title: string;
  subject: string;
  timing: string;
  teacher: string;
  department: string;
  status: LiveClassStatus;
  statusLabel: string;
  btnLabel: string;
  attendees?: number;
  reminderSet?: boolean;
  duration?: string;
}

export interface LmsData {
  student: Student;
  subjects: Subject[];
  ongoingChapters: OngoingChapter[];
  finishedChapters: FinishedChapter[];
  lessonsCatalog: Dict<Lesson>;
  currentLesson: Lesson;
  quizQuestions: QuizQuestion[];
  challenges: Challenge[];
  assignments: Assignment[];
  achievements: Achievement[];
  liveClasses: LiveClass[];
  aiBuddyResponses: Dict<string>;
}

// ---------------------------------------------------------------------------
// ALS Phase 1 demo data (src/data/alsDemoData.ts)
// ---------------------------------------------------------------------------
export interface DemoMeta {
  mode: string;
  label: string;
  notice: string;
  brandName: string;
  orgName: string;
  logo: string;
  logo3d: string;
  mascot: string;
  mascotOriginal: string;
}

export interface StudentAccount {
  id: string;
  name: string;
  classLevel: ClassLevel;
  grade: string;
  section: string;
  rollNo: string;
  avatarUrl: string;
  initials: string;
}

export interface ParentAccount {
  id: string;
  name: string;
  relation: string;
  linkedStudentIds: string[];
}

export interface CourseNoteSection {
  heading: string;
  text: string;
}

export interface CourseNote {
  id: string;
  subjectId: string;
  chapterNumber: number;
  chapterTitle: string;
  classLevels?: number[];
  sections: CourseNoteSection[];
}

interface BankQuestionBase {
  id: string;
  classLevel: number;
  subjectId: string | null;
  chapterNumber: number | null;
  difficulty: Difficulty;
  text: string;
  marks: number;
  status?: string;
  source?: string;
  approvedBy?: string;
  explanation?: string;
}
export interface McqQuestion extends BankQuestionBase { type: "mcq"; options: string[]; answer: number; }
export interface TrueFalseQuestion extends BankQuestionBase { type: "true_false"; answer: boolean; options?: undefined; }
export interface MultiSelectQuestion extends BankQuestionBase { type: "multi_select"; options: string[]; answer: number[]; }
export interface FillBlankQuestion extends BankQuestionBase { type: "fill_blank"; answer: string[]; options?: undefined; }
export interface ShortAnswerQuestion extends BankQuestionBase { type: "short_answer"; answer: null; rubric?: string; options?: undefined; }

/** An approved question from the teacher question bank (discriminated by `type`). */
export type BankQuestion = McqQuestion | TrueFalseQuestion | MultiSelectQuestion | FillBlankQuestion | ShortAnswerQuestion;

export interface QuestionFilter {
  classLevel?: number;
  subjectId?: string | null;
  chapterNumbers?: number[];
  types?: QuestionType[];
  difficulty?: Difficulty;
}

export interface ExamSectionBlueprint {
  id: string;
  title: string;
  filter: QuestionFilter;
  count: number;
}

export interface Exam {
  id: string;
  title: string;
  subjectId: string;
  subjectTitle: string;
  classLevel: number;
  durationMinutes: number;
  maxAttempts: number;
  availability: string;
  windowLabel: string;
  teacher: string;
  instructions: string[];
  sections: ExamSectionBlueprint[];
}

export interface ExamHistorySection {
  id: string;
  title: string;
  scored: number;
  max: number;
  pending?: number;
  correct?: number;
  answered?: number;
  count?: number;
}

export interface ExamHistorySeed {
  examId: string;
  title: string;
  subjectId: string;
  subjectTitle: string;
  submittedAt: string;
  status: string;
  teacher: string;
  sections: ExamHistorySection[];
  teacherFeedback: string;
}

export interface Announcement {
  id: string;
  teacher: string;
  subject: string;
  date: string;
  title: string;
  body: string;
}

export interface AlsNotification {
  id: string;
  category: NotificationCategoryId | string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  target?: string;
  generated?: boolean;
}

export interface NotificationCategory {
  id: NotificationCategoryId;
  label: string;
  prefKey: keyof NotificationPrefs;
  color: string;
}

export interface AttendanceRecord {
  id: string;
  title: string;
  subject: string;
  date: string;
  teacher: string;
  minutes: number;
  attendedMinutes: number;
  status: AttendanceStatus;
}

export interface ApprovedRecording {
  id: string;
  liveId: string | null;
  title: string;
  subject: string;
  teacher: string;
  recordedOn: string;
  duration: string;
  approvedBy: string;
  approvedOn: string;
}

export interface CertificateRecord {
  code: string;
  certId: string;
  recipient: string;
  studentId: string;
  title: string;
  grade: string;
  date: string;
  status: CertificateStatus;
}

// ---------------------------------------------------------------------------
// Service-layer records (src/services/alsServices.ts)
// ---------------------------------------------------------------------------
export interface Integration {
  connected: boolean;
  purpose: string;
}

/** Minimal Storage surface used by the services (window.localStorage or the in-memory fallback). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ResourceTypeInfo {
  label: string;
  short: string;
  rule: string;
}

/** A trackable learning resource generated for a chapter. */
export interface LearningResource {
  id: string;
  type: ResourceType;
  typeLabel: string;
  rule: string;
  title: string;
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
  pages?: number;
  concepts?: number;
  questions?: number;
  durationSec?: number;
}

export type PracticeAnswers = Dict<number | string | boolean>;

/** Persisted completion record for one resource. */
export interface ResourceRecord {
  status: ProgressStatus;
  progress: number;
  seeded?: boolean;
  updatedAt?: string;
  lastOpenedAt?: string;
  opens?: number;
  watchedSec?: number;
  page?: number;
  maxPage?: number;
  viewed?: number[];
  attempted?: boolean;
  answers?: PracticeAnswers;
  /** Practice score text, e.g. "2 / 3" or "self-check". */
  score?: number | string;
  fileName?: string;
  completedAt?: string;
}

export interface ServiceResult<T = undefined> {
  ok: boolean;
  reason?: string;
  record?: T;
}

export interface ResourceItem {
  resource: LearningResource;
  record: ResourceRecord;
}

export interface ChapterSummary {
  items: ResourceItem[];
  completed: number;
  inProgress: number;
  notStarted: number;
  total: number;
  percent: number;
}

export interface ChapterSummaryWithChapter extends ChapterSummary {
  chapter: Chapter;
}

export interface SubjectSummary {
  subject: Subject;
  chapters: ChapterSummaryWithChapter[];
  completed: number;
  inProgress: number;
  notStarted: number;
  total: number;
  percent: number;
  chaptersCompleted: number;
}

export interface OverallSummary {
  subjects: SubjectSummary[];
  completed: number;
  inProgress: number;
  notStarted: number;
  total: number;
  percent: number;
}

/** Where a bookmark leads when re-opened. */
export interface BookmarkTarget {
  type: "resource" | "recording" | string;
  subjectId?: string;
  chapterNumber?: number;
  resourceType?: string;
  [extra: string]: unknown;
}

export interface Bookmark {
  id: string;
  kind?: string;
  title?: string;
  subtitle?: string;
  subjectId?: string;
  subjectTitle?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  open?: BookmarkTarget;
  target?: string;
  savedAt?: string;
  [extra: string]: unknown;
}

export interface PaperSection {
  id: string;
  title: string;
  questions: BankQuestion[];
}

export type ExamQuestion = BankQuestion & { sectionId: string; sectionTitle: string };

/** An answer value: option index (mcq), boolean (true/false), indices (multi-select) or text. */
export type ExamAnswer = number | string | boolean | number[];

export interface ExamResultSection {
  id: string;
  title: string;
  scored: number;
  max: number;
  pending: number;
  correct: number;
  answered: number;
  count: number;
}

export interface ExamResult {
  sections: ExamResultSection[];
  max: number;
  scored: number;
  pending: number;
  autoMax: number;
}

export interface TeacherFeedback {
  status: "pending" | "auto" | "published";
  text: string;
  teacher?: string;
}

export interface ExamAttempt {
  attemptId: string;
  examId: string;
  status: "in-progress" | "submitted";
  startedAt: string;
  deadline: number;
  answers: Dict<ExamAnswer>;
  marked: Dict<boolean>;
  visited: Dict<boolean>;
  current: number;
  saves: number;
  lastSavedAt: string | null;
  pendingSync: string[];
  resumes: number;
  submittedAt?: string;
  submitReason?: string;
  submissionId?: string;
  result?: ExamResult;
  teacherFeedback?: TeacherFeedback;
}

export type ExamStatus = "submitted" | "in-progress" | "expired" | string;

export interface ExamSubmitResult {
  ok: boolean;
  reason?: string;
  duplicate?: boolean;
  attempt?: ExamAttempt;
}

export interface ExamHistoryEntry {
  examId: string;
  title: string;
  subjectId: string;
  subjectTitle: string;
  submittedAt?: string;
  status: string;
  teacher: string;
  sections: ExamHistorySection[];
  scored: number;
  max: number;
  pending?: number;
  teacherFeedback: string;
  seeded?: boolean;
}

export interface NotificationPrefs {
  assignmentUpdates: boolean;
  examReminders: boolean;
  generalAnnouncements: boolean;
  liveClassReminders: boolean;
  learningUpdates: boolean;
  resultPublication: boolean;
  quizAlerts: boolean;
  challengeReminders: boolean;
  achievementAlerts: boolean;
}

export interface NotificationState {
  read: Dict<boolean>;
  deleted: Dict<boolean>;
  extra: AlsNotification[];
}

export interface NotificationChannel {
  id: string;
  label: string;
  available: boolean;
}

export interface NotificationInput {
  category: string;
  title: string;
  body: string;
  target?: string;
}

// Ask Lumi ------------------------------------------------------------------
export type SafetyCategory = "self_harm" | "bullying_or_abuse" | "unsafe" | "personal_info" | "academic_integrity";

export interface SafetyRule {
  category: SafetyCategory;
  escalate: boolean;
  patterns: RegExp[];
}

export interface SafetyVerdict {
  safe: boolean;
  category?: SafetyCategory;
  escalate?: boolean;
}

export interface LumiUsage {
  date: string;
  count: number;
  remaining: number;
}

export interface LumiContext {
  subjectId?: string;
  chapterNumber?: number | string;
  classLevel?: number;
}

export interface LumiQuestion extends LumiContext {
  text: string;
  imageName?: string | null;
}

export interface LumiHit {
  note: CourseNote;
  section: CourseNoteSection;
  index: number;
  score: number;
}

export interface LumiSource {
  subjectId: string;
  chapterNumber: number;
  chapterTitle: string;
  heading: string;
}

export type LumiStatus = "limit" | "escalated" | "blocked" | "not_found" | "answered";

export interface LumiAnswer {
  status: LumiStatus;
  message?: string;
  category?: SafetyCategory;
  escalationNote?: string | null;
  imageNote?: string | null;
  heading?: string;
  explanation?: string;
  extra?: { heading: string; text: string }[];
  example?: string | null;
  analogy?: string | null;
  levelNote?: string;
  sources?: LumiSource[];
}

export interface LumiChatEntry {
  role: "user" | "lumi" | string;
  text?: string;
  answer?: LumiAnswer;
  at?: string;
  [extra: string]: unknown;
}

// Parent Connect ------------------------------------------------------------
export interface ParentExamResult {
  title: string;
  subjectTitle: string;
  date?: string;
  scored: number;
  max: number;
  pending?: number;
  status: string;
  feedback?: string;
}

export interface ChildSummary {
  child: StudentAccount | undefined;
  parent: { name: string; relation: string };
  resources: OverallSummary;
  examResults: ParentExamResult[];
  quizResults: { title: string; score: string; date: string }[];
  assignments: {
    title: string; subject: string; status: AssignmentStatus; statusBadge: string;
    due: string; score?: number; marks: number; feedback?: string;
  }[];
  announcements: Announcement[];
  notifications: AlsNotification[];
}

/** Error raised when a parent requests data for an unlinked student. */
export interface AuthorisationError extends Error {
  code?: string;
}

// Certificates --------------------------------------------------------------
export type CertVerifyStatus = "invalid" | "not_found" | "tampered" | "revoked" | "valid";

export interface CertVerifyResult {
  status: CertVerifyStatus;
  message: string;
  record?: CertificateRecord;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  partial: number;
  absent: number;
  percent: number;
}

// Quiz & challenge banks (src/data/quizQuestions.ts, src/data/challengeQuestions.ts)
export interface BankQuizQuestion {
  text: string;
  options: string[];
  /** 0-based index of the right option. */
  correct: number;
  explanation?: string;
}

/** Question lists keyed by quiz / challenge id. */
export type QuestionBank = Dict<BankQuizQuestion[]>;
