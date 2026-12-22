import { BellRing, ChevronRight, Download, FileText, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { call, fileUrl } from '../api';
import { Chips, Crumbs, Empty, Field, Notice, Wait, fileSize } from '../components/ui';
import type { FileInfo } from '../data/types';
import { useAction, useLoad, useSession, when } from '../state';
import { fromField, useStaff } from './TeachApp';

interface Row { id: string; title: string; due: string; marks: number; grade: number; section: string; subject: string; students: number; to_mark: number; graded: number }

export function AssignmentsTeach() {
  const { data, error, reload } = useLoad<Row[]>('/teach/assignments');
  const [add, setAdd] = useState(false);
  return (
    <>
      <header className="head"><h1>Assignments</h1>{!add && <button className="btn" onClick={() => setAdd(true)}><Plus size={22} /> New assignment</button>}</header>
      {add && <NewAssignment close={() => setAdd(false)} done={reload} />}
      {!data ? <Wait error={error} retry={reload} /> : data.length ? (
        <div className="rows">{data.map((a) => <Link key={a.id} className="row" to={`/teach/assignments/${a.id}`}><FileText size={32} className="violet" /><span className="row-t"><b>{a.title}</b>{a.grade}-{a.section}, {a.subject} • due {when(a.due)} • {a.graded} of {a.students} graded</span><span className={`pill ${a.to_mark ? 'amber' : 'green'}`}>{a.to_mark ? `${a.to_mark} to mark` : 'Nothing to mark'}</span><ChevronRight size={24} /></Link>)}</div>
      ) : <Empty title="No assignments yet">Create one and the class is notified.</Empty>}
    </>
  );
}

function NewAssignment({ close, done }: { close: () => void; done: () => Promise<void> }) {
  const s = useStaff();
  const a = useAction();
  const [f, setF] = useState({ pair: '0', title: '', icon: 'sheet', brief: '', marks: '20', due: '' });
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const send = (e: FormEvent) => {
    e.preventDefault();
    void a.run(async () => {
      const t = s.teaching[Number(f.pair)];
      if (!t) throw new Error('Choose a class.');
      if (!f.due) throw new Error('Choose a due date and time.');
      await call('POST', '/teach/assignments', { classId: t.class_id, subjectId: t.subject_id, title: f.title, icon: f.icon, brief: f.brief.split('\n').map((x) => x.trim()).filter(Boolean), marks: Number(f.marks), due: fromField(f.due) });
      await done();
      close();
    }, 'Assignment created. The class was notified.');
  };
  return (
    <form className="card pad form" onSubmit={send}><h2>New assignment</h2>
      <div className="grid2">
        <Field label="Class and subject"><select value={f.pair} onChange={(e) => set({ pair: e.target.value })}>{s.teaching.map((t, i) => <option key={i} value={i}>{s.pairName(t)}</option>)}</select></Field>
        <Field label="Title"><input maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Due"><input type="datetime-local" value={f.due} onChange={(e) => set({ due: e.target.value })} /></Field>
        <Field label="Marks"><input type="number" min={1} max={500} value={f.marks} onChange={(e) => set({ marks: e.target.value })} /></Field>
        <Field label="Picture"><select value={f.icon} onChange={(e) => set({ icon: e.target.value })}><option value="sheet">Practice sheet</option><option value="clipboard">Worksheet</option><option value="essay">Essay</option><option value="map">Map</option></select></Field>
      </div>
      <Field label="Instructions" hint="One step on each line"><textarea rows={4} value={f.brief} onChange={(e) => set({ brief: e.target.value })} /></Field>
      {a.error && <p className="form-error" role="alert">{a.error}</p>}
      <div className="acts tight"><button className="btn" disabled={a.busy}>Create</button><button type="button" className="btn ghost" onClick={close}>Cancel</button></div>
    </form>
  );
}

interface Work { student_id: string; name: string; id: string | null; submitted_at: string | null; late: boolean | null; marks: number | null; feedback: string | null; status: 'submitted' | 'returned' | 'graded' | null; body: string | null; files: FileInfo[] }
interface Detail { id: string; title: string; marks: number; due: string; brief: string[]; grade: number; section: string; subject: string; students: Work[] }
type Show = 'mark' | 'graded' | 'missing';
const group = (w: Work): Show => (w.status === 'submitted' ? 'mark' : w.status === 'graded' ? 'graded' : 'missing');

export function AssignmentMarking() {
  const { id = '' } = useParams();
  const { data: d, error, reload } = useLoad<Detail>(`/teach/assignments/${id}`);
  const { setToast } = useSession();
  const [show, setShow] = useState<Show>('mark');
  const a = useAction();
  if (!d) return <Wait error={error} retry={reload} />;
  const n = (s: Show) => d.students.filter((w) => group(w) === s).length;
  const list = d.students.filter((w) => group(w) === show);
  return (
    <>
      <Crumbs back="/teach/assignments" items={[{ label: 'Assignments', to: '/teach/assignments' }, { label: d.title }]} />
      <header className="head"><div><h1>{d.title}</h1><p>{d.grade}-{d.section}, {d.subject} • due {when(d.due)} • {d.marks} marks</p></div>
        {n('missing') > 0 && <button className="btn ghost sm" disabled={a.busy} onClick={() => a.run(async () => { const r = await call<{ count: number }>('POST', `/teach/assignments/${id}/remind`); setToast(`Reminder sent to ${r.count} ${r.count === 1 ? 'student' : 'students'}.`); })}><BellRing size={20} /> Remind those missing</button>}</header>
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      <Chips label="Show" value={show} onChange={setShow} items={[['mark', `To mark (${n('mark')})`], ['graded', `Graded (${n('graded')})`], ['missing', `Missing (${n('missing')})`]]} />
      {show === 'missing' ? <div className="rows">{list.map((w) => <div key={w.student_id} className="row"><span className="row-t"><b>{w.name}</b>{w.status === 'returned' ? 'Returned for changes' : 'Not submitted'}</span></div>)}</div> : list.map((w) => <Mark key={`${w.id}${w.submitted_at}${w.status}`} w={w} max={d.marks} done={reload} />)}
      {!list.length && <Empty title={show === 'mark' ? 'Nothing to mark' : show === 'graded' ? 'Nothing graded yet' : 'Everyone has submitted'} />}
    </>
  );
}

function Mark({ w, max, done }: { w: Work; max: number; done: () => Promise<void> }) {
  const a = useAction();
  const [marks, setMarks] = useState(w.marks === null ? '' : String(w.marks));
  const [feedback, setFeedback] = useState(w.feedback ?? '');
  const send = (action: 'grade' | 'return') => a.run(async () => {
    if (action === 'grade' && marks === '') throw new Error('Enter the marks.');
    await call('PUT', `/teach/submissions/${w.id}`, { action, marks: action === 'grade' ? Number(marks) : undefined, feedback });
    await done();
  }, action === 'grade' ? `${w.name} was told the result.` : `Returned to ${w.name}.`);
  return (
    <section className="card pad">
      <header className="head"><h2>{w.name}</h2><span className={`pill ${w.late ? 'amber' : 'green'}`}>{w.late ? 'Late' : 'On time'}</span></header>
      <p className="muted">Submitted {when(w.submitted_at!)}</p>
      {w.body && <div className="bub-q pre">{w.body}</div>}
      {w.files.length > 0 && <ul className="files gap">{w.files.map((f) => <li key={f.id}><FileText size={24} /><span><b>{f.name}</b>{fileSize(f.size)}{f.scan === 'clean' ? ', virus checked' : ', not virus checked'}</span><a className="mark-btn" href={fileUrl(f.id)} download aria-label={`Download ${f.name}`}><Download size={22} /></a></li>)}</ul>}
      <div className="marks"><Field label={`Marks out of ${max}`}><input type="number" min={0} max={max} step={0.5} value={marks} onChange={(e) => setMarks(e.target.value)} /></Field><Field label="Feedback"><textarea rows={2} maxLength={4000} value={feedback} onChange={(e) => setFeedback(e.target.value)} /></Field></div>
      {a.error && <p className="form-error" role="alert">{a.error}</p>}
      <div className="acts"><button className="btn sm" disabled={a.busy} onClick={() => send('grade')}>{w.status === 'graded' ? 'Change marks' : 'Save marks'}</button><button className="btn ghost sm" disabled={a.busy} onClick={() => send('return')}>Return for changes</button></div>
    </section>
  );
}
