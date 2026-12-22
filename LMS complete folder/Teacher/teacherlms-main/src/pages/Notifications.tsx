import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, CalendarClock, CheckCheck, ClipboardCheck, FileCheck2, GraduationCap, MessageSquare, Settings2, ShieldCheck, Video, type LucideIcon } from 'lucide-react'
import type { NoteKind } from '../types'
import { NOTE_PREF, notices, shownNotes, useStore } from '../store'
import { fmtStamp } from '../dates'
import { Btn, Empty, Page, Panel, Tabs } from '../ui'

const KIND: Record<NoteKind, { label: string; icon: LucideIcon }> = {
  submission: { label: 'Submissions', icon: ClipboardCheck }, exam: { label: 'Exams', icon: GraduationCap }, live: { label: 'Live classes', icon: Video },
  approval: { label: 'Content approval', icon: ShieldCheck }, message: { label: 'Messages', icon: MessageSquare }, review: { label: 'Review requests', icon: FileCheck2 },
}

export default function Notifications() {
  const { db, update, toast } = useStore()
  const [tab, setTab] = useState<'all' | 'unread' | NoteKind>('all')
  const all = shownNotes(db)
  const list = all.filter(n => tab === 'all' || (tab === 'unread' ? !n.read : n.kind === tab))
  const off = (Object.keys(KIND) as NoteKind[]).filter(k => !db.settings.notify[NOTE_PREF[k]])
  const live = notices(db)
  const setRead = (id: string, read: boolean) => update(d => { const n = d.notes.find(x => x.id === id); if (n) n.read = read })
  return (
    <Page title="Notifications" sub={`${all.filter(n => !n.read).length} unread`} actions={<><Btn icon={Settings2} to="/settings#notifications">Preferences</Btn><Btn icon={CheckCheck} disabled={!all.some(n => !n.read)} onClick={() => { update(d => { d.notes.forEach(n => { if (db.settings.notify[NOTE_PREF[n.kind]]) n.read = true }) }); toast('All marked as read') }}>Mark all read</Btn></>}>
      {off.length > 0 && <p className="notice" role="note"><BellOff size={18} aria-hidden /><span>Hidden by your preferences: {off.map(k => KIND[k].label).join(', ')}. <Link className="link" to="/settings#notifications">Change</Link></span></p>}
      {live.length > 0 && <Panel flush title="Waiting for you now"><ul className="list">{live.map(n => <li key={n.id} className="item"><span className="ico"><CalendarClock size={18} aria-hidden /></span><div className="body"><strong>{n.text}</strong><span className="muted small">{n.detail}</span></div><Btn small to={n.to}>{n.action}</Btn></li>)}</ul></Panel>}
      <Tabs label="Filter" value={tab} onChange={setTab} items={[{ id: 'all', label: 'All', count: all.length }, { id: 'unread', label: 'Unread', count: all.filter(n => !n.read).length }, ...(Object.keys(KIND) as NoteKind[]).filter(k => !off.includes(k)).map(k => ({ id: k, label: KIND[k].label, count: all.filter(n => n.kind === k).length }))]} />
      <Panel flush>{list.length ? <ul className="list">{list.map(n => { const I = KIND[n.kind].icon; return (
        <li key={n.id} className={`item note ${n.read ? '' : 'unread'}`}>
          <span className="ico"><I size={18} aria-hidden /></span>
          <div className="body"><Link to={n.to} onClick={() => setRead(n.id, true)}><strong>{n.title}</strong></Link><span className="meta small"><span>{KIND[n.kind].label}</span><span>{fmtStamp(n.at)}</span>{n.detail && <span className="muted">{n.detail}</span>}</span></div>
          {!n.read && <span className="new" role="img" aria-label="Unread" />}
          <Btn small kind="plain" onClick={() => setRead(n.id, !n.read)}>{n.read ? 'Mark unread' : 'Mark read'}</Btn>
        </li>) })}</ul> : <Empty mascot icon={Bell} title={tab === 'unread' ? 'You are all caught up' : 'No notifications here'} text="New submissions, exams, live classes, approvals and review requests appear here." />}</Panel>
    </Page>
  )
}
