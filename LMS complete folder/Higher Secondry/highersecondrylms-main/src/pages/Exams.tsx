import { AlarmClock, BellPlus, BookmarkPlus, Check, CircleCheck, CircleX, Clock, Cloud, CloudOff, Flag, ListChecks, RotateCcw, Send } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { BarList } from '../components/Charts';
import { BookmarkButton, Crumbs, Empty, Modal, Stat, Tabs, Title, useTab } from '../components/ui';
import { chapterExam, EXAM_RULES, examCatalog, findExam, questionById, type ExamDef, type ExamType } from '../data/lms';
import { pickQuestions } from '../data/questions';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { fmtDate, today, uid, useApp, useSession, type ExamDraft, type ExamItem, type ExamResult } from '../state';

const TABS = [['available', 'Available'], ['upcoming', 'Upcoming'], ['mock', 'Mock Tests'], ['subject', 'Subject-wise'], ['chapter', 'Chapter-wise'], ['history', 'Attempt History']] as const;
const TYPE_NAME: Record<ExamType, string> = { scheduled: 'Scheduled exam', mock: 'Mock test', subject: 'Subject test', chapter: 'Chapter test' };
const fmtClock = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const pctOf = (r: ExamResult) => (r.max ? Math.max(0, Math.round((r.marks / r.max) * 100)) : 0);

function ExamCard({ e }: { e: ExamDef }) {
  const app = useApp();
  const { setToast } = useSession();
  const draft = app.data.drafts[e.id];
  const tries = app.examResults.filter((r) => r.examId === e.id);
  const best = tries.length ? Math.max(...tries.map(pctOf)) : null;
  const locked = !!e.opens && e.opens > today();
  const closed = !!e.closes && e.closes < today();
  const reminded = app.data.reminders.includes(e.id);
  const remind = () => {
    app.addNotice({ type: 'exam', title: 'Exam reminder set', text: `${e.title} opens ${fmtDate(e.opens!)}.`, to: `/exams/${e.id}` });
    app.toggleReminder(e.id);
    setToast(`Reminder set for ${fmtDate(e.opens!)}`);
  };
  return (
    <article className="card exam-card">
      <header><span className={`tag t-${e.type}`}>{TYPE_NAME[e.type]}</span>{best !== null && <span className="pill green">Best {best}%</span>}</header>
      <h3>{e.title}</h3>
      <p className="muted">{e.sub}</p>
      <ul className="exam-meta"><li><Clock size={16} /> {e.minutes} min</li><li><ListChecks size={16} /> {e.count} questions</li><li>+{e.mark}{e.minus ? ` / −${e.minus}` : ''} marking</li></ul>
      {e.opens && <p className="window">{locked ? `Opens ${fmtDate(e.opens)}` : `Open until ${fmtDate(e.closes!)}`}</p>}
      <footer>
        {!e.count ? <span className="pill grey">Questions being prepared</span>
          : locked ? (reminded ? <span className="pill green"><Check size={14} /> Reminder set</span> : <button className="btn soft sm" onClick={remind}><BellPlus size={17} /> Remind me</button>)
            : draft ? <Link className="btn sm" to={`/exams/${e.id}/take`}>Resume</Link>
              : e.type === 'scheduled' && tries.length ? <Link className="btn soft sm" to={`/exams/result/${tries[0].id}`}>View result</Link>
                : closed ? <span className="pill grey">Closed</span>
                  : <Link className="btn sm" to={`/exams/${e.id}`}>{tries.length ? 'Retake' : 'Start'}</Link>}
        {tries.length > 0 && e.type !== 'scheduled' && <Link className="link" to={`/exams/result/${tries[0].id}`}>Last result</Link>}
      </footer>
    </article>
  );
}

