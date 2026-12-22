import { ChevronRight, Download, FileText, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ApiError, call, fileUrl, message, upload } from '../api';
import { Icon, type IconName } from '../components/Icon';
import { Bar, Crumbs, Empty, Notice, Tabs, fileSize } from '../components/ui';
import type { Assignment, FileInfo } from '../data/types';
import { shortDate, timeText, useAction, useApp, when } from '../state';

const ICON: Record<Assignment['icon'], IconName> = { sheet: 'workSheet', clipboard: 'workClipboard', essay: 'workEssay', map: 'workMap' };
const isOpen = (a: Assignment) => a.status === 'todo' || a.status === 'draft' || a.status === 'returned';
const isLate = (a: Assignment) => new Date(a.due) < new Date();

function Status({ a }: { a: Assignment }) {
  if (a.status === 'graded') return <span className="pill green two">Graded <br />{a.score} / {a.marks}</span>;
  if (a.status === 'submitted') return <span className="pill violet-pill">{a.late ? 'Submitted late' : 'Submitted'}</span>;
  if (a.status === 'returned') return <span className="pill amber">Returned</span>;
  return <span className="pill red">{isLate(a) ? 'Overdue' : a.status === 'draft' ? 'Draft' : 'To Do'}</span>;
}
const dateLine = (a: Assignment) => (isOpen(a) ? `Due: ${shortDate(a.due)}, ${timeText(a.due)}` : `Submitted on ${shortDate(a.submitted_at!)}`);

export function AssignmentsPage() {
  const { assignments: all } = useApp();
  const [tab, setTab] = useState(0);
  const todo = all.filter(isOpen), sent = all.filter((a) => !isOpen(a));
  const list = [all, todo, sent][tab];
  return (
    <>
      <h1>Assignments</h1>
      <Tabs items={[`All (${all.length})`, `To Do (${todo.length})`, `Submitted (${sent.length})`]} value={tab} onChange={setTab} />
      <div className="rows">
        {list.map((a) => (
          <Link key={a.id} className="row tall" to={`/assignments/${a.id}`}>
            <Icon name={ICON[a.icon]} size={58} /><span className="row-t"><b>{a.title}</b>{dateLine(a)}</span><Status a={a} /><ChevronRight size={24} />
          </Link>
        ))}
        {!list.length && <Empty title="Nothing here">You have no assignments in this list.</Empty>}
      </div>
    </>
  );
}

export function AssignmentPage() {
  const app = useApp();
  const { id } = useParams();
  const a = app.assignments.find((x) => x.id === id);
  if (!a) return <Navigate to="/assignments" replace />;
  return (
    <>
      <Crumbs back="/assignments" items={[{ label: 'Assignments', to: '/assignments' }, { label: a.subject_name }]} />
      <section className="card chap-head"><div className="grow"><h1>{a.title}</h1><p>{dateLine(a)} • {a.marks} marks{a.teacher && ` • ${a.teacher}`}</p></div><Status a={a} /></section>
      <section className="card pad"><h2>Instructions</h2><ol className="steps">{a.brief.map((b) => <li key={b}>{b}</li>)}</ol></section>
      {a.status === 'returned' && <Notice kind="warn"><b>{a.marked_by ?? 'Your teacher'} returned this for changes.</b> <span className="pre">{a.feedback}</span></Notice>}
      {a.status === 'graded' && <section className="card pad"><h2>Teacher feedback</h2><p className="score">{a.score} / {a.marks}</p>{a.feedback && <p className="pre">{a.feedback}</p>}<p className="muted">{a.marked_by}, {when(a.marked_at!)}</p></section>}
      {/* A key per assignment, so a draft can never end up in another assignment. */}
      {isOpen(a) ? <Work key={a.id} a={a} /> : (
        <section className="card pad"><h2>Your submission</h2>
          {a.body && <p className="pre gap-b">{a.body}</p>}
          <ul className="files">{a.files.map((f) => <FileRow key={f.id} f={f} />)}</ul>
          {a.status === 'submitted' && <p className="muted">Submitted {when(a.submitted_at!)}{a.late && ', after the due time'}. Waiting for your teacher to grade it.</p>}
        </section>
      )}
    </>
  );
}

const FileRow = ({ f, remove }: { f: FileInfo; remove?: () => void }) => (
  <li><FileText size={24} /><span><b>{f.name}</b>{fileSize(f.size)}{f.scan === 'clean' && ', virus checked'}</span>
    <a className="mark-btn" href={fileUrl(f.id)} download aria-label={`Download ${f.name}`}><Download size={22} /></a>
    {remove && <button type="button" className="mark-btn" onClick={remove} aria-label={`Remove ${f.name}`}><Trash2 size={22} /></button>}</li>
);

const MAX_FILES = 5, MAX_MB = 10;
interface Going { key: number; name: string; pct: number; error?: string; cancel?: () => void }

