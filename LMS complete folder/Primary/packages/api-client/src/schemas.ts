// The API contract the frontend codes against, written once as Zod schemas.
// TypeScript types are inferred from these; docs/api-contract.md documents the same shapes for the backend team.
// Every response is validated at runtime, so a backend drift shows up as a clear error, not a broken screen.
import { z } from 'zod';

const id = z.string().min(1);
const isoDate = z.string().datetime({ offset: true });

/* ------------------------------------------------------------------ Session */

export const RoleSchema = z.enum(['student', 'teacher', 'parent', 'school_admin', 'super_admin', 'content_creator']);

export const UserSchema = z.object({
  id,
  firstName: z.string(),
  lastName: z.string(),
  /** First name + initial, e.g. "Aarav S." — the only form shown to other students. */
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  className: z.string().nullable(), // "Class 3"
  section: z.string().nullable(),
});

export const LoginRequestSchema = z.object({
  schoolId: z.string().trim().min(1, 'Enter your School ID'),
  userId: z.string().trim().min(1, 'Enter your Student ID'),
  password: z.string().min(1, 'Enter your password'),
});

export const LoginResponseSchema = z.object({
  token: z.string().min(1),
  user: UserSchema,
  role: RoleSchema,
  tenantId: id,
  enrolledGrade: z.number().int().min(1).max(12).nullable(),
  mustChangePassword: z.boolean(),
});

export const ChangePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Use at least one letter')
      .regex(/[0-9]/, 'Use at least one number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'Choose a new password' });

export const MeSchema = z.object({
  user: UserSchema,
  role: RoleSchema,
  tenantId: id,
  tenantName: z.string(),
  enrolledGrade: z.number().int().min(1).max(12).nullable(),
  mustChangePassword: z.boolean(),
  subscriptionExpired: z.boolean(),
  features: z.object({ lumiVoice: z.boolean(), lumiPhoto: z.boolean() }),
});

export const RefreshResponseSchema = z.object({ token: z.string().min(1) });

/* ------------------------------------------------------------------ Content */

export const StepKindSchema = z.enum(['theory', 'video', 'game', 'challenge', 'treasure']);
export const StepStatusSchema = z.enum(['locked', 'available', 'completed']);

export const SubjectSchema = z.object({
  id,
  name: z.string(), // "Maths"
  displayName: z.string(), // may be in the subject's own script, e.g. "தமிழ்"
  description: z.string(),
  /** Visual key used to choose the subject's art and card colour. Unknown keys fall back to a generic look. */
  theme: z.string(),
  progressPercent: z.number().min(0).max(100),
});

export const ChapterStatusSchema = z.enum(['completed', 'in_progress', 'not_started', 'locked']);

export const ChapterSchema = z.object({
  id,
  subjectId: id,
  number: z.number().int().positive(),
  title: z.string(),
  status: ChapterStatusSchema,
  progressPercent: z.number().min(0).max(100),
});

export const ChaptersResponseSchema = z.object({
  subject: SubjectSchema,
  className: z.string(),
  overallPercent: z.number().min(0).max(100),
  chapters: z.array(ChapterSchema),
});

export const JourneyStepSchema = z.object({ kind: StepKindSchema, status: StepStatusSchema });

export const JourneySchema = z.object({
  chapterId: id,
  chapterTitle: z.string(),
  subjectId: id,
  subjectName: z.string(),
  lessonId: id,
  steps: z.array(JourneyStepSchema),
  completedCount: z.number().int().min(0),
  totalCount: z.number().int().min(0),
  rewardClaimed: z.boolean(),
});

export const TheoryBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('heading'), text: z.string() }),
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({
    type: z.literal('picture-sum'),
    /** e.g. 2 apples + 1 apple = 3 apples. `art` is an asset key the theme knows how to draw. */
    terms: z.array(z.object({ count: z.number().int().min(0), art: z.string(), label: z.string() })),
    result: z.object({ count: z.number().int().min(0), art: z.string(), label: z.string() }),
  }),
  z.object({ type: z.literal('equation'), text: z.string() }),
  z.object({ type: z.literal('tip'), text: z.string() }),
]);

