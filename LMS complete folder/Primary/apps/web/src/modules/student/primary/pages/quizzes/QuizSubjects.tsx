import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSubjects } from '@als/api-client';
import { img } from '../../assets';
import { quizSubjectArt, subjectTile } from '../../theme/art';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { MODE_LABEL, modeFrom, QuizCrumbs, QzScreen, quizPath } from './common';

export function QuizSubjects() {
  const [params] = useSearchParams();
  const mode = modeFrom(params.get('mode'));
  const navigate = useNavigate();
  const q = useSubjects();
  return (
    <QzScreen label="Choose a subject">
      <QuizCrumbs items={[{ label: 'Quizzes', to: quizPath.hub }, { label: MODE_LABEL[mode] }]} />
      <div className="qz-card">
        <h1 className="qz-heading">Choose a Subject</h1>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={2} />
        ) : q.data.length === 0 ? (
          <EmptyState title="No subjects yet" body="Your teacher hasn't added any subjects yet." />
        ) : (
          <div className="qz-subject-grid">
            {q.data.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`qz-subject-tile ${subjectTile(s.theme)}`}
                onClick={() => {
                  playSound('pop');
                  navigate(quizPath.chapters(s.id, mode));
                }}
              >
                <img src={img(quizSubjectArt(s.theme))} alt="" />
                <span>{s.displayName}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </QzScreen>
  );
}
