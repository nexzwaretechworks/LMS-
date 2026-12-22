import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { call } from '../api';
import capBooks from '../assets/hero-cap-books.webp';
import { BRAND, Mascot } from '../components/Brand';
import { Logo } from '../components/Art';
import { Field, Notice } from '../components/ui';
import { useAction, useLoad, useSession } from '../state';

function AuthShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-art" aria-hidden="true"><p>Welcome to<br />{BRAND.product}</p><span>Exam readiness for Classes 9 – 10 • Learn • Practice • Test • Improve</span><Mascot fallback={<img src={capBooks} alt="" />} /></section>
      <section className="auth-form"><Logo /><div><h1>{title}</h1><p className="muted">{intro}</p></div>{children}</section>
    </main>
  );
}

export function LoginPage() {
  const { reload } = useSession();
  const go = useNavigate();
  const { pathname } = useLocation();
  const { data: school } = useLoad<{ school: string; email: boolean }>('/auth/config');
  const [f, setF] = useState({ login: '', password: '' });
  const { busy, error, setError, run } = useAction();
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!f.login.trim() || !f.password) return setError('Enter your ID and password.');
    void run(async () => {
      const { role } = await call<{ role: string }>('POST', '/auth/login', f);
      await reload();
      if (role === 'student' && pathname.startsWith('/teach')) go('/', { replace: true });
    });
  };
  return (
    <AuthShell title="Login" intro={school?.school ?? 'Classes 9 – 10'}>
      <form className="form" onSubmit={send} noValidate>
        <Field label="Student ID or email"><input value={f.login} autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} onChange={(e) => setF({ ...f, login: e.target.value })} /></Field>
        <Field label="Password" hint="Your school gives you your first password."><input type="password" value={f.password} autoComplete="current-password" onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Checking…' : 'Login'}</button>
        <Link className="link" to="/reset-password">Forgot password?</Link>
      </form>
    </AuthShell>
  );
}

const RULE = 'Use at least 10 characters. Three unrelated words work well.';
function TwoPasswords({ busy, label, send, error, setError, first }: { busy: boolean; label: string; send: (p: string, current: string) => void; error: string; setError: (s: string) => void; first?: string }) {
  const [p, setP] = useState(['', '', '']);
  const set = (i: number, v: string) => setP(p.map((x, k) => (k === i ? v : x)));
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (p[1] !== p[2]) return setError('The two new passwords are not the same.');
    send(p[1], p[0]);
  };
  return (
    <form className="form" onSubmit={go} noValidate>
      {first && <Field label={first}><input type="password" autoComplete="current-password" value={p[0]} onChange={(e) => set(0, e.target.value)} /></Field>}
      <Field label="New password" hint={RULE}><input type="password" autoComplete="new-password" value={p[1]} onChange={(e) => set(1, e.target.value)} /></Field>
      <Field label="New password again"><input type="password" autoComplete="new-password" value={p[2]} onChange={(e) => set(2, e.target.value)} /></Field>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{label}</button>
    </form>
  );
}

/** Used in Account Settings and at the first login. */
export function ChangePassword({ first, done }: { first: string; done: () => Promise<unknown> | void }) {
  const a = useAction();
  const [n, setN] = useState(0);
  return <TwoPasswords key={n} {...a} first={first} label="Change password" send={(next, current) => void a.run(async () => { await call('POST', '/auth/password', { current, next }); setN((x) => x + 1); await done(); }, 'Password changed. Other devices were logged out.')} />;
}

export function NewPasswordPage() {
  const { reload, signOut } = useSession();
  return (
    <AuthShell title="Choose your own password" intro="Your first password was set by your school. Choose one that only you know.">
      <ChangePassword first="Password you logged in with" done={reload} />
      <button className="link" onClick={signOut}>Log out</button>
    </AuthShell>
  );
}

export function ForgotPage() {
  const token = useSearchParams()[0].get('token');
  return token ? <ResetPage token={token} /> : <RequestPage />;
}
function RequestPage() {
  const { data } = useLoad<{ email: boolean }>('/auth/config');
  const { busy, error, setError, run } = useAction();
  const [login, setLogin] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <AuthShell title="Reset your password" intro="We send a link to the email your school has on record.">
      {data && !data.email ? <Notice kind="warn"><b>Email is not connected yet.</b> Ask your teacher to reset your password.</Notice> : sent ? <Notice kind="good"><b>Check your email.</b> If that account exists, a link is on its way. It works once and expires in 30 minutes.</Notice> : (
        <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); if (!login.trim()) return setError('Enter your ID or email.'); void run(async () => { await call('POST', '/auth/reset-request', { login }); setSent(true); }); }}>
          <Field label="Student ID or email"><input value={login} autoFocus autoComplete="username" autoCapitalize="none" onChange={(e) => setLogin(e.target.value)} /></Field>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>Send reset link</button>
        </form>
      )}
      <p className="muted">No email on record? Your teacher can give you a new password.</p>
      <Link className="link" to="/teach"><ArrowLeft size={18} /> Back to login</Link>
    </AuthShell>
  );
}
function ResetPage({ token }: { token: string }) {
  const a = useAction();
  const go = useNavigate();
  const { setToast, reload } = useSession();
  return (
    <AuthShell title="Choose a new password" intro="Every device will be logged out.">
      <TwoPasswords {...a} label="Save password" send={(password) => void a.run(async () => { await call('POST', '/auth/reset', { token, password }); await reload(); go('/teach', { replace: true }); setToast('Password saved. You can log in now.'); })} />
      <Link className="link" to="/reset-password">Ask for a new link</Link>
    </AuthShell>
  );
}
