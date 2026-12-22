import { Download, PlayCircle, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { call } from '../api';
import { SubjectIcon, TeacherBoard } from '../components/Art';
import { Icon, LiveBadge, type IconName } from '../components/Icon';
import { downloadNotes } from '../components/Resources';
import { Crumbs, Empty, Notice, Tabs } from '../components/ui';
import type { LiveClass } from '../data/types';
import { timeText, useAction, useApp, useSession, when } from '../state';

/** Next-class tiles alternate between the two supplied designs. */
const NEXT_ICONS: IconName[] = ['classCalendar', 'classNotes'];
const span = (c: LiveClass) => `${when(c.starts)} – ${timeText(c.ends)}`;
const day = (x: string) => new Date(x).toDateString();

/** Class status changes while the page is open, so it is checked more often here. */
function useFreshClasses() {
  const { refresh } = useApp();
  useEffect(() => {
    const look = () => { if (!document.hidden) refresh().catch(() => {}); };
    look();
    const t = setInterval(look, 20_000);
    return () => clearInterval(t);
  }, [refresh]);
}

function Join({ c }: { c: LiveClass }) {
  const app = useApp();
  const a = useAction();
  // Records attendance only. No meeting service is connected, so nothing opens.
  const join = () => void a.run(async () => {
    await call('POST', `/live/${c.id}/join`);
    app.refresh().catch(() => {});
  }, 'You joined the class. Your attendance is recorded.');
  return <><button className="btn" disabled={a.busy} onClick={join}><Video size={22} /> {c.joined ? 'Join Again' : 'Join Class'}</button>{a.error && <p className="form-error" role="alert">{a.error}</p>}</>;
}

function Bell({ c }: { c: LiveClass }) {
  const app = useApp();
  const { setToast } = useSession();
  return <button className={`bell${c.reminder ? ' on' : ''}`} aria-pressed={c.reminder} aria-label={`Reminder for ${c.title}`} onClick={async () => { if (await app.setReminder(c.id, !c.reminder)) setToast(c.reminder ? 'Reminder removed.' : 'We will remind you before the class starts.'); }}><Icon name="bell" size={34} /></button>;
}

const RECORDING_OFF = 'Recordings are not connected in this version.';

export function LivePage() {
  const app = useApp();
  const { setToast } = useSession();
  const noRecording = () => setToast(RECORDING_OFF);
  useFreshClasses();
  const [tab, setTab] = useState(0);
  const coming = app.live.filter((c) => c.status === 'live' || c.status === 'scheduled');
  const [first, ...next] = coming;
  const off = app.live.filter((c) => c.status === 'cancelled' && new Date(c.ends) > new Date());
  const past = app.live.filter((c) => c.status === 'ended').reverse();
  const recorded = past.filter((c) => c.recording);
  const lessons = app.subjects.flatMap((s) => s.chapters.map((t, i) => ({ s, n: i + 1, t, l: app.lesson(s.id, i + 1) }))).filter((c) => c.l);
  return (
    <>
      <h1>Live Classes</h1>
      <Tabs items={['Upcoming', 'Recordings', 'Resources']} value={tab} onChange={setTab} />
      {tab === 0 && (
        <>
          {first ? (
            <section className="card live">
              <div className="thumb"><TeacherBoard />{first.status === 'live' && <LiveBadge />}</div>
              <div><h2>{first.title}</h2><p className="topic">{first.topic}</p><p>{span(first)}</p><p>By {first.teacher}</p>
                {first.status === 'live' ? <Join c={first} /> : <><p className="muted">You can join when your teacher starts the class.</p><Link className="btn ghost" to={`/live/${first.id}`}>Details</Link></>}</div>
            </section>
          ) : <Empty title="No live classes planned">When your teacher schedules a class, it appears here and you get a notification.</Empty>}
          {next.length + off.length > 0 && <h2 className="sub">Next Classes</h2>}
          <div className="rows">
            {next.map((c, i) => (
              <div className="row" key={c.id}><Icon name={NEXT_ICONS[i % NEXT_ICONS.length]} size={52} /><Link className="row-t" to={`/live/${c.id}`}><b>{c.title}</b>{when(c.starts)}, {c.teacher}</Link>{c.status === 'live' ? <span className="pill red">Live now</span> : <Bell c={c} />}</div>
            ))}
            {off.map((c) => <div className="row" key={c.id}><Icon name="classCalendar" size={52} /><span className="row-t"><b>{c.title}</b>Was {when(c.starts)}</span><span className="pill red">Cancelled</span></div>)}
          </div>
          {past.length > 0 && (
            <><h2 className="sub">Past Classes</h2><div className="rows">
              {past.slice(0, 10).map((c) => { const here = c.attendance ?? (c.joined ? 'present' : 'absent'); return <div className="row" key={c.id}><Icon name="classCalendar" size={52} /><Link className="row-t" to={`/live/${c.id}`}><b>{c.title}</b>{when(c.starts)}, {c.teacher}</Link><span className={`pill ${here === 'absent' ? 'grey' : here === 'late' ? 'amber' : 'green'}`}>{here === 'absent' ? 'Missed' : here === 'late' ? 'Late' : 'Attended'}</span></div>; })}
            </div></>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          {recorded.length > 0 && <><h2 className="sub">Class recordings</h2><div className="rows">{recorded.map((c) => <button key={c.id} className="row" onClick={noRecording}><SubjectIcon id={c.subject} size={46} /><span className="row-t"><b>{c.title}</b>{when(c.starts)}, {c.teacher}</span><PlayCircle size={32} className="violet" /></button>)}</div></>}
          {lessons.length > 0 && <><h2 className="sub">Chapter videos</h2><div className="rows">{lessons.map((c) => <Link key={c.s.id + c.n} className="row" to={`/learning/${c.s.id}/${c.n}/video`}><SubjectIcon id={c.s.id} size={46} /><span className="row-t"><b>{c.s.name} – Chapter {c.n}</b>{c.t}</span><PlayCircle size={32} className="violet" /></Link>)}</div></>}
        </>
      )}
      {tab === 2 && <div className="rows">{lessons.map((c) => <button key={c.s.id + c.n} className="row" onClick={() => downloadNotes(`${c.s.name} – Chapter ${c.n} ${c.t}`, c.l!)}><Icon name="classNotes" size={50} /><span className="row-t"><b>{c.s.name} – Chapter {c.n} notes</b>{c.t}</span><Download size={26} className="violet" /></button>)}</div>}
      {tab > 0 && !lessons.length && !recorded.length && <Empty title="Nothing here yet" />}
    </>
  );
}

/** One class: its real status, the way in, and the student's attendance. The meeting itself opens in the school's meeting service. */
export function ClassroomPage() {
  const app = useApp();
  const { setToast } = useSession();
  useFreshClasses();
  const { id } = useParams();
  const c = app.live.find((x) => x.id === id);
  if (!c) return <Navigate to="/live" replace />;
  const late = c.status === 'scheduled' && new Date(c.starts) < new Date();
  return (
    <>
      <Crumbs back="/live" items={[{ label: 'Live Classes', to: '/live' }, { label: c.title }]} />
      <section className="card live">
        <div className="thumb"><TeacherBoard />{c.status === 'live' && <LiveBadge />}</div>
        <div>
          <h1>{c.title}</h1><p className="topic">{c.topic}</p>
          <p>{day(c.starts) === day(c.ends) ? span(c) : when(c.starts)}</p><p>By {c.teacher}</p>
          {c.status === 'live' && <Join c={c} />}
          {c.status === 'scheduled' && <div className="acts tight"><Bell c={c} /><span>{c.reminder ? 'Reminder on' : 'Remind me'}</span></div>}
          {c.status === 'ended' && c.recording && <button className="btn" onClick={() => setToast(RECORDING_OFF)}><PlayCircle size={22} /> Watch Recording</button>}
        </div>
      </section>
      {c.status === 'live' && <Notice kind="good"><b>The class is live.</b> {c.started_at && `It started at ${timeText(c.started_at)}. `}Joining records your attendance.</Notice>}
      {c.status === 'scheduled' && <Notice>{late ? 'Your teacher has not started the class yet.' : 'The Join button appears here when your teacher starts the class.'} This page updates by itself.</Notice>}
      {c.status === 'cancelled' && <Notice kind="warn"><b>Your teacher cancelled this class.</b></Notice>}
      {c.status === 'missed' && <Notice kind="warn">This class did not take place.</Notice>}
      {c.status === 'ended' && <Notice>This class has ended. {c.recording ? '' : 'If your teacher adds a recording, it appears here.'}</Notice>}
      {(c.joined || c.attendance) && <section className="card pad"><h2>Your attendance</h2><p>{c.joined ? `You joined at ${timeText(c.joined)}.` : ''} {c.attendance && `Your teacher marked you ${c.attendance}.`}</p></section>}
    </>
  );
}
