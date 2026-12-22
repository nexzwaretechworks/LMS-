import { QueryClient, useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { ApiError } from './client';
import { api } from './endpoints';
import type * as T from './types';

/** Query keys in one place so invalidation stays consistent. */
export const qk = {
  me: ['me'] as const,
  summary: ['summary'] as const,
  subjects: ['subjects'] as const,
  chapters: (subjectId: string) => ['chapters', subjectId] as const,
  journey: (chapterId: string) => ['journey', chapterId] as const,
  lesson: (lessonId: string) => ['lesson', lessonId] as const,
  progress: ['progress'] as const,
  progressReport: (period: string) => ['progress', 'report', period] as const,
  quizzes: (subjectId?: string) => ['quizzes', subjectId ?? 'all'] as const,
  quizAttempt: (id: string) => ['quiz-attempt', id] as const,
  myQuizAttempts: ['quiz-attempts', 'mine'] as const,
  exams: ['exams', 'mine'] as const,
  examAttempt: (id: string) => ['exam-attempt', id] as const,
  examResult: (id: string) => ['exam-result', id] as const,
  assignments: (status?: string) => ['assignments', status ?? 'all'] as const,
  assignment: (id: string) => ['assignment', id] as const,
  submission: (id: string) => ['submission', id] as const,
  live: ['live', 'mine'] as const,
  recordings: ['recordings', 'mine'] as const,
  lumiConversations: ['lumi', 'conversations'] as const,
  lumiConversation: (id: string) => ['lumi', 'conversations', id] as const,
  lumiInsights: ['lumi', 'insights'] as const,
  lumiPlan: ['lumi', 'plan'] as const,
  lumiNotes: (lessonId: string) => ['lumi', 'notes', lessonId] as const,
  lumiPractice: (lessonId: string) => ['lumi', 'practice', lessonId] as const,
  gamification: ['gamification'] as const,
  leaderboard: ['leaderboard', 'class'] as const,
  certificates: ['certificates', 'mine'] as const,
  verify: (code: string) => ['certificate-verify', code] as const,
  portfolio: ['portfolio'] as const,
  notifications: ['notifications'] as const,
  preferences: ['preferences'] as const,
};

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retry only transient failures; 401/403/402/404/429 are answers, not glitches.
        retry: (count, err) => err instanceof ApiError && err.retryable && count < 2,
        retryDelay: (n) => Math.min(800 * 2 ** n, 4000),
      },
      mutations: { retry: false },
    },
  });
}

type Opts<T> = Omit<UseQueryOptions<T, ApiError>, 'queryKey' | 'queryFn'>;

/* ---------- queries ---------- */
export const useMe = (o?: Opts<T.Me>) => useQuery({ queryKey: qk.me, queryFn: api.me, ...o });
export const useSummary = () => useQuery<T.Summary, ApiError>({ queryKey: qk.summary, queryFn: api.summary });
export const useSubjects = () => useQuery<T.Subject[], ApiError>({ queryKey: qk.subjects, queryFn: api.subjects });
export const useChapters = (subjectId: string) =>
  useQuery<T.ChaptersResponse, ApiError>({ queryKey: qk.chapters(subjectId), queryFn: () => api.chapters(subjectId), enabled: !!subjectId });
export const useJourney = (chapterId: string | undefined) =>
  useQuery<T.Journey, ApiError>({ queryKey: qk.journey(chapterId ?? ''), queryFn: () => api.journey(chapterId!), enabled: !!chapterId });
export const useLesson = (lessonId: string) =>
  useQuery<T.Lesson, ApiError>({ queryKey: qk.lesson(lessonId), queryFn: () => api.lesson(lessonId), enabled: !!lessonId });
export const useProgress = () => useQuery<T.Progress, ApiError>({ queryKey: qk.progress, queryFn: api.progress });
export const useProgressReport = (period: T.ReportPeriod) =>
  useQuery<T.ProgressReport, ApiError>({ queryKey: qk.progressReport(period), queryFn: () => api.progressReport(period), placeholderData: (prev) => prev });
