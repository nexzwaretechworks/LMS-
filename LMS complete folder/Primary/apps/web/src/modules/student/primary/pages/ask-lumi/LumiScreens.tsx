import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useClearLumiHistory,
  useLumiConversations,
  useLumiInsights,
  useLumiNotes,
  useLumiPractice,
  useLumiStudyPlan,
  useSaveLumiNotes,
  type ApiError,
  type LumiPractice,
  type LumiStudyPlan,
} from '@als/api-client';
import { relativeDayTime } from '@/modules/student/common/format';
import { img } from '../../assets';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { confettiFrom } from '../../fx/confetti';
import { playSound } from '../../fx/sound';
import { confirmModal } from '../../state/modal';
import { toast } from '../../state/toast';
import { P } from '../../paths';
import { LumiCrumbs, lumiPath, useLessonParam } from './common';

/* ---------------------------------------------------------------- screen 1: hub */
export function LumiHub() {
  const ins = useLumiInsights();
  const cards = [
    { to: lumiPath.chat(), icon: 'icon-ask-doubt', title: 'Ask a Doubt', desc: 'Chat and get answers anytime' },
    { to: lumiPath.chat('explain'), icon: 'icon-explain-concept', title: 'Easy Explanations', desc: 'Understand any topic step by step' },
    { to: lumiPath.practice(), icon: 'icon-practice-questions', title: 'Practice Questions', desc: 'Test yourself with quick questions' },
    { to: lumiPath.plan, icon: 'icon-study-plan', title: 'My Study Plan', desc: 'A plan made just for you' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen1">
      <div className="qz-card qz-dashboard hub-card">
        <div className="qz-dash-head">
          <h1 className="als-h-reset">
            <img src={img('signs/ask-lumi-sign.webp')} alt="Ask Lumi" className="qz-wood-sign" />
          </h1>
          <p className="qz-tagline">Your Smart Learning Friend! What do you need help with?</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/ai-robot-reading.webp')} alt="" className="qz-fox qz-fox-dash" />
          <div className="qz-mode-grid">
            {cards.map((c) => (
              <Link key={c.title} to={c.to} className="qz-mode-card" onClick={() => playSound('pop')}>
                <img src={img(`icons/ai-buddy/${c.icon}.webp`)} alt="" className="qz-mode-icon" />{' '}
                <span className="qz-mode-title">{c.title}</span>{' '}
                <span className="qz-mode-desc">{c.desc}</span>
              </Link>
            ))}
          </div>
        </div>
        <nav className="als-lumi-hub-links" aria-label="More from Lumi">
          <Link to={lumiPath.history}>🕘 My conversations</Link>
          <Link to={lumiPath.insights}>📊 My learning insights</Link>
          {ins.data && (
            <span>
              💬 {ins.data.remainingToday} of {ins.data.dailyLimit} questions left today
            </span>
          )}
        </nav>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 2: choose a help option */
export function LumiHelp() {
  const tiles = [
    { to: lumiPath.chat(), icon: 'icon-ask-doubt', name: 'Ask a Doubt' },
    { to: lumiPath.chat('explain'), icon: 'icon-explain-concept', name: 'Explain a Concept' },
    { to: lumiPath.practice(), icon: 'icon-practice-questions', name: 'Practice Questions' },
    { to: lumiPath.notes(), icon: 'icon-summarize-notes', name: 'Summarize / Notes' },
    { to: lumiPath.chat('explain'), icon: 'icon-examples', name: 'Examples' },
    { to: lumiPath.plan, icon: 'icon-study-plan', name: 'Study Plan' },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen2">
      <LumiCrumbs current="Get Help" root="hub" />
      <div className="view-dashboard-card ai-help-options-card">
        <div className="ai-help-body-split">
          <div className="ai-help-mascot-col">
            <img src={img('characters/ai-robot-pointing.webp')} alt="" className="ai-help-robot-img" />
          </div>
          <div className="ai-help-content-col">
            <h1 className="ai-help-main-title">How can I help you today?</h1>
            <div className="ai-options-grid-3x2">
              {tiles.map((t) => (
                <Link key={t.name} className="ai-option-tile" to={t.to} onClick={() => playSound('pop')}>
                  <img src={img(`icons/ai-buddy/${t.icon}.webp`)} className="ai-opt-3d-ico" alt="" />{' '}
                  <span className="ai-opt-name">{t.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

/** Loading / error wrapper for screens that need a lesson (from ?lesson= or the study plan). */
function NeedsLesson({ kind, current, children }: { kind: 'practice' | 'learn'; current: string; children: (lessonId: string) => React.ReactNode }) {
  const l = useLessonParam(kind);
  if (l.error) return <ErrorState error={l.error as ApiError} />;
  if (l.loading) return <Skeleton rows={4} />;
  if (!l.lessonId)
    return (
      <div className="flow-screen-panel active-screen">
        <LumiCrumbs current={current} />
        <EmptyState title="Pick a lesson first" body="Open a lesson in My Learning, then come back to Lumi." action={<Link className="qz-btn qz-btn-green" to={P.learning}>My Learning</Link>} />
      </div>
    );
  return <>{children(l.lessonId)}</>;
}

/* ---------------------------------------------------------------- screen 5: practice questions */
export function LumiPracticeScreen() {
  return <NeedsLesson kind="practice" current="Practice Questions">{(id) => <PracticeLoader lessonId={id} />}</NeedsLesson>;
}

function PracticeLoader({ lessonId }: { lessonId: string }) {
  const q = useLumiPractice(lessonId);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} label="Lumi is making questions…" />;
  return <PracticeGame key={lessonId} p={q.data} />;
}

function PracticeGame({ p }: { p: LumiPractice }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [firstTry, setFirstTry] = useState(0);
  const [missed, setMissed] = useState(false);
  const [done, setDone] = useState(false);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const q = p.questions[qi]!;
  const total = p.questions.length;
  const correct = picked === q.answerOptionId;
  const answered = qi + (correct ? 1 : 0);

  const pick = (id: string, el: HTMLElement) => {
    if (correct || done) return;
    setPicked(id);
    if (id === q.answerOptionId) {
      playSound('celebration');
      confettiFrom(el);
      if (!missed) setFirstTry((n) => n + 1);
      setTimeout(() => nextBtn.current?.focus(), 0);
    } else {
      playSound('pop');
      setMissed(true);
    }
  };
  const next = () => {
    playSound('chime');
    if (qi === total - 1) return setDone(true);
    setQi((i) => i + 1);
    setPicked(null);
    setMissed(false);
  };

  return (
    <div className="flow-screen-panel active-screen" id="aiScreen5">
      <LumiCrumbs current="Practice Questions" />
      <h1 className="als-visually-hidden">Practice Questions</h1>
      <div className="view-dashboard-card ai-practice-stage-card">
        <div className="ai-practice-hud-pill">
          <img src={img('icons/ai-buddy/icon-calculator.webp')} className="hud-inline-ico" alt="" /> <span>{p.title}</span>
        </div>
        <div className="ai-practice-body-layout">
          <div className="ai-practice-q-col">
            {done ? (
              <h2 className="ai-q-title">You finished the practice! 🎉</h2>
            ) : (
              <>
                <h2 className="ai-q-title" id="lumi-q">{q.prompt}</h2>
                <div className="ai-q-options-list" role="group" aria-labelledby="lumi-q">
                  {q.options.map((o, i) => {
                    const chosen = picked === o.id;
                    const right = chosen && o.id === q.answerOptionId;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={`ai-option-btn-row${right ? ' correct-active' : ''}${chosen && !right ? ' als-opt-wrong' : ''}`}
                        aria-pressed={chosen}
                        onClick={(e) => pick(o.id, e.currentTarget)}
                      >
                        <span className="opt-alpha-badge" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                        <span className="opt-val-text">{o.label}</span>
                        {right && <img src={img('icons/ai-buddy/icon-check-green.webp')} className="opt-check-badge" alt="Correct" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div className="ai-q-bottom-nav">
              <span className="ai-q-progress-lbl">
                {done ? total : qi + 1} of {total} Questions
              </span>
              <div className="ai-q-progress-bar" role="progressbar" aria-label="Practice progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done ? total : answered}>
                <div className="progress-bar-fill" style={{ width: `${Math.round(((done ? total : answered) / total) * 100)}%` }}></div>
              </div>
            </div>
          </div>
          <div className="ai-robot-praise-col">
            <div className="ai-praise-speech-bubble" aria-live="polite">
              {done ? (
                <>
                  <strong>All done!</strong>
                  <br />
                  You got {firstTry} of {total} right first time. 🌟
                </>
              ) : picked ? (
                <>
                  <strong>{correct ? 'Great!' : 'Oops!'}</strong>
                  <br />
                  {correct ? q.feedbackCorrect.replace(/^Great!\s*/, '') : q.feedbackWrong}
                </>
              ) : (
                <>
                  <strong>Your turn!</strong>
                  <br />
                  Tap the right answer. 🤔
                </>
              )}
            </div>
            <img src={img('characters/ai-robot-thumbs-up.webp')} alt="" className="ai-praise-robot-img" />{' '}
            {done ? (
              <Link className="btn-ai-next-purple" to={lumiPath.hub}>Back to Lumi ▶</Link>
            ) : (
              <button ref={nextBtn} type="button" className="btn-ai-next-purple" disabled={!correct} onClick={next}>
                {qi === total - 1 ? 'Finish ▶' : 'Next ▶'}
              </button>
            )}
          </div>
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 6: quick notes */
export function LumiNotesScreen() {
  return <NeedsLesson kind="learn" current="Summarize Notes">{(id) => <NotesLoader lessonId={id} />}</NeedsLesson>;
}

function NotesLoader({ lessonId }: { lessonId: string }) {
  const q = useLumiNotes(lessonId);
  const save = useSaveLumiNotes();
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} label="Lumi is writing your notes…" />;
  const n = q.data;
  const download = () => {
    const body = [n.title, '', ...n.points.map((p) => `✓ ${p}`), ...(n.example ? ['', `Example: ${n.example}`] : [])].join('\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${n.title.replace(/[–—]/g, '-').replace(/[\\/:*?"<>|]/g, '')}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSound('pop');
  };
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen6">
      <LumiCrumbs current="Summarize Notes" />
      <div className="view-dashboard-card ai-notes-stage-card">
        <div className="spiral-notepad-container">
          <div className="notepad-spiral-rings" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => <span key={i} className="spiral-ring"></span>)}
          </div>
          <div className="notepad-inner-sheet">
            <div className="notepad-content-layout">
              <div className="notepad-notes-col">
                <h1 className="notepad-main-title">{n.title}</h1>
                <ul className="als-unstyled-list">
                  {n.points.map((p, i) => (
                    <li key={i} className="notepad-bullet-item">
                      <img src={img('icons/ai-buddy/icon-check-green.webp')} className="notepad-check-ico" alt="" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
                {n.example && (
                  <div className="notepad-example-box">
                    <strong>Example:</strong>
                    <br /> <span className="example-math">{n.example}</span>
                  </div>
                )}
              </div>
              <div className="notepad-robot-col">
                <img src={img('characters/ai-robot-reading.webp')} alt="" className="notepad-robot-img" />
              </div>
            </div>
          </div>
        </div>
        <div className="notepad-bottom-actions-row">
          <button type="button" className="btn-notepad-purple" onClick={download}>
            <img src={img('icons/ai-buddy/icon-download.webp')} className="pill-mini-ico" alt="" />
            {' Download Notes'}
          </button>{' '}
          <button
            type="button"
            className="btn-notepad-outline"
            disabled={save.isPending || save.isSuccess}
            onClick={() => save.mutate(n.lessonId, { onSuccess: () => toast('Saved to My Learning! 🔖'), onError: () => toast('Could not save. Try again.') })}
          >
            <img src={img('icons/ai-buddy/icon-bookmark.webp')} className="pill-mini-ico" alt="" />
            {save.isSuccess ? ' Saved to My Learning' : ' Save to My Learning'}
          </button>
        </div>
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 7: study plan */
type PlanItem = LumiStudyPlan['items'][number];
const PLAN_ICON: Record<PlanItem['kind'], string> = {
  learn: 'icon-explain-concept',
  practice: 'icon-study-plan',
  revise: 'icon-summarize-notes',
  quiz: 'icon-trophy',
};
const planLink = (i: PlanItem) =>
  i.kind === 'learn'
    ? i.lessonId ? P.lesson(i.lessonId, 'theory') : P.learning
    : i.kind === 'practice'
      ? lumiPath.practice(i.lessonId)
      : i.kind === 'revise'
        ? lumiPath.notes(i.lessonId)
        : P.quizzes;

export function LumiPlanScreen() {
  const q = useLumiStudyPlan();
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton rows={4} label="Lumi is making your plan…" />;
  const items = q.data.items;
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen7">
      <LumiCrumbs current="Study Plan" />
      <div className="view-dashboard-card ai-plan-stage-card">
        <div className="ai-plan-layout">
          <div className="ai-plan-mascot-col">
            <img src={img('characters/ai-robot-thumbs-up.webp')} alt="" className="ai-plan-robot-img" />
          </div>
          <div className="ai-plan-items-col">
            <div className="ai-plan-header-title">
              <img src={img('icons/ai-buddy/icon-calendar.webp')} className="plan-header-ico" alt="" />
              <h1>My Study Plan</h1>
            </div>
            {items.length === 0 ? (
              <p>You're all caught up! Lumi will make a new plan soon. 🎉</p>
            ) : (
              <ol className="ai-plan-list als-unstyled-list">
                {items.map((i) => (
                  <li key={i.id}>
                    <Link className="ai-plan-card-row als-link-reset" to={planLink(i)}>
                      <img src={img(`icons/ai-buddy/${PLAN_ICON[i.kind]}.webp`)} className="plan-ico-3d" alt="" />
                      <div className="plan-info">
                        <span className="plan-name">{i.title}</span>
                      </div>
                      <span className="plan-time-tag">{i.minutes} min</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
            {items[0] && (
              <Link className="btn-start-plan-green als-link-reset" to={planLink(items[0])} onClick={() => playSound('pop')}>
                Start Plan ▶
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 8: chat history */
export function LumiHistoryScreen() {
  const q = useLumiConversations();
  const clear = useClearLumiHistory();
  const onClear = async () => {
    const ok = await confirmModal('Delete all conversations?', 'Your chats with Lumi will be removed. This cannot be undone.', 'Delete', 'Keep them');
    if (!ok) return;
    clear.mutate(undefined, { onSuccess: () => toast('Your conversations were deleted.'), onError: () => toast('Could not delete. Try again.') });
  };
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen8">
      <LumiCrumbs current="Chat History" />
      <div className="view-dashboard-card ai-history-stage-card">
        <div className="ai-history-header-bar">
          <h1 className="ai-history-title">My conversations</h1>
          {!!q.data?.length && (
            <button type="button" className="btn-trash-history" aria-label="Delete all my conversations" disabled={clear.isPending} onClick={() => void onClear()}>
              <img src={img('icons/ai-buddy/icon-trash-red.webp')} className="trash-icon-img" alt="" />
            </button>
          )}
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton rows={4} />
        ) : q.data.length === 0 ? (
          <p className="als-lumi-empty">
            No conversations yet. <Link to={lumiPath.chat()}>Ask Lumi a question</Link> to start one!
          </p>
        ) : (
          <ul className="ai-history-cards-list als-unstyled-list">
            {q.data.map((c) => (
              <li key={c.id}>
                <Link className="ai-hist-card-row als-link-reset" to={lumiPath.conversation(c.id)}>
                  <img src={img(`icons/ai-buddy/icon-bubble-${c.mode === 'practice' ? 'green' : 'purple'}.webp`)} className="hist-bubble-ico" alt="" />{' '}
                  <span className="hist-query-text">{c.title}</span>{' '}
                  <span className="hist-time-stamp">{relativeDayTime(c.updatedAt, new Date(), true)}</span>{' '}
                  <span className="hist-arrow-chevron" aria-hidden="true">{'>'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <img src={img('characters/hedgehog-mascot.webp')} alt="" className="quiz-fox-reading-corner" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- screen 9: insights */
function Gauge({ percent }: { percent: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg className="als-lumi-gauge" viewBox="0 0 128 128" role="img" aria-label={`Practice score ${percent}%`}>
      <circle cx="64" cy="64" r={r} fill="#fff" stroke="#dcfce7" strokeWidth="14" />
      <circle cx="64" cy="64" r={r} fill="none" stroke="#22c55e" strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${(c * percent) / 100} ${c}`} transform="rotate(-90 64 64)" />
      <text x="64" y="74" textAnchor="middle">{percent}%</text>
    </svg>
  );
}

export function LumiInsightsScreen() {
  const q = useLumiInsights();
  const d = q.data;
  const metrics = d && [
    { icon: 'icon-check-green', label: 'Doubts Asked', n: d.doubtsAsked },
    { icon: 'icon-check-green', label: 'Concepts Learned', n: d.conceptsLearned },
    { icon: 'icon-practice-questions', label: 'Practice Questions', n: d.practiceQuestions },
    { icon: 'icon-summarize-notes', label: 'Study Plans Completed', n: d.studyPlansCompleted },
  ];
  return (
    <div className="flow-screen-panel active-screen" id="aiScreen9">
      <LumiCrumbs current="Insights" root="hub" />
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !d || !metrics ? (
        <Skeleton rows={4} />
      ) : (
        <div className="view-dashboard-card ai-insights-stage-card">
          <div className="ai-insights-header-title">
            <img src={img('icons/ai-buddy/icon-barchart.webp')} className="insights-bar-ico" alt="" />
            <h1>Lumi Learning Insights</h1>
          </div>
          <div className="ai-insights-body-grid">
            <div className="insights-gauge-col">
              <div className="gauge-center-box">
                <Gauge percent={Math.round(d.masteryPercent)} />
              </div>
              <img src={img('characters/ai-robot-thumbs-up.webp')} className="ai-insights-robot-mascot" alt="" />
            </div>
            <ul className="insights-metrics-col als-unstyled-list">
              {metrics.map((m) => (
                <li key={m.label} className="insight-metric-card">
                  <img src={img(`icons/ai-buddy/${m.icon}.webp`)} className="metric-check-ico" alt="" />{' '}
                  <span className="metric-label">{m.label}</span>{' '}
                  <span className="metric-count-badge">{m.n}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="ai-suggestion-box">
            <div className="sug-bulb-ico" aria-hidden="true">💡</div>
            <div className="sug-text-wrap">
              <strong>Suggestion:</strong>
              <br /> <span>{d.suggestion}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
