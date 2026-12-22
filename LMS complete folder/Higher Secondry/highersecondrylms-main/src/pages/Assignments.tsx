import { Paperclip, Send } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { Empty, Modal, Stat, Tabs, Title, useTab } from '../components/ui';
import { TEACHERS } from '../data/lms';
import { SUBJECT_NAMES } from '../data/subjects';
import { fmtDate, today, toDate, useApp, useSession, type Assignment } from '../state';

const TABS = [['pending', 'Pending'], ['done', 'Submitted'], ['graded', 'Graded'], ['all', 'All']] as const;
const daysTo = (d: string) => Math.round((toDate(d).getTime() - toDate(today()).getTime()) / 86400000);

export function dueLabel(a: Assignment): [string, string] {
  if (a.status === 'graded') return [`${a.score}/${a.max}`, 'green'];
  if (a.status === 'submitted') return ['Submitted', 'blue'];
  const n = daysTo(a.due);
  return n < 0 ? ['Overdue', 'red'] : n === 0 ? ['Due today', 'amber'] : [`${n} day${n > 1 ? 's' : ''} left`, n <= 2 ? 'amber' : 'grey'];
}

function Detail({ a, onClose }: { a: Assignment; onClose: () => void }) {
  const app = useApp();
  const { patch, setToast } = useSession();
  const [text, setText] = useState(a.answer ?? '');
  const [fileName, setFileName] = useState(a.file ?? '');
  const file = useRef<HTMLInputElement>(null);
  const t = TEACHERS[a.sid];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 10 && !fileName) { setToast('Write your answer or attach a file before submitting'); return; }
    patch((d) => ({ assignments: d.assignments.map((x) => (x.id === a.id ? { ...x, status: 'submitted', answer: text.trim(), file: fileName || undefined, submittedAt: new Date().toISOString().slice(0, 19) } : x)) }));
    app.addNotice({ type: 'assignment', title: 'Assignment submitted', text: `${a.title} was sent to ${t.name}.`, to: '/assignments?tab=done' });
    setToast('Assignment submitted');
    onClose();
  };
  const [label, tone] = dueLabel(a);
  return (
    <Modal title={a.title} onClose={onClose}>
      <p className="crumb-line"><SubjectIcon id={a.sid} size={18} /> {SUBJECT_NAMES[a.sid]} • Chapter {a.chapter}: {app.chapters(a.sid)[a.chapter - 1]} <span className={`pill ${tone}`}>{label}</span></p>
      <dl className="kv"><div><dt>Teacher</dt><dd>{t.name}</dd></div><div><dt>Due</dt><dd>{fmtDate(a.due)}</dd></div><div><dt>Maximum marks</dt><dd>{a.max}</dd></div></dl>
      <p>{a.brief}</p>
      {a.status === 'pending' ? (
        <form className="form" onSubmit={submit}>
          <label>Your answer<textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer, or attach your worked sheet" maxLength={4000} /></label>
          <div className="photo"><button type="button" className="btn soft sm" onClick={() => file.current?.click()}><Paperclip size={17} /> {fileName ? 'Change file' : 'Attach file'}</button>{fileName && <span className="muted">{fileName}</span>}<input ref={file} type="file" hidden accept=".pdf,.doc,.docx,image/*" onChange={(e) => { setFileName(e.target.files?.[0]?.name ?? ''); e.target.value = ''; }} /></div>
          <div className="finish"><button className="btn"><Send size={17} /> Submit Assignment</button><button type="button" className="btn soft" onClick={onClose}>Cancel</button></div>
        </form>
      ) : (
        <>
          <section className="answer-box"><h3>Your submission</h3><p>{a.answer || '—'}</p>{a.file && <p className="muted"><Paperclip size={14} /> {a.file}</p>}<small>Submitted {a.submittedAt ? fmtDate(a.submittedAt) : ''}</small></section>
          {a.status === 'graded' && <section className="answer-box graded"><h3>Grade: {a.score} / {a.max}</h3><p>{a.feedback}</p><small>— {t.name}</small></section>}
          {a.status === 'submitted' && <p className="muted">Waiting for {t.name} to grade your work.</p>}
        </>
      )}
    </Modal>
  );
}

export function AssignmentsPage() {
  const app = useApp();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'pending');
  const [params, setParams] = useSearchParams();
  const all = app.assignments;
  const list = all.filter((a) => tab === 'all' || (tab === 'done' ? a.status === 'submitted' : a.status === tab)).sort((a, b) => (tab === 'pending' ? a.due.localeCompare(b.due) : b.due.localeCompare(a.due)));
  const open = all.find((a) => a.id === params.get('open'));
  const graded = all.filter((a) => a.status === 'graded');
  const avg = graded.length ? Math.round(graded.reduce((s, a) => s + ((a.score ?? 0) / a.max) * 100, 0) / graded.length) : 0;
  const rate = all.length ? Math.round((all.filter((a) => a.status !== 'pending').length / all.length) * 100) : 0;
  return (
    <>
      <Title>Assignments</Title>
      <div className="stat-row four">
        <Stat label="Pending" value={all.filter((a) => a.status === 'pending').length} tone="orange" />
        <Stat label="Submitted" value={all.filter((a) => a.status === 'submitted').length} tone="blue" />
        <Stat label="Completion rate" value={`${rate}%`} tone="navy" />
        <Stat label="Average grade" value={graded.length ? `${avg}%` : '—'} tone="green" />
      </div>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      <div className="rows">
        {list.map((a) => {
          const [label, tone] = dueLabel(a);
          return (
            <button key={a.id} className="row-card" onClick={() => setParams((p) => { p.set('open', a.id); return p; })}>
              <SubjectIcon id={a.sid} size={28} />
              <span className="grow"><b>{a.title}</b><small>{SUBJECT_NAMES[a.sid]} • {TEACHERS[a.sid].name} • due {fmtDate(a.due)}</small></span>
              <span className={`pill ${tone}`}>{label}</span>
              <span className="chip">{a.status === 'pending' ? 'Submit' : 'View'}</span>
            </button>
          );
        })}
        {!list.length && <Empty mascot title={tab === 'pending' ? 'No pending assignments' : 'Nothing here yet'}>Assignments from your teachers appear here with their due dates.</Empty>}
      </div>
      {open && <Detail key={open.id} a={open} onClose={() => setParams((p) => { p.delete('open'); return p; }, { replace: true })} />}
    </>
  );
}
