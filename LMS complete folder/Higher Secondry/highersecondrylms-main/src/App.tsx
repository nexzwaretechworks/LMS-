import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AccountPage, HelpPage } from './pages/Account';
import { AnalyticsPage } from './pages/Analytics';
import { BuddyPage } from './pages/Buddy';
import { CareerDetailPage, CareerPage } from './pages/Career';
import { DashboardPage } from './pages/Dashboard';
import { ExamDetailPage, ExamPage, SprintPage } from './pages/Exam';
import { ChapterPage, LearningPage, SubjectPage, SubjectsPage } from './pages/Learning';
import { AssignmentsPage } from './pages/Assignments';
import { BookmarksPage } from './pages/Bookmarks';
import { CertificatesPage, VerifyPage } from './pages/Certificates';
import { ExamCentrePage, ExamInfoPage, ExamResultPage, ExamRunPage } from './pages/Exams';
import { LivePage, LiveRoomPage } from './pages/Live';
import { NotificationsPage } from './pages/Notifications';
import { ParentPortal } from './pages/Parent';
import { QuestionBankPage } from './pages/QuestionBank';
import { GoalPage, SetupPage } from './pages/Setup';
import { MaterialListPage, MaterialPage, MaterialsPage, PackPage } from './pages/Materials';
import { MentorPage } from './pages/Mentor';
import { MotivationPage } from './pages/Motivation';
import { PlannerPage } from './pages/Planner';
import { PracticePage, PracticeSubjectPage, TestPage } from './pages/Practice';

export default function App() {
  return (
    <Routes>
      <Route path="parent" element={<ParentPortal />} />
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="learning" element={<LearningPage />} />
        <Route path="live" element={<LivePage />} />
        <Route path="live/:id" element={<LiveRoomPage />} />
        <Route path="setup" element={<SetupPage />} />
        <Route path="setup/goal" element={<GoalPage />} />
        <Route path="exams" element={<ExamCentrePage />} />
        <Route path="exams/result/:rid" element={<ExamResultPage />} />
        <Route path="exams/:id" element={<ExamInfoPage />} />
        <Route path="exams/:id/take" element={<ExamRunPage />} />
        <Route path="question-bank" element={<QuestionBankPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="bookmarks" element={<BookmarksPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="certificates" element={<CertificatesPage />} />
        <Route path="verify/:id" element={<VerifyPage />} />
        <Route path="subjects" element={<SubjectsPage />} />
        <Route path="subjects/:sid" element={<SubjectPage />} />
        <Route path="subjects/:sid/:n" element={<ChapterPage />} />
        <Route path="materials" element={<MaterialsPage />} />
        <Route path="materials/:kind" element={<MaterialListPage />} />
        <Route path="materials/:kind/:sid/:n" element={<MaterialPage />} />
        <Route path="pack/:sid" element={<PackPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="practice/:sid" element={<PracticeSubjectPage />} />
        <Route path="test" element={<TestPage />} />
        <Route path="exam" element={<ExamPage />} />
        <Route path="exam/sprint" element={<SprintPage />} />
        <Route path="exam/:id" element={<ExamDetailPage />} />
        <Route path="buddy" element={<BuddyPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="planner" element={<PlannerPage />} />
        <Route path="motivation" element={<MotivationPage />} />
        <Route path="career" element={<CareerPage />} />
        <Route path="career/:id" element={<CareerDetailPage />} />
        <Route path="mentor" element={<MentorPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
