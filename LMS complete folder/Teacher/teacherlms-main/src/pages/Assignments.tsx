import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, ClipboardList, EllipsisVertical, FileText, Megaphone, Paperclip, Plus, Trash2 } from 'lucide-react'
import type { Assignment, Criterion, Submission } from '../types'
import { type AState, cls, inClass, log, pendingOf, stateOf, uid, useDB, useStore } from '../store'
import { addDays, dueLabel, fmt, today } from '../dates'
import { audit, notify } from '../workflow'
import { Badge, Btn, ClassSelect, ClassTag, Confirm, Demo, Empty, Field, Menu, Modal, Page, Panel, Tabs, TYPE_ICON } from '../ui'

const TONE = { Active: 'good', Upcoming: 'accent', Completed: 'neutral' } as const

export function AssignmentList({ items }: { items: Assignment[] }) {
  const { db, update, toast } = useStore()
  const [del, setDel] = useState<Assignment | null>(null)
  if (!items.length) return <Empty icon={ClipboardList} title="No assignments here" text="Assignments you set will appear here with submissions to review." action={<Btn kind="primary" icon={Plus} to="/assignments?new=1">Create assignment</Btn>} />
  return (
    <>
      <ul className="list">{items.map(a => {
        const st = stateOf(a), n = pendingOf(a), total = inClass(db, a.classId).length
        return (
          <li key={a.id} className="item">
            <span className="ico" data-hue={cls(db, a.classId).hue}><ClipboardList size={19} aria-hidden /></span>
            <div className="body"><Link to={`/assignments/${a.id}`}><strong>{a.title}</strong></Link><span className="meta"><ClassTag id={a.classId} /><span>{st === 'Upcoming' ? `Opens ${fmt(a.opens)}, due ${fmt(a.due)}` : dueLabel(a.due)}</span>{st !== 'Upcoming' && <span className="num">{a.submissions.length} of {total} submitted</span>}</span></div>
            {n > 0 && <Badge tone="warn">{n} to review</Badge>}
            {a.released && <Badge tone="good">Results released</Badge>}
            <Badge tone={TONE[st]}>{st}</Badge>
            <Menu trigger={p => <button type="button" className="icon-btn" aria-label={`Actions for ${a.title}`} {...p}><EllipsisVertical size={18} /></button>} items={[
              { label: 'Open submissions', icon: ClipboardList, to: `/assignments/${a.id}` },
              { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDel(a) },
            ]} />
          </li>
        )
      })}</ul>
      {del && <Confirm title="Delete assignment?" text={`“${del.title}” and its ${del.submissions.length} submissions will be removed.`} action="Delete" onClose={() => setDel(null)} onYes={() => { update(d => { d.assignments = d.assignments.filter(x => x.id !== del.id) }); toast('Assignment deleted') }} />}
    </>
  )
}

export function Assignments() {
  const db = useDB()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'All' | AState>('All')
  const [cl, setCl] = useState('all')
  const scope = db.assignments.filter(a => cl === 'all' || a.classId === cl)
  const list = scope.filter(a => tab === 'All' || stateOf(a) === tab)
  return (
    <Page title="Assignments" actions={<><ClassSelect all value={cl} onChange={setCl} /><Btn kind="primary" icon={Plus} onClick={() => setSp({ new: '1' })}>Create Assignment</Btn></>}>
      <Tabs label="Status" value={tab} onChange={setTab} items={(['All', 'Active', 'Upcoming', 'Completed'] as const).map(t => ({ id: t, label: t, count: t === 'All' ? scope.length : scope.filter(a => stateOf(a) === t).length }))} />
      <Panel flush><AssignmentList items={list} /></Panel>
      {sp.get('new') && <NewAssignment classId={sp.get('class')} onClose={() => setSp({})} />}
    </Page>
  )
}

