import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { call } from '../api';
import { Chips, Crumbs, Empty, Field, Notice, Rich, Wait } from '../components/ui';
import type { QType } from '../data/types';
import { useAction, useLoad } from '../state';
import { useStaff } from './TeachApp';

export type Level = 'easy' | 'medium' | 'hard';
export interface BankQ {
  id: string; type: QType; category: string; difficulty: Level; marks: number; use_in: 'practice' | 'exam' | 'both'; status: 'draft' | 'review' | 'approved' | 'withdrawn'; review_note: string | null;
  version: number; author: string | null; mine: boolean; core: boolean; chapter_id: string; n: number; chapter: string; subject_id: string; subject: string; grade: number; exams: number;
  body: { text: string; options?: string[]; answer?: number | number[]; tolerance?: number; why?: string; guide?: string };
}
export const TYPE: Record<QType, string> = { single: 'One answer', multi: 'Many answers', truefalse: 'True or false', number: 'Number', written: 'Written' };
export const LEVEL: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const STATUS = { draft: ['grey', 'Draft'], review: ['amber', 'To review'], approved: ['green', 'Approved'], withdrawn: ['red', 'Withdrawn'] } as const;
export const StatusPill = ({ s }: { s: keyof typeof STATUS }) => <span className={`pill ${STATUS[s][0]}`}>{STATUS[s][1]}</span>;
type StatusFilter = 'all' | keyof typeof STATUS;

export function QuestionsTeach() {
  const s = useStaff();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useLoad<BankQ[]>('/teach/questions');
  const get = (k: string) => params.get(k) ?? '';
  const set = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); if (k === 'subject') p.delete('chapter'); return p; }, { replace: true });
  const status = (get('status') || 'all') as StatusFilter;
  const base = (data ?? []).filter((q) => (!get('subject') || q.subject_id === get('subject')) && (!get('chapter') || q.chapter_id === get('chapter')) && (!get('type') || q.type === get('type')) && (!get('level') || q.difficulty === get('level'))
    && (!get('category') || q.category === get('category')) && `${q.body.text} ${q.category}`.toLowerCase().includes(get('q').toLowerCase()));
  const count = (x: StatusFilter) => base.filter((q) => (x === 'all' ? q.status !== 'withdrawn' : q.status === x)).length;
  const list = base.filter((q) => (status === 'all' ? q.status !== 'withdrawn' : q.status === status));
  return (
    <>
      <header className="head"><h1>Question Bank</h1><Link className="btn" to="/teach/questions/new"><Plus size={22} /> New question</Link></header>
      <div className="card pad grid2">
        <Field label="Class and subject"><select value={get('subject')} onChange={(e) => set('subject', e.target.value)}><option value="">All</option>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Chapter"><select value={get('chapter')} disabled={!get('subject')} onChange={(e) => set('chapter', e.target.value)}><option value="">All chapters</option>{s.chaptersOf(get('subject')).map((c) => <option key={c.id} value={c.id}>Ch. {c.n}: {c.title}</option>)}</select></Field>
        <Field label="Type"><select value={get('type')} onChange={(e) => set('type', e.target.value)}><option value="">All types</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Difficulty"><select value={get('level')} onChange={(e) => set('level', e.target.value)}><option value="">All levels</option>{Object.entries(LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Category"><select value={get('category')} onChange={(e) => set('category', e.target.value)}><option value="">All categories</option>{[...new Set((data ?? []).map((q) => q.category))].sort().map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Search"><input value={get('q')} onChange={(e) => set('q', e.target.value)} placeholder="Words in the question" /></Field>
      </div>
      <Chips label="Status" value={status} onChange={(v) => set('status', v === 'all' ? '' : v)} items={[['all', `All (${count('all')})`], ['review', `To review (${count('review')})`], ['approved', `Approved (${count('approved')})`], ['draft', `Draft (${count('draft')})`], ['withdrawn', `Withdrawn (${count('withdrawn')})`]]} />
      {!data ? <Wait error={error} retry={reload} /> : !list.length ? <Empty title="No questions match">Change the filters, or write a new question.</Empty> : (
        <div className="rows">
          {list.slice(0, 200).map((q) => <Link key={q.id} className="row" to={`/teach/questions/${q.id}`}><span className="row-t"><b><Rich text={q.body.text} /></b>Class {q.grade} {q.subject} Ch. {q.n} • {TYPE[q.type]} • {LEVEL[q.difficulty]} • {q.category}{q.exams > 0 && ` • in ${q.exams} ${q.exams === 1 ? 'exam' : 'exams'}`}</span><StatusPill s={q.status} /><ChevronRight size={24} /></Link>)}
          {list.length > 200 && <p className="muted">Showing the first 200. Use the filters to narrow the list.</p>}
        </div>
      )}
    </>
  );
}

