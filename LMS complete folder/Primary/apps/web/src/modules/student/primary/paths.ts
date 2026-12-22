// Every route in the Primary portal, in one place.
const R = '/student/primary';

export const P = {
  root: R,
  home: R,
  learning: `${R}/learning`,
  subject: (subjectId: string) => `${R}/learning/${subjectId}`,
  chapter: (subjectId: string, chapterId: string) => `${R}/learning/${subjectId}/${chapterId}`,
  lessonRoot: `${R}/lesson`,
  lesson: (lessonId: string, step: 'theory' | 'video' | 'game' | 'challenge') => `${R}/lesson/${lessonId}/${step}`,
  quizzes: `${R}/quizzes`,
  exams: `${R}/exams`,
  exam: (examId: string) => `${R}/exams/${examId}`,
  examAttempt: (examId: string, attemptId: string) => `${R}/exams/${examId}/attempt/${attemptId}`,
  assignments: `${R}/assignments`,
  assignment: (id: string) => `${R}/assignments/${id}`,
  live: `${R}/live`,
  liveSession: (id: string) => `${R}/live/${id}`,
  progress: `${R}/progress`,
  achievements: `${R}/achievements`,
  askLumi: `${R}/ask-lumi`,
  notifications: `${R}/notifications`,
  profile: `${R}/profile`,
  portfolio: `${R}/portfolio`,
  /** Notification links are stored relative to the portal ("/assignments/a1"). */
  fromPortal: (link: string) => `${R}${link.startsWith('/') ? link : `/${link}`}`,
} as const;
