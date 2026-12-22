import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookCheck, Check, CircleAlert, FileText, Flag, ListPlus, ShieldAlert, Sparkles, Trash2, Wand2, X } from 'lucide-react'
import type { AIDraft, AIInteraction, AIKind, AIReview, AISettings } from '../types'
import { cls, uid, useStore } from '../store'
import { fmtStamp, stamp } from '../dates'
import { AI_DEMO_NOTE, explanation, ground, lessonPlan, questions, resources } from '../ai'
import { audit, learnerContent, notify } from '../workflow'
import { QTYPE_LABEL } from '../marking'
import { plural } from '../util'
import { Badge, Btn, ClassTag, Demo, Empty, Field, Mascot, Modal, Page, Panel, Rich, Tabs, type Tone } from '../ui'
import { QuestionBody } from './QuestionBank'

type Tab = 'assistant' | 'drafts' | 'review' | 'settings'
const KINDS: { id: AIKind; label: string; text: string }[] = [
  { id: 'Lesson plan', label: 'Lesson plan', text: 'A timed plan grounded in a chapter of an approved course.' },
  { id: 'Questions', label: 'Question drafts', text: 'Draft questions that go to the Question Bank for review.' },
  { id: 'Explanation', label: 'Explanation', text: 'A student-friendly explanation from approved materials.' },
  { id: 'Resources', label: 'Resource ideas', text: 'Library items and ideas that fit a chapter.' },
]
const REVIEW_TONE: Record<AIReview, Tone> = { 'Needs review': 'warn', Approved: 'good', Escalated: 'bad', Resolved: 'neutral' }

export default function AI() {
  const { db } = useStore()
  const [sp, setSp] = useSearchParams()
  const tab: Tab = (['assistant', 'drafts', 'review', 'settings'] as const).find(t => t === sp.get('tab')) ?? 'assistant'
  const pending = db.aiLog.filter(x => x.status === 'Needs review' || x.status === 'Escalated').length
  return (
    <Page title="AI Teacher Assistant" sub="You decide when AI is used. Nothing it drafts reaches students until you review and approve it.">
      <section className="ai-hero">
        <Mascot size={118} />
        <div>
          <h2>Draft faster, stay in control</h2>
          <p className="muted">Lesson plans, question drafts and explanations are grounded in the <strong>approved</strong> version of your courses. Every draft stays a draft until you approve it.</p>
          <p className="small row wrap" style={{ gap: 6, marginTop: 8 }}><Demo>Demo AI</Demo><span className="muted">{AI_DEMO_NOTE}</span></p>
        </div>
      </section>
      <Tabs label="Assistant sections" value={tab} onChange={t => setSp(t === 'assistant' ? {} : { tab: t })} items={[
        { id: 'assistant', label: 'Assistant' },
        { id: 'drafts', label: 'Drafts', count: db.aiDrafts.filter(d => d.status === 'Draft').length },
        { id: 'review', label: 'Student AI review', count: pending },
        { id: 'settings', label: 'Usage settings' },
      ]} />
      {tab === 'assistant' && (db.ai.enabled ? <Assistant /> : <Panel><Empty icon={Sparkles} title="The AI assistant is switched off" text="Turn it on in Usage settings when you want to use it." action={<Btn onClick={() => setSp({ tab: 'settings' })}>Usage settings</Btn>} /></Panel>)}
      {tab === 'drafts' && <Drafts />}
      {tab === 'review' && <Review />}
      {tab === 'settings' && <SettingsPanel />}
    </Page>
  )
}

