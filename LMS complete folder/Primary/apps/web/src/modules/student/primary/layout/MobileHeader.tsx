import { Link } from 'react-router-dom';
import { img } from '../assets';
import { Avatar } from '../components/Avatar';
import { BellButton } from './BellButton';
import { P } from '../paths';

interface Props {
  onOpenMenu: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  name: string;
  avatarUrl: string | null;
  unread: number;
}

/** Mobile/tablet header (≤ 992 px), ported from the demo. */
export function MobileHeader({ onOpenMenu, soundOn, onToggleSound, name, avatarUrl, unread }: Props) {
  return (
    <header className="mobile-top-header" id="mobileTopHeader">
      <button type="button" className="mobile-menu-toggle" id="mobileMenuBtn" aria-label="Open menu" onClick={onOpenMenu}>
        <span className="hamburger-bar"></span> <span className="hamburger-bar"></span> <span className="hamburger-bar"></span>
      </button>
      <Link to={P.home} className="mobile-brand-wrap" aria-label="ALS home">
        <img src={img('icons/als-badge.webp')} alt="" className="mobile-brand-logo" /> <span className="mobile-brand-title">ALS Learning</span>
      </Link>
      <div className="mobile-header-actions">
        <BellButton unread={unread} className="mobile-sound-btn" />{' '}
        <button
          type="button"
          className="mobile-sound-btn"
          id="mobileSoundBtn"
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on'}
          onClick={onToggleSound}
        >
          {soundOn ? '🔊' : '🔇'}
        </button>{' '}
        <Link to={P.profile} aria-label={`${name}: profile and settings`}>
          <Avatar url={avatarUrl} name={name} className="mobile-user-avatar" />
        </Link>
      </div>
    </header>
  );
}
