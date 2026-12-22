import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAssignment, useSubmission, type Assignment } from '@als/api-client';
import { img } from '../../assets';
import { ErrorState, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { triggerConfetti } from '../../fx/confetti';
import { formatDate, formatTime } from '@/modules/student/common/format';
import { AsgCrumbs, asgPath, fileSize, isOverdue, typeNames } from './common';

/** /assignments/:id: instructions (to do), "in review" (submitted) or the graded result. */
export function AssignmentDetail() {
  const { id = '' } = useParams();
  const q = useAssignment(id);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={5} label="Loading assignment…" />;
  const a = q.data;
  if (a.status === 'todo') return <Instructions a={a} />;
  if (a.status === 'submitted') return <InReview a={a} onCheck={() => q.refetch()} checking={q.isFetching} />;
  return <GradedResult a={a} />;
}

function crumbs(a: Assignment) {
  return [
    { label: 'Assignments', to: asgPath.hub },
    { label: a.subjectName, to: asgPath.subject(a.subjectId) },
    { label: a.chapterTitle ?? a.title },
  ];
}

/* ---------------------------------------------------------------- screen 4 */
function Instructions({ a }: { a: Assignment }) {
  const navigate = useNavigate();
  const start = () => {
    playSound('pop');
    navigate(a.questions.length ? asgPath.work(a.id) : asgPath.submit(a.id));
  };
  const rows: [icon: string, label: string, value: string][] = [
    ['icons/achievements/ach-document.webp', 'Total Questions :', a.questions.length ? String(a.questions.length) : 'Upload only'],
    ['icons/achievements/ach-clipboard-blue.webp', 'Submission Type :', a.submissionType],
    ['icons/achievements/ach-calendar.webp', 'Due Date :', `${formatDate(a.dueAt)}, ${formatTime(a.dueAt)}`],
    ['icons/achievements/ach-star.webp', 'Marks :', String(a.maxMarks)],
  ];
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen4" data-asg-screen="4">
      <AsgCrumbs items={crumbs(a)} />
      <div className="quiz-instructions-stage-card">
        <div className="quiz-instructions-content">
          <div className="inst-top-header">
            <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="inst-clipboard-icon" />
            <h1 className="inst-main-title">{a.title}</h1>
          </div>
          <dl className="inst-details-list">
            {rows.map(([icon, label, value]) => (
              <div className="inst-detail-item" key={label}>
                <span className="inst-item-icon">
                  <img src={img(icon)} className="pill-icon-inline" alt="" />
                </span>
                <dt className="inst-item-label">{label}</dt>
                <dd className="inst-item-val">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="als-exam-note">{a.instructions}</p>
          {a.upload.allowed && (
            <p className="als-exam-note">
              📎 You can add up to {a.upload.maxFiles} {a.upload.maxFiles === 1 ? 'photo or file' : 'photos or files'} ({typeNames(a.upload.acceptedTypes)}, up to {a.upload.maxSizeMb} MB each).
            </p>
          )}
          {isOverdue(a) && <p className="als-exam-note is-warn" role="note">This was due on {formatDate(a.dueAt)}. You can still hand it in — your teacher will see it is late.</p>}
          <button type="button" className="btn-start-quiz-green-giant" onClick={start}>
            Start Assignment ▶
          </button>
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-thumbs-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 7 */
function InReview({ a, onCheck, checking }: { a: Assignment; onCheck: () => void; checking: boolean }) {
  const sub = useSubmission(a.submissionId);
  // Poll gently while waiting for the teacher (the mock grades after a short delay).
  const check = useRef(onCheck);
  check.current = onCheck;
  useEffect(() => {
    const t = window.setInterval(() => check.current(), 15_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen7" data-asg-screen="7">
      
      <div className="view-dashboard-card asg-review-card">
        <div className="asg-stage-split">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="asg-stage-fox" />
          <div className="asg-stage-main">
            <div className="hourglass-anim-wrap">
              <img src={img('icons/ach-hourglass.webp')} alt="" className="hourglass-big-img" />
            </div>
            <h1 className="review-main-title">Assignment Submitted!</h1>
            <p className="review-body-desc">
              Your assignment has been submitted successfully and is under review by your teacher.
            </p>
            <div className="review-status-capsule" role="status">Status: In Review</div>
            {a.submittedAt && <p className="als-exam-note">Handed in {formatDate(a.submittedAt)}, {formatTime(a.submittedAt)}</p>}
            {sub.data && sub.data.files.length > 0 && (
              <ul className="als-asg-files is-static" aria-label="Files you handed in">
                {sub.data.files.map((f, i) => (
                  <li key={i} className="als-asg-file">
                    <span className="als-asg-file-name">📎 {f.name}</span> <span className="als-asg-file-size">{fileSize(f.size)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="review-buttons-row">
              <button type="button" className="btn-result-action btn-back-quizzes" onClick={onCheck} disabled={checking}>
                {checking ? 'Checking…' : 'Check for Result ▶'}
              </button>{' '}
              <Link className="btn-result-action btn-review" to={asgPath.hub}>Back to Assignments</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 8 */
function GradedResult({ a }: { a: Assignment }) {
  const sub = useSubmission(a.submissionId);
  // The copy cached at hand-in time has no marks or answer review yet.
  const stale = sub.data && sub.data.status !== 'graded';
  const refetchSub = sub.refetch;
  useEffect(() => {
    if (stale) void refetchSub();
  }, [stale, refetchSub]);
  const cheered = useRef(false);
  useEffect(() => {
    if (cheered.current) return;
    cheered.current = true;
    playSound('celebration');
    triggerConfetti(window.innerWidth / 2, window.innerHeight / 2 - 50);
  }, []);
  const review = sub.data?.review ?? null;
  const answered = (qid: string) => (sub.data?.answers[qid] ?? '').trim() !== '';
  const correct = review?.filter((r) => r.correct).length ?? 0;
  const unanswered = review?.filter((r) => !answered(r.questionId)).length ?? 0;
  const wrong = review ? review.length - correct - unanswered : 0;
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen8" data-asg-screen="8">
      
      <div className="quiz-result-stage-card">
        <div className="result-trophy-banner-wrap asg-result-banner-wrap">
          <div className="asg-trophy-stars-row">
            <img src={img('icons/achievements/ach-star.webp')} alt="" className="asg-banner-star side-star" />{' '}
            <img src={img('icons/ach-trophy.webp')} alt="" className="asg-banner-trophy" />{' '}
            <img src={img('icons/achievements/ach-star.webp')} alt="" className="asg-banner-star side-star" />
          </div>
          <h1 className="asg-result-ribbon">Assignment Result</h1>
        </div>
        <div className="result-body-layout">
          <div className="result-score-col">
            <img src={img('characters/hedgehog-mascot.webp')} alt="" className="fox-result-cheer-img" />
            <div className="result-score-box">
              <span className="score-box-sub">Score</span>
              <p className="score-box-big">
                {a.marks} / {a.maxMarks}
              </p>
            </div>
          </div>
          <div className="result-stats-col">
            {review ? (
              <>
                <Stat tone="green" icon="icons/achievements/ach-green-check.webp" label="Correct Answers :" n={correct} />
                <Stat tone="red" icon="icons/ach-red-x.webp" label="Wrong Answers :" n={wrong} />
                <Stat tone="blue" icon="icons/ach-clock.webp" label="Not Answered :" n={unanswered} />
              </>
            ) : null}
            {a.feedback && (
              <div className="als-teacher-comment">
                <strong>Teacher says:</strong> {a.feedback}
              </div>
            )}
          </div>
        </div>
        <div className="result-actions-row">
          {review && (
            <>
              <Link className="btn-result-action btn-review" to={asgPath.answers(a.id)}>👁️ View Answers</Link>{' '}
            </>
          )}
          <Link className="btn-result-action btn-back-quizzes" to={asgPath.history}>My Assignments ▶</Link>
        </div>
      </div>
    </div>
  );
}

function Stat({ tone, icon, label, n }: { tone: string; icon: string; label: string; n: number }) {
  return (
    <div className={`result-stat-item item-${tone}`}>
      <div className="stat-left">
        <img src={img(icon)} className="pill-icon-inline" alt="" />
        <span className="stat-name">{label}</span>
      </div>
      <span className="stat-number">{n}</span>
    </div>
  );
}
