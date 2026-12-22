import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, type AppNotification } from '@als/api-client';
import { img } from '../../assets';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';
import { P } from '../../paths';
import { relativeDayTime } from '@/modules/student/common/format';

const KIND: Record<AppNotification['kind'], [icon: string, label: string]> = {
  assignment: ['📝', 'Assignment'],
  exam: ['🏁', 'Exam'],
  live: ['📹', 'Live class'],
  achievement: ['🏆', 'Achievement'],
  announcement: ['📣', 'From school'],
  lumi: ['🦊', 'Ask Lumi'],
};

/** /student/primary/notifications: the bell's list. Opening one marks it read on the server. */
export default function NotificationsPage() {
  const q = useNotifications();
  const markOne = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const onlyUnread = sp.get('show') === 'unread';
  const list = q.data ?? [];
  const unread = list.filter((n) => !n.read).length;
  const shown = onlyUnread ? list.filter((n) => !n.read) : list;

  const open = (n: AppNotification) => {
    playSound('pop');
    if (!n.read) markOne.mutate(n.id);
    if (n.link) navigate(P.fromPortal(n.link));
  };

  return (
    <section className="app-view active" id="view-notifications">
      <div className="view-dashboard-card als-notif-card">
        <div className="als-notif-head">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="als-notif-fox" />
          <div>
            <h1 className="section-title-bold">Notifications</h1>
            <p className="als-notif-sub" aria-live="polite">
              {q.data ? (unread ? `You have ${unread} new ${unread === 1 ? 'message' : 'messages'}.` : "You're all caught up!") : ' '}
            </p>
          </div>
        </div>
        <div className="als-notif-tools">
          <div className="report-period-pill-bar" role="group" aria-label="Show">
            <button type="button" className={`period-pill${onlyUnread ? '' : ' active-period'}`} aria-pressed={!onlyUnread} onClick={() => setSp({}, { replace: true })}>
              All
            </button>
            <button type="button" className={`period-pill${onlyUnread ? ' active-period' : ''}`} aria-pressed={onlyUnread} onClick={() => setSp({ show: 'unread' }, { replace: true })}>
              New ({unread})
            </button>
          </div>
          <button type="button" className="qz-btn qz-btn-white" disabled={!unread || markAll.isPending} onClick={() => markAll.mutate()}>
            ✓ Mark all as read
          </button>
        </div>

        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={4} label="Loading notifications…" />
        ) : shown.length === 0 ? (
          <EmptyState
            title={onlyUnread ? 'No new messages' : 'No notifications yet'}
            body={onlyUnread ? 'You have read everything. Well done!' : 'News about your assignments, exams and live classes will show up here.'}
            action={<Link className="qz-btn qz-btn-green" to={P.home}>Go Home</Link>}
          />
        ) : (
          <ul className="als-unstyled-list als-notif-list">
            {shown.map((n) => {
              const [icon, label] = KIND[n.kind];
              const content = (
                <>
                  <span className="als-notif-icon" aria-hidden="true">{icon}</span>
                  <span className="als-notif-main">
                    <span className="als-notif-title">
                      {!n.read && <span className="als-visually-hidden">New: </span>}
                      {n.title}
                    </span>
                    <span className="als-notif-body">{n.body}</span>
                    <span className="als-notif-meta">
                      {label} · <time dateTime={n.createdAt}>{relativeDayTime(n.createdAt)}</time>
                    </span>
                  </span>
                  {!n.read && <span className="als-notif-dot" aria-hidden="true" />}
                </>
              );
              return (
                <li key={n.id} className={`als-notif-item${n.read ? '' : ' als-unread'}`}>
                  {n.link ? (
                    <button type="button" className="als-notif-row" onClick={() => open(n)}>
                      {content}
                      <span className="subj-row-arrow" aria-hidden="true">›</span>
                    </button>
                  ) : (
                    <div className="als-notif-row">
                      {content}
                      {!n.read && (
                        <button type="button" className="qz-btn qz-btn-white als-notif-mark" onClick={() => markOne.mutate(n.id)}>
                          Mark as read
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
