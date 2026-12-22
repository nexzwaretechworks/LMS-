import { Navigate, Route, Routes } from 'react-router-dom';
import {
  ProgressActivity,
  ProgressHub,
  ProgressInsights,
  ProgressMilestone,
  ProgressOverall,
  ProgressReportScreen,
  ProgressStreak,
  ProgressSubject,
  ProgressSubjects,
} from './ProgressScreens';

/** /student/primary/progress/*: the demo's nine progress screens as routes, bound to /api/progress. */
export default function ProgressPage() {
  return (
    <section className="app-view active" id="view-progress">
      <Routes>
        <Route index element={<ProgressHub />} />
        <Route path="overall" element={<ProgressOverall />} />
        <Route path="subjects" element={<ProgressSubjects />} />
        <Route path="subjects/:subjectId" element={<ProgressSubject />} />
        <Route path="report" element={<ProgressReportScreen />} />
        <Route path="streak" element={<ProgressStreak />} />
        <Route path="activity" element={<ProgressActivity />} />
        <Route path="insights" element={<ProgressInsights />} />
        <Route path="milestone" element={<ProgressMilestone />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </section>
  );
}