export const useQuizzes = (subjectId?: string) =>
  useQuery<T.QuizSummary[], ApiError>({ queryKey: qk.quizzes(subjectId), queryFn: () => api.quizzes(subjectId) });
export const useQuizAttempt = (id: string | undefined) =>
  useQuery<T.QuizResult, ApiError>({ queryKey: qk.quizAttempt(id ?? ''), queryFn: () => api.quizAttempt(id!), enabled: !!id });
export const useMyQuizAttempts = () =>
  useQuery<T.QuizAttemptSummary[], ApiError>({ queryKey: qk.myQuizAttempts, queryFn: api.myQuizAttempts });
export const useMyExams = () => useQuery<T.ExamSummary[], ApiError>({ queryKey: qk.exams, queryFn: api.myExams });
export const useExamAttempt = (id: string | undefined) =>
  useQuery<T.ExamAttempt, ApiError>({
    queryKey: qk.examAttempt(id ?? ''),
    queryFn: () => api.examAttempt(id!),
    enabled: !!id,
    staleTime: 0,
  });
export const useExamResult = (examId: string | undefined) =>
  useQuery<T.ExamResult, ApiError>({ queryKey: qk.examResult(examId ?? ''), queryFn: () => api.examResult(examId!), enabled: !!examId });
export const useMyAssignments = (status?: T.AssignmentStatus) =>
  useQuery<T.Assignment[], ApiError>({ queryKey: qk.assignments(status), queryFn: () => api.myAssignments(status) });
export const useAssignment = (id: string | undefined) =>
  useQuery<T.Assignment, ApiError>({ queryKey: qk.assignment(id ?? ''), queryFn: () => api.assignment(id!), enabled: !!id });
export const useSubmission = (id: string | null | undefined) =>
  useQuery<T.Submission, ApiError>({ queryKey: qk.submission(id ?? ''), queryFn: () => api.submission(id!), enabled: !!id });
export const useMyLiveSessions = () => useQuery<T.LiveSession[], ApiError>({ queryKey: qk.live, queryFn: api.myLiveSessions });
export const useMyRecordings = () => useQuery<T.Recording[], ApiError>({ queryKey: qk.recordings, queryFn: api.myRecordings });
export const useLumiConversations = () =>
  useQuery<T.LumiConversation[], ApiError>({ queryKey: qk.lumiConversations, queryFn: api.lumiConversations });
export const useLumiConversation = (id: string) =>
  useQuery<T.LumiConversationDetail, ApiError>({ queryKey: qk.lumiConversation(id), queryFn: () => api.lumiConversation(id), enabled: !!id });
export const useLumiInsights = () => useQuery<T.LumiInsights, ApiError>({ queryKey: qk.lumiInsights, queryFn: api.lumiInsights });
export const useLumiStudyPlan = () => useQuery<T.LumiStudyPlan, ApiError>({ queryKey: qk.lumiPlan, queryFn: api.lumiStudyPlan });
export const useLumiNotes = (lessonId: string) =>
  useQuery<T.LumiNotes, ApiError>({ queryKey: qk.lumiNotes(lessonId), queryFn: () => api.lumiNotes(lessonId), enabled: !!lessonId });
export const useLumiPractice = (lessonId: string) =>
  useQuery<T.LumiPractice, ApiError>({ queryKey: qk.lumiPractice(lessonId), queryFn: () => api.lumiPractice(lessonId), enabled: !!lessonId });
export const useGamification = () => useQuery<T.Gamification, ApiError>({ queryKey: qk.gamification, queryFn: api.gamification });
export const useClassLeaderboard = () => useQuery<T.Leaderboard, ApiError>({ queryKey: qk.leaderboard, queryFn: api.classLeaderboard });
export const useMyCertificates = () => useQuery<T.Certificate[], ApiError>({ queryKey: qk.certificates, queryFn: api.myCertificates });
export const useVerifyCertificate = (code: string) =>
  useQuery<T.CertificateVerify, ApiError>({ queryKey: qk.verify(code), queryFn: () => api.verifyCertificate(code), enabled: !!code });