export function ExamCentrePage() {
  const app = useApp();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'available');
  const all = examCatalog(app.cls, app.stream, app.subjects);
  const [sid, setSid] = useState<SubjectId>(app.subjects[0]);
  const [n, setN] = useState(1);
  const ch = chapterExam(app.cls, sid, Math.min(n, app.chapters(sid).length));
  const list = {
    available: all.filter((e) => e.type === 'scheduled' && (!e.opens || e.opens <= today()) && (!e.closes || e.closes >= today())),
    upcoming: all.filter((e) => e.type === 'scheduled' && e.opens && e.opens > today()),
    mock: all.filter((e) => e.type === 'mock'),
    subject: all.filter((e) => e.type === 'subject'),
  };
  const history = app.examResults;
  const drafts = Object.values(app.data.drafts);
  return (
    <>
      <Title>Exam Centre</Title>
      <p className="lead">Timed examinations with a question palette, mark-for-review, autosave and full results. Class {app.cls} • {app.subjects.map((s) => SUBJECT_NAMES[s]).join(', ')}</p>
      {drafts.length > 0 && <section className="sprint"><div><h2>You have {drafts.length} test{drafts.length > 1 ? 's' : ''} in progress</h2><p>Your answers were autosaved. The timer kept running.</p></div><Link className="btn" to={`/exams/${drafts[0].examId}/take`}>Resume</Link></section>}
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {(tab === 'available' || tab === 'upcoming' || tab === 'mock' || tab === 'subject') && (
        list[tab].length ? <div className="exam-grid">{list[tab].map((e) => <ExamCard key={e.id} e={e} />)}</div>
          : <Empty mascot title={tab === 'available' ? 'No exams are open right now' : 'Nothing scheduled yet'}>Try a mock test to keep practising.</Empty>
      )}
      {tab === 'chapter' && (
        <div className="split">
          <section className="card pad form">
            <h2>Build a chapter-wise test</h2>
            <div className="two">
              <label>Subject<select value={sid} onChange={(e) => { setSid(e.target.value as SubjectId); setN(1); }}>{app.subjects.map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</select></label>
              <label>Chapter<select value={n} onChange={(e) => setN(Number(e.target.value))}>{app.chapters(sid).map((c, i) => <option key={c} value={i + 1}>{i + 1}. {c}</option>)}</select></label>
            </div>
            <p className="muted">{ch.count ? `${ch.count} questions • ${ch.minutes} minutes • topics: ${ch.topics?.join(', ')}` : 'Questions for this chapter are being prepared. Choose another chapter.'}</p>
            {ch.count > 0 && <div><Link className="btn" to={`/exams/${ch.id}`}>Continue to Instructions</Link></div>}
          </section>
          <ExamCard e={ch} />
        </div>
      )}
      {tab === 'history' && (history.length ? (
        <table className="table">
          <thead><tr><th>Exam</th><th>Date</th><th>Score</th><th>Result</th></tr></thead>
          <tbody>{history.map((r) => <tr key={r.id}><td><Link className="sub" to={`/exams/result/${r.id}`}>{r.title}</Link></td><td data-l="Date">{fmtDate(r.at)}</td><td data-l="Score">{r.marks} / {r.max}</td><td><span className={`pill ${pctOf(r) >= 60 ? 'green' : 'amber'}`}>{pctOf(r)}%</span></td></tr>)}</tbody>
        </table>
      ) : <Empty mascot title="No exams attempted yet">Your submitted exams and scores will be listed here.</Empty>)}
    </>
  );
}

