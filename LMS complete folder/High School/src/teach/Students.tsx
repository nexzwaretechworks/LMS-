import { useState } from 'react';
import { call } from '../api';
import { Empty, Field, Notice, Wait } from '../components/ui';
import { shortDate, useAction, useLoad } from '../state';

interface Item { id: string; name: string; login_id: string; grade: number; section: string; certificates: { id: string; code: string; title: string; date: string; revoked: boolean }[] }

export function StudentsTeach() {
  const { data, error, reload } = useLoad<Item[]>('/teach/students');
  const [q, setQ] = useState('');
  const list = (data ?? []).filter((s) => `${s.name} ${s.login_id} ${s.grade}-${s.section}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <h1>Students</h1>
      <div className="filters"><Field label="Find a student"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, ID or class" /></Field></div>
      {!data ? <Wait error={error} retry={reload} /> : list.length ? list.map((s) => <Card key={s.id} s={s} done={reload} />) : <Empty title="No students match" />}
    </>
  );
}

function Card({ s, done }: { s: Item; done: () => Promise<void> }) {
  const a = useAction();
  const [mode, setMode] = useState<'' | 'reset' | 'award'>('');
  const [title, setTitle] = useState('');
  const [revoke, setRevoke] = useState('');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  return (
    <section className="card pad">
      <header className="head"><div><h2>{s.name}</h2><p>{s.login_id} • {s.grade}-{s.section}</p></div>
        <div className="acts"><button className="btn ghost sm" onClick={() => setMode(mode === 'award' ? '' : 'award')}>Give certificate</button><button className="btn ghost sm" onClick={() => setMode(mode === 'reset' ? '' : 'reset')}>Reset password</button></div></header>
      {mode === 'reset' && !password && <div className="gap"><Notice kind="warn"><b>Give {s.name} a new password?</b> The old one stops working and every device is logged out. <button className="link" disabled={a.busy} onClick={() => a.run(async () => setPassword((await call<{ password: string }>('POST', `/teach/students/${s.id}/reset-password`)).password))}>Yes, reset it</button></Notice></div>}
      {password && <div className="gap"><Notice kind="good"><b>New password:</b> <span className="secret">{password}</span><br />Give it to the student in person. It is shown only once, and they must choose their own at the next login. <button className="link" onClick={() => { setPassword(''); setMode(''); }}>Done</button></Notice></div>}
      {mode === 'award' && <form className="num gap end" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await call('POST', `/teach/students/${s.id}/certificates`, { title }); await done(); setTitle(''); setMode(''); }, 'Certificate issued.'); }}><Field label="What is it for?"><input maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Maths Olympiad Practice" /></Field><button className="btn" disabled={a.busy}>Issue</button></form>}
      {a.error && <p className="form-error gap" role="alert">{a.error}</p>}
      {s.certificates.length > 0 && <ul className="mini-list gap">{s.certificates.map((c) => (
        <li key={c.id}><b>{c.title}</b><span>{c.code}, {shortDate(c.date)}</span>{c.revoked ? <span className="pill sm red">Withdrawn</span> : revoke === c.id ? (
          <form className="num end" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await call('POST', `/teach/certificates/${c.id}/revoke`, { reason }); await done(); setRevoke(''); setReason(''); }, 'Certificate withdrawn.'); }}><Field label="Reason"><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field><button className="btn danger sm" disabled={a.busy}>Withdraw</button></form>
        ) : <button className="link" onClick={() => setRevoke(c.id)}>Withdraw</button>}</li>
      ))}</ul>}
    </section>
  );
}
