import { ArrowRight, Check, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { call } from '../api';
import { Chips, Empty, Field, Rich, Ring, Wait } from '../components/ui';
import type { SubjectId } from '../data/types';
import { useAction, useApp, useLoad } from '../state';
import { QuizTabs } from './Quiz';

type Level = 'easy' | 'medium' | 'hard';
interface Q { id: string; type: string; difficulty: Level; text: string; options: string[] }
interface SetData { id: string; questions: Q[] }
interface Count { code: SubjectId; n: number; difficulty: Level; count: number }
const LEVEL: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** Practice from the teachers' question bank. */
export function PracticeSetPage() {
  const app = useApp();
  const go = useNavigate();
  const [params] = useSearchParams();
  const { data: bank, error, reload } = useLoad<Count[]>('/practice/options');
  const [f, setF] = useState<{ subject: string; n: number; level: 'any' | Level; count: number }>({ subject: params.get('subject') ?? '', n: 0, level: 'any', count: 10 });
  const [set, setSet] = useState<SetData | null>(null);
  const a = useAction();
  const top = <><h1>Practice</h1><QuizTabs tab={1} set={(i) => go(i === 2 ? '/quizzes?tab=results' : '/quizzes')} /></>;
  if (!bank) return <>{top}<Wait error={error} retry={reload} /></>;
  const subjects = app.subjects.filter((s) => bank.some((b) => b.code === s.id));
  if (!subjects.length) return <>{top}<Empty title="No practice questions yet">They appear here when your teachers approve them.</Empty></>;

  const sub = subjects.find((s) => s.id === f.subject) ?? subjects[0];
  const chapters = [...new Set(bank.filter((b) => b.code === sub.id).map((b) => b.n))].sort((x, y) => x - y);
  const n = chapters.includes(f.n) ? f.n : 0;
  const match = bank.filter((b) => b.code === sub.id && (!n || b.n === n) && (f.level === 'any' || b.difficulty === f.level)).reduce((t, b) => t + b.count, 0);
  const start = () => void a.run(async () => setSet(await call<SetData>('POST', '/practice/sets', { subject: sub.id, n: n || null, difficulty: f.level === 'any' ? null : f.level, count: f.count })));
  return (
    <>
      {top}
      <div className={set ? 'split' : 'stack'}>
        {set && <RunSet key={set.id} set={set} again={start} done={app.refresh} />}
        <form className="card pad form" onSubmit={(e) => { e.preventDefault(); start(); }}>
          <h2>New practice set</h2>
          <Field label="Subject"><select value={sub.id} onChange={(e) => setF({ ...f, subject: e.target.value, n: 0 })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Chapter"><select value={n} onChange={(e) => setF({ ...f, n: Number(e.target.value) })}><option value={0}>All chapters</option>{chapters.map((c) => <option key={c} value={c}>Ch. {c}: {sub.chapters[c - 1]}</option>)}</select></Field>
          <div className="field"><span>Difficulty</span><Chips label="Difficulty" value={f.level} onChange={(level) => setF({ ...f, level })} items={[['any', 'Any'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} /></div>
          <Field label="Questions" hint={match ? `${match} approved ${match === 1 ? 'question matches' : 'questions match'}` : 'No approved questions match. Try another level or chapter.'}><select value={f.count} onChange={(e) => setF({ ...f, count: Number(e.target.value) })}>{[5, 10, 15, 20].map((c) => <option key={c}>{c}</option>)}</select></Field>
          {a.error && <p className="form-error" role="alert">{a.error}</p>}
          <button className="btn" disabled={a.busy || !match}>{set ? 'Start new set' : 'Start practice'}</button>
        </form>
      </div>
    </>
  );
}

function RunSet({ set, again, done }: { set: SetData; again: () => void; done: () => Promise<void> }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [value, setValue] = useState<number | string | number[] | null>(null);
  const [reply, setReply] = useState<{ right: boolean; answer: string; why: string } | null>(null);
  const { busy, error, run } = useAction();
  const q = set.questions[i], right = results.filter(Boolean).length;
  if (!q) {
    return (
      <section className="card result">
        <Ring pct={Math.round((right / results.length) * 100)} size={140} stroke={17}><b>{right}/{results.length}</b>Correct</Ring>
        <div><h2>Practice finished</h2><p>{right === results.length ? 'Every answer was right.' : 'Questions you missed will come up again.'}</p><div className="acts"><button className="btn" onClick={again}>Practise again</button></div></div>
      </section>
    );
  }
  const many = q.type === 'multi', ticks = Array.isArray(value) ? value : [];
  const ready = many ? ticks.length > 0 : typeof value === 'string' ? value.trim() !== '' : value !== null;
  const check = () => {
    if (reply || !ready) return;
    void run(async () => {
      const r = await call('POST', `/practice/sets/${set.id}/answers`, { question: q.id, value });
      setReply(r);
      setResults([...results, r.right]);
      if (i === set.questions.length - 1) done().catch(() => {});
    });
  };
  const next = () => { setI(i + 1); setValue(null); setReply(null); };
  return (
    <section className="card quiz">
      <header><h2>Question {i + 1} of {set.questions.length}</h2><span className="acts tight"><span className="pill amber">{LEVEL[q.difficulty]}</span>{results.length > 0 && <span className="pill green">{right} of {results.length} correct</span>}</span></header>
      <p className="q pre"><Rich text={q.text} /></p>
      {q.type === 'number' ? <input className="answer" disabled={!!reply} value={(value as string) ?? ''} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') check(); }} placeholder="Type a number" aria-label="Your answer, a number" /> : (
        <div className="opts" role={many ? 'group' : 'radiogroup'} aria-label="Answers">
          {many && <p className="muted">Choose all that are correct.</p>}
          {q.options.map((o, k) => {
            const on = many ? ticks.includes(k) : value === k;
            return <button key={k} role={many ? 'checkbox' : 'radio'} aria-checked={on} disabled={!!reply} className={`opt${on ? (reply && !reply.right ? ' bad' : ' on') : ''}`} onClick={() => setValue(many ? (on ? ticks.filter((x) => x !== k) : [...ticks, k]) : k)}><span className={many ? 'radio box' : 'radio'} /><span><Rich text={o} /></span>{reply && on && (reply.right ? <Check className="mark" /> : <X className="mark" />)}</button>;
          })}
        </div>
      )}
      {reply && <p className={`why${reply.right ? ' good' : ''}`} role="status"><b>{reply.right ? 'Correct.' : 'Not quite.'}</b> {!reply.right && <>The answer is <Rich text={reply.answer} />. </>}<Rich text={reply.why ?? ''} /></p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="acts end">{reply ? <button className="btn" onClick={next}>{i < set.questions.length - 1 ? 'Next question' : 'See my score'} <ArrowRight size={22} /></button> : <button className="btn" disabled={!ready || busy} onClick={check}>Check answer</button>}</div>
    </section>
  );
}
