import { z } from 'zod';
import { request, setAccessToken } from './client';
import * as S from './schemas';
import type * as T from './types';

const enc = encodeURIComponent;
const Ok = z.object({ ok: z.literal(true) });

/** One function per endpoint in the contract. Screens use the hooks in hooks.ts, not these directly. */
export const api = {
  /* Session */
  async login(body: T.LoginRequest) {
    const res = await request(S.LoginResponseSchema, 'POST', '/api/auth/login', { body, auth: false });
    setAccessToken(res.token);
    return res;
  },
  changePassword: (body: { currentPassword: string; newPassword: string }) => request(Ok, 'POST', '/api/auth/change-password', { body }),
  async logout() {
    try {
      await request(Ok, 'POST', '/api/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },
  me: () => request(S.MeSchema, 'GET', '/api/me'),

  /* Dashboard + content */
  summary: () => request(S.SummarySchema, 'GET', '/api/student/summary'),
  subjects: () => request(z.array(S.SubjectSchema), 'GET', '/api/student/subjects'),
  chapters: (subjectId: string) => request(S.ChaptersResponseSchema, 'GET', `/api/subjects/${enc(subjectId)}/chapters`),
  journey: (chapterId: string) => request(S.JourneySchema, 'GET', `/api/chapters/${enc(chapterId)}/journey`),
  lesson: (lessonId: string) => request(S.LessonSchema, 'GET', `/api/lessons/${enc(lessonId)}`),
  setBookmark: (lessonId: string, bookmarked: boolean) =>
    request(z.object({ bookmarked: z.boolean() }), 'PUT', `/api/lessons/${enc(lessonId)}/bookmark`, { body: { bookmarked } }),

  /* Progress */
  progressEvent: (body: T.ProgressEvent) => request(S.ProgressEventResultSchema, 'POST', '/api/progress/events', { body }),
  progress: () => request(S.ProgressSchema, 'GET', '/api/progress/me'),
  progressReport: (period: T.ReportPeriod) => request(S.ProgressReportSchema, 'GET', `/api/progress/report?period=${period}`),

  /* Quizzes */
  quizzes: (subjectId?: string) =>
    request(z.array(S.QuizSummarySchema), 'GET', `/api/quizzes${subjectId ? `?subject=${enc(subjectId)}` : ''}`),
  startQuiz: (quizId: string) => request(S.QuizAttemptStartSchema, 'POST', `/api/quizzes/${enc(quizId)}/attempts`, { body: {} }),
  answerQuiz: (attemptId: string, questionId: string, optionId: string) =>
    request(S.QuizAnswerResultSchema, 'PUT', `/api/attempts/${enc(attemptId)}/answers/${enc(questionId)}`, { body: { optionId } }),
  submitQuiz: (attemptId: string, idempotencyKey: string) =>
    request(S.QuizResultSchema, 'POST', `/api/attempts/${enc(attemptId)}/submit`, { body: { idempotencyKey } }),
  quizAttempt: (attemptId: string) => request(S.QuizResultSchema, 'GET', `/api/attempts/${enc(attemptId)}`),
  myQuizAttempts: () => request(z.array(S.QuizAttemptSummarySchema), 'GET', '/api/attempts/mine'),

  /* Exams */
  myExams: () => request(z.array(S.ExamSummarySchema), 'GET', '/api/exams/mine'),
  startExam: (examId: string) => request(S.ExamAttemptStartSchema, 'POST', `/api/exams/${enc(examId)}/attempts`, { body: {} }),
  examAttempt: (attemptId: string) => request(S.ExamAttemptSchema, 'GET', `/api/exam-attempts/${enc(attemptId)}`),
  saveExamAnswer: (attemptId: string, questionId: string, optionId: string) =>
    request(S.ExamAnswerSavedSchema, 'PUT', `/api/exam-attempts/${enc(attemptId)}/answers/${enc(questionId)}`, { body: { optionId } }),
  submitExam: (attemptId: string, idempotencyKey: string) =>
    request(S.ExamSubmitResultSchema, 'POST', `/api/exam-attempts/${enc(attemptId)}/submit`, { body: { idempotencyKey } }),
  examResult: (examId: string) => request(S.ExamResultSchema, 'GET', `/api/exams/${enc(examId)}/result`),

  /* Assignments + uploads */
  myAssignments: (status?: T.AssignmentStatus) =>
    request(z.array(S.AssignmentSchema), 'GET', `/api/assignments/mine${status ? `?status=${status}` : ''}`),
  assignment: (id: string) => request(S.AssignmentSchema, 'GET', `/api/assignments/${enc(id)}`),
  signUpload: (body: T.UploadSignRequest) => request(S.UploadSignResponseSchema, 'POST', '/api/uploads/sign', { body }),
  submitAssignment: (assignmentId: string, body: T.SubmissionRequest) =>
    request(S.SubmissionSchema, 'POST', `/api/assignments/${enc(assignmentId)}/submissions`, { body }),
  submission: (id: string) => request(S.SubmissionSchema, 'GET', `/api/submissions/${enc(id)}`),

  /* Live */
  myLiveSessions: () => request(z.array(S.LiveSessionSchema), 'GET', '/api/live-sessions/mine'),
  joinLive: (id: string) => request(S.JoinResponseSchema, 'POST', `/api/live-sessions/${enc(id)}/join`, { body: {} }),
  setReminder: (id: string, on: boolean) =>
    request(S.ReminderResponseSchema, 'POST', `/api/live-sessions/${enc(id)}/reminder`, { body: { on } }),
  myRecordings: () => request(z.array(S.RecordingSchema), 'GET', '/api/recordings/mine'),

  /* Ask Lumi */
  sendLumi: (body: T.LumiMessageRequest) => request(S.LumiMessageResponseSchema, 'POST', '/api/ai/lumi/messages', { body }),
  escalateLumi: (body: T.LumiEscalateRequest) => request(S.LumiEscalateResponseSchema, 'POST', '/api/ai/lumi/escalate', { body }),
  lumiConversations: () => request(z.array(S.LumiConversationSchema), 'GET', '/api/ai/lumi/conversations'),
  lumiConversation: (id: string) => request(S.LumiConversationDetailSchema, 'GET', `/api/ai/lumi/conversations/${enc(id)}`),
  clearLumiConversations: () => request(z.object({ deleted: z.number().int() }), 'DELETE', '/api/ai/lumi/conversations'),
  lumiFeedback: (body: T.LumiFeedbackRequest) => request(z.object({ ok: z.literal(true) }), 'POST', '/api/ai/lumi/feedback', { body }),
  saveLumiNotes: (lessonId: string) => request(z.object({ saved: z.literal(true) }), 'POST', '/api/ai/lumi/notes/saved', { body: { lessonId } }),
  lumiInsights: () => request(S.LumiInsightsSchema, 'GET', '/api/ai/lumi/insights'),
  lumiStudyPlan: () => request(S.LumiStudyPlanSchema, 'GET', '/api/ai/lumi/study-plan'),
  lumiNotes: (lessonId: string) => request(S.LumiNotesSchema, 'GET', `/api/ai/lumi/notes?lessonId=${enc(lessonId)}`),
  lumiPractice: (lessonId: string) => request(S.LumiPracticeSchema, 'GET', `/api/ai/lumi/practice?lessonId=${enc(lessonId)}`),

  /* Gamification, certificates, portfolio */
  gamification: () => request(S.GamificationSchema, 'GET', '/api/gamification/me'),
  classLeaderboard: () => request(S.LeaderboardSchema, 'GET', '/api/leaderboard/class'),
  myCertificates: () => request(z.array(S.CertificateSchema), 'GET', '/api/certificates/mine'),
  verifyCertificate: (code: string) =>
    request(S.CertificateVerifySchema, 'GET', `/api/certificates/verify/${enc(code)}`, { auth: false }),
  portfolio: () => request(S.PortfolioSchema, 'GET', '/api/portfolio/me'),

  /* Notifications + preferences */
  notifications: () => request(z.array(S.NotificationSchema), 'GET', '/api/notifications'),
  markNotificationRead: (id: string) => request(Ok, 'POST', `/api/notifications/${enc(id)}/read`, { body: {} }),
  markAllNotificationsRead: () => request(Ok, 'POST', '/api/notifications/read-all', { body: {} }),
  preferences: () => request(S.PreferencesSchema, 'GET', '/api/me/preferences'),
  updatePreferences: (body: T.Preferences) => request(S.PreferencesSchema, 'PUT', '/api/me/preferences', { body }),
};
