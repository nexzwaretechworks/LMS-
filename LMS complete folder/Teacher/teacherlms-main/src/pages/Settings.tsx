import { useEffect, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { KeyRound, RotateCcw } from 'lucide-react'
import type { Settings as S } from '../types'
import { inClass, useStore } from '../store'
import { teaching } from '../content'
import { BrandMark, Btn, ClassTag, Confirm, Field, Page, Panel } from '../ui'

const NOTIFY: { id: keyof S['notify']; label: string; text: string }[] = [
  { id: 'submissions', label: 'Work to review', text: 'When students submit assignments' },
  { id: 'exams', label: 'Exams', text: 'Upcoming exams, closing times and results' },
  { id: 'live', label: 'Live classes', text: 'Sessions starting soon, changes and cancellations' },
  { id: 'approvals', label: 'Content approval', text: 'When content you submitted is approved, rejected or needs changes' },
  { id: 'reviews', label: 'Review requests', text: 'Regrade requests, flagged AI answers and items to review' },
  { id: 'messages', label: 'New messages', text: 'From guardians and staff' },
]

export default function Settings() {
  const { db, update, reset, toast } = useStore()
  const loc = useLocation()
  const st = db.settings
  const [f, setF] = useState({ name: st.name, email: st.email, phone: st.phone, designation: st.designation, department: st.department, bio: st.bio })
  const [err, setErr] = useState<{ name?: string; email?: string; phone?: string }>({})
  const [ask, setAsk] = useState(false)
  const mine = teaching(db)
  useEffect(() => { if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView() }, [loc.hash])
  const save = (e: FormEvent) => {
    e.preventDefault()
    const bad: typeof err = {}
    if (!f.name.trim()) bad.name = 'Enter the name students see.'
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) bad.email = 'Enter a full email address.'
    if (f.phone.trim() && !/^[+\d][\d\s-]{6,}$/.test(f.phone.trim())) bad.phone = 'Enter a phone number with digits, spaces or dashes.'
    setErr(bad)
    if (Object.keys(bad).length) return
    update(d => { Object.assign(d.settings, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), designation: f.designation.trim(), department: f.department.trim(), bio: f.bio.trim() }) })
    toast('Profile saved')
  }
  return (
    <Page title="Profile and settings">
      <div className="grid-even">
        <div className="stack">
          <Panel title="Teacher profile">
            <div className="row" style={{ gap: 14 }}><BrandMark size={56} /><div><strong style={{ fontSize: '1.1rem' }}>{st.name}</strong><div className="muted small">{st.designation || 'Teacher'}{st.department && `, ${st.department}`}</div><div className="muted small">Staff ID {st.staffId}</div></div></div>
            <form className="form" onSubmit={save} noValidate>
              <Field label="Display name" required error={err.name}>{id => <input id={id} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />}</Field>
              <Field label="Designation">{id => <input id={id} value={f.designation} onChange={e => setF({ ...f, designation: e.target.value })} />}</Field>
              <Field label="School email" error={err.email}>{id => <input id={id} type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />}</Field>
              <Field label="Phone" error={err.phone}>{id => <input id={id} type="tel" value={f.phone} placeholder="+91" onChange={e => setF({ ...f, phone: e.target.value })} />}</Field>
              <Field label="Department">{id => <input id={id} value={f.department} onChange={e => setF({ ...f, department: e.target.value })} />}</Field>
              <Field label="Staff ID" hint="Managed by the school office.">{id => <input id={id} value={st.staffId} readOnly />}</Field>
              <Field label="About you" wide hint="Shown to students and guardians on your profile.">{id => <textarea id={id} value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} />}</Field>
              <div className="form-actions"><Btn kind="primary" type="submit">Save profile</Btn></div>
            </form>
          </Panel>
          <Panel title="Assigned subjects and classes">
            <p className="muted small">Set by the school timetable. You can only see and manage these classes and their students.</p>
            <div className="row wrap" style={{ gap: 6 }}>{[...new Set(mine.flatMap(t => t.subjects))].map(s => <span key={s} className="chip chip-pool">{s}</span>)}</div>
            <table><thead><tr><th>Class</th><th>Subject</th><th className="r">Students</th></tr></thead><tbody>{mine.map(t => <tr key={t.classId}><td><ClassTag id={t.classId} /></td><td>{t.subjects.join(', ')}</td><td className="r num">{inClass(db, t.classId).length}</td></tr>)}</tbody></table>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Notification preferences"><div id="notifications">{NOTIFY.map(n => <div key={n.id} className="set"><div><strong>{n.label}</strong><div className="muted small">{n.text}</div></div><button type="button" role="switch" className="switch" aria-label={n.label} aria-checked={st.notify[n.id]} onClick={() => update(d => { d.settings.notify[n.id] = !d.settings.notify[n.id] })} /></div>)}</div></Panel>
          <Panel title="Appearance"><div><div className="seg" role="group" aria-label="Theme">{(['system', 'light', 'dark'] as const).map(t => <button key={t} type="button" aria-pressed={st.theme === t} onClick={() => update(d => { d.settings.theme = t })}>{t === 'system' ? 'Match device' : t === 'light' ? 'Light' : 'Dark'}</button>)}</div></div></Panel>
          <Panel title="Account">
            <div className="set"><div><strong>Password and sign-in</strong><div className="muted small">Managed by the school's sign-in service. This portal doesn't change them.</div></div><KeyRound size={18} aria-hidden /></div>
            <div className="set"><div><strong>Getting started guide</strong><div className="muted small">Show the guide on the dashboard again.</div></div><Btn small disabled={!st.guideDone} onClick={() => { update(d => { d.settings.guideDone = false }); toast('The guide is back on your dashboard') }}>Show guide</Btn></div>
          </Panel>
          <Panel title="Sample data"><p className="muted">Changes are kept in this browser. Reset to bring back the original classes, marks, courses, exams and messages.</p><div><Btn icon={RotateCcw} onClick={() => setAsk(true)}>Reset sample data</Btn></div></Panel>
        </div>
      </div>
      {ask && <Confirm title="Reset sample data?" text="Everything you added or changed in this browser will be removed." action="Reset" onClose={() => setAsk(false)} onYes={() => { reset(); setF({ name: 'Ms. Nandhini', email: '', phone: '', designation: 'Senior Teacher, Physics', department: 'Physics', bio: '' }); toast('Sample data restored') }} />}
    </Page>
  )
}
