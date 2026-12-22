import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ApiError, call, message } from './api';
import { Layout } from './components/Layout';
import { Loading, Problem } from './components/ui';
import { AchievementsPage } from './pages/Achievements';
import { AssignmentPage, AssignmentsPage } from './pages/Assignments';
import { ForgotPage, LoginPage, NewPasswordPage } from './pages/Auth';
import { BookmarksPage } from './pages/Bookmarks';
import { BuddyPage } from './pages/Buddy';
import { ExamPage } from './pages/Exam';
import { AttemptPage } from './pages/Attempt';
import { HomePage } from './pages/Home';
import { ChapterPage, MyLearningPage, SubjectPage } from './pages/Learning';
import { PracticePage, RewardPage, TheoryPage, VideoPage } from './pages/Lesson';
import { ClassroomPage, LivePage } from './pages/Live';
import { NotificationsPage } from './pages/Notifications';
import { PracticeSetPage } from './pages/Practice';
import { ProfilePage, ProfileSectionPage } from './pages/Profile';
import { ProgressPage } from './pages/Progress';
import { QuizListPage, QuizPage } from './pages/Quiz';
import { ResultPage } from './pages/Result';
import { VerifyPage } from './pages/Verify';
import { useSession } from './state';

// Loaded only when needed: PDF reader for students, teacher tools for staff.
const ViewerPage = lazy(() => import('./pages/Viewer'));
const TeachApp = lazy(() => import('./teach/TeachApp'));

export default function App() {
  return (
    <Routes>
      {/* Anyone can check a certificate, signed in or not. */}
      <Route path="verify" element={<VerifyPage />} />
      <Route path="verify/:id" element={<VerifyPage />} />
      <Route path="reset-password" element={<ForgotPage />} />
      <Route path="*" element={<SignedIn />} />
    </Routes>
  );
}

/** Goes straight to the student dashboard. The login page shows only if the server has no OPEN_STUDENT. */
function OpenDashboard() {
  const { reload } = useSession();
  const [problem, setProblem] = useState<string | null>(null);
  const [login, setLogin] = useState(false);
  const busy = useRef(false);
  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    try {
      await call('POST', '/auth/open');
      await reload();
      // Still here after a good reply: the browser did not keep the cookie.
      setProblem('The dashboard could not open. Allow cookies for this site and try again.');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'login_needed') setLogin(true); else setProblem(message(e));
    } finally { busy.current = false; }
  }, [reload]);
  useEffect(() => { void start(); }, [start]);
  if (login) return <LoginPage />;
  return problem ? <div className="bare"><Problem text={problem} retry={start} /></div> : <Loading full />;
}

function SignedIn() {
  const { auth, me, api, reload } = useSession();
  const teach = /^\/teach(\/|$)/.test(useLocation().pathname);
  if (auth.state === 'loading') return <Loading full />;
  if (auth.state === 'error') return <div className="bare"><Problem text={auth.text} retry={reload} /></div>;
  // Teachers log in at /teach. The address stays the same, so they land on the page they asked for.
  if (teach && (!me || me.role === 'student')) return <LoginPage />;
  if (!me) return <OpenDashboard />;
  if (me.mustChange) return <NewPasswordPage />;
  if (me.role !== 'student') return <Suspense fallback={<Loading full />}><TeachApp /></Suspense>;
  if (!api) return <Loading full />;
  return (
    <Routes>
      <Route path="attempts/:id" element={<AttemptPage />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="learning" element={<MyLearningPage />} />
        <Route path="learning/:sid" element={<SubjectPage />} />
        <Route path="learning/:sid/:n" element={<ChapterPage />} />
        <Route path="learning/:sid/:n/theory" element={<TheoryPage />} />
        <Route path="learning/:sid/:n/video" element={<VideoPage />} />
        <Route path="learning/:sid/:n/practice" element={<PracticePage />} />
        <Route path="learning/:sid/:n/reward" element={<RewardPage />} />
        <Route path="resources/:id" element={<Suspense fallback={<Loading />}><ViewerPage /></Suspense>} />
        <Route path="bookmarks" element={<BookmarksPage />} />
        <Route path="quizzes" element={<QuizListPage />} />
        <Route path="quizzes/:sid/:n" element={<QuizPage />} />
        <Route path="exams/:id" element={<ExamPage />} />
        <Route path="attempts/:id/result" element={<ResultPage />} />
        <Route path="practice" element={<PracticeSetPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="assignments/:id" element={<AssignmentPage />} />
        <Route path="live" element={<LivePage />} />
        <Route path="live/:id" element={<ClassroomPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="achievements" element={<AchievementsPage />} />
        <Route path="buddy" element={<BuddyPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="profile/:section" element={<ProfileSectionPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
