import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { call } from '../api';
import { Bar, Crumbs, Empty, Field, Notice, Rich, Wait } from '../components/ui';
import type { QType } from '../data/types';
import { useAction, useLoad, when } from '../state';
import { LEVEL, TYPE, type BankQ, type Level } from './Questions';
import { fromField, toField, useStaff } from './TeachApp';

interface Row { id: string; kind: 'exam' | 'chapter_test'; title: string; status: 'draft' | 'published'; opens_at: string | null; closes_at: string | null; minutes: number; release: string; released_at: string | null; subject: string; grade: number; n: number | null; classes: string | null; questions: number; marks: number; submitted: number; to_mark: number }
const phase = (e: Row) => (e.status === 'draft' ? ['grey', 'Draft'] : e.kind === 'chapter_test' ? ['green', 'Open'] : new Date(e.opens_at!) > new Date() ? ['violet-pill', 'Scheduled'] : new Date(e.closes_at!) > new Date() ? ['green', 'Open'] : e.release === 'manual' && !e.released_at ? ['amber', 'Not released'] : ['grey', 'Closed']);

export function ExamsTeach() {
  const { data, error, reload } = useLoad<Row[]>('/teach/exams');
  const list = (kind: Row['kind']) => (data ?? []).filter((e) => e.kind === kind).map((e) => {
    const [tone, label] = phase(e);
    return (
      <Link key={e.id} className="row" to={e.status === 'draft' ? `/teach/exams/${e.id}` : `/teach/exams/${e.id}/marking`}>
        <span className="row-t"><b>{e.title}</b>Class {e.grade} {e.subject}{e.kind === 'exam' && e.classes && ` • ${e.classes}`}{e.opens_at && ` • ${when(e.opens_at)}`} • {e.questions} questions, {e.marks} marks, {e.minutes} min • {e.submitted} submitted{e.to_mark > 0 && `, ${e.to_mark} to mark`}</span>
        <span className={`pill ${tone}`}>{label}</span><ChevronRight size={24} />
      </Link>
    );
  });
  return (
    <>
      <header className="head"><h1>Exams</h1><Link className="btn" to="/teach/exams/new"><Plus size={22} /> New exam</Link></header>
      {!data ? <Wait error={error} retry={reload} /> : (
        <>
          <div className="rows">{list('exam')}</div>{!list('exam').length && <Empty title="No exams yet">Build one from approved questions in the question bank.</Empty>}
          <h2 className="sub">Chapter tests</h2><div className="rows">{list('chapter_test')}</div>
        </>
      )}
    </>
  );
}

interface Picked { id: string; marks: number; type: QType; body: { text: string }; difficulty: Level }
interface Saved { id: string; kind: Row['kind']; title: string; subject_id: string; chapter_id: string | null; instructions: string; opens_at: string | null; closes_at: string | null; minutes: number; attempts_allowed: number; pass_mark: number; shuffle: boolean; release: 'auto' | 'manual'; certificate: boolean; classes: string[]; status: string; attempts: number; questions: Picked[] }

export function ExamEditor() {
  const { id = '' } = useParams();
  const exam = useLoad<Saved>(id === 'new' ? null : `/teach/exams/${id}`);
  const bank = useLoad<BankQ[]>('/teach/questions');
  if (!bank.data || (id !== 'new' && !exam.data)) return <Wait error={bank.error ?? exam.error} retry={() => { void bank.reload(); void exam.reload(); }} />;
  return <Editor key={id + exam.data?.status} e={exam.data} bank={bank.data} reload={exam.reload} />;
}

