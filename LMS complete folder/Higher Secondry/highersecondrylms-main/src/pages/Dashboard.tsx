import { ArrowRight, BellRing, CalendarClock, ClipboardList, Flame, MessageCircleQuestion, Radio, Sparkles, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MiniBars } from '../components/Charts';
import { SubjectIcon } from '../components/Art';
import { Icon } from '../components/Icon';
import { Bar, Box, Go, Mascot, Metrics, Ring, StatusPill } from '../components/ui';
import { BRAND, examCatalog, PROFILE } from '../data/lms';
import { STREAMS, SUBJECT_NAMES } from '../data/subjects';
import { fmtTime, schedule, stateOf } from '../live';
import { dayPlus, fmtDate, fmtMin, statusOf, today, toDate, useApp } from '../state';

/** Two label lines, address and icon name in assets/icons. */
const QUICK: [string, string, string, string][] = [
  ['Syllabus &', 'Chapters', '/subjects', 'quick/syllabus'], ['Notes &', 'Summary', '/materials/notes', 'quick/notes'], ['Video', 'Lectures', '/materials/videos', 'quick/video'],
  ['Question', 'Bank', '/question-bank', 'quick/bank'], ['Previous', 'Year Papers', '/materials/pyq', 'quick/papers'], ['Mock Tests', '(Board/JEE/NEET)', '/exams?tab=mock', 'quick/mock'], ['Revision', 'Sheets', '/exam?tab=sheets', 'quick/revision'],
];
const ALL: [string, string, string, string][] = [
  ['Chapter-wise', 'Concepts', '/materials/concepts', 'study/concepts'], ['Notes', '(PDF)', '/materials/notes', 'study/notes'], ['Video', 'Lectures', '/materials/videos', 'study/video'], ['Quick Revision', '(Sheets)', '/materials/sheets', 'study/revision'],
  ['Mind Maps', '', '/materials/mindmaps', 'study/mindmap'], ['PYQs', '(Previous Year)', '/materials/pyq', 'study/pyq'], ['Mock Tests', '(JEE/NEET/CUET)', '/exams?tab=mock', 'study/mock'], ['Practice', 'Questions', '/practice', 'study/practice'],
];

