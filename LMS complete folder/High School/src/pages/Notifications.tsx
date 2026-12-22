import { CheckCheck, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { NOTE_ICON } from '../components/Notifications';
import { Chips, Empty } from '../components/ui';
import type { Note } from '../data/types';
import { relDate, timeText, useSession } from '../state';

type Filter = 'all' | 'unread' | 'exam' | 'result' | 'assignment' | 'live';

export function NotificationsPage() {
  const { bell, read } = useSession();
  const [f, setF] = useState<Filter>('all');
  const list = bell.items.filter((n) => f === 'all' || (f === 'unread' ? !n.read : n.type === f));
  const today = list.filter((n) => relDate(n.at) === 'Today'), earlier = list.filter((n) => relDate(n.at) !== 'Today');
  const group = (title: string, items: Note[]) => items.length > 0 && (
    <><h2 className="sub">{title}</h2><div className="rows">
      {items.map((n) => (
        <Link key={n.id} className={`row${n.read ? '' : ' unread'}`} to={n.link} onClick={() => void read([n.id])}>
          <Icon name={NOTE_ICON[n.type]} size={46} /><span className="row-t"><b>{n.title}</b>{n.body}<small>{title === 'Today' ? timeText(n.at) : `${relDate(n.at)}, ${timeText(n.at)}`}</small></span>{!n.read && <span className="pill violet-pill">New</span>}
        </Link>
      ))}
    </div></>
  );
  return (
    <>
      <header className="head"><h1>Notifications</h1><div className="acts">
        <button className="btn ghost sm" disabled={!bell.unread} onClick={() => read()}><CheckCheck size={20} /> Mark all as read</button>
        <Link className="btn ghost sm" to="/profile/preferences"><Settings size={20} /> Settings</Link>
      </div></header>
      <Chips label="Show" value={f} onChange={setF} items={[['all', 'All'], ['unread', `Unread (${bell.unread})`], ['exam', 'Exams'], ['result', 'Results'], ['assignment', 'Assignments'], ['live', 'Live classes']]} />
      {group('Today', today)}{group('Earlier', earlier)}
      {!list.length && <Empty title={f === 'all' ? 'Nothing yet' : 'Nothing here'}>{f === 'all' ? 'News about classes, assignments, exams and results will appear here.' : 'Choose another filter to see more.'}</Empty>}
    </>
  );
}
