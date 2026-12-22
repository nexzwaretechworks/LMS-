import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, CircleAlert, Eye, FilePlus2, History, Info, Layers, Lock, MonitorPlay, Pencil, Plus, Redo2, RotateCcw, Save, Send, ShieldCheck, Trash2, Undo2, Upload as UploadIcon, Users } from 'lucide-react'
import type { Access, ApprovalStatus, Course, CourseContent, Licence, MaterialType, Resource, Rights } from '../types'
import { uid, useDB, useStore } from '../store'
import { fmtStamp } from '../dates'
import { checkScorm, fileSize } from '../scorm'
import { canManage, previewPath, teaching } from '../content'
import { STATUS_TONE, applyCourse, audit, beginEdit, canDo, editable, isSaved, learnerContent, rightsErrors, rollback, saveVersion, submitProblems, type CourseAction } from '../workflow'
import { move, plural } from '../util'
import { Badge, Btn, ClassTag, Confirm, Empty, Field, Modal, Page, Panel, Reorder, Tabs, Tip, TYPE_ICON } from '../ui'
import { ACCEPT, TYPES } from './Library'

export function StatusBadge({ status }: { status: ApprovalStatus }) { return <Badge tone={STATUS_TONE[status]}>{status}</Badge> }
const LICENCES: Licence[] = ['School-owned', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-NC 4.0', 'Licensed third-party', 'Public domain']
const ACCESS: Access[] = ['Assigned classes only', 'All sections of this grade', 'Staff only']
const count = (c: CourseContent) => ({ ch: c.chapters.length, ls: c.chapters.reduce((n, x) => n + x.lessons.length, 0), rs: c.chapters.reduce((n, x) => n + x.lessons.reduce((m, l) => m + l.resources.length, 0), 0) })
/** Classes this teacher may assign a course to: their own sections of the same grade and subject. */
const eligible = (db: ReturnType<typeof useDB>, c: Course) => teaching(db).filter(t => t.classId.startsWith(`${c.level}-`) && t.subjects.includes(c.subject)).map(t => t.classId)

/* ---------- list ---------- */
export function Courses() {
  const db = useDB()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'All' | ApprovalStatus>('All')
  const list = db.courses.filter(c => tab === 'All' || c.status === tab)
  const tabs = (['All', 'Draft', 'Submitted', 'Under Review', 'Changes Requested', 'Approved', 'Rejected'] as const).map(t => ({ id: t, label: t, count: t === 'All' ? db.courses.length : db.courses.filter(c => c.status === t).length }))
  return (
    <Page title="Courses" sub="Build courses as Course → Chapter → Lesson → Resource, then send them for approval." actions={<Btn kind="primary" icon={Plus} onClick={() => setSp({ new: '1' })}>Create course</Btn>}>
      <Tabs label="Approval status" value={tab} onChange={setTab} items={tabs} />
      {list.length ? <div className="cards">{list.map(c => {
        const n = count(c)
        return (
          <Link key={c.id} to={`/courses/${c.id}`} className="card">
            <div className="row between" style={{ alignItems: 'flex-start' }}><span className="ico"><BookOpen size={19} aria-hidden /></span><StatusBadge status={c.status} /></div>
            <strong className="card-title">{c.title}</strong>
            <span className="muted small">Class {c.level}, {c.subject}, {c.stream}</span>
            <span className="meta small">{plural(n.ch, 'chapter')}, {plural(n.ls, 'lesson')}, {plural(n.rs, 'resource')}</span>
            <span className="row wrap" style={{ gap: 6 }}>{c.liveVersion ? <Badge tone="good">Learners see v{c.liveVersion}</Badge> : <Badge>Not yet live</Badge>}{c.version !== c.liveVersion && <Badge tone="accent">Working v{c.version}</Badge>}</span>
            <span className="row wrap small muted" style={{ gap: 6 }}>{c.classIds.length ? c.classIds.map(id => <ClassTag key={id} id={id} />) : 'Not assigned to a class'}</span>
            <span className="muted small">Updated {fmtStamp(c.updatedAt)} by {c.updatedBy}</span>
          </Link>
        )
      })}</div> : <Panel><Empty icon={BookOpen} title={tab === 'All' ? 'No courses yet' : `No ${tab.toLowerCase()} courses`} text="Create a course, add chapters and lessons, attach resources, then submit it for approval." action={<Btn kind="primary" icon={Plus} onClick={() => setSp({ new: '1' })}>Create course</Btn>} /></Panel>}
      {sp.get('new') && <NewCourse onClose={() => setSp({})} />}
    </Page>
  )
}

function NewCourse({ onClose }: { onClose: () => void }) {
  const { db, update, toast } = useStore()
  const nav = useNavigate()
  const subjects = [...new Set(teaching(db).flatMap(t => t.subjects))]
  const [f, setF] = useState({ title: '', level: '12' as '11' | '12', subject: subjects[0] ?? 'Physics', stream: 'Science', description: '' })
  const [err, setErr] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.title.trim()) return setErr('Give the course a title.')
    const id = uid(), me = db.settings.name
    update(d => {
      d.courses.unshift({ id, title: f.title.trim(), description: f.description.trim(), chapters: [], subject: f.subject, level: f.level, stream: f.stream, status: 'Draft', version: 1, liveVersion: null, versions: [], classIds: [], updatedAt: '', updatedBy: me,
        rights: { owner: `ALS ${f.subject} Department`, author: me, licence: 'School-owned', copyright: '© 2026 ALS. All rights reserved.', usage: 'For teaching assigned classes.', access: 'Assigned classes only' } })
      const c = d.courses[0]; beginEdit(c, me)
      audit(d, me, 'Course', id, c.title, 'Created')
    })
    toast('Course created. Add your first chapter.')
    nav(`/courses/${id}`)
  }
  return (
    <Modal title="Create course" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Course title" required wide error={err}>{id => <input id={id} value={f.title} placeholder="Class 12 Physics: Magnetism" onChange={e => { setF({ ...f, title: e.target.value }); setErr('') }} />}</Field>
        <Field label="Class level" required>{id => <select id={id} value={f.level} onChange={e => setF({ ...f, level: e.target.value as '11' | '12' })}><option value="11">Class 11</option><option value="12">Class 12</option></select>}</Field>
        <Field label="Subject" required hint="Subjects you teach.">{id => <select id={id} value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })}>{subjects.map(s => <option key={s}>{s}</option>)}</select>}</Field>
        <Field label="Stream">{id => <select id={id} value={f.stream} onChange={e => setF({ ...f, stream: e.target.value })}>{['Science', 'Commerce', 'Humanities'].map(s => <option key={s}>{s}</option>)}</select>}</Field>
        <Field label="Description" wide>{id => <textarea id={id} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">Create course</Btn></div>
      </form>
    </Modal>
  )
}

