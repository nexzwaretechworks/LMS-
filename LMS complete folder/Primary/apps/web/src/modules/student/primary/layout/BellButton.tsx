import { Link } from 'react-router-dom';
import { P } from '../paths';

/** Notification bell with unread count. Links to the notifications page. */
export function BellButton({ unread, className = 'bell-btn' }: { unread: number; className?: string }) {
  const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
  return (
    <span className="als-bell-wrap">
      <Link to={P.notifications} className={className} aria-label={label} title="Notifications">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="#f59e0b" aria-hidden="true">
          <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"></path>
        </svg>
      </Link>
      {unread > 0 && (
        <span className="als-count-badge" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </span>
  );
}