export const ChoiceQuestionSchema = z.object({
  id,
  prompt: z.string(),
  options: z.array(z.object({ id, label: z.string() })).min(2),
});

export const PracticeQuestionSchema = ChoiceQuestionSchema.extend({
  /** Practice games are checked on the device; graded work (quizzes, exams) never ships the answer. */
  answerOptionId: id,
  feedbackCorrect: z.string(),
  feedbackWrong: z.string(),
});

export const ResourceSchema = z.object({
  id,
  title: z.string(),
  kind: z.enum(['pdf', 'slides', 'worksheet', 'link', 'image']),
  url: z.string(),
  sizeLabel: z.string().nullable(),
});

export const LessonSchema = z.object({
  id,
  chapterId: id,
  subjectId: id,
  title: z.string(),
  chapterTitle: z.string(),
  subjectName: z.string(),
  theory: z.object({ blocks: z.array(TheoryBlockSchema) }),
  video: z.object({
    title: z.string(),
    url: z.string(),
    posterUrl: z.string().nullable(),
    durationSec: z.number().int().positive(),
    resumeAtSec: z.number().min(0),
    completed: z.boolean(),
  }),
  game: z.object({ title: z.string(), questions: z.array(PracticeQuestionSchema).min(1), scoreBefore: z.number().int().min(0), scoreTotal: z.number().int().positive() }),
  challenge: z.object({ title: z.string(), questions: z.array(PracticeQuestionSchema).min(1) }),
  resources: z.array(ResourceSchema),
  bookmarked: z.boolean(),
});

/* ------------------------------------------------------------------ Progress */

export const ProgressEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('lesson.completed'),
    lessonId: id,
    step: StepKindSchema,
    idempotencyKey: z.string().min(8),
  }),
  z.object({
    type: z.literal('video.progress'),
    lessonId: id,
    position: z.number().min(0),
    duration: z.number().positive(),
    idempotencyKey: z.string().min(8),
  }),
]);

export const ProgressEventResultSchema = z.object({
  accepted: z.boolean(),
  xpAwarded: z.number().int().min(0),
  videoCompleted: z.boolean().optional(),
  journey: JourneySchema.optional(),
});

export const SubjectProgressSchema = z.object({
  subjectId: id,
  name: z.string(),
  theme: z.string(),
  percent: z.number().min(0).max(100),
  chaptersDone: z.number().int().min(0),
  chaptersTotal: z.number().int().min(0),
  /** Average quiz score in this subject, scaled to avgQuizOutOf; null before the first quiz. */
  avgQuizScore: z.number().min(0).nullable(),
  avgQuizOutOf: z.number().positive(),
  assignmentsDone: z.number().int().min(0),
  assignmentsTotal: z.number().int().min(0),
  liveAttended: z.number().int().min(0),
  liveTotal: z.number().int().min(0),
});

export const ProgressActivityKindSchema = z.enum(['lesson', 'live', 'assignment', 'quiz', 'exam']);

export const ProgressSchema = z.object({
  overallPercent: z.number().min(0).max(100),
  chapters: z.object({ done: z.number().int(), total: z.number().int() }),
  quizzes: z.object({ done: z.number().int(), total: z.number().int() }),
  assignments: z.object({ done: z.number().int(), total: z.number().int() }),
  liveClasses: z.object({ done: z.number().int(), total: z.number().int() }),
  subjects: z.array(SubjectProgressSchema),
  streak: z.object({
    days: z.number().int().min(0),
    week: z.array(z.object({ day: z.string(), done: z.boolean() })),
    /** What the student has done today (server time zone of the school). */
    todayChecklist: z.array(z.object({ kind: ProgressActivityKindSchema, label: z.string(), done: z.boolean() })),
  }),
  /** Most recent first; at most 20 items. */
  activity: z.array(z.object({ id, kind: ProgressActivityKindSchema, title: z.string(), at: isoDate })),
  insights: z.array(z.object({ tone: z.enum(['good', 'improve', 'tip']), text: z.string() })),
  /** Highest overall-completion milestone reached (25/50/75/100), or null before the first one. */
  milestone: z.object({ percent: z.number().int().min(0).max(100), reachedAt: isoDate }).nullable(),
});

