import { ArrowRight, Check, PencilLine, X } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { call } from '../api';
import { Bar, Crumbs, Field, Notice, Rich, Ring, Wait } from '../components/ui';
import type { QType, SubjectId } from '../data/types';
import { REWARD, shortDate, useAction, useApp, useLoad, when } from '../state';
import { TYPE_NAME } from './Exam';

interface Review { id: string; n: number; type: QType; text: string; mine: string; right: string; why: string; marks: number; max: number; feedback: string | null }
interface Result {
  id: string; examId: string; title: string; kind: 'exam' | 'chapter_test'; n: number; subject: SubjectId; chapter: number | null; submittedAt: string; submittedBy: string; passMark: number;
  history: { id: string; n: number; submitted_at: string; score: number | null }[]; recheck: string | null; state: 'in_progress' | 'waiting' | 'ready';
  score: number; max: number; pct: number; bySection: { type: QType; got: number; max: number }[]; reviewFrom: string | null; review: Review[];
}

export function ResultPage() {
  const app = useApp();
  const { id = '' } = useParams();
  const { data: r, error, reload } = useLoad<Result>(`/attempts/${id}/result`);
  if (!r) return <Wait error={error} retry={reload} />;
  if (r.state === 'in_progress') return <Navigate to={`/attempts/${id}`} replace />;
  const test = r.kind === 'chapter_test', base = `/learning/${r.subject}/${r.chapter}`;
  const exam = test ? `/quizzes/${r.subject}/${r.chapter}` : `/exams/${r.examId}`;
  const crumbs = <Crumbs back="/quizzes?tab=results" items={[{ label: 'Quizzes & Tests', to: '/quizzes' }, { label: r.title, to: exam }, { label: 'Result' }]} />;
  const sent = `Submitted ${when(r.submittedAt)}${r.submittedBy === 'timer' ? ' when time ran out' : ''}.`;
  if (r.state === 'waiting') return <>{crumbs}<section className="card intro"><h1>Submitted</h1><p>{sent}</p><p>Your teacher is checking this exam. You will get a notification when the result is ready.</p><Link className="btn" to="/quizzes">Back to Quizzes & Tests</Link></section></>;

  const pass = r.pct >= r.passMark;
  const complete = test && app.chapter(r.subject, r.chapter!).completed;
  const next = !test ? '' : !pass ? `Score ${r.passMark}% or more to complete the test.` : complete ? `This chapter is complete. You earned ${REWARD} points.` : 'Finish the other steps to complete this chapter.';
  return (
    <>
      {crumbs}
      <section className="card result">
        <Ring pct={r.pct} size={150} stroke={18}><b>{r.pct}%</b>Score</Ring>
        <div>
          <h1>{pass ? 'Well done!' : 'Good try'}</h1><p>{r.score} of {r.max} marks. {sent} {next}</p>
          <div className="acts">
            {test && <Link className="btn ghost" to={exam}>Try again</Link>}
            {test ? <Link className="btn" to={complete ? `${base}/reward` : base}>{complete ? 'See reward' : 'Back to chapter'} <ArrowRight size={20} /></Link> : <Link className="btn" to={`/practice?subject=${r.subject}`}>Practise weak areas <ArrowRight size={20} /></Link>}
          </div>
        </div>
      </section>
      {r.bySection.length > 1 && (
        <section className="card pad"><h2>By question type</h2>
          <div className="bars long">{r.bySection.map((s) => <div key={s.type}><span>{TYPE_NAME[s.type]}</span><Bar pct={Math.round((s.got / s.max) * 100)} gloss={r.subject} label={TYPE_NAME[s.type]} /><b>{s.got}/{s.max}</b></div>)}</div>
        </section>
      )}
      {r.history.length > 1 && (
        <section className="card pad"><h2>Attempt history</h2>
          <ul className="mini-list">{r.history.map((h) => <li key={h.id}>{h.id === r.id ? <b>Attempt {h.n} (this one)</b> : <Link to={`/attempts/${h.id}/result`}><b>Attempt {h.n}</b></Link>}<span>{shortDate(h.submitted_at)}, {h.score === null ? 'waiting' : `${h.score}%`}</span></li>)}</ul>
        </section>
      )}
      {r.reviewFrom ? <Notice>Answers open for review when the exam closes for everyone, {when(r.reviewFrom)}.</Notice> : (
        <section className="card review">
          <h2>Review answers</h2>
          {r.review.map((q) => {
            const full = q.marks >= q.max, written = q.type === 'written';
            return (
              <div key={q.id} className="rev">
                <span className={full ? 'tick' : written ? 'tick part' : 'cross'}>{full ? <Check size={18} strokeWidth={3} /> : written ? <PencilLine size={17} /> : <X size={18} strokeWidth={3} />}</span>
                <div>
                  <b>{q.n}. <Rich text={q.text} /></b>
                  {(!full || written) && <p className="pre">Your answer: {!q.mine ? 'Not answered' : written ? q.mine : <Rich text={q.mine} />}</p>}
                  {q.right && <p>Correct answer: <Rich text={q.right} /></p>}
                  {q.why && <p className="muted"><Rich text={q.why} /></p>}
                  {q.feedback && <p className="pre">Teacher: {q.feedback}</p>}
                  <p className="muted">{q.marks} of {q.max} {q.max === 1 ? 'mark' : 'marks'}</p>
                </div>
              </div>
            );
          })}
        </section>
      )}
      {!test && <Recheck id={r.id} note={r.recheck} done={reload} />}
    </>
  );
}

function Recheck({ id, note, done }: { id: string; note: string | null; done: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const a = useAction();
  if (note) return <Notice><b>You asked for a re-check.</b> “{note}” Your teacher will look at it.</Notice>;
  if (!open) return <p><button className="btn ghost" onClick={() => setOpen(true)}>Ask for a re-check</button></p>;
  return (
    <form className="card pad form" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await call('POST', `/attempts/${id}/recheck`, { note: text }); await done(); }, 'Sent to your teacher.'); }}>
      <h2>Ask for a re-check</h2>
      <Field label="Which question, and why?"><textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      {a.error && <p className="form-error" role="alert">{a.error}</p>}
      <div className="acts"><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn" disabled={a.busy}>Send</button></div>
    </form>
  );
}