export const usePortfolio = () => useQuery<T.Portfolio, ApiError>({ queryKey: qk.portfolio, queryFn: api.portfolio });
export const useNotifications = () =>
  useQuery<T.AppNotification[], ApiError>({ queryKey: qk.notifications, queryFn: api.notifications, refetchInterval: 60_000 });
export const usePreferences = () => useQuery<T.Preferences, ApiError>({ queryKey: qk.preferences, queryFn: api.preferences });

/* ---------- mutations ---------- */
export function useLogin() {
  return useMutation<T.LoginResponse, ApiError, T.LoginRequest>({ mutationFn: api.login });
}
export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, { currentPassword: string; newPassword: string }>({
    mutationFn: api.changePassword,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}
export function useLogout() {
  const qc = useQueryClient();
  return useMutation<void, ApiError, void>({
    mutationFn: () => api.logout(),
    // Clear every cached response so the next user on a shared device sees nothing of this one.
    onSettled: () => qc.clear(),
  });
}
export function useProgressEvent() {
  const qc = useQueryClient();
  return useMutation<T.ProgressEventResult, ApiError, T.ProgressEvent>({
    mutationFn: api.progressEvent,
    onSuccess: (res, ev) => {
      if (ev.type === 'lesson.completed' || res.videoCompleted) {
        if (res.journey) qc.setQueryData(qk.journey(res.journey.chapterId), res.journey);
        void qc.invalidateQueries({ queryKey: qk.summary });
        void qc.invalidateQueries({ queryKey: qk.gamification });
        void qc.invalidateQueries({ queryKey: qk.progress });
        void qc.invalidateQueries({ queryKey: ['chapters'] });
        void qc.invalidateQueries({ queryKey: qk.lesson(ev.lessonId) });
      }
    },
  });
}
export function useSetBookmark() {
  const qc = useQueryClient();
  return useMutation<{ bookmarked: boolean }, ApiError, { lessonId: string; bookmarked: boolean }>({
    mutationFn: ({ lessonId, bookmarked }) => api.setBookmark(lessonId, bookmarked),
    onSuccess: (_r, v) => {
      void qc.invalidateQueries({ queryKey: qk.lesson(v.lessonId) });
      void qc.invalidateQueries({ queryKey: qk.summary });
    },
  });
}
export function useStartQuiz() {
  return useMutation<T.QuizAttemptStart, ApiError, string>({ mutationFn: api.startQuiz });
}
export function useAnswerQuiz() {
  return useMutation<T.QuizAnswerResult, ApiError, { attemptId: string; questionId: string; optionId: string }>({
    mutationFn: ({ attemptId, questionId, optionId }) => api.answerQuiz(attemptId, questionId, optionId),
  });
}
export function useSubmitQuiz() {
  const qc = useQueryClient();
  return useMutation<T.QuizResult, ApiError, { attemptId: string; idempotencyKey: string }>({
    mutationFn: ({ attemptId, idempotencyKey }) => api.submitQuiz(attemptId, idempotencyKey),
    onSuccess: (res) => {
      qc.setQueryData(qk.quizAttempt(res.attemptId), res);
      void qc.invalidateQueries({ queryKey: qk.myQuizAttempts });
      void qc.invalidateQueries({ queryKey: ['quizzes'] });
      void qc.invalidateQueries({ queryKey: qk.gamification });
      void qc.invalidateQueries({ queryKey: qk.summary });
      void qc.invalidateQueries({ queryKey: qk.progress });
    },
  });
}
export function useStartExam() {
  const qc = useQueryClient();
  return useMutation<T.ExamAttemptStart, ApiError, string>({
    mutationFn: api.startExam,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.exams }),
  });
}
export function useSaveExamAnswer() {
  return useMutation<{ questionId: string; savedAt: string }, ApiError, { attemptId: string; questionId: string; optionId: string }>({
    mutationFn: ({ attemptId, questionId, optionId }) => api.saveExamAnswer(attemptId, questionId, optionId),
  });
}
export function useSubmitExam() {
  const qc = useQueryClient();
  return useMutation<{ attemptId: string; submittedAt: string }, ApiError, { attemptId: string; idempotencyKey: string }>({
    mutationFn: ({ attemptId, idempotencyKey }) => api.submitExam(attemptId, idempotencyKey),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.exams });
      void qc.invalidateQueries({ queryKey: qk.examAttempt(r.attemptId) });
      void qc.invalidateQueries({ queryKey: qk.progress });
    },
  });
}
export function useSubmitAssignment() {
  const qc = useQueryClient();
  return useMutation<T.Submission, ApiError, { assignmentId: string; body: T.SubmissionRequest }>({
    mutationFn: ({ assignmentId, body }) => api.submitAssignment(assignmentId, body),
    onSuccess: (s) => {
      qc.setQueryData(qk.submission(s.id), s);
      // Show "in review" straight away instead of the stale "to do" while the refetch runs.
      qc.setQueryData<T.Assignment>(qk.assignment(s.assignmentId), (a) =>
        a ? { ...a, status: s.status, submissionId: s.id, submittedAt: s.submittedAt } : a,
      );
      void qc.invalidateQueries({ queryKey: ['assignments'] });
      void qc.invalidateQueries({ queryKey: qk.assignment(s.assignmentId) });
      void qc.invalidateQueries({ queryKey: qk.progress });
      void qc.invalidateQueries({ queryKey: qk.summary });
      void qc.invalidateQueries({ queryKey: qk.portfolio });
    },
  });
}
export function useJoinLive() {
  return useMutation<{ joinUrl: string }, ApiError, string>({ mutationFn: api.joinLive });
}
export function useSetReminder() {
  const qc = useQueryClient();
  return useMutation<{ reminderSet: boolean }, ApiError, { id: string; on: boolean }>({
    mutationFn: ({ id, on }) => api.setReminder(id, on),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.live }),
  });
}
export function useSendLumi() {
  const qc = useQueryClient();
  return useMutation<T.LumiMessageResponse, ApiError, T.LumiMessageRequest>({
    mutationFn: api.sendLumi,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.lumiConversations });
      void qc.invalidateQueries({ queryKey: qk.lumiInsights });
    },
  });
}
export function useClearLumiHistory() {
  const qc = useQueryClient();
  return useMutation<{ deleted: number }, ApiError, void>({
    mutationFn: api.clearLumiConversations,
    onSuccess: () => {
      qc.removeQueries({ queryKey: qk.lumiConversations, predicate: (q) => q.queryKey.length === 3 });
      qc.setQueryData<T.LumiConversation[]>(qk.lumiConversations, []);
    },
  });
}
export function useLumiFeedback() {
  return useMutation<{ ok: true }, ApiError, T.LumiFeedbackRequest>({ mutationFn: api.lumiFeedback });
}
export function useSaveLumiNotes() {
  return useMutation<{ saved: true }, ApiError, string>({ mutationFn: api.saveLumiNotes });
}
export function useEscalateLumi() {
  return useMutation<{ ticketId: string; status: 'sent' }, ApiError, T.LumiEscalateRequest>({ mutationFn: api.escalateLumi });
}
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, string>({
    mutationFn: api.markNotificationRead,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: qk.notifications });
      qc.setQueryData<T.AppNotification[]>(qk.notifications, (list) => list?.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.notifications });
      void qc.invalidateQueries({ queryKey: qk.summary });
    },
  });
}
export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, void>({
    mutationFn: () => api.markAllNotificationsRead(),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: qk.notifications });
      qc.setQueryData<T.AppNotification[]>(qk.notifications, (list) => list?.map((n) => ({ ...n, read: true })));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.notifications });
      void qc.invalidateQueries({ queryKey: qk.summary });
    },
  });
}
export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation<T.Preferences, ApiError, T.Preferences>({
    mutationFn: api.updatePreferences,
    onMutate: (p) => qc.setQueryData(qk.preferences, p),
    onSuccess: (p) => qc.setQueryData(qk.preferences, p),
  });
}