/* ---------- builder ---------- */
const TABS = ['content', 'details', 'access', 'versions', 'history'] as const
type Tab = (typeof TABS)[number]
const TAB_LABEL: Record<Tab, string> = { content: 'Content', details: 'Details & rights', access: 'Class access', versions: 'Versions', history: 'Approval history' }

export function CourseBuilder() {
  const { id = '' } = useParams()
  const { db, update, run, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const [ask, setAsk] = useState<null | 'submit' | 'withdraw'>(null)
  const c = db.courses.find(x => x.id === id)
  if (!c) return <Page title="Course not found" back="/courses"><Empty icon={BookOpen} title="This course does not exist" text="It may have been deleted." action={<Btn to="/courses">All courses</Btn>} /></Page>
  const raw = sp.get('tab') as Tab
  const tab: Tab = TABS.includes(raw) ? raw : 'content'
  const me = db.settings.name
  const locked = !editable(c)
  /** Every content change goes through here: it opens a new working version when needed. */
  const edit = (fn: (x: Course) => void, done?: string) => {
    if (locked) return toast('Withdraw the course from review before editing.')
    update(d => { const x = d.courses.find(y => y.id === c.id); if (x && !beginEdit(x, me)) fn(x) })
    if (done) toast(done)
  }
  const act = (a: CourseAction, note = '', done = '') => { const err = run(d => applyCourse(d, c.id, a, me, note)); toast(err ?? done) }
  const problems = submitProblems(c)
  return (
    <Page title={c.title} back="/courses" sub={<span className="row wrap" style={{ gap: 8 }}><StatusBadge status={c.status} /><Badge tone="accent">Working v{c.version}{isSaved(c) ? '' : ' (unsaved changes)'}</Badge>{c.liveVersion ? <Badge tone="good">Learners see v{c.liveVersion}</Badge> : <Badge>Not yet live</Badge>}<span className="muted small">Class {c.level}, {c.subject}</span></span>}
      actions={<>
        <Btn icon={Eye} to={`/courses/${c.id}/preview`}>Preview</Btn>
        {canDo(c, 'withdraw') && <Btn icon={Undo2} onClick={() => setAsk('withdraw')}>Withdraw</Btn>}
        {canDo(c, 'submit') && <Btn kind="primary" icon={Send} onClick={() => setAsk('submit')}>Submit for approval</Btn>}
      </>}>
      {(c.status === 'Changes Requested' || c.status === 'Rejected') && c.reviewNote && <p className={`notice ${c.status === 'Rejected' ? 'notice-bad' : 'notice-warn'}`} role="note"><CircleAlert size={18} aria-hidden /><span><strong>{c.status} by the reviewer:</strong> {c.reviewNote}</span></p>}
      {locked && <p className="notice" role="note"><Lock size={18} aria-hidden /><span>This course is {c.status === 'Submitted' ? 'waiting for' : 'with'} the reviewer, so editing is locked. Withdraw it to make changes. {c.liveVersion ? `Learners keep seeing v${c.liveVersion}.` : ''}</span></p>}
      {!locked && c.liveVersion !== null && c.version !== c.liveVersion && <p className="notice" role="note"><Info size={18} aria-hidden /><span>You're editing v{c.version}. Learners in assigned classes keep seeing approved v{c.liveVersion} until this version is approved.</span></p>}
      <Tabs label="Course sections" value={tab} onChange={t => setSp(t === 'content' ? {} : { tab: t })} items={TABS.map(t => ({ id: t, label: TAB_LABEL[t] }))} />
      {tab === 'content' && <ContentTree c={c} edit={edit} locked={locked} />}
      {tab === 'details' && <Details c={c} edit={edit} locked={locked} />}
      {tab === 'access' && <AccessPanel c={c} />}
      {tab === 'versions' && <Versions c={c} />}
      {tab === 'history' && <HistoryPanel id={c.id} />}
      {ask === 'withdraw' && <Confirm title="Withdraw from review?" text="The course goes back to Draft so you can edit it. You'll need to submit it again." action="Withdraw" onClose={() => setAsk(null)} onYes={() => act('withdraw', '', 'Withdrawn. You can edit the course again.')} />}
      {ask === 'submit' && <SubmitModal c={c} problems={problems} onClose={() => setAsk(null)} onSubmit={note => { act('submit', note, `Submitted v${c.version} for approval`); setAsk(null) }} />}
    </Page>
  )
}

function SubmitModal({ c, problems, onClose, onSubmit }: { c: Course; problems: string[]; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('')
  const n = count(c)
  return (
    <Modal title="Submit for approval" onClose={onClose}>
      {problems.length ? <>
        <p>Fix these before submitting:</p>
        <ul className="bullets">{problems.slice(0, 8).map(p => <li key={p}>{p}</li>)}</ul>
        <div className="form-actions"><Btn kind="primary" onClick={onClose}>Back to course</Btn></div>
      </> : <form className="stack" onSubmit={e => { e.preventDefault(); onSubmit(note) }}>
        <p className="muted">Version {c.version}: {plural(n.ch, 'chapter')}, {plural(n.ls, 'lesson')}, {plural(n.rs, 'resource')}. Editing is locked while it is reviewed.</p>
        <Field label="Note for the reviewer">{id => <textarea id={id} value={note} placeholder="What changed in this version?" onChange={e => setNote(e.target.value)} />}</Field>
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit" icon={Send}>Submit</Btn></div>
      </form>}
    </Modal>
  )
}

/* ---------- content hierarchy ---------- */
type Edit = (fn: (x: Course) => void, done?: string) => void
function ContentTree({ c, edit, locked }: { c: Course; edit: Edit; locked: boolean }) {
  const [chTitle, setChTitle] = useState('')
  const [adding, setAdding] = useState<{ ch: string; l: string } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [del, setDel] = useState<{ label: string; run: () => void } | null>(null)
  const addChapter = (e: FormEvent) => { e.preventDefault(); const t = chTitle.trim(); if (!t) return; edit(x => { x.chapters.push({ id: uid(), title: t, lessons: [] }) }, 'Chapter added'); setChTitle('') }
  return (
    <div className="grid-2">
      <div className="stack">
        {c.chapters.length === 0 && <Panel><Empty icon={Layers} title="No chapters yet" text="Start with the first chapter of the syllabus, then add lessons and resources to it." /></Panel>}
        {c.chapters.map((ch, ci) => (
          <section key={ch.id} className="panel tree-ch">
            <header className="tree-head">
              <span className="tree-no">{ci + 1}</span>
              {renaming === ch.id ? <Rename value={ch.title} onDone={v => { if (v && v !== ch.title) edit(x => { x.chapters[ci].title = v }); setRenaming(null) }} />
                : <h2 className="grow">{ch.title}</h2>}
              {!locked && <span className="row" style={{ gap: 0 }}>
                <button type="button" className="icon-btn" aria-label={`Rename ${ch.title}`} onClick={() => setRenaming(ch.id)}><Pencil size={16} /></button>
                <Reorder label={ch.title} first={ci === 0} last={ci === c.chapters.length - 1} onUp={() => edit(x => { x.chapters = move(x.chapters, ci, -1) })} onDown={() => edit(x => { x.chapters = move(x.chapters, ci, 1) })} />
                <button type="button" className="icon-btn" aria-label={`Delete ${ch.title}`} onClick={() => setDel({ label: `chapter “${ch.title}” and its ${plural(ch.lessons.length, 'lesson')}`, run: () => edit(x => { x.chapters.splice(ci, 1) }, 'Chapter deleted') })}><Trash2 size={16} /></button>
              </span>}
            </header>
            <ol className="tree-lessons">
              {ch.lessons.map((l, li) => (
                <li key={l.id} className="tree-lesson">
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <span className="muted num small" style={{ minWidth: 30, paddingTop: 2 }}>{ci + 1}.{li + 1}</span>
                    <div className="grow">
                      {renaming === l.id ? <Rename value={l.title} onDone={v => { if (v && v !== l.title) edit(x => { x.chapters[ci].lessons[li].title = v }); setRenaming(null) }} /> : <strong>{l.title}</strong>}
                      {l.summary && <p className="muted small">{l.summary}</p>}
                    </div>
                    {!locked && <span className="row" style={{ gap: 0 }}>
                      <button type="button" className="icon-btn" aria-label={`Rename ${l.title}`} onClick={() => setRenaming(l.id)}><Pencil size={15} /></button>
                      <Reorder label={l.title} first={li === 0} last={li === ch.lessons.length - 1} onUp={() => edit(x => { x.chapters[ci].lessons = move(x.chapters[ci].lessons, li, -1) })} onDown={() => edit(x => { x.chapters[ci].lessons = move(x.chapters[ci].lessons, li, 1) })} />
                      <button type="button" className="icon-btn" aria-label={`Delete ${l.title}`} onClick={() => setDel({ label: `lesson “${l.title}”`, run: () => edit(x => { x.chapters[ci].lessons.splice(li, 1) }, 'Lesson deleted') })}><Trash2 size={15} /></button>
                    </span>}
                  </div>
                  <ul className="res-list">
                    {l.resources.map((r, ri) => <ResourceRow key={r.id} r={r} locked={locked} first={ri === 0} last={ri === l.resources.length - 1}
                      onMove={dir => edit(x => { x.chapters[ci].lessons[li].resources = move(x.chapters[ci].lessons[li].resources, ri, dir) })}
                      onRemove={() => edit(x => { x.chapters[ci].lessons[li].resources.splice(ri, 1) }, 'Resource removed')}
                      onReplace={next => edit(x => { const rr = x.chapters[ci].lessons[li].resources[ri]; Object.assign(rr, next); saveVersion(x, x.updatedBy, `Replaced file: ${rr.title}`) }, `File replaced. Saved as a new version.`)} />)}
                    {!l.resources.length && <li className="muted small" style={{ padding: '4px 0' }}>No resources yet.</li>}
                  </ul>
                  {!locked && <Btn small kind="plain" icon={FilePlus2} onClick={() => setAdding({ ch: ch.id, l: l.id })}>Add resource</Btn>}
                </li>
              ))}
            </ol>
            {!locked && <AddLesson onAdd={(title, summary) => edit(x => { x.chapters[ci].lessons.push({ id: uid(), title, summary, resources: [] }) }, 'Lesson added')} />}
          </section>
        ))}
        {!locked && <form className="row panel" style={{ display: 'flex' }} onSubmit={addChapter}><input className="grow" aria-label="New chapter title" placeholder="New chapter title, e.g. Moving Charges and Magnetism" value={chTitle} onChange={e => setChTitle(e.target.value)} /><Btn type="submit" kind="primary" icon={Plus}>Add chapter</Btn></form>}
      </div>
      <div className="stack">
        <Tip title="Build in small steps">Add a chapter, then its lessons, then attach resources from your Content Library or upload new ones. Use the arrows to reorder. Preview anytime to see exactly what learners will get.</Tip>
        <Panel title="Readiness">
          {(() => { const p = submitProblems(c); return p.length ? <ul className="bullets small">{p.slice(0, 6).map(x => <li key={x}>{x}</li>)}{p.length > 6 && <li>and {p.length - 6} more</li>}</ul> : <p className="row" style={{ gap: 8 }}><ShieldCheck size={18} color="var(--good)" aria-hidden />Ready to submit for approval.</p> })()}
        </Panel>
      </div>
      {adding && <AddResource onClose={() => setAdding(null)} onAdd={r => { edit(x => { x.chapters.find(y => y.id === adding.ch)?.lessons.find(y => y.id === adding.l)?.resources.push(r) }, 'Resource added'); setAdding(null) }} />}
      {del && <Confirm title="Delete?" text={`Remove ${del.label}? Earlier versions keep their copy.`} action="Delete" onClose={() => setDel(null)} onYes={del.run} />}
    </div>
  )
}

function Rename({ value, onDone }: { value: string; onDone: (v: string) => void }) {
  const [v, setV] = useState(value)
  return <form className="row grow" onSubmit={e => { e.preventDefault(); onDone(v.trim()) }}><input className="grow" aria-label="Title" autoFocus value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') onDone(value) }} /><Btn small type="submit">Save</Btn></form>
}

function AddLesson({ onAdd }: { onAdd: (title: string, summary: string) => void }) {
  const [open, setOpen] = useState(false)
  const [t, setT] = useState(''), [s, setS] = useState('')
  const [err, setErr] = useState('')
  if (!open) return <div><Btn small icon={Plus} onClick={() => setOpen(true)}>Add lesson</Btn></div>
  return (
    <form className="form sub-form" onSubmit={e => { e.preventDefault(); if (!t.trim()) return setErr('Give the lesson a title.'); onAdd(t.trim(), s.trim()); setT(''); setS(''); setOpen(false) }} noValidate>
      <Field label="Lesson title" required error={err}>{id => <input id={id} autoFocus value={t} onChange={e => { setT(e.target.value); setErr('') }} />}</Field>
      <Field label="Summary">{id => <input id={id} value={s} placeholder="What students will learn" onChange={e => setS(e.target.value)} />}</Field>
      <div className="form-actions"><Btn small onClick={() => setOpen(false)}>Cancel</Btn><Btn small kind="primary" type="submit">Add lesson</Btn></div>
    </form>
  )
}

function ResourceRow({ r, locked, first, last, onMove, onRemove, onReplace }: { r: Resource; locked: boolean; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onRemove: () => void; onReplace: (r: Partial<Resource>) => void }) {
  const db = useDB()
  const { toast } = useStore()
  const pick = useRef<HTMLInputElement>(null)
  const I = TYPE_ICON[r.type]
  const m = r.materialId ? db.materials.find(x => x.id === r.materialId) : undefined
  const take = async (f: File | undefined) => {
    if (!f) return
    if (r.type === 'SCORM') {
      const chk = await checkScorm(f)
      if (!chk.ok) return toast(`Not replaced: ${chk.reason}`)
      onReplace({ ref: f.name, size: fileSize(f.size), package: { status: 'ready', version: chk.version, launch: chk.launch, files: chk.files } })
    } else {
      if (!ACCEPT[r.type].split(',').some(x => f.name.toLowerCase().endsWith(x))) return toast(`Choose a ${r.type} file (${ACCEPT[r.type]}).`)
      onReplace({ ref: f.name, size: fileSize(f.size) })
    }
  }
  return (
    <li className="res">
      <span className="ico sm"><I size={16} aria-hidden /></span>
      <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{r.title}</span><span className="muted small clip" style={{ display: 'block' }}>{r.type}{r.size !== 'Link' && `, ${r.size}`}{m ? ', from Content Library' : r.materialId ? ', library item removed' : ''}{r.package?.version ? `, ${r.package.version}` : ''}</span></span>
      {!locked && <span className="row" style={{ gap: 0 }}>
        {r.type !== 'Link' && <><button type="button" className="icon-btn" aria-label={`Replace file for ${r.title}`} title="Replace file" onClick={() => pick.current?.click()}><Redo2 size={15} /></button><input ref={pick} type="file" hidden accept={ACCEPT[r.type]} onChange={e => { void take(e.target.files?.[0]); e.target.value = '' }} /></>}
        <Reorder label={r.title} first={first} last={last} onUp={() => onMove(-1)} onDown={() => onMove(1)} />
        <button type="button" className="icon-btn" aria-label={`Remove ${r.title}`} onClick={onRemove}><Trash2 size={15} /></button>
      </span>}
    </li>
  )
}

function AddResource({ onClose, onAdd }: { onClose: () => void; onAdd: (r: Resource) => void }) {
  const db = useDB()
  const [mode, setMode] = useState<'library' | 'new'>('library')
  const [q, setQ] = useState('')
  const [type, setType] = useState<MaterialType>('PDF')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<{ name: string; size: string; package?: Resource['package'] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const mats = db.materials.filter(m => canManage(db, m) && m.title.toLowerCase().includes(q.toLowerCase()))
  const take = async (f: File | undefined) => {
    setErr(''); setFile(null)
    if (!f) return
    if (type === 'SCORM') {
      setBusy(true); const chk = await checkScorm(f); setBusy(false)
      if (!chk.ok) return setErr(chk.reason)
      setFile({ name: f.name, size: fileSize(f.size), package: { status: 'ready', version: chk.version, launch: chk.launch, files: chk.files } })
      if (!title) setTitle(chk.title)
      return
    }
    if (!ACCEPT[type].split(',').some(x => f.name.toLowerCase().endsWith(x))) return setErr(`${f.name} is not a ${type} file. Choose ${ACCEPT[type].replaceAll(',', ', ')}.`)
    setFile({ name: f.name, size: fileSize(f.size) })
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, '').replaceAll('_', ' '))
  }
  const addNew = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setErr('Give the resource a title.')
    if (type === 'Link') {
      if (!/^https?:\/\/\S+\.\S+/.test(url.trim())) return setErr('Enter a full web address starting with https://')
      return onAdd({ id: uid(), title: title.trim(), type, ref: url.trim(), size: 'Link' })
    }
    if (!file) return setErr(busy ? 'Wait for the package check to finish.' : `Choose a ${type} file.`)
    onAdd({ id: uid(), title: title.trim(), type, ref: file.name, size: file.size, ...(file.package ? { package: file.package } : {}) })
  }
  return (
    <Modal title="Add learning resource" onClose={onClose} wide>
      <div className="seg" role="group" aria-label="Source"><button type="button" aria-pressed={mode === 'library'} onClick={() => setMode('library')}>From Content Library</button><button type="button" aria-pressed={mode === 'new'} onClick={() => setMode('new')}>Upload new</button></div>
      {mode === 'library' ? <>
        <input type="search" aria-label="Search your library" placeholder="Search your library" value={q} onChange={e => setQ(e.target.value)} />
        <ul className="list pick-list">{mats.map(m => { const I = TYPE_ICON[m.type]; return (
          <li key={m.id}><button type="button" className="item" onClick={() => onAdd({ id: uid(), title: m.title, type: m.type, ref: m.file, size: m.size, materialId: m.id, ...(m.package ? { package: m.package } : {}) })}>
            <span className="ico sm"><I size={16} aria-hidden /></span><span className="body"><strong>{m.title}</strong><span className="meta"><ClassTag id={m.classId} /><span>{m.type}</span></span></span><Plus size={17} aria-hidden />
          </button></li>) })}</ul>
        {!mats.length && <p className="muted">No library items match.</p>}
      </> : <form className="form" onSubmit={addNew} noValidate>
        <div className="field wide"><label id="rt">Resource type</label><div className="types" role="group" aria-labelledby="rt">{TYPES.map(t => { const I = TYPE_ICON[t]; return <button key={t} type="button" aria-pressed={type === t} onClick={() => { setType(t); setFile(null); setErr('') }}><I size={20} aria-hidden />{t}</button> })}</div></div>
        <Field label="Title" required wide>{id => <input id={id} value={title} onChange={e => setTitle(e.target.value)} />}</Field>
        {type === 'Link'
          ? <Field label="Web address" required wide>{id => <input id={id} inputMode="url" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} />}</Field>
          : <Field label={type === 'SCORM' ? 'SCORM package (.zip)' : `${type} file`} required wide hint={type === 'SCORM' ? 'Checked in your browser for a valid imsmanifest.xml before it is added.' : `Accepted: ${ACCEPT[type]}`}>{id => <input id={id} type="file" accept={ACCEPT[type]} onChange={e => void take(e.target.files?.[0])} />}</Field>}
        {busy && <p className="muted small" role="status">Checking package…</p>}
        {file && <p className="small" role="status"><UploadIcon size={14} aria-hidden /> {file.name}, {file.size}{file.package?.version ? `, ${file.package.version} ready` : ''}</p>}
        {err && <p className="err wide" role="alert" style={{ gridColumn: '1 / -1' }}>{err}</p>}
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">Add resource</Btn></div>
      </form>}
    </Modal>
  )
}

