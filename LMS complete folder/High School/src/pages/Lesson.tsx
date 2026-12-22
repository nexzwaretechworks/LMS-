import { ArrowRight, Check, ChevronLeft, Download, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { LinesGraph, ParabolaGraph } from '../components/Art';
import { Icon } from '../components/Icon';
import { NoteBox } from '../components/NoteBox';
import { BookmarkButton, clock, downloadNotes, useTracker } from '../components/Resources';
import { Crumbs, Maths, NotPublished, Rich, Tabs, Wait } from '../components/ui';
import { VideoFile } from '../components/VideoFile';
import { call, message } from '../api';
import type { LessonContent, Resource } from '../data/types';
import { PASS_MARK, REWARD, useLoad } from '../state';
import { useChapter } from './Learning';

const THEORY = ['Concept', 'Example', 'Key Points', 'Notes'];
const Figure = ({ kind }: { kind: LessonContent['figure'] }) => (kind === 'lines' ? <LinesGraph /> : kind === 'parabola' ? <ParabolaGraph /> : null);

export function TheoryPage() {
  const ch = useChapter();
  const go = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = Math.min(3, Math.max(0, Number(params.get('tab')) || 0));
  const res = ch?.files.find((r) => r.kind === 'lesson');
  const { mark, flush } = useTracker(res);
  useEffect(() => {
    if (!res || tab > 2) return;
    mark(tab, tab, tab + 1);
    void flush();
  }, [res?.id, tab, mark, flush]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ch) return <Navigate to="/learning" replace />;
  const { sub, title, lesson, base } = ch;
  const setTab = (i: number) => setParams({ tab: String(i) }, { replace: true });
  return (
    <>
      <Crumbs back={base} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Ch. ${ch.n}`, to: base }, { label: 'Theory' }]} />
      <header className="head"><h1>{title}</h1>{res && <BookmarkButton r={res} text />}</header>
      {!lesson ? <NotPublished back={`/learning/${sub.id}`} /> : (
        <>
          <Tabs items={THEORY} value={tab} onChange={setTab} />
          {tab === 0 && (
            <section className={`card concept${lesson.figure ? ' has-fig' : ''}`}>
              <h2>Concept Explanation</h2>
              <div className="concept-text">
                {lesson.concept.map((p) => <p key={p}><Rich text={p} /></p>)}
                {lesson.equations && <div className="eqs">{lesson.equations.map((e) => <div key={e}><Maths src={e} /></div>)}</div>}
                <p><Rich text={lesson.conclusion} /></p>
              </div>
              {lesson.figure && <div className="fig"><Figure kind={lesson.figure} /></div>}
            </section>
          )}
          {tab === 1 && (
            <section className="card concept">
              <h2>Worked Example</h2>
              <div className="concept-text"><p><b><Rich text={lesson.example.problem} /></b></p><ol className="steps">{lesson.example.steps.map((s) => <li key={s}><Rich text={s} /></li>)}</ol></div>
            </section>
          )}
          {tab === 2 && (
            <section className="card concept">
              <h2>Key Points</h2>
              <div className="concept-text"><ul className="keys">{lesson.keyPoints.map((k) => <li key={k}><Check size={20} strokeWidth={3} /><span><Rich text={k} /></span></li>)}</ul></div>
            </section>
          )}
          {tab === 3 && (
            <section className="card concept">
              <h2>My Notes</h2>
              <div className="concept-text notes">
                <NoteBox key={`${sub.id}-${ch.n}`} sid={sub.id} n={ch.n} rows={7} />
                <button className="btn ghost" onClick={() => downloadNotes(`${sub.name} – Chapter ${ch.n} ${title}`, lesson)}><Download size={20} /> Download chapter notes</button>
              </div>
            </section>
          )}
          <div className="pager">
            <button className="btn ghost" onClick={() => (tab ? setTab(tab - 1) : go(base))}><ChevronLeft size={22} /> Previous</button>
            <button className="btn" onClick={() => (tab < 3 ? setTab(tab + 1) : go(`${base}/video`))}>Next: {tab < 3 ? THEORY[tab + 1] : 'Video Lesson'} <ArrowRight size={22} /></button>
          </div>
        </>
      )}
    </>
  );
}

const SCENE_SECONDS = 6;
function buildScenes(title: string, l: LessonContent) {
  return [
    { head: title, lines: ['Chapter lesson'], fig: undefined },
    { head: 'The idea', lines: l.concept, fig: undefined },
    { head: 'Remember', lines: [...(l.equations ?? []).map((e) => `$${e}$`), l.conclusion], fig: undefined },
    ...(l.figure ? [{ head: 'See it on the graph', lines: [], fig: l.figure }] : []),
    { head: 'Example', lines: [l.example.problem], fig: undefined },
    { head: 'Solution', lines: l.example.steps, fig: undefined },
    { head: 'Key points', lines: l.keyPoints, fig: undefined },
  ];
}

export function VideoPage() {
  const ch = useChapter();
  if (!ch) return <Navigate to="/learning" replace />;
  const { sub, n, title, lesson, base, files } = ch;
  const res = files.find((r) => r.kind === 'video');
  return (
    <>
      <Crumbs back={base} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Ch. ${n}`, to: base }, { label: 'Video Lesson' }]} />
      <header className="head"><h1>{title}</h1>{res && <BookmarkButton r={res} text />}</header>
      {!res || (!lesson && !res.file_id) ? <NotPublished back={`/learning/${sub.id}`} /> : (
        <>
          <section className="card player">{res.file_id ? <VideoFile key={res.id} r={res} /> : <BoardLesson key={res.id} r={res} title={title} lesson={lesson!} />}</section>
          <p className="muted">{res.pct >= 100 ? 'You have watched this lesson.' : `${res.pct}% watched. Only the parts you play are counted.`}</p>
          <div className="pager">
            <Link className="btn ghost" to={`${base}/theory`}><ChevronLeft size={22} /> Theory</Link>
            <Link className="btn" to={`${base}/practice`}>Next: Practice <ArrowRight size={22} /></Link>
          </div>
        </>
      )}
    </>
  );
}