export function QuestionEditor() {
  const { id = '' } = useParams();
  const { data, error, reload } = useLoad<BankQ[]>('/teach/questions');
  if (!data) return <Wait error={error} retry={reload} />;
  const q = data.find((x) => x.id === id);
  if (id !== 'new' && !q) return <Navigate to="/teach/questions" replace />;
  return <Editor key={`${id}${q?.version}${q?.status}`} q={q} categories={[...new Set(data.map((x) => x.category))].sort()} reload={reload} />;
}

function Editor({ q, categories, reload }: { q?: BankQ; categories: string[]; reload: () => Promise<void> }) {
  const s = useStaff();
  const go = useNavigate();
  const a = useAction();
  const [note, setNote] = useState('');
  const [f, setF] = useState({
    subject: q?.subject_id ?? s.subjects[0]?.id ?? '', chapterId: q?.chapter_id ?? '', type: q?.type ?? 'single' as QType, category: q?.category ?? 'General', difficulty: q?.difficulty ?? 'medium' as Level, marks: String(q?.marks ?? 1), useIn: q?.use_in ?? 'both' as BankQ['use_in'],
    text: q?.body.text ?? '', options: q?.body.options ?? ['', '', '', ''], picked: Array.isArray(q?.body.answer) ? q.body.answer : q && q.type !== 'number' && typeof q.body.answer === 'number' ? [q.body.answer] : [] as number[],
    number: q?.type === 'number' ? String(q.body.answer) : '', tolerance: String(q?.body.tolerance ?? 0), why: q?.body.why ?? '', guide: q?.body.guide ?? '',
  });
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const setType = (type: QType) => set({ type, picked: [], ...(type === 'truefalse' ? { options: ['True', 'False'] } : f.type === 'truefalse' ? { options: ['', '', '', ''] } : {}), ...(type === 'written' && f.useIn !== 'exam' ? { useIn: 'exam' } : {}) });
  const choice = f.type === 'single' || f.type === 'multi' || f.type === 'truefalse';

  const payload = () => {
    // Empty option boxes are dropped, so the marked answers are renumbered.
    const kept = f.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
    const picked = kept.map((x, k) => (f.picked.includes(x.i) ? k : -1)).filter((k) => k >= 0);
    const number = f.number.trim() ? Number(f.number.trim().replace('−', '-')) : undefined;
    return {
      chapterId: f.chapterId, type: f.type, category: f.category, difficulty: f.difficulty, marks: Number(f.marks), useIn: f.useIn,
      body: {
        text: f.text, why: f.why, ...(choice ? { options: kept.map((x) => x.o), answer: f.type === 'multi' ? picked : picked[0] } : {}),
        ...(f.type === 'number' ? { answer: Number.isFinite(number) ? number : undefined, tolerance: Number(f.tolerance) || 0 } : {}), ...(f.type === 'written' ? { guide: f.guide } : {}),
      },
    };
  };
  const save = (send: boolean) => a.run(async () => {
    if (!f.chapterId) throw new Error('Choose a chapter.');
    const id = q ? (await call('PUT', `/teach/questions/${q.id}`, payload()), q.id) : (await call<{ id: string }>('POST', '/teach/questions', payload())).id;
    if (send) await call('POST', `/teach/questions/${id}/review`, { action: 'send' });
    go('/teach/questions');
  }, send ? 'Sent for review. Another teacher must approve it.' : 'Draft saved.');
  const review = (action: 'send' | 'approve' | 'return' | 'withdraw', done: string) => a.run(async () => { await call('POST', `/teach/questions/${q!.id}/review`, { action, note }); await reload(); }, done);

  return (
    <>
      <Crumbs back="/teach/questions" items={[{ label: 'Question Bank', to: '/teach/questions' }, { label: q ? 'Edit question' : 'New question' }]} />
      <header className="head"><h1>{q ? 'Edit question' : 'New question'}</h1>{q && <StatusPill s={q.status} />}</header>
      {q?.review_note && <Notice kind="warn"><b>Returned with a comment:</b> {q.review_note}</Notice>}
      {q?.status === 'approved' && <Notice>Saving a change makes a new version that must be approved again. Exams already published keep the old wording.</Notice>}
      {q?.status === 'review' && (q.mine ? <Notice>Waiting for another teacher to approve it.</Notice> : (
        <section className="card pad form"><h2>Review</h2><p>{q.author ?? 'A teacher'} sent this. Check the wording, the answer and the explanation below.</p>
          <Field label="Comment (needed if you return it)"><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="acts tight"><button className="btn" disabled={a.busy} onClick={() => review('approve', 'Approved. Students and exams can use it now.')}>Approve</button><button className="btn ghost" disabled={a.busy} onClick={() => review('return', 'Returned to the writer.')}>Return</button></div>
        </section>
      ))}
      <div className="split">
        <section className="card pad form">
          <Chips label="Question type" value={f.type} onChange={setType} items={Object.entries(TYPE) as [QType, string][]} />
          <Field label="Question" hint="Put maths between $ signs, for example $x^2 + 5x$."><textarea rows={3} value={f.text} onChange={(e) => set({ text: e.target.value })} /></Field>
          {f.text.includes('$') && <p>Preview: <Rich text={f.text} /></p>}
          {choice && (
            <div className="field"><span>Options. Mark the correct {f.type === 'multi' ? 'ones' : 'one'}.</span><div>
              {f.options.map((o, i) => (
                <div className="opt-edit" key={i}>
                  <input type={f.type === 'multi' ? 'checkbox' : 'radio'} name="right" checked={f.picked.includes(i)} aria-label={`Option ${i + 1} is correct`} onChange={() => set({ picked: f.type !== 'multi' ? [i] : f.picked.includes(i) ? f.picked.filter((x) => x !== i) : [...f.picked, i] })} />
                  <input value={o} aria-label={`Option ${i + 1}`} readOnly={f.type === 'truefalse'} onChange={(e) => set({ options: f.options.map((x, k) => (k === i ? e.target.value : x)) })} />
                  {f.type !== 'truefalse' && f.options.length > 2 && <button type="button" className="mark-btn" aria-label={`Remove option ${i + 1}`} onClick={() => set({ options: f.options.filter((_, k) => k !== i), picked: f.picked.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)) })}><Trash2 size={22} /></button>}
                </div>
              ))}
            </div>{f.type !== 'truefalse' && f.options.length < 8 && <button type="button" className="link" onClick={() => set({ options: [...f.options, ''] })}><Plus size={20} /> Add option</button>}</div>
          )}
          {f.type === 'number' && <div className="grid2"><Field label="Correct number"><input value={f.number} onChange={(e) => set({ number: e.target.value })} /></Field><Field label="Accept answers within" hint="0 means exact"><input type="number" min={0} step="any" value={f.tolerance} onChange={(e) => set({ tolerance: e.target.value })} /></Field></div>}
          {f.type === 'written' && <Field label="Marking guide" hint="Only teachers see this."><textarea rows={4} value={f.guide} onChange={(e) => set({ guide: e.target.value })} /></Field>}
          <Field label="Explanation shown after answering"><textarea rows={2} value={f.why} onChange={(e) => set({ why: e.target.value })} /></Field>
        </section>
        <section className="card pad form">
          <Field label="Class and subject"><select value={f.subject} onChange={(e) => set({ subject: e.target.value, chapterId: '' })}>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          <Field label="Chapter"><select value={f.chapterId} onChange={(e) => set({ chapterId: e.target.value })}><option value="">Choose a chapter</option>{s.chaptersOf(f.subject).map((c) => <option key={c.id} value={c.id}>Ch. {c.n}: {c.title}</option>)}</select></Field>
          <Field label="Category" hint="For example Concept, Application, Previous year"><input list="categories" maxLength={60} value={f.category} onChange={(e) => set({ category: e.target.value })} /></Field>
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <Field label="Difficulty"><select value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value as Level })}>{Object.entries(LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Marks"><input type="number" min={1} max={50} value={f.marks} onChange={(e) => set({ marks: e.target.value })} /></Field>
          <Field label="Use in"><select value={f.useIn} disabled={f.type === 'written'} onChange={(e) => set({ useIn: e.target.value as BankQ['use_in'] })}><option value="both">Practice and exams</option><option value="practice">Practice only</option><option value="exam">Exams only</option></select></Field>
        </section>
      </div>
      {a.error && <Notice kind="bad">{a.error}</Notice>}
      <div className="acts">
        <button className="btn" disabled={a.busy} onClick={() => save(true)}>Save and send for review</button><button className="btn ghost" disabled={a.busy} onClick={() => save(false)}>Save draft</button>
        {q && q.status !== 'withdrawn' && <button className="btn ghost" disabled={a.busy} onClick={() => review('withdraw', 'Withdrawn. It will not be used again.')}>Withdraw</button>}
      </div>
    </>
  );
}