export function ExamInfoPage() {
  const app = useApp();
  const go = useNavigate();
  const id = useParams().id ?? '';
  const e = findExam(id, app.cls, app.stream, app.subjects);
  const [agree, setAgree] = useState(false);
  if (!e) return <Navigate to="/exams" replace />;
  const locked = !!e.opens && e.opens > today();
  const draft = app.data.drafts[e.id];
  const done = e.type === 'scheduled' ? app.examResults.find((r) => r.examId === e.id) : undefined;
  if (done && !draft) return <Navigate to={`/exams/result/${done.id}`} replace />;
  return (
    <>
      <Crumbs items={[['Exam Centre', '/exams'], [TYPE_NAME[e.type]], [e.title]]} />
      <Title back="/exams">{e.title}</Title>
      <div className="split">
        <section className="card pad">
          <h2>Instructions</h2>
          <ol className="rules">{EXAM_RULES.map((r) => <li key={r}>{r}</li>)}{e.minus > 0 && <li>Each wrong answer deducts {e.minus} mark{e.minus > 1 ? 's' : ''}. Unanswered questions score zero.</li>}</ol>
          <h3 className="mt-s">Question palette</h3>
          <ul className="legend-list">
            <li><i className="pal ans" />Answered</li><li><i className="pal not" />Not answered</li><li><i className="pal" />Not visited</li><li><i className="pal rev" />Marked for review</li><li><i className="pal ans rev" />Answered &amp; marked</li>
          </ul>
        </section>
        <section className="card pad exam-sum">
          <h2>Exam details</h2>
          <dl className="kv">
            <div><dt>Type</dt><dd>{TYPE_NAME[e.type]}</dd></div>
            <div><dt>Subjects</dt><dd>{e.sids.map((s) => SUBJECT_NAMES[s]).join(', ')}</dd></div>
            <div><dt>Questions</dt><dd>{e.count}</dd></div>
            <div><dt>Duration</dt><dd>{e.minutes} minutes</dd></div>
            <div><dt>Marking</dt><dd>+{e.mark} correct{e.minus ? `, −${e.minus} wrong` : ', no negative marking'}</dd></div>
            <div><dt>Maximum marks</dt><dd>{e.count * e.mark}</dd></div>
          </dl>
          {locked ? <p className="pill grey">Opens {fmtDate(e.opens!)}</p> : !e.count ? <p className="pill grey">Questions being prepared</p> : draft ? <Link className="btn wide" to={`/exams/${e.id}/take`}>Resume Exam</Link> : (
            <>
              <label className="agree"><input type="checkbox" checked={agree} onChange={(x) => setAgree(x.target.checked)} /> I have read the instructions and I am ready to begin.</label>
              <button className="btn wide" disabled={!agree} onClick={() => go(`/exams/${e.id}/take`)}><AlarmClock size={20} /> Start Exam</button>
            </>
          )}
        </section>
      </div>
    </>
  );
}

export function ExamRunPage() {
  const app = useApp();
  const id = useParams().id ?? '';
  const e = findExam(id, app.cls, app.stream, app.subjects);
  if (!e || !e.count || (e.opens && e.opens > today())) return <Navigate to="/exams" replace />;
  return <Runner key={e.id} e={e} />;
}

