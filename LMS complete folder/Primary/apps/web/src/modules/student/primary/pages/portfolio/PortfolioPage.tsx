import { Link, useSearchParams } from 'react-router-dom';
import { usePortfolio, type Portfolio } from '@als/api-client';
import { useSession } from '@/app/session';
import { img } from '../../assets';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { P } from '../../paths';
import { formatDate } from '@/modules/student/common/format';

type Tab = 'lessons' | 'work' | 'certificates';
const TABS: [Tab, string][] = [
  ['lessons', '📖 Lessons'],
  ['work', '📝 Assignments'],
  ['certificates', '🎓 Certificates'],
];

/** Groups items by the class they were done in, newest class first. */
function byGrade<T extends { grade: number }>(items: T[]): [number, T[]][] {
  const m = new Map<number, T[]>();
  for (const i of items) m.set(i.grade, [...(m.get(i.grade) ?? []), i]);
  return [...m.entries()].sort((a, b) => b[0] - a[0]);
}

/** /student/primary/portfolio: everything finished so far, read-only, grouped by class. */
export default function PortfolioPage() {
  const q = usePortfolio();
  const grade = useSession((s) => s.me?.enrolledGrade);
  const [sp, setSp] = useSearchParams();
  const raw = sp.get('tab');
  const tab: Tab = raw === 'work' || raw === 'certificates' ? raw : 'lessons';
  return (
    <section className="app-view active" id="view-portfolio">
      <nav className="flow-breadcrumbs-bar" aria-label="Breadcrumb">
        <Link className="bc-link" to={P.progress}>Progress</Link>
        <span className="bc-sep" aria-hidden="true">{'>'}</span>
        <span className="bc-curr" aria-current="page">My Portfolio</span>
      </nav>
      <div className="view-dashboard-card als-portfolio-card">
        <div className="als-notif-head">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="als-notif-fox" />
          <div>
            <h1 className="section-title-bold">My Portfolio</h1>
            <p className="als-notif-sub">All the work you have finished, in every class.</p>
          </div>
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={4} label="Loading your portfolio…" />
        ) : (
          <>
            <div className="summary-stats-column als-portfolio-stats">
              <div className="summary-stat-box"><span className="stat-ico" aria-hidden="true">📖</span><span className="stat-name">Lessons finished</span><span className="stat-val-bold">{q.data.completedLessons.length}</span></div>
              <div className="summary-stat-box"><span className="stat-ico" aria-hidden="true">📝</span><span className="stat-name">Assignments handed in</span><span className="stat-val-bold">{q.data.submissions.length}</span></div>
              <div className="summary-stat-box"><span className="stat-ico" aria-hidden="true">🎓</span><span className="stat-name">Certificates</span><span className="stat-val-bold">{q.data.certificates.length}</span></div>
            </div>
            <div className="report-period-pill-bar" role="tablist" aria-label="Portfolio sections">
              {TABS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  id={`pf-tab-${k}`}
                  aria-selected={tab === k}
                  aria-controls="pf-panel"
                  className={`period-pill${tab === k ? ' active-period' : ''}`}
                  onClick={() => setSp(k === 'lessons' ? {} : { tab: k }, { replace: true })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div id="pf-panel" role="tabpanel" aria-labelledby={`pf-tab-${tab}`}>
              <PortfolioPanel data={q.data} tab={tab} currentGrade={grade ?? null} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function PortfolioPanel({ data, tab, currentGrade }: { data: Portfolio; tab: Tab; currentGrade: number | null }) {
  const classLabel = (g: number) => (g === currentGrade ? `Class ${g} (this year)` : `Class ${g}`);
  if (tab === 'certificates') {
    if (!data.certificates.length) return <EmptyState title="No certificates yet" body="Finish chapters and quizzes to earn your first certificate." />;
    return (
      <ul className="als-unstyled-list activity-timeline-list">
        {data.certificates.map((c) => (
          <li key={c.id} className="timeline-row">
            <div className="timeline-left-badge bg-gold-glow" aria-hidden="true">🎓</div>
            <div className="timeline-info">
              <span className="timeline-title">{c.title}</span>
              <span className="als-notif-body">{c.detail}</span>
            </div>
            <time className="timeline-time" dateTime={c.issuedAt}>{formatDate(c.issuedAt)}</time>
            <Link className="qz-btn qz-btn-white" to={`${P.achievements}/certificates`}>View</Link>
          </li>
        ))}
      </ul>
    );
  }
  if (tab === 'work') {
    if (!data.submissions.length) return <EmptyState title="Nothing handed in yet" body="Assignments you hand in will be kept here." />;
    return (
      <>
        {byGrade(data.submissions).map(([g, items]) => (
          <section key={g} aria-label={classLabel(g)} className="als-portfolio-group">
            <h2 className="chart-header-title">{classLabel(g)}</h2>
            <ul className="als-unstyled-list activity-timeline-list">
              {[...items].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).map((s) => (
                <li key={s.id} className="timeline-row">
                  <div className="timeline-left-badge bg-gold-glow" aria-hidden="true">📝</div>
                  <div className="timeline-info">
                    {g === currentGrade ? (
                      <Link className="timeline-title als-plain-link" to={P.assignment(s.assignmentId)}>{s.title}</Link>
                    ) : (
                      <span className="timeline-title">{s.title}</span>
                    )}
                    <span className="als-notif-body">{s.subjectName}</span>
                  </div>
                  <span className={`als-pf-mark${s.status === 'graded' ? '' : ' pending'}`}>
                    {s.status === 'graded' && s.marks !== null ? `${s.marks} / ${s.maxMarks}` : 'In review'}
                  </span>
                  <time className="timeline-time" dateTime={s.submittedAt}>{formatDate(s.submittedAt)}</time>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>
    );
  }
  if (!data.completedLessons.length)
    return <EmptyState title="No lessons finished yet" body="Finish a lesson in My Learning and it will be kept here." action={<Link className="qz-btn qz-btn-green" to={P.learning}>Start learning</Link>} />;
  return (
    <>
      {byGrade(data.completedLessons).map(([g, items]) => (
        <section key={g} aria-label={classLabel(g)} className="als-portfolio-group">
          <h2 className="chart-header-title">{classLabel(g)}</h2>
          <ul className="als-unstyled-list activity-timeline-list">
            {[...items].sort((a, b) => b.completedAt.localeCompare(a.completedAt)).map((l) => (
              <li key={`${l.lessonId}-${l.completedAt}`} className="timeline-row">
                <div className="timeline-left-badge bg-green-glow" aria-hidden="true">✓</div>
                <div className="timeline-info">
                  <span className="timeline-title">{l.title}</span>
                  <span className="als-notif-body">{l.subjectName}</span>
                </div>
                <time className="timeline-time" dateTime={l.completedAt}>{formatDate(l.completedAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
