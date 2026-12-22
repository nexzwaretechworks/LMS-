import { ArrowLeft, Eye, Lock, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { BarList, StackedBars, TrendLine } from '../components/Charts';
import { AlsLogo, Avatar, Empty, Mascot, Stat, StatusPill, Tabs } from '../components/ui';
import { BRAND, PROFILE, TEACHERS } from '../data/lms';
import { STREAMS, SUBJECT_NAMES } from '../data/subjects';
import { fmtTime, schedule, stateOf } from '../live';
import { dayPlus, fmtDate, statusOf, today, useApp } from '../state';
import { dueLabel } from './Assignments';
import { NOTICE_LOOK } from './Notifications';

const TABS = [['overview', 'Overview'], ['progress', 'Academic Progress'], ['exams', 'Exam Results'], ['assignments', 'Assignments'], ['activity', 'Learning Activity'], ['notices', 'Notifications']] as const;

/**
 * Parent Connect: a separate, read-only view of the one linked student.
 * It reads the same student record and offers no controls that change it.
 */
export function ParentPortal() {
  const app = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview');
  const child = app.user.name;
  const results = app.examResults;
  const tests = app.attempts.filter((a) => a.kind !== 'practice');
  const avg = tests.length ? Math.round(tests.reduce((s, a) => s + (a.correct / a.total) * 100, 0) / tests.length) : 0;
  const asg = app.assignments;
  const done = asg.filter((a) => a.status !== 'pending').length;
  const week = Array.from({ length: 14 }, (_, i) => dayPlus(i - 13));
  const parentNotices = app.data.notices.filter((n) => n.type === 'exam' || n.type === 'assignment' || n.type === 'live');
  const sessions = schedule(app, -3, 0).filter((s) => stateOf(s) === 'ended' && app.data.watched.includes(s.id));
  return (
    <div className="parent">
      <header className="parent-top">
        <AlsLogo size={44} />
        <div className="grow"><b>{BRAND.full}</b><strong>{BRAND.level}</strong><small>{BRAND.subtitle} • Parent Connect</small></div>
        <span className="pill grey ro"><Lock size={14} /> Read-only</span>
        <Link to="/" className="btn soft sm"><ArrowLeft size={16} /> Student view</Link>
      </header>
      <main className="parent-main">
        <section className="card parent-hero">
          <Avatar size={78} />
          <div className="grow">
            <p className="eyebrow">Linked student</p>
            <h1>{child}</h1>
            <p>Class {PROFILE.cls} • {STREAMS[PROFILE.stream].name} • Roll {PROFILE.roll}, Section {PROFILE.section} • {PROFILE.studentId}</p>
            <p className="muted"><Eye size={15} /> Showing information for {child} only. Parent: {PROFILE.parent.name} ({PROFILE.parent.relation})</p>
          </div>
          <Mascot size={110} />
        </section>
        <Tabs items={TABS} value={tab} onChange={setTab} />
        {tab === 'overview' && (
          <>
            <div className="stat-row four">
              <Stat label="Overall readiness" value={`${app.total}%`} tone="blue" />
              <Stat label="Average test score" value={`${avg}%`} tone="green" />
              <Stat label="Assignments completed" value={`${done} / ${asg.length}`} tone="orange" />
              <Stat label="Study streak" value={`${app.streak} days`} tone="navy" />
            </div>
            <div className="grid-2 mt-s">
              <section className="card pad"><h2>Syllabus coverage by subject</h2><BarList label="Coverage by subject" rows={app.subjects.map((s) => ({ label: SUBJECT_NAMES[s], value: app.coverage(s), note: `${app.completed(s)} of ${app.chapters(s).length} chapters complete` }))} /></section>
              <section className="card pad"><h2>Study days – last 14 days</h2><div className="streak">{week.map((d) => <span key={d} className={app.data.days.includes(d) ? 'on' : ''} title={fmtDate(d)}>{Number(d.slice(8))}</span>)}</div><p className="muted">{week.filter((d) => app.data.days.includes(d)).length} of 14 days active</p></section>
            </div>
          </>
        )}
        {tab === 'progress' && (
          <>
            <table className="table">
              <thead><tr><th>Subject</th><th>Teacher</th><th>Coverage</th><th>Status</th></tr></thead>
              <tbody>{app.subjects.map((s) => <tr key={s}><td><span className="sub"><SubjectIcon id={s} size={26} />{SUBJECT_NAMES[s]}</span></td><td data-l="Teacher">{TEACHERS[s].name}</td><td data-l="Coverage">{app.coverage(s)}%</td><td><StatusPill s={statusOf(app.coverage(s))} /></td></tr>)}</tbody>
            </table>
            <section className="card pad mt-s"><h2>Chapter completion</h2><StackedBars label="Chapter completion by subject" rows={app.subjects.map((s) => { const n = app.chapters(s).length; const d = app.completed(s); const part = app.chapters(s).filter((_, i) => { const p = app.chapterPct(s, i + 1); return p > 0 && p < 100; }).length; return { label: SUBJECT_NAMES[s], done: d, part, total: n }; })} /></section>
          </>
        )}
        {tab === 'exams' && (tests.length ? (
          <>
            <section className="card pad"><h2>Score trend (tests and quizzes)</h2><TrendLine label="Score trend" points={[...tests].reverse().map((a) => ({ label: fmtDate(a.at).split(', ')[1], value: Math.round((a.correct / a.total) * 100), sub: a.title }))} /></section>
            <table className="table mt-s"><thead><tr><th>Exam</th><th>Date</th><th>Score</th><th>Result</th></tr></thead>
              <tbody>{tests.map((a) => <tr key={a.id}><td><b>{a.title}</b></td><td data-l="Date">{fmtDate(a.at)}</td><td data-l="Score">{a.marks ?? `${a.correct} / ${a.total}`}</td><td><span className={`pill ${a.correct / a.total >= 0.6 ? 'green' : 'amber'}`}>{Math.round((a.correct / a.total) * 100)}%</span></td></tr>)}</tbody></table>
            {results.length > 0 && <p className="muted mt-s">{results.length} exam{results.length > 1 ? 's' : ''} written in the ALS Exam Centre.</p>}
          </>
        ) : <Empty mascot title="No exam results yet" />)}
        {tab === 'assignments' && (
          <div className="rows">
            {asg.map((a) => { const [l, t] = dueLabel(a); return <div className="row-card" key={a.id}><SubjectIcon id={a.sid} size={26} /><span className="grow"><b>{a.title}</b><small>{SUBJECT_NAMES[a.sid]} • due {fmtDate(a.due)}{a.feedback ? ` • “${a.feedback}”` : ''}</small></span><span className={`pill ${t}`}>{l}</span></div>; })}
            {!asg.length && <Empty title="No assignments" />}
          </div>
        )}
        {tab === 'activity' && (
          <div className="rows">
            {app.attempts.slice(0, 10).map((a) => <div className="row-card" key={a.id}><span className="grow"><b>{a.kind === 'practice' ? 'Practice' : a.kind === 'mock' ? 'Mock test' : 'Quiz / test'}: {a.title}</b><small>{fmtDate(a.at)}</small></span><span className="num">{a.correct}/{a.total}</span></div>)}
            {sessions.map((s) => <div className="row-card" key={s.id}><span className="grow"><b>Watched recording: {s.title}</b><small>{fmtDate(s.date)}, {fmtTime(s.time)}</small></span></div>)}
            {!app.attempts.length && <Empty title="No activity yet" />}
          </div>
        )}
        {tab === 'notices' && (
          <div className="rows">
            {parentNotices.map((n) => { const [I, tone] = NOTICE_LOOK[n.type]; return <div className="row-card" key={n.id}><span className={`n-ico ${tone}`}><I size={18} /></span><span className="grow"><b>{n.title}</b><small>{n.text} • {fmtDate(n.at)}</small></span></div>; })}
            {!parentNotices.length && <Empty title="No notifications" />}
          </div>
        )}
        <section className="card pad parent-contact"><h2>Contact the school</h2><p>For questions about {child.split(' ')[0]}’s progress, contact the class teacher through the school office. <span className="nb"><Phone size={15} /> Office hours: 9 am – 4 pm, Monday to Saturday</span></p><p className="muted">This portal is read-only and shows information for your linked child only. Updated {fmtDate(today())}.</p></section>
      </main>
    </div>
  );
}
