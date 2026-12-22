import { Link, useParams } from 'react-router-dom';
import { useMyAssignments, useSubjects, type Assignment, type AssignmentStatus } from '@als/api-client';
import { img } from '../../assets';
import { quizSubjectArt } from '../../theme/art';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { useSession } from '@/app/session';
import { dueLabel, formatDate } from '@/modules/student/common/format';
import { AsgCrumbs, asgPath, CLAY, scoreBadge, STATUS_TEXT } from './common';

/* ---------------------------------------------------------------- screen 1: hub */
export function AssignmentHub() {
  const q = useMyAssignments();
  const count = (s: AssignmentStatus) => q.data?.filter((a) => a.status === s).length;
  const todo = count('todo');
  const cards: { to: string; n?: number; tone?: string; icon: string; title: string; desc: string }[] = [
    { to: asgPath.status('todo'), n: todo, tone: 'count-red', icon: 'icons/asg-mode-new.webp', title: 'To Do', desc: todo === undefined ? '…' : todo === 1 ? '1 task waiting for you' : `${todo} tasks waiting for you` },
    { to: asgPath.status('submitted'), n: count('submitted'), tone: 'count-orange', icon: 'icons/asg-mode-inprogress.webp', title: 'Submitted', desc: 'Waiting for your teacher' },
    { to: asgPath.history, n: count('graded'), tone: 'count-green', icon: 'icons/asg-mode-completed.webp', title: 'Graded', desc: 'See your marks and feedback' },
    { to: asgPath.subjects, icon: 'icons/ach-clipboard-purple.webp', title: 'By Subject', desc: 'Browse assignments by subject' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen1" data-asg-screen="1">
      <div className="qz-card qz-dashboard hub-card">
        <div className="qz-dash-head">
          <h1 className="als-visually-hidden">Assignments</h1>
          <img src={img('signs/assignments-sign.webp')} alt="" className="qz-wood-sign" />
          <p className="qz-tagline">Complete Tasks, Practice More, and Show Your Learning!</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : (
            <div className="qz-mode-grid">
              {cards.map((c) => (
                <Link key={c.title} to={c.to} className="qz-mode-card">
                  {c.tone && c.n !== undefined && c.n > 0 && <span className={`hub-count ${c.tone}`} aria-label={`${c.n} items`}>{c.n}</span>}{' '}
                  <img src={img(c.icon)} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">{c.title}</span>{' '}
                  <span className="qz-mode-desc">{c.desc}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 2: subjects */
export function AssignmentSubjects() {
  const subjects = useSubjects();
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen2" data-asg-screen="2">
      <AsgCrumbs items={[{ label: 'Assignments', to: asgPath.hub }, { label: 'Choose Subject' }]} />
      <div className="view-dashboard-card">
        <h1 className="section-title-bold">Select a Subject</h1>
        {subjects.isError ? (
          <ErrorState error={subjects.error} onRetry={() => subjects.refetch()} />
        ) : !subjects.data ? (
          <Skeleton rows={3} />
        ) : subjects.data.length === 0 ? (
          <EmptyState title="No subjects yet" body="Your teacher hasn't added any subjects for your class yet." />
        ) : (
          <div className="quiz-subjects-grid">
            {subjects.data.map((s) => (
              <Link key={s.id} to={asgPath.subject(s.id)} className={`quiz-subject-card clay-${CLAY[s.theme] ?? 'purple'}`}>
                <div className="quiz-subj-icon-box">
                  <img src={img(quizSubjectArt(s.theme))} alt="" className="subj-img-3d" />
                </div>
                <span className="quiz-subj-name">{s.displayName}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 3: list (by subject or by status) */
const PLANK: Record<AssignmentStatus, { row: string; badge: string }> = {
  graded: { row: 'plank-completed', badge: 'mylearning-syllabus/play-btn-green.webp' },
  submitted: { row: 'plank-completed', badge: 'mylearning-syllabus/play-btn-green.webp' },
  todo: { row: 'plank-active', badge: 'mylearning-syllabus/play-btn-orange.webp' },
};

function StatusPill({ a }: { a: Assignment }) {
  if (a.status === 'graded') return <span className="plank-status-pill pill-completed">✓ {a.marks} / {a.maxMarks}</span>;
  if (a.status === 'submitted') return <span className="plank-status-pill pill-completed">⏳ In Review</span>;
  const due = dueLabel(a.dueAt);
  return (
    <>
      <span className={`als-asg-due${due.urgent ? ' is-urgent' : ''}`}>{due.text}</span>{' '}
      <span className="plank-btn-continue">New ▶</span>
    </>
  );
}

export function AssignmentList() {
  const { subjectId, status } = useParams();
  const className = useSession((s) => s.me?.user.className) ?? '';
  const subjects = useSubjects();
  const q = useMyAssignments();
  const subject = subjects.data?.find((s) => s.id === subjectId);
  const st = (['todo', 'submitted', 'graded'] as const).find((s) => s === status);
  const list = (q.data ?? [])
    .filter((a) => (subjectId ? a.subjectId === subjectId : a.status === st))
    .sort((a, b) => (a.status === 'todo' ? 0 : 1) - (b.status === 'todo' ? 0 : 1) || a.dueAt.localeCompare(b.dueAt));
  const title = subjectId ? (subject?.displayName ?? '…') : st ? STATUS_TEXT[st] : 'Assignments';
  const done = list.filter((a) => a.status !== 'todo').length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;

  return (
    <div className="flow-screen-panel active-screen" id="asgScreen3" data-asg-screen="3">
      <AsgCrumbs items={[{ label: 'Assignments', to: asgPath.hub }, ...(subjectId ? [{ label: 'Choose Subject', to: asgPath.subjects }] : []), { label: title }]} />
      <h1 className="als-visually-hidden">{`${title} assignments`}</h1>
      <div className="syllabus-header-bar">
        <div className="class-dropdown-pill">
          <span>{subjectId ? `${subject?.name ?? '…'} - ${className}` : `${title} - ${className}`}</span>
        </div>
        <div className="chapter-overall-progress" role="progressbar" aria-label="Handed in" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span className="progress-lbl">Handed in:</span> <span className="progress-pct">{pct}%</span>
          <div className="chapter-progress-track">
            <div className="chapter-progress-fill" style={{ width: `${pct}%` }}></div>
          </div>
        </div>
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <Skeleton rows={4} />
      ) : list.length === 0 ? (
        <EmptyState
          title={st === 'todo' ? 'Nothing to do!' : 'No assignments here'}
          body={st === 'todo' ? 'You have handed in everything. 🎉' : 'When your teacher sets work, it will show up here.'}
          action={<Link className="qz-btn" to={asgPath.hub}>Back to Assignments</Link>}
        />
      ) : (
        <div className="wooden-ladder-signboard-wrapper">
          <div className="ladder-hanging-rope ladder-rope-left"></div>
          <div className="ladder-hanging-rope ladder-rope-right"></div>
          <ol className="wooden-ladder-planks-stack als-unstyled-list">
            {list.map((a) => (
              <li key={a.id} className={`wooden-plank-row ${PLANK[a.status].row}`}>
                <Link className="als-plank-hit" to={asgPath.detail(a.id)} aria-label={`${a.title} — ${STATUS_TEXT[a.status]}${a.status === 'graded' ? `, ${a.marks} out of ${a.maxMarks}` : a.status === 'todo' ? `, due ${formatDate(a.dueAt)}` : ''}`} />
                <div className="plank-left-group">
                  <img src={img(PLANK[a.status].badge)} alt="" className="plank-play-badge" />{' '}
                  <span className="plank-chapter-num">{a.subjectName}</span> <span className="plank-divider-bar" aria-hidden="true">|</span>{' '}
                  <span className="plank-chapter-name">{a.title}</span>
                </div>
                <div className="plank-right-group" aria-hidden="true">
                  <StatusPill a={a} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- screen 9: my assignments */
export function AssignmentHistory() {
  const q = useMyAssignments();
  const rows = (q.data ?? []).filter((a) => a.status !== 'todo').sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  return (
    <div className="flow-screen-panel active-screen" id="asgScreen9" data-asg-screen="9">
      <AsgCrumbs items={[{ label: 'Assignments', to: asgPath.hub }, { label: 'My Assignments' }]} />
      <div className="quiz-results-history-stage-card">
        <div className="results-wood-title-wrap asg-wood-banner-wrap">
          <img src={img('assignment/glossy-cartoon-wooden-signboard-with-green-leaves.webp')} alt="" className="asg-wood-banner-img" />{' '}
          <h1 className="asg-wood-banner-text">My Assignments</h1>
        </div>
        <div className="results-table-card">
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.data ? (
            <Skeleton rows={4} />
          ) : rows.length === 0 ? (
            <EmptyState title="Nothing handed in yet" body="Work you hand in will show up here with your marks." />
          ) : (
            <table className="quiz-history-table">
              <thead>
                <tr>
                  <th scope="col">Assignment</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Score</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="quiz-name-cell">{a.title}</td>
                    <td>{a.subjectName}</td>
                    <td>{a.status === 'graded' && a.marks !== null ? <span className={`score-pill-badge ${scoreBadge(a.marks, a.maxMarks)}`}>{a.marks} / {a.maxMarks}</span> : '—'}</td>
                    <td>
                      {a.status === 'graded' ? (
                        <span className="ch-status-pill pill-completed">Graded</span>
                      ) : (
                        <span className="review-status-capsule status-inline">In Review</span>
                      )}
                    </td>
                    <td className="date-cell">{a.submittedAt ? formatDate(a.submittedAt) : ''}</td>
                    <td>
                      <Link className="btn-history-view" to={asgPath.detail(a.id)} aria-label={`View ${a.title}`}>View ▶</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
