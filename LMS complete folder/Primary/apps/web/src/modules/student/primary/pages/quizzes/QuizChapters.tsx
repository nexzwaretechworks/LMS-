import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuizzes, useSubjects, type QuizSummary } from '@als/api-client';
import { img } from '../../assets';
import { quizSubjectArt } from '../../theme/art';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { showModal } from '../../state/modal';
import { playSound } from '../../fx/sound';
import { useSession } from '@/app/session';
import { MODE_LABEL, modeFrom, QuizCrumbs, QzScreen, quizPath } from './common';

export function QuizChapters() {
  const { subjectId = '' } = useParams();
  const [params] = useSearchParams();
  const mode = modeFrom(params.get('mode'));
  const navigate = useNavigate();
  const className = useSession((s) => s.me?.user.className) ?? '';
  const subjects = useSubjects();
  const q = useQuizzes(subjectId);
  const subject = subjects.data?.find((s) => s.id === subjectId);
  const quizzes = (q.data ?? []).filter((x) => x.mode === mode).sort((a, b) => (a.chapterNumber ?? 0) - (b.chapterNumber ?? 0));

  const open = (quiz: QuizSummary) => {
    if (quiz.status === 'locked') {
      playSound('pop');
      showModal('🔒 Quiz Locked', `${quiz.chapterTitle ?? quiz.title} is locked. Finish the earlier chapters first!`);
      return;
    }
    playSound('pop');
    navigate(quizPath.quiz(quiz.id));
  };

  return (
    <QzScreen label={`${subject?.name ?? ''} ${MODE_LABEL[mode]}`}>
      <QuizCrumbs items={[{ label: 'Quizzes', to: quizPath.hub }, { label: subject?.displayName ?? '…', to: quizPath.subjects(mode) }]} />
      <div className="qz-card qz-chapter-card">
        <div className="qz-chapter-main">
          <div className="qz-class-pill">
            <img src={img(quizSubjectArt(subject?.theme ?? 'maths'))} alt="" />{' '}
            <span>
              {subject?.displayName ?? '…'} – {className}
            </span>
          </div>
          <h1 className="als-visually-hidden">{`${subject?.name ?? ''} ${MODE_LABEL[mode]}: choose a chapter`}</h1>
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.data ? (
            <Skeleton rows={4} />
          ) : quizzes.length === 0 ? (
            <EmptyState title="No quizzes yet" body="Your teacher hasn't added quizzes for this subject yet." />
          ) : (
            <div className="qz-chapter-list">
              {quizzes.map((quiz) => {
                const name = `Chapter ${quiz.chapterNumber ?? ''} – ${quiz.chapterTitle ?? quiz.title}`;
                const cls = quiz.status === 'completed' ? 'is-done' : quiz.status === 'locked' ? 'is-locked' : 'is-current';
                return (
                  <button key={quiz.id} type="button" className={`qz-chapter-row ${cls}`} onClick={() => open(quiz)}>
                    <span className="qz-ch-status" aria-hidden={quiz.status !== 'locked'}>
                      {quiz.status === 'completed' ? '✓' : quiz.status === 'locked' ? <img src={img('icons/ach-lock.webp')} alt="Locked" /> : '▶'}
                    </span>{' '}
                    <span className="qz-ch-name">{name}</span>
                    {quiz.status === 'completed' && (
                      <>
                        {' '}
                        <span className="qz-ch-badge badge-done">Completed</span>
                      </>
                    )}
                    {quiz.status === 'available' && (
                      <>
                        {' '}
                        <span className="qz-ch-badge badge-start">Start Quiz ▶</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-chapter" />
      </div>
    </QzScreen>
  );
}
