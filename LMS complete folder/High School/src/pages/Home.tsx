import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import capBooks from '../assets/hero-cap-books.webp';
import { Flame, StarArt } from '../components/Art';
import { BRAND, cheerOfTheDay, Mascot } from '../components/Brand';
import { Icon, type IconName } from '../components/Icon';
import { ResourceRow } from '../components/Resources';
import { GlossRing, Notice } from '../components/ui';
import { PASS_MARK, timeText, useApp, when } from '../state';

export function HomePage() {
  const app = useApp();
  const { exams, assignments, live } = app;
  const running = exams.find((e) => e.state === 'in_progress');
  // A scheduled exam comes first. With none, the test of a chapter the student is working on.
  const exam = exams.find((e) => e.kind === 'exam' && (e.state === 'open' || e.state === 'upcoming'));
  const chapterTest = exams.filter((e) => e.kind === 'chapter_test' && e.n && e.questions && (e.best ?? 0) < PASS_MARK).sort((a, b) => app.chapter(b.code, b.n!).pct - app.chapter(a.code, a.n!).pct)[0];
  const latest = app.resources.filter((r) => r.updated_at && !app.chapter(r.code, r.n).completed).sort((a, b) => b.updated_at!.localeCompare(a.updated_at!))[0];
  const first = app.resources.find((r) => !app.chapter(r.code, r.n).completed);
  const at = latest ?? first;
  const resume = at ? app.resume(at.code, at.n) : '/learning';
  const todo = assignments.filter((a) => a.status === 'todo' || a.status === 'draft' || a.status === 'returned');
  const nowLive = live.find((l) => l.status === 'live');
  const firstName = app.student.name.split(' ')[0];
  const saved = app.resources.filter((r) => r.saved).sort((a, b) => b.saved!.localeCompare(a.saved!)).slice(0, 2);
  const actions: { to: string; label: [string, string]; icon: IconName }[] = [
    { to: resume, label: ['Continue', 'Learning'], icon: 'continueLearning' },
    { to: '/quizzes', label: ['Take a', 'Quiz'], icon: 'quiz' },
    { to: todo[0] ? `/assignments/${todo[0].id}` : '/assignments', label: ['Submit', 'Assignment'], icon: 'submit' },
    { to: nowLive ? `/live/${nowLive.id}` : '/live', label: ['Join', 'Live Class'], icon: 'liveClass' },
    { to: '/buddy', label: ['Ask AI', 'Doubt'], icon: 'askAi' },
  ];
  return (
    <>
      {running && <Notice kind="warn"><b>You have a test in progress.</b> {running.title} ends at {timeText(running.open_deadline!)}. <Link className="link" to={`/attempts/${running.open_id}`}>Resume</Link></Notice>}
      {nowLive && <Notice kind="good"><b>Your class is live.</b> {nowLive.title}, {nowLive.teacher}. <Link className="link" to={`/live/${nowLive.id}`}>Join</Link></Notice>}
      <section className="hero" aria-label="Welcome">
        <svg className="hero-lines" viewBox="0 0 900 260" preserveAspectRatio="none" aria-hidden="true"><path d="M300 260C520 250 640 120 900 0v260z" fill="#fff" opacity=".08" /><path d="M520 260c120-30 250-90 380-190v190z" fill="#fff" opacity=".07" /></svg>
        <div>
          <p className="eyebrow">{BRAND.product} • Class {app.student.cls}</p>
          <h1>Welcome back, {firstName}!</h1>
          <p><span>Learn • Practice • Test</span> • Improve</p>
          <ul className="hero-stats">
            <li><Flame size={24} /><b>{app.streak}</b><span>day streak</span></li>
            <li><StarArt size={24} /><b>{app.points}</b><span>points</span></li>
            <li><Icon name="progressChart" size={24} /><b>{app.overallPct}%</b><span>complete</span></li>
          </ul>
          <Link to={resume} className="btn">Continue Learning <ArrowRight size={20} /></Link>
        </div>
        <div className="hero-buddy">
          <p className="speech">{cheerOfTheDay()}</p>
          <Mascot height={268} label={`${BRAND.name} mascot`} fallback={<img src={capBooks} className="cap-books" alt="" />} />
        </div>
      </section>
      <section className="panel">
        <h2>Quick Actions</h2>
        <div className="quick">
          {actions.map((a) => (
            <Link key={a.label.join()} to={a.to} className="card"><Icon name={a.icon} size={64} /><span>{a.label[0]}<br />{a.label[1]}</span></Link>
          ))}
        </div>
      </section>
      <div className="trio">
        <Link to="/progress" className="card">
          <h3>My Progress</h3>
          <div className="mini"><GlossRing pct={app.overallPct} size={112} /><span className="big-num"><b>{app.overallPct}%</b>Overall</span></div>
        </Link>
        {exam ? (
          <Link to={`/exams/${exam.id}`} className="card">
            <h3>Next Exam</h3>
            <div className="mini left"><Icon name="calendar" size={58} /><span><b>{exam.title}</b>{exam.state === 'open' ? `Open now, closes ${when(exam.closes_at!)}` : when(exam.opens_at!)}</span></div>
          </Link>
        ) : (
          <Link to={chapterTest ? `/quizzes/${chapterTest.code}/${chapterTest.n}` : '/quizzes'} className="card">
            <h3>Chapter Test</h3>
            <div className="mini left"><Icon name="calendar" size={58} /><span>{chapterTest ? <><b>Next: {app.subject(chapterTest.code)!.short} – Ch. {chapterTest.n}</b>Open now</> : <><b>No tests due</b>You are up to date</>}</span></div>
          </Link>
        )}
        <Link to={todo[0] ? `/assignments/${todo[0].id}` : '/assignments'} className="card">
          <h3>Recent Assignment</h3>
          <div className="mini left"><Icon name="assignment" size={58} /><span>{todo[0] ? <><b>{todo[0].title}</b>Due: {when(todo[0].due)}</> : <><b>All caught up</b>No pending work</>}</span></div>
        </Link>
      </div>
      {saved.length > 0 && (
        <section className="panel">
          <header className="panel-h"><h2>My Bookmarks</h2><Link className="link" to="/bookmarks">View all <ArrowRight size={22} /></Link></header>
          <div className="rows">{saved.map((r) => <ResourceRow key={r.id} r={r} place />)}</div>
        </section>
      )}
    </>
  );
}
