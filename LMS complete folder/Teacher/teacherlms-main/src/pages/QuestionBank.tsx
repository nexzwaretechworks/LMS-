import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Copy, Database, EllipsisVertical, FolderPlus, Pencil, Plus, Search, Send, Trash2 } from 'lucide-react'
import type { BankQuestion, Difficulty, QReview, QType } from '../types'
import { uid, useStore } from '../store'
import { fmtStamp, stamp } from '../dates'
import { teaching } from '../content'
import { DEFAULT_MARKS, QTYPE_LABEL, isObjective } from '../marking'
import { applyQuestion, audit, questionProblems } from '../workflow'
import { Badge, Btn, Confirm, Demo, Empty, Field, Menu, Modal, Page, Panel, Tabs, type Tone } from '../ui'

const TYPES: QType[] = ['MCQ', 'MSQ', 'TF', 'Fill', 'Short', 'Long']
const DIFF: Difficulty[] = ['Easy', 'Medium', 'Hard']
const REVIEW_TONE: Record<QReview, Tone> = { Draft: 'neutral', 'In Review': 'accent', Approved: 'good', Rejected: 'bad' }
export const ReviewBadge = ({ r }: { r: QReview }) => <Badge tone={REVIEW_TONE[r]}>{r}</Badge>

/** Question text with options (correct ones marked), the answer key and the explanation. */
export function QuestionBody({ q, compact }: { q: BankQuestion; compact?: boolean }) {
  return (
    <div className="qbody">
      <strong className="qtext">{q.text}</strong>
      {isObjective(q.type) && q.type !== 'Fill' && <ol className="opts">{q.options.map((o, i) => <li key={i} className={q.correct.includes(i) ? 'ok' : ''}><span className="opt-l">{q.type === 'TF' ? '' : 'ABCDEF'[i] + '.'}</span><span>{o}{q.correct.includes(i) && <span className="small"> (correct)</span>}</span></li>)}</ol>}
      {!compact && <dl className="key">
        {(q.type === 'Fill' || !isObjective(q.type)) && <><dt>{q.type === 'Fill' ? 'Accepted answers' : 'Model answer'}</dt><dd>{q.type === 'Fill' ? q.answerText.split('|').join(', ') : q.answerText}</dd></>}
        {q.explanation && <><dt>{isObjective(q.type) ? 'Explanation' : 'Marking guide'}</dt><dd>{q.explanation}</dd></>}
      </dl>}
    </div>
  )
}

