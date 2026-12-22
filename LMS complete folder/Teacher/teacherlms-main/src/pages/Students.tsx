import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { BookOpenCheck, CalendarCheck, CircleAlert, ClipboardList, GraduationCap, LifeBuoy, Search, Send, ShieldX, TrendingUp, Users } from 'lucide-react'
import { bandOf, cls, latest, subjectAverages, useDB } from '../store'
import { fmt } from '../dates'
import { teaching } from '../content'
import { assignmentHistory, attendance, chapterProgress, examHistory, supportReasons } from '../analytics'
import { Badge, Btn, ClassSelect, ClassTag, Columns, Demo, Empty, HBars, Kpi, Page, Panel, Spark, Tabs } from '../ui'
import { BandBadge } from './Insights'

/** All students in the teacher's assigned classes. Students from other sections are never listed. */
export function Students() {
  const db = useDB()
  const [sp, setSp] = useSearchParams()
  const mine = teaching(db).map(t => t.classId)
  const q = sp.get('q') ?? ''
  const cl = mine.includes(sp.get('class') ?? '') ? sp.get('class')! : 'all'
  const [band, setBand] = useState('all')
  const [support, setSupport] = useState(sp.get('support') === '1')
  const set = (k: string, v: string) => setSp(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  const all = db.students.filter(s => mine.includes(s.classId))
  const list = all.filter(s => (cl === 'all' || s.classId === cl) && s.name.toLowerCase().includes(q.toLowerCase()) && (band === 'all' || bandOf(s) === band) && (!support || supportReasons(db, s).length > 0))
    .sort((a, b) => a.classId.localeCompare(b.classId) || a.roll - b.roll)
  return (
    <Page title="Students" sub={<span className="row wrap" style={{ gap: 8 }}>{all.length} students in your {mine.length} assigned classes<Demo /></span>}>
      <div className="filters">
        <div className="search"><Search size={17} aria-hidden /><input type="search" aria-label="Search students" placeholder="Search by name" value={q} onChange={e => set('q', e.target.value)} /></div>
        <ClassSelect all ids={mine} value={cl} onChange={v => set('class', v === 'all' ? '' : v)} />
        <select aria-label="Score band" value={band} onChange={e => setBand(e.target.value)}><option value="all">All bands</option><option>Excellent</option><option>Good</option><option>Needs attention</option></select>
        <label className="radio" style={{ alignItems: 'center' }}><input type="checkbox" checked={support} onChange={e => setSupport(e.target.checked)} />Needs academic support</label>
      </div>
      <Panel flush title={`${list.length} ${list.length === 1 ? 'student' : 'students'}`}>
        {list.length ? <div className="scroll"><table>
          <thead><tr><th>Student</th><th>Class</th><th>Last 5 tests</th><th className="r">Latest</th><th className="r">Attendance</th><th>Band</th><th>Support</th></tr></thead>
          <tbody>{list.map(s => { const r = supportReasons(db, s), att = attendance(db, s); return (
            <tr key={s.id} className="click"><td><Link className="name-btn" to={`/students/${s.id}`}>{s.name}</Link><div className="muted small">Roll {s.roll}</div></td><td><ClassTag id={s.classId} /></td><td><Spark values={s.tests} /></td>
              <td className="r num strong">{latest(s) === null ? '–' : `${latest(s)}%`}</td><td className="r num">{att === null ? '–' : `${att}%`}</td><td><BandBadge s={s} /></td>
              <td>{r.length ? <Badge tone="warn"><LifeBuoy size={12} aria-hidden /> {r.length} {r.length === 1 ? 'reason' : 'reasons'}</Badge> : <span className="muted small">–</span>}</td></tr>) })}</tbody>
        </table></div> : <Empty icon={Users} title="No students match" text="Clear the search or change the filters." action={<Btn onClick={() => { setSp({}); setBand('all'); setSupport(false) }}>Clear filters</Btn>} />}
      </Panel>
    </Page>
  )
}

type Tab = 'overview' | 'chapters' | 'assignments' | 'exams'
export function StudentProfile() {
  const { id = '' } = useParams()
  const db = useDB()
  const [tab, setTab] = useState<Tab>('overview')
  const s = db.students.find(x => x.id === id)
  // Not found and not in an assigned class look the same, so a direct link reveals nothing.
  if (!s || !teaching(db).some(t => t.classId === s.classId)) return <Page title="Student unavailable" back="/students"><Empty icon={ShieldX} title="You can't view this student" text="They don't exist, or they aren't in one of your assigned classes." action={<Btn to="/students">All students</Btn>} /></Page>
  const c = cls(db, s.classId)
  const att = attendance(db, s), reasons = supportReasons(db, s), chapters = chapterProgress(db, s), work = assignmentHistory(db, s), exams = examHistory(db, s)
  const graded = work.filter(w => w.sub?.mark != null)
  const workAvg = graded.length ? Math.round(graded.reduce((n, w) => n + (w.sub!.mark! / w.a.maxMark) * 100, 0) / graded.length) : null
  return (
    <Page title={s.name} back="/students" sub={<span className="row wrap" style={{ gap: 8 }}><ClassTag id={s.classId} /><span className="muted small">Roll {s.roll}. {s.guardian}{s.phone && `, ${s.phone}`}</span><BandBadge s={s} /><Demo /></span>}
      actions={<><Btn icon={Send} to={`/messages?new=1&to=${s.id}`}>Message guardian</Btn><Btn to={`/classes/${s.classId}`}>Open {c.name}</Btn></>}>
      {reasons.length > 0 && <p className="notice notice-warn" role="note"><LifeBuoy size={18} aria-hidden /><span><strong>May need academic support:</strong> {reasons.join('; ')}.</span></p>}
      <div className="kpis">
        <Kpi icon={TrendingUp} value={latest(s) === null ? '–' : `${latest(s)}%`} label={`Latest ${c.subject} test`} note={s.tests.length > 1 ? `${s.tests.at(-1)! - s.tests.at(-2)! >= 0 ? '+' : ''}${s.tests.at(-1)! - s.tests.at(-2)!} on previous` : undefined} />
        <Kpi icon={CalendarCheck} value={att === null ? '–' : `${att}%`} label="Attendance" tone={att !== null && att < 85 ? 'warn' : 'good'} />
        <Kpi icon={ClipboardList} value={`${work.filter(w => w.sub).length}/${work.filter(w => w.status !== 'Not open').length}`} label="Assignments submitted" note={workAvg === null ? undefined : `Average ${workAvg}%`} />
        <Kpi icon={GraduationCap} value={exams.filter(e => e.best).length} label="Exams taken" />
      </div>
      <Tabs label="Profile sections" value={tab} onChange={setTab} items={[{ id: 'overview', label: 'Performance' }, { id: 'chapters', label: 'Chapter progress' }, { id: 'assignments', label: 'Assignment history', count: work.length }, { id: 'exams', label: 'Exam history', count: exams.length }]} />
      {tab === 'overview' && <div className="grid-even">
        <Panel title="Subject-wise, latest test (%)">{s.tests.length ? <Columns label={`${s.name} by subject`} data={subjectAverages([s])} highlight={c.subject} /> : <p className="muted">No scores yet.</p>}</Panel>
        <Panel title={`${c.subject} test trend`}>{s.tests.length > 1 ? <><Spark values={s.tests} /><table><thead><tr>{s.tests.map((_, i) => <th key={i} className="r">Test {i + 1}</th>)}</tr></thead><tbody><tr>{s.tests.map((t, i) => <td key={i} className="r num">{t}%</td>)}</tr></tbody></table></> : <p className="muted">Not enough tests for a trend.</p>}</Panel>
      </div>}
      {tab === 'chapters' && <Panel title={`Chapter-wise learning progress, ${c.subject}`} action={<span className="small muted">Estimated from test scores</span>}>
        {chapters.length ? <HBars label="Chapter mastery" rows={chapters.map(ch => ({ label: <span>{ch.title} <span className="muted small">{ch.state === 'done' ? 'taught' : ch.state === 'doing' ? 'in progress' : 'not started'}</span></span>, value: ch.mastery, hue: c.hue }))} /> : <p className="muted">No syllabus set up for this class.</p>}
      </Panel>}
      {tab === 'assignments' && <Panel flush title="Assignment history">{work.length ? <div className="scroll"><table>
        <thead><tr><th>Assignment</th><th>Due</th><th>Status</th><th className="r">Mark</th><th>Feedback</th></tr></thead>
        <tbody>{work.map(w => <tr key={w.a.id}><td><Link className="name-btn" to={`/assignments/${w.a.id}`}>{w.a.title}</Link></td><td className="small" style={{ whiteSpace: 'nowrap' }}>{fmt(w.a.due)}</td><td><Badge tone={w.status === 'Graded' ? 'good' : w.status === 'Missing' ? 'bad' : w.status === 'Submitted' ? 'warn' : 'neutral'}>{w.status}</Badge></td><td className="r num">{w.sub?.mark != null ? `${w.sub.mark}/${w.a.maxMark}` : '–'}</td><td className="small muted">{w.sub?.feedback ?? ''}</td></tr>)}</tbody>
      </table></div> : <Empty icon={ClipboardList} title="No assignments yet" text="Assignments for this class will appear here." />}</Panel>}
      {tab === 'exams' && <Panel flush title="Examination history">{exams.length ? <div className="scroll"><table>
        <thead><tr><th>Exam</th><th>Attempts</th><th className="r">Best score</th><th>Results</th></tr></thead>
        <tbody>{exams.map(h => <tr key={h.e.id}><td><Link className="name-btn" to={`/exams/${h.e.id}`}>{h.e.title}</Link></td><td className="num">{h.tries} of {h.e.attemptsAllowed}</td><td className="r num strong">{h.pct === null ? '–' : `${h.pct}%`}</td><td>{h.best ? <Badge tone={h.e.results === 'Released' ? 'good' : 'warn'}>{h.e.results}</Badge> : <span className="muted small">Not attempted</span>}</td></tr>)}</tbody>
      </table></div> : <Empty icon={BookOpenCheck} title="No exams yet" text="Published exams for this class will appear here." />}</Panel>}
      {!s.tests.length && <p className="small muted row" style={{ gap: 6 }}><CircleAlert size={15} aria-hidden />New students have no scores until their first test.</p>}
    </Page>
  )
}
