import type { z } from 'zod';
import type * as S from './schemas';

export type Role = z.infer<typeof S.RoleSchema>;
export type User = z.infer<typeof S.UserSchema>;
export type LoginRequest = z.infer<typeof S.LoginRequestSchema>;
export type LoginResponse = z.infer<typeof S.LoginResponseSchema>;
export type ChangePasswordRequest = z.infer<typeof S.ChangePasswordRequestSchema>;
export type Me = z.infer<typeof S.MeSchema>;

export type StepKind = z.infer<typeof S.StepKindSchema>;
export type StepStatus = z.infer<typeof S.StepStatusSchema>;
export type Subject = z.infer<typeof S.SubjectSchema>;
export type Chapter = z.infer<typeof S.ChapterSchema>;
export type ChapterStatus = z.infer<typeof S.ChapterStatusSchema>;
export type ChaptersResponse = z.infer<typeof S.ChaptersResponseSchema>;
export type Journey = z.infer<typeof S.JourneySchema>;
export type JourneyStep = z.infer<typeof S.JourneyStepSchema>;
export type TheoryBlock = z.infer<typeof S.TheoryBlockSchema>;
export type ChoiceQuestion = z.infer<typeof S.ChoiceQuestionSchema>;
export type PracticeQuestion = z.infer<typeof S.PracticeQuestionSchema>;
export type Resource = z.infer<typeof S.ResourceSchema>;
export type Lesson = z.infer<typeof S.LessonSchema>;

export type ProgressEvent = z.infer<typeof S.ProgressEventSchema>;
export type ProgressEventResult = z.infer<typeof S.ProgressEventResultSchema>;
export type Progress = z.infer<typeof S.ProgressSchema>;
export type SubjectProgress = z.infer<typeof S.SubjectProgressSchema>;
export type ReportPeriod = z.infer<typeof S.ReportPeriodSchema>;
export type ProgressReport = z.infer<typeof S.ProgressReportSchema>;
export type ProgressActivityKind = z.infer<typeof S.ProgressActivityKindSchema>;

export type QuizMode = z.infer<typeof S.QuizModeSchema>;
export type QuizSummary = z.infer<typeof S.QuizSummarySchema>;
export type QuizAttemptStart = z.infer<typeof S.QuizAttemptStartSchema>;
export type QuizAnswerResult = z.infer<typeof S.QuizAnswerResultSchema>;
export type QuizResult = z.infer<typeof S.QuizResultSchema>;
export type QuizAttemptSummary = z.infer<typeof S.QuizAttemptSummarySchema>;

export type ExamSummary = z.infer<typeof S.ExamSummarySchema>;
export type ExamAttemptStart = z.infer<typeof S.ExamAttemptStartSchema>;
export type ExamAttempt = z.infer<typeof S.ExamAttemptSchema>;
export type ExamResult = z.infer<typeof S.ExamResultSchema>;

export type AssignmentStatus = z.infer<typeof S.AssignmentStatusSchema>;
export type Assignment = z.infer<typeof S.AssignmentSchema>;
export type UploadPurpose = z.infer<typeof S.UploadPurposeSchema>;
export type UploadSignRequest = z.infer<typeof S.UploadSignRequestSchema>;
export type UploadSignResponse = z.infer<typeof S.UploadSignResponseSchema>;
export type SubmissionRequest = z.infer<typeof S.SubmissionRequestSchema>;
export type Submission = z.infer<typeof S.SubmissionSchema>;

export type LiveSession = z.infer<typeof S.LiveSessionSchema>;
export type Recording = z.infer<typeof S.RecordingSchema>;

export type LumiMessageRequest = z.input<typeof S.LumiMessageRequestSchema>;
export type LumiMessageResponse = z.infer<typeof S.LumiMessageResponseSchema>;
export type LumiSource = z.infer<typeof S.LumiSourceSchema>;
export type LumiEscalateRequest = z.infer<typeof S.LumiEscalateRequestSchema>;
export type LumiConversation = z.infer<typeof S.LumiConversationSchema>;
export type LumiMessage = z.infer<typeof S.LumiMessageSchema>;
export type LumiConversationDetail = z.infer<typeof S.LumiConversationDetailSchema>;
export type LumiFeedbackRequest = z.infer<typeof S.LumiFeedbackRequestSchema>;
export type LumiInsights = z.infer<typeof S.LumiInsightsSchema>;
export type LumiStudyPlan = z.infer<typeof S.LumiStudyPlanSchema>;
export type LumiNotes = z.infer<typeof S.LumiNotesSchema>;
export type LumiPractice = z.infer<typeof S.LumiPracticeSchema>;

export type BadgeCategory = z.infer<typeof S.BadgeCategorySchema>;
export type Badge = z.infer<typeof S.BadgeSchema>;
export type Gamification = z.infer<typeof S.GamificationSchema>;
export type Leaderboard = z.infer<typeof S.LeaderboardSchema>;
export type Certificate = z.infer<typeof S.CertificateSchema>;
export type CertificateVerify = z.infer<typeof S.CertificateVerifySchema>;
export type Portfolio = z.infer<typeof S.PortfolioSchema>;

export type DueWork = z.infer<typeof S.DueWorkSchema>;
export type Summary = z.infer<typeof S.SummarySchema>;
export type AppNotification = z.infer<typeof S.NotificationSchema>;
export type Preferences = z.infer<typeof S.PreferencesSchema>;
