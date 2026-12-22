import { ChevronRight, Headphones, LockKeyhole, LogOut, Pencil, Settings, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { call } from '../api';
import { AVATARS } from '../components/Layout';
import { Crumbs, Wait } from '../components/ui';
import type { NoteType } from '../data/types';
import { useAction, useApp, useLoad, useSession, when } from '../state';
import { ChangePassword } from './Auth';
import { cheerOfTheDay, Mascot } from '../components/Brand';

export function ProfilePage() {
  const { student } = useApp();
  const { signOut } = useSession();
  const go = useNavigate();
  const rows = [
    { to: 'details', icon: UserRound, t: 'My Details', s: '' },
    { to: 'preferences', icon: Settings, t: 'Preferences', s: '(Subjects, Notifications)' },
    { to: 'account', icon: LockKeyhole, t: 'Account Settings', s: '(Password, Devices, Learning data)' },
    { to: 'help', icon: Headphones, t: 'Help & Support', s: '' },
  ];
  return (
    <>
      <h1>My Profile</h1>
      <section className="card profile"><img src={AVATARS[student.avatar]} alt="" /><div><h2>{student.name}</h2><p>Class {student.cls} – Section {student.section}</p></div><Link to="/profile/details" className="edit" aria-label="Edit my details"><Pencil size={28} /></Link></section>
      <section className="card cheer"><Mascot height={96} /><div><h2>Keep it up, {student.name.split(' ')[0]}!</h2><p>{cheerOfTheDay()}</p></div></section>
      <div className="rows">
        {rows.map(({ to, icon: Icon, t, s }) => <Link key={to} className="row" to={`/profile/${to}`}><Icon size={32} strokeWidth={1.8} /><span className="row-t inline"><b>{t}</b> {s}</span><ChevronRight size={24} /></Link>)}
        <button className="row" onClick={() => { go('/'); void signOut(); }}><LogOut size={32} strokeWidth={1.8} /><span className="row-t inline"><b>Log out</b></span></button>
      </div>
    </>
  );
}

const TITLES: Record<string, string> = { details: 'My Details', preferences: 'Preferences', account: 'Account Settings', help: 'Help & Support' };

export function ProfileSectionPage() {
  const { section = '' } = useParams();
  if (!TITLES[section]) return <Navigate to="/profile" replace />;
  return (
    <>
      <Crumbs back="/profile" items={[{ label: 'My Profile', to: '/profile' }, { label: TITLES[section] }]} />
      {section === 'details' && <Details />}
      {section === 'preferences' && <Preferences />}
      {section === 'account' && <Account />}
      {section === 'help' && <Help />}
    </>
  );
}

function Details() {
  const app = useApp();
  const { student } = app;
  const [f, setF] = useState({ guardian: student.guardian, phone: student.phone });
  const { busy, error, run } = useAction();
  const save = (e: FormEvent) => { e.preventDefault(); void run(async () => { await call('PUT', '/me/profile', f); await app.refresh(); }, 'Details saved.'); };
  return (
    <form className="card pad form" onSubmit={save}>
      <h2>My Details</h2>
      <div className="grid2">
        {[['Name', student.name], ['Student ID', student.id], ['Class', `${student.cls} – Section ${student.section}`], ['Roll number', student.rollNo], ['Email', student.email]].map(([l, v]) => <label key={l}>{l}<input value={v} readOnly /></label>)}
        <label>Parent / guardian<input value={f.guardian} onChange={(e) => setF({ ...f, guardian: e.target.value })} /></label>
        <label>Phone<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      </div>
      <p className="muted">Ask your school office to change the greyed-out details.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>Save</button>
    </form>
  );
}

const NOTE_NAMES: [NoteType, string][] = [['live', 'Live class reminders'], ['assignment', 'Assignment reminders'], ['exam', 'Exam reminders'], ['result', 'Results and feedback'], ['reply', 'Teacher replies'], ['weekly', 'Weekly progress report']];

function Preferences() {
  const app = useApp();
  const mail = app.connected.email && !!app.student.email;
  return (
    <>
      <section className="card pad"><h2>My Subjects</h2><div className="chips">{app.subjects.map((s) => <Link key={s.id} to={`/learning/${s.id}`} className="pill violet-pill">{s.name}</Link>)}</div></section>
      <section className="card pad"><h2>Notifications</h2>
        <div className="prefs" role="group" aria-label="Notifications">
          <div className="prefs-h" aria-hidden="true"><span /><span>In app</span><span>Email</span></div>
          {NOTE_NAMES.map(([k, l]) => {
            const p = app.prefs[k];
            return <div key={k}><span>{l}</span><input type="checkbox" role="switch" aria-label={`${l}, in app`} checked={p.in_app} onChange={(e) => app.setPref(k, { ...p, in_app: e.target.checked })} /><input type="checkbox" role="switch" aria-label={`${l}, email`} disabled={!mail} checked={mail && p.email} onChange={(e) => app.setPref(k, { ...p, email: e.target.checked })} /></div>;
          })}
        </div>
        <p className="muted">{!app.connected.email ? 'Email is not connected yet, so notifications appear in the app only.' : !app.student.email ? 'Your school has no email address for you. Ask the school office to add one.' : `Emails go to ${app.student.email}. Your school manages this address.`}</p>
      </section>
    </>
  );
}

/** Turns the browser's long description into something a student can recognise. */
const device = (ua: string) => `${/Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'} on ${/Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone or iPad' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'another device'}`;

function Account() {
  const app = useApp();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const s = useLoad<{ device: string; since: string; lastSeen: string; current: boolean }[]>('/auth/sessions');
  return (
    <>
      <section className="card pad"><h2>Password</h2><ChangePassword first="Current password" done={s.reload} /></section>
      <section className="card pad"><h2>Where you are logged in</h2>
        {!s.data ? <Wait error={s.error} retry={s.reload} /> : (
          <><ul className="mini-list">{s.data.map((x) => <li key={x.since + x.lastSeen}><b>{device(x.device)}</b><span>{x.current ? 'This device' : `Last used ${when(x.lastSeen)}`}</span></li>)}</ul>
            {s.data.length > 1 && <div className="acts"><button className="btn ghost" disabled={busy} onClick={() => run(async () => { await call('POST', '/auth/sessions/end-others'); await s.reload(); }, 'Other devices were logged out.')}>Log out other devices</button></div>}</>
        )}
      </section>
      <section className="card pad"><h2>Learning data</h2><p>Reset your lesson progress, practice, notes, bookmarks and chat. Points, marks, submitted work, test results and certificates are school records and stay.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="acts">{sure ? <><button className="btn ghost" onClick={() => setSure(false)}>Cancel</button><button className="btn danger" disabled={busy} onClick={() => run(async () => { await call('POST', '/me/reset'); await app.refresh(); setSure(false); }, 'Learning data reset.')}>Yes, reset</button></> : <button className="btn ghost" onClick={() => setSure(true)}>Reset my data</button>}</div></section>
    </>
  );
}

function Help() {
  const faq = [
    ['How do I complete a chapter?', 'Read the theory, watch the video lesson, solve all practice questions and score 80% or more in the chapter test. You can open any chapter at any time.'],
    ['Can I retake a chapter test?', 'Yes. Your best score is kept.'],
    ['How do I submit an assignment?', 'Open Assignments, choose one marked To Do, type your answer or attach a file, then press Submit Assignment. Drafts save by themselves.'],
    ['What if my connection drops during an exam?', 'Keep answering. Answers are sent when you reconnect. The clock keeps running, and saved answers are submitted when time runs out.'],
    ['I forgot my password.', 'Press Forgot password on the login page, or ask your teacher for a new one.'],
    ['How can someone check my certificate?', 'They scan the QR code on it, or open the link you copy from the certificate.'],
  ];
  return <section className="card pad"><h2>Help & Support</h2>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>;
}
