import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useMyLiveSessions, useMyRecordings, type LiveSession, type Recording } from '@als/api-client';
import { img } from '../../assets';
import { EmptyState, ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { JoinLiveButton } from '../../components/JoinLiveButton';
import { AsgCrumbs as Crumbs } from '../assignments/common';
import { P } from '../../paths';
import { formatDate, formatTime } from '@/modules/student/common/format';
import { liveBadge, livePath, ReminderButton, timeRange, whenShort } from './common';

const byStart = (a: LiveSession, b: LiveSession) => a.startsAt.localeCompare(b.startsAt);

/* ---------------------------------------------------------------- screen 1: hub */
export function LiveHub() {
  const q = useMyLiveSessions();
  const liveNow = q.data?.find((s) => s.status === 'live');
  const cards = [
    { to: liveNow ? livePath.join(liveNow.id) : livePath.now, icon: 'icons/live/live-mode-join.webp', title: 'Join Live Class', desc: liveNow ? `${liveNow.title} is live now` : 'Enter active classroom' },
    { to: livePath.upcoming, icon: 'icons/live/live-mode-upcoming.webp', title: 'Upcoming Classes', desc: 'View schedule & reminders' },
    { to: livePath.history('completed'), icon: 'icons/live/live-mode-myclasses.webp', title: 'My Classes', desc: 'Attended sessions history' },
    { to: livePath.history('recordings'), icon: 'icons/live/live-mode-recordings.webp', title: 'Recordings', desc: 'Replay past lessons' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen1">
      <div className="qz-card qz-dashboard hub-card">
        <div className="qz-dash-head">
          <h1 className="als-visually-hidden">Live Classes</h1>
          <img src={img('signs/live-sign.webp')} alt="" className="qz-wood-sign" />
          <p className="qz-tagline">Join real-time classes with your teacher, ask doubts and learn together!</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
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
      </div>
    </div>
  );
}

/** /live/now: the class that is live, or a friendly "nothing live" card. */
export function LiveNow() {
  const q = useMyLiveSessions();
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={3} />;
  const live = q.data.find((s) => s.status === 'live');
  if (live) return <Navigate to={livePath.join(live.id)} replace />;
  const next = q.data.filter((s) => s.status === 'upcoming').sort(byStart)[0];
  return (
    <MessageCard
      title="No class is live right now"
      body={next ? `Your next class is ${next.title}, ${whenShort(next)}. You can join 10 minutes before it starts.` : 'There are no classes scheduled yet.'}
      fox="characters/hedgehog-mascot.webp"
      action={<Link className="qz-btn" to={livePath.upcoming}>See upcoming classes</Link>}
    />
  );
}

/* ---------------------------------------------------------------- screen 2: upcoming */
export function LiveUpcoming() {
  const q = useMyLiveSessions();
  const list = (q.data ?? []).filter((s) => s.status === 'live' || s.status === 'upcoming').sort(byStart);
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen2">
      <Crumbs items={[{ label: 'Live Classes', to: livePath.hub }, { label: 'Upcoming Classes' }]} />
      <div className="view-dashboard-card">
        <h1 className="section-title-bold">Upcoming Live Classes</h1>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={3} />
        ) : list.length === 0 ? (
          <EmptyState title="No classes scheduled" body="When your teacher plans a live class, it will show up here." />
        ) : (
          <ul className="live-classes-schedule-list als-unstyled-list">
            {list.map((s) => (
              <li key={s.id} className={`live-schedule-card${s.status === 'live' ? ' active-live-row' : ''}`}>
                <div className="live-subj-badge-3d">
                  <img src={img(liveBadge(s.subjectTheme))} alt="" className="live-subj-icon-img" />
                </div>
                <div className="live-schedule-info">
                  <h2 className="live-card-title">
                    <Link to={livePath.session(s.id)} className="als-plain-link">{s.title}</Link>
                  </h2>
                  <p className="live-card-sub">{s.classLabel}</p>
                </div>
                <div className="live-time-pill">
                  <img src={img('icons/live/live-mode-upcoming.webp')} className="pill-mini-icon" alt="" /> {whenShort(s)}
                </div>
                {s.status === 'live' ? (
                  <Link className="btn-live-join-green" to={livePath.join(s.id)} aria-label={`Join ${s.title}`}>Join ▶</Link>
                ) : (
                  <ReminderButton s={s} />
                )}
              </li>
            ))}
          </ul>
        )}
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

function useSession(id: string) {
  const q = useMyLiveSessions();
  return { q, s: q.data?.find((x) => x.id === id) };
}

/* ---------------------------------------------------------------- screen 3 (details) / screen 7 (completed) */
export function LiveSessionPage() {
  const { sessionId = '' } = useParams();
  const { q, s } = useSession(sessionId);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} />;
  if (!s) return <NotFound />;
  if (s.status === 'completed') return <LiveCompleted s={s} />;
  if (s.status === 'cancelled')
    return <MessageCard title="Class cancelled" body={`${s.title} on ${formatDate(s.startsAt)} was cancelled by your teacher.`} action={<Link className="qz-btn" to={livePath.upcoming}>See upcoming classes</Link>} />;
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen3">
      <Crumbs items={[{ label: 'Live Classes', to: livePath.upcoming }, { label: s.title }]} />
      <div className="view-dashboard-card live-details-card">
        <div className="live-details-layout">
          <div className="live-chalkboard-preview">
            <div className="live-board-card live-board-green" role="img" aria-label={`${s.title} board`}>
              <span className="board-topic-tag">{s.classLabel.split('•').pop()?.trim() ?? s.subjectName}</span>
              <div className="board-eq-row">{s.topicPreview ?? s.title}</div>
            </div>
          </div>
          <div className="live-details-meta">
            <h1 className="live-detail-heading">{s.title}</h1>
            <p className="live-detail-sub">{s.classLabel}</p>
            <dl className="live-meta-list">
              <div className="meta-item">
                <img src={img('icons/live/live-mode-upcoming.webp')} className="detail-inline-icon" alt="" />
                <dt className="meta-label">Date :</dt>
                <dd className="meta-val">{formatDate(s.startsAt)}</dd>
              </div>
              <div className="meta-item">
                <img src={img('icons/ach-clock.webp')} className="detail-inline-icon" alt="" />
                <dt className="meta-label">Time :</dt>
                <dd className="meta-val">{timeRange(s)}</dd>
              </div>
              <div className="meta-item">
                <img src={img('characters/teacher-512.webp')} className="detail-inline-icon circle-avatar" alt="" />
                <dt className="meta-label">Teacher :</dt>
                <dd className="meta-val">{s.teacherName}</dd>
              </div>
            </dl>
            {s.status === 'live' ? (
              <Link className="btn-start-quiz-green-giant btn-join-details" to={livePath.join(s.id)}>Join Live Class ▶</Link>
            ) : (
              <>
                <p className="als-exam-note">You can join 10 minutes before the class starts.</p>
                <ReminderButton s={s} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LiveCompleted({ s }: { s: LiveSession }) {
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen7">
      <div className="view-dashboard-card live-completed-card">
        <div className="completed-check-giant-ring">
          <img src={img('icons/ach-green-check.webp')} className="completed-check-3d-img" alt="" />
        </div>
        <h1 className="completed-heading">Live Class Completed!</h1>
        <h2 className="completed-subheading">
          {s.title} | {s.classLabel}
        </h2>
        <div className="completed-actions-row">
          {s.recordingId ? (
            <>
              <Link className="btn-live-action-card" to={livePath.recording(s.recordingId)}>
                <img src={img('icons/live/live-mode-recordings.webp')} className="action-btn-3d-img" alt="" />
                <span>View Recording</span>
              </Link>{' '}
              <Link className="btn-live-action-card" to={`${livePath.recording(s.recordingId)}?tab=notes`}>
                <img src={img('icons/ach-clipboard-blue.webp')} className="action-btn-3d-img" alt="" />
                <span>Class Notes</span>
              </Link>{' '}
            </>
          ) : (
            <p className="als-exam-note" role="note">The recording will appear here when your teacher shares it.</p>
          )}
          <Link className="btn-live-action-card" to={`${P.quizzes}/subjects/${s.subjectId}?mode=practice`}>
            <img src={img('icons/quiz-mode-practice.webp')} className="action-btn-3d-img" alt="" />
            <span>Practice Quiz</span>
          </Link>
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-cheer-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 4: get ready + join (opens the provider in a new tab) */
export function LiveJoin() {
  const { sessionId = '' } = useParams();
  const { q, s } = useSession(sessionId);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={3} />;
  if (!s) return <NotFound />;
  if (s.status !== 'live') return <Navigate to={livePath.session(s.id)} replace />;
  // Camera starts off and the microphone muted; the class room (provider) applies these settings.
  const rows: [icon: string, label: string, ok: boolean, note: string][] = [
    ['icons/live/ctrl-cam.webp', 'Camera (Optional)', true, 'Off when you join'],
    ['icons/live/ctrl-mic-muted.webp', 'Microphone', true, 'Muted when you join'],
    ['icons/live/live-mode-recordings.webp', 'Internet Connection', online, online ? 'Connected' : 'You are offline'],
  ];
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen4">
      <div className="view-dashboard-card live-prep-card">
        <div className="prep-cam-circle-giant">
          <img src={img('icons/live/live-mode-join.webp')} className="prep-cam-img" alt="" />
        </div>
        <h1 className="prep-heading">Get Ready for the Live Class!</h1>
        <p className="als-visually-hidden">{s.title}, {timeRange(s)}, with {s.teacherName}.</p>
        <ul className="prep-checklist-box als-unstyled-list">
          {rows.map(([icon, label, ok, note]) => (
            <li className="prep-check-row" key={label}>
              <div className="prep-row-left">
                <img src={img(icon)} className="prep-icon-3d" alt="" />
                <span>
                  {label} <span className="als-prep-note">{note}</span>
                </span>
              </div>
              {ok ? <img src={img('icons/ach-green-check.webp')} className="prep-check-pill" alt="Ready" /> : <span className="prep-check-pill als-prep-bad" role="img" aria-label="Not ready">✕</span>}
            </li>
          ))}
        </ul>
        <JoinLiveButton sessionId={s.id} className="btn-start-quiz-green-giant">
          Join Now ▶
        </JoinLiveButton>
        <p className="als-exam-note">The class opens in a new tab.</p>{' '}
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 9: my classes */
export function LiveHistory() {
  const [params] = useSearchParams();
  const tab = (['upcoming', 'completed', 'recordings'] as const).find((t) => t === params.get('tab')) ?? 'completed';
  const q = useMyLiveSessions();
  const all = q.data ?? [];
  const upcoming = all.filter((s) => s.status === 'upcoming' || s.status === 'live').sort(byStart);
  const completed = all.filter((s) => s.status === 'completed').sort((a, b) => byStart(b, a));
  const list = tab === 'upcoming' ? upcoming : tab === 'recordings' ? completed.filter((s) => s.recordingId) : completed;
  const tabs = [
    { id: 'upcoming', icon: 'icons/live/live-mode-upcoming.webp', label: `Upcoming (${upcoming.length})` },
    { id: 'completed', icon: 'icons/ach-green-check.webp', label: `Completed (${completed.length})` },
    { id: 'recordings', icon: 'icons/live/live-mode-recordings.webp', label: 'Recordings' },
  ] as const;
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen9">
      <Crumbs items={[{ label: 'Live Classes', to: livePath.hub }, { label: tab === 'recordings' ? 'Recordings' : 'My Classes' }]} />
      <div className="view-dashboard-card">
        <h1 className="als-visually-hidden">{tab === 'recordings' ? 'Recordings' : 'My Classes'}</h1>
        <nav className="history-filter-strip" aria-label="Show">
          {tabs.map((t) => (
            <Link key={t.id} to={livePath.history(t.id)} replace className={`history-tab-pill${tab === t.id ? ' active-hist-pill' : ''}`} aria-current={tab === t.id ? 'page' : undefined}>
              <img src={img(t.icon)} className="pill-mini-icon" alt="" /> {t.label}
            </Link>
          ))}
        </nav>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={3} />
        ) : list.length === 0 ? (
          <EmptyState title={tab === 'recordings' ? 'No recordings yet' : 'Nothing here yet'} body={tab === 'recordings' ? 'Your teacher shares recordings after class.' : 'Classes will show up here.'} />
        ) : (
          <ul className="live-history-list als-unstyled-list">
            {list.map((s) => (
              <li className="live-history-item" key={s.id}>
                <div className="live-subj-badge-3d">
                  <img src={img(liveBadge(s.subjectTheme))} className="live-subj-icon-img" alt="" />
                </div>
                <div className="history-item-info">
                  <h2 className="history-item-title">{s.title}</h2>
                  <p className="history-item-date">
                    {formatDate(s.startsAt)}, {formatTime(s.startsAt, true)}
                  </p>
                </div>
                {s.status === 'completed' ? (
                  <span className="ch-status-pill pill-completed">
                    <img src={img('icons/ach-green-check.webp')} className="status-icon-inline" alt="" /> {s.attended ? 'Completed' : 'Missed'}
                  </span>
                ) : (
                  <span className="ch-status-pill">{whenShort(s)}</span>
                )}{' '}
                {s.status === 'completed' && s.recordingId ? (
                  <Link className="btn-history-view-watch" to={livePath.recording(s.recordingId)} aria-label={`Watch ${s.title}`}>Watch ▶</Link>
                ) : s.status === 'completed' ? (
                  <span className="als-rec-pending">Recording not shared yet</span>
                ) : (
                  <Link className="btn-history-view-watch" to={livePath.session(s.id)} aria-label={`Open ${s.title}`}>Open ▶</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 8: recording + resources */
const DOC_ICON: Record<string, string> = { pdf: 'icons/live/doc-pdf.webp', slides: 'icons/live/doc-ppt.webp', worksheet: 'icons/live/doc-doc.webp' };

export function LiveRecording() {
  const { recordingId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (['recording', 'notes', 'resources'] as const).find((t) => t === params.get('tab')) ?? 'recording';
  const q = useMyRecordings();
  const [playing, setPlaying] = useState(false);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} />;
  const rec = q.data.find((r) => r.id === recordingId);
  if (!rec) return <NotFound what="recording" />;
  const docs = tab === 'notes' ? rec.resources.filter((r) => /note/i.test(r.title)) : rec.resources;
  const mins = Math.round(rec.durationSec / 60);
  const tabs = [
    { id: 'recording', icon: 'icons/live/live-mode-recordings.webp', label: 'Recording' },
    { id: 'notes', icon: 'icons/ach-clipboard-blue.webp', label: 'Class Notes' },
    { id: 'resources', icon: 'icons/ach-document.webp', label: 'Resources' },
  ] as const;
  return (
    <div className="flow-screen-panel active-screen" id="liveScreen8">
      <Crumbs items={[{ label: 'Live Classes', to: livePath.hub }, { label: 'Recordings', to: livePath.history('recordings') }, { label: rec.title }]} />
      <div className="view-dashboard-card">
        <h1 className="als-visually-hidden">{rec.title} recording</h1>
        <div className="resources-tabs-strip" role="tablist" aria-label="Recording and resources">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`res-tab-pill${tab === t.id ? ' active-res-pill' : ''}`}
              onClick={() => setParams(t.id === 'recording' ? {} : { tab: t.id }, { replace: true })}
            >
              <img src={img(t.icon)} className="pill-mini-icon" alt="" /> {t.label}
            </button>
          ))}
        </div>
        <div className="resources-body-split">
          {tab === 'recording' && (
            <div className="res-video-player-wrap">
              <div className="video-mock-screen-box">
                {playing ? (
                  // Played from the signed URL the API gave us; controls are the browser's own (keyboard and captions ready).
                  <video className="als-rec-video" src={rec.url} controls autoPlay playsInline controlsList="nodownload" aria-label={`${rec.title} recording`} />
                ) : (
                  <div className="live-board-card live-board-green video-board-poster">
                    <span className="board-topic-tag">Recorded Lesson • {rec.title}</span>
                    <button className="video-center-play-giant" type="button" aria-label={`Play recording: ${rec.title}`} onClick={() => setPlaying(true)}>
                      ▶
                    </button>
                    <div className="board-sub-note">
                      Taught by {rec.teacherName} • {mins} mins
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          <Downloads docs={docs} />
        </div>
      </div>
    </div>
  );
}

function Downloads({ docs }: { docs: Recording['resources'] }) {
  return (
    <div className="res-downloads-list-card">
      <h2 className="downloads-title">Class Resources</h2>
      {docs.length === 0 ? (
        <p className="als-widget-empty">No files for this class.</p>
      ) : (
        <ul className="als-unstyled-list">
          {docs.map((d) => (
            <li key={d.id}>
              <a className="doc-download-row" href={d.url} download={d.title} target="_blank" rel="noopener noreferrer">
                <img src={img(DOC_ICON[d.kind] ?? 'icons/live/doc-doc.webp')} className="doc-badge-img" alt="" />
                <span>{d.title}</span>
                <span className="dl-arrow-icon" aria-hidden="true">⬇</span>
                <span className="als-visually-hidden">Download{d.sizeLabel ? `, ${d.sizeLabel}` : ''}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {docs.length > 1 && (
        <button type="button" className="btn-download-all-blue" onClick={() => downloadAll(docs)}>
          ⬇ Download All
        </button>
      )}
    </div>
  );
}

/** One click per file: browsers allow a short burst of downloads started from a user gesture. */
function downloadAll(docs: Recording['resources']) {
  docs.forEach((d, i) =>
    window.setTimeout(() => {
      const a = document.createElement('a');
      a.href = d.url;
      a.download = d.title;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, i * 300),
  );
}

function NotFound({ what = 'class' }: { what?: string }) {
  return <MessageCard title={`We couldn't find this ${what}`} body="It may be for another class, or it was removed." action={<Link className="qz-btn" to={livePath.hub}>Back to Live Classes</Link>} />;
}
