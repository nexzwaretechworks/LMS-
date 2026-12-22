import { CheckCheck, MessageSquareReply, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Modal, Title } from '../components/ui';
import { GENERAL_MENTOR, mentorFor, type Person } from '../data/lms';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { fmtDate, today, uid, useApp, useSession, type MentorQuestion, type MentorStatus } from '../state';

const GENERAL = ['Career guidance', 'Exam strategy', 'Study habits'];
const STATUS: Record<MentorStatus, [string, string]> = { pending: ['Pending', 'amber'], answered: ['Answered', 'blue'], resolved: ['Resolved', 'green'] };
const FILTERS = [['all', 'All'], ['pending', 'Pending'], ['answered', 'Answered'], ['resolved', 'Resolved']] as const;
const stampNow = () => new Date().toISOString().slice(0, 19);
const fmtStamp = (s: string) => `${fmtDate(s)}, ${new Date(s.length > 10 ? s : `${s}T12:00`).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

export const PersonCard = ({ p, note }: { p: Person; note?: string }) => (
  <div className="person"><span className="initials">{p.initials}</span><span><b>{p.name}</b><small>{p.role} • {p.exp}</small>{note && <small>{note}</small>}</span></div>
);

function Thread({ q, onClose }: { q: MentorQuestion; onClose: () => void }) {
  const { patch, setToast } = useSession();
  const [text, setText] = useState('');
  const update = (f: (m: MentorQuestion) => Partial<MentorQuestion>) => patch((d) => ({ mentor: d.mentor.map((m) => (m.id === q.id ? { ...m, ...f(m) } : m)) }));
  const reply = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 2) return;
    // A follow-up goes back to the mentor; a simulated reply arrives shortly.
    update((m) => ({ thread: [...m.thread, { from: 'me', text: t, at: stampNow() }], status: 'pending', replyDue: Date.now() + 7000 }));
    setText('');
    setToast('Follow-up sent to your mentor');
  };
  return (
    <Modal title={q.subject} onClose={onClose}>
      <PersonCard p={mentorFor(q.sid)} note={q.chapter && q.sid ? `Chapter ${q.chapter}` : undefined} />
      <div className="thread">
        {q.thread.map((m, i) => <div key={i} className={`msg ${m.from === 'me' ? 'me' : 'buddy'}`}><p>{m.text}</p><small>{m.from === 'me' ? 'You' : q.mentor} • {fmtStamp(m.at)}</small></div>)}
        {q.status === 'pending' && <p className="typing muted">Waiting for {q.mentor.split(' ').slice(-1)[0]} to reply…</p>}
      </div>
      {q.status !== 'resolved' ? (
        <>
          <form className="add-task" onSubmit={reply}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a follow-up" aria-label="Follow-up" maxLength={600} /><button className="btn soft"><MessageSquareReply size={18} /> Reply</button></form>
          {q.status === 'answered' && <div className="finish"><button className="btn" onClick={() => { update(() => ({ status: 'resolved' })); setToast('Marked as resolved'); }}><CheckCheck size={18} /> Mark as Resolved</button></div>}
        </>
      ) : <div className="finish"><span className="pill green">Resolved</span><button className="btn soft" onClick={() => update(() => ({ status: 'answered' }))}><RotateCcw size={17} /> Reopen</button></div>}
    </Modal>
  );
}

export function MentorPage() {
  const app = useApp();
  const { patch, setToast } = useSession();
  const [params, setParams] = useSearchParams();
  const [topic, setTopic] = useState<string>(app.subjects[0]);
  const [chapter, setChapter] = useState(0);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const sid = (app.subjects as string[]).includes(topic) ? (topic as SubjectId) : undefined;
  const mentor = sid ? mentorFor(sid) : GENERAL_MENTOR;
  const open = app.data.mentor.find((m) => m.id === params.get('q'));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 10) { setToast('Write a little more so a mentor can help'); return; }
    const q: MentorQuestion = { id: uid(), subject: sid ? SUBJECT_NAMES[sid] : topic, sid, chapter: sid && chapter ? chapter : undefined, text: t, at: today(), status: 'pending', mentor: mentor.name, thread: [{ from: 'me', text: t, at: stampNow() }], replyDue: Date.now() + 9000 };
    patch((d) => ({ mentor: [q, ...d.mentor] }));
    setText('');
    setChapter(0);
    setToast(`Sent to ${mentor.name}. You will be notified when they reply.`);
  };
  const list = app.data.mentor.filter((m) => filter === 'all' || m.status === filter);
  const count = (s: MentorStatus) => app.data.mentor.filter((m) => m.status === s).length;
  return (
    <>
      <Title>Ask a Mentor</Title>
      <div className="split">
        <form className="card pad form" onSubmit={submit}>
          <h2>Ask a new question</h2>
          <div className="two">
            <label>Subject or topic<select value={topic} onChange={(e) => { setTopic(e.target.value); setChapter(0); }}>
              <optgroup label="Your subjects">{app.subjects.map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</optgroup>
              <optgroup label="General">{GENERAL.map((x) => <option key={x}>{x}</option>)}</optgroup>
            </select></label>
            <label>Chapter<select value={chapter} disabled={!sid} onChange={(e) => setChapter(Number(e.target.value))}>
              <option value={0}>{sid ? 'Whole subject' : 'Not needed'}</option>
              {sid && app.chapters(sid).map((c, i) => <option key={c} value={i + 1}>{i + 1}. {c}</option>)}
            </select></label>
          </div>
          <label>Your question<textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe what you tried and where you got stuck" maxLength={1000} /></label>
          <div className="form-foot"><small>{text.length}/1000</small><button className="btn">Submit Question <Send size={18} /></button></div>
        </form>
        <section className="card pad">
          <h2>Your assigned mentor</h2>
          <PersonCard p={mentor} note={sid ? `Mentor for ${SUBJECT_NAMES[sid]}` : 'General academic mentor'} />
          <ul className="facts-list">
            <li>Usual reply time: <b>within 24 hours</b> on school days</li>
            <li>Mentors answer course and study questions; for urgent personal concerns speak to your class teacher or counsellor.</li>
          </ul>
          <div className="stat-row three"><div className="stat-tile amber"><b>{count('pending')}</b><span>Pending</span></div><div className="stat-tile blue"><b>{count('answered')}</b><span>Answered</span></div><div className="stat-tile green"><b>{count('resolved')}</b><span>Resolved</span></div></div>
        </section>
      </div>
      <h2 className="mt">My questions</h2>
      <div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={`chip${filter === k ? ' on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
      <div className="rows">
        {list.map((m) => (
          <div className="row-card" key={m.id}>
            <button className="grow row-open" onClick={() => setParams({ q: m.id })}><b className="clamp">{m.text}</b><small>{m.subject}{m.chapter && m.sid ? ` • Ch ${m.chapter}: ${app.chapters(m.sid)[m.chapter - 1] ?? ''}` : ''} • {fmtDate(m.at)} • {m.mentor} • {m.thread.length} message{m.thread.length > 1 ? 's' : ''}</small></button>
            <span className={`pill ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span>
            <button className="chip" onClick={() => setParams({ q: m.id })}>Open</button>
            <button onClick={() => { patch((d) => ({ mentor: d.mentor.filter((x) => x.id !== m.id) })); setToast('Question removed'); }} aria-label="Remove question"><Trash2 size={19} /></button>
          </div>
        ))}
        {!list.length && <Empty mascot title={filter === 'all' ? 'No questions yet' : `No ${filter} questions`}>Ask your first question using the form above.</Empty>}
      </div>
      {open && <Thread key={open.id} q={open} onClose={() => setParams({}, { replace: true })} />}
    </>
  );
}