export const ReportPeriodSchema = z.enum(['weekly', 'monthly', 'term']);

export const ProgressReportSchema = z.object({
  period: ReportPeriodSchema,
  /** Average of graded quiz, exam and assignment scores in the period, per subject. null = nothing graded yet. */
  subjectScores: z.array(z.object({ subjectId: id, name: z.string(), theme: z.string(), percent: z.number().min(0).max(100).nullable() })),
  overallScore: z.number().min(0).max(100).nullable(),
  /** Percentage-point change against the previous period; null when there is nothing to compare with. */
  changeVsLastPeriod: z.number().nullable(),
});

/* ------------------------------------------------------------------ Quizzes */

export const QuizModeSchema = z.enum(['chapter', 'practice', 'weekly']);

export const QuizSummarySchema = z.object({
  id,
  title: z.string(),
  subjectId: id,
  subjectName: z.string(),
  chapterId: id.nullable(),
  chapterNumber: z.number().int().nullable(),
  chapterTitle: z.string().nullable(),
  mode: QuizModeSchema,
  questionCount: z.number().int().positive(),
  totalMarks: z.number().int().positive(),
  timeLimitSec: z.number().int().positive(),
  status: z.enum(['available', 'completed', 'locked']),
  questionType: z.string(),
});

export const QuizAttemptStartSchema = z.object({
  attemptId: id,
  quiz: QuizSummarySchema,
  questions: z.array(ChoiceQuestionSchema).min(1),
  startedAt: isoDate,
  endsAt: isoDate,
  serverNow: isoDate,
});

export const QuizAnswerResultSchema = z.object({
  questionId: id,
  correct: z.boolean(),
  correctOptionId: id,
  equation: z.string(),
  explanation: z.string(),
});

export const QuizResultSchema = z.object({
  attemptId: id,
  quizId: id,
  title: z.string(),
  score: z.number().int().min(0),
  total: z.number().int().positive(),
  correct: z.number().int().min(0),
  wrong: z.number().int().min(0),
  timeTakenSec: z.number().int().min(0),
  stars: z.number().int().min(0).max(3),
  xpAwarded: z.number().int().min(0),
  submittedAt: isoDate,
  review: z.array(
    z.object({
      question: ChoiceQuestionSchema,
      chosenOptionId: id.nullable(),
      correctOptionId: id,
      explanation: z.string(),
    }),
  ),
});

export const QuizAttemptSummarySchema = z.object({
  attemptId: id,
  quizId: id,
  name: z.string(),
  score: z.number().int().min(0),
  total: z.number().int().positive(),
  submittedAt: isoDate,
});

/* ------------------------------------------------------------------ Exams */

export const ExamSummarySchema = z.object({
  id,
  title: z.string(),
  subjectId: id,
  subjectName: z.string(),
  opensAt: isoDate,
  closesAt: isoDate,
  durationSec: z.number().int().positive(),
  questionCount: z.number().int().positive(),
  totalMarks: z.number().int().positive(),
  instructions: z.array(z.string()),
  status: z.enum(['upcoming', 'open', 'in_progress', 'submitted', 'result_published', 'missed']),
  attemptId: id.nullable(),
});

export const ExamAttemptStartSchema = z.object({ attemptId: id, serverEndsAt: isoDate, serverNow: isoDate });

export const ExamAttemptSchema = z.object({
  attemptId: id,
  examId: id,
  title: z.string(),
  subjectName: z.string(),
  status: z.enum(['in_progress', 'submitted']),
  serverEndsAt: isoDate,
  serverNow: isoDate,
  questions: z.array(ChoiceQuestionSchema).min(1),
  answers: z.record(z.string(), z.string()),
  submittedAt: isoDate.nullable(),
});

export const ExamAnswerSavedSchema = z.object({ questionId: id, savedAt: isoDate });
export const ExamSubmitResultSchema = z.object({ attemptId: id, status: z.literal('submitted'), submittedAt: isoDate });

