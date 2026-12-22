import { Link, useNavigate, useParams } from 'react-router-dom';
import { useExamResult, useMyExams, useStartExam, type ExamSummary } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { showModal } from '../../state/modal';
import { playSound } from '../../fx/sound';
import { EXAM_STATUS, when } from './common';

function Result({ exam }: { exam: ExamSummary }) {
  const r = useExamResult(exam.id);
  if (r.isError) return <ErrorState error={r.error} onRetry={() => r.refetch()} />;
  if (!r.data) return <Skeleton rows={2} />;
  if (!r.data.published)
    return (
      <MessageCard
        title="Results not published yet"
        body="You've finished this exam. Your teacher will share the results soon — check back later!"
        fox="characters/hedgehog-mascot.webp"
      />
    );
  return (
    <div className="qz-score-box als-exam-result" role="status">
      <span className="qz-score-label">Your Score</span>
      <span className="qz-score-big">
        {r.data.score} / {r.data.total}
      </span>
      {r.data.grade && <span className="als-pill is-green">Grade {r.data.grade}</span>}
      {r.data.teacherComment && (
        <p className="als-teacher-comment">
          <strong>Teacher says:</strong> {r.data.teacherComment}
        </p>
      )}
    </div>
  );
}

export default function ExamDetailPage() {
  const { examId = '' } = useParams();
  const navigate = useNavigate();
  const q = useMyExams();
  const start = useStartExam();
  const exam = q.data?.find((e) => e.id === examId);

  const wrap = (body: React.ReactNode) => (
    <section className="app-view active" id="view-exam" aria-label="Exam">
      <nav className="qz-crumbs" aria-label="Breadcrumb">
        <img src={img('icons/stat-star-3d.webp')} alt="" className="qz-crumb-icon" />{' '}
        <Link className="qz-crumb-link" to={P.exams}>Exams</Link> <span className="qz-crumb-sep" aria-hidden="true">›</span>{' '}
        <span className="qz-crumb-current" aria-current="page">{exam?.title ?? '…'}</span>
      </nav>
      {body}
    </section>
  );
  if (q.isError) return wrap(<ErrorState error={q.error} onRetry={() => q.refetch()} />);
  if (!q.data) return wrap(<Skeleton rows={4} />);
  if (!exam) return wrap(<MessageCard tone="warn" title="We couldn't find that exam" body="It may be for another class, or it was removed." />);

  const onStart = () => {
    if (exam.status === 'in_progress' && exam.attemptId) return navigate(P.examAttempt(exam.id, exam.attemptId));
    playSound('chime');
    start.mutate(exam.id, {
      onSuccess: (a) => navigate(P.examAttempt(exam.id, a.attemptId)),
      onError: (e) => showModal('Exam', e.kind === 'conflict' ? e.message : e.kind === 'offline' ? "You're offline. Connect to the internet to start the exam." : "We couldn't start the exam. Please try again.", 'OK'),
    });
  };
  const st = EXAM_STATUS[exam.status];
  const canStart = exam.status === 'open' || exam.status === 'in_progress';

  return wrap(
    <div className="qz-card qz-instructions">
      <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-instr" />
      <div className="qz-instr-main">
        <div className="qz-instr-head">
          <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="qz-clipboard" />
          <h1 className="qz-heading">{exam.title}</h1>
        </div>
        <p>
          <span className={`als-pill ${st.tone}`}>{st.label}</span>
        </p>
        <ul className="qz-instr-list">
          <li>
            <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="qz-li-icon" />
            <span className="qz-li-label">Questions :</span>
            <strong>{exam.questionCount}</strong>
          </li>
          <li>
            <img src={img('icons/ach-star.webp')} alt="" className="qz-li-icon" />
            <span className="qz-li-label">Total Marks :</span>
            <strong>{exam.totalMarks}</strong>
          </li>
          <li>
            <img src={img('icons/ach-clock.webp')} alt="" className="qz-li-icon" />
            <span className="qz-li-label">Time :</span>
            <strong>{Math.round(exam.durationSec / 60)} Minutes</strong>
          </li>
          <li>
            <img src={img('icons/ach-green-check.webp')} alt="" className="qz-li-icon" />
            <span className="qz-li-label">{exam.status === 'upcoming' ? 'Opens :' : 'Closes :'}</span>
            <strong>{when(exam.status === 'upcoming' ? exam.opensAt : exam.closesAt)}</strong>
          </li>
        </ul>
        {exam.instructions.length > 0 && (
          <div className="qz-explain">
            <div className="qz-explain-title">📋 Before you start:</div>
            <ul className="als-exam-rules">
              {exam.instructions.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        )}
        {canStart && (
          <button type="button" className="qz-btn qz-btn-green qz-btn-big" onClick={onStart} disabled={start.isPending}>
            {start.isPending ? 'Starting…' : exam.status === 'in_progress' ? 'Resume Exam ▶' : 'Start Exam ▶'}
          </button>
        )}
        {exam.status === 'upcoming' && <p className="als-exam-note">This exam opens on {when(exam.opensAt)}.</p>}
        {exam.status === 'missed' && <p className="als-exam-note">This exam closed before you took it. Please talk to your teacher.</p>}
        {(exam.status === 'submitted' || exam.status === 'result_published') && <Result exam={exam} />}
      </div>
    </div>,
  );
}
