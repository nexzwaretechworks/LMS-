import { Printer, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { BarList, StackedBars, TrendLine } from '../components/Charts';
import { Bar, Empty, Go, METRICS, Metrics, Ring, StatusPill, Tabs, Title, useTab } from '../components/ui';
import { STREAMS, SUBJECT_NAMES } from '../data/subjects';
import { dayPlus, fmtDate, statusOf, today, toDate, useApp } from '../state';

const TABS = [['overall', 'Overall'], ['subject', 'Subject-wise'], ['chapters', 'Chapter Completion'], ['tests', 'Exam Scores'], ['practice', 'Practice History'], ['reports', 'Reports']] as const;

export function AnalyticsPage() {
  const app = useApp();
  const [tab, setTab] = useTab(['overall', 'subject', 'chapters', 'tests', 'practice', 'reports'] as const, 'subject');
  const scoreOf = (list: typeof app.attempts) => (list.length ? Math.round(list.reduce((t, a) => t + (a.correct / a.total) * 100, 0) / list.length) : 0);
  const subjectScores = app.subjects.map((s) => { const l = app.attempts.filter((a) => a.sid === s); return { label: SUBJECT_NAMES[s], value: scoreOf(l), note: `${l.length} attempt${l.length === 1 ? '' : 's'}` }; });
  const testList = app.attempts.filter((a) => a.kind !== 'practice');
  const practice = app.attempts.filter((a) => a.kind === 'practice');
  const partOf = (s: (typeof app.subjects)[number]) => app.chapters(s).filter((_, i) => { const p = app.chapterPct(s, i + 1); return p > 0 && p < 100; }).length;
  // Improvement areas: least-finished chapters started, and weakest practice topics.
  const weakChapters = app.subjects.flatMap((s) => app.chapters(s).map((name, i) => ({ s, n: i + 1, name, p: app.chapterPct(s, i + 1) }))).filter((c) => c.p > 0 && c.p < 100).sort((a, b) => a.p - b.p).slice(0, 5);
  const weakTopics = [...practice].sort((a, b) => a.correct / a.total - b.correct / b.total).slice(0, 4);
  const table = (
    <table className="table">
      <thead><tr><th>Subject</th><th>Coverage</th><th>Revision</th><th>Readiness</th></tr></thead>
      <tbody>{app.subjects.map((s) => <tr key={s}><td><Link to={`/subjects/${s}?tab=progress`} className="sub"><SubjectIcon id={s} size={28} />{SUBJECT_NAMES[s]}</Link></td><td>{app.coverage(s)}%</td><td data-l="Revision">{app.rounds(s)} / 5</td><td><StatusPill s={statusOf(app.coverage(s))} /></td></tr>)}</tbody>
    </table>
  );
  const low = METRICS.reduce((a, b) => (app.readiness[b[0]] < app.readiness[a[0]] ? b : a));
  const weak = [...app.subjects].sort((a, b) => app.coverage(a) - app.coverage(b))[0];
  const advice = { coverage: `/subjects/${weak}`, practice: `/practice/${weak}`, revision: '/learning?tab=revision', tests: '/practice?tab=mock' }[low[0]];
  return (
    <>
      <Title action={tab === 'reports' ? <button className="btn soft no-print" onClick={() => window.print()}><Printer size={20} /> Save as PDF</button> : undefined}>Progress &amp; Analytics</Title>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'subject' && (
        <>
          <div className="analytics"><div>{table}</div><section className="card ready-card"><h2>Total Readiness</h2><Ring size={210} /><Metrics /></section></div>
          <div className="grid-2 mt-s">
            <section className="card pad"><h2>Average score by subject</h2><p className="muted small-note">Practice, quizzes and tests, % correct</p><BarList rows={subjectScores} label="Average score by subject" /></section>
            <section className="card pad"><h2>Syllabus coverage by subject</h2><p className="muted small-note">Weighted by steps finished in each chapter</p><BarList rows={app.subjects.map((s) => ({ label: SUBJECT_NAMES[s], value: app.coverage(s), note: `${app.completed(s)}/${app.chapters(s).length} chapters` }))} label="Coverage by subject" /></section>
          </div>
          <section className="card pad mt-s improve">
            <h2><TrendingUp size={20} /> Improvement areas</h2>
            <div className="grid-2">
              <div><h3>Chapters to finish</h3><div className="rows">{weakChapters.map((c) => <Link key={c.s + c.n} className="row-card" to={`/subjects/${c.s}/${c.n}`}><SubjectIcon id={c.s} size={24} /><span className="grow"><b>{c.name}</b><small>{SUBJECT_NAMES[c.s]}</small></span><span className="num">{c.p}%</span></Link>)}{!weakChapters.length && <p className="muted">No unfinished chapters in progress.</p>}</div></div>
              <div><h3>Topics with lowest accuracy</h3><div className="rows">{weakTopics.map((a) => <Link key={a.id} className="row-card" to={a.sid ? `/practice/${a.sid}` : '/practice'}><span className="grow"><b>{a.title}</b><small>{a.sid ? SUBJECT_NAMES[a.sid] : 'Mixed'} • {fmtDate(a.at)}</small></span><span className="pill amber">{Math.round((a.correct / a.total) * 100)}%</span></Link>)}{!weakTopics.length && <p className="muted">Practise a topic to see this.</p>}</div></div>
            </div>
          </section>
        </>
      )}
      {tab === 'chapters' && (
        <>
          <section className="card pad"><h2>Chapter completion by subject</h2><StackedBars label="Chapter completion" rows={app.subjects.map((s) => ({ label: SUBJECT_NAMES[s], done: app.completed(s), part: partOf(s), total: app.chapters(s).length }))} /></section>
          <table className="table mt-s"><thead><tr><th>Subject</th><th>Completed</th><th>In progress</th><th>Not started</th></tr></thead>
            <tbody>{app.subjects.map((s) => <tr key={s}><td><Link to={`/subjects/${s}`} className="sub"><SubjectIcon id={s} size={26} />{SUBJECT_NAMES[s]}</Link></td><td data-l="Completed">{app.completed(s)}</td><td data-l="In progress">{partOf(s)}</td><td data-l="Not started">{app.chapters(s).length - app.completed(s) - partOf(s)}</td></tr>)}</tbody></table>
        </>
      )}
      {tab === 'practice' && (practice.length ? (
        <>
          <section className="card pad"><h2>Practice accuracy over time</h2><TrendLine label="Practice accuracy" points={[...practice].reverse().map((a) => ({ label: fmtDate(a.at).split(', ')[1], value: Math.round((a.correct / a.total) * 100), sub: a.title }))} /></section>
          <table className="table mt-s"><thead><tr><th>Topic</th><th>Subject</th><th>Date</th><th>Score</th></tr></thead>
            <tbody>{practice.map((a) => <tr key={a.id}><td><b>{a.title}</b></td><td data-l="Subject">{a.sid ? SUBJECT_NAMES[a.sid] : '—'}</td><td data-l="Date">{fmtDate(a.at)}</td><td>{a.correct} / {a.total} <span className={`pill ${a.correct / a.total >= 0.65 ? 'green' : 'amber'}`}>{Math.round((a.correct / a.total) * 100)}%</span></td></tr>)}</tbody></table>
        </>
      ) : <Empty mascot title="No practice yet"><Go to="/practice">Start Practice</Go></Empty>)}
      {tab === 'overall' && (
        <div className="analytics">
          <div>
            <section className="card pad"><h2>Your four measures</h2>{METRICS.map(([k, name]) => <div className="meter" key={k}><span>{name}</span><Bar value={app.readiness[k]} /><b>{app.readiness[k]}%</b></div>)}</section>
            <section className="card pad mt-s"><h2>Last 14 days of study</h2><div className="streak">{Array.from({ length: 14 }, (_, i) => dayPlus(i - 13)).map((d) => <span key={d} className={app.data.days.includes(d) ? 'on' : ''} title={fmtDate(d)}>{toDate(d).getDate()}</span>)}</div><p className="muted">Current streak: {app.streak} {app.streak === 1 ? 'day' : 'days'}</p></section>
            <section className="sprint mt-s"><div><h2>Next best step</h2><p>{low[1]} is your lowest measure at {app.readiness[low[0]]}%</p></div><Go to={advice}>Improve Now</Go></section>
          </div>
          <section className="card ready-card"><h2>Total Readiness</h2><Ring size={210} /><Metrics /></section>
        </div>
      )}
      {tab === 'tests' && testList.length > 0 && <section className="card pad"><h2>Exam and quiz scores over time</h2><TrendLine label="Exam score trend" points={[...testList].reverse().map((a) => ({ label: fmtDate(a.at).split(', ')[1], value: Math.round((a.correct / a.total) * 100), sub: a.title }))} /></section>}
      {tab === 'tests' && (testList.length ? (
        <table className="table mt-s">
          <thead><tr><th>Test</th><th>Type</th><th>Date</th><th>Score</th></tr></thead>
          <tbody>{testList.map((a) => <tr key={a.id}><td><b>{a.title}</b></td><td>{{ practice: 'Practice', quiz: 'Quiz', mock: 'Mock test' }[a.kind]}</td><td>{fmtDate(a.at)}</td><td>{a.correct} / {a.total} <span className={`pill ${a.correct / a.total >= 0.65 ? 'green' : 'amber'}`}>{Math.round((a.correct / a.total) * 100)}%</span></td></tr>)}</tbody>
        </table>
      ) : <Empty title="No tests taken yet"><Go to="/practice">Start Practice</Go></Empty>)}
      {tab === 'reports' && (
        <section className="card pad report">
          <h2>Progress report – {fmtDate(today())}</h2>
          <p><b>{app.user.name}</b> • Class {app.cls} • {STREAMS[app.stream].name}</p>
          <div className="grid-4 stats">{[['Readiness', `${app.total}%`], ['Study streak', `${app.streak} ${app.streak === 1 ? 'day' : 'days'}`], ['Tests this week', `${app.weekTests}`], ['Chapters this week', `${app.weekChapters}`]].map(([k, v]) => <div className="card" key={k}><b>{v}</b><span>{k}</span></div>)}</div>
          {table}
        </section>
      )}
    </>
  );
}