export const ExamResultSchema = z.discriminatedUnion('published', [
  z.object({ published: z.literal(false), examId: id, title: z.string() }),
  z.object({
    published: z.literal(true),
    examId: id,
    title: z.string(),
    score: z.number(),
    total: z.number(),
    grade: z.string().nullable(),
    teacherComment: z.string().nullable(),
  }),
]);

/* ------------------------------------------------------------------ Assignments + uploads */

export const AssignmentStatusSchema = z.enum(['todo', 'submitted', 'graded']);

export const AssignmentSchema = z.object({
  id,
  title: z.string(),
  subjectId: id,
  subjectName: z.string(),
  chapterTitle: z.string().nullable(),
  dueAt: isoDate,
  status: AssignmentStatusSchema,
  instructions: z.string(),
  submissionType: z.string(), // "Write / Upload"
  maxMarks: z.number().int().positive(),
  questions: z.array(z.object({ id, title: z.string(), prompt: z.string() })),
  upload: z.object({
    allowed: z.boolean(),
    acceptedTypes: z.array(z.string()), // MIME types
    maxSizeMb: z.number().positive(),
    maxFiles: z.number().int().positive(),
  }),
  submissionId: id.nullable(),
  marks: z.number().nullable(),
  feedback: z.string().nullable(),
  submittedAt: isoDate.nullable(),
});

export const UploadPurposeSchema = z.enum(['assignment', 'lumi-audio', 'lumi-image']);

export const UploadSignRequestSchema = z.object({
  purpose: UploadPurposeSchema,
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().int().positive(),
});

export const UploadSignResponseSchema = z.object({
  uploadUrl: z.string().min(1),
  uploadId: id,
  method: z.enum(['PUT', 'POST']).default('PUT'),
  headers: z.record(z.string(), z.string()).default({}),
});

export const SubmissionRequestSchema = z.object({
  uploadIds: z.array(id),
  answers: z.record(z.string(), z.string()),
  idempotencyKey: z.string().min(8),
});

export const SubmissionSchema = z.object({
  id,
  assignmentId: id,
  status: z.enum(['submitted', 'graded']),
  submittedAt: isoDate,
  files: z.array(z.object({ name: z.string(), size: z.number() })),
  answers: z.record(z.string(), z.string()),
  marks: z.number().nullable(),
  maxMarks: z.number(),
  feedback: z.string().nullable(),
  review: z
    .array(z.object({ questionId: id, correct: z.boolean(), correctAnswer: z.string() }))
    .nullable(),
});

/* ------------------------------------------------------------------ Live classes */

export const LiveSessionSchema = z.object({
  id,
  title: z.string(),
  subjectId: id,
  subjectName: z.string(),
  subjectTheme: z.string(),
  classLabel: z.string(), // "Class 3 • Chapter 2"
  teacherName: z.string(),
  startsAt: isoDate,
  endsAt: isoDate,
  status: z.enum(['upcoming', 'live', 'completed', 'cancelled']),
  reminderSet: z.boolean(),
  attended: z.boolean(),
  recordingId: id.nullable(),
  topicPreview: z.string().nullable(),
});

export const JoinResponseSchema = z.object({ joinUrl: z.string().url() });
export const ReminderResponseSchema = z.object({ reminderSet: z.boolean() });

export const RecordingSchema = z.object({
  id,
  sessionId: id,
  title: z.string(),
  teacherName: z.string(),
  url: z.string(),
  durationSec: z.number().int().positive(),
  recordedAt: isoDate,
  resources: z.array(ResourceSchema),
});

/* ------------------------------------------------------------------ Ask Lumi */

export const LumiMessageRequestSchema = z
  .object({
    conversationId: id.optional(),
    mode: z.enum(['doubt', 'explain', 'practice', 'notes']).default('doubt'),
    text: z.string().trim().min(1).max(500).optional(),
    audioUploadId: id.optional(),
    imageUploadId: id.optional(),
  })
  .refine((v) => !!(v.text || v.audioUploadId || v.imageUploadId), 'Send text, a voice note or a photo');

