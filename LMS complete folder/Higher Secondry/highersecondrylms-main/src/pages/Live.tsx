import { CalendarPlus, Check, CirclePlay, Hand, LogOut, MessageSquareText, Mic, MicOff, PlayCircle, Radio, Send, Users, Video } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { Empty, Modal, Tabs, Title, useTab } from '../components/ui';
import { TEACHERS } from '../data/lms';
import { notesFor } from '../data/notes';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { clockNow, fmtTime, schedule, stateOf, type Session } from '../live';
import { dayPlus, fmtDate, today, useApp, useSession } from '../state';
import { Lecture } from './Materials';
import { PersonCard } from './Mentor';

const TABS = [['upcoming', 'Upcoming'], ['schedule', 'Subject-wise Schedule'], ['recordings', 'Recordings']] as const;
const dayName = (d: string) => (d === today() ? 'Today' : d === dayPlus(1) ? 'Tomorrow' : d === dayPlus(-1) ? 'Yesterday' : fmtDate(d));

function SessionRow({ s, onRecording }: { s: Session; onRecording?: (s: Session) => void }) {
  const app = useApp();
  const { setToast } = useSession();
  const st = stateOf(s);
  const title = `Live class: ${s.title} (${fmtTime(s.time)})`;
  const added = app.data.tasks.some((t) => t.date === s.date && t.title === title);
  const remind = () => {
    app.addTask({ date: s.date, title, minutes: s.minutes, sid: s.sid });
    app.addNotice({ type: 'live', title: 'Live class added to planner', text: `${s.title} • ${dayName(s.date)}, ${fmtTime(s.time)}`, to: '/live' });
    setToast('Added to your planner with a reminder');
  };
  const watched = app.data.watched.includes(s.id);
  return (
    <div className={`row-card session${st === 'live' ? ' is-live' : ''}`}>
      <SubjectIcon id={s.sid} size={30} />
      <span className="grow"><b>{s.title}</b><small>{s.kind === 'doubt' ? 'Doubt-clearing session' : `Chapter ${s.n}`} • {fmtTime(s.time)} – {fmtTime(s.end)} • {s.teacher.name}</small></span>
      {st === 'live' && <><span className="pill red live-dot">Live now</span><Link className="btn sm" to={`/live/${s.id}`}><Video size={17} /> Join</Link></>}
      {st === 'upcoming' && (added ? <span className="pill green"><Check size={14} /> In planner</span> : <button className="chip" onClick={remind} aria-label="Add to planner"><CalendarPlus size={17} /><span>Remind me</span></button>)}
      {st === 'ended' && onRecording && (notesFor(app.cls, s.sid, s.n).length
        ? <button className="chip" onClick={() => onRecording(s)}>{watched ? <Check size={16} /> : <PlayCircle size={17} />}<span>{watched ? 'Watch again' : 'Watch recording'}</span></button>
        : <span className="pill grey">Recording processing</span>)}
    </div>
  );
}

export function LivePage() {
  const app = useApp();
  const { patch } = useSession();
  const [tab, setTab] = useTab(['upcoming', 'schedule', 'recordings'] as const, 'upcoming');
  const [sid, setSid] = useState<SubjectId | 'all'>('all');
  const [rec, setRec] = useState<Session | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  const all = schedule(app);
  const live = all.filter((s) => stateOf(s) === 'live');
  const upcoming = all.filter((s) => stateOf(s) !== 'ended');
  const past = all.filter((s) => stateOf(s) === 'ended').reverse();
  const byDay = (list: Session[]) => [...new Set(list.map((s) => s.date))].map((d) => [d, list.filter((s) => s.date === d)] as const);
  const filtered = (list: Session[]) => list.filter((s) => sid === 'all' || s.sid === sid);
  return (
    <>
      <Title>Live Classes</Title>
      {live.length > 0 && (
        <section className="live-banner">
          <Radio size={26} />
          <div className="grow"><b>{live.length === 1 ? 'A class is live now' : `${live.length} classes are live now`}</b><small>{live.map((s) => `${s.title} with ${s.teacher.name}`).join(' • ')}</small></div>
          <Link className="btn accent" to={`/live/${live[0].id}`}><Video size={18} /> Join now</Link>
        </section>
      )}
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab !== 'upcoming' && <div className="chips">{(['all', ...app.subjects] as const).map((s) => <button key={s} className={`chip${sid === s ? ' on' : ''}`} aria-pressed={sid === s} onClick={() => setSid(s)}>{s === 'all' ? 'All subjects' : SUBJECT_NAMES[s]}</button>)}</div>}
      {tab === 'upcoming' && byDay(upcoming).map(([d, list]) => <section key={d} className="mt-s"><h2 className="day-h">{dayName(d)}</h2><div className="rows">{list.map((s) => <SessionRow key={s.id} s={s} />)}</div></section>)}
      {tab === 'upcoming' && !upcoming.length && <Empty mascot title="No live classes scheduled" />}
      {tab === 'schedule' && (
        <div className="split">
          <div>{byDay(filtered(upcoming)).map(([d, list]) => <section key={d} className="mt-s"><h2 className="day-h">{dayName(d)}</h2><div className="rows">{list.map((s) => <SessionRow key={s.id} s={s} />)}</div></section>)}{!filtered(upcoming).length && <Empty title="No sessions for this subject this week" />}</div>
          <section className="card pad"><h2>Your teachers</h2>{(sid === 'all' ? app.subjects : [sid]).map((s) => { const n = upcoming.filter((x) => x.sid === s).length; return <div key={s} className="teacher-row"><PersonCard p={TEACHERS[s]} note={`${SUBJECT_NAMES[s]} • ${n} session${n === 1 ? '' : 's'} this week`} /></div>; })}</section>
        </div>
      )}
      {tab === 'recordings' && <div className="rows">{filtered(past).map((s) => <SessionRow key={s.id} s={s} onRecording={setRec} />)}{!filtered(past).length && <Empty mascot title="No recordings yet" />}</div>}
      {rec && (
        <Modal title={`Recording: ${rec.title}`} onClose={() => setRec(null)}>
          <p className="muted">{dayName(rec.date)}, {fmtTime(rec.time)} • {rec.teacher.name}</p>
          <Lecture title={app.chapters(rec.sid)[rec.n - 1]} points={notesFor(app.cls, rec.sid, rec.n)} onEnd={() => patch((d) => ({ watched: [...new Set([...d.watched, rec.id])] }))} />
          <div className="finish"><button className="btn soft" onClick={() => { patch((d) => ({ watched: [...new Set([...d.watched, rec.id])] })); setRec(null); }}><Check size={17} /> Mark as watched</button></div>
        </Modal>
      )}
    </>
  );
}

