import { Link, NavLink, useLocation } from 'react-router-dom';
import { img } from '../assets';
import { playSound } from '../fx/sound';
import { showModal } from '../state/modal';
import { Avatar } from '../components/Avatar';
import { P } from '../paths';

interface NavDef {
  to: string;
  label: string;
  icon: string;
  /** Extra path prefixes that keep this item highlighted (lessons belong to My Learning). */
  match?: string[];
}

const NAV: NavDef[] = [
  { to: P.home, label: 'Home', icon: 'icons/nav-home-3d.webp' },
  { to: P.learning, label: 'My Learning', icon: 'icons/nav-learning-3d.webp', match: [P.lessonRoot] },
  { to: P.quizzes, label: 'Quizzes', icon: 'icons/nav-quizzes-3d.webp' },
  { to: P.exams, label: 'Exams', icon: 'icons/quiz-clipboard-3d.webp' },
  { to: P.assignments, label: 'Assignments', icon: 'icons/nav-assignments-3d.webp' },
  { to: P.live, label: 'Live Classes', icon: 'icons/nav-live-classes-3d.webp' },
  { to: P.progress, label: 'Progress', icon: 'icons/nav-progress-3d.webp', match: [P.portfolio] },
  { to: P.achievements, label: 'Achievements', icon: 'icons/nav-achievements-3d.webp' },
  { to: P.askLumi, label: 'Ask Lumi', icon: 'icons/nav-ai-buddy-3d.webp' },
];

const MASCOT_LINES = [
  'Ready to write, learn, and explore exciting new adventures today! ✏️🎒🌟',
  'Every lesson you finish makes your learning world grow! 🌳',
  'Stuck on something? Ask Lumi or ask your teacher. 💡',
];

interface Props {
  open: boolean;
  onClose: () => void;
  name: string;
  avatarUrl: string | null;
}

export function Sidebar({ open, onClose, name, avatarUrl }: Props) {
  const { pathname } = useLocation();
  const isActive = (n: NavDef) =>
    n.to === P.home
      ? pathname === P.home || pathname === `${P.home}/`
      : [n.to, ...(n.match ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <aside className={`sidebar-panel${open ? ' mobile-open' : ''}`} id="mainSidebarPanel" aria-label="Main menu">
      {/* Mobile Close Button (Visible on mobile drawer only) */}
      <button type="button" className="mobile-sidebar-close" id="mobileSidebarClose" aria-label="Close menu" onClick={onClose}>
        ×
      </button>
      {/* Logo */}
      <Link to={P.home} className="brand-header" aria-label="ALS home" onClick={onClose}>
        <img src={img('icons/als-badge.webp')} alt="" className="brand-logo" />
        <div className="brand-titles">
          <span className="brand-top">ALS</span> <span className="brand-sub">Athena Learning</span>
        </div>
      </Link>
      {/* Navigation Menu */}
      <nav className="sidebar-nav" aria-label="Student portal">
        <ul className="nav-links">
          {NAV.map((n) => {
            const active = isActive(n);
            return (
              <li key={n.to} className={`nav-item${active ? ' active' : ''}`}>
                <NavLink
                  to={n.to}
                  end={n.to === P.home}
                  className="nav-pill"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    playSound('pop');
                    onClose();
                  }}
                >
                  <img src={img(n.icon)} alt="" className="nav-icon" /> <span>{n.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
      {/* Account: profile (the bell is in the top bar) */}
      <div className="als-sidebar-account">
        <Link to={P.profile} onClick={onClose} aria-label={`${name}: profile and settings`}>
          <Avatar url={avatarUrl} name={name} className="als-avatar" />
          <span>{name}</span>
        </Link>
      </div>
      {/* Hedgehog mascot at the bottom of the sidebar */}
      <div className="sidebar-reading-fox">
        <button
          type="button"
          className="mascot-button"
          aria-label="Talk to the hedgehog"
          onClick={() => {
            playSound('chime');
            showModal('🦔 Friendly Hedgehog Mascot', MASCOT_LINES[Math.floor(Math.random() * MASCOT_LINES.length)] ?? '');
          }}
        >
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="reading-fox-img" />
        </button>
      </div>
    </aside>
  );
}