export const LumiSourceSchema = z.object({ lessonId: id, title: z.string(), subjectName: z.string() });

/** A picture from the app's own built-in set (never a URL or HTML from the AI). Unknown values are ignored. */
export const LumiVisualSchema = z.enum(['rain-cycle', 'photosynthesis']).nullable().catch(null).default(null);

export const LumiMessageResponseSchema = z.object({
  conversationId: id,
  messageId: id,
  /** Plain text. May contain simple markdown (bold, lists); rendered with HTML disabled. */
  answer: z.string(),
  sources: z.array(LumiSourceSchema),
  flagged: z.boolean(),
  remainingToday: z.number().int().min(0),
  transcript: z.string().nullable(),
  visual: LumiVisualSchema,
});

export const LumiEscalateRequestSchema = z.object({ conversationId: id, messageId: id.optional(), note: z.string().max(300).optional() });
export const LumiEscalateResponseSchema = z.object({ ticketId: id, status: z.literal('sent') });

export const LumiConversationSchema = z.object({
  id,
  title: z.string(),
  mode: z.enum(['doubt', 'explain', 'practice', 'notes']),
  updatedAt: isoDate,
  messageCount: z.number().int().min(0),
});

export const LumiMessageSchema = z.object({
  id,
  role: z.enum(['student', 'lumi']),
  /** Plain text; Lumi's answers may use simple markdown (bold, lists) and are rendered with HTML disabled. */
  text: z.string(),
  createdAt: isoDate,
  sources: z.array(LumiSourceSchema).default([]),
  flagged: z.boolean().default(false),
  /** How the question was asked: typed, a voice note (text is the transcript) or a photo. */
  input: z.enum(['text', 'voice', 'photo']).default('text'),
  visual: LumiVisualSchema,
});

export const LumiConversationDetailSchema = LumiConversationSchema.extend({ messages: z.array(LumiMessageSchema) });

export const LumiFeedbackRequestSchema = z.object({ messageId: id, helpful: z.boolean() });

export const LumiInsightsSchema = z.object({
  masteryPercent: z.number().min(0).max(100),
  doubtsAsked: z.number().int(),
  conceptsLearned: z.number().int(),
  practiceQuestions: z.number().int(),
  studyPlansCompleted: z.number().int(),
  suggestion: z.string(),
  remainingToday: z.number().int(),
  dailyLimit: z.number().int(),
});

export const LumiStudyPlanSchema = z.object({
  items: z.array(z.object({ id, title: z.string(), minutes: z.number().int(), kind: z.enum(['learn', 'practice', 'revise', 'quiz']), lessonId: id.nullable() })),
});

export const LumiNotesSchema = z.object({ title: z.string(), points: z.array(z.string()), example: z.string().nullable(), lessonId: id });

export const LumiPracticeSchema = z.object({ title: z.string(), questions: z.array(PracticeQuestionSchema).min(1) });

/* ------------------------------------------------------------------ Gamification, certificates, portfolio */

export const BadgeCategorySchema = z.enum(['learning', 'quiz', 'assignment', 'live', 'streak', 'special']);

export const BadgeSchema = z.object({
  id,
  name: z.string(),
  category: BadgeCategorySchema,
  earned: z.boolean(),
  earnedAt: isoDate.nullable(),
  description: z.string(),
  points: z.number().int(),
  progress: z.object({ have: z.number(), need: z.number(), unit: z.string() }).nullable(),
});

export const GamificationSchema = z.object({
  points: z.number().int().min(0),
  stars: z.number().int().min(0),
  level: z.number().int().min(1),
  nextLevelPoints: z.number().int().min(0),
  levelProgressPercent: z.number().min(0).max(100),
  streakDays: z.number().int().min(0),
  classRank: z.number().int().positive().nullable(),
  badges: z.array(BadgeSchema),
  earnRules: z.array(z.object({ label: z.string(), points: z.number().int() })),
  milestones: z.array(z.object({ label: z.string(), state: z.enum(['reached', 'current', 'upcoming']) })),
  nextReward: z.object({ title: z.string(), detail: z.string(), progressLabel: z.string(), percent: z.number() }).nullable(),
});

