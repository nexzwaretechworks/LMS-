import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Circle, FlaskConical, Globe, Languages, type LucideIcon } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Compass, Mesh, SubjectIcon } from '../components/Art';
import { Icon, type IconName } from '../components/Icon';
import { NoteBox } from '../components/NoteBox';
import { ResourceRow } from '../components/Resources';
import { Bar, Chips, Crumbs, Empty, NotPublished, Ring, Tabs } from '../components/ui';
import type { ResourceKind, SubjectId } from '../data/types';
import { REWARD, PASS_MARK, useApp } from '../state';

export function MyLearningPage() {
  const app = useApp();
  const [tab, setTab] = useState(0);
  const list = app.subjects.filter((s) => {
    const p = app.subjectPct(s.id);
    return tab === 0 || (tab === 1 ? p < 100 : p >= 100);
  });
  return (
    <>
      <h1>My Learning</h1>
      <Tabs items={['All Subjects', 'In Progress', 'Completed']} value={tab} onChange={setTab} />
      {list.length ? (
        <div className="subjects">
          {list.map((s) => (
            <Link key={s.id} to={`/learning/${s.id}`} className={`subject s-${s.id}`}>
              <SubjectIcon id={s.id} />
              <h2>{s.name}</h2>
              {s.note && <span className="note">{s.note}</span>}
              <span>{s.chapters.length} Chapters</span>
              <b>{app.subjectPct(s.id)}%</b>
              <Bar pct={app.subjectPct(s.id)} label={`${s.name} progress`} />
            </Link>
          ))}
        </div>
      ) : <Empty title="No completed subjects yet">Finish every chapter in a subject and it will appear here.</Empty>}
    </>
  );
}

const ART: Record<Exclude<SubjectId, 'maths'>, LucideIcon> = { science: FlaskConical, english: BookOpen, social: Globe, tamil: Languages };

const SUBJECT_TABS = ['chapters', 'resources', 'practice', 'notes'];

export function SubjectPage() {
  const app = useApp();
  const go = useNavigate();
  const sub = app.subject(useParams().sid ?? '');
  const [params, setParams] = useSearchParams();
  const tab = Math.max(0, SUBJECT_TABS.indexOf(params.get('tab') ?? ''));
  const [kind, setKind] = useState<'all' | ResourceKind>('all');
  if (!sub) return <Navigate to="/learning" replace />;
  const Art = sub.id === 'maths' ? null : ART[sub.id];
  const base = `/learning/${sub.id}`;
  const open = sub.chapters.map((title, i) => ({ title, n: i + 1, c: app.chapter(sub.id, i + 1), files: app.chapterResources(sub.id, i + 1) }));
  const withFiles = open.map((c) => ({ ...c, files: c.files.filter((r) => kind === 'all' || r.kind === kind) })).filter((c) => c.files.length);
  const withPractice = open.filter((c) => c.c.total > 0);

  return (
    <>
      <h1 className="with-back"><Link to="/learning" className="back" aria-label="Back to My Learning"><ArrowLeft size={26} /></Link>{sub.name}</h1>
      <section className="banner">
        <Mesh />
        <div><h2>{sub.name}</h2><p>Class {app.student.cls} &nbsp;•&nbsp; {sub.chapters.length} Chapters</p></div>
        {Art ? <Art className="banner-art lucide-art" strokeWidth={1.2} /> : <Compass />}
        <span className="banner-ring"><Ring pct={app.subjectPct(sub.id)} size={144} stroke={17}><b>{app.subjectPct(sub.id)}%</b>Completed</Ring></span>
      </section>
      <Tabs items={['Chapters', 'Resources', 'Practice', 'Notes']} value={tab} onChange={(i) => setParams(i ? { tab: SUBJECT_TABS[i] } : {}, { replace: true })} />
      {tab === 0 && (
        <div className="rows">
          {sub.chapters.map((title, i) => {
            const n = i + 1;
            const st = app.status(sub.id, n);
            return (
              <button key={title} className="row" onClick={() => go(st === 'current' ? app.resume(sub.id, n) : `${base}/${n}`)}>
                {st === 'completed' ? <span className="tick"><Check size={20} strokeWidth={3.4} /></span> : <Circle size={34} className="ring-ico" />}
                <span className="row-t"><b>Chapter {n}: {title}</b></span>
                {st === 'completed' && <span className="pill green">Completed</span>}
                {st === 'current' && <span className="btn">Continue <ArrowRight size={20} /></span>}
                {st !== 'current' && <ChevronRight size={24} />}
              </button>
            );
          })}
        </div>
      )}
      {tab === 1 && (
        <>
          <Chips label="Type" value={kind} onChange={setKind} items={[['all', 'All'], ['lesson', 'Lessons'], ['video', 'Videos'], ['pdf', 'PDFs']]} />
          {withFiles.map((c) => <Fragment key={c.n}><h2 className="sub">Chapter {c.n}: {c.title}</h2><div className="rows">{c.files.map((r) => <ResourceRow key={r.id} r={r} />)}</div></Fragment>)}
          {!withFiles.length && (kind === 'all' ? <Empty title="No resources yet">Resources appear when your teacher publishes a chapter.</Empty> : <Empty title="Nothing of this type yet">Choose All to see the other resources.</Empty>)}
        </>
      )}
      {tab === 2 && (
        <div className="rows">
          {withPractice.map(({ n, title, c }) => (
            <Link key={n} className="row" to={`${base}/${n}/practice`}>
              <Icon name="stepPractice" size={50} /><span className="row-t"><b>Chapter {n}: {title}</b>{c.solved} of {c.total} solved</span>
              <span className={`pill ${c.solved === c.total ? 'green' : 'violet-pill'}`}>{c.solved === c.total ? 'Completed' : 'Practise'}</span><ChevronRight size={24} />
            </Link>
          ))}
          {!withPractice.length && <Empty title="No practice sets yet">Practice appears when your teacher publishes a chapter.</Empty>}
        </div>
      )}
      {tab === 3 && <SubjectNotes sid={sub.id} chapters={open} />}
    </>
  );
}

