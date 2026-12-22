import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Eye, FileSearch, MessageSquareWarning, ShieldCheck, X } from 'lucide-react'
import type { AuditEntity, BankQuestion, Course } from '../types'
import { useStore } from '../store'
import { fmtStamp } from '../dates'
import { DEMO_REVIEWER, applyCourse, applyQuestion, canDo, type CourseAction } from '../workflow'
import { QTYPE_LABEL } from '../marking'
import { Badge, Btn, Demo, Empty, Field, Modal, Page, Panel, Tabs } from '../ui'
import { Outline, StatusBadge } from './Courses'
import { QuestionBody } from './QuestionBank'

type Tab = 'content' | 'questions' | 'audit'
type Ask = { kind: 'course'; c: Course; action: 'reject' | 'request-changes' } | { kind: 'question'; q: BankQuestion }

/** Reviewer queue. In production only HOD / content-reviewer accounts see it; here the teacher acts as the
 *  demo reviewer so the approval workflow can be tried end to end. */
export default function Approvals() {
  const { db, run, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const tab: Tab = (['content', 'questions', 'audit'] as const).find(t => t === sp.get('tab')) ?? 'content'
  const [ask, setAsk] = useState<Ask | null>(null)
  const [peek, setPeek] = useState<Course | null>(null)
  const [entity, setEntity] = useState<'All' | AuditEntity>('All')
  const queue = db.courses.filter(c => c.status === 'Submitted' || c.status === 'Under Review')
  const qs = db.questions.filter(q => q.review === 'In Review')
  const act = (c: Course, a: CourseAction, note = '', done = '') => toast(run(d => applyCourse(d, c.id, a, DEMO_REVIEWER, note)) ?? done)
  const log = db.audit.filter(a => entity === 'All' || a.entity === entity)
  return (
    <Page title="Approvals" sub="Review submitted content and questions. Every decision is kept in the audit record.">
      <p className="notice notice-warn" role="note"><ShieldCheck size={18} aria-hidden /><span><strong>Demo reviewer mode.</strong> In production only your HOD or a content reviewer can approve. Here you act as <strong>{DEMO_REVIEWER}</strong> so you can try the full workflow. <Demo>Demo workflow</Demo></span></p>
      <Tabs label="Review queues" value={tab} onChange={t => setSp(t === 'content' ? {} : { tab: t })} items={[{ id: 'content', label: 'Content', count: queue.length }, { id: 'questions', label: 'Questions', count: qs.length }, { id: 'audit', label: 'Audit record', count: db.audit.length }]} />

      {tab === 'content' && (queue.length ? <Panel flush><ul className="list">{queue.map(c => (
        <li key={c.id} className="item wrap-sm">
          <div className="body"><strong>{c.title}</strong><span className="meta"><StatusBadge status={c.status} /><span>v{c.version}</span><span>Class {c.level}, {c.subject}</span><span>Updated {fmtStamp(c.updatedAt)} by {c.updatedBy}</span></span>
            {(() => { const v = c.versions.find(x => x.no === c.version); return v?.note ? <span className="small">Author note: “{v.note}”</span> : null })()}
            <span className="small muted">Rights: {c.rights.licence}, owner {c.rights.owner}. {c.rights.copyright}</span></div>
          <div className="row wrap" style={{ gap: 6 }}>
            <Btn small icon={Eye} onClick={() => setPeek(c)}>Outline</Btn>
            <Btn small icon={FileSearch} to={`/courses/${c.id}/preview`}>Preview</Btn>
            {canDo(c, 'start-review') && <Btn small onClick={() => act(c, 'start-review', '', 'Review started')}>Start review</Btn>}
            <Btn small icon={MessageSquareWarning} onClick={() => setAsk({ kind: 'course', c, action: 'request-changes' })}>Request changes</Btn>
            <Btn small kind="danger" icon={X} onClick={() => setAsk({ kind: 'course', c, action: 'reject' })}>Reject</Btn>
            <Btn small kind="primary" icon={Check} onClick={() => act(c, 'approve', '', `Approved v${c.version}. Assign it to classes from the course's Class access tab.`)}>Approve</Btn>
          </div>
        </li>
      ))}</ul></Panel> : <Panel><Empty mascot icon={ShieldCheck} title="No content waiting for review" text="When a course is submitted for approval it appears here." /></Panel>)}

      {tab === 'questions' && (qs.length ? <div className="stack">{qs.map(q => (
        <Panel key={q.id}>
          <div className="row wrap between"><span className="row wrap" style={{ gap: 6 }}><Badge tone="accent">{QTYPE_LABEL[q.type]}</Badge><Badge>{q.difficulty}</Badge><span className="muted small">{q.chapter}, Class {q.level}, {q.marks} {q.marks === 1 ? 'mark' : 'marks'}</span>{q.source && <Demo>AI draft</Demo>}</span><span className="muted small">By {q.author}, {fmtStamp(q.updatedAt)}</span></div>
          <QuestionBody q={q} />
          <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
            <Btn small kind="danger" icon={X} onClick={() => setAsk({ kind: 'question', q })}>Reject</Btn>
            <Btn small kind="primary" icon={Check} onClick={() => toast(run(d => applyQuestion(d, q.id, 'approve', DEMO_REVIEWER)) ?? 'Question approved. It can now be used in exams.')}>Approve</Btn>
          </div>
        </Panel>
      ))}</div> : <Panel><Empty icon={ShieldCheck} title="No questions waiting for review" text="Questions submitted from the Question Bank appear here." /></Panel>)}

      {tab === 'audit' && <Panel flush title="Audit record" action={<select aria-label="Filter by item" value={entity} onChange={e => setEntity(e.target.value as typeof entity)}>{(['All', 'Course', 'Question', 'Exam', 'Assignment', 'AI', 'Live class'] as const).map(x => <option key={x}>{x}</option>)}</select>}>
        <div className="scroll"><table>
          <thead><tr><th>When</th><th>Item</th><th>Action</th><th>By</th><th>Note</th></tr></thead>
          <tbody>{log.map(a => <tr key={a.id}><td className="small" style={{ whiteSpace: 'nowrap' }}>{fmtStamp(a.at)}</td><td><span className="muted small">{a.entity}</span><div className="strong">{a.title}</div></td><td>{a.action}</td><td className="small" style={{ whiteSpace: 'nowrap' }}>{a.by}</td><td className="small muted" style={{ minWidth: 200 }}>{a.note}</td></tr>)}</tbody>
        </table></div>
        {!log.length && <p className="muted" style={{ padding: '0 20px 14px' }}>No records.</p>}
      </Panel>}

      {peek && <Modal title={peek.title} onClose={() => setPeek(null)} wide><Outline content={peek} /></Modal>}
      {ask && <Reason title={ask.kind === 'question' ? 'Reject question' : ask.action === 'reject' ? `Reject “${ask.c.title}”` : `Request changes to “${ask.c.title}”`}
        label={ask.kind === 'course' && ask.action === 'request-changes' ? 'What needs to change' : 'Reason for rejecting'}
        onClose={() => setAsk(null)}
        onSend={note => {
          const err = ask.kind === 'question' ? run(d => applyQuestion(d, ask.q.id, 'reject', DEMO_REVIEWER, note)) : run(d => applyCourse(d, ask.c.id, ask.action, DEMO_REVIEWER, note))
          if (err) return err
          toast(ask.kind === 'question' ? 'Question rejected. The author can see your reason.' : ask.action === 'reject' ? 'Course rejected' : 'Changes requested. The author has been notified.')
          setAsk(null)
          return null
        }} />}
    </Page>
  )
}

export function Reason({ title, label, onClose, onSend }: { title: string; label: string; onClose: () => void; onSend: (note: string) => string | null }) {
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  return (
    <Modal title={title} onClose={onClose}>
      <form className="stack" onSubmit={e => { e.preventDefault(); setErr(onSend(note) ?? '') }} noValidate>
        <Field label={label} required error={err}>{id => <textarea id={id} autoFocus value={note} onChange={e => { setNote(e.target.value); setErr('') }} />}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">Send</Btn></div>
      </form>
    </Modal>
  )
}