function Assistant() {
  const { db, update, toast } = useStore()
  const approved = db.courses.filter(c => c.liveVersion !== null)
  const [kind, setKind] = useState<AIKind>('Lesson plan')
  const [courseId, setCourseId] = useState(approved[0]?.id ?? '')
  const course = db.courses.find(c => c.id === courseId)
  const chapters = course ? learnerContent(course)?.chapters ?? [] : []
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? '')
  const [text, setText] = useState('')
  const [minutes, setMinutes] = useState('45')
  const [n, setN] = useState('3')
  const [level, setLevel] = useState<'Simple' | 'Standard' | 'Challenge'>('Standard')
  const [err, setErr] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const generate = (e: FormEvent) => {
    e.preventDefault()
    const g = ground(course, chapterId)
    if ('error' in g) return setErr(g.error)
    if (kind === 'Lesson plan' && !(Number(minutes) >= 20 && Number(minutes) <= 120)) return setErr('Lesson length must be 20 to 120 minutes.')
    setErr('')
    const qs = kind === 'Questions' ? questions(g, Math.max(1, Math.min(5, Number(n) || 3)), db.settings.name) : []
    const output = kind === 'Lesson plan' ? lessonPlan(g, text, Number(minutes)) : kind === 'Explanation' ? explanation(g, text, level) : kind === 'Resources' ? resources(g, db.materials) : `## ${plural(qs.length, 'question')} drafted for “${g.chapter.title}”\nReview each one. Approving sends them to the Question Bank as drafts for the normal review.`
    const id = uid()
    const draft: AIDraft = { id, kind, courseId: g.course.id, chapterId: g.chapter.id, prompt: text.trim() || g.chapter.title, output, questions: qs, sources: [`${g.course.title} v${g.course.liveVersion}: ${g.chapter.title}`, ...g.resources.slice(0, 4)], status: 'Draft', at: stamp() }
    update(d => { d.aiDrafts.unshift(draft); audit(d, db.settings.name, 'AI', id, `${kind}: ${draft.prompt}`, 'Draft generated (demo AI)') })
    setOpenId(id)
    toast('Draft ready for your review')
  }
  const open = db.aiDrafts.find(d => d.id === openId)
  return (
    <div className="grid-2">
      <Panel title="What do you need?">
        <form className="stack" onSubmit={generate} noValidate>
          <div className="kinds" role="radiogroup" aria-label="Task">{KINDS.map(k => <label key={k.id} className={`kind ${kind === k.id ? 'on' : ''}`}><input type="radio" name="kind" checked={kind === k.id} onChange={() => setKind(k.id)} /><strong>{k.label}</strong><span className="muted small">{k.text}</span></label>)}</div>
          <div className="form plain">
            <Field label="Course (approved version)" required hint={db.courses.length > approved.length ? `${db.courses.length - approved.length} courses without an approved version are not available.` : undefined}>{id => <select id={id} value={courseId} onChange={e => { setCourseId(e.target.value); const c = db.courses.find(x => x.id === e.target.value); setChapterId(c ? learnerContent(c)?.chapters[0]?.id ?? '' : '') }}>{approved.map(c => <option key={c.id} value={c.id}>{c.title} (v{c.liveVersion})</option>)}{!approved.length && <option value="">No approved courses</option>}</select>}</Field>
            <Field label="Chapter" required>{id => <select id={id} value={chapterId} onChange={e => setChapterId(e.target.value)}>{chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}</Field>
            {kind === 'Lesson plan' && <><Field label="Focus">{id => <input id={id} value={text} placeholder="e.g. Gauss’s law for a mixed-ability class" onChange={e => setText(e.target.value)} />}</Field><Field label="Lesson length (minutes)">{id => <input id={id} type="number" min={20} max={120} value={minutes} onChange={e => setMinutes(e.target.value)} />}</Field></>}
            {kind === 'Questions' && <Field label="How many (1 to 5)">{id => <input id={id} type="number" min={1} max={5} value={n} onChange={e => setN(e.target.value)} />}</Field>}
            {kind === 'Explanation' && <><Field label="Topic">{id => <input id={id} value={text} placeholder="e.g. Why field lines never cross" onChange={e => setText(e.target.value)} />}</Field><Field label="Level">{id => <select id={id} value={level} onChange={e => setLevel(e.target.value as typeof level)}><option>Simple</option><option>Standard</option><option>Challenge</option></select>}</Field></>}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="form-actions"><Btn kind="primary" type="submit" icon={Wand2} disabled={!approved.length}>Generate draft</Btn></div>
        </form>
      </Panel>
      <div className="stack">{open ? <DraftView key={open.id} d={open} /> : <Panel title="Your draft appears here"><p className="muted">Pick a task and an approved course chapter, then generate. You can edit the draft, approve it, or discard it.</p></Panel>}</div>
    </div>
  )
}

