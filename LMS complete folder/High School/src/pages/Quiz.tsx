import { ChevronRight } from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { SubjectIcon } from '../components/Art';
import { Crumbs, Empty, NotPublished, Notice, Tabs, Wait } from '../components/ui';
import type { Exam, SubjectId } from '../data/types';
import { PASS_MARK, shortDate, timeText, useApp, useLoad, when } from '../state';
import { ExamIntro } from './Exam';
import { useChapter } from './Learning';

interface Past { id: string; n: number; submitted_at: string; submitted_by: string; status: string; title: string; subject: SubjectId; score: number | null }

function ExamRow({ e }: { e: Exam }) {
  const app = useApp();
  const test = e.kind === 'chapter_test';
  const to = e.state === 'in_progress' ? `/attempts/${e.open_id}` : test ? `/quizzes/${e.code}/${e.n}` : `/exams/${e.id}`;
  const facts = `${e.questions} ${e.questions === 1 ? 'question' : 'questions'} • ${e.minutes} min`;
  const line = e.state === 'in_progress' ? `Ends at ${timeText(e.open_deadline!)}, ${e.answered} of ${e.questions} answered`
    : test ? `${app.subject(e.code)!.chapters[e.n! - 1]} • ${facts}`
    : e.state === 'upcoming' ? `${when(e.opens_at!)} • ${facts} • ${e.marks} marks`
    : e.state === 'open' ? `Closes ${when(e.closes_at!)} • ${facts} • ${e.marks} marks` : 'Submitted, waiting for your result';
  const pill = e.state === 'in_progress' ? ['amber', 'Resume'] : e.state === 'upcoming' ? ['grey', `Opens ${shortDate(e.opens_at!)}`]
    : e.state === 'open' ? (e.best !== null ? ['amber', `Best ${e.best}%`] : ['violet-pill', 'Start']) : ['grey', 'Waiting'];
  return (
    <Link className="row" to={to}>
      <SubjectIcon id={e.code} size={44} /><span className="row-t"><b>{test ? `${e.subject} – Chapter ${e.n} Test` : e.title}</b>{line}</span>
      <span className={`pill ${pill[0]}`}>{pill[1]}</span><ChevronRight size={24} />
    </Link>
  );
}

export function QuizListPage() {
  const app = useApp();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'results' ? 2 : 0;
  // Chapter tests show for the chapters the student is on. Exams always show.
  const next = new Map(app.subjects.map((s) => [s.id, app.currentChapter(s.id)]));
  const shown = (e: Exam) => e.state === 'in_progress' || (e.kind === 'exam'
    ? e.state === 'upcoming' || e.state === 'open' || e.waiting
    : (e.best ?? 0) < PASS_MARK && (e.n === next.get(e.code) || app.chapter(e.code, e.n!).started));
  const list = app.exams.filter((e) => e.questions > 0 && shown(e)).sort((a, b) => Number(b.state === 'in_progress') - Number(a.state === 'in_progress'));
  const running = app.exams.find((e) => e.state === 'in_progress');
  const past = useLoad<Past[]>(tab === 2 ? '/attempts' : null);
  return (
    <>
      <h1>Quizzes & Tests</h1>
      <QuizTabs tab={tab} set={(i) => setParams(i === 2 ? { tab: 'results' } : {}, { replace: true })} />
      {tab === 0 && (
        <>
          {running && <Notice kind="warn"><b>You have a test in progress.</b> The timer keeps running. It ends at {timeText(running.open_deadline!)}.</Notice>}
          <div className="rows">{list.map((e) => <ExamRow key={e.id} e={e} />)}</div>
          {!list.length && <Empty title="No tests right now">Tests appear here when your teacher schedules one or publishes a chapter.</Empty>}
        </>
      )}
      {tab === 2 && (!past.data ? <Wait error={past.error} retry={past.reload} /> : past.data.length ? (
        <div className="rows">
          {past.data.map((t) => (
            <Link className="row" key={t.id} to={`/attempts/${t.id}/result`}>
              <SubjectIcon id={t.subject} size={44} /><span className="row-t"><b>{t.title}</b>Attempt {t.n} • {when(t.submitted_at)}{t.submitted_by === 'timer' && ' • time ran out'}</span>
              <span className={`pill ${t.score === null ? 'grey' : t.score >= PASS_MARK ? 'green' : 'amber'}`}>{t.score === null ? 'Waiting' : `${t.score}%`}</span><ChevronRight size={24} />
            </Link>
          ))}
        </div>
      ) : <Empty title="No results yet">Every test you take is listed here with its date and score.</Empty>)}
    </>
  );
}

/** Practice is its own page, so the middle tab opens it. */
export function QuizTabs({ tab, set }: { tab: number; set: (i: number) => void }) {
  const go = useNavigate();
  return <Tabs items={['Upcoming', 'Practice', 'Results']} value={tab} onChange={(i) => (i === 1 ? go('/practice') : set(i))} />;
}

/** The test at the end of a chapter. */
export function QuizPage() {
  const ch = useChapter();
  if (!ch) return <Navigate to="/quizzes" replace />;
  const { sub, n, base, state } = ch;
  return (
    <>
      <Crumbs back={base} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Chapter Test – Ch. ${n}` }]} />
      {state.testId ? <ExamIntro key={state.testId} id={state.testId} chapter={{ title: ch.title, base, practiceLeft: state.practice < 1 && state.total > 0 }} /> : <NotPublished back={`/learning/${sub.id}`} />}
    </>
  );
}
