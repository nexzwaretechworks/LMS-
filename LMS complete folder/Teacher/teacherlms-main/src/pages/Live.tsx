import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Ban, Bell, CalendarPlus, Check, Clapperboard, Download, ExternalLink, Pencil, Play, PlugZap, Radio, Users, Video, X } from 'lucide-react'
import type { AttendanceEvent, LiveSession } from '../types'
import { cls, downloadCsv, inClass, periodsOn, uid, useDB, useStore } from '../store'
import { addDays, clock, fmtLong, mins, now, parse, stamp, today } from '../dates'
import { subjectsFor, teaching } from '../content'
import { audit, notify } from '../workflow'
import { plural } from '../util'
import { Badge, Btn, ClassSelect, ClassTag, Confirm, Demo, Empty, Field, Menu, Modal, Page, Panel, Tabs, Tip } from '../ui'

export type LiveState = 'Scheduled' | 'Live now' | 'Ended' | 'Cancelled'
export function liveState(s: LiveSession, at = stamp()): LiveState {
  if (s.cancelled) return 'Cancelled'
  if (s.ended) return 'Ended'
  const start = `${s.date}T${s.start}`
  const endM = mins(s.start) + s.minutes
  const end = `${s.date}T${String(Math.floor(endM / 60)).padStart(2, '0')}:${String(endM % 60).padStart(2, '0')}`
  return at < start ? 'Scheduled' : at < end ? 'Live now' : 'Ended'
}
const TONE = { Scheduled: 'accent', 'Live now': 'good', Ended: 'neutral', Cancelled: 'bad' } as const
const REMINDERS = [{ v: 1440, l: '1 day before' }, { v: 60, l: '1 hour before' }, { v: 30, l: '30 minutes before' }, { v: 10, l: '10 minutes before' }]
const remLabel = (v: number) => REMINDERS.find(r => r.v === v)?.l ?? `${v} min before`