function SubjectNotes({ sid, chapters }: { sid: SubjectId; chapters: { n: number; title: string }[] }) {
  const app = useApp();
  const [n, setN] = useState(app.currentChapter(sid) ?? chapters[0]?.n ?? 1);
  return (
    <div className="card notes">
      <label>Chapter
        <select value={n} onChange={(e) => setN(Number(e.target.value))}>{chapters.map((c) => <option key={c.n} value={c.n}>Chapter {c.n}: {c.title}</option>)}</select>
      </label>
      <NoteBox key={n} sid={sid} n={n} rows={9} />
    </div>
  );
}

export function useChapter() {
  const app = useApp();
  const { sid, n: raw } = useParams();
  const sub = app.subject(sid ?? '');
  const n = Number(raw);
  const title = sub?.chapters[n - 1];
  if (!sub || !title) return null;
  const files = app.chapterResources(sub.id, n);
  return { app, sub, n, title, state: app.chapter(sub.id, n), files, lesson: app.lesson(sub.id, n), base: `/learning/${sub.id}/${n}` };
}

export function ChapterPage() {
  const ch = useChapter();
  const go = useNavigate();
  if (!ch) return <Navigate to="/learning" replace />;
  const { sub, n, title, lesson, base, state: st, files } = ch;
  const done = st.completed;
  const pct = st.pct;
  const firstOpen = (['theory', 'video', 'practice', 'test'] as const).find((k) => st[k] < 1);
  const testScore = st.best;
  const extra = files.filter((r) => r.file_id);
  const steps: { k: 'theory' | 'video' | 'practice' | 'test'; t: string; d: string; to: string; cls: string; icon: IconName }[] = [
    { k: 'theory', t: 'Theory', d: 'Learn concepts', to: `${base}/theory`, cls: 'st-green', icon: 'stepTheory' },
    { k: 'video', t: 'Video Lesson', d: 'Watch & understand', to: `${base}/video`, cls: 'st-blue', icon: 'stepVideo' },
    { k: 'practice', t: 'Practice', d: 'Solve questions', to: `${base}/practice`, cls: 'st-purple', icon: 'stepPractice' },
    { k: 'test', t: 'Test', d: 'Chapter test', to: `/quizzes/${sub.id}/${n}`, cls: st.test >= 1 ? 'st-purple' : 'st-grey', icon: st.test >= 1 ? 'progressTests' : 'stepTest' },
  ];
  return (
    <>
      <Crumbs back={`/learning/${sub.id}`} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Chapter ${n}` }]} />
      <section className="card chap-head">
        <h1>Chapter {n}: {title}</h1>
        <div><span>Overall Progress</span><b>{pct}%</b><Bar pct={pct} label="Chapter progress" /></div>
      </section>
      {!lesson && !extra.length && <NotPublished back={`/learning/${sub.id}`} />}
      {lesson && (
        <>
          <section className="card journey">
            {steps.map((s) => {
              const ok = st[s.k] >= 1;
              const active = !ok && s.k === firstOpen;
              return (
                <div className="step-wrap" key={s.k}>
                  <button className={`step ${s.cls}${active ? ' active' : ''}`} onClick={() => go(s.to)}>
                    <span className="orb"><Icon name={s.icon} size={80} />{ok && <span className="tick"><Check size={20} strokeWidth={3.4} /></span>}</span>
                    <b>{s.t}</b><span>{s.d}</span>
                    {ok ? <em className="ok"><Check size={18} strokeWidth={3} /> Completed</em>
                      : s.k === 'test' && testScore !== null ? <em className="pill violet-pill">Best {testScore}%</em>
                      : active || st[s.k] > 0 ? <em className="pill violet-pill">In Progress</em> : <em className="pill line">Not Started</em>}
                  </button>
                  <ArrowRight className={`arrow${ok ? ' done' : ''}`} size={34} strokeWidth={2} />
                </div>
              );
            })}
            <div className="step-wrap">
              <button className={`step st-gold`} onClick={() => go(`${base}/reward`)}>
                <span className="orb"><Icon name="stepReward" size={84} />{done && <span className="tick"><Check size={20} strokeWidth={3.4} /></span>}</span>
                <b>Completion Reward</b><span>Earn points & badge</span>
              </button>
            </div>
          </section>
          <div className="goal">
            <section className="card"><Icon name="chapterGoal" size={56} /><span><h3>Chapter Goal</h3>Master the concepts, solve problems, and score {PASS_MARK}%+ in the chapter test.</span></section>
            <section className="card"><Icon name="bonusStar" size={52} /><span><h3>+{REWARD} Points</h3>on Completion</span></section>
          </div>
        </>
      )}
      {extra.length > 0 && <><h2 className="sub">Chapter resources</h2><div className="rows">{extra.map((r) => <ResourceRow key={r.id} r={r} />)}</div></>}
    </>
  );
}