function NewAssignment({ classId, onClose }: { classId: string | null; onClose: () => void }) {
  const { db, update, toast } = useStore()
  const [f, setF] = useState({ title: '', classId: db.classes.some(c => c.id === classId) ? classId! : db.classes[0].id, opens: today(), due: addDays(today(), 7), max: '10', instructions: '' })
  const [err, setErr] = useState<{ title?: string; due?: string; max?: string; rubric?: string }>({})
  const [rubric, setRubric] = useState<Criterion[]>([])
  const [res, setRes] = useState<string[]>([])
  const rubricTotal = rubric.reduce((n, c) => n + (Number(c.max) || 0), 0)
  const mats = db.materials.filter(m => m.classId === f.classId)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const bad: typeof err = {}
    if (!f.title.trim()) bad.title = 'Enter a title.'
    if (!f.opens || !f.due || f.due < f.opens) bad.due = 'The due date must be on or after the opening date.'
    if (!rubric.length && !(Number(f.max) >= 1 && Number(f.max) <= 200)) bad.max = 'Enter marks between 1 and 200.'
    if (rubric.length && rubric.some(c => !c.name.trim() || !(c.max >= 1))) bad.rubric = 'Every rubric criterion needs a name and at least 1 mark.'
    else if (rubric.length && rubricTotal > 200) bad.rubric = 'The rubric adds up to more than 200 marks.'
    setErr(bad)
    if (Object.keys(bad).length) return
    update(d => {
      d.assignments.unshift({ id: uid(), title: f.title.trim(), classId: f.classId, opens: f.opens, due: f.due, maxMark: rubric.length ? rubricTotal : Number(f.max), instructions: f.instructions.trim(), submissions: [], rubric: rubric.length ? rubric.map(c => ({ ...c, name: c.name.trim() })) : undefined, resources: res.filter(id => mats.some(m => m.id === id)), released: false })
      log(d, f.classId, 'assignment', `New assignment: ${f.title.trim()}`)
    })
    toast(`Assignment set for ${cls(db, f.classId).name}`)
    onClose()
  }
  return (
    <Modal title="Create assignment" onClose={onClose} wide>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Title" required wide error={err.title}>{id => <input id={id} value={f.title} placeholder="Homework - Gauss’s Law" onChange={e => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label="Class" required>{id => <ClassSelect id={id} value={f.classId} onChange={v => { setF({ ...f, classId: v }); setRes([]) }} />}</Field>
        <Field label="Total marks" required error={err.max} hint={rubric.length ? 'Set by the rubric.' : undefined}>{id => <input id={id} type="number" min={1} max={200} disabled={rubric.length > 0} value={rubric.length ? rubricTotal : f.max} onChange={e => setF({ ...f, max: e.target.value })} />}</Field>
        <Field label="Opens" required>{id => <input id={id} type="date" value={f.opens} onChange={e => setF({ ...f, opens: e.target.value })} />}</Field>
        <Field label="Due" required error={err.due}>{id => <input id={id} type="date" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} />}</Field>
        <Field label="Instructions" wide>{id => <textarea id={id} value={f.instructions} onChange={e => setF({ ...f, instructions: e.target.value })} />}</Field>
        <div className="field wide"><span className="strong small">Learning resources to attach</span>
          {mats.length ? <div className="checks">{mats.map(m => { const I = TYPE_ICON[m.type]; return <label key={m.id} className="radio"><input type="checkbox" checked={res.includes(m.id)} onChange={e => setRes(r => e.target.checked ? [...r, m.id] : r.filter(x => x !== m.id))} /><I size={15} aria-hidden />{m.title}</label> })}</div> : <p className="hint">No library materials for this class yet.</p>}
        </div>
        <div className="field wide"><span className="strong small">Rubric (optional)</span>
          {rubric.map((c, i) => <div key={c.id} className="row" style={{ gap: 8 }}><input className="grow" aria-label={`Criterion ${i + 1}`} placeholder="Criterion, e.g. Method and working" value={c.name} onChange={e => setRubric(r => r.map(x => x.id === c.id ? { ...x, name: e.target.value } : x))} /><input className="mark-input" type="number" min={1} aria-label={`Marks for criterion ${i + 1}`} value={c.max} onChange={e => setRubric(r => r.map(x => x.id === c.id ? { ...x, max: Number(e.target.value) } : x))} /><button type="button" className="icon-btn" aria-label={`Remove criterion ${i + 1}`} onClick={() => setRubric(r => r.filter(x => x.id !== c.id))}><Trash2 size={15} /></button></div>)}
          <div className="row wrap"><Btn small icon={Plus} onClick={() => setRubric(r => [...r, { id: uid(), name: '', max: 5 }])}>Add criterion</Btn>{rubric.length > 0 && <span className="small muted">Total {rubricTotal} marks</span>}</div>
          {err.rubric && <p className="err" role="alert">{err.rubric}</p>}
        </div>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">Create assignment</Btn></div>
      </form>
    </Modal>
  )
}

