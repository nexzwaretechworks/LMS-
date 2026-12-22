import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BadgeCheck, ClipboardCheck, EyeOff, FileCheck2, GraduationCap, Lock, Megaphone, Plus, Rocket, Save, Search, Trash2 } from 'lucide-react'
import type { Attempt, Exam, ExamQ } from '../types'
import { cls, inClass, uid, useDB, useStore } from '../store'
import { addDays, fmtStamp, stamp, stampDate, stampTime, today } from '../dates'
import { subjectsFor, teaching } from '../content'
import { QTYPE_LABEL, answerText, attemptScore, bestAttempts, examUnmarked, isObjective, keyText, paperTotal, phase, publishProblems, questionStats, summary, syncResults, unmarked, type Phase } from '../marking'
import { audit, notify } from '../workflow'
import { move, plural, sum } from '../util'
import { Badge, BandBar, BandLegend, Btn, ClassSelect, ClassTag, Confirm, Demo, Empty, Field, Kpi, Modal, Page, Panel, Reorder, Success, Tabs, Tip, type Tone } from '../ui'
import { QuestionBody } from './QuestionBank'

const PHASE_TONE: Record<Phase, Tone> = { Draft: 'neutral', Scheduled: 'accent', Open: 'good', Closed: 'neutral' }
const RESULT_TONE = { Marking: 'warn', 'Ready for approval': 'accent', Approved: 'good', Released: 'good' } as const
export const PhaseBadge = ({ e }: { e: Exam }) => { const p = phase(e, stamp()); return <Badge tone={PHASE_TONE[p]}>{p === 'Open' ? 'Open now' : p}</Badge> }

/* ---------- list ---------- */
export function Exams() {
  const db = useDB()
  const [tab, setTab] = useState<'All' | Phase>('All')
  const now = stamp()
  const of = (t: typeof tab) => db.exams.filter(e => t === 'All' || phase(e, now) === t)
  return (
    <Page title="Exams" sub="Assemble papers from approved bank questions, schedule them, then mark and release results." actions={<Btn kind="primary" icon={Plus} to="/exams/new">Create exam</Btn>}>
      <Tabs label="Exam status" value={tab} onChange={setTab} items={(['All', 'Draft', 'Scheduled', 'Open', 'Closed'] as const).map(t => ({ id: t, label: t, count: of(t).length }))} />
      <Panel flush>{of(tab).length ? <ul className="list">{of(tab).map(e => {
        const left = examUnmarked(e), open = e.attempts.filter(a => a.regrade?.status === 'Open').length
        return (
          <li key={e.id} className="item">
            <span className="ico" data-hue={cls(db, e.classId).hue}><GraduationCap size={19} aria-hidden /></span>
            <div className="body"><Link to={`/exams/${e.id}`}><strong>{e.title}</strong></Link>
              <span className="meta"><ClassTag id={e.classId} /><span>{plural(e.questions.length, 'question')}, {e.totalMarks} marks, {e.minutes} min</span><span>Opens {fmtStamp(e.opens)}</span>{e.published && <span>{e.attempts.length} of {inClass(db, e.classId).length} attempted</span>}{e.demo && e.attempts.length > 0 && <Demo>Demo attempts</Demo>}</span></div>
            {left > 0 && <Badge tone="warn">{left} to mark</Badge>}
            {open > 0 && <Badge tone="bad">{plural(open, 'regrade request')}</Badge>}
            {e.attempts.length > 0 && <Badge tone={RESULT_TONE[e.results]}>Results: {e.results}</Badge>}
            <PhaseBadge e={e} />
          </li>
        )
      })}</ul> : <Empty icon={GraduationCap} title="No exams here" text="Create an exam and build its paper from the Question Bank." action={<Btn kind="primary" icon={Plus} to="/exams/new">Create exam</Btn>} />}</Panel>
    </Page>
  )
}

/* ---------- create / edit ---------- */
const TABS = ['paper', 'settings', 'attempts', 'results'] as const
type Tab = (typeof TABS)[number]

