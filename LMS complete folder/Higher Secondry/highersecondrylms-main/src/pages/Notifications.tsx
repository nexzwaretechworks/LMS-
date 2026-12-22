import { BellOff, CalendarClock, CheckCheck, ClipboardList, Info, MailOpen, MessageSquareReply, Radio, Settings2, Trash2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Modal, Tabs, Title, useTab } from '../components/ui';
import { fmtDate, useApp, useSession, type NoticeType, type Prefs } from '../state';

const TABS = [['all', 'All'], ['unread', 'Unread'], ['exam', 'Exams'], ['assignment', 'Assignments'], ['live', 'Live Classes'], ['mentor', 'Mentor Replies']] as const;
export const NOTICE_LOOK: Record<NoticeType, [LucideIcon, string, string]> = {
  exam: [CalendarClock, 'blue', 'Exam'], assignment: [ClipboardList, 'orange', 'Assignment'], live: [Radio, 'red', 'Live class'], mentor: [MessageSquareReply, 'green', 'Mentor'], system: [Info, 'navy', 'ALS'],
};
const PREFS: [keyof Prefs, string, string][] = [
  ['exam', 'Exam reminders and results', 'Scheduled exams, reminders you set and published results'],
  ['assignment', 'Assignment reminders', 'Due dates, submissions and grades'],
  ['live', 'Live class reminders', 'Sessions you add and classes starting now'],
  ['mentor', 'Mentor replies', 'When a mentor or teacher answers your question'],
  ['plan', 'Today’s study plan', 'Tasks left in your planner'],
  ['tests', 'Weekly test goal', 'Tests needed to reach this week’s goal'],
  ['quotes', 'Daily motivation', 'A short note from the Motivation Hub'],
  ['email', 'Email copy', 'Also send a copy to your registered email (when connected)'],
  ['sms', 'SMS for urgent alerts', 'Exam day and result alerts by SMS (when connected)'],
];

export function PrefsForm() {
  const { data } = useApp();
  const { patch } = useSession();
  return (
    <div className="pref-list">
      {PREFS.map(([k, t, sub]) => (
        <label key={k} className="pref"><span><b>{t}</b><small>{sub}</small></span>
          <input type="checkbox" role="switch" className="switch" checked={data.prefs[k]} onChange={(e) => { const on = e.target.checked; patch((d) => ({ prefs: { ...d.prefs, [k]: on } })); }} />
        </label>
      ))}
    </div>
  );
}

export function NotificationsPage() {
  const app = useApp();
  const { setToast } = useSession();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'all');
  const [prefs, setPrefs] = useState(false);
  const list = app.data.notices.filter((n) => tab === 'all' || (tab === 'unread' ? !n.read : n.type === tab));
  return (
    <>
      <Title action={<div className="title-actions"><button className="btn soft sm" disabled={!app.unread} onClick={() => { app.readNotice('all'); setToast('All notifications marked as read'); }}><CheckCheck size={17} /> Mark all read</button><button className="btn soft sm" onClick={() => setPrefs(true)}><Settings2 size={17} /> Preferences</button></div>}>Notifications</Title>
      <Tabs items={TABS.map(([k, l]) => [k, k === 'unread' && app.unread ? `${l} (${app.unread})` : l] as const)} value={tab} onChange={setTab} />
      <div className="rows">
        {list.map((n) => {
          const [I, tone, label] = NOTICE_LOOK[n.type];
          return (
            <div key={n.id} className={`row-card notice${n.read ? '' : ' unread'}`}>
              <span className={`n-ico ${tone}`}><I size={20} /></span>
              <Link className="grow" to={n.to} onClick={() => app.readNotice([n.id])}><b>{n.title}</b><small>{n.text}</small><small>{label} • {fmtDate(n.at)}, {n.at.slice(11, 16)}</small></Link>
              {!n.read && <span className="dot" aria-label="Unread" />}
              <button onClick={() => app.readNotice([n.id], !n.read)} aria-label={n.read ? 'Mark as unread' : 'Mark as read'} title={n.read ? 'Mark as unread' : 'Mark as read'}><MailOpen size={19} /></button>
              <button onClick={() => app.removeNotice(n.id)} aria-label="Delete notification" title="Delete"><Trash2 size={19} /></button>
            </div>
          );
        })}
        {!list.length && <Empty mascot title={tab === 'unread' ? 'No unread notifications' : 'Nothing here yet'}>{tab === 'unread' ? 'You are all caught up.' : 'New reminders and replies will appear here.'}</Empty>}
      </div>
      {prefs && <Modal title="Notification preferences" onClose={() => setPrefs(false)}><PrefsForm /><p className="muted"><BellOff size={15} /> Turning a type off stops new notifications of that type.</p><div className="finish"><button className="btn" onClick={() => setPrefs(false)}>Done</button></div></Modal>}
    </>
  );
}
