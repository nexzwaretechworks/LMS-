import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { useSubjects, useSummary, type Summary } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { STEP_LABEL, subjectArt, subjectClass } from '../../theme/art';
import { JourneyIslands, JourneyMeter } from '../../components/JourneyIslands';
import { ErrorState, Skeleton } from '../../components/QueryState';
import { JoinLiveButton } from '../../components/JoinLiveButton';
import { dueLabel, formatNumber, relativeDayTime } from '@/modules/student/common/format';
import { playSound } from '../../fx/sound';

const STEP_ROUTE = { theory: 'theory', video: 'video', game: 'game', challenge: 'challenge' } as const;

function StatsRibbon({ s }: { s: Summary }) {
  const stats = [
    { icon: 'icons/stat-star-3d.webp', alt: 'Stars', num: formatNumber(s.stars), txt: 'Total Stars' },
    { icon: 'icons/stat-flame-3d.webp', alt: 'Streak', num: `${s.streakDays} ${s.streakDays === 1 ? 'Day' : 'Days'}`, txt: 'Streak' },
    { icon: 'icons/stat-crown-3d.webp', alt: 'Badges', num: String(s.badgesEarned), txt: 'Badges' },
    { icon: 'icons/stat-chart-3d.webp', alt: 'Progress', num: `${Math.round(s.overallProgress)}%`, txt: 'Overall Progress' },
  ];
  return (
    <div className="stats-capsule-bar">
      {stats.map((st, i) => (
        <Fragment key={st.txt}>
          {i > 0 && <div className="stat-sep" aria-hidden="true"></div>}
          <div className="stat-unit">
            <img src={img(st.icon)} alt="" className="stat-unit-icon" />
            <div className="stat-unit-info">
              <span className="stat-num">{st.num}</span>{' '}
              <span className="stat-txt">{st.txt}</span>
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

function TodayPlan({ plan }: { plan: NonNullable<Summary['todayPlan']> }) {
  return (
    <section className="scroll-banner-wrapper" aria-labelledby="today-plan-h">
      <img src={img('illustrations/parchment-scroll.webp')} alt="" className="parchment-bg-image" />
      <div className="scroll-inner-content">
        <div className="scroll-header-bar">
          <div className="scroll-title-badge">
            <img src={img('icons/target-dart.webp')} alt="" className="target-dart-icon" />
            <h2 id="today-plan-h">Today's Learning Plan</h2>
          </div>
          <JourneyMeter j={plan} />
        </div>
        <JourneyIslands journey={plan} variant="home" />
      </div>
    </section>
  );
}

function SubjectsRow() {
  const subjects = useSubjects();
  return (
    <section className="subjects-section-card" aria-labelledby="explore-h">
      <div className="subjects-header-row">
        <img src={img('icons/explore-subjects-book.webp')} alt="" className="subjects-title-icon" />
        <h2 id="explore-h">Explore Your Subjects</h2>
      </div>
      {subjects.isError ? (
        <ErrorState error={subjects.error} onRetry={() => subjects.refetch()} />
      ) : (
        <div className="subjects-grid-row">
          {(subjects.data ?? []).map((s) => (
              <Link key={s.id} to={P.subject(s.id)} className={`subject-card-box card-${subjectClass(s.theme)}`} onClick={() => playSound('pop')}>
                <div className="subject-card-icon">
                  <img src={img(subjectArt(s.theme))} alt="" />
                </div>
                <span className="subject-card-title" lang={s.displayName !== s.name ? 'und' : undefined}>
                  {s.displayName}
                </span>
                {s.displayName !== s.name && <span className="als-visually-hidden"> ({s.name})</span>}
              </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function LiveWidget({ live }: { live: Summary['todayLiveClass'] }) {
  return (
    <section className="tri-widget-card card-live-class" aria-labelledby="next-live-h">
      <div className="widget-header">
        <div className="widget-title-area">
          <img src={img('icons/icon-live-clock.webp')} alt="" className="widget-head-icon" />
          <h3 id="next-live-h">Next Live Class</h3>
        </div>
        {live && <span className="live-pill-tag">{live.status === 'live' ? '● LIVE NOW' : '▶ LIVE'}</span>}
      </div>
      {live ? (
        <div className="live-class-content">
          <div className="teacher-pic-wrap">
            <img src={img('characters/teacher-card.webp')} alt="" />
          </div>
          <div className="live-class-details">
            <h4>{live.title}</h4>
            <p className="live-date">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>{' '}
              <span>{relativeDayTime(live.startsAt)}</span>
            </p>
            <JoinLiveButton sessionId={live.id} className="join-class-btn-pill">
              <span>Join Class</span> <span className="btn-arrow" aria-hidden="true">→</span>
            </JoinLiveButton>
          </div>
        </div>
      ) : (
        <p className="als-widget-empty">No live class today. <Link to={P.live}>See the schedule</Link></p>
      )}
    </section>
  );
}

function DueWidget({ due }: { due: Summary['dueWork'] }) {
  const pending = due.filter((d) => d.kind === 'assignment');
  return (
    <section className="tri-widget-card card-assignments" aria-labelledby="due-h">
      <div className="widget-header">
        <div className="widget-title-area">
          <img src={img('icons/icon-asg-clipboard.webp')} alt="" className="widget-head-icon" />
          <h3 id="due-h">Pending Assignments</h3>
        </div>
        <span className="badge-asg-count" aria-label={`${pending.length} pending`}>{pending.length}</span>
      </div>
      {pending.length === 0 ? (
        <p className="als-widget-empty">All done! 🎉</p>
      ) : (
        <div className="assignments-vertical-list" role="list">
          {pending.slice(0, 2).map((d) => {
            const label = dueLabel(d.dueAt);
            return (
              <div key={d.id} role="listitem">
                <Link to={P.assignment(d.id)} className="asg-row-box">
                  <div className="asg-left-info">
                    <div className="asg-mini-icon">
                      <img src={img(d.subjectTheme === 'maths' ? 'icons/icon-asg-maths.webp' : subjectArt(d.subjectTheme))} alt="" />
                    </div>
                    <div className="asg-text-stack">
                      <span className="asg-name">{d.title}</span>{' '}
                      <span className={`asg-deadline${label.urgent ? ' deadline-red' : ''}`}>{label.text}</span>
                    </div>
                  </div>
                  <span className="asg-arrow-icon" aria-hidden="true">›</span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function LeaderboardWidget({ podium }: { podium: Summary['podium'] }) {
  return (
    <section className="tri-widget-card card-leaderboard" aria-labelledby="lb-h">
      <div className="widget-header">
        <div className="widget-title-area">
          <img src={img('achievements/icons/cat-special.webp')} alt="" className="widget-head-icon" />
          <h3 id="lb-h">Class Leaderboard</h3>
        </div>
        <span className="leaderboard-subnote">Top 3 This Week</span>
      </div>
      <Link to={`${P.achievements}/leaderboard`} className="leaderboard-podium-wrap" aria-label="Open the class leaderboard">
        <img src={img('illustrations/leaderboard-podium-exact.webp')} alt="" className="podium-img" />
      </Link>
      <ol className="als-visually-hidden">
        {podium.map((p) => (
          <li key={p.rank}>
            Rank {p.rank}: {p.displayName}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Added to the demo layout (Stage 4): continue learning + bookmarks. */
function ContinueRow({ s }: { s: Summary }) {
  if (!s.continueLearning && s.bookmarks.length === 0) return null;
  return (
    <section className="als-continue-row" aria-label="Continue learning">
      {s.continueLearning && (
        <Link
          className="als-continue-card"
          to={s.continueLearning.step === 'treasure' ? P.chapter(s.continueLearning.subjectId, s.continueLearning.chapterId) : P.lesson(s.continueLearning.lessonId, STEP_ROUTE[s.continueLearning.step])}
        >
          <span className="als-continue-kicker">Continue learning</span>
          <strong>{s.continueLearning.title}</strong>
          <span>
            {s.continueLearning.subjectName} · {STEP_LABEL[s.continueLearning.step]} →
          </span>
        </Link>
      )}
      {s.bookmarks.length > 0 && (
        <div className="als-continue-card is-bookmarks">
          <span className="als-continue-kicker">🔖 My bookmarks</span>
          <ul className="als-unstyled-list">
            {s.bookmarks.slice(0, 3).map((b) => (
              <li key={b.lessonId}>
                <Link to={P.lesson(b.lessonId, 'theory')}>
                  {b.title} <small>({b.subjectName})</small>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function HomePage() {
  const summary = useSummary();
  const s = summary.data;
  if (summary.isError) return <div className="app-view active" id="view-home"><ErrorState error={summary.error} onRetry={() => summary.refetch()} /></div>;
  if (!s) return <div className="app-view active" id="view-home"><Skeleton rows={6} label="Loading your home" /></div>;
  return (
    <div className="app-view active" id="view-home">
      <div className="treehouse-anchor" aria-hidden="true">
        <div className="treehouse-composition">
          <img src={img('illustrations/treehouse-exact.webp')} alt="" className="treehouse-graphic" />{' '}
          <img src={img('illustrations/sign-my-learning-world.webp')} alt="" className="treehouse-sign-graphic" />
        </div>
      </div>
      <section className="banner-section">
        <div className="waving-fox-anchor" aria-hidden="true">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="waving-fox-graphic" />
        </div>
        <div className="banner-right-content">
          <div className="welcome-text-group">
            <h1 className="welcome-heading">
              {`Hi, ${s.greetingName}!`}
            </h1>
            <p className="welcome-subheading">Ready for a new learning adventure?</p>
          </div>
          <StatsRibbon s={s} />
        </div>
      </section>
      {s.todayPlan && <TodayPlan plan={s.todayPlan} />}
      <SubjectsRow />
      <section className="bottom-tri-row" aria-label="Today at a glance">
        <LiveWidget live={s.todayLiveClass} />
        <DueWidget due={s.dueWork} />
        <LeaderboardWidget podium={s.podium} />
      </section>
      <ContinueRow s={s} />
    </div>
  );
}