export default function Live() {
  const { db, update, toast } = useStore()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'Upcoming' | 'Past' | 'Cancelled'>('Upcoming')
  const [edit, setEdit] = useState<LiveSession | 'new' | null>(sp.get('new') ? 'new' : null)
  const [room, setRoom] = useState<LiveSession | null>(null)
  const [att, setAtt] = useState<LiveSession | null>(null)
  const [cancel, setCancel] = useState<LiveSession | null>(null)
  const me = db.settings.name
  const sorted = [...db.sessions].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  const of = (t: typeof tab) => sorted.filter(s => { const st = liveState(s); return t === 'Cancelled' ? st === 'Cancelled' : t === 'Past' ? st === 'Ended' : st === 'Scheduled' || st === 'Live now' })
  const list = tab === 'Past' ? of(tab).reverse() : of(tab)
  const picked = sp.get('s')
  const setRec = (sid: string, rid: string, fn: (r: LiveSession['recordings'][number]) => void, msg: string) => { update(d => { const r = d.sessions.find(x => x.id === sid)?.recordings.find(x => x.id === rid); if (r) { fn(r); audit(d, me, 'Live class', sid, r.title, msg) } }); toast(msg) }
  return (
    <Page title="Live Classes" sub="Schedule sessions for your classes, track attendance and manage recordings." actions={<Btn kind="primary" icon={CalendarPlus} onClick={() => setEdit('new')}>Schedule live class</Btn>}>
      <p className="notice notice-warn" role="note"><PlugZap size={18} aria-hidden /><span><strong>No live-class provider is connected.</strong> <em>Demo room</em> sessions run a simulated classroom with simulated attendance. <em>External link</em> sessions open the meeting link you give; attendance isn't tracked for them.</span></p>
      <Tabs label="Sessions" value={tab} onChange={setTab} items={(['Upcoming', 'Past', 'Cancelled'] as const).map(t => ({ id: t, label: t, count: of(t).length }))} />
      {list.length ? <div className="stack" style={{ gap: 12 }}>{list.map(s => {
        const st = liveState(s), c = cls(db, s.classId), size = inClass(db, s.classId).length
        return (
          <article key={s.id} className={`panel session ${picked === s.id ? 'picked' : ''}`} data-hue={c.hue}>
            <div className="session-time"><b>{parse(s.date).toLocaleDateString('en-GB', { day: 'numeric' })}</b><span>{parse(s.date).toLocaleDateString('en-GB', { month: 'short' })}</span><small>{clock(s.start)}</small></div>
            <div className="grow" style={{ minWidth: 0, display: 'grid', gap: 6 }}>
              <div className="row wrap" style={{ gap: 6 }}><strong style={{ fontSize: '1.05rem' }}>{s.title}</strong><Badge tone={TONE[st]}>{st === 'Live now' ? <><Radio size={13} aria-hidden /> Live now</> : st}</Badge>{s.provider === 'Demo room' ? <Demo title="Simulated classroom. Not connected to a video provider.">Demo session</Demo> : <Badge tone="neutral"><ExternalLink size={12} aria-hidden /> External link, not integrated</Badge>}</div>
              <span className="meta small"><ClassTag id={s.classId} /><span>{s.subject}{s.chapter && `, ${s.chapter}`}{s.lesson && `: ${s.lesson}`}</span><span>{fmtLong(s.date)}, {clock(s.start)}, {s.minutes} min</span></span>
              {s.description && <p className="small">{s.description}</p>}
              <span className="meta small">
                {s.reminders.length > 0 && <span><Bell size={13} aria-hidden /> Reminders {s.reminders.map(remLabel).join(', ')}</span>}
                {(st === 'Ended' && s.provider === 'Demo room') && <span><Users size={13} aria-hidden /> {s.attendance.length} of {size} attended</span>}
              </span>
              {s.recordings.length > 0 && <ul className="recs">{s.recordings.map(r => (
                <li key={r.id}><Clapperboard size={15} aria-hidden /><span className="grow">{r.title} <span className="muted">({r.minutes} min)</span></span>
                  <Badge tone={r.status === 'Approved' ? 'good' : r.status === 'Rejected' ? 'bad' : 'warn'}>{r.status}</Badge>
                  {r.status === 'Approved' && <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={r.shared} onChange={e => setRec(s.id, r.id, x => { x.shared = e.target.checked }, e.target.checked ? `Recording shared with ${c.name}` : 'Recording hidden from students')} />Shared with class</label>}
                  {r.status === 'Pending review' && <><Btn small icon={Check} onClick={() => setRec(s.id, r.id, x => { x.status = 'Approved' }, 'Recording approved')}>Approve</Btn><Btn small kind="plain" icon={X} onClick={() => setRec(s.id, r.id, x => { x.status = 'Rejected'; x.shared = false }, 'Recording rejected')}>Reject</Btn></>}
                </li>))}</ul>}
            </div>
            <div className="row wrap session-actions">
              {st === 'Live now' || (st === 'Scheduled' && s.date === today()) ? (s.provider === 'Demo room' ? <Btn kind="primary" icon={Play} onClick={() => setRoom(s)}>Start demo session</Btn> : <a className="btn btn-primary" href={s.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden /><span>Open link</span></a>) : null}
              {st === 'Ended' && s.provider === 'Demo room' && <Btn icon={Users} onClick={() => setAtt(s)}>Attendance</Btn>}
              {st === 'Scheduled' && <Menu trigger={p => <Btn {...p}>Manage</Btn>} items={[
                { label: 'Edit details', icon: Pencil, onClick: () => setEdit(s) },
                { label: 'Send reminder now', icon: Bell, onClick: () => { update(d => { notify(d, 'live', `Reminder: ${s.title}`, `${cls(d, s.classId).name}, ${fmtLong(s.date)} at ${clock(s.start)}`, `/live?s=${s.id}`); audit(d, me, 'Live class', s.id, s.title, 'Reminder sent') }); toast(`Reminder recorded for ${c.name}`) } },
                { label: 'Cancel session', icon: Ban, danger: true, onClick: () => setCancel(s) },
              ]} />}
            </div>
          </article>
        )
      })}</div> : <Panel><Empty mascot={tab === 'Upcoming'} icon={Video} title={tab === 'Upcoming' ? 'No live classes coming up' : `No ${tab.toLowerCase()} sessions`} text="Schedule a session for one of your classes. Students get reminders before it starts." action={tab === 'Upcoming' && <Btn kind="primary" icon={CalendarPlus} onClick={() => setEdit('new')}>Schedule live class</Btn>} /></Panel>}
      <Tip title="Recordings need your approval">Students only see a recording after you approve it and choose to share it with the class.</Tip>
      {edit && <SessionForm s={edit === 'new' ? null : edit} onClose={() => { setEdit(null); if (sp.get('new')) setSp({}) }} />}
      {room && <DemoRoom s={room} onClose={() => setRoom(null)} />}
      {att && <AttendanceModal s={att} onClose={() => setAtt(null)} />}
      {cancel && <Confirm title="Cancel this session?" text={`${cls(db, cancel.classId).name} students will be told “${cancel.title}” is cancelled.`} action="Cancel session" onClose={() => setCancel(null)} onYes={() => { update(d => { const x = d.sessions.find(y => y.id === cancel.id); if (x) { x.cancelled = true; audit(d, me, 'Live class', x.id, x.title, 'Cancelled'); notify(d, 'live', `Cancelled: ${x.title}`, `${cls(d, x.classId).name}, ${fmtLong(x.date)}`, '/live') } }); toast('Session cancelled') }} />}
    </Page>
  )
}

function SessionForm({ s, onClose }: { s: LiveSession | null; onClose: () => void }) {
  const { db, update, toast } = useStore()
  const mine = teaching(db).map(t => t.classId)
  const [f, setF] = useState({ title: s?.title ?? '', classId: s?.classId ?? mine[0] ?? '', subject: s?.subject ?? subjectsFor(db, s?.classId ?? mine[0] ?? '')[0] ?? '', chapter: s?.chapter ?? '', lesson: s?.lesson ?? '', date: s?.date ?? addDays(today(), 1), start: s?.start ?? '16:00', minutes: String(s?.minutes ?? 45), description: s?.description ?? '', reminders: s?.reminders ?? [60, 10], provider: s?.provider ?? 'Demo room' as LiveSession['provider'], link: s?.link ?? '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const chapters = (db.syllabus[f.classId] ?? []).map(c => c.title)
  const lessons = db.courses.filter(c => c.classIds.includes(f.classId) && c.liveVersion).flatMap(c => c.versions.find(v => v.no === c.liveVersion)!.content.chapters.filter(ch => ch.title === f.chapter).flatMap(ch => ch.lessons.map(l => l.title)))
  const timetable = (() => { const day = parse(f.date).getDay(); return periodsOn(db, day).find(p => mins(p.start) < mins(f.start) + Number(f.minutes) && mins(f.start) < mins(p.end)) })()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const bad: Record<string, string> = {}
    if (!f.title.trim()) bad.title = 'Give the session a title.'
    if (!(Number(f.minutes) >= 10 && Number(f.minutes) <= 180)) bad.minutes = 'Between 10 and 180 minutes.'
    if (!f.date || !f.start) bad.when = 'Choose a date and start time.'
    else if (`${f.date}T${f.start}` <= stamp()) bad.when = 'Choose a time in the future.'
    const clash = db.sessions.find(x => x.id !== s?.id && !x.cancelled && x.date === f.date && mins(x.start) < mins(f.start) + Number(f.minutes) && mins(f.start) < mins(x.start) + x.minutes)
    if (!bad.when && clash) bad.when = `Clashes with “${clash.title}” at ${clock(clash.start)}.`
    if (f.provider === 'External link' && !/^https:\/\/\S+\.\S+/.test(f.link.trim())) bad.link = 'Enter the meeting address, starting with https://'
    setErr(bad)
    if (Object.keys(bad).length) return
    const fields = { title: f.title.trim(), classId: f.classId, subject: f.subject, chapter: f.chapter, lesson: f.lesson, date: f.date, start: f.start, minutes: Number(f.minutes), description: f.description.trim(), reminders: [...f.reminders].sort((a, b) => b - a), provider: f.provider, link: f.provider === 'External link' ? f.link.trim() : '' }
    update(d => {
      const x = d.sessions.find(y => y.id === s?.id)
      if (x) { Object.assign(x, fields); audit(d, db.settings.name, 'Live class', x.id, x.title, 'Rescheduled or edited') }
      else { const id = uid(); d.sessions.push({ id, ...fields, cancelled: false, ended: false, attendance: [], recordings: [] }); audit(d, db.settings.name, 'Live class', id, fields.title, 'Scheduled'); notify(d, 'live', `Live class scheduled: ${fields.title}`, `${cls(d, fields.classId).name}, ${fmtLong(fields.date)} at ${clock(fields.start)}`, `/live?s=${id}`) }
    })
    toast(s ? 'Session updated' : `Scheduled for ${cls(db, f.classId).name}. Reminders are set.`)
    onClose()
  }
  return (
    <Modal title={s ? 'Edit live class' : 'Schedule live class'} onClose={onClose} wide>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Title" required wide error={err.title}>{id => <input id={id} value={f.title} placeholder="Gauss’s law: worked problems" onChange={e => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label="Class" required hint="Only your assigned classes.">{id => <ClassSelect id={id} ids={mine} value={f.classId} onChange={v => setF({ ...f, classId: v, subject: subjectsFor(db, v)[0] ?? '', chapter: '', lesson: '' })} />}</Field>
        <Field label="Subject" required>{id => <select id={id} value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })}>{subjectsFor(db, f.classId).map(x => <option key={x}>{x}</option>)}</select>}</Field>
        <Field label="Chapter">{id => <select id={id} value={f.chapter} onChange={e => setF({ ...f, chapter: e.target.value, lesson: '' })}><option value="">Not linked</option>{chapters.map(x => <option key={x}>{x}</option>)}</select>}</Field>
        <Field label="Lesson" hint={f.chapter && !lessons.length ? 'No approved course lesson for this chapter in this class.' : 'From approved courses assigned to this class.'}>{id => <select id={id} value={f.lesson} disabled={!lessons.length} onChange={e => setF({ ...f, lesson: e.target.value })}><option value="">Not linked</option>{lessons.map(x => <option key={x}>{x}</option>)}</select>}</Field>
        <Field label="Date" required error={err.when}>{id => <input id={id} type="date" value={f.date} min={today()} onChange={e => setF({ ...f, date: e.target.value })} />}</Field>
        <Field label="Start time" required hint={timetable ? `Overlaps your ${cls(db, timetable.classId).name} timetable period (${clock(timetable.start)}).` : undefined}>{id => <input id={id} type="time" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} />}</Field>
        <Field label="Duration (minutes)" required error={err.minutes}>{id => <input id={id} type="number" min={10} max={180} value={f.minutes} onChange={e => setF({ ...f, minutes: e.target.value })} />}</Field>
        <Field label="Description" wide>{id => <textarea id={id} value={f.description} placeholder="What students should prepare" onChange={e => setF({ ...f, description: e.target.value })} />}</Field>
        <div className="field wide"><span className="strong small">Reminders to students</span><div className="checks">{REMINDERS.map(r => <label key={r.v} className="radio"><input type="checkbox" checked={f.reminders.includes(r.v)} onChange={e => setF({ ...f, reminders: e.target.checked ? [...f.reminders, r.v] : f.reminders.filter(x => x !== r.v) })} />{r.l}</label>)}</div><p className="hint">Reminders are recorded here; sending them needs the LMS notification service.</p></div>
        <div className="field wide"><span className="strong small">Where it happens</span>
          <label className="radio"><input type="radio" name="prov" checked={f.provider === 'Demo room'} onChange={() => setF({ ...f, provider: 'Demo room' })} /><span>Demo room <Demo>Simulated</Demo><br /><span className="muted small">Try the full flow with simulated attendance. No video is streamed.</span></span></label>
          <label className="radio"><input type="radio" name="prov" checked={f.provider === 'External link'} onChange={() => setF({ ...f, provider: 'External link' })} /><span>External meeting link<br /><span className="muted small">Paste a link from your school's meeting tool. Attendance isn't tracked.</span></span></label>
        </div>
        {f.provider === 'External link' && <Field label="Meeting link" required wide error={err.link}>{id => <input id={id} inputMode="url" placeholder="https://" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />}</Field>}
        <div className="form-actions"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit">{s ? 'Save changes' : 'Schedule'}</Btn></div>
      </form>
    </Modal>
  )
}