function Editor({ e, bank, reload }: { e?: Saved; bank: BankQ[]; reload: () => Promise<void> }) {
  const s = useStaff();
  const go = useNavigate();
  const a = useAction();
  const soon = new Date(Date.now() + 86_400_000);
  soon.setHours(10, 0, 0, 0);
  const [f, setF] = useState({
    kind: e?.kind ?? 'exam' as Row['kind'], title: e?.title ?? '', subjectId: e?.subject_id ?? s.subjects[0]?.id ?? '', chapterId: e?.chapter_id ?? '', instructions: e?.instructions ?? '',
    opens: e ? (e.opens_at ? toField(e.opens_at) : '') : toField(soon), closes: e ? (e.closes_at ? toField(e.closes_at) : '') : toField(new Date(soon.getTime() + 5_400_000)),
    minutes: String(e?.minutes ?? 60), attempts: String(e?.attempts_allowed ?? 1), passMark: String(e?.pass_mark ?? 40), shuffle: e?.shuffle ?? true, release: e?.release ?? 'manual' as 'auto' | 'manual', certificate: e?.certificate ?? false, classes: e?.classes ?? [],
  });
  const [qs, setQs] = useState<Picked[]>(e?.questions ?? []);
  const [find, setFind] = useState({ chapter: '', level: '', type: '', random: '5' });
  const [sure, setSure] = useState(false);
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const locked = !!e && e.status !== 'draft';
  const test = f.kind === 'chapter_test';
  const usable = bank.filter((q) => q.subject_id === f.subjectId && q.status === 'approved' && q.use_in !== 'practice' && !qs.some((p) => p.id === q.id) && (!find.chapter || q.chapter_id === find.chapter) && (!find.level || q.difficulty === find.level) && (!find.type || q.type === find.type));
  const add = (...list: BankQ[]) => setQs((l) => [...l, ...list.map((q) => ({ id: q.id, marks: q.marks, type: q.type, body: q.body, difficulty: q.difficulty }))]);
  const random = () => { const pool = [...usable]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } add(...pool.slice(0, Math.max(0, Number(find.random) || 0))); };
  const move = (i: number, by: number) => setQs((l) => { const n = [...l]; [n[i], n[i + by]] = [n[i + by], n[i]]; return n; });

  const save = async () => {
    const b = {
      ...f, chapterId: test ? f.chapterId || null : null, opens: test ? null : fromField(f.opens), closes: test ? null : fromField(f.closes), minutes: Number(f.minutes), attempts: test ? 0 : Number(f.attempts), passMark: test ? 80 : Number(f.passMark),
      release: test ? 'auto' : f.release, classes: test ? [] : f.classes, questions: qs.map((q) => ({ id: q.id, marks: q.marks })),
    };
    return e ? (await call('PUT', `/teach/exams/${e.id}`, b), e.id) : (await call<{ id: string }>('POST', '/teach/exams', b)).id;
  };
  const draft = () => a.run(async () => { const id = await save(); if (!e) go(`/teach/exams/${id}`, { replace: true }); else await reload(); }, 'Draft saved.');
  const publish = () => a.run(async () => {
    const id = await save();
    try { await call('POST', `/teach/exams/${id}/publish`); } catch (x) { if (!e) go(`/teach/exams/${id}`, { replace: true }); throw x; }
    go('/teach/exams');
  }, test ? 'Published.' : 'Published. Students were notified.');
  const marks = qs.reduce((t, q) => t + q.marks, 0);
  return (
    <>
      <Crumbs back="/teach/exams" items={[{ label: 'Exams', to: '/teach/exams' }, { label: e?.title ?? 'New exam' }]} />
      <h1>{e?.title ?? 'New exam'}</h1>
      {locked && <Notice><b>This exam is published.</b> {e.attempts ? 'Students have started it, so it cannot be changed.' : <>Move it back to draft to change it. <button className="link" onClick={() => a.run(async () => { await call('POST', `/teach/exams/${e.id}/unpublish`); await reload(); }, 'Moved back to draft.')}>Move to draft</button></>}</Notice>}
      <fieldset className="split bare-set" disabled={locked}>
        <div className="stack">
          <section className="card pad form"><h2>Details</h2>
            <Field label="Title"><input maxLength={200} value={f.title} onChange={(x) => set({ title: x.target.value })} placeholder="Maths – Term 1 Exam" /></Field>
            <div className="grid2">
              <Field label="Kind"><select value={f.kind} onChange={(x) => set({ kind: x.target.value as Row['kind'] })}><option value="exam">Timed exam for classes</option><option value="chapter_test">Chapter test</option></select></Field>
              <Field label="Class and subject"><select value={f.subjectId} onChange={(x) => { set({ subjectId: x.target.value, classes: [], chapterId: '' }); setQs([]); setFind({ ...find, chapter: '' }); }}>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            </div>
            {test ? <Field label="Chapter" hint="Students can repeat a chapter test. The best score counts and 80% completes it."><select value={f.chapterId} onChange={(x) => set({ chapterId: x.target.value })}><option value="">Choose a chapter</option>{s.chaptersOf(f.subjectId).map((c) => <option key={c.id} value={c.id}>Ch. {c.n}: {c.title}</option>)}</select></Field>
              : <Field label="Instructions for students"><textarea rows={3} value={f.instructions} onChange={(x) => set({ instructions: x.target.value })} /></Field>}
          </section>
          <section className="card pad"><h2>Questions ({qs.length}, {marks} marks)</h2>
            <ul className="mini-list">{qs.map((q, i) => (
              <li key={q.id} className="q-line"><b>{i + 1}. <Rich text={q.body.text} /></b><span>{TYPE[q.type]}, {LEVEL[q.difficulty]}</span>
                <span className="acts tight"><label>Marks <input className="tiny" type="number" min={1} max={50} value={q.marks} onChange={(x) => setQs(qs.map((y) => (y.id === q.id ? { ...y, marks: Math.max(1, Number(x.target.value) || 1) } : y)))} /></label>
                  <button type="button" className="mark-btn" disabled={i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => move(i, -1)}><ArrowUp size={20} /></button><button type="button" className="mark-btn" disabled={i === qs.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => move(i, 1)}><ArrowDown size={20} /></button>
                  <button type="button" className="mark-btn" aria-label={`Remove question ${i + 1}`} onClick={() => setQs(qs.filter((y) => y.id !== q.id))}><Trash2 size={20} /></button></span></li>
            ))}</ul>{!qs.length && <p className="muted">Add questions from the bank below.</p>}
          </section>
          {!locked && (
            <section className="card pad form"><h2>Add from question bank</h2>
              <div className="grid2">
                <Field label="Chapter"><select value={find.chapter} onChange={(x) => setFind({ ...find, chapter: x.target.value })}><option value="">All chapters</option>{s.chaptersOf(f.subjectId).map((c) => <option key={c.id} value={c.id}>Ch. {c.n}: {c.title}</option>)}</select></Field>
                <Field label="Difficulty"><select value={find.level} onChange={(x) => setFind({ ...find, level: x.target.value })}><option value="">All levels</option>{Object.entries(LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Type"><select value={find.type} onChange={(x) => setFind({ ...find, type: x.target.value })}><option value="">All types</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <div className="num end"><Field label="Pick at random"><input type="number" min={1} max={usable.length} value={find.random} onChange={(x) => setFind({ ...find, random: x.target.value })} /></Field><button type="button" className="btn ghost" disabled={!usable.length} onClick={random}>Add</button></div>
              </div>
              <p className="muted">{usable.length} approved {usable.length === 1 ? 'question' : 'questions'} left to choose from.</p>
              <ul className="mini-list wide">{usable.slice(0, 40).map((q) => <li key={q.id}><b><Rich text={q.body.text} /></b><span>Ch. {q.n}, {TYPE[q.type]}, {LEVEL[q.difficulty]}, {q.marks} {q.marks === 1 ? 'mark' : 'marks'}</span><button type="button" className="btn ghost sm" onClick={() => add(q)}><Plus size={18} /> Add</button></li>)}</ul>
            </section>
          )}
        </div>
        <section className="card pad form"><h2>Settings</h2>
          {!test && <><div className="field"><span>Classes</span><div className="checks">{s.teaching.filter((t) => t.subject_id === f.subjectId).map((t) => <label key={t.class_id} className="tickbox"><input type="checkbox" checked={f.classes.includes(t.class_id)} onChange={(x) => set({ classes: x.target.checked ? [...f.classes, t.class_id] : f.classes.filter((c) => c !== t.class_id) })} /> {t.grade}-{t.section}</label>)}</div></div>
            <Field label="Opens"><input type="datetime-local" value={f.opens} onChange={(x) => set({ opens: x.target.value })} /></Field><Field label="Closes"><input type="datetime-local" value={f.closes} onChange={(x) => set({ closes: x.target.value })} /></Field></>}
          <Field label="Time allowed (minutes)"><input type="number" min={1} max={300} value={f.minutes} onChange={(x) => set({ minutes: x.target.value })} /></Field>
          {!test && <><Field label="Attempts"><select value={f.attempts} onChange={(x) => set({ attempts: x.target.value })}>{[1, 2, 3, 5].map((n) => <option key={n}>{n}</option>)}<option value={0}>No limit</option></select></Field><Field label="Pass mark (%)"><input type="number" min={0} max={100} value={f.passMark} onChange={(x) => set({ passMark: x.target.value })} /></Field></>}
          <label className="tickbox"><input type="checkbox" checked={f.shuffle} onChange={(x) => set({ shuffle: x.target.checked })} /> Shuffle questions and options</label>
          {!test && <><label className="tickbox"><input type="checkbox" checked={f.release === 'manual'} onChange={(x) => set({ release: x.target.checked ? 'manual' : 'auto' })} /> I release the results myself</label><label className="tickbox"><input type="checkbox" checked={f.certificate} onChange={(x) => set({ certificate: x.target.checked })} /> Give a certificate to students who pass</label></>}
        </section>
      </fieldset>
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      {!locked && <div className="acts"><button className="btn" disabled={a.busy} onClick={publish}>Save and publish</button><button className="btn ghost" disabled={a.busy} onClick={draft}>Save draft</button>
        {e && (sure ? <button className="btn danger" disabled={a.busy} onClick={() => a.run(async () => { await call('DELETE', `/teach/exams/${e.id}`); go('/teach/exams'); }, 'Draft deleted.')}>Yes, delete this draft</button> : <button className="btn ghost" onClick={() => setSure(true)}>Delete</button>)}</div>}
    </>
  );
}

interface Results {
  id: string; title: string; kind: string; release: string; releasedAt: string | null; closes: string | null; questions: { n: number; text: string; pct: number }[];
  students: { id: string; name: string; class: string; attempt: string | null; status: string | null; submitted_by: string | null; submitted_at: string | null; recheck_note: string | null; score: number | null; max_score: number | null; minutes: number | null }[];
}

/** Who sat the exam, what is left to mark, and which questions went badly. */
export function ExamResults() {
  const { id = '' } = useParams();
  const { data: r, error, reload } = useLoad<Results>(`/teach/exams/${id}/results`);
  const a = useAction();
  if (!r) return <Wait error={error} retry={reload} />;
  const taken = r.students.filter((s) => s.attempt && s.status !== 'in_progress'), toMark = taken.filter((s) => s.status === 'marking').length;
  const scores = taken.filter((s) => s.score !== null).map((s) => Math.floor((s.score! / s.max_score!) * 100));
  const stats: [string, string | number][] = [['Submitted', `${taken.length}/${r.students.length}`], ['To mark', toMark], ['Average', scores.length ? `${Math.round(scores.reduce((x, y) => x + y, 0) / scores.length)}%` : '–'], ['Highest', scores.length ? `${Math.max(...scores)}%` : '–']];
  const hard = r.questions.filter((q) => q.pct < 60).slice(0, 5);
  return (
    <>
      <Crumbs back="/teach/exams" items={[{ label: 'Exams', to: '/teach/exams' }, { label: r.title }]} />
      <header className="head"><h1>{r.title}</h1><div className="acts"><Link className="btn ghost sm" to={`/teach/exams/${id}`}>View paper</Link>{r.kind === 'exam' && r.release === 'manual' && !r.releasedAt && <button className="btn sm" disabled={a.busy} onClick={() => a.run(async () => { await call('POST', `/teach/exams/${id}/release`); await reload(); }, 'Results released. Students were notified.')}>Release results</button>}</div></header>
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      {r.releasedAt && <Notice kind="good">Results were released {when(r.releasedAt)}.</Notice>}
      {r.closes && new Date(r.closes) > new Date() && <Notice>This exam is open until {when(r.closes)}, so these figures can change.</Notice>}
      <div className="quad">{stats.map(([t, v]) => <section key={t} className="card"><b>{v}</b><span>{t}</span></section>)}</div>
      {hard.length > 0 && <section className="card pad"><h2>Questions most students missed</h2><ul className="mini-list">{hard.map((q) => <li key={q.n} className="block"><b><Rich text={q.text} /></b><Bar pct={q.pct} label={`Average mark ${q.pct}%`} /><span>{q.pct}% of the marks were earned</span></li>)}</ul></section>}
      <div className="rows">
        {r.students.map((s) => {
          const tone = !s.attempt ? ['grey', 'Not taken'] : s.status === 'in_progress' ? ['violet-pill', 'Writing now'] : s.status === 'marking' ? ['amber', 'To mark'] : ['green', `${Math.floor((s.score! / s.max_score!) * 100)}%`];
          const text = <span className="row-t"><b>{s.name}</b>{s.class}{s.submitted_at && ` • ${when(s.submitted_at)}, ${s.minutes} min${s.submitted_by === 'timer' ? ', time ran out' : ''}`}{s.recheck_note && <><br />Re-check asked: “{s.recheck_note}”</>}</span>;
          return s.attempt && s.status !== 'in_progress' ? <Link key={s.id} className="row" to={`/teach/attempts/${s.attempt}`}>{text}<span className={`pill ${tone[0]}`}>{tone[1]}</span><ChevronRight size={24} /></Link> : <div key={s.id} className="row">{text}<span className={`pill ${tone[0]}`}>{tone[1]}</span></div>;
        })}
      </div>
    </>
  );
}

interface PaperView { id: string; examId: string; title: string; student: string; status: string; score: number | null; max: number; recheck: string | null; review: { id: string; n: number; type: QType; text: string; mine: string; right: string; guide: string; marks: number | null; max: number; feedback: string | null }[] }

export function AttemptMarking() {
  const { id = '' } = useParams();
  const { data: p, error, reload } = useLoad<PaperView>(`/teach/attempts/${id}`);
  if (!p) return <Wait error={error} retry={reload} />;
  return <Marking key={p.id} p={p} />;
}
function Marking({ p }: { p: PaperView }) {
  const go = useNavigate();
  const a = useAction();
  const [m, setM] = useState(() => Object.fromEntries(p.review.map((q) => [q.id, { marks: q.marks === null ? '' : String(q.marks), feedback: q.feedback ?? '' }])));
  const set = (id: string, x: Partial<{ marks: string; feedback: string }>) => setM((o) => ({ ...o, [id]: { ...o[id], ...x } }));
  const back = `/teach/exams/${p.examId}/marking`;
  const save = () => a.run(async () => {
    const changed = p.review.filter((q) => m[q.id].marks !== '' && (Number(m[q.id].marks) !== q.marks || m[q.id].feedback !== (q.feedback ?? '') || (p.recheck && q.type === 'written')));
    if (!changed.length) throw new Error('Enter marks for at least one answer.');
    await call('PUT', `/teach/attempts/${p.id}/marks`, { marks: changed.map((q) => ({ question: q.id, marks: Number(m[q.id].marks), feedback: m[q.id].feedback })) });
    go(back);
  }, 'Marks saved.');
  return (
    <>
      <Crumbs back={back} items={[{ label: p.title, to: back }, { label: p.student }]} />
      <header className="head"><h1>{p.student}</h1><span className={`pill ${p.status === 'marking' ? 'amber' : 'green'}`}>{p.status === 'marking' ? 'To mark' : `${p.score} of ${p.max}`}</span></header>
      {p.recheck && <Notice kind="warn"><b>The student asked for a re-check:</b> {p.recheck}</Notice>}
      {p.review.map((q) => (
        <section key={q.id} className="card pad">
          <h3>{q.n}. <Rich text={q.text} /></h3>
          <div className="bub-q pre">{q.mine ? (q.type === 'written' ? q.mine : <Rich text={q.mine} />) : <span className="muted">Not answered</span>}</div>
          {q.right && <p className="gap">Correct answer: <Rich text={q.right} /></p>}
          {q.guide && <p className="gap pre"><b>Marking guide:</b> {q.guide}</p>}
          <div className="marks"><Field label={`Marks out of ${q.max}`}><input type="number" min={0} max={q.max} step={0.5} value={m[q.id].marks} onChange={(e) => set(q.id, { marks: e.target.value })} /></Field><Field label="Feedback"><input maxLength={2000} value={m[q.id].feedback} onChange={(e) => set(q.id, { feedback: e.target.value })} /></Field></div>
        </section>
      ))}
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      <div className="acts"><button className="btn" disabled={a.busy} onClick={save}>Save marks</button></div>
    </>
  );
}
