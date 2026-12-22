import { Route, Routes } from 'react-router-dom';
import { QuizHub } from './QuizHub';
import { QuizSubjects } from './QuizSubjects';
import { QuizChapters } from './QuizChapters';
import { QuizInstructions } from './QuizInstructions';
import { QuizPlayer } from './QuizPlayer';
import { QuizResultPage } from './QuizResult';
import { QuizHistory } from './QuizHistory';

/** /student/primary/quizzes/* — the demo's nine quiz screens as routes (feedback screens are player state). */
export default function QuizzesPage() {
  return (
    <section className="app-view active" id="view-quiz">
      <Routes>
        <Route index element={<QuizHub />} />
        <Route path="subjects" element={<QuizSubjects />} />
        <Route path="subjects/:subjectId" element={<QuizChapters />} />
        <Route path="results" element={<QuizHistory />} />
        <Route path="attempts/:attemptId" element={<QuizResultPage />} />
        <Route path=":quizId" element={<QuizInstructions />} />
        <Route path=":quizId/play" element={<QuizPlayer />} />
      </Routes>
    </section>
  );
}