/** The built-in animated lesson, drawn from the approved lesson text. */
function BoardLesson({ r, title, lesson }: { r: Resource; title: string; lesson: LessonContent }) {
  const scenes = useMemo(() => buildScenes(title, lesson), [title, lesson]);
  const total = scenes.length * SCENE_SECONDS;
  const [t, setT] = useState(() => (r.pct < 100 && r.position < total - 1 ? r.position : 0));
  const [playing, setPlaying] = useState(false);
  const at = useRef(t);
  at.current = t;
  const { mark, flush } = useTracker(r);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const from = at.current, to = Math.min(total, Math.round((from + 0.1) * 10) / 10);
      mark(to, from, to);
      at.current = to;
      setT(to);
      if (to >= total) setPlaying(false);
    }, 100);
    return () => { clearInterval(id); void flush(); };
  }, [playing, total, mark, flush]);
  const i = Math.min(scenes.length - 1, Math.floor(t / SCENE_SECONDS));
  const scene = scenes[i];
  const ended = t >= total;
  return (
    <>
      <div className="board" onClick={() => setPlaying((p) => !p && !ended)}>
        <div key={i} className="scene">
          <h2>{scene.head}</h2>
          {scene.lines.map((l, k) => <p key={l} style={{ animationDelay: `${0.25 + k * 0.7}s` }}><Rich text={l} /></p>)}
          {scene.fig && <div className="scene-fig"><Figure kind={scene.fig} /></div>}
        </div>
        {!playing && !ended && <span className="big-play"><Play size={40} fill="#fff" /></span>}
      </div>
      <div className="controls">
        <button onClick={() => { if (ended) { setT(0); setPlaying(true); } else setPlaying((p) => !p); }} aria-label={ended ? 'Replay' : playing ? 'Pause' : 'Play'}>{ended ? <RotateCcw /> : playing ? <Pause /> : <Play />}</button>
        <input type="range" min={0} max={total} step={0.1} value={t} onChange={(e) => { const v = Number(e.target.value); at.current = v; setT(v); mark(v); }} aria-label="Seek" style={{ ['--p' as string]: `${(t / total) * 100}%` }} />
        <span>{clock(t)} / {clock(total)}</span>
      </div>
    </>
  );
}

interface PracticeQ { id: string; text: string; options: string[]; type: string; solved: boolean }