export function AssignmentDetail() {
  const { id } = useParams()
  const { db, update, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const [release, setRelease] = useState(false)
  const a = db.assignments.find(x => x.id === id)
  if (!a) return <Page title="Assignment not found" back="/assignments"><Empty icon={ClipboardList} title="This assignment does not exist" text="It may have been deleted." action={<Btn to="/assignments">All assignments</Btn>} /></Page>
  const list = inClass(db, a.classId)
  const rows = a.submissions.map(x => ({ x, s: list.find(s => s.id === x.studentId) })).filter(r => r.s).sort((p, q) => Number(p.x.mark !== null) - Number(q.x.mark !== null) || p.s!.roll - q.s!.roll)
  const missing = list.filter(s => !a.submissions.some(x => x.studentId === s.id))
  const graded = a.submissions.filter(x => x.mark !== null)
  const avg = graded.length ? (graded.reduce((n, x) => n + x.mark!, 0) / graded.length).toFixed(1) : '–'
  const setMark = (sid: string, v: string) => {
    if (v !== '' && !(Number(v) >= 0 && Number(v) <= a.maxMark)) { toast(`Marks must be between 0 and ${a.maxMark}`); return false }
    const cur = a.submissions.find(y => y.studentId === sid)?.mark ?? null
    const next = v === '' ? null : Number(v)
    if (cur === next) return true
    update(d => { const x = d.assignments.find(y => y.id === a.id)?.submissions.find(y => y.studentId === sid); if (x) x.mark = next })
    return true
  }
  const reviewing = rows.find(r => r.x.studentId === sp.get('review'))
  const doRelease = () => { update(d => { const x = d.assignments.find(y => y.id === a.id); if (!x) return; x.released = true; audit(d, db.settings.name, 'Assignment', x.id, x.title, 'Results released', `${graded.length} graded, ${pendingOf(x)} still to review`); notify(d, 'submission', `Results released: ${x.title}`, `${cls(d, x.classId).name} can see marks and feedback.`, `/assignments/${x.id}`) }); toast('Results released to students') }
  const files = (a.resources ?? []).map(r => db.materials.find(m => m.id === r)).filter(m => m !== undefined)
  return (
    <Page title={a.title} back="/assignments" sub={<span className="meta row wrap"><ClassTag id={a.classId} /><span>{dueLabel(a.due)}</span><Badge tone={TONE[stateOf(a)]}>{stateOf(a)}</Badge>{a.released && <Badge tone="good">Results released</Badge>}</span>}
      actions={!a.released && graded.length > 0 && <Btn kind="primary" icon={Megaphone} onClick={() => setRelease(true)}>Release results</Btn>}>
      {a.instructions && <p style={{ maxWidth: '65ch' }}>{a.instructions}</p>}
      {(files.length > 0 || a.rubric?.length) && <div className="grid-even">
        {files.length > 0 && <Panel title="Attached resources"><ul className="stack" style={{ gap: 6 }}>{files.map(m => { const I = TYPE_ICON[m.type]; return <li key={m.id} className="row small" style={{ gap: 8 }}><Paperclip size={14} aria-hidden /><I size={15} aria-hidden /><span className="strong">{m.title}</span><span className="muted">{m.type}</span></li> })}</ul></Panel>}
        {a.rubric?.length ? <Panel title="Rubric"><table><tbody>{a.rubric.map(c => <tr key={c.id}><td>{c.name}{c.hint && <div className="muted small">{c.hint}</div>}</td><td className="r num">{c.max}</td></tr>)}<tr><td className="strong">Total</td><td className="r num strong">{a.maxMark}</td></tr></tbody></table></Panel> : null}
      </div>}
      <div className="facts">
        <div><b>{a.submissions.length}/{list.length}</b><span>Submitted</span></div>
        <div><b>{pendingOf(a)}</b><span>To review</span></div>
        <div><b>{avg}</b><span>Average, out of {a.maxMark}</span></div>
        <div><b>{missing.length}</b><span>Not submitted</span></div>
      </div>
      <div className="grid-2">
        <Panel flush title="Submissions">
          {rows.length ? <div className="scroll"><table>
            <thead><tr><th>Roll</th><th>Student</th><th>Submitted</th><th className="r">Marks out of {a.maxMark}</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map(({ x, s }) => (
              <tr key={x.studentId}><td className="num muted">{s!.roll}</td><td className="strong" style={{ whiteSpace: 'nowrap' }}>{s!.name}{x.file && <div className="muted small clip" style={{ maxWidth: 220, fontWeight: 400 }}><FileText size={12} aria-hidden /> {x.file}</div>}</td><td className="muted small" style={{ whiteSpace: 'nowrap' }}>{x.at}</td>
                <td className="r">{a.rubric?.length ? <span className="num strong">{x.mark ?? '–'}</span> : <input className="mark-input" type="number" min={0} max={a.maxMark} step="0.5" aria-label={`Marks for ${s!.name}`} key={String(x.mark)} defaultValue={x.mark ?? ''} onBlur={e => { if (!setMark(x.studentId, e.target.value)) e.target.value = String(x.mark ?? '') }} onKeyDown={e => { if (e.key === 'Enter') { const all = [...document.querySelectorAll<HTMLInputElement>('.mark-input')]; const next = all[all.indexOf(e.currentTarget) + 1]; if (next) next.focus(); else e.currentTarget.blur() } }} />}</td>
                <td>{x.mark === null ? <Badge tone="warn">To review</Badge> : <Badge tone="good">Graded</Badge>}</td>
                <td className="r"><Btn small onClick={() => setSp({ review: x.studentId })}>{x.mark === null ? 'Review' : 'Open'}</Btn></td></tr>
            ))}</tbody>
          </table></div> : <Empty icon={ClipboardList} title="No submissions yet" text={stateOf(a) === 'Upcoming' ? `Students can submit from ${fmt(a.opens)}.` : 'Work will appear here as students submit it.'} />}
        </Panel>
        {stateOf(a) !== 'Upcoming' && <Panel title={`Not submitted (${missing.length})`}>
          {missing.length ? <><p>{missing.map(s => s.name).join(', ')}</p><div><Btn small to={`/messages?new=1&to=${a.classId}&text=${encodeURIComponent(`Reminder: “${a.title}” is due ${fmt(a.due)}. Please submit your work.`)}`}>Send reminder to class</Btn></div></> : <p className="muted">Everyone has submitted.</p>}
        </Panel>}
      </div>
      {reviewing && <ReviewSubmission key={reviewing.x.studentId} a={a} x={reviewing.x} name={reviewing.s!.name} next={rows[rows.indexOf(reviewing) + 1]?.x.studentId} onGo={sid => setSp(sid ? { review: sid } : {})} />}
      {release && <Confirm title="Release results?" text={`${graded.length} graded ${graded.length === 1 ? 'result' : 'results'} and feedback become visible to ${cls(db, a.classId).name} students.${pendingOf(a) ? ` ${pendingOf(a)} ungraded submissions will be released when you grade them.` : ''}`} action="Release" onClose={() => setRelease(false)} onYes={doRelease} />}
    </Page>
  )
}

