import { Check, ChevronLeft, ChevronRight, Clock, CloudOff, Flag, RefreshCw, SendHorizontal } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ApiError, call, message } from '../api';
import { Loading, Notice, Problem, Rich } from '../components/ui';
import type { QType } from '../data/types';
import { timeText, useApp } from '../state';

type Value = number | string | number[] | null;
interface Q { id: string; type: QType; marks: number; text: string; options: { i: number; text: string }[]; value: Value; flagged: boolean }
interface Paper { id: string; title: string; open: boolean; deadline: string; now: string; questions?: Q[] }
interface Unsent { value: Value; flagged: boolean; seq: number }

const blank = (v: Value) => v === null || v === '' || (Array.isArray(v) && !v.length);
const two = (n: number) => String(n).padStart(2, '0');

export function AttemptPage() {
  const { id = '' } = useParams();
  const [paper, setPaper] = useState<Paper | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setPaper(await call<Paper>('GET', `/attempts/${id}`)); } catch (e) { setError(message(e)); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  if (!paper) return error ? <div className="bare"><Problem text={error} retry={load} /></div> : <Loading full />;
  if (!paper.open || !paper.questions) return <Navigate to={`/attempts/${id}/result`} replace />;
  return <Run key={paper.id} paper={paper} questions={paper.questions} />;
}

/** Answers the server has not confirmed yet. They survive a page reload in this tab and are removed once saved. */
const holdKey = (id: string) => `lms-unsent-${id}`;
function readHeld(id: string, questions: Q[]): Map<string, Unsent> {
  try { return new Map((JSON.parse(sessionStorage.getItem(holdKey(id)) ?? '[]') as [string, Unsent][]).filter(([q]) => questions.some((x) => x.id === q))); } catch { return new Map(); }
}

