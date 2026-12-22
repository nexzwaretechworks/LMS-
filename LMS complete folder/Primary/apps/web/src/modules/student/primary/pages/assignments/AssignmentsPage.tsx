import { Navigate, Route, Routes } from 'react-router-dom';
import { AssignmentHistory, AssignmentHub, AssignmentList, AssignmentSubjects } from './AssignmentLists';
import { AssignmentDetail } from './AssignmentDetail';
import { AssignmentSubmit, AssignmentWork } from './AssignmentWork';

/** /student/primary/assignments/*: the demo's nine assignment screens as routes. */
export default function AssignmentsPage() {
  return (
    <section className="app-view active" id="view-assignments">
      <Routes>
        <Route index element={<AssignmentHub />} />
        <Route path="subjects" element={<AssignmentSubjects />} />
        <Route path="subjects/:subjectId" element={<AssignmentList />} />
        <Route path="status/:status" element={<AssignmentList />} />
        <Route path="mine" element={<AssignmentHistory />} />
        <Route path=":id" element={<AssignmentDetail />} />
        <Route path=":id/work" element={<AssignmentWork />} />
        <Route path=":id/answers" element={<AssignmentWork review />} />
        <Route path=":id/submit" element={<AssignmentSubmit />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </section>
  );
}
