import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { ArrowRight, Download, LifeBuoy, Send, UserRound } from 'lucide-react'
import type { Student } from '../types'
import { average, bandOf, bands, cls, downloadCsv, inClass, latest, mean, subjectAverages, useDB } from '../store'
import { fmt, lastSchoolDays } from '../dates'
import { SUBJECTS } from '../seed'
import { completion, examAverage, needsSupport, syllabusPct } from '../analytics'
import { summary } from '../marking'
import { Avatar, Badge, BandBar, BandLegend, Btn, ClassSelect, ClassTag, Columns, Demo, Empty, HBars, Modal, Page, Panel, Spark, Tabs } from '../ui'

const TONE = { Excellent: 'accent', Good: 'neutral', 'Needs attention': 'warn' } as const
export function BandBadge({ s }: { s: Student }) {
  const b = bandOf(s)
  return b ? <Badge tone={TONE[b]}>{b}</Badge> : <span className="muted small">No scores yet</span>
}

export function StudentModal({ s, onClose }: { s: Student; onClose: () => void }) {
  const db = useDB()
  return (
    <Modal title={s.name} onClose={onClose} wide>
      <div className="row wrap between"><div className="row"><Avatar name={s.name} size={48} /><div><ClassTag id={s.classId} /><div className="muted small">Roll {s.roll}. {s.guardian}{s.phone && `, ${s.phone}`}</div></div></div><BandBadge s={s} /></div>
      <div className="facts" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
        <div><span>Latest physics test</span><b>{latest(s) === null ? '–' : `${latest(s)}%`}</b>{s.tests.length > 1 && <Spark values={s.tests} />}</div>
      </div>
      {s.tests.length > 0 && <div><h3>Score by subject, latest test (%)</h3><Columns label={`${s.name} by subject`} data={subjectAverages([s])} highlight={cls(db, s.classId).subject} /></div>}
      <div className="form-actions"><Btn icon={UserRound} to={`/students/${s.id}`}>Full profile</Btn><Btn kind="primary" icon={Send} to={`/messages?new=1&to=${s.id}`}>Message guardian</Btn></div>
    </Modal>
  )
}

export function Progress() {
  const db = useDB()
  const [sp, setSp] = useSearchParams()
  const classId = db.classes.some(c => c.id === sp.get('class')) ? sp.get('class')! : db.classes[0].id
  const [sort, setSort] = useState<'roll' | 'low' | 'high'>('low')
  const [pick, setPick] = useState<Student | null>(null)
  const c = cls(db, classId)
  const list = inClass(db, classId)
  const rows = [...list].sort((a, b) => sort === 'roll' ? a.roll - b.roll : ((latest(a) ?? -1) - (latest(b) ?? -1)) * (sort === 'low' ? 1 : -1))
  return (
    <Page title="Student Progress" actions={<ClassSelect value={classId} onChange={v => setSp({ class: v })} />}>
      <div className="grid-even">
        <Panel title="Average by subject, latest test (%)"><Columns label={`${c.name} average by subject`} data={subjectAverages(list)} highlight={c.subject} /></Panel>
        <Panel title="Where students stand in physics" action={<Btn small kind="plain" to="/reports">View detailed report <ArrowRight size={15} style={{ verticalAlign: -2 }} aria-hidden /></Btn>}>
          <BandBar data={bands(list)} label={c.name} /><BandLegend data={bands(list)} />
          <table><thead><tr><th>Band</th><th>Score</th><th className="r">Students</th></tr></thead><tbody>{bands(list).map((b, i) => <tr key={b.label}><td className="strong">{b.label}</td><td className="muted">{['75% and above', '50 to 74%', 'Below 50%'][i]}</td><td className="r num">{b.value}</td></tr>)}</tbody></table>
        </Panel>
      </div>
      <Panel flush title={`${list.length} students`} action={<select aria-label="Sort students" value={sort} onChange={e => setSort(e.target.value as typeof sort)}><option value="low">Lowest score first</option><option value="high">Highest score first</option><option value="roll">Roll number</option></select>}>
        <div className="scroll"><table>
          <thead><tr><th>Roll</th><th>Student</th><th>Last 5 tests</th><th className="r">Latest</th><th className="r">Change</th><th>Band</th></tr></thead>
          <tbody>{rows.map(s => {
            const ch = s.tests.length > 1 ? s.tests.at(-1)! - s.tests.at(-2)! : null
            return <tr key={s.id} className="click"><td className="num muted">{s.roll}</td><td><button type="button" className="name-btn" onClick={() => setPick(s)}>{s.name}</button></td><td><Spark values={s.tests} /></td><td className="r num strong">{latest(s) === null ? '–' : `${latest(s)}%`}</td><td className="r num">{ch === null ? '–' : ch > 0 ? `+${ch}` : ch < 0 ? `−${-ch}` : '0'}</td><td><BandBadge s={s} /></td></tr>
          })}</tbody>
        </table></div>
      </Panel>
      {pick && <StudentModal s={pick} onClose={() => setPick(null)} />}
    </Page>
  )
}

