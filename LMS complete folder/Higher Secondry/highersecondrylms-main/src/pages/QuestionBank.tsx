import { RotateCcw, Search, Timer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookmarkButton, Empty, Stat, Title } from '../components/ui';
import { chaptersOfTopic, difficultyOf, DIFFICULTY, TEACHERS, type Difficulty } from '../data/lms';
import { QUESTIONS } from '../data/questions';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { useApp } from '../state';

const PAGE = 12;

/** Teacher question bank: filter by subject, chapter and difficulty, answer inline and see results. */
export function QuestionBankPage() {
  const app = useApp();
  const [params, setParams] = useSearchParams();
  const focus = params.get('q');
  const focusQ = QUESTIONS.find((q) => q.id === focus);
  const [sid, setSid] = useState<SubjectId>(focusQ && app.subjects.includes(focusQ.sid) ? focusQ.sid : app.subjects[0]);
  const [ch, setCh] = useState(0);
  const [diff, setDiff] = useState<Difficulty | 'all'>('all');
  const [term, setTerm] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => QUESTIONS.filter((q) => q.cls === app.cls && q.sid === sid
    && (!ch || chaptersOfTopic(app.cls, sid, q.topic).includes(ch) || !chaptersOfTopic(app.cls, sid, q.topic).length)
    && (diff === 'all' || difficultyOf(q) === diff)
    && (!term.trim() || `${q.q} ${q.topic}`.toLowerCase().includes(term.trim().toLowerCase())))
    .sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : 0)), [app.cls, sid, ch, diff, term, focus]);
  const tried = list.filter((q) => answers[q.id]);
  const right = tried.filter((q) => answers[q.id] === q.answer).length;
  const topics = [...new Set(list.map((q) => q.topic))];
  const reset = () => setAnswers({});
  // Options keep a steady order per question so they do not jump while answering.
  const key = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const order = (opts: string[], id: string) => [...opts].sort((a, b) => key(a + id) - key(b + id));
  return (
    <>
      <Title>Question Bank</Title>
      <p className="lead">Questions set by your ALS teachers, tagged by chapter and difficulty. Choose an answer to check it instantly.</p>
      <section className="card pad filters">
        <label>Subject<select value={sid} onChange={(e) => { setSid(e.target.value as SubjectId); setCh(0); setShown(PAGE); setParams({}, { replace: true }); }}>{app.subjects.map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</select></label>
        <label>Chapter<select value={ch} onChange={(e) => { setCh(Number(e.target.value)); setShown(PAGE); }}><option value={0}>All chapters</option>{app.chapters(sid).map((c, i) => <option key={c} value={i + 1}>{i + 1}. {c}</option>)}</select></label>
        <fieldset><legend>Difficulty</legend><div className="chips">{(['all', 'easy', 'medium', 'hard'] as const).map((d) => <button type="button" key={d} className={`chip${diff === d ? ' on' : ''}`} aria-pressed={diff === d} onClick={() => { setDiff(d); setShown(PAGE); }}>{d === 'all' ? 'All' : DIFFICULTY[d]}</button>)}</div></fieldset>
        <label className="search-field"><Search size={18} /><input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search questions" aria-label="Search questions" /></label>
      </section>
      <div className="stat-row four">
        <Stat label="Questions" value={list.length} tone="navy" />
        <Stat label="Attempted" value={tried.length} tone="blue" />
        <Stat label="Correct" value={right} tone="green" />
        <Stat label="Accuracy" value={tried.length ? `${Math.round((right / tried.length) * 100)}%` : '—'} tone="orange" />
      </div>
      <div className="toolbar">
        <span className="muted">Set by {TEACHERS[sid].name}</span>
        <span className="grow" />
        {tried.length > 0 && <button className="btn soft sm" onClick={reset}><RotateCcw size={16} /> Reset answers</button>}
        {topics.length > 0 && <Link className="btn sm" to={`/test?kind=practice&sid=${sid}&${topics.map((t) => `topic=${encodeURIComponent(t)}`).join('&')}`}><Timer size={16} /> Practise as a test</Link>}
      </div>
      <div className="rows">
        {list.slice(0, shown).map((q, i) => {
          const mine = answers[q.id];
          const d = difficultyOf(q);
          const chs = chaptersOfTopic(app.cls, sid, q.topic);
          return (
            <article key={q.id} className={`card qb${q.id === focus ? ' focus' : ''}`}>
              <header><span className={`diff ${d}`}>{DIFFICULTY[d]}</span><small>{q.topic}{chs.length ? ` • Ch ${chs.join(', ')}` : ''}</small><BookmarkButton compact item={{ kind: 'question', title: q.q, sub: `${SUBJECT_NAMES[q.sid]} • ${q.topic}`, to: `/question-bank?q=${q.id}` }} /></header>
              <h3>{i + 1}. {q.q}</h3>
              <div className="options compact">{order(q.options, q.id).map((o, j) => {
                const st = mine ? (o === q.answer ? ' right' : o === mine ? ' wrong' : '') : '';
                return <button key={o} className={`option${st}`} disabled={!!mine} onClick={() => setAnswers({ ...answers, [q.id]: o })}><i>{'ABCD'[j]}</i>{o}</button>;
              })}</div>
              {mine && <p className={`why ${mine === q.answer ? 'right' : 'wrong'}`} role="status"><b>{mine === q.answer ? 'Correct!' : `Not quite — the answer is ${q.answer}.`}</b> {q.why}</p>}
            </article>
          );
        })}
        {list.length > shown && <div className="finish"><button className="btn soft" onClick={() => setShown(shown + PAGE)}>Show more ({list.length - shown} left)</button></div>}
        {!list.length && <Empty mascot title="No questions match these filters">Try another chapter or difficulty.</Empty>}
      </div>
    </>
  );
}