function Run({ paper, questions }: { paper: Paper; questions: Q[] }) {
  const { student, refresh } = useApp();
  const go = useNavigate();
  const { id } = paper;
  const [unsent] = useState(() => readHeld(id, questions));
  const [qs, setQs] = useState<Q[]>(() => questions.map((q) => { const u = unsent.get(q.id); return u ? { ...q, value: u.value, flagged: u.flagged } : q; }));
  const [at, setAt] = useState(() => Math.max(0, qs.findIndex((q) => blank(q.value))));
  const [waiting, setWaiting] = useState(unsent.size);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [check, setCheck] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  /** How far this device's clock is from the server's. */
  const skew = useRef(new Date(paper.now).getTime() - Date.now());
  const deadline = useRef(new Date(paper.deadline).getTime());
  const [now, setNow] = useState(() => Date.now() + skew.current);
  const seq = useRef(0);
  const over = useRef(false);
  const sending = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const keep = useCallback(() => {
    setWaiting(unsent.size);
    try { if (unsent.size) sessionStorage.setItem(holdKey(id), JSON.stringify([...unsent])); else sessionStorage.removeItem(holdKey(id)); } catch { /* storage is off: the answers stay in memory */ }
  }, [id, unsent]);

  const finish = useCallback(() => {
    if (over.current) return;
    over.current = true;
    unsent.clear();
    keep();
    refresh().catch(() => {});
    go(`/attempts/${id}/result`, { replace: true });
  }, [go, id, keep, refresh, unsent]);

  /** Sends everything that is waiting. Resolves only when nothing is left to send. */
  const flush = useCallback(async () => {
    while (unsent.size && !over.current) {
      if (!sending.current) {
        const batch = [...unsent];
        sending.current = (async () => {
          try {
            const r = await call<{ savedAt: string; now: string; deadline: string }>('PUT', `/attempts/${id}/answers`, { answers: batch.map(([question, u]) => ({ question, ...u })) });
            skew.current = new Date(r.now).getTime() - Date.now();
            deadline.current = new Date(r.deadline).getTime();
            for (const [q, u] of batch) if (unsent.get(q)?.seq === u.seq) unsent.delete(q);
            setSavedAt(r.savedAt); setOffline(false); setProblem('');
          } catch (e) {
            if (e instanceof ApiError && e.code === 'closed') return finish();
            const lost = e instanceof ApiError && e.offline;
            setOffline(lost);
            if (!lost) setProblem(`Your last answer is not saved yet. ${message(e)}`);
            throw e;
          } finally { sending.current = null; keep(); }
        })();
      }
      await sending.current;
    }
  }, [finish, id, keep, unsent]);

  const change = (q: Q, next: Partial<Pick<Q, 'value' | 'flagged'>>, delay = 0) => {
    const x = { ...q, ...next };
    setQs((l) => l.map((o) => (o.id === q.id ? x : o)));
    // Rising numbers on the server's clock let the newest answer win, even from two devices.
    seq.current = Math.max(seq.current + 1, Math.round(Date.now() + skew.current));
    unsent.set(q.id, { value: x.value, flagged: x.flagged, seq: seq.current });
    keep();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush().catch(() => {}), delay);
  };

  useEffect(() => {
    const retry = () => { flush().catch(() => {}); };
    const leaving = (e: BeforeUnloadEvent) => { if (unsent.size && !over.current) { retry(); e.preventDefault(); } };
    retry();
    const t = setInterval(retry, 5000);
    window.addEventListener('online', retry);
    window.addEventListener('beforeunload', leaving);
    document.addEventListener('visibilitychange', retry);
    return () => {
      clearInterval(t); clearTimeout(timer.current); retry();
      window.removeEventListener('online', retry); window.removeEventListener('beforeunload', leaving); document.removeEventListener('visibilitychange', retry);
    };
  }, [flush, unsent]);

  const submit = useCallback(async (timeUp: boolean) => {
    setBusy(true);
    clearTimeout(timer.current);
    try {
      // The student's own submit waits until every answer is on the server. At time up, what was saved counts.
      try { await flush(); } catch (e) { if (!timeUp) throw e; }
      if (!over.current) { await call('POST', `/attempts/${id}/submit`); finish(); }
    } catch (e) {
      setProblem(timeUp ? 'Time is up. Answers saved before time ran out are submitted for you. Reconnect to see your result.' : `Not submitted yet. ${message(e)}`);
      setBusy(false);
    }
  }, [finish, flush, id]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now() + skew.current), 500); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((deadline.current - now) / 1000));
  const up = left === 0;
  useEffect(() => {
    if (!up) return;
    void submit(true);
    const t = setInterval(() => { if (!over.current) void submit(true); }, 5000);
    return () => clearInterval(t);
  }, [up, submit]);

  const q = qs[at];
  const open = (i: number) => { setAt(i); setCheck(false); window.scrollTo(0, 0); };
  const review = () => { setCheck(true); window.scrollTo(0, 0); };
  const empty = qs.filter((x) => blank(x.value)).length, flagged = qs.filter((x) => x.flagged).length;
  const warning = left <= 60 ? 'Less than 1 minute left.' : left <= 300 ? 'Less than 5 minutes left.' : '';
  return (
    <div className="shell exam">
      <header className="exam-top">
        <div><b>{paper.title}</b><span>{student.name}, Class {student.cls}-{student.section}</span></div>
        <span className={`saved${waiting ? ' wait' : ''}`} role="status">{waiting ? (offline ? <><CloudOff size={22} /> Waiting to save</> : 'Saving…') : <><Check size={22} /> {savedAt ? 'All answers saved' : 'Saves automatically'}</>}</span>
        <span className={`timer${left <= 300 ? ' low' : ''}`} role="timer"><Clock size={26} /> {left >= 3600 && `${Math.floor(left / 3600)}:`}{two(Math.floor((left % 3600) / 60))}:{two(left % 60)}</span>
      </header>
      <main className="page">
        {offline && !up && <Notice kind="warn"><b>You are offline. Keep answering.</b> {waiting === 1 ? '1 answer is' : `${waiting} answers are`} waiting to be sent. The clock is still running. {savedAt && `Last saved at ${timeText(savedAt)}. `}<button className="link" onClick={() => flush().catch(() => {})}><RefreshCw size={18} /> Try now</button></Notice>}
        {problem && <Notice kind="bad">{problem}</Notice>}
        {warning && !up && <Notice kind="warn"><b>{warning}</b> Your answers are submitted for you when time runs out.</Notice>}
        {up && <section className="card intro"><h1>Time is up</h1><p>Submitting your saved answers…</p></section>}
        {!up && check && (
          <>
            <h1>Ready to submit?</h1>
            <div className="trio stats">{[[qs.length - empty, 'Answered'], [flagged, 'Marked for review'], [empty, 'Not answered']].map(([n, t]) => <section key={t} className="card"><b>{n}</b><span>{t}</span></section>)}</div>
            {empty + flagged > 0 && (
              <section className="card pad"><h2>Look at these again</h2>
                <ul className="mini-list">{qs.map((x, i) => (blank(x.value) || x.flagged) && <li key={x.id}><b>Question {i + 1}</b><span>{[blank(x.value) && 'Not answered', x.flagged && 'Marked for review'].filter(Boolean).join(', ')}</span><button className="btn ghost sm" onClick={() => open(i)}>Go to question</button></li>)}</ul>
              </section>
            )}
            <Notice>You cannot change your answers after submitting.</Notice>
            <div className="pager"><button className="btn ghost" onClick={() => setCheck(false)}>Keep working</button><button className="btn" disabled={busy} onClick={() => submit(false)}><SendHorizontal size={22} /> {busy ? 'Submitting…' : 'Submit'}</button></div>
          </>
        )}
        {!up && !check && (
          <div className="split">
            <div className="stack">
              <section className="card quiz">
                <header><h2>Question {at + 1} of {qs.length}</h2><span className="pill violet-pill">{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</span></header>
                <p className="q pre"><Rich text={q.text} /></p>
                <Answer key={q.id} q={q} set={(value, delay) => change(q, { value }, delay)} />
              </section>
              <div className="pager three">
                <button className="btn ghost" disabled={at === 0} onClick={() => open(at - 1)}><ChevronLeft size={22} /> Previous</button>
                <button className={`btn ghost${q.flagged ? ' flagged' : ''}`} aria-pressed={q.flagged} onClick={() => change(q, { flagged: !q.flagged })}><Flag size={20} /> {q.flagged ? 'Marked' : 'Mark for review'}</button>
                {at < qs.length - 1 ? <button className="btn" onClick={() => open(at + 1)}>Next <ChevronRight size={22} /></button> : <button className="btn" onClick={review}>Review <ChevronRight size={22} /></button>}
              </div>
            </div>
            <aside className="stack">
              <nav className="card pad" aria-label="Questions"><h2>Questions</h2>
                <div className="palette">{qs.map((x, i) => <button key={x.id} className={`${x.flagged ? 'flag' : blank(x.value) ? '' : 'done'}${i === at ? ' at' : ''}`} aria-current={i === at ? 'true' : undefined} aria-label={`Question ${i + 1}, ${blank(x.value) ? 'not answered' : 'answered'}${x.flagged ? ', marked for review' : ''}`} onClick={() => open(i)}>{i + 1}</button>)}</div>
                <p className="legend"><span className="done">Answered</span><span className="flag">Marked for review</span><span>Not answered</span></p>
              </nav>
              <button className="btn wide" onClick={review}><SendHorizontal size={22} /> Submit</button>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

function Answer({ q, set }: { q: Q; set: (v: Value, delay?: number) => void }) {
  if (q.type === 'written') return <textarea className="answer" rows={9} maxLength={20_000} value={(q.value as string) ?? ''} onChange={(e) => set(e.target.value, 800)} placeholder="Write your answer here" aria-label="Your answer" />;
  if (q.type === 'number') return <input className="answer" inputMode="text" maxLength={40} value={(q.value as string) ?? ''} onChange={(e) => set(e.target.value, 600)} placeholder="Type a number" aria-label="Your answer, a number" />;
  const many = q.type === 'multi', picked = Array.isArray(q.value) ? q.value : [];
  return (
    <div className="opts" role={many ? 'group' : 'radiogroup'} aria-label="Answers">
      {many && <p className="muted">Choose all that are correct.</p>}
      {q.options.map(({ i, text }) => {
        const on = many ? picked.includes(i) : q.value === i;
        return <button key={i} role={many ? 'checkbox' : 'radio'} aria-checked={on} className={`opt${on ? ' on' : ''}`} onClick={() => set(many ? (on ? picked.filter((x) => x !== i) : [...picked, i]) : i)}><span className={many ? 'radio box' : 'radio'} /><span><Rich text={text} /></span></button>;
      })}
      {!blank(q.value) && <button className="link" onClick={() => set(many ? [] : null)}>Clear answer</button>}
    </div>
  );
}
