import { Play, Plus, Square, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { call } from '../api';
import { Crumbs, Empty, Field, Notice, Wait } from '../components/ui';
import { timeText, useAction, useLoad, useSession, when } from '../state';
import { fromField, useStaff } from './TeachApp';

interface Session { id: string; title: string; topic: string; starts: string; ends: string; status: 'scheduled' | 'live' | 'ended' | 'cancelled' | 'missed'; join_url: string; recording: string | null; grade: number; section: string; subject: string; teacher: string; joined: number }
const TONE = { scheduled: ['violet-pill', 'Scheduled'], live: ['red', 'Live now'], ended: ['grey', 'Ended'], cancelled: ['grey', 'Cancelled'], missed: ['amber', 'Not started'] } as const;

export function LiveTeach() {
  const { data, error, reload } = useLoad<Session[]>('/teach/live');
  const [add, setAdd] = useState(false);
  return (
    <>
      <header className="head"><h1>Live Classes</h1>{!add && <button className="btn" onClick={() => setAdd(true)}><Plus size={22} /> Schedule class</button>}</header>
      {add && <NewClass close={() => setAdd(false)} done={reload} />}
      {!data ? <Wait error={error} retry={reload} /> : data.length ? <div className="stack">{data.map((l) => <Item key={l.id + l.status} l={l} done={reload} />)}</div> : <Empty title="No classes yet">Schedule one and the class is notified.</Empty>}
    </>
  );
}

function NewClass({ close, done }: { close: () => void; done: () => Promise<void> }) {
  const s = useStaff();
  const a = useAction();
  const [f, setF] = useState({ pair: '0', title: '', topic: '', starts: '', minutes: '60' });
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const send = (e: FormEvent) => {
    e.preventDefault();
    void a.run(async () => {
      const t = s.teaching[Number(f.pair)];
      if (!t) throw new Error('Choose a class.');
      if (!f.starts) throw new Error('Choose a start time.');
      await call('POST', '/teach/live', { classId: t.class_id, subjectId: t.subject_id, title: f.title, topic: f.topic, starts: fromField(f.starts), minutes: Number(f.minutes) });
      await done();
      close();
    }, 'Class scheduled. Students were notified.');
  };
  return (
    <form className="card pad form" onSubmit={send}><h2>Schedule class</h2>
      <div className="grid2">
        <Field label="Class and subject"><select value={f.pair} onChange={(e) => set({ pair: e.target.value })}>{s.teaching.map((t, i) => <option key={i} value={i}>{s.pairName(t)}</option>)}</select></Field>
        <Field label="Title"><input maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Mathematics – Chapter 3" /></Field>
        <Field label="Topic"><input maxLength={200} value={f.topic} onChange={(e) => set({ topic: e.target.value })} /></Field>
        <Field label="Starts"><input type="datetime-local" value={f.starts} onChange={(e) => set({ starts: e.target.value })} /></Field>
        <Field label="Length (minutes)"><input type="number" min={10} max={300} value={f.minutes} onChange={(e) => set({ minutes: e.target.value })} /></Field>
      </div>
      {a.error && <p className="form-error" role="alert">{a.error}</p>}
      <div className="acts tight"><button className="btn" disabled={a.busy}>Schedule</button><button type="button" className="btn ghost" onClick={close}>Cancel</button></div>
    </form>
  );
}

function Item({ l, done }: { l: Session; done: () => Promise<void> }) {
  const a = useAction();
  const { setToast } = useSession();
  const [sure, setSure] = useState(false);
  const act = (action: string, text: string, body?: unknown) => a.run(async () => { await call('POST', `/teach/live/${l.id}/${action}`, body); await done(); }, text);
  // No meeting service is connected, so starting a class opens nothing.
  const start = () => void act('start', 'The class is live. Students were notified.');
  return (
    <section className="card pad">
      <header className="head"><div><h2>{l.title}</h2><p>{l.grade}-{l.section}, {l.subject} • {when(l.starts)} – {timeText(l.ends)} • {l.teacher}</p>{l.topic && <p className="muted">{l.topic}</p>}</div><span className={`pill ${TONE[l.status][0]}`}>{TONE[l.status][1]}</span></header>
      {a.error && <p className="form-error gap" role="alert">{a.error}</p>}
      <div className="acts">
        {l.status === 'scheduled' && <><button className="btn sm" disabled={a.busy} onClick={start}><Play size={18} /> Start class</button>{sure ? <button className="btn danger sm" disabled={a.busy} onClick={() => act('cancel', 'Cancelled. Students were notified.')}>Yes, cancel it</button> : <button className="btn ghost sm" onClick={() => setSure(true)}>Cancel class</button>}</>}
        {l.status === 'live' && <><button className="btn sm" onClick={() => setToast('The meeting service is not connected in this version.')}>Open meeting</button><button className="btn danger sm" disabled={a.busy} onClick={() => act('end', 'Class ended.')}><Square size={18} /> End class</button></>}
        {(l.status === 'live' || l.status === 'ended') && <Link className="btn ghost sm" to={`/teach/live/${l.id}`}><UsersRound size={18} /> Attendance ({l.joined} joined)</Link>}
      </div>
    </section>
  );
}

type Att = 'present' | 'late' | 'absent';
interface Register { id: string; title: string; status: string; starts: string; startedAt: string | null; students: { id: string; name: string; joined: string | null; joins: number | null; mark: Att | null; shown: Att }[] }

export function LiveAttendance() {
  const { id = '' } = useParams();
  const { data: r, error, reload } = useLoad<Register>(`/teach/live/${id}/attendance`);
  const a = useAction();
  if (!r) return <Wait error={error} retry={reload} />;
  const set = (student: string, mark: Att | null) => a.run(async () => { await call('PUT', `/teach/live/${id}/attendance/${student}`, { mark }); await reload(); });
  const n = (x: Att) => r.students.filter((s) => s.shown === x).length;
  return (
    <>
      <Crumbs back="/teach/live" items={[{ label: 'Live Classes', to: '/teach/live' }, { label: 'Attendance' }]} />
      <header className="head"><div><h1>{r.title}</h1><p>{when(r.starts)}{r.startedAt && `, started at ${timeText(r.startedAt)}`}</p></div><button className="btn ghost sm" onClick={reload}>Refresh</button></header>
      <div className="trio stats">{([['Present', 'present'], ['Late', 'late'], ['Absent', 'absent']] as const).map(([t, k]) => <section key={k} className="card"><b>{n(k)}</b><span>{t}</span></section>)}</div>
      <Notice>This comes from when each student pressed Join. Correct it if someone left early or had trouble joining.</Notice>
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      <div className="rows">{r.students.map((s) => (
        <div key={s.id} className="row"><span className="row-t"><b>{s.name}</b>{s.joined ? `Joined at ${timeText(s.joined)}${(s.joins ?? 0) > 1 ? `, ${s.joins} times` : ''}` : 'Did not join'}{s.mark && ', corrected by a teacher'}</span>
          <select className="pick" aria-label={`Attendance for ${s.name}`} value={s.shown} disabled={a.busy} onChange={(e) => set(s.id, e.target.value as Att)}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option></select></div>
      ))}</div>
    </>
  );
}
