import { Bell, CircleQuestionMark, Info, LifeBuoy, Lock, Search, Send, SlidersHorizontal, UsersRound, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Empty, Mascot, Modal, Title } from '../components/ui';
import { BRAND, PROFILE } from '../data/lms';
import { PrefsForm } from './Notifications';
import { FAQS } from '../data/content';
import { GOALS, STREAMS, SUBJECT_NAMES, type GoalId } from '../data/subjects';
import { fmtDate, today, useApp, useSession } from '../state';

type Section = 'preferences' | 'notifications' | 'about';

/** Exam goals are a study preference, not profile data, so the student keeps control of them. */
function Preferences({ onDone }: { onDone: () => void }) {
  const { data } = useApp();
  const { patch } = useSession();
  const flip = (id: GoalId) => patch((d) => ({ goals: d.goals.includes(id) ? (d.goals.length > 1 ? d.goals.filter((g) => g !== id) : d.goals) : GOALS.map((g) => g.id).filter((g) => g === id || d.goals.includes(g)) }));
  return (
    <div className="form">
      <p className="ro-note"><Lock size={16} /> Class {PROFILE.cls} • {STREAMS[PROFILE.stream].name} is set by the school office and cannot be changed here.</p>
      <fieldset><legend>Exam goals</legend>{GOALS.map((g) => <label key={g.id}><input type="checkbox" checked={data.goals.includes(g.id)} onChange={() => flip(g.id)} /> {g.name}</label>)}</fieldset>
      <p className="muted">Language: English. Notification settings are under Account → Notifications.</p>
      <div className="finish"><button className="btn" onClick={onDone}>Done</button></div>
    </div>
  );
}

const Row = ({ k, v, mono }: { k: string; v: string; mono?: boolean }) => <div><dt>{k}</dt><dd className={mono ? 'mono' : undefined}>{v}</dd></div>;

export function AccountPage() {
  const { user } = useApp();
  const [params, set] = useSearchParams();
  const open = params.get('open') as Section | null;
  const close = () => set({}, { replace: true });
  const stream = STREAMS[PROFILE.stream];
  const item = (I: LucideIcon, title: string, sub: string, to: string) => <Link className="card acc" to={to}><I size={44} strokeWidth={1.9} /><span><b>{title}</b>{sub}</span></Link>;
  return (
    <>
      <Title>My Profile</Title>
      <div className="account">
        <section className="card profile" aria-label="Profile summary">
          <Avatar size={150} />
          <h2>{user.name}</h2>
          <p>Class {PROFILE.cls} – {PROFILE.section} • {stream.name}</p>
          <p className="muted mono">{PROFILE.studentId}</p>
          <span className="ro-badge"><Lock size={15} /> View only</span>
          <p className="ro-help">Your profile is managed by the {BRAND.full} school office. If any detail is wrong, please inform your class teacher or the school office.</p>
        </section>
        <div className="acc-col">
          <section className="card pad">
            <div className="card-head"><h2>Student details</h2><span className="ro-badge"><Lock size={15} /> Read-only</span></div>
            <dl className="kv two-col">
              <Row k="Student name" v={user.name} /><Row k="Student ID" v={PROFILE.studentId} mono />
              <Row k="Class" v={`Class ${PROFILE.cls}`} /><Row k="Section" v={`${PROFILE.section} (Roll ${PROFILE.roll})`} />
              <Row k="Stream" v={stream.name} /><Row k="Subjects" v={stream.subjects.map((x) => SUBJECT_NAMES[x]).join(', ')} />
              <Row k="School" v={PROFILE.school} /><Row k="Board" v={PROFILE.board} />
              <Row k="Academic year" v={PROFILE.year} />
            </dl>
            <h3 className="ro-sub">Contact details</h3>
            <dl className="kv two-col">
              <Row k="Email" v={user.email} /><Row k="Phone number" v={user.mobile} />
            </dl>
            <h3 className="ro-sub">Parent / Guardian</h3>
            <dl className="kv two-col">
              <Row k="Name" v={PROFILE.parent.name} /><Row k="Relationship" v={PROFILE.parent.relation} />
              <Row k="Phone number" v={PROFILE.parent.mobile} /><Row k="Email" v={PROFILE.parent.email} />
            </dl>
          </section>
          <section className="card acc-list">
            {item(SlidersHorizontal, 'Study Preferences', 'Exam goals', '/account?open=preferences')}
            {item(Bell, 'Notifications', 'Exam, assignment, live class and mentor alerts', '/account?open=notifications')}
            {item(UsersRound, 'Parent Connect', 'Read-only view for your linked parent', '/parent')}
            {item(CircleQuestionMark, 'Help & Support', 'FAQs, support requests, contact us', '/help')}
            {item(Info, `About ${BRAND.full}`, 'Version, terms, privacy', '/account?open=about')}
          </section>
        </div>
      </div>
      {open === 'preferences' && <Modal title="Study preferences" onClose={close}><Preferences onDone={close} /></Modal>}
      {open === 'notifications' && <Modal title="Notification preferences" onClose={close}><PrefsForm /><div className="finish"><button className="btn" onClick={close}>Done</button></div></Modal>}
      {open === 'about' && <Modal title={`About ${BRAND.full}`} onClose={close}><p>{BRAND.full} learning portal (Classes 11–12), version 2.0</p><p><b>Terms:</b> For personal study.</p><p><b>Privacy:</b> Your profile is maintained by the school office. Your study progress is kept in this browser.</p></Modal>}
    </>
  );
}

