import { Link } from 'react-router-dom';
import type { Me, Summary } from '@als/api-client';
import { img } from '../assets';
import { Avatar } from '../components/Avatar';
import { StreakFlame } from '../components/StreakFlame';
import { StreakWeek } from '../components/StreakWeek';
import { BellButton } from './BellButton';
import { badgeArt, badgeCardArt, subjectArt, subjectClass } from '../theme/art';
import { formatNumber } from '../../common/format';
import { P } from '../paths';

const CIRC = 2 * Math.PI * 38;

/** Home-only right column (top bar + My Progress / My Streak / My Achievements), ported from the demo. */
/** `unread` is the live count from the notifications list, so it drops as soon as one is read. */
export function RightStatsPanel({ me, summary, unread }: { me: Me; summary: Summary | undefined; unread: number }) {
  const name = me.user.displayName;
  const overall = summary?.overallProgress ?? 0;
  return (
    <aside className="right-stats-panel" aria-label="My progress summary">
      {/* Top Header Navigation Bar (class, bell, profile) */}
      <header className="top-nav-header-row">
        <span className="class-picker-btn">
          <span>{me.user.className ?? ''}</span>
        </span>
        <BellButton unread={unread} />
        <Link to={P.profile} className="student-profile-capsule" aria-label={`${name}: profile and settings`}>
          <Avatar url={me.user.avatarUrl} name={name} className="profile-pic" />
          <div className="profile-names">
            <span className="p-name">{name}</span>{' '}
            <span className="p-pts">
              {'⭐ '}
              <span className="als-points-value">{formatNumber(summary?.points ?? 0)}</span>
              {' Points '}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M6 9l6 6 6-6"></path>
              </svg>
            </span>
          </div>
        </Link>
      </header>
      {/* 1. My Progress Card */}
      <section className="stats-panel-widget widget-progress" aria-labelledby="w-progress">
        <div className="widget-title-row">
          <div className="widget-title-left">
            <span className="widget-emoji-icon" aria-hidden="true">🎯</span>
            <h3 id="w-progress">My Progress</h3>
          </div>
          <span className="overall-progress-tag">
            {'Overall : '}
            <strong>{overall}%</strong>
          </span>
        </div>
        <div className="progress-details-body">
          <div className="donut-chart-box" role="img" aria-label={`Overall progress ${overall}%`}>
            <svg className="donut-svg-graphic" viewBox="0 0 100 100" aria-hidden="true">
              <defs>
                <linearGradient id="donutProgressGreen" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4ade80"></stop>
                  <stop offset="100%" stopColor="#16a34a"></stop>
                </linearGradient>
              </defs>
              <circle className="donut-track-ring" cx="50" cy="50" r="38"></circle>
              <circle cx="50" cy="50" r="32" stroke="#e2e8f0" strokeWidth="0.75" fill="none" opacity="0.6"></circle>
              <circle cx="50" cy="50" r="44" stroke="#e2e8f0" strokeWidth="0.75" fill="none" opacity="0.6"></circle>
              <circle
                className="donut-bar-ring"
                cx="50"
                cy="50"
                r="38"
                style={{ strokeDasharray: CIRC, strokeDashoffset: CIRC * (1 - overall / 100) }}
              ></circle>
            </svg>
            <div className="donut-center-circle">
              <span className="donut-center-text">{overall}%</span>
            </div>
          </div>
          <div className="subject-bars-list">
            {(summary?.subjectProgress ?? []).map((s) => (
              <div className="bar-line-item" key={s.subjectId}>
                <div className="subject-info-col">
                  <img src={img(subjectArt(s.theme))} alt="" className="subject-progress-icon" />{' '}
                  <span className="subject-name-txt">{s.name}</span>
                </div>
                <div className="bar-channel" role="progressbar" aria-label={s.name} aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100}>
                  <div className={`bar-progress-fill bar-${subjectClass(s.theme)}`} style={{ width: `${s.percent}%` }}></div>
                </div>
                <span className="bar-pct-number">{s.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* 2. My Streak Card */}
      <section className="stats-panel-widget widget-streak" aria-labelledby="w-streak">
        <div className="widget-title-row">
          <div className="widget-title-left">
            <span className="widget-emoji-icon" aria-hidden="true">🔥</span>
            <h3 id="w-streak">My Streak</h3>
          </div>
        </div>
        <div className="als-streak-row">
          <StreakFlame days={summary?.streakDays ?? 0} />
          <StreakWeek week={summary?.streakWeek ?? []} />
        </div>
      </section>
      {/* 3. My Achievements Card */}
      <section className="stats-panel-widget widget-achievements" aria-labelledby="w-ach">
        <div className="widget-title-row">
          <div className="widget-title-left">
            <img src={img('icons/ach-trophy.webp')} alt="" className="widget-heading-icon" />
            <h3 id="w-ach">My Achievements</h3>
          </div>
          <Link to={P.achievements} className="view-all-achievements-btn">
            View All ›
          </Link>
        </div>
        <div className="badges-capsules-grid">
          {(summary?.recentBadges ?? []).map((b) => (
            <Link key={b.id} to={`${P.achievements}/badges/${b.id}`} className="badge-card-item" aria-label={`${b.name} badge`}>
              {badgeCardArt(b.id) ? (
                <img src={img(badgeCardArt(b.id)!)} alt="" className="badge-card-sticker" />
              ) : (
                <span className="als-badge-sticker" aria-hidden="true">
                  <img src={img(badgeArt(b.id, true))} alt="" />
                  <b>{b.name}</b>
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>
    </aside>
  );
}
