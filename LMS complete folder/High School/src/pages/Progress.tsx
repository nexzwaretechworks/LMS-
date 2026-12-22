import { Link, useSearchParams } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { Icon } from '../components/Icon';
import { Bar, Empty, Tabs, TubeRing, Wait } from '../components/ui';
import { PASS_MARK, shortDate, useApp, useLoad, when } from '../state';

interface Activity { id: string; kind: string; title: string; place: string; result: string; at: string }
const TABS = ['overview', 'subjects', 'tests', 'history'];

export function ProgressPage() {
  const app = useApp();
  const [params, setParams] = useSearchParams();
  const tab = Math.max(0, TABS.indexOf(params.get('tab') ?? ''));
  const history = useLoad<Activity[]>(tab === 0 || tab === 3 ? '/history' : null);
  const done = Object.values(app.chapters).filter((c) => c.completed).length, total = Object.keys(app.chapters).length;
  const table = (list: Activity[]) => (
    <table><thead><tr><th>Activity</th><th>Where</th><th>When</th><th>Result</th></tr></thead>
      <tbody>{list.map((h) => <tr key={h.id}><td><b>{h.title}</b></td><td>{h.place}</td><td>{when(h.at)}</td><td>{h.result}</td></tr>)}</tbody></table>
  );
  return (
    <>
      <h1>My Progress</h1>
      <Tabs items={['Overview', 'Subject-wise', 'Tests & Exams', 'History']} value={tab} onChange={(i) => setParams(i ? { tab: TABS[i] } : {}, { replace: true })} />
      {tab === 0 && (
        <>
          <div className="prog">
            <section className="card center"><TubeRing pct={app.overallScore ?? 0} size={280}><b>{app.overallScore === null ? '–' : `${app.overallScore}%`}</b>{app.overallScore === null ? 'No score yet' : 'Overall Score'}</TubeRing></section>
            <section className="card pad"><h2>Subject Scores</h2>
              <div className="bars">{app.subjects.map((s) => { const v = app.subjectScore(s.id); return <div key={s.id}><span>{s.name}</span><Bar pct={v ?? 0} gloss={s.id} label={`${s.name} score`} /><b>{v === null ? '–' : `${v}%`}</b></div>; })}</div>
            </section>
          </div>
          <div className="trio stats">
            <section className="card"><Icon name="progressChart" size={64} /><h3>Chapters Done</h3><b>{done}</b><span>of {total} chapters</span></section>
            <section className="card"><Icon name="progressTests" size={64} /><h3>Tests Taken</h3><b>{app.tests.length}</b><span>(Chapter & Exam)</span></section>
            <section className="card"><Icon name="trophy" size={64} /><h3>Average Rank</h3><b>{app.rank === null ? '–' : `#${app.rank}`}</b><span>in Class {app.student.cls}-{app.student.section}</span></section>
          </div>
          {!!history.data?.length && <section className="card table-wrap"><h2 className="table-h">Recent learning</h2>{table(history.data.slice(0, 5))}</section>}
        </>
      )}
      {tab === 1 && (
        <div className="rows">
          {app.subjects.map((s) => {
            const tests = app.tests.filter((t) => t.subject === s.id).length;
            const doneCount = s.chapters.filter((_, i) => app.status(s.id, i + 1) === 'completed').length;
            return (
              <Link key={s.id} className="row tall" to={`/learning/${s.id}`}>
                <SubjectIcon id={s.id} size={52} />
                <span className="row-t"><b>{s.name}</b>{doneCount} of {s.chapters.length} chapters • {tests} {tests === 1 ? 'test' : 'tests'} • {app.subjectScore(s.id) === null ? 'no score yet' : `average score ${app.subjectScore(s.id)}%`}<Bar pct={app.subjectPct(s.id)} gloss={s.id} label={`${s.name} completion`} /></span>
                <span className="pct">{app.subjectPct(s.id)}%<em>completed</em></span>
              </Link>
            );
          })}
        </div>
      )}
      {tab === 2 && (app.tests.length ? (
        <div className="card table-wrap"><table><thead><tr><th>Test</th><th>Subject</th><th>Date</th><th>Best score</th></tr></thead>
          <tbody>{app.tests.map((t) => <tr key={t.id}><td><Link to={`/attempts/${t.attempt}/result`}><b>{t.title}</b></Link></td><td>{app.subject(t.subject)!.name}</td><td>{shortDate(t.at)}</td><td><span className={`pill ${t.score >= PASS_MARK ? 'green' : 'amber'}`}>{t.score}%</span></td></tr>)}</tbody></table></div>
      ) : <Empty title="No tests yet">Your scores appear here after your first test.</Empty>)}
      {tab === 3 && (!history.data ? <Wait error={history.error} retry={history.reload} /> : history.data.length ? <div className="card table-wrap">{table(history.data)}</div> : <Empty title="Nothing here yet">Every lesson, video, PDF, practice set and test you do is listed here.</Empty>)}
    </>
  );
}
