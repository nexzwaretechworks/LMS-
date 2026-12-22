import { Fragment, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  useClassLeaderboard,
  useGamification,
  useMyCertificates,
  useSummary,
  type Badge,
  type BadgeCategory,
  type Gamification,
} from '@als/api-client';
import { img } from '../../assets';
import { badgeArt, badgeHeroArt } from '../../theme/art';
import { Avatar } from '../../components/Avatar';
import { EmptyState, ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { showModal } from '../../state/modal';
import { toast } from '../../state/toast';
import { playSound } from '../../fx/sound';
import { P } from '../../paths';
import { formatDate, formatNumber } from '@/modules/student/common/format';
import { CertificateCard, downloadCertificate } from './certificate';

const A = P.achievements;
export const achPath = {
  hub: A,
  categories: `${A}/categories`,
  badges: (cat: BadgeCategory | 'all' = 'all', filter: 'all' | 'earned' | 'locked' = 'all') =>
    `${A}/badges?cat=${cat}${filter === 'all' ? '' : `&filter=${filter}`}`,
  badge: (id: string) => `${A}/badges/${id}`,
  points: `${A}/points`,
  certificates: `${A}/certificates`,
  leaderboard: `${A}/leaderboard`,
  rewards: `${A}/rewards`,
  summary: `${A}/summary`,
};

const CAT_NAMES: Record<BadgeCategory | 'all', string> = {
  all: 'My Badges',
  learning: 'Learning Badges',
  quiz: 'Quiz Badges',
  assignment: 'Assignment Badges',
  live: 'Live Class Badges',
  streak: 'Streak Badges',
  special: 'Special Badges',
};

function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="qz-crumbs" aria-label="Breadcrumb">
      <img src={img('achievements/icons/icon-star.webp')} alt="" className="qz-crumb-icon" />
      {[{ label: 'Achievements', to: achPath.hub }, ...items].map((c, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <>
              {' '}
              <span className="qz-crumb-sep" aria-hidden="true">›</span>
            </>
          )}{' '}
          {c.to ? (
            <Link className="qz-crumb-link" to={c.to}>{c.label}</Link>
          ) : (
            <span className="qz-crumb-current" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

/** Loads gamification once for screens that need it; shows the shared loading / error states. */
function WithGame({ children }: { children: (g: Gamification) => React.ReactNode }) {
  const q = useGamification();
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} />;
  return <>{children(q.data)}</>;
}

/* ---------------------------------------------------------------- screen 1: hub */
export function AchievementHub() {
  const g = useGamification();
  const certs = useMyCertificates();
  const earned = g.data?.badges.filter((b) => b.earned).length;
  const cards = [
    { to: achPath.badges(), icon: 'achievements/icons/mode-badges.webp', title: 'My Badges', desc: g.data ? `${earned} of ${g.data.badges.length} badges earned` : '…' },
    { to: achPath.points, icon: 'achievements/icons/mode-points.webp', title: 'My Points', desc: g.data ? `Level ${g.data.level} • ${formatNumber(g.data.points)} points` : '…' },
    { to: achPath.certificates, icon: 'achievements/icons/mode-certificates.webp', title: 'Certificates', desc: certs.data ? `${certs.data.length} earned so far` : '…' },
    { to: achPath.leaderboard, icon: 'achievements/icons/mode-leaderboard.webp', title: 'Leaderboard', desc: g.data?.classRank ? `Rank #${g.data.classRank} in class` : 'Your class this week' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="achScreen1">
      <div className="qz-card qz-dashboard hub-card">
        <div className="qz-dash-head">
          <h1 className="als-visually-hidden">Achievements</h1>
          <img src={img('signs/achievements-sign.webp')} alt="" className="qz-wood-sign" />
          <p className="qz-tagline">Celebrate Your Learning Journey! Earn badges, collect rewards, and level up!</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
          {g.isError ? (
            <ErrorState error={g.error} onRetry={() => g.refetch()} />
          ) : (
            <div className="qz-mode-grid">
              {cards.map((c) => (
                <Link key={c.title} to={c.to} className="qz-mode-card">
                  <img src={img(c.icon)} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">{c.title}</span>{' '}
                  <span className="qz-mode-desc">{c.desc}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="av-dash-links">
          <Link className="qz-btn qz-btn-white" to={achPath.rewards}>🎁 Rewards &amp; Milestones</Link>{' '}
          <Link className="qz-btn qz-btn-white" to={achPath.summary}>🏅 My Summary</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 2: categories */
const CATS: [BadgeCategory, string, string, string][] = [
  ['learning', 'cat-purple', 'Learning', 'cat-learning'],
  ['quiz', 'cat-yellow', 'Quiz', 'cat-quiz'],
  ['assignment', 'cat-cyan', 'Assignment', 'cat-assignment'],
  ['live', 'cat-pink', 'Live Class', 'cat-live'],
  ['streak', 'cat-orange', 'Streak', 'cat-streak'],
  ['special', 'cat-lilac', 'Special', 'cat-special'],
];
export function AchievementCategories() {
  return (
    <div className="flow-screen-panel active-screen" id="achScreen2">
      <Crumbs items={[{ label: 'Categories' }]} />
      <div className="qz-card">
        <h1 className="qz-heading">Choose an Achievement Category</h1>
        <div className="av-cat-grid">
          {CATS.map(([cat, tone, label, art]) => (
            <Link key={cat} className={`av-cat-tile ${tone}`} to={achPath.badges(cat)}>
              <img src={img(`achievements/icons/${art}.webp`)} alt="" />
              <span>
                {label}
                <br />
                Badges
              </span>
            </Link>
          ))}
        </div>
        <div className="av-center-row">
          <Link className="qz-btn qz-btn-green" to={achPath.badges()}>See All My Badges ›</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 3: badges */
export function AchievementBadges() {
  const [params] = useSearchParams();
  const cat = (Object.keys(CAT_NAMES) as (BadgeCategory | 'all')[]).find((c) => c === params.get('cat')) ?? 'all';
  const filter = (['all', 'earned', 'locked'] as const).find((f) => f === params.get('filter')) ?? 'all';
  const filters = [
    { id: 'all', icon: 'achievements/icons/icon-star.webp', label: 'All Badges' },
    { id: 'earned', icon: 'achievements/ach-circle-check.webp', label: 'Earned' },
    { id: 'locked', icon: 'achievements/ach-padlock-silver.webp', label: 'Locked' },
  ] as const;
  return (
    <div className="flow-screen-panel active-screen" id="achScreen3">
      <Crumbs items={[{ label: 'Categories', to: achPath.categories }, { label: CAT_NAMES[cat] }]} />
      <div className="qz-card">
        <h1 className="als-visually-hidden">{CAT_NAMES[cat]}</h1>
        <nav className="av-filter-row" aria-label="Show badges">
          {filters.map((f) => (
            <Link key={f.id} replace to={achPath.badges(cat, f.id)} className={`av-filter${filter === f.id ? ' is-active' : ''}`} aria-current={filter === f.id ? 'page' : undefined}>
              <img src={img(f.icon)} alt="" />
              {f.label}
            </Link>
          ))}
        </nav>
        <WithGame>
          {(g) => {
            const list = g.badges.filter((b) => (cat === 'all' || b.category === cat) && (filter === 'all' || (filter === 'earned' ? b.earned : !b.earned)));
            return list.length === 0 ? (
              <p className="av-empty">No badges here yet — keep learning to unlock them! 💪</p>
            ) : (
              <ul className="av-badge-grid als-unstyled-list">
                {list.map((b) => (
                  <li key={b.id}>
                    <Link className={`av-badge ${b.earned ? 'is-earned' : 'is-locked'}`} to={achPath.badge(b.id)} aria-label={`${b.name}: ${b.earned ? 'earned' : 'locked'}`}>
                      <span className="av-badge-corner">
                        <img src={img(b.earned ? 'achievements/ach-circle-check.webp' : 'achievements/ach-padlock-silver.webp')} alt="" />
                      </span>
                      <img src={img(badgeArt(b.id, b.earned, b.category))} alt="" className="av-badge-img" />
                      <span className="av-badge-name">{b.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            );
          }}
        </WithGame>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 4: badge details */
function progressOf(b: Badge) {
  if (!b.progress) return null;
  const { have, need, unit } = b.progress;
  if (unit === 'rank') return { label: `You are Rank #${have} — reach #${need}!`, pct: Math.round((need / Math.max(have, 1)) * 100) };
  return { label: `${have} of ${need} ${unit}`, pct: Math.min(100, Math.round((have / need) * 100)) };
}

export function AchievementBadge() {
  const { badgeId = '' } = useParams();
  return (
    <div className="flow-screen-panel active-screen" id="achScreen4">
      <Crumbs items={[{ label: 'My Badges', to: achPath.badges() }, { label: 'Badge Details' }]} />
      <WithGame>{(g) => <BadgeDetail b={g.badges.find((x) => x.id === badgeId)} />}</WithGame>
    </div>
  );
}

function BadgeDetail({ b }: { b: Badge | undefined }) {
  const chimed = useRef(false);
  useEffect(() => {
    if (b?.earned && !chimed.current) {
      chimed.current = true;
      playSound('chime');
    }
  }, [b]);
  if (!b) return <MessageCard title="Badge not found" body="This badge doesn't exist." action={<Link className="qz-btn" to={achPath.badges()}>Back to Badges</Link>} />;
  const hero = badgeHeroArt(b.id, b.earned, b.category);
  const prog = progressOf(b);
  return (
    <div className="qz-card av-detail-card">
      <div className={`av-detail-hero${b.earned ? '' : ' is-locked'}${hero.wreath ? ' has-wreath hero-has-text' : ''}`}>
        <span className="av-spark s1" aria-hidden="true">✦</span>
        <span className="av-spark s2" aria-hidden="true">✦</span>
        <span className="av-spark s3" aria-hidden="true">✦</span> <img src={img(hero.src)} alt="" className="av-detail-img" />{' '}
        <span className="av-detail-ribbon" aria-hidden="true">{b.name}</span>
      </div>
      <div className="av-detail-info">
        <h1 className="av-detail-title">{b.name}</h1>
        {b.earned ? (
          <span className="av-status-pill pill-img">
            <img src={img('achievements/icons/pill-earned.webp')} alt="Earned" className="av-earned-img" />
          </span>
        ) : (
          <span className="av-status-pill pill-locked">🔒 Locked</span>
        )}
        <p className="av-detail-desc">{b.description}</p>
        <div className="av-detail-box">
          {b.earned ? (
            <>
              <div className="av-detail-row">
                <img src={img('achievements/icons/icon-calendar.webp')} alt="" />
                <span>Earned On :</span>
                <strong>{b.earnedAt ? formatDate(b.earnedAt) : '—'}</strong>
              </div>
              <div className="av-detail-row">
                <img src={img('achievements/icons/icon-star.webp')} alt="" />
                <span>Points :</span>
                <strong>+{b.points}</strong>
              </div>
            </>
          ) : (
            <>
              {prog && (
                <>
                  <div className="av-detail-row">
                    <img src={img('achievements/icons/cat-quiz.webp')} alt="" />
                    <span>Progress :</span>
                    <strong>{prog.label}</strong>
                  </div>
                  <div className="av-bar" role="progressbar" aria-label={`${b.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={prog.pct}>
                    <div className="av-bar-fill" style={{ width: `${prog.pct}%` }}></div>
                  </div>
                </>
              )}
              <div className="av-detail-row">
                <img src={img('achievements/icons/icon-star.webp')} alt="" />
                <span>Reward :</span>
                <strong>+{b.points} points</strong>
              </div>
            </>
          )}
        </div>
        <div className="av-detail-actions">
          <Link className="qz-btn qz-btn-white" to={achPath.badges()}>‹ Back to Badges</Link>{' '}
          <Link className="qz-btn qz-btn-green" to={achPath.points}>View My Points ›</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 5: points & level */
export function AchievementPoints() {
  return (
    <div className="flow-screen-panel active-screen" id="achScreen5">
      <Crumbs items={[{ label: 'My Points' }]} />
      <WithGame>
        {(g) => {
          const first = Math.max(1, g.level - 4);
          const levels = Array.from({ length: 6 }, (_, i) => first + i);
          const toGo = Math.max(0, g.nextLevelPoints - g.points);
          return (
            <div className="qz-card av-points-card">
              <h1 className="als-visually-hidden">My Points</h1>
              <div className="av-points-top">
                <div className="av-level-badge">
                  {g.level === 5 ? (
                    <img src={img('achievements/icons/level5-shield.webp')} alt="Level 5" className="av-level-img" />
                  ) : (
                    <span className="als-level-shield">
                      <img src={img('achievements/icons/summary-level-shield.webp')} alt="" className="av-level-img" />
                      <b>Level {g.level}</b>
                    </span>
                  )}
                </div>
                <div className="av-points-box">
                  <div className="av-points-total">
                    <img src={img('achievements/icons/points-star.webp')} alt="" className="av-points-star" />
                    <div>
                      <span className="av-points-label">Total Points</span> <span className="av-points-num">{formatNumber(g.points)}</span>
                    </div>
                  </div>
                  <div className="av-next-level">
                    <span>Next Level (Level {g.level + 1})</span> <strong>{formatNumber(g.nextLevelPoints)} Points</strong>
                  </div>
                  <div className="av-glossy-row">
                    <div className="av-glossy-bar" role="progressbar" aria-label={`Progress to level ${g.level + 1}`} aria-valuenow={g.levelProgressPercent} aria-valuemin={0} aria-valuemax={100}>
                      <div className="av-glossy-fill" style={{ width: `${g.levelProgressPercent}%` }}></div>
                    </div>
                    <strong className="av-glossy-pct">{g.levelProgressPercent}%</strong>
                  </div>
                  <div className="av-bar-caption">
                    <span>
                      {formatNumber(toGo)} more points to Level {g.level + 1}
                    </span>
                  </div>
                </div>
              </div>
              <ol className="av-path als-unstyled-list" aria-label="Levels">
                {levels.map((lv) => {
                  const state = lv < g.level ? 'done' : lv === g.level ? 'current' : 'locked';
                  const art = state === 'done' ? 'node-done-check' : state === 'current' ? 'node-current-star' : 'node-locked';
                  const alt = state === 'done' ? 'Done' : state === 'current' ? 'Current level' : 'Locked';
                  return (
                    <li className={`av-node ${state}`} key={lv} aria-current={state === 'current' ? 'step' : undefined}>
                      <span className="av-node-dot img-node">
                        <img src={img(`achievements/icons/${art}.webp`)} alt={alt} />
                      </span>
                      <span>Lv {lv}</span>
                    </li>
                  );
                })}
              </ol>
              <ul className="av-earn-tips als-unstyled-list" aria-label="How to earn points">
                {g.earnRules.map((r, i) => (
                  <li className="av-tip" key={r.label}>
                    {['📘', '🎯', '📝', '🔥'][i] ?? '⭐'} {r.label} <b>+{r.points}</b>
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </WithGame>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 6: certificates */
export function AchievementCertificates() {
  const q = useMyCertificates();
  const view = (i: number) => {
    const c = q.data![i]!;
    playSound('celebration');
    showModal(`🏆 ${c.title}`, <CertificateCard cert={c} />);
  };
  const download = (i: number) => {
    const c = q.data![i]!;
    playSound('chime');
    downloadCertificate(c).catch(() => toast("Couldn't make the certificate file. Please try again."));
  };
  return (
    <div className="flow-screen-panel active-screen" id="achScreen6">
      <Crumbs items={[{ label: 'Certificates' }]} />
      <div className="qz-card">
        <h1 className="qz-heading">My Certificates</h1>
        <div className="av-cert-layout">
          <div className="av-cert-hero" aria-hidden="true">
            {['k1', 'k2', 'k3', 'k4'].map((k) => (
              <img key={k} src={img('achievements/icons/sparkle-star.webp')} alt="" className={`av-spark-img ${k}`} />
            ))}{' '}
            <img src={img('achievements/icons/certificate-hero.webp')} alt="" className="av-cert-img" />
          </div>
          <div className="av-cert-list">
            {q.isError ? (
              <ErrorState error={q.error} onRetry={() => q.refetch()} />
            ) : !q.data ? (
              <Skeleton rows={3} />
            ) : q.data.length === 0 ? (
              <EmptyState title="No certificates yet" body="Finish a chapter or ace a quiz to earn your first certificate!" />
            ) : (
              q.data.map((c, i) => (
                <div className="av-cert-row" key={c.id}>
                  <img src={img('achievements/icons/cert-list-icon.webp')} alt="" className="av-cert-icon" />
                  <div className="av-cert-text">
                    <strong>{c.title}</strong>
                    <span>Issued on : {formatDate(c.issuedAt)}</span>
                  </div>
                  <button type="button" className="av-cert-btn view" onClick={() => view(i)} aria-label={`View ${c.title} certificate`}>
                    <img src={img('achievements/icons/icon-view.webp')} alt="" className="av-btn-ico" />
                    View
                  </button>
                  <button type="button" className="av-cert-btn download" onClick={() => download(i)} aria-label={`Download ${c.title}`}>
                    <img src={img('achievements/icons/icon-download.webp')} alt="" className="av-btn-ico-lg" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 7: class-only leaderboard */
export function AchievementLeaderboard() {
  const q = useClassLeaderboard();
  const medals = ['medal-rank-1', 'medal-rank-2', 'medal-rank-3'];
  const me = q.data?.entries.find((e) => e.isMe);
  return (
    <div className="flow-screen-panel active-screen" id="achScreen7">
      <Crumbs items={[{ label: 'Leaderboard' }]} />
      <div className="qz-card">
        <h1 className="qz-heading av-lb-title">
          <img src={img('achievements/icons/mode-leaderboard.webp')} alt="" />
          Class Leaderboard
          <img src={img('achievements/icons/mode-leaderboard.webp')} alt="" />
        </h1>
        {/* Class only: no school-wide or all-students ranking (ALS safe-leaderboard rule). */}
        <div className="av-tabs">
          <span className="av-tab is-active">
            {q.data ? `${q.data.className} • ${q.data.period}` : 'My Class'}
          </span>
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={5} />
        ) : (
          <>
            <table className="av-lb-table als-lb-table">
              <caption className="als-visually-hidden">
                Points this week in {q.data.className}. Only your class can see this list.
              </caption>
              <thead>
                <tr className="av-lb-head">
                  <th scope="col">Rank</th>
                  <th scope="col">Student</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {q.data.entries.map((r) => (
                  <tr className={`av-lb-row${r.isMe ? ' is-me' : ''}`} key={`${r.rank}-${r.displayName}`}>
                    <td className="av-lb-rank">
                      {r.rank <= 3 ? <img src={img(`icons/achievements/${medals[r.rank - 1]}.webp`)} alt={String(r.rank)} className="av-medal" /> : <span className="av-rank-num">{r.rank}</span>}
                    </td>
                    <td className="av-lb-student">
                      <span className="av-avatar">
                        <Avatar url={r.avatarUrl} name={r.displayName} />
                      </span>
                      {r.displayName}
                      {r.isMe && <em> (You)</em>}
                    </td>
                    <td className="av-lb-points">{formatNumber(r.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {q.data.me && (
              <div className="av-my-rank">
                <span className="av-avatar">
                  <Avatar url={me?.avatarUrl} name={me?.displayName ?? ''} />
                </span>
                <strong>My Rank : {q.data.me.rank}</strong>
                <span className="av-my-points">{formatNumber(q.data.me.points)} Points</span>
              </div>
            )}
            <p className="als-lb-note">
              {q.data.meHidden ? '🙈 Your classmates cannot see your name on this board. ' : '🔒 Only your class can see this board. '}
              <Link to={P.profile}>{q.data.meHidden ? 'Show me again' : 'Hide me from the board'}</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 8: rewards & milestones (virtual only, nothing to redeem) */
export function AchievementRewards() {
  return (
    <div className="flow-screen-panel active-screen" id="achScreen8">
      <Crumbs items={[{ label: 'Rewards' }]} />
      <WithGame>
        {(g) => (
          <div className="qz-card">
            <h1 className="qz-heading">Learning Milestones</h1>
            <ol className="av-path av-milestones als-unstyled-list">
              {g.milestones.map((m) => {
                const [n, ...rest] = m.label.split(' ');
                const art = m.state === 'reached' ? 'milestone-check' : m.state === 'current' ? 'milestone-star' : 'node-locked';
                const cls = m.state === 'reached' ? 'done' : m.state === 'current' ? 'current' : 'locked';
                return (
                  <li className={`av-node ${cls}`} key={m.label} aria-current={m.state === 'current' ? 'step' : undefined}>
                    <span className="av-node-dot img-node">
                      <img src={img(`achievements/icons/${art}.webp`)} alt={m.state === 'reached' ? 'Done' : m.state === 'current' ? 'Current' : 'Locked'} />
                    </span>
                    <span>
                      <b>{n}</b> {rest.join(' ')}
                      {m.state === 'current' && (
                        <>
                          <br />
                          <em>(Current)</em>
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
            {g.nextReward && (
              <div className="av-reward-card">
                <img src={img('icons/achievements/ach-gift-box-purple.webp')} alt="" className="av-gift" />
                <div className="av-reward-text">
                  <h2>{g.nextReward.title}</h2>
                  <p>{g.nextReward.detail}</p>
                  <div className="av-bar av-bar-gold" role="progressbar" aria-label="Progress to the next reward" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.nextReward.percent}>
                    <div className="av-bar-fill" style={{ width: `${g.nextReward.percent}%` }}></div>
                  </div>
                  <span className="av-reward-progress">{g.nextReward.progressLabel}</span>
                </div>
                <Link className="qz-btn qz-btn-green" to={achPath.summary}>View Summary ›</Link>
              </div>
            )}
          </div>
        )}
      </WithGame>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 9: summary */
export function AchievementSummary() {
  const certs = useMyCertificates();
  const summary = useSummary();
  return (
    <div className="flow-screen-panel active-screen" id="achScreen9">
      <Crumbs items={[{ label: 'Summary' }]} />
      <WithGame>
        {(g) => {
          const stats: [string, string, string][] = [
            ['achievements/icons/summary-badges.webp', String(g.badges.filter((b) => b.earned).length), 'Badges Earned'],
            ['achievements/icons/summary-certificates.webp', certs.data ? String(certs.data.length) : '…', 'Certificates'],
            ['achievements/icons/points-star.webp', formatNumber(g.points), 'Total Points'],
            ['achievements/icons/summary-level-shield.webp', `Level ${g.level}`, 'Current Level'],
            ['achievements/icons/cat-streak.webp', `${g.streakDays} ${g.streakDays === 1 ? 'Day' : 'Days'}`, 'Learning Streak'],
            ['achievements/icons/cat-quiz.webp', summary.data ? `${Math.round(summary.data.overallProgress)}%` : '…', 'Overall Progress'],
          ];
          return (
            <div className="qz-card av-summary-card">
              <div className="av-summary-ribbon">
                <h1 className="als-h-reset"><span>My Achievement Summary</span></h1>
              </div>
              <div className="av-summary-body">
                <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox av-summary-fox" />
                <ul className="av-stat-grid als-unstyled-list">
                  {stats.map(([icon, value, label]) => (
                    <li className="av-stat" key={label}>
                      <img src={img(icon)} alt="" />
                      <b>{value}</b>
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="av-center-row">
                <Link className="qz-btn qz-btn-green" to={achPath.hub}>
                  Back to Achievements
                </Link>
              </div>
            </div>
          );
        }}
      </WithGame>
    </div>
  );
}
