import { Link } from 'react-router-dom'
import { ArrowRight, Bell, BookOpen, CalendarClock, CircleCheck, ClipboardCheck, ClipboardList, Database, FileCheck2, GraduationCap, LifeBuoy, ListChecks, MessageSquare, School, Send, Sparkles, TrendingUp, Upload, Users, Video, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { average, bands, cls, inClass, notices, nowMins, pendingOf, pendingTotal, periodsOn, shownNotes, stateOf, useStore } from '../store'
import { clock, fmtLong, fmtStamp, mins, now, stamp, today } from '../dates'
import { completion, needsSupport, syllabusPct } from '../analytics'
import { phase } from '../marking'
import { liveState } from './Live'
import { BandBar, BandLegend, Btn, ClassMark, ClassTag, Demo, Empty, Kpi, Mascot, Panel } from '../ui'

const START = 8 * 60 + 30, END = 15 * 60 + 30
const pct = (m: number) => `${((m - START) / (END - START)) * 100}%`
const at = (m: number, len?: number) => ({ '--x': pct(m), ...(len ? { '--w': `${(len / (END - START)) * 100}%` } : {}) }) as CSSProperties
const pc = (v: number | null) => v === null ? '–' : `${v}%`
/** 10:15 – 11:15 AM: the first half-day mark is dropped when both match. */
const span = (a: string, b: string) => { const x = clock(a), y = clock(b); return `${x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x} – ${y}` }
const ICON = { review: ClipboardCheck, message: MessageSquare }

const QUICK = [
  { label: 'Create Assignment', icon: ClipboardList, to: '/assignments?new=1' },
  { label: 'Create Quiz', icon: ListChecks, to: '/quizzes/new' },
  { label: 'Create Exam', icon: FileCheck2, to: '/exams/new' },
  { label: 'Build a Course', icon: BookOpen, to: '/courses?new=1' },
  { label: 'Upload Material', icon: Upload, to: '/library/upload' },
  { label: 'Schedule Live Class', icon: Video, to: '/live?new=1' },
  { label: 'Add Question', icon: Database, to: '/question-bank?new=1' },
  { label: 'AI Assistant', icon: Sparkles, to: '/ai' },
  { label: 'Send Message', icon: Send, to: '/messages?new=1' },
]
const GUIDE = [
  { label: 'Build a course and submit it for approval', to: '/courses' },
  { label: 'Add questions to the Question Bank', to: '/question-bank' },
  { label: 'Assemble and publish an exam', to: '/exams' },
  { label: 'Draft a lesson plan with the AI Assistant', to: '/ai' },
  { label: 'Schedule a live class', to: '/live' },
]

export default function Dashboard() {
  const { db, update } = useStore()
  const t = nowMins(), hr = now().getHours()
  const periods = periodsOn(db, now().getDay())
  const current = periods.find(p => mins(p.start) <= t && t < mins(p.end))
  const next = periods.find(p => mins(p.start) > t)
  const focus = current ?? next
  const list = notices(db)
  const hours = Array.from({ length: 7 }, (_, i) => 9 + i)
  const st = stamp()
  const exams = db.exams.filter(e => e.published && phase(e, st) !== 'Closed').sort((a, b) => a.opens.localeCompare(b.opens))
  const lives = db.sessions.filter(s => { const x = liveState(s, st); return x === 'Scheduled' || x === 'Live now' }).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  const support = needsSupport(db)
  const recent = db.assignments.flatMap(a => a.submissions.map(x => ({ a, x, s: db.students.find(y => y.id === x.studentId) }))).filter(r => r.s)
    .sort((p, q) => Number(p.x.mark !== null) - Number(q.x.mark !== null) || Number(q.x.at.startsWith('Today')) - Number(p.x.at.startsWith('Today'))).slice(0, 6)
  const toMark = db.exams.reduce((n, e) => n + e.attempts.filter(a => Object.values(a.scores).some(v => v === null)).length, 0)
  const all = bands(db.students)

  return (
    <div className="page">
      <section className="welcome" aria-label="Welcome">
        <div className="welcome-text">
          <span className="eyebrow">ALS Teacher Portal</span>
          <h1>Good {hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, {db.settings.name}</h1>
          <p className="muted">{fmtLong(today())}. {periods.length ? `${periods.length} lessons today` : 'No lessons today'}{lives.filter(l => l.date === today()).length ? `, ${lives.filter(l => l.date === today()).length} live class` : ''}{pendingTotal(db) ? `, ${pendingTotal(db)} submissions to review` : ''}.</p>
          {!db.settings.guideDone && <div className="guide">
            <div className="row between"><strong>Get started with the new teaching tools</strong><button type="button" className="icon-btn" aria-label="Hide the getting started guide" onClick={() => update(d => { d.settings.guideDone = true })}><X size={16} /></button></div>
            <ol>{GUIDE.map(g => <li key={g.to}><Link to={g.to}>{g.label} <ArrowRight size={14} aria-hidden /></Link></li>)}</ol>
          </div>}
        </div>
        <Mascot size={300}className="welcome-mascot" />
      </section>

      <div className="kpis kpis-5">
        <Kpi icon={School} value={db.classes.length} label="Assigned classes" to="/classes" />
        <Kpi icon={Users} value={db.students.length} label="Total students" to="/students" />
        <Kpi icon={ClipboardCheck} value={pendingTotal(db)} label="Pending assignments" note="Submissions to review" to="/assignments" tone="warn" />
        <Kpi icon={GraduationCap} value={exams.length} label="Upcoming exams" note={exams[0] ? `Next: ${fmtStamp(exams[0].opens)}` : undefined} to="/exams" />
        <Kpi icon={Video} value={lives.length} label="Upcoming live classes" note={lives[0] ? `Next: ${fmtStamp(`${lives[0].date}T${lives[0].start}`)}` : undefined} to="/live" tone="good" />
      </div>

      <section className="day" aria-label="Today's schedule">
        <div className="day-head">
          <div>
            <h2 style={{ color: '#fff' }}>Today's schedule</h2>
            <p className="muted" style={{ marginTop: 4 }}>{periods.length ? `${periods.length} timetabled lessons.` : 'No lessons today.'} <Link className="link" to="/schedule" style={{ marginLeft: 6 }}>View week <ArrowRight size={15} /></Link></p>
          </div>
          <div className="day-stats">
            <Link to="/library"><b>{db.materials.length}</b><span>Materials</span></Link>
            <Link to="/courses"><b>{db.courses.length}</b><span>Courses</span></Link>
            <Link to="/exams"><b>{toMark}</b><span>Exam scripts to mark</span></Link>
          </div>
        </div>
        <div className="strip">
          {hours.map(h => <span key={h} className="hours"><span className="hr" style={at(h * 60)}>{((h + 11) % 12) + 1}:00</span><span className="hl" style={at(h * 60)} /></span>)}
          {periods.map(p => {
            const c = cls(db, p.classId), past = mins(p.end) <= t, live = p === current
            return (
              <Link key={p.start} to={`/classes/${p.classId}`} className={`lesson ${past ? 'past' : ''}`} data-hue={c.hue} style={at(mins(p.start), mins(p.end) - mins(p.start))}>
                <strong>{c.name}</strong>
                <span>{span(p.start, p.end)}<br />{live ? 'On now' : past ? 'Finished' : c.room}</span>
              </Link>
            )
          })}
          {t > START && t < END && <span className="nowline" style={at(t)}><b>{clock(`${hr}:${now().getMinutes()}`)}</b></span>}
        </div>
        <div className="nowbar">
          {focus ? <>
            <p>{current ? <><strong>{cls(db, focus.classId).name} is on now.</strong> <span className="muted">Ends in {mins(focus.end) - t} minutes, {cls(db, focus.classId).room}.</span></> : <><strong>Next: {cls(db, focus.classId).name}</strong> <span className="muted">at {clock(focus.start)}, {cls(db, focus.classId).room}.</span></>}</p>
            <div className="row wrap"><Btn kind="primary" to={`/classes/${focus.classId}`}>Open class</Btn></div>
          </> : <p className="muted">No more lessons today.</p>}
        </div>
      </section>

      <div className="grid-2">
        <Panel title="Needs your attention" flush>
          {list.length ? (
            <ul className="list">
              {list.map(n => {
                const I = ICON[n.kind]
                return (
                  <li key={n.id} className="item">
                    <span className="ico"><I size={19} aria-hidden /></span>
                    <div className="body"><strong>{n.text}</strong><span className="muted small clip">{n.detail}</span></div>
                    <Btn small to={n.to}>{n.action}</Btn>
                  </li>
                )
              })}
            </ul>
          ) : <Empty icon={CircleCheck} title="All caught up" text="Work is reviewed and messages are read." />}
        </Panel>
        <Panel title="Quick actions">
          <div className="quick">{QUICK.map(q => <Link key={q.label} to={q.to}><q.icon size={21} aria-hidden />{q.label}</Link>)}</div>
        </Panel>
      </div>

      <div className="grid-2">
        <Panel flush title="Recent student submissions" action={<Link className="link" to="/assignments">All assignments <ArrowRight size={15} /></Link>}>
          <ul className="list">{recent.map(({ a, x, s }) => (
            <li key={a.id + x.studentId} className="item"><span className="ico" data-hue={cls(db, a.classId).hue}><ClipboardList size={18} aria-hidden /></span>
              <div className="body"><strong>{s!.name}</strong><span className="meta small"><span className="clip">{a.title}</span><ClassTag id={a.classId} /><span>{x.at}</span></span></div>
              {x.mark === null ? <Btn small to={`/assignments/${a.id}?review=${x.studentId}`}>Review</Btn> : <span className="num small strong">{x.mark}/{a.maxMark}</span>}</li>
          ))}</ul>
        </Panel>
        <Panel title={<span className="row wrap" style={{ gap: 8 }}>Student performance overview <Demo /></span>} action={<Link className="link" to="/reports">Reports <ArrowRight size={15} /></Link>}>
          <div className="row wrap between"><div><span className="big-num">{average(db.students) ?? '–'}%</span><p className="muted small">average in the latest test, all classes</p></div>
            <Link to="/students?support=1" className="support-pill"><LifeBuoy size={18} aria-hidden /><span><b>{support.length}</b> may need support</span></Link></div>
          <BandBar data={all} label="All students" /><BandLegend data={all} />
          {support.slice(0, 3).map(({ s, reasons }) => <div key={s.id} className="row small" style={{ gap: 8 }}><Link className="name-btn" to={`/students/${s.id}`}>{s.name}</Link><span className="muted clip">{reasons.join(', ')}</span></div>)}
        </Panel>
      </div>

      <Panel flush title="Class-wise progress" action={<span className="small muted">Syllabus covered, latest test average and work submitted</span>}>
        <div className="scroll"><table className="progress-table">
          <thead><tr><th>Class</th><th>Syllabus covered</th><th>Latest test average</th><th>Assignment completion</th></tr></thead>
          <tbody>{db.classes.map(c => { const sy = syllabusPct(db, c.id), av = average(inClass(db, c.id)), co = completion(db, c.id); return (
            <tr key={c.id} data-hue={c.hue}><td><Link to={`/classes/${c.id}`}><ClassTag id={c.id} /></Link></td>
              {[sy, av, co].map((v, i) => <td key={i}><span className="row" style={{ gap: 10 }}><span className="meter" style={{ flex: 1, minWidth: 70 }}><span style={{ width: `${v ?? 0}%` }} /></span><span className="num strong" style={{ width: 40, textAlign: 'right' }}>{v === null ? '–' : `${v}%`}</span></span></td>)}</tr>) })}</tbody>
        </table></div>
      </Panel>

      <div className="grid-even">
        <Panel flush title="Upcoming exams and live classes">
          <ul className="list">
            {exams.slice(0, 3).map(e => <li key={e.id} className="item"><span className="ico" data-hue={cls(db, e.classId).hue}><GraduationCap size={18} aria-hidden /></span><div className="body"><Link to={`/exams/${e.id}`}><strong>{e.title}</strong></Link><span className="meta small"><ClassTag id={e.classId} /><span>{phase(e, st) === 'Open' ? 'Open now' : `Opens ${fmtStamp(e.opens)}`}</span></span></div></li>)}
            {lives.slice(0, 3).map(l => <li key={l.id} className="item"><span className="ico" data-hue={cls(db, l.classId).hue}><Video size={18} aria-hidden /></span><div className="body"><Link to={`/live?s=${l.id}`}><strong>{l.title}</strong></Link><span className="meta small"><ClassTag id={l.classId} /><span>{fmtStamp(`${l.date}T${l.start}`)}</span>{l.provider === 'Demo room' && <Demo>Demo session</Demo>}</span></div></li>)}
          </ul>
          {!exams.length && !lives.length && <Empty icon={CalendarClock} title="Nothing scheduled" text="Upcoming exams and live classes will appear here." />}
        </Panel>
        <Panel flush title="Recent notifications and activity" action={<Link className="link" to="/notifications">All <ArrowRight size={15} /></Link>}>
          <ul className="list">
            {shownNotes(db).slice(0, 4).map(n => <li key={n.id} className={`item note ${n.read ? '' : 'unread'}`}><span className="ico"><Bell size={17} aria-hidden /></span><div className="body"><Link to={n.to}><strong>{n.title}</strong></Link><span className="muted small">{fmtStamp(n.at)}</span></div></li>)}
            {db.activity.slice(0, 3).map(a => <li key={a.id} className="item"><span className="ico" data-hue={cls(db, a.classId).hue}><TrendingUp size={17} aria-hidden /></span><div className="body"><strong>{a.text}</strong><span className="meta small"><ClassTag id={a.classId} /><span>{a.at}</span></span></div></li>)}
          </ul>
        </Panel>
      </div>

      <section className="stack" style={{ gap: 12 }}>
        <div className="row between"><h2>Class pulse</h2><Link className="link" to="/reports">Full report <ArrowRight size={15} /></Link></div>
        <div className="pulse">
          {db.classes.map(c => {
            const n = db.assignments.filter(a => a.classId === c.id && stateOf(a) === 'Active').length
            return (
              <Link key={c.id} to={`/classes/${c.id}`} data-hue={c.hue}>
                <div className="row"><ClassMark c={c} /><div><strong>{c.name}</strong><div className="muted small">{inClass(db, c.id).length} students, {n || 'no'} active {n === 1 ? 'assignment' : 'assignments'}</div></div></div>
                <dl><div><dt>To review</dt><dd>{db.assignments.filter(a => a.classId === c.id).reduce((s, a) => s + pendingOf(a), 0)}</dd></div><div><dt>Latest test</dt><dd>{pc(average(inClass(db, c.id)))}</dd></div></dl>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