const JOURNEY: [string, string, string][] = [
  ['Explore', 'Dashboard', '/'], ['Learn', '(My Learning)', '/learning'], ['Access', 'Study Materials', '/materials'],
  ['Practice &', 'Mock Tests', '/practice'], ['Exam Prep', '(PYQs & Revision)', '/exam'], ['Track Progress', '& Readiness', '/analytics'], ['Plan Your', 'Study', '/planner'], ['Get AI', 'Support', '/buddy'],
  ['Stay', 'Motivated', '/motivation'], ['Explore Careers', '& Colleges', '/career'], ['Get Help &', 'Manage Settings', '/account'],
];

const MORE_FAQS: [string, string][] = [
  ['How do exams work in the Exam Centre?', 'Read the instructions, start the timer and answer using the question palette. Answers save automatically; the exam submits itself when time runs out. Results show correct answers and subject-wise scores.'],
  ['Can I leave an exam and come back?', 'Yes. Choose Save & Exit. The timer keeps running, so return before it reaches zero to continue.'],
  ['What does Ask Lumi use to answer?', 'Lumi answers from your ALS course notes and shows the chapter it used. If it cannot find the answer, it says so and lets you send the question to a teacher.'],
  ['How do my parents see my progress?', 'Parent Connect is a read-only view of your progress, exam results, assignments and notifications. It shows only your own record.'],
  ['How do I verify a certificate?', 'Open Certificates and choose Verify, or scan the QR code on the certificate with a phone camera.'],
];
const TOPICS_HELP = ['Login or account', 'Exams and results', 'Study materials', 'Ask Lumi', 'Live classes', 'Something else'];

export function HelpPage() {
  const { data } = useApp();
  const { patch, setToast } = useSession();
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState(TOPICS_HELP[0]);
  const [text, setText] = useState('');
  const faqs = [...FAQS, ...MORE_FAQS].filter(([a, b]) => !q.trim() || `${a} ${b}`.toLowerCase().includes(q.trim().toLowerCase()));
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 10) { setToast('Describe the problem in a sentence or two'); return; }
    patch((d) => ({ tickets: [{ id: `ALS-${Math.floor(10000 + Math.random() * 89999)}`, topic, text: text.trim(), at: today(), status: 'open' }, ...d.tickets] }));
    setText('');
    setToast('Support request sent. We usually reply within one school day.');
  };
  return (
    <>
      <Title>Help &amp; Support</Title>
      <section className="help-hero card"><div className="grow"><h2>How can we help?</h2><label className="search-field big"><Search size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help articles and FAQs" aria-label="Search help" /></label></div><Mascot size={120} /></section>
      <section className="card pad mt-s"><h2>Frequently asked questions</h2>{faqs.map(([a, b]) => <details key={a}><summary>{a}</summary><p>{b}</p></details>)}{!faqs.length && <p className="muted">No answers match “{q}”. Send us a support request below.</p>}</section>
      <div className="grid-2 mt-s">
        <form className="card pad form" onSubmit={send}>
          <h2><LifeBuoy size={20} /> Contact support</h2>
          <label>Topic<select value={topic} onChange={(e) => setTopic(e.target.value)}>{TOPICS_HELP.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Describe the problem<textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="What happened, and what did you expect?" /></label>
          <div><button className="btn"><Send size={17} /> Send Request</button></div>
        </form>
        <section className="card pad">
          <h2>My support requests</h2>
          <div className="rows">{data.tickets.map((t) => <div className="row-card" key={t.id}><span className="grow"><b>{t.topic}</b><small>{t.id} • {fmtDate(t.at)} • {t.text}</small></span><span className={`pill ${t.status === 'open' ? 'amber' : 'green'}`}>{t.status === 'open' ? 'Open' : 'Closed'}</span>{t.status === 'open' && <button className="chip" onClick={() => patch((d) => ({ tickets: d.tickets.map((x) => (x.id === t.id ? { ...x, status: 'closed' } : x)) }))}>Close</button>}</div>)}</div>
          {!data.tickets.length && <Empty title="No requests yet" />}
          <p className="muted mt-s">For study questions use <Link className="link" to="/buddy">Ask Lumi</Link> or <Link className="link" to="/mentor">Ask a Mentor</Link>. School office: 9 am – 4 pm, Monday to Saturday.</p>
        </section>
      </div>
      <h2 className="mt">Your learning journey</h2>
      <div className="journey">{JOURNEY.map(([a, b, to], i) => <Link className="card" key={to} to={to}><i>{i + 1}</i><span>{a}<br />{b}</span></Link>)}</div>
    </>
  );
}
