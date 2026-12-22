// ALS Middle School LMS – application-level types (state, screens, catalogs)
import type { LmsData, LumiContext } from './models';
import type { LMSApp } from '../app';

/** Renders one screen into the stage element. Every screen module exports one of these. */
export type ScreenRenderer = (container: HTMLElement, state: AppState, app: LMSApp) => void;

export interface ScreenConfig {
  id: string;
  name: string;
  title: string;
  fn: ScreenRenderer;
  sidebarNav?: string;
  isStandalone?: boolean;
}

export type ToastType = "info" | "success" | string;

// ---------------------------------------------------------------------------
// Screen-local catalogs that are also kept on the state
// ---------------------------------------------------------------------------
export interface CatalogQuestion {
  num?: number;
  text: string;
  options: string[];
  correct: number;
  explanation?: string;
  illustration?: string;
}

export interface IconLabel {
  icon: string;
  label: string;
}

export interface QuizCatalogItem {
  id: string;
  title: string;
  subject: string;
  subjectId: string;
  chapter: string;
  subtitle: string;
  questionsCount: number;
  durationMinutes: number;
  points: number;
  pointsEarned: number;
  scoreText: string;
  scorePct: string;
  timeTakenText: string;
  difficulty: string;
  type: string;
  completedScore: string;
  iconType: string;
  illustrationType: string;
  topics: string[];
  questionTypes: { type: string; icon: string }[];
  rules: IconLabel[];
  questions: CatalogQuestion[];
  status?: string;
  dueText?: string;
  completed?: boolean;
  [extra: string]: unknown;
}

export interface ChallengeCatalogItem {
  id: string;
  title: string;
  subject: string;
  subjectId: string;
  iconType: string;
  questionsCount: number;
  durationMinutes: number;
  points: number;
  attempts: number;
  status: string;
  subtitle: string;
  detailsTagline: string;
  topics: string[];
  completedScore: string;
  questions: CatalogQuestion[];
  completed?: boolean;
  scoreText?: string;
  notified?: boolean;
  [extra: string]: unknown;
}

export interface AssignmentCatalogItem {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  subjectId: string;
  status: string;
  dueDate: string;
  dueMeta: string;
  questionsCount: number;
  totalMarks: number;
  instructions: string[];
  question3: {
    num: number;
    title: string;
    inputs: { label: string; defaultVal: string }[];
  };
  gradedInfo: {
    score: string;
    correct: number;
    wrong: number;
    accuracy: string;
    feedback: string;
  };
  [extra: string]: unknown;
}

/** Outcome of a quiz / challenge run. `answers` maps question index -> chosen option index. */
export interface RunResult {
  correct: number;
  total: number;
  pct: number;
  points: number;
  timeText: string;
  answers: Record<number, number> | null;
}

export interface AiChatMessage {
  sender: "user" | "bot";
  text: string;
  saved?: boolean;
  liked?: boolean | null;
}

// ---------------------------------------------------------------------------
// Application state: the LMS data plus transient UI state owned by screens
// ---------------------------------------------------------------------------
export interface UiState {
  // Navigation / My Learning
  activeSubjectId?: string;
  activeChapterNumber?: number;
  myLearningActiveTab?: string;
  // Quizzes
  quizzesActiveTab?: string;
  quizCurrentView?: string;
  activeQuizSubject?: string;
  selectedQuiz?: QuizCatalogItem;
  // Challenges
  challengesActiveTab?: string;
  challengeCurrentView?: string;
  activeChallengeSubject?: string;
  selectedChallenge?: ChallengeCatalogItem;
  // Assignments
  assignmentsActiveTab?: string;
  assignmentsCurrentView?: string;
  activeAssignmentId?: string;
  selectedAssignment?: AssignmentCatalogItem;
  // Progress
  progressActiveTab?: string;
  progressSelectedSubjectId?: string;
  progressSelectedChapterId?: string;
  progressReportsSubTab?: string;
  insightsSubjectId?: string | null;
  // Achievements
  achievementsView?: string;
  achievementsActiveTab?: string;
  achievementsSelectedClass?: string;
  achievementsSelectedBadgeId?: string;
  certVerifyInput?: string;
  certVerifyReturn?: string;
  // AI Study Buddy / Ask Lumi
  aiBuddyView?: string;
  aiChatHistory?: AiChatMessage[];
  aiSelectedSubject?: string;
  aiSelectedChapter?: string;
  aiSummaryGenerated?: boolean;
  aiPlanCompletedDays?: number[];
  aiPlanGoal?: string;
  aiPlanDuration?: string;
  aiQuizSubject?: string;
  aiQuizChapter?: string;
  aiQuizNumQuestions?: string | number;
  aiQuizDifficulty?: string;
  pendingAiQuery?: string;
  lumiPendingQuestion?: string | null;
  lumiCtx?: LumiContext;
  // Live classes
  liveActiveTab?: string | null;
  // Profile
  profileView?: string;
  // Exams
  examTab?: string;
  examView?: string;
  examActiveId?: string;
  examLastSubmitDuplicate?: boolean;
  // Bookmarks / notifications
  bookmarksKind?: string;
  bookmarksSubject?: string;
  notifFilter?: string;
  // Login / parent
  loginRole?: string;
  parentChildId?: string;
}

export type AppState = LmsData & UiState;

