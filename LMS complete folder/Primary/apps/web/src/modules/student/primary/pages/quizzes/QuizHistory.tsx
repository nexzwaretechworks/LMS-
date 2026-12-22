import { Link } from 'react-router-dom';
import { useMyQuizAttempts } from '@als/api-client';
import { img } from '../../assets';
import { formatDate } from '@/modules/student/common/format';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { QuizCrumbs, QzScreen, quizPath, scoreClass } from './common';

export function QuizHistory() {
  const q = useMyQuizAttempts();
  return (
    <QzScreen label="My quiz results">
      <QuizCrumbs items={[{ label: 'Quizzes', to: quizPath.hub }, { label: 'My Results' }]} />
      <div className="qz-card">
        <h1 className="als-visually-hidden">My Quiz Results</h1>
        <img src={img('illustrations/results-wooden-sign.webp')} alt="" className="qz-results-sign" />
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={4} />
        ) : q.data.length === 0 ? (
          <EmptyState title="No results yet" body="Finish a quiz and your score will show up here." action={<Link className="qz-btn qz-btn-green" to={quizPath.hub}>Take a quiz</Link>} />
        ) : (
          <div className="qz-table-wrap">
            <table className="qz-table">
              <thead>
                <tr>
                  <th scope="col">Quiz</th>
                  <th scope="col">Score</th>
                  <th scope="col">Date</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((h) => (
                  <tr key={h.attemptId}>
                    <td className="qz-td-name">{h.name}</td>
                    <td>
                      <span className={`qz-score-pill ${scoreClass(h.score, h.total)}`}>
                        {h.score} / {h.total}
                      </span>
                    </td>
                    <td className="qz-td-date">{formatDate(h.submittedAt)}</td>
                    <td>
                      <Link className="qz-view-btn" to={quizPath.result(h.attemptId)} aria-label={`View ${h.name} result`}>
                        View ›
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </QzScreen>
  );
}