export function Reports() {
  const db = useDB()
  const [tab, setTab] = useState<'performance' | 'engagement' | 'subjects' | 'chapters' | 'exams' | 'support'>('performance')
  const [chClass, setChClass] = useState(db.classes[0]?.id ?? '')
  const all = bands(db.students)
  const scored = all.reduce((n, b) => n + b.value, 0)
  const ok = scored ? Math.round(((all[0].value + all[1].value) / scored) * 100) : 0
  const submitted = (id: string) => {
    const as = db.assignments.filter(a => a.classId === id && a.opens <= lastSchoolDays(1)[0])
    const due = as.length * inClass(db, id).length
    return due ? Math.round((as.reduce((n, a) => n + a.submissions.length, 0) / due) * 100) : null
  }
  const quizAvg = (id: string) => mean(db.quizzes.filter(q => q.classId === id && q.average !== null).map(q => q.average!))
  const p = (v: number | null) => v === null ? '–' : `${v}%`
  const csv = () => downloadCsv('teacher-report.csv', [['Class', 'Students', 'Latest test average %', 'Excellent', 'Good', 'Needs attention', 'Submitted %', 'Quiz average %'], ...db.classes.map(c => { const l = inClass(db, c.id); return [c.name, l.length, average(l) ?? '', ...bands(l).map(b => b.value), submitted(c.id) ?? '', quizAvg(c.id) ?? ''] })])
  return (
    <Page title="Reports & Analytics" sub={<span className="row wrap" style={{ gap: 8 }}>Class, student, subject, chapter, assignment and exam insights <Demo>Demo data</Demo></span>} actions={<Btn icon={Download} onClick={csv}>Download Report</Btn>}>
      <Tabs label="Report" value={tab} onChange={setTab} items={[{ id: 'performance', label: 'Performance' }, { id: 'engagement', label: 'Assignments & engagement' }, { id: 'subjects', label: 'Subjects' }, { id: 'chapters', label: 'Chapters' }, { id: 'exams', label: 'Exams' }, { id: 'support', label: 'Needs support', count: needsSupport(db).length }]} />
      {tab === 'subjects' && <div className="grid-even">
        <Panel title="Subject-wise average, all your students (%)"><Columns label="Average by subject" data={subjectAverages(db.students)} highlight="Physics" /></Panel>
        <Panel flush title="By class"><div className="scroll"><table><thead><tr><th>Class</th>{SUBJECTS.map(x => <th key={x} className="r">{x}</th>)}</tr></thead>
          <tbody>{db.classes.map(c => <tr key={c.id}><td><ClassTag id={c.id} /></td>{subjectAverages(inClass(db, c.id)).map(x => <td key={x.label} className={`r num ${x.label === c.subject ? 'strong' : ''}`}>{x.value || '–'}</td>)}</tr>)}</tbody></table></div></Panel>
      </div>}
      {tab === 'chapters' && <div className="grid-2">
        <Panel title="Chapter-wise learning progress" action={<ClassSelect value={chClass} onChange={setChClass} />}>
          {(db.syllabus[chClass] ?? []).length ? <HBars label="Chapter progress" unit="%" rows={(db.syllabus[chClass] ?? []).map(ch => {
            const marks = inClass(db, chClass).filter(st => st.tests.length)
            const est = ch.state === 'todo' || !marks.length ? null : Math.round(marks.reduce((n, st) => n + st.tests.reduce((a, b) => a + b, 0) / st.tests.length, 0) / marks.length - (ch.state === 'doing' ? 8 : 0))
            return { label: <span>{ch.title} <span className="muted small">{ch.state === 'done' ? 'taught' : ch.state === 'doing' ? 'in progress' : 'not started'}</span></span>, value: est, hue: cls(db, chClass).hue }
          })} /> : <Empty icon={ArrowRight} title="No syllabus" text="Add chapters in the class's Syllabus tab." />}
          <p className="small muted">Class mastery estimated from test scores for chapters taught so far.</p>
        </Panel>
        <Panel title="Syllabus covered"><HBars label="Syllabus covered" rows={db.classes.map(c => ({ label: <ClassTag id={c.id} />, value: syllabusPct(db, c.id), hue: c.hue }))} /></Panel>
      </div>}
      {tab === 'exams' && <Panel flush title="Examination scores">{db.exams.some(e => e.attempts.length) ? <div className="scroll"><table>
        <thead><tr><th>Exam</th><th>Class</th><th>Date</th><th className="r">Students</th><th className="r">Average</th><th className="r">Highest</th><th className="r">40% or more</th><th>Results</th></tr></thead>
        <tbody>{db.exams.filter(e => e.attempts.length).map(e => { const sm = summary(e); return <tr key={e.id}><td><Link className="name-btn" to={`/exams/${e.id}?tab=results`}>{e.title}</Link></td><td><ClassTag id={e.classId} /></td><td className="small">{fmt(e.opens.slice(0, 10))}</td><td className="r num">{sm.students}</td><td className="r num strong">{p(sm.average)}</td><td className="r num">{p(sm.highest)}</td><td className="r num">{p(sm.passRate)}</td><td><Badge tone={e.results === 'Released' ? 'good' : 'warn'}>{e.results}</Badge></td></tr> })}</tbody>
      </table></div> : <Empty icon={ArrowRight} title="No exam results yet" text="Results appear after students attempt an exam." />}
        <div style={{ padding: '6px 20px 14px' }}><HBars label="Exam average by class" rows={db.classes.map(c => ({ label: <ClassTag id={c.id} />, value: examAverage(db, c.id), hue: c.hue }))} /></div>
      </Panel>}
      {tab === 'support' && <Panel flush title="Students who may need additional support" action={<span className="small muted">Latest test under 50%, falling scores, attendance under 85%, missing work or a low exam</span>}>
        {needsSupport(db).length ? <div className="scroll"><table>
          <thead><tr><th>Student</th><th>Class</th><th className="r">Latest</th><th>Reasons</th><th /></tr></thead>
          <tbody>{needsSupport(db).map(({ s, reasons }) => <tr key={s.id}><td><Link className="name-btn" to={`/students/${s.id}`}>{s.name}</Link></td><td><ClassTag id={s.classId} /></td><td className="r num">{latest(s) ?? '–'}%</td><td><span className="row wrap" style={{ gap: 4 }}>{reasons.map(r => <Badge key={r} tone="warn">{r}</Badge>)}</span></td><td className="r"><Btn small icon={Send} to={`/messages?new=1&to=${s.id}`}>Message</Btn></td></tr>)}</tbody>
        </table></div> : <Empty icon={LifeBuoy} title="No one stands out" text="Students who need support will appear here." />}
      </Panel>}
      {tab === 'performance' ? <>
        <Panel>
          <div><span style={{ font: '700 3.2rem/1 var(--body)', letterSpacing: '-.03em' }}>{ok}%</span><p className="muted" style={{ marginTop: 6 }}>of {scored} students scored Excellent or Good in the latest physics test</p></div>
          <BandBar data={all} label="All classes" /><BandLegend data={all} />
        </Panel>
        <Panel title="By class">
          <div className="band-rows">{db.classes.map(c => { const l = inClass(db, c.id); return <div key={c.id} className="band-row"><ClassTag id={c.id} /><BandBar data={bands(l)} label={c.name} /><span className="num small"><b>{p(average(l))}</b> <span className="muted">average</span></span></div> })}</div>
        </Panel>
        <Panel flush title="Score table"><div className="scroll"><table>
          <thead><tr><th>Class</th><th className="r">Students</th><th className="r">Average</th><th className="r">Excellent</th><th className="r">Good</th><th className="r">Needs attention</th></tr></thead>
          <tbody>{db.classes.map(c => { const l = inClass(db, c.id); return <tr key={c.id}><td><ClassTag id={c.id} /></td><td className="r num">{l.length}</td><td className="r num">{p(average(l))}</td>{bands(l).map(b => <td key={b.label} className="r num">{b.value}</td>)}</tr> })}</tbody>
        </table></div></Panel>
      </> : tab === 'engagement' && <>
        <Panel title="Assignment completion by class"><HBars label="Assignment completion" rows={db.classes.map(c => ({ label: <ClassTag id={c.id} />, value: completion(db, c.id), hue: c.hue }))} /></Panel>
        <Panel flush title="Participation"><div className="scroll"><table>
          <thead><tr><th>Class</th><th className="r">Work submitted</th><th className="r">Quiz average</th><th className="r">Materials shared</th></tr></thead>
          <tbody>{db.classes.map(c => <tr key={c.id}><td><ClassTag id={c.id} /></td><td className="r num">{p(submitted(c.id))}</td><td className="r num">{p(quizAvg(c.id))}</td><td className="r num">{db.materials.filter(m => m.classId === c.id && m.visible).length}</td></tr>)}</tbody>
        </table></div></Panel>
      </>}
    </Page>
  )
}