function DraftView({ d }: { d: AIDraft }) {
  const { db, update, toast } = useStore()
  const [text, setText] = useState(d.output)
  const [editing, setEditing] = useState(false)
  const [keep, setKeep] = useState<string[]>(d.questions.map(q => q.id))
  const course = db.courses.find(c => c.id === d.courseId)
  const me = db.settings.name
  const decide = (status: 'Approved' | 'Discarded') => {
    update(x => {
      const y = x.aiDrafts.find(z => z.id === d.id); if (!y) return
      y.status = status; y.output = text
      if (status === 'Approved' && d.kind === 'Questions') {
        const qs = d.questions.filter(q => keep.includes(q.id))
        x.questions.unshift(...qs.map(q => ({ ...structuredClone(q), updatedAt: stamp() })))
        y.note = `${plural(qs.length, 'question')} added to the Question Bank as drafts.`
      }
      audit(x, me, 'AI', d.id, `${d.kind}: ${d.prompt}`, status === 'Approved' ? 'Approved by teacher' : 'Discarded by teacher', y.note)
    })
    toast(status === 'Discarded' ? 'Draft discarded' : d.kind === 'Questions' ? `${plural(keep.length, 'question')} added to the Question Bank as drafts. Submit them for review there.` : 'Draft approved')
  }
  return (
    <Panel title={<span className="row wrap" style={{ gap: 8 }}>{d.kind}<Badge tone={d.status === 'Approved' ? 'good' : d.status === 'Discarded' ? 'neutral' : 'warn'}>{d.status}</Badge><Demo>Demo AI response</Demo></span>}>
      <p className="small muted">{course?.title ?? 'Course removed'}. Requested {fmtStamp(d.at)}: “{d.prompt}”.</p>
      {editing ? <textarea aria-label="Edit draft" rows={14} value={text} onChange={e => setText(e.target.value)} /> : <Rich text={text} />}
      {d.kind === 'Questions' && <div className="stack" style={{ gap: 10 }}>{d.questions.map(q => (
        <label key={q.id} className="q" style={{ cursor: d.status === 'Draft' ? 'pointer' : 'default' }}>
          <span className="row wrap" style={{ gap: 6 }}>{d.status === 'Draft' && <input type="checkbox" checked={keep.includes(q.id)} onChange={e => setKeep(k => e.target.checked ? [...k, q.id] : k.filter(x => x !== q.id))} />}<Badge tone="accent">{QTYPE_LABEL[q.type]}</Badge><span className="small muted">{q.marks} marks, {q.difficulty}</span></span>
          <QuestionBody q={q} />
        </label>
      ))}</div>}
      <div className="sources"><span className="small strong"><BookCheck size={14} aria-hidden /> Grounded in</span><ul>{d.sources.map(s => <li key={s} className="small">{s}</li>)}</ul></div>
      {d.note && <p className="small">{d.note}</p>}
      {d.status === 'Draft' ? <div className="form-actions">
        <Btn icon={Trash2} onClick={() => decide('Discarded')}>Discard</Btn>
        {d.kind !== 'Questions' && <Btn icon={FileText} onClick={() => setEditing(e => !e)}>{editing ? 'Preview' : 'Edit'}</Btn>}
        <Btn kind="primary" icon={d.kind === 'Questions' ? ListPlus : Check} disabled={d.kind === 'Questions' && !keep.length} onClick={() => decide('Approved')}>{d.kind === 'Questions' ? `Approve ${keep.length} to Question Bank` : 'Approve draft'}</Btn>
      </div> : <p className="small muted">This draft was {d.status.toLowerCase()}. It can't be changed now.</p>}
    </Panel>
  )
}

function Drafts() {
  const { db } = useStore()
  const [status, setStatus] = useState<'Draft' | 'Approved' | 'Discarded'>('Draft')
  const [open, setOpen] = useState<AIDraft | null>(null)
  const list = db.aiDrafts.filter(d => d.status === status)
  return (
    <>
      <Tabs label="Draft status" value={status} onChange={setStatus} items={(['Draft', 'Approved', 'Discarded'] as const).map(s => ({ id: s, label: s === 'Draft' ? 'Waiting for you' : s, count: db.aiDrafts.filter(d => d.status === s).length }))} />
      {list.length ? <Panel flush><ul className="list">{list.map(d => (
        <li key={d.id} className="item"><span className="ico"><Sparkles size={18} aria-hidden /></span>
          <div className="body"><strong>{d.kind}: {d.prompt}</strong><span className="meta small"><span>{db.courses.find(c => c.id === d.courseId)?.title}</span><span>{fmtStamp(d.at)}</span>{d.kind === 'Questions' && <span>{plural(d.questions.length, 'question')}</span>}</span></div>
          <Btn small onClick={() => setOpen(d)}>{d.status === 'Draft' ? 'Review' : 'View'}</Btn></li>
      ))}</ul></Panel> : <Panel><Empty mascot={status === 'Draft'} icon={Sparkles} title={status === 'Draft' ? 'No drafts waiting' : `No ${status.toLowerCase()} drafts`} text="Drafts you generate in the Assistant appear here until you approve or discard them." /></Panel>}
      {open && <Modal title="AI draft" onClose={() => setOpen(null)} wide><DraftView key={open.id} d={db.aiDrafts.find(x => x.id === open.id) ?? open} /></Modal>}
    </>
  )
}

/* ---------- student AI interactions: review and escalation ---------- */
function Review() {
  const { db, update, toast } = useStore()
  const [status, setStatus] = useState<'All' | AIReview>('Needs review')
  const [esc, setEsc] = useState<AIInteraction | null>(null)
  const [res, setRes] = useState<AIInteraction | null>(null)
  const [hist, setHist] = useState<AIInteraction | null>(null)
  const list = db.aiLog.filter(x => status === 'All' || x.status === status)
  const me = db.settings.name
  const approve = (x: AIInteraction) => { update(d => { const y = d.aiLog.find(z => z.id === x.id); if (y) { y.status = 'Approved'; audit(d, me, 'AI', x.id, `${x.who}: ${x.question}`, 'Answer approved') } }); toast('Marked as a good answer') }
  return (
    <>
      {!db.ai.studentTutor && <p className="notice notice-warn"><CircleAlert size={18} aria-hidden /><span>The student AI tutor is switched off for your classes. Past interactions are still listed for review.</span></p>}
      <Tabs label="Review status" value={status} onChange={setStatus} items={(['Needs review', 'Escalated', 'Approved', 'Resolved', 'All'] as const).map(s => ({ id: s, label: s, count: s === 'All' ? db.aiLog.length : db.aiLog.filter(x => x.status === s).length }))} />
      <p className="small muted row wrap" style={{ gap: 6 }}><Demo>Demo interactions</Demo>These student questions and tutor answers are sample data showing how flagged answers reach you.</p>
      {list.length ? <div className="stack" style={{ gap: 12 }}>{list.map(x => (
        <article key={x.id} className="panel">
          <div className="row wrap between"><span className="row wrap" style={{ gap: 6 }}><strong>{x.who}</strong><ClassTag id={x.classId} /><span className="muted small">{fmtStamp(x.at)}</span></span><span className="row wrap" style={{ gap: 6 }}>{x.flag && <Badge tone="bad"><Flag size={12} aria-hidden /> {x.flag}</Badge>}<Badge tone={REVIEW_TONE[x.status]}>{x.status}</Badge></span></div>
          <div className="chat"><p className="chat-q">{x.question}</p><p className="chat-a"><Sparkles size={14} aria-hidden /> {x.answer}</p></div>
          <p className="small muted">{x.sources.length ? `Grounded in: ${x.sources.join(', ')}` : 'Not grounded in approved course content.'}</p>
          {x.escalation && <p className="notice notice-bad small" style={{ margin: 0 }}><ShieldAlert size={16} aria-hidden /><span>Escalated to <strong>{x.escalation.to}</strong>, {fmtStamp(x.escalation.at)}: {x.escalation.reason}</span></p>}
          {x.resolution && <p className="small"><strong>Resolution:</strong> {x.resolution}</p>}
          <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
            <Btn small kind="plain" onClick={() => setHist(x)}>History</Btn>
            {x.status === 'Needs review' && <><Btn small icon={ShieldAlert} onClick={() => setEsc(x)}>Escalate</Btn><Btn small kind="primary" icon={Check} onClick={() => approve(x)}>Answer is fine</Btn></>}
            {(x.status === 'Escalated' || x.status === 'Needs review') && <Btn small icon={X} onClick={() => setRes(x)}>Resolve</Btn>}
          </div>
        </article>
      ))}</div> : <Panel><Empty mascot={status === 'Needs review'} icon={ShieldAlert} title="Nothing to review" text="Flagged answers from the student AI tutor will appear here." /></Panel>}
      {esc && <EscalateModal x={esc} onClose={() => setEsc(null)} onSend={(to, reason) => { update(d => { const y = d.aiLog.find(z => z.id === esc.id); if (!y) return; y.status = 'Escalated'; y.escalation = { to, reason, at: stamp() }; audit(d, me, 'AI', y.id, `${y.who}: ${y.question}`, `Escalated to ${to}`, reason); notify(d, 'review', `AI interaction escalated to ${to}`, `${y.who}, ${cls(d, y.classId).name}`, '/ai?tab=review') }); toast(`Escalated to ${to}`); setEsc(null) }} />}
      {res && <ResolveModal x={res} onClose={() => setRes(null)} onSend={note => { update(d => { const y = d.aiLog.find(z => z.id === res.id); if (!y) return; y.status = 'Resolved'; y.resolution = note; audit(d, me, 'AI', y.id, `${y.who}: ${y.question}`, 'Resolved', note) }); toast('Marked as resolved'); setRes(null) }} />}
      {hist && <Modal title="Review history" onClose={() => setHist(null)}>
        <ol className="timeline">
          <li><span className="tl-dot" /><div><strong>Asked by {hist.who}</strong><div className="muted small">{fmtStamp(hist.at)}{hist.flag && `, flagged: ${hist.flag}`}</div></div></li>
          {db.audit.filter(a => a.entityId === hist.id).reverse().map(a => <li key={a.id}><span className="tl-dot" /><div><strong>{a.action}</strong><div className="muted small">{a.by}, {fmtStamp(a.at)}</div>{a.note && <p className="small tl-note">{a.note}</p>}</div></li>)}
        </ol>
      </Modal>}
    </>
  )
}

function EscalateModal({ x, onClose, onSend }: { x: AIInteraction; onClose: () => void; onSend: (to: string, reason: string) => void }) {
  const [to, setTo] = useState(x.flag?.includes('Wellbeing') ? 'School counsellor' : 'Arun V, HOD Physics')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  return (
    <Modal title="Escalate interaction" onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); if (!reason.trim()) return setErr('Say why this needs attention.'); onSend(to, reason.trim()) }} noValidate>
        <Field label="Escalate to">{id => <select id={id} value={to} onChange={e => setTo(e.target.value)}>{['Arun V, HOD Physics', 'School counsellor', 'Academic coordinator', 'AI platform administrator'].map(o => <option key={o}>{o}</option>)}</select>}</Field>
        <Field label="Reason" required error={err}>{id => <textarea id={id} value={reason} onChange={e => { setReason(e.target.value); setErr('') }} />}</Field>
        <p className="small muted">The escalation is recorded here. Delivering it to the recipient needs the LMS notification service.</p>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit" icon={ShieldAlert}>Escalate</Btn></div>
      </form>
    </Modal>
  )
}
function ResolveModal({ x, onClose, onSend }: { x: AIInteraction; onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  return (
    <Modal title="Resolve" onClose={onClose}>
      <p className="small muted">“{x.question}”</p>
      <form className="stack" onSubmit={e => { e.preventDefault(); if (!note.trim()) return setErr('Record what was done.'); onSend(note.trim()) }} noValidate>
        <Field label="What was done" required error={err}>{id => <textarea id={id} value={note} onChange={e => { setNote(e.target.value); setErr('') }} />}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">Resolve</Btn></div>
      </form>
    </Modal>
  )
}

function SettingsPanel() {
  const { db, update, toast } = useStore()
  const [s, setS] = useState<AISettings>(db.ai)
  const [err, setErr] = useState('')
  const rows: { k: keyof Omit<AISettings, 'dailyLimit'>; label: string; text: string }[] = [
    { k: 'enabled', label: 'AI Teacher Assistant', text: 'Lets you generate drafts. Turning it off hides the Assistant.' },
    { k: 'studentTutor', label: 'Student AI tutor for my classes', text: 'Students can ask the tutor about your approved course content.' },
    { k: 'groundedOnly', label: 'Answer only from approved course content', text: 'The tutor declines questions outside what you have published.' },
    { k: 'reviewAll', label: 'Send every student answer to review', text: 'Otherwise only flagged answers come to you.' },
  ]
  const save = () => {
    if (!(s.dailyLimit >= 0 && s.dailyLimit <= 200)) return setErr('Between 0 and 200.')
    setErr('')
    update(d => { d.ai = { ...s }; audit(d, db.settings.name, 'AI', 'ai-settings', 'AI usage settings', 'Settings changed', rows.map(r => `${r.label}: ${s[r.k] ? 'on' : 'off'}`).join('; ') + `; daily limit ${s.dailyLimit}`) })
    toast('AI settings saved')
  }
  return (
    <div className="grid-even">
      <Panel title="Teacher-controlled usage">
        <div>{rows.map(r => <div key={r.k} className="set"><div><strong>{r.label}</strong><div className="muted small">{r.text}</div></div><button type="button" role="switch" className="switch" aria-label={r.label} aria-checked={s[r.k]} onClick={() => setS({ ...s, [r.k]: !s[r.k] })} /></div>)}</div>
        <Field label="Questions per student per day" error={err} hint="0 blocks the tutor without switching it off.">{id => <input id={id} type="number" min={0} max={200} value={s.dailyLimit} onChange={e => setS({ ...s, dailyLimit: Number(e.target.value) })} />}</Field>
        <div className="form-actions"><Btn kind="primary" onClick={save}>Save settings</Btn></div>
      </Panel>
      <Panel title="How AI is kept safe here">
        <ul className="bullets small">
          <li>Drafts use only the <strong>approved</strong> version of your courses, and list the sources used.</li>
          <li>Nothing AI-generated reaches students until you approve it. Questions still go through the Question Bank review.</li>
          <li>Flagged tutor answers (assessment integrity, off-syllabus, wellbeing) come to Student AI review, where you can approve, escalate or resolve them.</li>
          <li>Every approval, escalation and settings change is kept in the audit record.</li>
        </ul>
        <p className="small muted row wrap" style={{ gap: 6 }}><Demo>Demo AI</Demo>Connecting a real AI service needs the LMS AI API; these controls are ready for it.</p>
      </Panel>
    </div>
  )
}