/* ---------- details & rights ---------- */
function Details({ c, edit, locked }: { c: Course; edit: Edit; locked: boolean }) {
  const [f, setF] = useState({ title: c.title, description: c.description, stream: c.stream })
  const [r, setR] = useState<Rights>(c.rights)
  const [err, setErr] = useState<Partial<Record<keyof Rights | 'title', string>>>({})
  const save = (e: FormEvent) => {
    e.preventDefault()
    const bad: typeof err = { ...rightsErrors(r) }
    if (!f.title.trim()) bad.title = 'Give the course a title.'
    setErr(bad)
    if (Object.keys(bad).length) return
    edit(x => { x.title = f.title.trim(); x.description = f.description.trim(); x.stream = f.stream; x.rights = { ...r } }, 'Details and rights saved')
  }
  const set = (k: keyof Rights, v: string) => { setR({ ...r, [k]: v }); setErr({ ...err, [k]: undefined }) }
  return (
    <form onSubmit={save} noValidate className="grid-even">
      <Panel title="Course details">
        <fieldset disabled={locked} className="form plain">
          <Field label="Title" required wide error={err.title}>{id => <input id={id} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />}</Field>
          <Field label="Description" wide>{id => <textarea id={id} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />}</Field>
          <Field label="Class level">{id => <input id={id} value={`Class ${c.level}`} readOnly />}</Field>
          <Field label="Stream">{id => <select id={id} value={f.stream} onChange={e => setF({ ...f, stream: e.target.value })}>{['Science', 'Commerce', 'Humanities'].map(s => <option key={s}>{s}</option>)}</select>}</Field>
        </fieldset>
      </Panel>
      <Panel title="Content rights and ownership">
        <fieldset disabled={locked} className="form plain">
          <Field label="Content owner" required error={err.owner}>{id => <input id={id} value={r.owner} onChange={e => set('owner', e.target.value)} />}</Field>
          <Field label="Author" required error={err.author}>{id => <input id={id} value={r.author} onChange={e => set('author', e.target.value)} />}</Field>
          <Field label="Licence type" required>{id => <select id={id} value={r.licence} onChange={e => set('licence', e.target.value)}>{LICENCES.map(l => <option key={l}>{l}</option>)}</select>}</Field>
          <Field label="Access restriction" required>{id => <select id={id} value={r.access} onChange={e => set('access', e.target.value)}>{ACCESS.map(l => <option key={l}>{l}</option>)}</select>}</Field>
          <Field label="Copyright" required wide error={err.copyright}>{id => <input id={id} value={r.copyright} onChange={e => set('copyright', e.target.value)} />}</Field>
          <Field label="Usage permissions" wide required={r.licence === 'Licensed third-party'} error={err.usage} hint="Who may use, copy or adapt this content, and any third-party licence terms.">{id => <textarea id={id} value={r.usage} onChange={e => set('usage', e.target.value)} />}</Field>
        </fieldset>
        {!locked && <div className="form-actions"><Btn kind="primary" type="submit" icon={Save}>Save details</Btn></div>}
      </Panel>
    </form>
  )
}