function Runner({ e }: { e: ExamDef }) {
  const app = useApp();
  const { patch, setToast } = useSession();
  const go = useNavigate();
  // Load the saved draft or start a new attempt.
  const [draft, setDraft] = useState<ExamDraft>(() => app.data.drafts[e.id] ?? {
    examId: e.id, at: 0, visited: [], savedAt: new Date().toISOString(), endAt: Date.now() + e.minutes * 60000,
    items: pickQuestions({ cls: app.cls, sids: e.sids, topics: e.topics, count: e.count }).map((q) => ({ qid: q.id, sid: q.sid, options: q.options, answer: q.answer })),
  });
  const [left, setLeft] = useState(() => Math.max(0, Math.round((draft.endAt - Date.now()) / 1000)));
  const [saving, setSaving] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [confirm, setConfirm] = useState<'submit' | 'leave' | null>(null);
  const [section, setSection] = useState<SubjectId | 'all'>('all');
  const warned = useRef(false);
  const submitted = useRef(false);
  const items = draft.items;
  const cur = items[draft.at];
  const q = questionById(cur.qid);

  // Autosave: write the draft to storage shortly after every change.
  useEffect(() => {
    setSaving('saving');
    const t = setTimeout(() => {
      if (submitted.current) return;
      const at = new Date().toISOString();
      patch((d) => ({ drafts: { ...d.drafts, [e.id]: { ...draft, savedAt: at } } }));
      setSaving(navigator.onLine ? 'saved' : 'offline');
    }, 600);
    return () => clearTimeout(t);
  }, [draft, e.id, patch]);

  const submit = useRef<() => void>(() => {});
  submit.current = () => {
    if (submitted.current) return;
    submitted.current = true;
    const correct = items.filter((x) => x.chosen === x.answer).length;
    const wrong = items.filter((x) => x.chosen && x.chosen !== x.answer).length;
    const skipped = items.length - correct - wrong;
    const marks = correct * e.mark - wrong * e.minus;
    const max = items.length * e.mark;
    const rid = uid();
    const used = Math.min(e.minutes * 60, e.minutes * 60 - left);
    const result: ExamResult = { id: rid, examId: e.id, title: e.title, type: e.type, cls: app.cls, stream: app.stream, items, correct, wrong, skipped, marks, max, seconds: e.minutes * 60, used, at: `${today()}T${new Date().toTimeString().slice(0, 8)}` };
    patch((d) => { const drafts = { ...d.drafts }; delete drafts[e.id]; return { drafts, exams: [result, ...d.exams] }; });
    app.addAttempt({ kind: e.type === 'mock' ? 'mock' : 'quiz', sid: e.sids.length === 1 ? e.sids[0] : null, title: e.title, correct, total: items.length, marks: `${marks} / ${max}` });
    app.addNotice({ type: 'exam', title: 'Result published', text: `${e.title}: ${marks} / ${max}`, to: `/exams/result/${rid}` });
    go(`/exams/result/${rid}`, { replace: true });
  };

  // Countdown, with a five-minute warning and automatic submission at zero.
  useEffect(() => {
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((draft.endAt - Date.now()) / 1000));
      setLeft(s);
      if (s <= 300 && s > 0 && !warned.current && e.minutes > 5) { warned.current = true; setToast('5 minutes left. Review your marked questions.'); }
      if (s === 0) { setToast('Time is up. Your exam was submitted.'); submit.current(); }
    }, 500);
    return () => clearInterval(t);
  }, [draft.endAt, e.minutes, setToast]);

  useEffect(() => {
    if (!draft.visited.includes(cur.qid)) setDraft((d) => ({ ...d, visited: [...d.visited, cur.qid] }));
  }, [cur.qid, draft.visited]);

  const set = (f: Partial<ExamItem>) => setDraft((d) => ({ ...d, items: d.items.map((x, i) => (i === d.at ? { ...x, ...f } : x)) }));
  const goTo = (i: number) => setDraft((d) => ({ ...d, at: Math.max(0, Math.min(d.items.length - 1, i)) }));
  const counts = useMemo(() => ({
    answered: items.filter((x) => x.chosen && !x.marked).length,
    marked: items.filter((x) => x.marked && !x.chosen).length,
    both: items.filter((x) => x.marked && x.chosen).length,
    not: items.filter((x) => !x.chosen && !x.marked && draft.visited.includes(x.qid)).length,
    fresh: items.filter((x) => !draft.visited.includes(x.qid)).length,
  }), [items, draft.visited]);
  const sids = [...new Set(items.map((x) => x.sid))];
  if (!q) return <Empty title="This question could not be loaded" />;
  const last = draft.at === items.length - 1;

  return (
    <div className="exam-run">
      <header className="exam-bar">
        <div className="grow"><h1>{e.title}</h1><small>{TYPE_NAME[e.type]} • {items.length} questions • +{e.mark} per correct{e.minus ? `, −${e.minus} per wrong` : ''}</small></div>
        <span className={`save-state ${saving}`} role="status">{saving === 'offline' ? <><CloudOff size={16} /> Saved offline</> : saving === 'saving' ? <><Cloud size={16} /> Saving…</> : <><Cloud size={16} /> Saved {new Date(draft.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</>}</span>
        <span className={`timer big${left < 300 ? ' low' : ''}`} aria-label="Time left"><Clock size={20} /> {fmtClock(left)}</span>
        <button className="btn soft sm" onClick={() => setConfirm('leave')}>Save &amp; Exit</button>
        <button className="btn sm accent" onClick={() => setConfirm('submit')}><Send size={16} /> Submit</button>
      </header>
      <div className="exam-body">
        <section className="card question">
          <p className="q-head"><b>Question {draft.at + 1}</b> of {items.length}<span className="muted"> • {SUBJECT_NAMES[cur.sid]} • {q.topic}</span><BookmarkButton compact item={{ kind: 'question', title: q.q, sub: `${SUBJECT_NAMES[q.sid]} • ${q.topic}`, to: `/question-bank?q=${q.id}` }} /></p>
          <h2>{q.q}</h2>
          <div className="options" role="radiogroup" aria-label="Options">{cur.options.map((o, i) => (
            <button key={o} role="radio" aria-checked={cur.chosen === o} className={`option${cur.chosen === o ? ' on' : ''}`} onClick={() => set({ chosen: o })}><i>{'ABCD'[i]}</i>{o}</button>
          ))}</div>
          <div className="test-nav wrap">
            <button className="btn soft" disabled={draft.at === 0} onClick={() => goTo(draft.at - 1)}>Previous</button>
            <button className="btn soft" disabled={!cur.chosen} onClick={() => set({ chosen: undefined })}>Clear Response</button>
            <button className={`btn soft${cur.marked ? ' marked' : ''}`} onClick={() => { set({ marked: !cur.marked }); if (!cur.marked && !last) goTo(draft.at + 1); }}><Flag size={17} /> {cur.marked ? 'Unmark Review' : 'Mark for Review & Next'}</button>
            {last ? <button className="btn" onClick={() => setConfirm('submit')}>Save &amp; Submit</button> : <button className="btn" onClick={() => goTo(draft.at + 1)}>Save &amp; Next</button>}
          </div>
        </section>
        <aside className="card palette">
          <h2>Question Palette</h2>
          <ul className="pal-legend">
            <li><i className="pal ans" />{counts.answered} Answered</li><li><i className="pal not" />{counts.not} Not answered</li>
            <li><i className="pal" />{counts.fresh} Not visited</li><li><i className="pal rev" />{counts.marked} Marked</li><li><i className="pal ans rev" />{counts.both} Answered &amp; marked</li>
          </ul>
          {sids.length > 1 && <div className="chips">{(['all', ...sids] as const).map((s) => <button key={s} className={`chip${section === s ? ' on' : ''}`} onClick={() => setSection(s)}>{s === 'all' ? 'All' : SUBJECT_NAMES[s]}</button>)}</div>}
          <nav className="pal-grid" aria-label="Questions">{items.map((x, i) => (section === 'all' || x.sid === section) && (
            <button key={x.qid} onClick={() => goTo(i)} aria-current={i === draft.at} aria-label={`Question ${i + 1}${x.chosen ? ', answered' : ''}${x.marked ? ', marked for review' : ''}`}
              className={`pal${x.chosen ? ' ans' : draft.visited.includes(x.qid) ? ' not' : ''}${x.marked ? ' rev' : ''}${i === draft.at ? ' now' : ''}`}>{i + 1}</button>
          ))}</nav>
        </aside>
      </div>
      {confirm === 'submit' && (
        <Modal title="Submit your exam?" onClose={() => setConfirm(null)}>
          <table className="mini-table"><tbody>
            <tr><td>Answered</td><td>{counts.answered + counts.both}</td></tr><tr><td>Not answered</td><td>{counts.not + counts.marked + counts.fresh}</td></tr>
            <tr><td>Marked for review</td><td>{counts.marked + counts.both}</td></tr><tr><td>Time left</td><td>{fmtClock(left)}</td></tr>
          </tbody></table>
          <p className="muted">You cannot change your answers after submitting.</p>
          <div className="finish"><button className="btn" onClick={() => submit.current()}>Yes, Submit</button><button className="btn soft" onClick={() => setConfirm(null)}>Back to Exam</button></div>
        </Modal>
      )}
      {confirm === 'leave' && (
        <Modal title="Save and exit?" onClose={() => setConfirm(null)}>
          <p>Your answers are saved on this device. <b>The timer keeps running</b> while you are away; the exam is submitted when it reaches zero.</p>
          <div className="finish"><button className="btn" onClick={() => { patch((d) => ({ drafts: { ...d.drafts, [e.id]: { ...draft, savedAt: new Date().toISOString() } } })); go('/exams'); }}>Save &amp; Exit</button><button className="btn soft" onClick={() => setConfirm(null)}>Stay</button></div>
        </Modal>
      )}
    </div>
  );
}

const REVIEW = [['all', 'All'], ['correct', 'Correct'], ['wrong', 'Incorrect'], ['skipped', 'Skipped'], ['marked', 'Marked']] as const;

export function ExamResultPage() {
  const app = useApp();
  const r = app.data.exams.find((x) => x.id === useParams().rid);
  const [filter, setFilter] = useState<(typeof REVIEW)[number][0]>('all');
  if (!r) return <Navigate to="/exams?tab=history" replace />;
  const p = pctOf(r);
  const bySubject = [...new Set(r.items.map((x) => x.sid))].map((s) => {
    const l = r.items.filter((x) => x.sid === s);
    const c = l.filter((x) => x.chosen === x.answer).length;
    return { label: SUBJECT_NAMES[s], value: Math.round((c / l.length) * 100), note: `${c} of ${l.length} correct` };
  });
  const shown = r.items.map((x, i) => ({ x, i })).filter(({ x }) => filter === 'all' || (filter === 'correct' && x.chosen === x.answer) || (filter === 'wrong' && x.chosen && x.chosen !== x.answer) || (filter === 'skipped' && !x.chosen) || (filter === 'marked' && x.marked));
  const previous = app.data.exams.filter((x) => x.examId === r.examId && x.id !== r.id);
  return (
    <>
      <Crumbs items={[['Exam Centre', '/exams'], ['Attempt history', '/exams?tab=history'], [r.title]]} />
      <Title back="/exams?tab=history">{r.title}: Result</Title>
      <section className="card result-hero">
        <div className="score-ring" style={{ '--p': `${p}%` } as CSSProperties}><b>{p}%</b><span>{p >= 80 ? 'Excellent' : p >= 60 ? 'Good' : 'Keep practising'}</span></div>
        <div className="stat-row">
          <Stat label="Marks" value={`${r.marks} / ${r.max}`} tone="blue" />
          <Stat label="Correct" value={r.correct} tone="green" />
          <Stat label="Incorrect" value={r.wrong} tone="red" />
          <Stat label="Skipped" value={r.skipped} tone="navy" />
          <Stat label="Time used" value={`${Math.floor(r.used / 60)}m ${r.used % 60}s`} tone="orange" />
        </div>
      </section>
      <div className="grid-2 mt-s">
        <section className="card pad"><h2>Subject-wise performance</h2><BarList rows={bySubject} label="Accuracy by subject" /></section>
        <section className="card pad"><h2>Attempt details</h2>
          <dl className="kv"><div><dt>Submitted</dt><dd>{fmtDate(r.at)}, {r.at.slice(11, 16)}</dd></div><div><dt>Accuracy (of attempted)</dt><dd>{r.correct + r.wrong ? Math.round((r.correct / (r.correct + r.wrong)) * 100) : 0}%</dd></div><div><dt>Previous attempts</dt><dd>{previous.length ? previous.map((x) => `${pctOf(x)}%`).join(', ') : 'None'}</dd></div></dl>
          <div className="finish left">{r.type !== 'scheduled' && <Link className="btn" to={`/exams/${r.examId}`}><RotateCcw size={18} /> Retake</Link>}<Link className="btn soft" to="/exams">Exam Centre</Link><Link className="btn soft" to="/analytics?tab=tests">Analytics</Link></div>
        </section>
      </div>
      <h2 className="mt">Answer review</h2>
      <div className="chips">{REVIEW.map(([k, l]) => <button key={k} className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}</div>
      <div className="rows">
        {shown.map(({ x, i }) => {
          const q = questionById(x.qid);
          if (!q) return null;
          const ok = x.chosen === x.answer;
          return (
            <article className="card review" key={x.qid}>
              <h3>{ok ? <CircleCheck size={22} className="t-green" /> : <CircleX size={22} className={x.chosen ? 't-red' : 't-grey'} />}<span>{i + 1}. {q.q}</span>{x.marked && <span className="pill amber">Marked</span>}</h3>
              <ul className="review-opts">{x.options.map((o) => <li key={o} className={o === x.answer ? 'right' : o === x.chosen ? 'wrong' : ''}>{o}{o === x.answer && <b> ✓ Correct answer</b>}{o === x.chosen && o !== x.answer && <b> • Your answer</b>}</li>)}</ul>
              {!x.chosen && <p className="muted">Not answered</p>}
              <p className="muted">{q.why}</p>
              <div className="review-foot"><SubjectIcon id={q.sid} size={18} /> {SUBJECT_NAMES[q.sid]} • {q.topic}<BookmarkButton item={{ kind: 'question', title: q.q, sub: `${SUBJECT_NAMES[q.sid]} • ${q.topic}`, to: `/question-bank?q=${q.id}` }} /></div>
            </article>
          );
        })}
        {!shown.length && <Empty title="No questions in this view" />}
      </div>
      <p className="lead mt-s"><BookmarkPlus size={16} /> Bookmark questions to revise them later from My Bookmarks.</p>
    </>
  );
}