export function PracticePage() {
  const ch = useChapter();
  const { data: list, error, reload } = useLoad<PracticeQ[]>(ch ? `/practice/chapter/${ch.sub.id}/${ch.n}` : null);
  if (!ch) return <Navigate to="/learning" replace />;
  const { sub, n, title, base } = ch;
  return (
    <>
      <Crumbs back={base} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Ch. ${n}`, to: base }, { label: 'Practice' }]} />
      {!list ? <Wait error={error} retry={reload} /> : !list.length ? <><h1>{title}</h1><NotPublished back={`/learning/${sub.id}`} /></> : <PracticeRun key={list[0].id} list={list} next={`/quizzes/${sub.id}/${n}`} refresh={ch.app.refresh} />}
    </>
  );
}
function PracticeRun({ list, next, refresh }: { list: PracticeQ[]; next: string; refresh: () => Promise<void> }) {
  const [solved, setSolved] = useState(() => list.filter((q) => q.solved).map((q) => q.id));
  const [i, setI] = useState(() => Math.max(0, list.findIndex((q) => !q.solved)));
  const [pick, setPick] = useState<{ v: unknown; right?: boolean; why?: string; error?: string } | null>(null);
  const [num, setNum] = useState<number[] | string>('');
  const q = list[i];
  const many = q.type === 'multi', typed = q.type === 'number';
  const busy = !!pick && pick.right === undefined && !pick.error;
  const move = (k: number) => { setI(k); setPick(null); setNum(''); };
  const check = async (v: unknown) => {
    if (busy || pick?.right) return;
    setPick({ v });
    try {
      const r = await call<{ right: boolean; why?: string }>('POST', '/practice/answer', { question: q.id, value: v });
      setPick({ v, ...r });
      if (r.right && !solved.includes(q.id)) { setSolved([...solved, q.id]); refresh().catch(() => {}); }
    } catch (e) { setPick({ v, error: message(e) }); }
  };
  const ticks = Array.isArray(num) ? num : [];
  const chosen = (k: number) => (many ? (pick ? (pick.v as number[]).includes(k) : ticks.includes(k)) : pick?.v === k);
  return (
    <>
      <section className="card quiz">
        <header><h2>Practice {i + 1} of {list.length}</h2><span className="pill violet-pill">{solved.length} solved</span></header>
        <p className="q"><Rich text={q.text} /></p>
        {typed ? (
          <form className="num" onSubmit={(e) => { e.preventDefault(); if (String(num).trim()) void check(num); }}><input inputMode="decimal" value={String(num)} disabled={!!pick?.right} onChange={(e) => { setNum(e.target.value); setPick(null); }} placeholder="Type a number" aria-label="Your answer" /><button className="btn" disabled={busy}>Check</button></form>
        ) : (
          <div className="opts">
            {q.options.map((o, k) => {
              const on = chosen(k), tone = !on ? '' : pick?.right === false ? ' bad' : ' on';
              return <button key={k} aria-pressed={on} className={`opt${tone}`} onClick={() => { if (!many) return void check(k); if (pick?.right) return; setPick(null); setNum(on ? ticks.filter((x) => x !== k) : [...ticks, k]); }}><span className={many ? 'radio box' : 'radio'} /><span><Rich text={o} /></span>{on && pick?.right !== undefined && (pick.right ? <Check className="mark" /> : <X className="mark" />)}</button>;
            })}
            {many && <button className="btn" disabled={busy || !ticks.length || !!pick?.right} onClick={() => check(ticks)}>Check</button>}
          </div>
        )}
        {pick?.right !== undefined && <p className={`why${pick.right ? ' good' : ''}`} role="status">{pick.right ? <><b>Correct.</b> <Rich text={pick.why ?? ''} /></> : <><b>Not quite.</b> Try again, or check the theory page.</>}</p>}
        {pick?.error && <p className="why" role="alert">{pick.error}</p>}
      </section>
      <div className="pager">
        <button className="btn ghost" disabled={i === 0} onClick={() => move(i - 1)}><ChevronLeft size={22} /> Previous</button>
        {i === list.length - 1 ? <Link className="btn" to={next}>Go to Test <ArrowRight size={22} /></Link> : <button className="btn" onClick={() => move(i + 1)}>Next <ArrowRight size={22} /></button>}
      </div>
    </>
  );
}

export function RewardPage() {
  const ch = useChapter();
  if (!ch) return <Navigate to="/learning" replace />;
  const { sub, n, title, base, state: st } = ch;
  const done = st.completed;
  const next = sub.chapters[n] ? n + 1 : null;
  const items = [['Read the theory', st.theory], ['Watch the video lesson', st.video], ['Solve all practice questions', st.practice], [`Score ${PASS_MARK}% or more in the test`, st.test]] as const;
  return (
    <>
      <Crumbs back={base} items={[{ label: sub.name, to: `/learning/${sub.id}` }, { label: `Ch. ${n}`, to: base }, { label: 'Completion Reward' }]} />
      <section className="card reward">
        <Icon name="stepReward" size={150} />
        <h1>{done ? 'Chapter complete!' : 'Almost there'}</h1>
        <p>{done ? `You finished Chapter ${n}: ${title}.` : `Finish these steps to earn your reward for Chapter ${n}: ${title}.`}</p>
        <span className="reward-pts"><Icon name="bonusStar" size={40} /> +{REWARD} Points</span>
        {!done && <ul>{items.map(([t, v]) => <li key={t} className={v >= 1 ? 'ok' : ''}>{v >= 1 ? <Check size={20} strokeWidth={3} /> : <span className="radio" />}{t}</li>)}</ul>}
        {done ? <Link className="btn" to={next ? `/learning/${sub.id}/${next}` : `/learning/${sub.id}`}>{next ? `Go to Chapter ${next}` : 'Back to chapters'} <ArrowRight size={20} /></Link> : <Link className="btn" to={base}>Back to chapter <ArrowRight size={20} /></Link>}
      </section>
    </>
  );
}