/* ---------- class access ---------- */
function AccessPanel({ c }: { c: Course }) {
  const { db, update, toast } = useStore()
  const ids = eligible(db, c)
  const [pick, setPick] = useState<string[]>(c.classIds)
  const live = learnerContent(c)
  const save = () => {
    const allowed = pick.filter(id => ids.includes(id))
    update(d => { const x = d.courses.find(y => y.id === c.id); if (!x) return; x.classIds = allowed; audit(d, db.settings.name, 'Course', c.id, c.title, allowed.length ? `Assigned to ${allowed.map(i => db.classes.find(k => k.id === i)?.name ?? i).join(', ')}` : 'Removed from all classes') })
    toast(allowed.length ? 'Class access saved' : 'Course removed from all classes')
  }
  return (
    <div className="grid-2">
      <Panel title="Assign to classes">
        {c.liveVersion === null ? <p className="row" style={{ gap: 8, alignItems: 'flex-start' }}><Lock size={18} aria-hidden /><span>Only approved content can be assigned. Submit this course for approval first.</span></p> : <>
          <p className="muted">Learners in the classes you tick receive approved v{c.liveVersion}. Only your own Class {c.level} {c.subject} sections are listed.</p>
          <div className="checks">{ids.map(id => <label key={id} className="radio"><input type="checkbox" checked={pick.includes(id)} onChange={e => setPick(p => e.target.checked ? [...p, id] : p.filter(x => x !== id))} /><ClassTag id={id} /></label>)}</div>
          {!ids.length && <p className="muted">You don't teach a Class {c.level} {c.subject} section.</p>}
          <div className="form-actions"><Btn kind="primary" icon={Users} onClick={save}>Save access</Btn></div>
        </>}
      </Panel>
      <Panel title="Learner access rules">
        <ul className="bullets small">
          <li>Learners see only the <strong>approved</strong> version (now {c.liveVersion ? `v${c.liveVersion}` : 'none'}), never drafts or versions under review.</li>
          <li>Only learners in assigned classes can open it. Restriction: <strong>{c.rights.access}</strong>.</li>
          <li>Editing an approved course opens a new working version; learners keep the approved one until the new version is approved.</li>
          <li>Rolling back creates a new version that must be approved before learners see it.</li>
        </ul>
        {live && <p className="small muted">Live content: {plural(count(live).ch, 'chapter')}, {plural(count(live).ls, 'lesson')}, {plural(count(live).rs, 'resource')}.</p>}
        <div><Btn small icon={Eye} to={`/courses/${c.id}/preview?v=live`} disabled={!live}>Preview learner view</Btn></div>
      </Panel>
    </div>
  )
}

/* ---------- versions ---------- */
function Versions({ c }: { c: Course }) {
  const { db, update, run, toast } = useStore()
  const [note, setNote] = useState('')
  const [view, setView] = useState<number | null>(null)
  const [back, setBack] = useState<number | null>(null)
  const locked = !editable(c)
  const list = [...c.versions].sort((a, b) => b.no - a.no)
  const shown = c.versions.find(v => v.no === view)
  return (
    <div className="grid-2">
      <Panel flush title="Version history">
        <ol className="list">{!isSaved(c) && <li className="item"><span className="ico sm"><Pencil size={15} aria-hidden /></span><div className="body"><strong>v{c.version} (working copy)</strong><span className="muted small">Unsaved changes by {c.updatedBy}, {fmtStamp(c.updatedAt)}</span></div><Badge tone="accent">Editing</Badge></li>}
          {list.map(v => (
            <li key={v.no} className="item">
              <span className="ico sm"><History size={15} aria-hidden /></span>
              <div className="body"><strong>v{v.no}{v.note && `: ${v.note}`}</strong><span className="muted small">{v.by}, {fmtStamp(v.at)}</span></div>
              {v.no === c.liveVersion && <Badge tone="good">Learners see this</Badge>}
              {v.no === c.version && <Badge tone="accent">Current</Badge>}
              <Btn small icon={Eye} onClick={() => setView(v.no)}>View</Btn>
              {v.no !== c.version && !locked && <Btn small icon={RotateCcw} onClick={() => setBack(v.no)}>Roll back</Btn>}
            </li>
          ))}
        </ol>
        {!list.length && <p className="muted" style={{ padding: '0 20px 14px' }}>No saved versions yet. Versions are saved when you submit, replace a file, roll back or save one yourself.</p>}
      </Panel>
      <Panel title="Save a version">
        <p className="muted small">Saves the working copy as v{c.version} so you can come back to it.</p>
        <Field label="What changed">{id => <input id={id} value={note} disabled={locked || isSaved(c)} placeholder="Added worked examples to lesson 2" onChange={e => setNote(e.target.value)} />}</Field>
        <div><Btn icon={Save} disabled={locked || isSaved(c)} onClick={() => { update(d => { const x = d.courses.find(y => y.id === c.id); if (x) { saveVersion(x, db.settings.name, note.trim() || 'Saved'); audit(d, db.settings.name, 'Course', c.id, c.title, `Saved v${x.version}`, note.trim() || undefined) } }); setNote(''); toast(`Saved as v${c.version}`) }}>Save v{c.version}</Btn></div>
        {isSaved(c) && <p className="muted small">The working copy is already saved as v{c.version}.</p>}
      </Panel>
      {shown && <Modal title={`v${shown.no}: ${shown.content.title}`} onClose={() => setView(null)} wide><Outline content={shown.content} /><p className="muted small">{shown.by}, {fmtStamp(shown.at)}. {shown.note}</p></Modal>}
      {back !== null && <Confirm title={`Roll back to v${back}?`} text={`The content of v${back} is restored as a new version (v${isSaved(c) ? Math.max(...c.versions.map(v => v.no)) + 1 : c.version}). ${!isSaved(c) ? 'Unsaved changes in the working copy are replaced. ' : ''}Learners keep the approved version until the new one is approved.`} action="Roll back"
        onClose={() => setBack(null)} onYes={() => toast(run(d => rollback(d, c.id, back, db.settings.name)) ?? `Restored v${back} as a new version`)} />}
    </div>
  )
}

export function Outline({ content }: { content: CourseContent }) {
  return <ol className="outline">{content.chapters.map((ch, i) => <li key={ch.id}><strong>{i + 1}. {ch.title}</strong><ol>{ch.lessons.map(l => <li key={l.id}>{l.title} <span className="muted small">({plural(l.resources.length, 'resource')})</span></li>)}</ol></li>)}</ol>
}

export function HistoryPanel({ id }: { id: string }) {
  const db = useDB()
  const list = db.audit.filter(a => a.entityId === id)
  return (
    <Panel title="Approval history and audit record">
      {list.length ? <ol className="timeline">{list.map(a => <li key={a.id}><span className="tl-dot" /><div><strong>{a.action}</strong><div className="muted small">{a.by}, {fmtStamp(a.at)}</div>{a.note && <p className="small tl-note">{a.note}</p>}</div></li>)}</ol> : <p className="muted">No history yet.</p>}
    </Panel>
  )
}

/* ---------- learner preview ---------- */
export function CoursePreview() {
  const { id = '' } = useParams()
  const [sp, setSp] = useSearchParams()
  const db = useDB()
  const c = db.courses.find(x => x.id === id)
  const [lessonId, setLessonId] = useState<string | null>(null)
  if (!c) return <Page title="Course not found" back="/courses"><Empty icon={BookOpen} title="This course does not exist" text="It may have been deleted." /></Page>
  const live = learnerContent(c)
  const mode = sp.get('v') === 'live' && live ? 'live' : 'working'
  const content: CourseContent = mode === 'live' ? live! : c
  const lessons = content.chapters.flatMap(ch => ch.lessons.map(l => ({ ch, l })))
  const cur = lessons.find(x => x.l.id === lessonId) ?? lessons[0]
  return (
    <Page title={`Preview: ${content.title}`} back={`/courses/${c.id}`} sub={<span className="row wrap" style={{ gap: 8 }}>{mode === 'live' ? <Badge tone="good">Learner view: approved v{c.liveVersion}</Badge> : <Badge tone="accent">Working copy v{c.version}, not visible to learners</Badge>}</span>}
      actions={<div className="seg" role="group" aria-label="Version"><button type="button" aria-pressed={mode === 'working'} onClick={() => setSp({})}>Working v{c.version}</button><button type="button" aria-pressed={mode === 'live'} disabled={!live} onClick={() => setSp({ v: 'live' })}>Learner view{live ? ` v${c.liveVersion}` : ''}</button></div>}>
      <p className="notice" role="note"><Eye size={18} aria-hidden /><span>Staff preview. Opening it records nothing and changes no visibility.</span></p>
      {!lessons.length ? <Panel><Empty icon={Layers} title="Nothing to preview yet" text="Add a lesson to see the learner view." /></Panel> :
        <div className="reader">
          <nav className="reader-nav panel" aria-label="Course outline">{content.chapters.map((ch, i) => <div key={ch.id}><h3>{i + 1}. {ch.title}</h3><ul>{ch.lessons.map(l => <li key={l.id}><button type="button" aria-current={cur.l.id === l.id} onClick={() => setLessonId(l.id)}>{l.title}</button></li>)}</ul></div>)}</nav>
          <article className="panel reader-body">
            <span className="muted small">{cur.ch.title}</span>
            <h2 style={{ fontSize: '1.5rem' }}>{cur.l.title}</h2>
            {cur.l.summary && <p>{cur.l.summary}</p>}
            <div className="stack" style={{ gap: 10 }}>{cur.l.resources.map(r => <ResourceCard key={r.id} r={r} back={`/courses/${c.id}/preview${mode === 'live' ? '?v=live' : ''}`} />)}</div>
            {!cur.l.resources.length && <p className="muted">This lesson has no resources yet.</p>}
          </article>
        </div>}
    </Page>
  )
}

function ResourceCard({ r, back }: { r: Resource; back: string }) {
  const db = useDB()
  const I = TYPE_ICON[r.type]
  const m = r.materialId ? db.materials.find(x => x.id === r.materialId) : undefined
  return (
    <div className="res-card">
      <span className="ico"><I size={20} aria-hidden /></span>
      <div className="grow"><strong>{r.title}</strong><div className="muted small">{r.type}{r.size !== 'Link' ? `, ${r.size}` : ''}{r.type !== 'Link' && `, ${r.ref}`}</div></div>
      {r.type === 'Link' ? <a className="btn btn-soft btn-sm" href={r.ref} target="_blank" rel="noopener noreferrer">Open link</a>
        : r.type === 'SCORM' && m ? <Btn small icon={MonitorPlay} to={previewPath(m, back)}>Preview as student</Btn>
          : <span className="muted small" title="Files aren't stored by this front end; the LMS file service serves them.">File preview needs the LMS file service</span>}
    </div>
  )
}
