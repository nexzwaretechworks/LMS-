import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { call } from '../api';
import { SubjectIcon } from '../components/Art';
import { Crumbs, Notice, Wait } from '../components/ui';
import type { Exam, QType } from '../data/types';
import { useAction, useApp, useLoad, when } from '../state';

export const TYPE_NAME: Record<QType, string> = { single: 'One correct answer', multi: 'More than one correct answer', truefalse: 'True or false', number: 'Number answer', written: 'Written answer' };
interface Detail extends Exam {
  now: string; sections: { type: QType; questions: number; marks: number }[];
  attempts: { id: string; n: number; submitted_at: string; score: number | null }[];
}
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const until = (ms: number) => {
  const m = Math.ceil(ms / 60_000);
  return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days`;
};

export function ExamPage() {
  const { id = '' } = useParams();
  const e = useApp().exams.find((x) => x.id === id);
  return <><Crumbs back="/quizzes" items={[{ label: 'Quizzes & Tests', to: '/quizzes' }, { label: e?.title ?? 'Exam' }]} /><ExamIntro key={id} id={id} /></>;
}

export function ExamIntro({ id, chapter }: { id: string; chapter?: { title: string; base: string; practiceLeft: boolean } }) {
  const app = useApp();
  const go = useNavigate();
  const { data: e, error, reload } = useLoad<Detail>(`/exams/${id}`);
  const [ok, setOk] = useState(false);
  const [wait, setWait] = useState(0);
  const a = useAction();
  // The server's clock decides when an exam opens, so a wrong clock on this device does not matter.
  useEffect(() => {
    if (e?.state !== 'upcoming') return;
    const opens = new Date(e.opens_at!).getTime() - (new Date(e.now).getTime() - Date.now());
    const look = () => { const w = opens - Date.now(); setWait(Math.max(0, w)); if (w <= 0) void reload(); };
    look();
    const t = setInterval(look, 5000);
    return () => clearInterval(t);
  }, [e, reload]);
  if (!e) return <Wait error={error} retry={reload} />;

  const start = () => a.run(async () => { const r = await call<{ id: string }>('POST', `/exams/${id}/attempts`); app.refresh().catch(() => {}); go(`/attempts/${r.id}`); });
  const test = e.kind === 'chapter_test';
  const canStart = e.state === 'open' || e.state === 'in_progress';
  const problem = a.error && <p className="form-error" role="alert">{a.error}</p>;
  return (
    <>
      <section className="card intro">
        <SubjectIcon id={e.code} size={90} /><h1>{chapter?.title ?? e.title}</h1>
        <p>{count(e.questions, 'question')} • {count(e.minutes, 'minute')} • {count(e.marks, 'mark')} • Pass mark {e.pass_mark}%</p>
        {!test && <p className="muted">{when(e.opens_at!)} to {when(e.closes_at!)} • {e.attempts_allowed === 0 ? 'Any number of attempts' : `${e.used} of ${count(e.attempts_allowed, 'attempt')} used`}</p>}
        {chapter?.practiceLeft && canStart && <p className="muted">You still have practice questions left. You can take the test now, or <Link to={`${chapter.base}/practice`}>practise first</Link>.</p>}
        {test && canStart && <>{problem}<button className="btn" disabled={a.busy} onClick={start}>{e.state === 'in_progress' ? 'Resume Test' : e.used ? 'Try Again' : 'Start Test'} <ArrowRight size={22} /></button></>}
        {e.state === 'upcoming' && <p className="pill grey">Opens in {until(wait)}</p>}
      </section>
      {e.state === 'closed' && <Notice kind="warn"><b>This exam has closed.</b> You did not take it. Speak to your teacher if you think this is wrong.</Notice>}
      {e.state === 'done' && <Notice kind="good"><b>You have taken this exam.</b> {e.waiting ? 'Your teacher has not released the result yet.' : 'Open your attempt below to see the result.'}</Notice>}
      {!test && (
        <section className="card table-wrap">
          <table>
            <thead><tr><th>Question type</th><th>Questions</th><th>Marks</th><th>Marked by</th></tr></thead>
            <tbody>{e.sections.map((s) => <tr key={s.type}><td><b>{TYPE_NAME[s.type]}</b></td><td>{count(s.questions, 'question')}</td><td>{count(s.marks, 'mark')}</td><td>{s.type === 'written' ? 'Teacher' : 'Automatic'}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {!test && (canStart || e.state === 'upcoming') && (
        <section className="card pad">
          <h2>Before you start</h2>
          {e.instructions && <p className="pre gap-b">{e.instructions}</p>}
          <ul className="plain">
            <li>Your answers save automatically.</li>
            <li>The clock keeps running if you close the page or lose your connection.</li>
            <li>You can come back on the same account until time runs out.</li>
            <li>When time runs out, your saved answers are submitted for you.</li>
          </ul>
          {canStart && (
            <>
              <label className="tickbox"><input type="checkbox" checked={ok} onChange={(x) => setOk(x.target.checked)} /> I have read the instructions</label>
              {problem}
              <button className="btn" disabled={!ok || a.busy} onClick={start}>{e.state === 'in_progress' ? 'Resume exam' : 'Start exam'} <ArrowRight size={22} /></button>
            </>
          )}
        </section>
      )}
      {e.attempts.length > 0 && (
        <section className="card pad"><h2>Your attempts</h2>
          <ul className="mini-list">{e.attempts.map((t) => <li key={t.id}><Link to={`/attempts/${t.id}/result`}><b>Attempt {t.n}</b></Link><span>{when(t.submitted_at)}, {t.score === null ? 'waiting for the result' : `${t.score}%`}</span></li>)}</ul>
        </section>
      )}
    </>
  );
}
