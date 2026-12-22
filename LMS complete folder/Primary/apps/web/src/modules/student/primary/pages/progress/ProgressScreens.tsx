import { Fragment, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useProgress, useProgressReport, type Progress, type ProgressActivityKind, type ReportPeriod } from '@als/api-client';
import { img } from '../../assets';
import { subjectArt, subjectClass } from '../../theme/art';
import { EmptyState, ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { triggerConfetti } from '../../fx/confetti';
import { P } from '../../paths';
import { relativeDayTime } from '@/modules/student/common/format';
import { lumiPath } from '../ask-lumi/common';

const R = P.progress;
export const progPath = {
  hub: R,
  overall: `${R}/overall`,
  subjects: `${R}/subjects`,
  subject: (id: string) => `${R}/subjects/${encodeURIComponent(id)}`,
  report: (period: ReportPeriod = 'weekly') => `${R}/report${period === 'weekly' ? '' : `?period=${period}`}`,
  streak: `${R}/streak`,
  activity: `${R}/activity`,
  insights: `${R}/insights`,
  milestone: `${R}/milestone`,
};

function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  const all = [{ label: 'Progress', to: progPath.hub }, ...items];
  return (
    <nav className="flow-breadcrumbs-bar" aria-label="Breadcrumb">
      {all.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="bc-sep" aria-hidden="true">{'>'}</span>}
          {c.to && i < all.length - 1 ? (
            <Link className="bc-link" to={c.to}>{c.label}</Link>
          ) : (
            <span className="bc-curr" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

/** Loads /api/progress/me once for the screens that need it, with the shared loading and error states. */
function WithProgress({ children }: { children: (p: Progress) => React.ReactNode }) {
  const q = useProgress();
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} label="Loading your progress…" />;
  return <>{children(q.data)}</>;
}

const pct = (n: number) => `${Math.round(n)}%`;
const frac = (done: number, total: number) => `${done} / ${total}`;

/** The demo's donut: r=40, so the ring is 251.2 long. */
function Donut({ percent, label = 'Completed' }: { percent: number; label?: string }) {
  const C = 251.2;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="donut-chart-container">
      <div className="donut-ring-wrap" role="img" aria-label={`${pct(p)} ${label.toLowerCase()}`}>
        <svg className="donut-svg" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="40" className="donut-bg-circle"></circle>
          <circle cx="50" cy="50" r="40" className="donut-fill-circle" strokeDasharray={C} strokeDashoffset={(C * (1 - p / 100)).toFixed(1)}></circle>
        </svg>
        <div className="donut-center-text" aria-hidden="true">
          <span className="donut-number">{pct(p)}</span> <span className="donut-label">{label}</span>
        </div>
      </div>
    </div>
  );
}

function StatBox({ ico, name, value }: { ico: string; name: string; value: string }) {
  return (
    <div className="summary-stat-box">
      <span className="stat-ico" aria-hidden="true">{ico}</span>
      <span className="stat-name">{name}</span>
      <span className="stat-val-bold">{value}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 1: hub */
export function ProgressHub() {
  const cards = [
    { to: progPath.overall, icon: 'icons/stat-chart-3d.webp', title: 'Overall Progress', desc: 'Total syllabus completion' },
    { to: progPath.subjects, icon: 'icons/explore-subjects-book.webp', title: 'Subject Progress', desc: 'Subject breakdown' },
    { to: progPath.report(), icon: 'icons/ach-document.webp', title: 'Performance Reports', desc: 'Scores & analytics' },
    { to: progPath.streak, icon: 'icons/stat-flame-3d.webp', title: 'Learning Streak', desc: 'Daily study habit' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="progScreen1">
      <div className="qz-card qz-dashboard hub-card">
        <div className="qz-dash-head">
          <h1 className="als-visually-hidden">My Progress</h1>
          <img src={img('signs/progress-sign.webp')} alt="" className="qz-wood-sign" />
          <p className="qz-tagline">Track your learning, performance, and overall growth!</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
          <div className="qz-mode-grid">
            {cards.map((c) => (
              <Link key={c.title} to={c.to} className="qz-mode-card">
                <img src={img(c.icon)} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">{c.title}</span>{' '}
                <span className="qz-mode-desc">{c.desc}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="av-dash-links">
          <Link className="qz-btn qz-btn-white" to={progPath.activity}>📋 My Learning Activity</Link>{' '}
          <Link className="qz-btn qz-btn-white" to={progPath.insights}>💡 Learning Insights</Link>{' '}
          <Link className="qz-btn qz-btn-white" to={P.portfolio}>🗂️ My Portfolio</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 2: overall */
export function ProgressOverall() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen2">
      <Crumbs items={[{ label: 'Overall Progress' }]} />
      <WithProgress>
        {(p) => (
          <div className="view-dashboard-card">
            <h1 className="section-title-bold">Overall Progress</h1>
            <div className="summary-split-layout">
              <Donut percent={p.overallPercent} />
              <div className="summary-stats-column">
                <StatBox ico="📖" name="Chapters Completed" value={frac(p.chapters.done, p.chapters.total)} />
                <StatBox ico="🎯" name="Quizzes Completed" value={frac(p.quizzes.done, p.quizzes.total)} />
                <StatBox ico="📝" name="Assignments Completed" value={frac(p.assignments.done, p.assignments.total)} />
                <StatBox ico="📹" name="Live Classes Attended" value={frac(p.liveClasses.done, p.liveClasses.total)} />
              </div>
            </div>
            {p.milestone && (
              <p className="als-prog-milestone-link">
                <Link className="qz-btn qz-btn-white" to={progPath.milestone}>🎉 You reached the {p.milestone.percent}% milestone!</Link>
              </p>
            )}
          </div>
        )}
      </WithProgress>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 3: subjects */
export function ProgressSubjects() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen3">
      <Crumbs items={[{ label: 'Subject Progress' }]} />
      <WithProgress>
        {(p) => (
          <div className="view-dashboard-card">
            <h1 className="section-title-bold">Subject Progress</h1>
            {p.subjects.length === 0 ? (
              <EmptyState title="No subjects yet" body="Your teacher has not added any subjects for your class yet." />
            ) : (
              <ul className="subjects-progress-bars-stack als-unstyled-list">
                {p.subjects.map((s) => (
                  <li key={s.subjectId}>
                    <Link className="subj-prog-row" to={progPath.subject(s.subjectId)} aria-label={`${s.name}: ${pct(s.percent)}, ${s.chaptersDone} of ${s.chaptersTotal} chapters`}>
                      <div className="subj-prog-label">
                        <img src={img(subjectArt(s.theme))} alt="" className="subject-progress-icon" />
                        <span className="subj-title">{s.name}</span>
                      </div>
                      <div className="subj-prog-bar-wrap">
                        <div className={`subj-bar-fill bar-${subjectClass(s.theme)}`} style={{ width: pct(s.percent) }}></div>
                      </div>
                      <span className="subj-prog-pct">{pct(s.percent)}</span> <span className="subj-prog-frac">{frac(s.chaptersDone, s.chaptersTotal)}</span>{' '}
                      <span className="subj-row-arrow" aria-hidden="true">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </WithProgress>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 4: one subject */
const SUBJECT_MARK: Record<string, string> = { maths: 'π', english: 'Aa', science: '🔬', evs: '🌱', tamil: 'அ', art: '🎨' };

export function ProgressSubject() {
  const { subjectId = '' } = useParams();
  return (
    <WithProgress>
      {(p) => {
        const s = p.subjects.find((x) => x.subjectId === subjectId);
        return (
          <div className="flow-screen-panel active-screen" id="progScreen4">
            <Crumbs items={[{ label: 'Subject Progress', to: progPath.subjects }, { label: s?.name ?? 'Subject' }]} />
            {!s ? (
              <MessageCard
                title="Subject not found"
                body="This subject is not part of your class."
                action={<Link className="qz-btn qz-btn-green" to={progPath.subjects}>See my subjects</Link>}
              />
            ) : (
              <div className="view-dashboard-card">
                <h1 className="quiz-class-badge-pill">
                  <span className="badge-star-icon" aria-hidden="true">{SUBJECT_MARK[s.theme] ?? '★'}</span>
                  <span className="badge-title-text">{s.name} – Progress</span>
                </h1>
                <div className="summary-split-layout">
                  <Donut percent={s.percent} />
                  <div className="summary-stats-column">
                    <StatBox ico="✅" name="Chapters Completed" value={frac(s.chaptersDone, s.chaptersTotal)} />
                    <StatBox ico="⭐" name="Average Quiz Score" value={s.avgQuizScore === null ? 'No quizzes yet' : `${s.avgQuizScore} / ${s.avgQuizOutOf}`} />
                    <StatBox ico="📝" name="Assignments Completed" value={frac(s.assignmentsDone, s.assignmentsTotal)} />
                    <StatBox ico="📹" name="Live Classes Attended" value={frac(s.liveAttended, s.liveTotal)} />
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </WithProgress>
  );
}

/* ---------------------------------------------------------------- screen 5: performance report */
const PERIODS: [ReportPeriod, string, string][] = [
  ['weekly', 'Weekly', 'Week'],
  ['monthly', 'Monthly', 'Month'],
  ['term', 'Term', 'Term'],
];
const BAR_TONE: Record<string, string> = { maths: 'bar-purple', english: 'bar-orange', science: 'bar-cyan', evs: 'bar-green', tamil: 'bar-yellow', art: 'bar-pink' };

export function ProgressReportScreen() {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get('period');
  const period: ReportPeriod = raw === 'monthly' || raw === 'term' ? raw : 'weekly';
  const q = useProgressReport(period);
  const unit = PERIODS.find(([k]) => k === period)![2];
  const r = q.data;
  const shown = r?.subjectScores.filter((s): s is typeof s & { percent: number } => s.percent !== null) ?? [];
  return (
    <div className="flow-screen-panel active-screen" id="progScreen5">
      <Crumbs items={[{ label: 'Performance Report' }]} />
      <div className="view-dashboard-card">
        <h1 className="section-title-bold">Performance Report</h1>
        <div className="report-period-pill-bar" role="group" aria-label="Report period">
          {PERIODS.map(([k, label]) => (
            <Fragment key={k}>
              <button
                type="button"
                className={`period-pill${k === period ? ' active-period' : ''}`}
                aria-pressed={k === period}
                onClick={() => setSp(k === 'weekly' ? {} : { period: k }, { replace: true })}
              >
                {label}
              </button>{' '}
            </Fragment>
          ))}
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !r ? (
          <Skeleton rows={3} label="Loading your report…" />
        ) : shown.length === 0 ? (
          <EmptyState title="Nothing marked yet" body={`Finish a quiz or hand in an assignment this ${unit.toLowerCase()} to see your scores here.`} />
        ) : (
          <div className="perf-report-body" aria-busy={q.isFetching && q.isPlaceholderData}>
            <div className="barchart-card">
              <h2 className="chart-header-title">Subject Wise Score (%)</h2>
              <ul className="barchart-bars-row als-unstyled-list">
                {shown.map((s) => (
                  <li key={s.subjectId} className="bar-col">
                    <span className="bar-top-val">{pct(s.percent)}</span>
                    <div className="bar-stick-track" aria-hidden="true">
                      <div className={`bar-stick ${BAR_TONE[s.theme] ?? 'bar-purple'}`} style={{ height: pct(s.percent) }}></div>
                    </div>
                    <span className="bar-sub-label">{s.name}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="overall-score-card">
              <span className="score-card-sub">Overall Score</span>
              <div className="overall-score-star-wrap">
                <span className="star-gold" aria-hidden="true">⭐</span>
                <p className="overall-score-number">{r.overallScore === null ? '–' : pct(r.overallScore)}</p>
              </div>
              {r.changeVsLastPeriod !== null && (
                <div className={`score-gain-pill${r.changeVsLastPeriod < 0 ? ' als-score-down' : ''}`}>
                  {r.changeVsLastPeriod < 0 ? '▼' : '▲'} {r.changeVsLastPeriod < 0 ? '' : '+'}
                  {r.changeVsLastPeriod}% vs Last {unit}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 6: streak */
export function ProgressStreak() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen6">
      <Crumbs items={[{ label: 'Learning Streak' }]} />
      <WithProgress>
        {(p) => {
          const doneCount = p.streak.todayChecklist.filter((c) => c.done).length;
          return (
            <div className="view-dashboard-card streak-display-card">
              <h1 className="section-title-bold">My Learning Streak</h1>
              <div className="streak-body-split">
                <div className="streak-calendar-badge">
                  <div className="cal-badge-flame" aria-hidden="true">🔥</div>
                  <p className="streak-giant-days">{p.streak.days}</p>
                  <span className="streak-giant-label">{p.streak.days === 1 ? 'Day Streak!' : 'Days Streak!'}</span>
                </div>
                <div className="streak-checklist-col">
                  <h2 className="als-visually-hidden">Today</h2>
                  <ul className="als-unstyled-list als-streak-list">
                    {p.streak.todayChecklist.map((c) => (
                      <li key={c.kind} className={`streak-check-item${c.done ? '' : ' als-check-todo'}`}>
                        <span className="check-circ" aria-hidden="true">{c.done ? '✓' : ''}</span>
                        <span>{c.label}</span>
                        <span className="als-visually-hidden">{c.done ? ' – done today' : ' – not yet today'}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="streak-congrats-capsule">
                    {p.streak.days === 0
                      ? '🌱 Learn something today to start a new streak!'
                      : doneCount === 0
                        ? '⏰ Learn something today to keep your streak going!'
                        : "🏆 Keep it up! You're learning consistently!"}
                  </div>
                </div>
              </div>
              <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
            </div>
          );
        }}
      </WithProgress>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 7: activity */
const ACT_BADGE: Record<ProgressActivityKind, [string, string]> = {
  lesson: ['bg-green-glow', '✓'],
  live: ['bg-purple-glow', '▶'],
  assignment: ['bg-gold-glow', '📝'],
  quiz: ['bg-orange-glow', '💡'],
  exam: ['bg-purple-glow', '🏁'],
};

export function ProgressActivity() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen7">
      <Crumbs items={[{ label: 'My Learning Activity' }]} />
      <WithProgress>
        {(p) => (
          <div className="view-dashboard-card">
            <h1 className="section-title-bold">My Learning Activity</h1>
            {p.activity.length === 0 ? (
              <EmptyState
                title="Nothing here yet"
                body="When you finish a lesson, quiz or assignment, it will show up here."
                action={<Link className="qz-btn qz-btn-green" to={P.learning}>Start learning</Link>}
              />
            ) : (
              <ol className="activity-timeline-list als-unstyled-list">
                {p.activity.map((a) => {
                  const [tone, mark] = ACT_BADGE[a.kind];
                  return (
                    <li key={a.id} className="timeline-row">
                      <div className={`timeline-left-badge ${tone}`} aria-hidden="true">{mark}</div>
                      <div className="timeline-info">
                        <span className="timeline-title">{a.title}</span>
                      </div>
                      <time className="timeline-time" dateTime={a.at}>{relativeDayTime(a.at, new Date(), true)}</time>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </WithProgress>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 8: insights */
export function ProgressInsights() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen8">
      <Crumbs items={[{ label: 'Learning Insights' }]} />
      <WithProgress>
        {(p) => (
          <div className="view-dashboard-card insights-card-wrap">
            <h1 className="section-title-bold">Learning Insights</h1>
            <div className="insights-body-layout">
              <div className="insights-bulb-circle" aria-hidden="true">
                <span className="bulb-giant">💡</span>
              </div>
              <div className="insights-list-col">
                <ul className="als-unstyled-list als-insight-list">
                  {p.insights.map((i, n) => (
                    <li key={n} className={`insight-row-item als-insight-${i.tone}`}>
                      {i.tone === 'improve' ? <span className="alert-circ" aria-hidden="true">⚠️</span> : <span className="check-circ" aria-hidden="true">✓</span>}
                      <span>{i.text}</span>
                    </li>
                  ))}
                </ul>
                <Link className="btn-start-quiz-orange btn-study-plan-glow" to={lumiPath.plan}>🎯 Get Study Plan ▶</Link>
              </div>
            </div>
            <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
          </div>
        )}
      </WithProgress>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 9: milestone */
function Celebrate() {
  useEffect(() => {
    playSound('celebration');
    triggerConfetti(window.innerWidth / 2, window.innerHeight / 2 - 50);
  }, []);
  return null;
}

export function ProgressMilestone() {
  return (
    <div className="flow-screen-panel active-screen" id="progScreen9">
      <WithProgress>
        {(p) =>
          !p.milestone ? (
            <MessageCard
              title="Your first milestone is coming!"
              body="Finish a quarter of your learning to reach your first milestone."
              action={<Link className="qz-btn qz-btn-green" to={P.learning}>Continue Learning ▶</Link>}
            />
          ) : (
            <div className="view-dashboard-card milestone-celebration-card">
              <Celebrate />
              <div className="result-trophy-banner-wrap">
                <img src={img('icons/ach-trophy.webp')} alt="" className="trophy-completed-img" />
              </div>
              <div className="chapter-completed-ribbon-wrap">
                <div className="celebration-ribbon-body">
                  <span className="ribbon-text">Milestone Achieved!</span>
                </div>
              </div>
              <h1 className="milestone-headline">You have completed {p.milestone.percent}% of your learning! 🎉</h1>
              <Link className="btn-start-quiz-green-giant" to={P.learning}>Continue Learning ▶</Link>{' '}
              <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-cheer-corner" />
            </div>
          )
        }
      </WithProgress>
    </div>
  );
}