/** Review one submission: the uploaded file, rubric or single mark, and written feedback. */
function ReviewSubmission({ a, x, name, next, onGo }: { a: Assignment; x: Submission; name: string; next?: string; onGo: (sid: string | null) => void }) {
  const { update, toast } = useStore()
  const [rub, setRub] = useState<Record<string, string>>(() => Object.fromEntries((a.rubric ?? []).map(c => [c.id, x.rubric?.[c.id] !== undefined ? String(x.rubric[c.id]) : ''])))
  const [mark, setMark] = useState(x.mark === null ? '' : String(x.mark))
  const [fb, setFb] = useState(x.feedback ?? '')
  const [err, setErr] = useState('')
  const total = a.rubric?.length ? a.rubric.reduce((n, c) => n + (Number(rub[c.id]) || 0), 0) : Number(mark)
  const save = (go: string | null) => {
    let value: number | null = null, scores: Record<string, number> | undefined
    if (a.rubric?.length) {
      const filled = a.rubric.filter(c => rub[c.id] !== '')
      for (const c of filled) if (!(Number(rub[c.id]) >= 0 && Number(rub[c.id]) <= c.max)) return setErr(`${c.name}: marks must be between 0 and ${c.max}.`)
      if (filled.length && filled.length < a.rubric.length) return setErr('Score every rubric criterion, or leave them all empty.')
      if (filled.length) { scores = Object.fromEntries(a.rubric.map(c => [c.id, Number(rub[c.id])])); value = total }
    } else if (mark !== '') {
      if (!(Number(mark) >= 0 && Number(mark) <= a.maxMark)) return setErr(`Marks must be between 0 and ${a.maxMark}.`)
      value = Number(mark)
    }
    setErr('')
    update(d => { const s = d.assignments.find(y => y.id === a.id)?.submissions.find(y => y.studentId === x.studentId); if (s) { s.mark = value; s.rubric = scores; s.feedback = fb.trim() || undefined } })
    toast(value === null ? 'Feedback saved' : `Saved: ${value}/${a.maxMark}`)
    onGo(go)
  }
  return (
    <Modal title={`Review: ${name}`} onClose={() => onGo(null)} wide>
      <div className="file-preview">
        <FileText size={30} aria-hidden />
        <div className="grow"><strong>{x.file ?? 'No file attached'}</strong><div className="muted small">Submitted {x.at}</div></div>
        <Demo title="Files are not stored by this front end. Opening them needs the LMS file service.">File preview not connected</Demo>
      </div>
      {a.rubric?.length ? <table><thead><tr><th>Criterion</th><th className="r">Marks</th></tr></thead><tbody>
        {a.rubric.map(c => <tr key={c.id}><td>{c.name}{c.hint && <div className="muted small">{c.hint}</div>}</td><td className="r"><input className="mark-input" type="number" min={0} max={c.max} step={0.5} aria-label={`${c.name}, out of ${c.max}`} value={rub[c.id]} onChange={e => setRub({ ...rub, [c.id]: e.target.value })} /> <span className="muted small">/ {c.max}</span></td></tr>)}
        <tr><td className="strong">Total</td><td className="r num strong">{total} / {a.maxMark}</td></tr>
      </tbody></table> : <Field label={`Marks out of ${a.maxMark}`}>{id => <input id={id} type="number" min={0} max={a.maxMark} step={0.5} value={mark} onChange={e => setMark(e.target.value)} />}</Field>}
      <Field label="Feedback to the student">{id => <textarea id={id} value={fb} placeholder="What was done well, and one thing to improve" onChange={e => setFb(e.target.value)} />}</Field>
      {err && <p className="err" role="alert">{err}</p>}
      {a.released && <p className="small muted">Results are released, so changes are visible to the student straight away.</p>}
      <div className="form-actions"><Btn onClick={() => onGo(null)}>Cancel</Btn><Btn onClick={() => save(null)}>Save</Btn>{next && <Btn kind="primary" icon={ArrowRight} onClick={() => save(next)}>Save and next</Btn>}</div>
    </Modal>
  )
}
