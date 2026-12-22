import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuizAttempt, type QuizResult as Result } from '@als/api-client';
import { img } from '../../assets';
import { formatClock } from '@/modules/student/common/format';
import { ErrorState, Skeleton } from '../../components/QueryState';
import { QuestionCard } from './QuestionCard';
import { QzScreen, quizPath, STAR_MSG } from './common';

export function QuizResultPage() {
  const { attemptId = '' } = useParams();
  const q = useQuizAttempt(attemptId);
  const [review, setReview] = useState<number | null>(null);
  if (q.isError) return <QzScreen label="Quiz result"><ErrorState error={q.error} onRetry={() => q.refetch()} /></QzScreen>;
  if (!q.data) return <QzScreen label="Quiz result"><Skeleton rows={4} /></QzScreen>;
  if (review !== null) return <Review r={q.data} index={review} setIndex={setReview} />;
  const r = q.data;
  return (
    <QzScreen label="Quiz completed">
      <div className="qz-card qz-result">
        <div className="qz-ribbon-wrap">
          <img src={img('icons/ach-trophy.webp')} alt="" className="qz-ribbon-trophy" />{' '}
          <img src={img('quiz/ribbon-quiz-completed.webp')} alt="Quiz Completed!" className="qz-ribbon-img" />
        </div>
        <h1 className="qz-result-sub">{r.title}</h1>
        <div className="qz-result-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-result" />
          <div className="qz-score-box">
            <span className="qz-score-label">Your Score</span>{' '}
            <span className="qz-score-big">
              {r.score} / {r.total}
            </span>
            <div className="qz-score-stars" role="img" aria-label={`${r.stars} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={`qz-star ${i < r.stars ? 'on' : ''}`} aria-hidden="true">
                  ★
                </span>
              ))}
            </div>
            <span className="qz-score-msg">{STAR_MSG[r.stars]}</span>
          </div>
          <ul className="qz-stat-list">
            <li className="stat-green">
              <span className="qz-stat-icon" aria-hidden="true">✓</span>
              <span>Correct Answers</span>
              <strong>{r.correct}</strong>
            </li>
            <li className="stat-red">
              <span className="qz-stat-icon" aria-hidden="true">✕</span>
              <span>Wrong Answers</span>
              <strong>{r.wrong}</strong>
            </li>
            <li className="stat-blue">
              <span className="qz-stat-icon" aria-hidden="true">⏱</span>
              <span>Time Taken</span>
              <strong>{formatClock(r.timeTakenSec)}</strong>
            </li>
          </ul>
        </div>
        <div className="qz-result-actions">
          {r.review.length > 0 && (
            <button type="button" className="qz-btn qz-btn-white" onClick={() => setReview(0)}>
              Review Answers
            </button>
          )}{' '}
          <Link className="qz-btn qz-btn-blue" to={quizPath.quiz(r.quizId)}>
            Try Again
          </Link>{' '}
          <Link className="qz-btn qz-btn-green" to={quizPath.hub}>
            Back to Quizzes
          </Link>
        </div>
      </div>
    </QzScreen>
  );
}

function Review({ r, index, setIndex }: { r: Result; index: number; setIndex: (i: number | null) => void }) {
  const questions = r.review.map((x) => x.question);
  const marks = Object.fromEntries(r.review.map((x) => [x.question.id, { chosen: x.chosenOptionId, correctOptionId: x.correctOptionId }]));
  const last = index === questions.length - 1;
  return (
    <QzScreen label="Review answers">
      <div className="qz-hud">
        <span className="qz-hud-subject">
          <img src={img('icons/stat-star-3d.webp')} alt="" className="qz-hud-star" />
          <span>{r.title}</span>
        </span>{' '}
        <span className="qz-hud-counter">
          Review {index + 1} of {questions.length}
        </span>
      </div>
      <QuestionCard
        questions={questions}
        index={index}
        marks={marks}
        selected={null}
        onPrev={() => setIndex(index > 0 ? index - 1 : null)}
        onNext={() => setIndex(last ? null : index + 1)}
        nextLabel={last ? 'Back to Results ›' : 'Next ›'}
        nextDisabled={false}
      />
      {r.review[index]?.explanation && <p className="als-quiz-explain">💡 {r.review[index]!.explanation}</p>}
    </QzScreen>
  );
}