/** Simulated classroom: students "join" over a few seconds; ending saves attendance events and a recording for review. */
function DemoRoom({ s, onClose }: { s: LiveSession; onClose: () => void }) {
  const { db, update, toast } = useStore()
  const roster = inClass(db, s.classId)
  const [joined, setJoined] = useState<{ id: string; at: string }[]>([])
  const [secs, setSecs] = useState(0)
  const order = useRef(roster.filter((_, i) => (i * 7 + 3) % 10 < 8).map(x => x.id))
  useEffect(() => {
    const t = setInterval(() => {
      setSecs(x => x + 1)
      setJoined(j => j.length >= order.current.length ? j : [...j, ...order.current.slice(j.length, j.length + 2).map(id => ({ id, at: clockNow() }))])
    }, 700)
    return () => clearInterval(t)
  }, [])
  const end = () => {
    const ev: AttendanceEvent[] = joined.map((j, i) => ({ studentId: j.id, joined: j.at, left: clockNow(), minutes: Math.max(1, s.minutes - (i % 5)) }))
    update(d => {
      const x = d.sessions.find(y => y.id === s.id); if (!x) return
      x.ended = true; x.attendance = ev
      x.recordings.push({ id: uid(), title: `${x.title} (recording)`, minutes: s.minutes, status: 'Pending review', shared: false })
      audit(d, db.settings.name, 'Live class', x.id, x.title, 'Ended (demo session)', `${ev.length} of ${roster.length} attended`)
    })
    toast(`Session ended. ${ev.length} attended. The recording is waiting for your review.`)
    onClose()
  }
  return (
    <Modal title={`Demo room: ${s.title}`} onClose={onClose} wide>
      <p className="notice notice-warn" style={{ margin: 0 }}><Demo>Simulation</Demo><span>No camera, microphone or video provider is used. Students joining below are simulated.</span></p>
      <div className="room">
        <div className="room-stage"><Radio size={28} aria-hidden /><strong>Live, {Math.floor(secs * 0.7 / 60)}:{String(Math.floor(secs * 0.7) % 60).padStart(2, '0')}</strong><span className="muted small">{cls(db, s.classId).name}, {s.lesson || s.chapter || s.subject}</span></div>
        <div><h3>Joined ({joined.length} of {roster.length})</h3><ul className="joined" aria-live="polite">{joined.map(j => <li key={j.id}>{db.students.find(x => x.id === j.id)?.name} <span className="muted small">{j.at}</span></li>)}</ul></div>
      </div>
      <div className="form-actions"><Btn onClick={onClose}>Leave without ending</Btn><Btn kind="danger" onClick={end}>End session for everyone</Btn></div>
    </Modal>
  )
}
const clockNow = () => { const d = now(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

function AttendanceModal({ s, onClose }: { s: LiveSession; onClose: () => void }) {
  const db = useDB()
  const roster = inClass(db, s.classId)
  const absent = roster.filter(x => !s.attendance.some(a => a.studentId === x.id))
  const name = (id: string) => db.students.find(x => x.id === id)?.name ?? 'Unknown'
  const csv = () => downloadCsv(`attendance-${s.date}-${s.classId}.csv`, [['Student', 'Joined', 'Left', 'Minutes'], ...s.attendance.map(a => [name(a.studentId), a.joined, a.left, a.minutes]), ...absent.map(x => [x.name, '', '', 0])])
  return (
    <Modal title={`Attendance: ${s.title}`} onClose={onClose} wide>
      <div className="row wrap between"><span className="row wrap" style={{ gap: 6 }}><ClassTag id={s.classId} /><span className="muted small">{fmtLong(s.date)}, {clock(s.start)}</span><Demo>Simulated attendance</Demo></span><Btn small icon={Download} onClick={csv}>Download CSV</Btn></div>
      <div className="facts"><div><b>{s.attendance.length}</b><span>Attended</span></div><div><b>{absent.length}</b><span>Absent</span></div><div><b>{roster.length ? Math.round((s.attendance.length / roster.length) * 100) : 0}%</b><span>Attendance</span></div><div><b>{s.attendance.filter(a => a.minutes < s.minutes * 0.75).length}</b><span>Left early or joined late</span></div></div>
      <div className="scroll" style={{ maxHeight: 340 }}><table><thead><tr><th>Student</th><th>Joined</th><th>Left</th><th className="r">Minutes</th></tr></thead>
        <tbody>{[...s.attendance].sort((a, b) => a.joined.localeCompare(b.joined)).map(a => <tr key={a.studentId}><td className="strong">{name(a.studentId)}</td><td className="num">{clock(a.joined)}</td><td className="num">{clock(a.left)}</td><td className="r num">{a.minutes}{a.minutes < s.minutes * 0.75 && <Badge tone="warn">short</Badge>}</td></tr>)}</tbody></table></div>
      {absent.length > 0 && <p className="small"><strong>Absent:</strong> {absent.map(x => x.name).join(', ')}</p>}
      <p className="small muted">{plural(s.attendance.length, 'join event')} recorded in the demo room.</p>
    </Modal>
  )
}