function Work({ a }: { a: Assignment }) {
  const app = useApp();
  const [text, setText] = useState(a.body ?? '');
  const [files, setFiles] = useState(a.files);
  const [going, setGoing] = useState<Going[]>([]);
  const [state, setState] = useState(a.saved_at ? `Draft saved ${when(a.saved_at)}` : '');
  const submit = useAction();
  const next = useRef(0);
  const r = useRef({ text, saved: text, sent: false });
  r.current.text = text;
  const active = going.filter((g) => !g.error).length;

  const saveDraft = async () => {
    const t = r.current.text;
    if (t === r.current.saved || r.current.sent) return;
    setState('Saving…');
    try { const x = await call<{ saved_at: string }>('PUT', `/assignments/${a.id}/draft`, { body: t }, t.length < 15_000); r.current.saved = t; setState(`Draft saved ${when(x.saved_at)}`); } catch (e) { setState(`Draft not saved. ${message(e)}`); }
  };
  useEffect(() => {
    if (text === r.current.saved) return;
    const t = setTimeout(saveDraft, 900);
    const again = setInterval(saveDraft, 8000);
    return () => { clearTimeout(t); clearInterval(again); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const { refresh } = app;
  useEffect(() => () => { void saveDraft().then(() => refresh()).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: number, g: Partial<Going>) => setGoing((l) => l.map((x) => (x.key === key ? { ...x, ...g } : x)));
  const drop = (key: number) => setGoing((l) => l.filter((x) => x.key !== key));
  const add = async (list: File[]) => {
    submit.setError('');
    const room = MAX_FILES - files.length - active;
    if (list.length > room) submit.setError(`You can attach up to ${MAX_FILES} files.`);
    // One after another, so a slow connection finishes each file.
    for (const f of list.slice(0, Math.max(0, room))) {
      const key = ++next.current;
      if (f.size > MAX_MB * 1024 * 1024) { setGoing((l) => [...l, { key, name: f.name, pct: 0, error: `That file is too large. Choose one under ${MAX_MB} MB.` }]); continue; }
      const u = upload<FileInfo>(`/assignments/${a.id}/files?name=${encodeURIComponent(f.name)}`, f, (p) => set(key, { pct: Math.round(p * 100) }));
      setGoing((l) => [...l, { key, name: f.name, pct: 0, cancel: u.cancel }]);
      try { const x = await u.done; setFiles((l) => [...l, x]); drop(key); } catch (e) { if (e instanceof ApiError && e.code === 'cancelled') drop(key); else set(key, { error: message(e), cancel: undefined }); }
    }
  };
  const remove = (f: FileInfo) => submit.run(async () => { await call('DELETE', `/assignments/${a.id}/files/${f.id}`); setFiles((l) => l.filter((x) => x.id !== f.id)); });
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !files.length) return submit.setError('Write an answer or attach a file first.');
    void submit.run(async () => {
      r.current.sent = true;
      try { await call('POST', `/assignments/${a.id}/submit`, { body: text }); } catch (x) { r.current.sent = false; throw x; }
      await app.refresh();
    }, 'Assignment submitted.');
  };
  return (
    <form className="card pad notes" onSubmit={send}>
      <h2>Your work</h2>
      {isLate(a) && <Notice kind="warn">The due time has passed. You can still submit, and it will be marked late.</Notice>}
      <textarea rows={6} maxLength={50_000} value={text} onChange={(e) => { setText(e.target.value); submit.setError(''); }} placeholder="Type your answer here" aria-label="Your answer" />
      {files.length + going.length > 0 && (
        <ul className="files">
          {files.map((f) => <FileRow key={f.id} f={f} remove={() => remove(f)} />)}
          {going.map((g) => (
            <li key={g.key} className={g.error ? 'bad' : ''}><FileText size={24} /><span role={g.error ? 'alert' : undefined}><b>{g.name}</b>{g.error ?? (g.pct < 100 ? `Uploading, ${g.pct}%` : 'Checking the file…')}{!g.error && <Bar pct={g.pct} label={`Uploading ${g.name}`} />}</span>
              <button type="button" className="mark-btn" onClick={() => (g.error ? drop(g.key) : g.cancel?.())} aria-label={g.error ? `Dismiss ${g.name}` : `Cancel ${g.name}`}><X size={22} /></button></li>
          ))}
        </ul>
      )}
      {files.length + active < MAX_FILES && <label className="upload"><Upload size={24} /><span>Attach files<small>PDF, Word (.docx) or image. Up to {MAX_FILES} files, {MAX_MB} MB each.</small></span><input type="file" multiple accept=".pdf,.docx,image/jpeg,image/png,image/webp" onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} /></label>}
      {submit.error && <p className="form-error" role="alert">{submit.error}</p>}
      <div className="acts tight"><button className="btn" disabled={submit.busy || active > 0}>{a.status === 'returned' ? 'Submit Again' : 'Submit Assignment'}</button><span className="muted" role="status">{state}</span></div>
    </form>
  );
}
