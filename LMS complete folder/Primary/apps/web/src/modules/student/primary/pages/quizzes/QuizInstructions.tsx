import { useNavigate, useParams } from 'react-router-dom';
import { useQuizzes, useStartQuiz } from '@als/api-client';
import { img } from '../../assets';
import { ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { showModal } from '../../state/modal';
import { QuizCrumbs, QzScreen, quizPath } from './common';

export function QuizInstructions() {
  const { quizId = '' } = useParams();
  const navigate = useNavigate();
  const all = useQuizzes();
  const start = useStartQuiz();
  const quiz = all.data?.find((q) => q.id === quizId);

  if (all.isError) return <QzScreen label="Quiz"><ErrorState error={all.error} onRetry={() => all.refetch()} /></QzScreen>;
  if (!all.data) return <QzScreen label="Quiz"><Skeleton rows={4} /></QzScreen>;
  if (!quiz)
    return (
      <QzScreen label="Quiz">
        <MessageCard tone="warn" title="We couldn't find that quiz" body="It may have been removed, or it's for another class." />
      </QzScreen>
    );

  const parent = quiz.mode === 'weekly' ? { label: 'Quizzes', to: quizPath.hub } : { label: quiz.subjectName, to: quizPath.chapters(quiz.subjectId, quiz.mode) };
  const crumb = quiz.mode === 'weekly' ? 'Weekly Challenge' : `Chapter ${quiz.chapterNumber} – ${quiz.chapterTitle}`;
  const minutes = Math.round(quiz.timeLimitSec / 60);

  const onStart = () => {
    playSound('chime');
    start.mutate(quiz.id, {
      onSuccess: (attempt) => navigate(quizPath.play(quiz.id), { state: { attempt } }),
      onError: (e) => showModal('Quiz', e.kind === 'conflict' ? e.message : e.kind === 'offline' ? "You're offline. Connect and try again." : "We couldn't start the quiz. Please try again."),
    });
  };

  return (
    <QzScreen label="Quiz instructions">
      <QuizCrumbs items={[parent, { label: crumb }]} />
      <div className="qz-card qz-instructions">
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-instr" />
        <div className="qz-instr-main">
          <div className="qz-instr-head">
            <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="qz-clipboard" />
            <h1 className="qz-heading">{quiz.title}</h1>
          </div>
          <ul className="qz-instr-list">
            <li>
              <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="qz-li-icon" />
              <span className="qz-li-label">Total Questions :</span>
              <strong>{quiz.questionCount}</strong>
            </li>
            <li>
              <img src={img('icons/ach-star.webp')} alt="" className="qz-li-icon" />
              <span className="qz-li-label">Total Marks :</span>
              <strong>{quiz.totalMarks}</strong>
            </li>
            <li>
              <img src={img('icons/ach-clock.webp')} alt="" className="qz-li-icon" />
              <span className="qz-li-label">Time Limit :</span>
              <strong>
                {minutes} {minutes === 1 ? 'Minute' : 'Minutes'}
              </strong>
            </li>
            <li>
              <img src={img('icons/ach-green-check.webp')} alt="" className="qz-li-icon" />
              <span className="qz-li-label">Question Type :</span>
              <strong>{quiz.questionType}</strong>
            </li>
          </ul>
          <button type="button" className="qz-btn qz-btn-green qz-btn-big" onClick={onStart} disabled={start.isPending || quiz.status === 'locked'}>
            {start.isPending ? 'Starting…' : quiz.status === 'locked' ? '🔒 Locked' : 'Start Quiz ▶'}
          </button>
        </div>
      </div>
    </QzScreen>
  );
}
