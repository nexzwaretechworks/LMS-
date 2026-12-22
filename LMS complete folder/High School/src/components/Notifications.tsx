import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { NoteType } from '../data/types';
import { useSession, when } from '../state';
import { Icon, type IconName } from './Icon';

export const NOTE_ICON: Record<NoteType, IconName> = { live: 'liveClass', assignment: 'assignment', exam: 'quiz', result: 'progressTests', reply: 'askAi', weekly: 'progressChart' };

export function NotificationBell({ settings = true }: { settings?: boolean }) {
  const { bell, read, checkBell } = useSession();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div className="notif" ref={box}>
      <button className="notif-btn" onClick={() => { if (!open) checkBell().catch(() => {}); setOpen(!open); }} aria-expanded={open} aria-label={bell.unread ? `Notifications, ${bell.unread} unread` : 'Notifications'}>
        <Icon name="bell" size={30} />
        {bell.unread > 0 && <span className="notif-dot">{bell.unread > 9 ? '9+' : bell.unread}</span>}
      </button>
      {open && (
        <div className="notif-pop" role="dialog" aria-label="Notifications">
          <div className="notif-head"><b>Notifications</b><button onClick={() => setOpen(false)} aria-label="Close notifications"><X size={20} /></button></div>
          {bell.items.length ? (
            <ul>
              {bell.items.slice(0, 8).map((n) => (
                <li key={n.id}>
                  <Link to={n.link} className={n.read ? undefined : 'new'} onClick={() => { void read([n.id]); setOpen(false); }}>
                    <Icon name={NOTE_ICON[n.type]} size={40} />
                    <span><b>{n.title}</b>{n.body}<small>{when(n.at)}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="notif-empty">You’re all caught up.</p>}
          <div className="notif-feet">
            {bell.unread > 0 && <button className="notif-foot" onClick={() => read()}>Mark all as read</button>}
            {settings && <Link to="/notifications" className="notif-foot">See all</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