export const LeaderboardSchema = z.object({
  className: z.string(),
  period: z.string(),
  entries: z.array(z.object({ rank: z.number().int().positive(), displayName: z.string(), avatarUrl: z.string().nullable(), points: z.number().int(), isMe: z.boolean() })),
  me: z.object({ rank: z.number().int().positive(), points: z.number().int() }).nullable(),
  /** True when I opted out: classmates do not see me. */
  meHidden: z.boolean(),
});

export const CertificateSchema = z.object({
  id,
  title: z.string(),
  detail: z.string(),
  issuedAt: isoDate,
  studentName: z.string(),
  schoolName: z.string(),
  verifyCode: z.string().min(6),
});

export const CertificateVerifySchema = z.discriminatedUnion('valid', [
  z.object({ valid: z.literal(true), title: z.string(), studentName: z.string(), schoolName: z.string(), issuedAt: isoDate, revoked: z.literal(false) }),
  z.object({ valid: z.literal(false), reason: z.enum(['not_found', 'revoked']) }),
]);

/** Everything the student has finished, in every class so far. `grade` is the class it was done in. Read-only. */
export const PortfolioSchema = z.object({
  completedLessons: z.array(z.object({ lessonId: id, title: z.string(), subjectName: z.string(), completedAt: isoDate, grade: z.number().int().min(1).max(12) })),
  submissions: z.array(z.object({ id, assignmentId: id, title: z.string(), subjectName: z.string(), submittedAt: isoDate, status: z.enum(['submitted', 'graded']), marks: z.number().nullable(), maxMarks: z.number(), grade: z.number().int().min(1).max(12) })),
  certificates: z.array(CertificateSchema),
});

/* ------------------------------------------------------------------ Dashboard */

export const DueWorkSchema = z.object({
  id,
  kind: z.enum(['assignment', 'exam', 'quiz']),
  title: z.string(),
  subjectId: id,
  subjectTheme: z.string(),
  dueAt: isoDate,
});

export const SummarySchema = z.object({
  greetingName: z.string(),
  stars: z.number().int().min(0),
  points: z.number().int().min(0),
  streakDays: z.number().int().min(0),
  badgesEarned: z.number().int().min(0),
  overallProgress: z.number().min(0).max(100),
  unreadNotifications: z.number().int().min(0),
  continueLearning: z
    .object({ lessonId: id, chapterId: id, subjectId: id, title: z.string(), subjectName: z.string(), step: StepKindSchema })
    .nullable(),
  todayPlan: JourneySchema.nullable(),
  dueWork: z.array(DueWorkSchema),
  todayLiveClass: LiveSessionSchema.nullable(),
  bookmarks: z.array(z.object({ lessonId: id, chapterId: id, subjectId: id, title: z.string(), subjectName: z.string() })),
  subjectProgress: z.array(z.object({ subjectId: id, name: z.string(), theme: z.string(), percent: z.number() })),
  streakWeek: z.array(z.object({ day: z.string(), done: z.boolean() })),
  recentBadges: z.array(z.object({ id, name: z.string() })),
  podium: z.array(z.object({ rank: z.number().int(), displayName: z.string() })),
});

/* ------------------------------------------------------------------ Notifications + preferences */

export const NotificationSchema = z.object({
  id,
  kind: z.enum(['assignment', 'exam', 'live', 'achievement', 'announcement', 'lumi']),
  title: z.string(),
  body: z.string(),
  createdAt: isoDate,
  read: z.boolean(),
  /** In-app path to open, relative to the student's portal (e.g. "/assignments/a1"). */
  link: z.string().nullable(),
});

export const PreferencesSchema = z.object({
  sound: z.boolean(),
  textSize: z.enum(['normal', 'large', 'extra-large']),
  readAloud: z.boolean(),
  reducedMotion: z.boolean(),
  /** Hide my name and points from classmates' leaderboard (I still see my own rank). */
  leaderboardOptOut: z.boolean(),
});

export const ApiErrorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  subscriptionExpired: z.boolean().optional(),
});