export default function QuestionBank() {
  const { db, update, run, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const [f, setF] = useState({ type: 'All', level: 'All', chapter: 'All', diff: 'All', pool: 'All' })
  const q = sp.get('q') ?? ''
  const [review, setReview] = useState<'All' | QReview>('All')
  const [editing, setEditing] = useState<BankQuestion | 'new' | null>(sp.get('new') ? 'new' : null)
  const [del, setDel] = useState<BankQuestion | null>(null)
  const [pools, setPools] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const [toPool, setToPool] = useState(false)
  const chapters = [...new Set(db.questions.map(x => x.chapter))].sort()
  const scope = db.questions.filter(x =>
    (f.type === 'All' || x.type === f.type) && (f.level === 'All' || x.level === f.level) && (f.chapter === 'All' || x.chapter === f.chapter) &&
    (f.diff === 'All' || x.difficulty === f.diff) && (f.pool === 'All' || x.pools.includes(f.pool)) &&
    `${x.text} ${x.tags.join(' ')} ${x.chapter}`.toLowerCase().includes(q.toLowerCase()))
  const list = scope.filter(x => review === 'All' || x.review === review)
  const me = db.settings.name
  const submit = (x: BankQuestion) => toast(run(d => applyQuestion(d, x.id, 'submit', me)) ?? 'Sent for review')
  return (
    <Page title="Question Bank" sub={`${db.questions.length} questions, ${db.pools.length} reusable pools. Only approved questions can go into exams.`}
      actions={<><Btn icon={FolderPlus} onClick={() => setPools(true)}>Pools</Btn><Btn kind="primary" icon={Plus} onClick={() => setEditing('new')}>Add question</Btn></>}>
      <div className="filters">
        <div className="search"><Search size={17} aria-hidden /><input type="search" aria-label="Search questions" placeholder="Search text, tags, chapter" value={q} onChange={e => setSp(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></div>
        <select aria-label="Question type" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="All">All types</option>{TYPES.map(t => <option key={t} value={t}>{QTYPE_LABEL[t]}</option>)}</select>
        <select aria-label="Class" value={f.level} onChange={e => setF({ ...f, level: e.target.value })}><option value="All">Class 11 and 12</option><option value="11">Class 11</option><option value="12">Class 12</option></select>
        <select aria-label="Chapter" value={f.chapter} onChange={e => setF({ ...f, chapter: e.target.value })}><option value="All">All chapters</option>{chapters.map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Difficulty" value={f.diff} onChange={e => setF({ ...f, diff: e.target.value })}><option value="All">Any difficulty</option>{DIFF.map(t => <option key={t}>{t}</option>)}</select>
        <select aria-label="Pool" value={f.pool} onChange={e => setF({ ...f, pool: e.target.value })}><option value="All">All pools</option>{db.pools.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </div>
      <Tabs label="Review status" value={review} onChange={setReview} items={(['All', 'Draft', 'In Review', 'Approved', 'Rejected'] as const).map(t => ({ id: t, label: t, count: t === 'All' ? scope.length : scope.filter(x => x.review === t).length }))} />
      {sel.length > 0 && <div className="savebar" style={{ position: 'sticky', top: 74, bottom: 'auto' }}><span><b>{sel.length}</b> selected</span><span className="row wrap"><Btn small onClick={() => setSel([])}>Clear</Btn><Btn small kind="primary" icon={FolderPlus} onClick={() => setToPool(true)}>Add to pool</Btn></span></div>}
      {list.length ? <div className="stack" style={{ gap: 12 }}>{list.map(x => (
        <article key={x.id} className="panel qcard">
          <div className="row wrap between">
            <label className="row" style={{ gap: 8 }}><input type="checkbox" aria-label="Select question" checked={sel.includes(x.id)} onChange={e => setSel(s => e.target.checked ? [...s, x.id] : s.filter(y => y !== x.id))} /><Badge tone="accent">{QTYPE_LABEL[x.type]}</Badge><ReviewBadge r={x.review} />{x.source && <Demo>AI draft</Demo>}</label>
            <span className="row" style={{ gap: 4 }}>
              {(x.review === 'Draft' || x.review === 'Rejected') && <Btn small icon={Send} onClick={() => submit(x)}>Submit for review</Btn>}
              <Menu trigger={p => <button type="button" className="icon-btn" aria-label="Question actions" {...p}><EllipsisVertical size={18} /></button>} items={[
                { label: 'Edit', icon: Pencil, onClick: () => setEditing(x) },
                { label: 'Duplicate', icon: Copy, onClick: () => { update(d => { d.questions.unshift({ ...structuredClone(x), id: uid(), review: 'Draft', reviewNote: undefined, author: me, updatedAt: stamp(), source: undefined }) }); toast('Duplicated as a draft') } },
                { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDel(x) },
              ]} />
            </span>
          </div>
          <QuestionBody q={x} />
          {x.review === 'Rejected' && x.reviewNote && <p className="notice notice-bad small" style={{ margin: 0 }}>Reviewer: {x.reviewNote}</p>}
          <div className="meta small">
            <span>{x.subject}, Class {x.level}, {x.stream}</span><span>{x.chapter}</span><Badge>{x.difficulty}</Badge><span className="strong">{x.marks} {x.marks === 1 ? 'mark' : 'marks'}</span>
            {x.tags.map(t => <span key={t} className="chip">#{t}</span>)}
            {x.pools.map(p => <span key={p} className="chip chip-pool">{db.pools.find(y => y.id === p)?.name ?? p}</span>)}
            <span className="muted">{x.author}, {fmtStamp(x.updatedAt)}</span>
          </div>
        </article>
      ))}</div> : <Panel><Empty icon={Database} title="No questions match" text="Clear filters, or add a question." action={<Btn kind="primary" icon={Plus} onClick={() => setEditing('new')}>Add question</Btn>} /></Panel>}
      {editing && <Editor q={editing === 'new' ? null : editing} onClose={() => { setEditing(null); if (sp.get('new')) setSp({}) }} />}
      {pools && <Pools onClose={() => setPools(false)} />}
      {toPool && <AddToPool ids={sel} onClose={() => setToPool(false)} onDone={() => setSel([])} />}
      {del && <Confirm title="Delete question?" text="Exams that already use it keep their own copy." action="Delete" onClose={() => setDel(null)} onYes={() => { update(d => { d.questions = d.questions.filter(y => y.id !== del.id); audit(d, me, 'Question', del.id, del.text.slice(0, 60), 'Deleted') }); toast('Question deleted') }} />}
    </Page>
  )
}

function Editor({ q, onClose }: { q: BankQuestion | null; onClose: () => void }) {
  const { db, update, toast } = useStore()
  const subjects = [...new Set(teaching(db).flatMap(t => t.subjects))]
  const [x, setX] = useState<BankQuestion>(() => q ? structuredClone(q) : { id: uid(), type: 'MCQ', text: '', options: ['', '', '', ''], correct: [], answerText: '', explanation: '', subject: subjects[0] ?? 'Physics', chapter: '', level: '12', stream: 'Science', difficulty: 'Medium', tags: [], marks: 1, review: 'Draft', pools: [], author: db.settings.name, updatedAt: stamp() })
  const [tags, setTags] = useState(x.tags.join(', '))
  const [errs, setErrs] = useState<string[]>([])
  const chapters = [...new Set([...db.classes.filter(c => c.id.startsWith(`${x.level}-`)).flatMap(c => (db.syllabus[c.id] ?? []).map(ch => ch.title)), ...db.questions.filter(y => y.level === x.level).map(y => y.chapter)])].sort()
  const setType = (t: QType) => setX(v => ({ ...v, type: t, marks: q ? v.marks : DEFAULT_MARKS[t], options: t === 'TF' ? ['True', 'False'] : t === 'MCQ' || t === 'MSQ' ? (v.options.length >= 2 && v.type !== 'TF' ? v.options : ['', '', '', '']) : [], correct: t === v.type ? v.correct : [] }))
  const save = (send: boolean) => (e?: FormEvent) => {
    e?.preventDefault()
    const next: BankQuestion = { ...x, text: x.text.trim(), tags: tags.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean), updatedAt: stamp() }
    const p = send ? questionProblems(next) : (next.text ? [] : ['Write the question.'])
    setErrs(p)
    if (p.length) return
    const wasApproved = q?.review === 'Approved'
    next.review = send ? 'In Review' : wasApproved ? 'Draft' : (q?.review === 'In Review' ? 'Draft' : next.review)
    update(d => {
      const i = d.questions.findIndex(y => y.id === next.id)
      if (i >= 0) d.questions[i] = next; else d.questions.unshift(next)
      audit(d, db.settings.name, 'Question', next.id, next.text.slice(0, 60), q ? (send ? 'Edited and submitted for review' : 'Edited') : (send ? 'Created and submitted for review' : 'Created'))
    })
    toast(send ? 'Saved and sent for review' : wasApproved ? 'Saved as a draft. Submit it again to re-approve.' : 'Question saved')
    onClose()
  }
  const choice = x.type === 'MCQ' || x.type === 'MSQ' || x.type === 'TF'
  return (
    <Modal title={q ? 'Edit question' : 'Add question'} onClose={onClose} wide>
      <form className="form" onSubmit={save(false)} noValidate>
        <div className="field wide"><label id="qt">Question type</label><div className="seg" role="group" aria-labelledby="qt">{TYPES.map(t => <button key={t} type="button" aria-pressed={x.type === t} onClick={() => setType(t)}>{QTYPE_LABEL[t]}</button>)}</div></div>
        {q?.review === 'Approved' && <p className="notice notice-warn small wide" style={{ gridColumn: '1 / -1', margin: 0 }}>Saving changes moves this approved question back to Draft until it is reviewed again. Exams that already use it keep their copy.</p>}
        <Field label="Question" required wide hint={x.type === 'Fill' ? 'Mark the blank with ___ (three underscores).' : undefined}>{id => <textarea id={id} value={x.text} onChange={e => setX({ ...x, text: e.target.value })} />}</Field>
        {choice && <div className="field wide"><span className="strong small">{x.type === 'MSQ' ? 'Options: tick every correct one' : 'Options: choose the correct one'}</span><div className="q-opts">
          {x.options.map((o, i) => <div key={i}>
            <input type={x.type === 'MSQ' ? 'checkbox' : 'radio'} name="correct" aria-label={`Option ${i + 1} is correct`} checked={x.correct.includes(i)} onChange={e => setX({ ...x, correct: x.type === 'MSQ' ? (e.target.checked ? [...x.correct, i] : x.correct.filter(c => c !== i)) : [i] })} />
            {x.type === 'TF' ? <span>{o}</span> : <input type="text" aria-label={`Option ${i + 1}`} placeholder={`Option ${'ABCDEF'[i]}`} value={o} onChange={e => setX({ ...x, options: x.options.map((y, j) => j === i ? e.target.value : y) })} />}
            {x.type !== 'TF' && x.options.length > 2 && <button type="button" className="icon-btn" aria-label={`Remove option ${i + 1}`} onClick={() => setX({ ...x, options: x.options.filter((_, j) => j !== i), correct: x.correct.filter(c => c !== i).map(c => c > i ? c - 1 : c) })}><Trash2 size={15} /></button>}
          </div>)}
          {x.type !== 'TF' && x.options.length < 6 && <div><Btn small icon={Plus} onClick={() => setX({ ...x, options: [...x.options, ''] })}>Add option</Btn></div>}
        </div></div>}
        {!choice && <Field label={x.type === 'Fill' ? 'Accepted answers' : 'Model answer (answer key)'} required wide hint={x.type === 'Fill' ? 'Separate alternatives with |, e.g. zero|0. Matching ignores case and extra spaces.' : 'Markers see this while marking.'}>{id => <textarea id={id} value={x.answerText} onChange={e => setX({ ...x, answerText: e.target.value })} />}</Field>}
        <Field label={isObjective(x.type) ? 'Explanation' : 'Marking guide'} wide hint="Shown to students after results are released.">{id => <textarea id={id} value={x.explanation} onChange={e => setX({ ...x, explanation: e.target.value })} />}</Field>
        <Field label="Subject" required>{id => <select id={id} value={x.subject} onChange={e => setX({ ...x, subject: e.target.value })}>{subjects.map(s => <option key={s}>{s}</option>)}</select>}</Field>
        <Field label="Class" required>{id => <select id={id} value={x.level} onChange={e => setX({ ...x, level: e.target.value as '11' | '12' })}><option value="11">Class 11</option><option value="12">Class 12</option></select>}</Field>
        <Field label="Stream">{id => <select id={id} value={x.stream} onChange={e => setX({ ...x, stream: e.target.value })}>{['Science', 'Commerce', 'Humanities'].map(s => <option key={s}>{s}</option>)}</select>}</Field>
        <Field label="Chapter" required>{id => <><input id={id} list="chapters" value={x.chapter} onChange={e => setX({ ...x, chapter: e.target.value })} /><datalist id="chapters">{chapters.map(c => <option key={c} value={c} />)}</datalist></>}</Field>
        <Field label="Difficulty">{id => <select id={id} value={x.difficulty} onChange={e => setX({ ...x, difficulty: e.target.value as Difficulty })}>{DIFF.map(d => <option key={d}>{d}</option>)}</select>}</Field>
        <Field label="Marks" required>{id => <input id={id} type="number" min={0.5} step={0.5} value={x.marks} onChange={e => setX({ ...x, marks: Number(e.target.value) })} />}</Field>
        <Field label="Tags" wide hint="Comma separated, e.g. gauss, derivation">{id => <input id={id} value={tags} onChange={e => setTags(e.target.value)} />}</Field>
        <div className="field wide"><span className="strong small">Pools</span><div className="checks">{db.pools.map(p => <label key={p.id} className="radio"><input type="checkbox" checked={x.pools.includes(p.id)} onChange={e => setX({ ...x, pools: e.target.checked ? [...x.pools, p.id] : x.pools.filter(y => y !== p.id) })} />{p.name}</label>)}</div></div>
        {errs.length > 0 && <ul className="err bullets" role="alert" style={{ gridColumn: '1 / -1' }}>{errs.map(e => <li key={e}>{e}</li>)}</ul>}
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn type="submit">Save draft</Btn><Btn kind="primary" icon={Send} onClick={save(true)}>Save and submit for review</Btn></div>
      </form>
    </Modal>
  )
}

function Pools({ onClose }: { onClose: () => void }) {
  const { db, update, toast } = useStore()
  const [name, setName] = useState(''), [desc, setDesc] = useState('')
  const [err, setErr] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Name the pool.')
    if (db.pools.some(p => p.name.toLowerCase() === name.trim().toLowerCase())) return setErr('A pool with this name exists.')
    update(d => { d.pools.push({ id: uid(), name: name.trim(), description: desc.trim() }) }); toast('Pool created'); setName(''); setDesc('')
  }
  return (
    <Modal title="Question pools" onClose={onClose} wide>
      <p className="muted small">Pools are reusable sets. Pick a pool when building an exam to add its approved questions in one step.</p>
      <ul className="list">{db.pools.map(p => { const n = db.questions.filter(q => q.pools.includes(p.id)); return (
        <li key={p.id} className="item" style={{ paddingInline: 0 }}><div className="body"><strong>{p.name}</strong><span className="muted small">{p.description}</span><span className="small">{n.length} questions, {n.filter(q => q.review === 'Approved').length} approved, {n.reduce((s, q) => s + q.marks, 0)} marks</span></div>
          <Btn small kind="plain" icon={Trash2} aria-label={`Delete pool ${p.name}`} onClick={() => { update(d => { d.pools = d.pools.filter(y => y.id !== p.id); d.questions.forEach(q => { q.pools = q.pools.filter(y => y !== p.id) }) }); toast('Pool deleted. Its questions stay in the bank.') }} /></li>) })}</ul>
      <form className="form" onSubmit={add} noValidate>
        <Field label="New pool name" required error={err}>{id => <input id={id} value={name} onChange={e => { setName(e.target.value); setErr('') }} />}</Field>
        <Field label="Description">{id => <input id={id} value={desc} onChange={e => setDesc(e.target.value)} />}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Done</Btn><Btn kind="primary" type="submit" icon={Plus}>Create pool</Btn></div>
      </form>
    </Modal>
  )
}

function AddToPool({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: () => void }) {
  const { db, update, toast } = useStore()
  const [pool, setPool] = useState(db.pools[0]?.id ?? '')
  return (
    <Modal title={`Add ${ids.length} to a pool`} onClose={onClose}>
      {db.pools.length ? <>
        <Field label="Pool">{id => <select id={id} value={pool} onChange={e => setPool(e.target.value)}>{db.pools.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" icon={CheckCircle2} onClick={() => { update(d => { d.questions.forEach(q => { if (ids.includes(q.id) && !q.pools.includes(pool)) q.pools.push(pool) }) }); toast('Added to pool'); onDone(); onClose() }}>Add</Btn></div>
      </> : <p className="muted">Create a pool first.</p>}
    </Modal>
  )
}