/** Join-class interface: stage, teacher, participants and questions to the teacher. Video joins through your live-class provider. */
export function LiveRoomPage() {
  const app = useApp();
  const { setToast } = useSession();
  const go = useNavigate();
  const id = useParams().id;
  const s = schedule(app).find((x) => x.id === id);
  const [mic, setMic] = useState(false);
  const [hand, setHand] = useState(false);
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState<{ text: string; at: string }[]>([]);
  const [slide, setSlide] = useState(0);
  useEffect(() => { const t = setInterval(() => setSlide((x) => x + 1), 9000); return () => clearInterval(t); }, []);
  if (!s) return <Navigate to="/live" replace />;
  const st = stateOf(s);
  if (st !== 'live') return <><Title back="/live">{s.title}</Title><Empty mascot title={st === 'ended' ? 'This class has ended' : `This class starts at ${fmtTime(s.time)}`}>{st === 'ended' ? 'Watch the recording from the Recordings tab.' : 'Come back a few minutes before the start time.'}<div><Link className="btn soft" to={st === 'ended' ? '/live?tab=recordings' : '/live'}>Back to Live Classes</Link></div></Empty></>;
  const points = notesFor(app.cls, s.sid, s.n);
  const p = points.length ? points[slide % points.length] : null;
  const ask = (e: FormEvent) => { e.preventDefault(); const t = q.trim(); if (!t) return; setAsked([...asked, { text: t, at: clockNow() }]); setQ(''); setToast('Question sent to the teacher'); };
  return (
    <div className="room">
      <header className="room-top"><span className="pill red live-dot">Live</span><div className="grow"><h1>{s.title}</h1><small>{fmtTime(s.time)} – {fmtTime(s.end)} • {s.teacher.name}</small></div><span className="muted"><Users size={16} /> 38 students</span></header>
      <div className="room-body">
        <section className="stage">
          <div className="stage-screen">
            <span className="stage-tag"><CirclePlay size={15} /> Teacher’s screen</span>
            {p ? <>{p.term && <h2>{p.term}</h2>}<p>{p.text}</p></> : <><h2>{app.chapters(s.sid)[s.n - 1]}</h2><p>Class discussion in progress</p></>}
          </div>
          <div className="stage-teacher"><span className="initials big">{s.teacher.initials}</span><b>{s.teacher.name}</b><small>Presenting</small></div>
          <div className="room-controls">
            <button className={mic ? 'on' : ''} aria-pressed={mic} onClick={() => { setMic(!mic); setToast(mic ? 'Microphone off' : 'Microphone on — the teacher can unmute the class'); }}>{mic ? <Mic size={20} /> : <MicOff size={20} />}<span>{mic ? 'Mute' : 'Unmute'}</span></button>
            <button className={hand ? 'on' : ''} aria-pressed={hand} onClick={() => { setHand(!hand); setToast(hand ? 'Hand lowered' : 'Hand raised'); }}><Hand size={20} /><span>{hand ? 'Lower hand' : 'Raise hand'}</span></button>
            <button className="leave" onClick={() => { setToast('You left the class'); go('/live'); }}><LogOut size={20} /><span>Leave</span></button>
          </div>
        </section>
        <aside className="card room-side">
          <PersonCard p={s.teacher} note={`${SUBJECT_NAMES[s.sid]} • Chapter ${s.n}`} />
          <h3><MessageSquareText size={18} /> Ask the teacher</h3>
          <p className="muted small-note">Questions go to the teacher only.</p>
          <div className="room-qs">{asked.map((x, i) => <div key={i} className="msg me"><p>{x.text}</p><small>{fmtTime(x.at)} • waiting for answer</small></div>)}{!asked.length && <p className="muted">No questions yet.</p>}</div>
          <form className="add-task" onSubmit={ask}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a question" aria-label="Question for the teacher" maxLength={300} /><button className="btn soft" aria-label="Send"><Send size={18} /></button></form>
        </aside>
      </div>
    </div>
  );
}