export function ExamDetail() {
  const { id = 'new' } = useParams()
  const { db, run, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const [unpub, setUnpub] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  if (id === 'new') return <Page title="Create exam" back="/exams"><SettingsForm /></Page>
  const e = db.exams.find(x => x.id === id)
  if (!e) return <Page title="Exam not found" back="/exams"><Empty icon={GraduationCap} title="This exam does not exist" text="It may have been deleted." action={<Btn to="/exams">All exams</Btn>} /></Page>
  const raw = sp.get('tab') as Tab
  const tab: Tab = TABS.includes(raw) ? raw : e.attempts.length ? 'attempts' : 'paper'
  const me = db.settings.name
  const publish = () => {
    const p = publishProblems(e, stamp())
    setProblems(p)
    if (p.length) return
    const err = run(d => {
      const x = d.exams.find(y => y.id === e.id); if (!x) return 'Exam not found.'
      x.published = true
      audit(d, me, 'Exam', x.id, x.title, 'Published', `Opens ${fmtStamp(x.opens)}, closes ${fmtStamp(x.closes)}`)
      notify(d, 'exam', `Exam scheduled: ${x.title}`, `${cls(d, x.classId).name}, opens ${fmtStamp(x.opens)}.`, `/exams/${x.id}`)
      return null
    })
    toast(err ?? `Published. ${cls(db, e.classId).name} students see it from ${fmtStamp(e.opens)}.`)
  }
  const unpublish = () => toast(run(d => { const x = d.exams.find(y => y.id === e.id); if (!x) return 'Exam not found.'; x.published = false; audit(d, me, 'Exam', x.id, x.title, 'Unpublished'); return null }) ?? 'Unpublished. Students can no longer start it.')
  return (
    <Page title={e.title} back="/exams" sub={<span className="row wrap" style={{ gap: 8 }}><ClassTag id={e.classId} /><PhaseBadge e={e} /><span className="muted small">{plural(e.questions.length, 'question')}, {paperTotal(e)}/{e.totalMarks} marks, {e.minutes} min, {plural(e.attemptsAllowed, 'attempt')} allowed</span>{e.demo && e.attempts.length > 0 && <Demo>Demo attempts</Demo>}</span>}
      actions={e.published ? <Btn icon={EyeOff} onClick={() => setUnpub(true)}>Unpublish</Btn> : <Btn kind="primary" icon={Rocket} onClick={publish}>Publish</Btn>}>
      {problems.length > 0 && !e.published && <div className="notice notice-bad" role="alert"><span><strong>Can't publish yet:</strong><ul className="bullets">{problems.map(p => <li key={p}>{p}</li>)}</ul></span></div>}
      <Tabs label="Exam sections" value={tab} onChange={t => setSp({ tab: t })} items={[{ id: 'paper', label: 'Question paper' }, { id: 'settings', label: 'Settings' }, { id: 'attempts', label: 'Attempts & marking', count: e.attempts.length }, { id: 'results', label: 'Results & analysis' }]} />
      {tab === 'paper' && <Paper e={e} />}
      {tab === 'settings' && <SettingsForm e={e} />}
      {tab === 'attempts' && <Attempts e={e} />}
      {tab === 'results' && <Results e={e} />}
      {unpub && <Confirm title="Unpublish exam?" text={e.attempts.length ? `Students who haven't started can no longer start it. The ${e.attempts.length} attempts already submitted are kept.` : 'Students will no longer see this exam.'} action="Unpublish" onClose={() => setUnpub(false)} onYes={unpublish} />}
    </Page>
  )
}

function SettingsForm({ e }: { e?: Exam }) {
  const { db, update, toast } = useStore()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const mine = teaching(db).map(t => t.classId)
  const start = e?.classId ?? (mine.includes(sp.get('class') ?? '') ? sp.get('class')! : mine[0] ?? '')
  const [f, setF] = useState({
    title: e?.title ?? '', classId: start, subject: e?.subject ?? subjectsFor(db, start)[0] ?? '', instructions: e?.instructions ?? 'Answer all questions. Show your working.',
    minutes: String(e?.minutes ?? 60), total: String(e?.totalMarks ?? 25), attempts: String(e?.attemptsAllowed ?? 1), shuffle: e?.shuffle ?? true,
    od: e ? stampDate(e.opens) : addDays(today(), 3), ot: e ? stampTime(e.opens) : '09:00', cd: e ? stampDate(e.closes) : addDays(today(), 3), ct: e ? stampTime(e.closes) : '11:00',
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const locked = !!e && (e.published || e.attempts.length > 0)
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const bad: Record<string, string> = {}
    if (!f.title.trim()) bad.title = 'Give the exam a title.'
    if (!(Number(f.minutes) >= 5 && Number(f.minutes) <= 300)) bad.minutes = 'Between 5 and 300 minutes.'
    if (!(Number(f.total) >= 1 && Number(f.total) <= 500)) bad.total = 'Between 1 and 500 marks.'
    if (!(Number(f.attempts) >= 1 && Number(f.attempts) <= 5)) bad.attempts = 'Between 1 and 5 attempts.'
    const opens = `${f.od}T${f.ot}`, closes = `${f.cd}T${f.ct}`
    if (!f.od || !f.ot || !f.cd || !f.ct) bad.window = 'Set both opening and closing date and time.'
    else if (closes <= opens) bad.window = 'The exam must close after it opens.'
    else if ((new Date(closes).getTime() - new Date(opens).getTime()) / 60000 < Number(f.minutes)) bad.window = `The window must be at least the ${f.minutes}-minute duration.`
    setErr(bad)
    if (Object.keys(bad).length) return
    const fields = { title: f.title.trim(), classId: f.classId, subject: f.subject, instructions: f.instructions.trim(), minutes: Number(f.minutes), totalMarks: Number(f.total), attemptsAllowed: Number(f.attempts), shuffle: f.shuffle, opens, closes }
    const id = e?.id ?? uid()
    update(d => {
      const x = d.exams.find(y => y.id === id)
      if (x) { Object.assign(x, fields); audit(d, db.settings.name, 'Exam', id, fields.title, 'Settings updated') }
      else { d.exams.unshift({ id, ...fields, questions: [], published: false, attempts: [], results: 'Marking', demo: false }); audit(d, db.settings.name, 'Exam', id, fields.title, 'Created') }
    })
    toast(e ? 'Settings saved' : 'Exam created. Now build the question paper.')
    if (!e) nav(`/exams/${id}?tab=paper`)
  }
  return (
    <form className="grid-2" onSubmit={submit} noValidate>
      <Panel title="Exam details">
        <fieldset className="form plain" disabled={locked}>
          <Field label="Title" required wide error={err.title}>{id => <input id={id} value={f.title} placeholder="Unit Test 2: Electrostatic Potential" onChange={x => setF({ ...f, title: x.target.value })} />}</Field>
          <Field label="Class" required hint="Only your assigned classes.">{id => <ClassSelect id={id} ids={mine} value={f.classId} onChange={v => setF({ ...f, classId: v, subject: subjectsFor(db, v)[0] ?? '' })} />}</Field>
          <Field label="Subject" required>{id => <select id={id} value={f.subject} onChange={x => setF({ ...f, subject: x.target.value })}>{subjectsFor(db, f.classId).map(s => <option key={s}>{s}</option>)}</select>}</Field>
          <Field label="Instructions" wide>{id => <textarea id={id} value={f.instructions} onChange={x => setF({ ...f, instructions: x.target.value })} />}</Field>
        </fieldset>
      </Panel>
      <div className="stack">
        <Panel title="Timing and marks">
          <fieldset className="form plain" disabled={locked}>
            <Field label="Duration (minutes)" required error={err.minutes}>{id => <input id={id} type="number" min={5} value={f.minutes} onChange={x => setF({ ...f, minutes: x.target.value })} />}</Field>
            <Field label="Total marks" required error={err.total} hint="The paper must add up to this.">{id => <input id={id} type="number" min={1} value={f.total} onChange={x => setF({ ...f, total: x.target.value })} />}</Field>
            <Field label="Attempts allowed" required error={err.attempts} hint="The best attempt counts.">{id => <input id={id} type="number" min={1} max={5} value={f.attempts} onChange={x => setF({ ...f, attempts: x.target.value })} />}</Field>
            <div className="field"><span className="strong small">Question order</span><label className="radio"><input type="checkbox" checked={f.shuffle} onChange={x => setF({ ...f, shuffle: x.target.checked })} />Shuffle for each student</label></div>
            <Field label="Opens" required>{id => <span className="row"><input id={id} type="date" value={f.od} onChange={x => setF({ ...f, od: x.target.value })} /><input type="time" aria-label="Opening time" value={f.ot} onChange={x => setF({ ...f, ot: x.target.value })} /></span>}</Field>
            <Field label="Closes" required error={err.window}>{id => <span className="row"><input id={id} type="date" value={f.cd} onChange={x => setF({ ...f, cd: x.target.value })} /><input type="time" aria-label="Closing time" value={f.ct} onChange={x => setF({ ...f, ct: x.target.value })} /></span>}</Field>
          </fieldset>
          {locked ? <p className="muted small row" style={{ gap: 6 }}><Lock size={15} aria-hidden />{e!.attempts.length ? 'Settings are locked because students have attempted this exam.' : 'Unpublish to change settings.'}</p>
            : <div className="form-actions"><Btn kind="primary" type="submit" icon={Save}>{e ? 'Save settings' : 'Create exam'}</Btn></div>}
        </Panel>
      </div>
    </form>
  )
}

function Paper({ e }: { e: Exam }) {
  const { update, toast } = useStore()
  const [adding, setAdding] = useState(false)
  const locked = e.published || e.attempts.length > 0
  const total = paperTotal(e)
  const edit = (fn: (x: Exam) => void) => update(d => { const x = d.exams.find(y => y.id === e.id); if (x) fn(x) })
  return (
    <div className="grid-2">
      <Panel title={`Question paper (${plural(e.questions.length, 'question')})`} action={!locked && <Btn small kind="primary" icon={Plus} onClick={() => setAdding(true)}>Add from bank</Btn>}>
        {locked && <p className="notice" style={{ margin: 0 }}><Lock size={18} aria-hidden /><span>{e.attempts.length ? 'The paper is locked because students have attempted it.' : 'Unpublish the exam to change the paper.'}</span></p>}
        {e.questions.length ? <ol className="paper">{e.questions.map((x, i) => (
          <li key={x.qid} className="q">
            <div className="row between wrap"><span className="row wrap" style={{ gap: 6 }}><strong>Q{i + 1}</strong><Badge tone="accent">{QTYPE_LABEL[x.q.type]}</Badge><Badge>{x.q.difficulty}</Badge>{x.q.review !== 'Approved' && <Badge tone="warn">Not approved</Badge>}</span>
              <span className="row" style={{ gap: 4 }}>
                <label className="row small" style={{ gap: 6 }}>Marks<input className="mark-input" type="number" min={0.5} step={0.5} disabled={locked} value={x.marks} onChange={ev => { const v = Number(ev.target.value); if (v > 0) edit(y => { y.questions[i].marks = v }) }} /></label>
                {!locked && <><Reorder label={`question ${i + 1}`} first={i === 0} last={i === e.questions.length - 1} onUp={() => edit(y => { y.questions = move(y.questions, i, -1) })} onDown={() => edit(y => { y.questions = move(y.questions, i, 1) })} />
                  <button type="button" className="icon-btn" aria-label={`Remove question ${i + 1}`} onClick={() => edit(y => { y.questions.splice(i, 1) })}><Trash2 size={16} /></button></>}
              </span></div>
            <QuestionBody q={x.q} compact />
          </li>
        ))}</ol> : <Empty icon={FileCheck2} title="The paper is empty" text="Add approved questions from the bank, one by one or a whole pool at a time." action={!locked && <Btn kind="primary" icon={Plus} onClick={() => setAdding(true)}>Add from bank</Btn>} />}
      </Panel>
      <div className="stack">
        <Panel title="Paper summary">
          <div className={`total-check ${total === e.totalMarks ? 'ok' : 'off'}`}><b>{total}</b><span>of {e.totalMarks} marks</span></div>
          <p className="small muted">{total === e.totalMarks ? 'The paper matches the exam total.' : total < e.totalMarks ? `Add ${e.totalMarks - total} more marks, or lower the total in Settings.` : `Remove ${total - e.totalMarks} marks, or raise the total in Settings.`}</p>
          <table><tbody>{(['MCQ', 'MSQ', 'TF', 'Fill', 'Short', 'Long'] as const).map(t => { const l = e.questions.filter(x => x.q.type === t); return l.length ? <tr key={t}><td>{QTYPE_LABEL[t]}</td><td className="r num">{l.length}</td><td className="r num">{sum(l.map(x => x.marks))} marks</td></tr> : null })}</tbody></table>
          <p className="small muted">Objective questions are marked automatically. Short and long answers are marked by you.</p>
        </Panel>
        <Tip title="Exams keep their own copy">Questions are copied into the paper when added, so later edits in the bank don't change an exam students have taken.</Tip>
      </div>
      {adding && <AddQuestions e={e} onClose={() => setAdding(false)} onAdd={qs => { edit(y => { y.questions.push(...qs) }); toast(`${plural(qs.length, 'question')} added`); setAdding(false) }} />}
    </div>
  )
}

function AddQuestions({ e, onClose, onAdd }: { e: Exam; onClose: () => void; onAdd: (q: ExamQ[]) => void }) {
  const db = useDB()
  const level = e.classId.split('-')[0]
  const [q, setQ] = useState(''), [type, setType] = useState('All'), [chapter, setChapter] = useState('All'), [diff, setDiff] = useState('All')
  const [pick, setPick] = useState<string[]>([])
  const used = new Set(e.questions.map(x => x.qid))
  const pool = db.questions.filter(x => x.review === 'Approved' && x.subject === e.subject && x.level === level && !used.has(x.id))
  const list = pool.filter(x => (type === 'All' || x.type === type) && (chapter === 'All' || x.chapter === chapter) && (diff === 'All' || x.difficulty === diff) && `${x.text} ${x.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const toQ = (ids: string[]) => ids.map(id => { const x = db.questions.find(y => y.id === id)!; return { qid: x.id, marks: x.marks, q: structuredClone(x) } })
  const pickedMarks = sum(toQ(pick).map(x => x.marks))
  return (
    <Modal title="Add questions from the bank" onClose={onClose} wide>
      <p className="muted small">Approved Class {level} {e.subject} questions not already in this paper. {db.questions.filter(x => x.review !== 'Approved' && x.level === level).length} unapproved questions are hidden.</p>
      <div className="filters">
        <div className="search"><Search size={17} aria-hidden /><input type="search" aria-label="Search" placeholder="Search" value={q} onChange={x => setQ(x.target.value)} /></div>
        <select aria-label="Type" value={type} onChange={x => setType(x.target.value)}><option value="All">All types</option>{Object.entries(QTYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Chapter" value={chapter} onChange={x => setChapter(x.target.value)}><option value="All">All chapters</option>{[...new Set(pool.map(x => x.chapter))].map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Difficulty" value={diff} onChange={x => setDiff(x.target.value)}><option value="All">Any difficulty</option>{['Easy', 'Medium', 'Hard'].map(c => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="row wrap" style={{ gap: 6 }}><span className="small muted">Add a whole pool:</span>{db.pools.map(p => { const ids = pool.filter(x => x.pools.includes(p.id)).map(x => x.id); return <Btn key={p.id} small disabled={!ids.length} onClick={() => onAdd(toQ(ids))}>{p.name} ({ids.length})</Btn> })}</div>
      <ul className="list pick-list">{list.map(x => (
        <li key={x.id}><label className="item" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={pick.includes(x.id)} onChange={ev => setPick(p => ev.target.checked ? [...p, x.id] : p.filter(y => y !== x.id))} style={{ marginTop: 4 }} />
          <span className="body"><strong>{x.text}</strong><span className="meta small"><Badge tone="accent">{QTYPE_LABEL[x.type]}</Badge><span>{x.chapter}</span><span>{x.difficulty}</span><span className="strong">{x.marks} {x.marks === 1 ? 'mark' : 'marks'}</span></span></span>
        </label></li>
      ))}</ul>
      {!list.length && <p className="muted">No approved questions match. Approve questions in the Question Bank first.</p>}
      <div className="form-actions"><span className="muted small" style={{ marginRight: 'auto', alignSelf: 'center' }}>{pick.length} selected, {pickedMarks} marks</span><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" disabled={!pick.length} onClick={() => onAdd(toQ(pick))}>Add {pick.length || ''}</Btn></div>
    </Modal>
  )
}

/* ---------- attempts ---------- */
function Attempts({ e }: { e: Exam }) {
  const db = useDB()
  const [filter, setFilter] = useState<'all' | 'todo' | 'regrade'>('all')
  const name = (id: string) => db.students.find(s => s.id === id)
  const rows = e.attempts.filter(a => filter === 'all' || (filter === 'todo' ? unmarked(a) > 0 : a.regrade?.status === 'Open')).sort((a, b) => unmarked(b) - unmarked(a) || (name(a.studentId)?.roll ?? 0) - (name(b.studentId)?.roll ?? 0))
  const missing = inClass(db, e.classId).filter(s => !e.attempts.some(a => a.studentId === s.id))
  if (!e.attempts.length) return <Panel><Empty icon={ClipboardCheck} title="No attempts yet" text={e.published ? `Attempts appear here once the exam opens on ${fmtStamp(e.opens)}.` : 'Publish the exam so students can attempt it.'} /></Panel>
  return (
    <div className="stack">
      {e.demo && <p className="notice" role="note"><span>These attempts are <strong>simulated demo data</strong>: answers were generated from each student's sample scores. Objective questions were marked automatically.</span></p>}
      <div className="facts">
        <div><b>{e.attempts.length}</b><span>Attempts</span></div>
        <div><b>{e.attempts.filter(a => !unmarked(a)).length}</b><span>Fully marked</span></div>
        <div><b>{examUnmarked(e)}</b><span>Answers to mark</span></div>
        <div><b>{e.attempts.filter(a => a.regrade?.status === 'Open').length}</b><span>Open regrade requests</span></div>
      </div>
      <Panel flush title="Student attempts" action={<div className="seg" role="group" aria-label="Show"><button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button><button type="button" aria-pressed={filter === 'todo'} onClick={() => setFilter('todo')}>Needs marking</button><button type="button" aria-pressed={filter === 'regrade'} onClick={() => setFilter('regrade')}>Regrade</button></div>}>
        <div className="scroll"><table>
          <thead><tr><th>Roll</th><th>Student</th><th>Attempt</th><th>Submitted</th><th className="r">Score</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map(a => { const s = name(a.studentId); const left = unmarked(a); return (
            <tr key={a.id}><td className="num muted">{s?.roll}</td><td className="strong" style={{ whiteSpace: 'nowrap' }}>{s?.name ?? 'Unknown'}</td><td className="num">{a.no} of {e.attemptsAllowed}</td><td className="small muted" style={{ whiteSpace: 'nowrap' }}>{fmtStamp(a.submittedAt)}</td>
              <td className="r num strong">{attemptScore(a)}/{e.totalMarks}</td>
              <td><span className="row wrap" style={{ gap: 4 }}>{left ? <Badge tone="warn">{left} to mark</Badge> : <Badge tone="good">Marked</Badge>}{a.regrade?.status === 'Open' && <Badge tone="bad">Regrade</Badge>}</span></td>
              <td className="r"><Btn small to={`/exams/${e.id}/attempts/${a.id}`}>{left ? 'Mark' : 'Review'}</Btn></td></tr>) })}</tbody>
        </table></div>
      </Panel>
      {missing.length > 0 && <Panel title={`Not attempted (${missing.length})`}><p>{missing.map(s => s.name).join(', ')}</p></Panel>}
    </div>
  )
}

/** Keyed by attempt so Previous / Next start with that attempt's own marks. */
export function MarkAttempt() { const { aid = '' } = useParams(); return <Marker key={aid} /> }
function Marker() {
  const { id = '', aid = '' } = useParams()
  const { db, update, toast } = useStore()
  const nav = useNavigate()
  const e = db.exams.find(x => x.id === id)
  const a = e?.attempts.find(x => x.id === aid)
  const [scores, setScores] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(a?.scores ?? {}).map(([k, v]) => [k, v === null ? '' : String(v)])))
  const [fb, setFb] = useState<Record<string, string>>(a?.feedback ?? {})
  const [overall, setOverall] = useState(a?.overall ?? '')
  const [err, setErr] = useState('')
  const [reply, setReply] = useState(a?.regrade?.response ?? '')
  if (!e || !a) return <Page title="Attempt not found" back={`/exams/${id}`}><Empty icon={ClipboardCheck} title="This attempt does not exist" text="It may have been removed." /></Page>
  const s = db.students.find(x => x.id === a.studentId)
  const order = e.attempts
  const i = order.findIndex(x => x.id === a.id)
  const nextTodo = order.find((x, j) => j > i && unmarked(x)) ?? order.find(x => x.id !== a.id && unmarked(x))
  const me = db.settings.name
  const commit = (then?: string, regrade?: 'Accepted' | 'Declined') => {
    const parsed: Record<string, number | null> = {}
    for (const x of e.questions) {
      const raw = (scores[x.qid] ?? '').trim()
      if (raw === '') { parsed[x.qid] = null; continue }
      const v = Number(raw)
      if (!(v >= 0 && v <= x.marks)) { setErr(`Q${e.questions.indexOf(x) + 1}: marks must be between 0 and ${x.marks}.`); return }
      parsed[x.qid] = v
    }
    if (regrade === 'Declined' && !reply.trim()) { setErr('Explain to the student why the mark stays the same.'); return }
    setErr('')
    update(d => {
      const ex = d.exams.find(y => y.id === e.id), at = ex?.attempts.find(y => y.id === a.id)
      if (!ex || !at) return
      const changed = Object.keys(parsed).some(k => parsed[k] !== at.scores[k])
      at.scores = parsed; at.feedback = fb; at.overall = overall.trim()
      if (regrade && at.regrade) { at.regrade.status = regrade; at.regrade.response = reply.trim() || 'Mark reviewed and updated.'; audit(d, me, 'Exam', ex.id, ex.title, `Regrade ${regrade.toLowerCase()} for ${s?.name ?? 'student'}`, at.regrade.response) }
      if (changed && ex.results === 'Approved') ex.results = 'Ready for approval'
      if (changed && ex.results === 'Released') audit(d, me, 'Exam', ex.id, ex.title, `Released result changed for ${s?.name ?? 'student'}`, `New score ${attemptScore(at)}/${ex.totalMarks}`)
      syncResults(ex)
    })
    toast(regrade ? `Regrade ${regrade.toLowerCase()}` : 'Marks saved')
    if (then) nav(then)
  }
  return (
    <Page title={`Marking: ${s?.name ?? 'Student'}`} back={`/exams/${e.id}?tab=attempts`} sub={<span className="row wrap" style={{ gap: 8 }}><span>{e.title}</span><ClassTag id={e.classId} /><span className="muted small">Attempt {a.no}, submitted {fmtStamp(a.submittedAt)}</span>{e.demo && <Demo>Demo attempt</Demo>}</span>}
      actions={<>
        <Btn icon={ArrowLeft} disabled={i <= 0} onClick={() => nav(`/exams/${e.id}/attempts/${order[i - 1].id}`)}>Previous</Btn>
        <Btn icon={ArrowRight} disabled={i >= order.length - 1} onClick={() => nav(`/exams/${e.id}/attempts/${order[i + 1].id}`)}>Next</Btn>
      </>}>
      {a.regrade && <Panel title="Regrade request" className={a.regrade.status === 'Open' ? 'panel-warn' : ''}>
        <p><strong>Q{e.questions.findIndex(x => x.qid === a.regrade!.qid) + 1}</strong>: “{a.regrade.reason}” <span className="muted small">({fmtStamp(a.regrade.at)})</span></p>
        {a.regrade.status === 'Open' ? <>
          <Field label="Response to the student">{id => <textarea id={id} value={reply} onChange={x => setReply(x.target.value)} placeholder="Explain your decision" />}</Field>
          <p className="small muted">To accept, change the question's marks below, then choose Accept.</p>
          <div className="row wrap"><Btn onClick={() => commit(undefined, 'Declined')}>Decline, keep mark</Btn><Btn kind="primary" onClick={() => commit(undefined, 'Accepted')}>Accept with new marks</Btn></div>
        </> : <p className="small"><Badge tone={a.regrade.status === 'Accepted' ? 'good' : 'neutral'}>{a.regrade.status}</Badge> {a.regrade.response}</p>}
      </Panel>}
      <div className="stack">{e.questions.map((x, n) => {
        const ans = a.answers[x.qid], auto = isObjective(x.q.type), sc = a.scores[x.qid]
        return (
          <section key={x.qid} className={`panel mark-q ${a.regrade?.qid === x.qid ? 'panel-warn' : ''}`}>
            <div className="row between wrap"><span className="row wrap" style={{ gap: 6 }}><strong>Q{n + 1}</strong><Badge tone="accent">{QTYPE_LABEL[x.q.type]}</Badge><span className="muted small">{x.marks} {x.marks === 1 ? 'mark' : 'marks'}</span></span>
              {auto ? <Badge tone={sc === x.marks ? 'good' : 'bad'}>Auto-marked: {sc}/{x.marks}</Badge> : sc === null ? <Badge tone="warn">Needs marking</Badge> : <Badge tone="good">Marked</Badge>}</div>
            <p className="strong">{x.q.text}</p>
            <div className="answer-grid">
              <div><span className="muted small">Student's answer</span><p className="answer">{answerText(x.q, ans)}</p></div>
              <div><span className="muted small">{auto ? 'Answer key' : 'Model answer'}</span><p className="answer key-ans">{keyText(x.q)}</p>{x.q.explanation && <p className="small muted">{x.q.explanation}</p>}</div>
            </div>
            <div className="row wrap" style={{ alignItems: 'flex-end' }}>
              <label className="field" style={{ width: 130 }}><span className="small strong">Marks (0 to {x.marks})</span><input type="number" min={0} max={x.marks} step={0.5} value={scores[x.qid] ?? ''} aria-label={`Marks for question ${n + 1}`} onChange={v => setScores({ ...scores, [x.qid]: v.target.value })} /></label>
              <label className="field grow"><span className="small strong">Feedback</span><input value={fb[x.qid] ?? ''} placeholder={auto ? 'Optional' : 'What was good, what was missing'} onChange={v => setFb({ ...fb, [x.qid]: v.target.value })} /></label>
            </div>
            {auto && <p className="small muted">Marked automatically against the key. You can override if needed.</p>}
          </section>
        )
      })}</div>
      <Panel title="Overall feedback">
        <textarea aria-label="Overall feedback" value={overall} onChange={v => setOverall(v.target.value)} placeholder="A sentence or two the student will see with the result" />
        {err && <p className="err" role="alert">{err}</p>}
        <div className="savebar" style={{ position: 'static', boxShadow: 'none' }}>
          <span className="tally"><span><b>{sum(Object.values(scores).map(v => Number(v) || 0))}</b>/ {e.totalMarks} marks</span><span className="muted">{Object.values(scores).filter(v => v === '').length} left to mark</span></span>
          <span className="row wrap"><Btn icon={Save} onClick={() => commit()}>Save</Btn><Btn kind="primary" icon={ArrowRight} onClick={() => commit(nextTodo ? `/exams/${e.id}/attempts/${nextTodo.id}` : `/exams/${e.id}?tab=results`)}>{nextTodo ? 'Save and next to mark' : 'Save and see results'}</Btn></span>
        </div>
      </Panel>
    </Page>
  )
}

/* ---------- results ---------- */
function Results({ e }: { e: Exam }) {
  const { db, run, toast } = useStore()
  const [released, setDone] = useState(false)
  const sm = summary(e)
  const stats = questionStats(e)
  const left = examUnmarked(e)
  const me = db.settings.name
  if (!e.attempts.length) return <Panel><Empty icon={BadgeCheck} title="No results yet" text="Results appear here once students attempt the exam." /></Panel>
  const step = (to: 'Approved' | 'Released') => toast(run(d => {
    const x = d.exams.find(y => y.id === e.id); if (!x) return 'Exam not found.'
    if (examUnmarked(x)) return `Finish marking first: ${examUnmarked(x)} answers left.`
    if (to === 'Released' && x.results !== 'Approved') return 'Approve the results before releasing them.'
    x.results = to
    audit(d, me, 'Exam', x.id, x.title, to === 'Approved' ? 'Results approved' : 'Results released to students', `${bestAttempts(x).length} students, average ${summary(x).average}%`)
    if (to === 'Released') notify(d, 'exam', `Results released: ${x.title}`, `${cls(d, x.classId).name} can now see scores and feedback.`, `/exams/${x.id}?tab=results`)
    return null
  }) ?? done(to))
  const done = (to: 'Approved' | 'Released') => { if (to === 'Released') setDone(true); return to === 'Approved' ? 'Results approved. Release them when you are ready.' : 'Results released to students' }
  return (
    <div className="stack">
      {released && e.results === 'Released' && <Success title="Results released" text={`${cls(db, e.classId).name} students can now see their scores and your feedback. Regrade requests will appear under Attempts & marking.`} action={<Btn small onClick={() => setDone(false)}>Close</Btn>} />}
      <Panel title="Result workflow">
        <ol className="steps">
          {(['Marking', 'Ready for approval', 'Approved', 'Released'] as const).map((s, i, all) => <li key={s} className={all.indexOf(e.results) > i ? 'done' : e.results === s ? 'on' : ''}><span>{i + 1}</span>{s}</li>)}
        </ol>
        <div className="row wrap between">
          <span className="muted">{left ? `${left} answers still need marking.` : e.results === 'Ready for approval' ? 'All answers are marked. Check the analysis, then approve.' : e.results === 'Approved' ? 'Approved. Students see nothing until you release.' : 'Released to students.'}</span>
          <span className="row wrap">
            {left > 0 && <Btn to={`/exams/${e.id}?tab=attempts`}>Go to marking</Btn>}
            {e.results === 'Ready for approval' && <Btn kind="primary" icon={BadgeCheck} onClick={() => step('Approved')}>Approve results</Btn>}
            {e.results === 'Approved' && <Btn kind="primary" icon={Megaphone} onClick={() => step('Released')}>Release to students</Btn>}
          </span>
        </div>
      </Panel>
      <div className="kpis">
        <Kpi icon={ClipboardCheck} value={sm.students} label="Students counted" note="Best attempt each" />
        <Kpi icon={BadgeCheck} value={sm.average === null ? '–' : `${sm.average}%`} label="Average" tone="accent" />
        <Kpi icon={Rocket} value={sm.highest === null ? '–' : `${sm.highest}%`} label="Highest" tone="good" />
        <Kpi icon={FileCheck2} value={sm.passRate === null ? '–' : `${sm.passRate}%`} label="Scored 40% or more" tone={sm.passRate !== null && sm.passRate < 70 ? 'warn' : 'good'} />
      </div>
      <Panel title="Score bands">
        <BandBar label="Score bands" data={[{ label: '75% and above', value: sm.bands[0] }, { label: '50 to 74%', value: sm.bands[1] }, { label: 'Below 50%', value: sm.bands[2] }]} />
        <BandLegend data={[{ label: '75% and above', value: sm.bands[0] }, { label: '50 to 74%', value: sm.bands[1] }, { label: 'Below 50%', value: sm.bands[2] }]} />
        {left > 0 && <p className="small muted">Provisional: unmarked answers count as 0 until marked.</p>}
      </Panel>
      <Panel flush title="Question-wise analysis">
        <div className="scroll"><table>
          <thead><tr><th>Q</th><th>Question</th><th>Type</th><th className="r">Answered</th><th className="r">Average</th><th className="r">Full marks</th><th>Most chosen</th></tr></thead>
          <tbody>{stats.map((x, i) => {
            const top = x.options ? x.options.indexOf(Math.max(...x.options)) : -1
            return <tr key={x.qid}><td className="num strong">Q{i + 1}</td><td style={{ minWidth: 240 }}>{x.q.text.length > 90 ? x.q.text.slice(0, 88) + '…' : x.q.text}<div className="muted small">{x.q.chapter}, {x.marks} marks</div></td><td className="small">{QTYPE_LABEL[x.q.type]}</td><td className="r num">{x.answered}</td>
              <td className="r"><span className="row" style={{ justifyContent: 'flex-end', gap: 8 }}><span className="meter" style={{ width: 70, ['--hue' as string]: x.avgPct !== null && x.avgPct < 50 ? 'var(--gold)' : 'var(--accent)' }}><span style={{ width: `${x.avgPct ?? 0}%` }} /></span><span className="num">{x.avgPct === null ? '–' : `${x.avgPct}%`}</span></span></td>
              <td className="r num">{x.fullPct === null ? '–' : `${x.fullPct}%`}</td>
              <td className="small">{top >= 0 ? <>{x.q.options[top]} {x.q.correct.includes(top) ? <Badge tone="good">correct</Badge> : <Badge tone="warn">distractor</Badge>}</> : <span className="muted">Written answer</span>}</td></tr>
          })}</tbody>
        </table></div>
        <p className="small muted" style={{ padding: '4px 20px 12px' }}>Questions under 50% average are highlighted in gold: worth revisiting in class.</p>
      </Panel>
      <Panel flush title="Student results">
        <div className="scroll"><table>
          <thead><tr><th>Student</th><th className="r">Score</th><th className="r">%</th><th>Feedback</th></tr></thead>
          <tbody>{bestAttempts(e).sort((x, y) => attemptScore(y) - attemptScore(x)).map((a: Attempt) => { const s = db.students.find(x => x.id === a.studentId); return <tr key={a.id}><td className="strong">{s?.name}</td><td className="r num">{attemptScore(a)}/{e.totalMarks}</td><td className="r num">{Math.round((attemptScore(a) / e.totalMarks) * 100)}%</td><td className="small muted">{a.overall || '–'}</td></tr> })}</tbody>
        </table></div>
      </Panel>
    </div>
  )
}