/** Lets a long “A/B/C” label continue on the next line after a slash. */
const breakable = (s: string) => s.replace(/\//g, '/​');
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const daysTo = (d: string) => Math.round((toDate(d).getTime() - toDate(today()).getTime()) / 86400000);

export function DashboardPage() {
  const app = useApp();
  const first = app.user.name.split(' ')[0];
  const weak = [...app.subjects].sort((a, b) => app.coverage(a) - app.coverage(b))[0];
  const nextCh = app.next(weak);
  const left = app.todayTasks.filter((t) => !t.done).length;

  const taken = new Set(app.examResults.map((r) => r.examId));
  const exams = examCatalog(app.cls, app.stream, app.subjects).filter((e) => e.type === 'scheduled' && e.closes && e.closes >= today() && !taken.has(e.id));
  const sessions = schedule(app, 0, 3).filter((s) => stateOf(s) !== 'ended').slice(0, 4);
  const due = app.assignments.filter((a) => a.status === 'pending').sort((a, b) => a.due.localeCompare(b.due));
  const graded = app.assignments.filter((a) => a.status === 'graded');
  const tests = app.attempts.filter((a) => a.kind !== 'practice');
  const avg = tests.length ? Math.round(tests.reduce((s, a) => s + (a.correct / a.total) * 100, 0) / tests.length) : 0;
  const perf = app.subjects.map((s) => {
    const list = app.attempts.filter((a) => a.sid === s);
    return { label: SUBJECT_NAMES[s].slice(0, 4), value: list.length ? Math.round(list.reduce((t, a) => t + (a.correct / a.total) * 100, 0) / list.length) : 0 };
  });
  const activity = [
    ...app.attempts.slice(0, 6).map((a) => ({ at: a.at, icon: Trophy, text: `${a.kind === 'practice' ? 'Practised' : a.kind === 'mock' ? 'Wrote mock' : 'Took quiz'}: ${a.title}`, meta: `${a.correct}/${a.total}`, to: a.kind === 'practice' ? '/analytics?tab=practice' : '/analytics?tab=tests' })),
    ...Object.entries(app.data.doneAt).filter(([k]) => k.startsWith(`${app.cls}-`)).map(([k, at]) => { const [, sid, n] = k.split('-'); return { at, icon: Sparkles, text: `Completed ${app.chapters(sid as never)?.[Number(n) - 1] ?? 'a chapter'}`, meta: SUBJECT_NAMES[sid as never] ?? '', to: `/subjects/${sid}/${n}` }; }),
    ...app.assignments.filter((a) => a.submittedAt).map((a) => ({ at: a.submittedAt!, icon: ClipboardList, text: `Submitted: ${a.title}`, meta: a.status === 'graded' ? `${a.score}/${a.max}` : 'Submitted', to: '/assignments?tab=done' })),
    ...app.data.mentor.map((m) => ({ at: m.at, icon: MessageCircleQuestion, text: `Asked a mentor: ${m.text}`, meta: m.status, to: `/mentor?q=${m.id}` })),
  ].filter((x) => x.at <= `${today()}T23:59`).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);

  return (
    <div className="dash2">
      <section className="welcome">
        <div className="welcome-text">
          <p className="eyebrow">{BRAND.level} • {BRAND.subtitle}</p>
          <p className="welcome-greeting">{greeting()}, {fmtDate(today())}</p>
          <h1>Welcome back, {first}</h1>
          <ul className="profile-pills">
            <li>Class {PROFILE.cls}</li><li>{STREAMS[PROFILE.stream].name}</li><li>Roll {PROFILE.roll} • Sec {PROFILE.section}</li><li>{PROFILE.studentId}</li>
          </ul>
          <p className="welcome-sum">{left ? `${left} task${left > 1 ? 's' : ''} left today` : 'Today’s plan is done'} • {due.length} assignment{due.length === 1 ? '' : 's'} due{exams[0]?.opens ? ` • Next exam ${daysTo(exams[0].opens) <= 0 ? 'open now' : `in ${daysTo(exams[0].opens)} days`}` : ''}</p>
          <div className="welcome-cta">
            <Link className="btn accent" to={`/subjects/${weak}/${nextCh}`}>Continue: {app.chapters(weak)[nextCh - 1]} <ArrowRight size={18} /></Link>
            <Link className="btn ghost" to="/buddy">Ask Lumi</Link>
          </div>
        </div>
        <div className="welcome-art">
          <p className="bubble">Hi {first}! {app.streak > 1 ? `${app.streak}-day streak — keep it going!` : 'Let’s learn something new today.'}</p>
          <Mascot size={230} />
        </div>
      </section>

      <div className="kpis">
        <Link to="/analytics" className="kpi"><span className="kpi-ico blue"><Target size={20} /></span><b>{app.total}%</b><small>Overall readiness</small></Link>
        <Link to="/analytics?tab=overall" className="kpi"><span className="kpi-ico orange"><Flame size={20} /></span><b>{app.streak} {app.streak === 1 ? 'day' : 'days'}</b><small>Study streak</small></Link>
        <Link to="/assignments" className="kpi"><span className="kpi-ico navy"><ClipboardList size={20} /></span><b>{due.length}</b><small>Assignments due</small></Link>
        <Link to="/analytics?tab=tests" className="kpi"><span className="kpi-ico green"><Trophy size={20} /></span><b>{avg}%</b><small>Average test score</small></Link>
      </div>

      <nav className="quick" aria-label="Study shortcuts">
        {QUICK.map(([a, b, to, icon]) => <Link key={a + b} to={to} className="card"><Icon name={icon} size={38} /><span>{a}<br />{b.startsWith('(') ? <small>{breakable(b)}</small> : b}</span></Link>)}
      </nav>

      <div className="dash-grid">
        <section className="card d-subjects">
          <h2>Subject Progress – Class {app.cls} ({STREAMS[app.stream].name.split(' ')[0]})</h2>
          {app.subjects.map((s) => {
            const c = app.coverage(s);
            return <Link key={s} to={`/subjects/${s}`} className="sub-row"><SubjectIcon id={s} size={28} /><b>{SUBJECT_NAMES[s]}</b><Bar value={c} status={statusOf(c)} /><span>{c}%</span><StatusPill s={statusOf(c)} /></Link>;
          })}
        </section>
        <section className="card d-ready">
          <h2>Your Overall Readiness</h2>
          <div className="ready-in"><Ring size={170} /><Metrics /></div>
          <Go to="/analytics">View Detailed Analytics</Go>
        </section>
        <section className="card d-plan">
          <header className="card-head"><h2>Today’s Study Plan</h2><Link to="/planner" className="link">Planner</Link></header>
          {app.todayTasks.slice(0, 4).map((t) => <div key={t.id} className={t.done ? 'done' : ''}><Box on={t.done} label={t.title} onClick={() => app.editTask(t.id, { done: !t.done })} /><Link to="/planner" title={t.title}>{t.title}</Link><span>{fmtMin(t.minutes)}</span></div>)}
          {!app.todayTasks.length && <p className="muted">Nothing planned yet. <Link to="/planner" className="link">Plan today</Link></p>}
          <Link to="/analytics?tab=overall" className="streak-strip"><Icon name="home/flame" size={22} /><b>{app.streak} {app.streak === 1 ? 'day' : 'days'}</b> study streak — keep the momentum!</Link>
        </section>

        <section className="card d-list">
          <header className="card-head"><h2><CalendarClock size={20} /> Upcoming Examinations</h2><Link to="/exams" className="link">Exam Centre</Link></header>
          {exams.map((e) => { const n = daysTo(e.opens!); return <Link key={e.id} to={`/exams/${e.id}`} className="mini-row"><span className={`date-chip${n <= 0 ? ' now' : ''}`}><b>{toDate(e.opens!).getDate()}</b>{toDate(e.opens!).toLocaleDateString('en-GB', { month: 'short' })}</span><span className="grow"><b>{e.title}</b><small>{e.minutes} min • {e.count} questions</small></span><span className={`pill ${n <= 0 ? 'green' : 'grey'}`}>{n <= 0 ? 'Open' : `In ${n}d`}</span></Link>; })}
          {!exams.length && <p className="muted">No scheduled exams. <Link className="link" to="/exams?tab=mock">Try a mock test</Link></p>}
        </section>
        <section className="card d-list">
          <header className="card-head"><h2><Radio size={20} /> Live Classes</h2><Link to="/live" className="link">Schedule</Link></header>
          {sessions.map((s) => { const live = stateOf(s) === 'live'; return <Link key={s.id} to={live ? `/live/${s.id}` : '/live'} className="mini-row"><SubjectIcon id={s.sid} size={26} /><span className="grow"><b>{s.title}</b><small>{s.date === today() ? 'Today' : s.date === dayPlus(1) ? 'Tomorrow' : fmtDate(s.date)}, {fmtTime(s.time)} • {s.teacher.name}</small></span>{live ? <span className="pill red live-dot">Live</span> : <span className="pill grey">{fmtTime(s.time)}</span>}</Link>; })}
        </section>
        <section className="card d-list">
          <header className="card-head"><h2><ClipboardList size={20} /> Assignments</h2><Link to="/assignments" className="link">All</Link></header>
          {due.slice(0, 3).map((a) => { const n = daysTo(a.due); return <Link key={a.id} to={`/assignments?open=${a.id}`} className="mini-row"><SubjectIcon id={a.sid} size={26} /><span className="grow"><b>{a.title}</b><small>{SUBJECT_NAMES[a.sid]} • due {fmtDate(a.due)}</small></span><span className={`pill ${n < 0 ? 'red' : n <= 2 ? 'amber' : 'grey'}`}>{n < 0 ? 'Overdue' : n === 0 ? 'Today' : `${n}d left`}</span></Link>; })}
          {graded[0] && <p className="muted small-note">Last graded: {graded[0].title} — <b>{graded[0].score}/{graded[0].max}</b></p>}
          {!due.length && <p className="muted">No pending assignments.</p>}
        </section>

        <section className="card d-list">
          <header className="card-head"><h2>Performance by Subject</h2><Link to="/analytics?tab=subject" className="link">Analytics</Link></header>
          <p className="muted small-note">Average score across practice, quizzes and tests (%)</p>
          <MiniBars rows={perf} />
        </section>
        <section className="card d-list">
          <header className="card-head"><h2>Recent Activity</h2></header>
          {activity.map((x, i) => { const I = x.icon; return <Link key={i} to={x.to} className="mini-row"><span className="act-ico"><I size={16} /></span><span className="grow"><b className="clamp">{x.text}</b><small>{fmtDate(x.at)}{x.meta ? ` • ${x.meta}` : ''}</small></span></Link>; })}
          {!activity.length && <p className="muted">Your activity will appear here.</p>}
        </section>
        <section className="card d-list">
          <header className="card-head"><h2><BellRing size={20} /> Notifications</h2><Link to="/notifications" className="link">{app.unread ? `${app.unread} unread` : 'All'}</Link></header>
          {app.data.notices.slice(0, 4).map((n) => <Link key={n.id} to={n.to} onClick={() => app.readNotice([n.id])} className={`mini-row notice-${n.type}${n.read ? '' : ' unread'}`}><span className="grow"><b>{n.title}</b><small>{n.text}</small></span></Link>)}
          {!app.data.notices.length && <p className="muted">You are all caught up.</p>}
        </section>
      </div>

      <div className="dash-bottom">
        <section className="card d-all">
          <h2>Complete Study Material – All in One Place</h2>
          <div>{ALL.map(([a, b, to, icon]) => <Link key={a + b} to={to} className="tile"><Icon name={icon} size={42} /><span>{a}<br />{b.startsWith('(') ? <small>{breakable(b)}</small> : b}</span></Link>)}</div>
        </section>
        <Link to="/motivation" className="d-motive2">
          <div><h2>Motivation for You</h2><p>“Stay consistent. Big goals take daily effort.”</p><span className="link-light">Open Motivation Hub <ArrowRight size={16} /></span></div>
          <Mascot size={150} />
        </Link>
      </div>
    </div>
  );
}
