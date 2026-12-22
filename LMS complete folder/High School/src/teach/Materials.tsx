import { Eye, FileText, Plus, Video } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { call, fileUrl, message, upload } from '../api';
import { Bar, Empty, Field, Notice, Wait } from '../components/ui';
import { useAction, useLoad } from '../state';
import { StatusPill } from './Questions';
import { useStaff } from './TeachApp';

interface Item { id: string; kind: 'lesson' | 'video' | 'pdf'; title: string; units: number; status: 'draft' | 'review' | 'approved' | 'withdrawn'; file_id: string | null; mine: boolean; author: string | null; chapter_id: string; n: number; chapter: string; subject_id: string; subject: string; grade: number }

/** PDFs and videos. Nothing reaches students, or Lumi, until a second teacher approves it. */
export function MaterialsTeach() {
  const s = useStaff();
  const { data, error, reload } = useLoad<Item[]>('/teach/materials');
  const [add, setAdd] = useState(false);
  const [subject, setSubject] = useState('');
  const list = (data ?? []).filter((m) => !subject || m.subject_id === subject);
  return (
    <>
      <header className="head"><h1>Materials</h1>{!add && <button className="btn" onClick={() => setAdd(true)}><Plus size={22} /> Upload</button>}</header>
      {add && <UploadForm close={() => setAdd(false)} done={reload} />}
      <div className="filters"><Field label="Class and subject"><select value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All</option>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field></div>
      {!data ? <Wait error={error} retry={reload} /> : list.length ? <div className="rows">{list.map((m) => <MaterialRow key={m.id + m.status} m={m} done={reload} />)}</div> : <Empty title="Nothing here yet" />}
    </>
  );
}

function MaterialRow({ m, done }: { m: Item; done: () => Promise<void> }) {
  const a = useAction();
  const [note, setNote] = useState('');
  const act = (action: string, text: string) => a.run(async () => { await call('POST', `/teach/materials/${m.id}/review`, { action, note }); await done(); }, text);
  const I = m.kind === 'video' ? Video : FileText;
  const check = m.status === 'review' && !m.mine;
  return (
    <div className="card pad material">
      <I size={30} className="violet" />
      <div className="grow"><b>{m.title}</b><p className="muted">Class {m.grade} {m.subject} Ch. {m.n}, {m.chapter} • {m.kind === 'pdf' ? `PDF, ${m.units} pages` : m.kind === 'video' ? `Video, ${Math.ceil(m.units / 60)} min` : 'Lesson'}{m.author && ` • ${m.author}`}</p>
        {check && <Field label="Comment (needed if you return it)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
        {a.error && <p className="form-error" role="alert">{a.error}</p>}
        <div className="acts">
          {m.file_id && <a className="btn ghost sm" href={fileUrl(m.file_id)} target="_blank" rel="noopener noreferrer"><Eye size={18} /> Open</a>}
          {check && <><button className="btn sm" disabled={a.busy} onClick={() => act('approve', 'Approved. Students can open it now.')}>Approve</button><button className="btn ghost sm" disabled={a.busy} onClick={() => act('return', 'Returned.')}>Return</button></>}
          {m.status === 'draft' && <button className="btn sm" disabled={a.busy} onClick={() => act('send', 'Sent for review.')}>Send for review</button>}
          {m.status !== 'withdrawn' && m.file_id && <button className="btn ghost sm" disabled={a.busy} onClick={() => act('withdraw', 'Withdrawn. Students can no longer open it.')}>Withdraw</button>}
        </div></div>
      <StatusPill s={m.status} />
    </div>
  );
}

const videoSeconds = (f: File) => new Promise<number>((ok, bad) => {
  const v = document.createElement('video');
  v.preload = 'metadata';
  const end = () => { URL.revokeObjectURL(v.src); if (v.duration >= 1) ok(Math.floor(v.duration)); else bad(new Error('That video is too short or damaged.')); };
  v.onloadedmetadata = () => {
    if (Number.isFinite(v.duration)) return end();
    // Screen recordings often leave out their length. Jumping to the end makes the browser work it out.
    v.ondurationchange = () => { if (Number.isFinite(v.duration)) { v.ondurationchange = null; end(); } };
    v.currentTime = 1e7;
  };
  v.onerror = () => { URL.revokeObjectURL(v.src); bad(new Error('This browser cannot play that video. Use an MP4 or WebM file.')); };
  v.src = URL.createObjectURL(f);
});

function UploadForm({ close, done }: { close: () => void; done: () => Promise<void> }) {
  const s = useStaff();
  const [f, setF] = useState({ subject: s.subjects[0]?.id ?? '', chapter: '', title: '' });
  const [file, setFile] = useState<File>();
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (pct !== null) return;
    if (!f.chapter) return setError('Choose a chapter.');
    if (!f.title.trim()) return setError('Write a title.');
    if (!file) return setError('Choose a file.');
    setError(''); setPct(0);
    try {
      const seconds = file.type.startsWith('video/') ? `&seconds=${await videoSeconds(file)}` : '';
      await upload(`/teach/materials?chapter=${f.chapter}&title=${encodeURIComponent(f.title)}&name=${encodeURIComponent(file.name)}${seconds}`, file, (p) => setPct(Math.round(p * 100))).done;
      await done();
      close();
    } catch (x) { setError(message(x)); setPct(null); }
  };
  return (
    <form className="card pad form" onSubmit={send}><h2>Upload a PDF or video</h2>
      <div className="grid2">
        <Field label="Class and subject"><select value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value, chapter: '' })}>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Chapter"><select value={f.chapter} onChange={(e) => setF({ ...f, chapter: e.target.value })}><option value="">Choose a chapter</option>{s.chaptersOf(f.subject).map((c) => <option key={c.id} value={c.id}>Ch. {c.n}: {c.title}</option>)}</select></Field>
        <Field label="Title"><input maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="File" hint="PDF up to 50 MB, or MP4 or WebM video up to 500 MB"><input type="file" accept="application/pdf,video/mp4,video/webm" onChange={(e) => setFile(e.target.files?.[0])} /></Field>
      </div>
      {pct !== null && <div className="field"><Bar pct={pct} label="Upload" /><small>{pct < 100 ? `Uploading, ${pct}%` : 'Checking the file…'}</small></div>}
      {error && <Notice kind="bad">{error}</Notice>}
      <div className="acts tight"><button className="btn" disabled={pct !== null}>Upload for review</button><button type="button" className="btn ghost" disabled={pct !== null} onClick={close}>Cancel</button></div>
    </form>
  );
}
