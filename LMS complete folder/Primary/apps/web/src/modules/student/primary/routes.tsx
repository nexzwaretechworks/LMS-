import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PrimaryLayout } from './layout/PrimaryLayout';

const HomePage = lazy(() => import('./pages/home/HomePage'));
const SubjectsPage = lazy(() => import('./pages/learning/SubjectsPage'));
const ChapterListPage = lazy(() => import('./pages/learning/ChapterListPage'));
const JourneyPage = lazy(() => import('./pages/learning/JourneyPage'));
const LessonStepPage = lazy(() => import('./pages/lesson/LessonStepPage'));
const QuizzesPage = lazy(() => import('./pages/quizzes/QuizzesPage'));
const ExamsPage = lazy(() => import('./pages/exams/ExamsPage'));
const ExamDetailPage = lazy(() => import('./pages/exams/ExamDetailPage'));
const ExamAttemptPage = lazy(() => import('./pages/exams/ExamAttemptPage'));
const AssignmentsPage = lazy(() => import('./pages/assignments/AssignmentsPage'));
const LivePage = lazy(() => import('./pages/live/LivePage'));
const ProgressPage = lazy(() => import('./pages/progress/ProgressPage'));
const AchievementsPage = lazy(() => import('./pages/achievements/AchievementsPage'));
const AskLumiPage = lazy(() => import('./pages/ask-lumi/AskLumiPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const PortfolioPage = lazy(() => import('./pages/portfolio/PortfolioPage'));

/** Routes under /student/primary. Guards (session, band) run in app/router.tsx before this mounts. */
export default function PrimaryRoutes() {
  return (
    <Routes>
      <Route element={<PrimaryLayout />}>
        <Route index element={<HomePage />} />
        <Route path="learning" element={<SubjectsPage />} />
        <Route path="learning/:subjectId" element={<ChapterListPage />} />
        <Route path="learning/:subjectId/:chapterId" element={<JourneyPage />} />
        <Route path="lesson/:lessonId/:step" element={<LessonStepPage />} />
        <Route path="quizzes/*" element={<QuizzesPage />} />
        <Route path="exams" element={<ExamsPage />} />
        <Route path="exams/:examId" element={<ExamDetailPage />} />
        <Route path="exams/:examId/attempt/:attemptId" element={<ExamAttemptPage />} />
        <Route path="assignments/*" element={<AssignmentsPage />} />
        <Route path="live/*" element={<LivePage />} />
        <Route path="progress/*" element={<ProgressPage />} />
        <Route path="achievements/*" element={<AchievementsPage />} />
        <Route path="ask-lumi/*" element={<AskLumiPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="portfolio" element={<PortfolioPage />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Route>
    </Routes>
  );
}
