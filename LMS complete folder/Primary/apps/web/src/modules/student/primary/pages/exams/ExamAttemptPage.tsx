import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { newIdempotencyKey, qk, useExamAttempt, useSaveExamAnswer, useSubmitExam, type ExamAttempt } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { formatClock } from '@/modules/student/common/format';
import { ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { confirmModal, showModal } from '../../state/modal';
import { playSound } from '../../fx/sound';
import { submitKeyFor } from './common';

type SaveState = 'saved' | 'saving' | 'error' | 'offline';

const SAVE_TEXT: Record<SaveState, string> = {
  saved: '✓ All answers saved',
  saving: 'Saving…',
  error: "⚠ Not saved yet — we'll keep trying",
  offline: "⚠ You're offline — answers will save when you're back",
};

export default function ExamAttemptPage() {
  const { examId = '', attemptId = '' } = useParams();
  const q = useExamAttempt(attemptId);
  const wrap = (body: React.ReactNode) => (
    <section className="app-view active" id="view-exam-attempt" aria-label="Exam">
      {body}
    </section>
  );
  if (q.isError) return wrap(<ErrorState error={q.error} onRetry={() => q.refetch()} />);
  if (!q.data) return wrap(<Skeleton rows={5} label="Loading your exam" />);
  if (q.data.examId !== examId) return wrap(<MessageCard tone="warn" title="We couldn't find that exam" body="Please open it again from My Exams." />);
  if (q.data.status === 'submitted')
    return wrap(
      <MessageCard
        title="Exam handed in ✓"
        body="Your answers are safe with your teacher. Results will show on the exam page when they're published."
        action={<Link className="qz-btn qz-btn-green" to={P.exam(examId)}>See exam</Link>}
      />,
    );
  return wrap(<Attempt attempt={q.data} />);
}

function Attempt({ attempt }: { attempt: ExamAttempt }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const save = useSaveExamAnswer();
  const submit = useSubmitExam();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(attempt.answers);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const pending = useRef<Record<string, string>>({});
  const inFlight = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questions = attempt.questions;
  const q = questions[index]!;
  const answeredCount = questions.filter((x) => answers[x.id]).length;

  /** Saves queued answers one at a time; failures stay queued and retry (after 5 s, or when back online). */
  const flush = useCallback(async (): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    try {
      while (Object.keys(pending.current).length) {
        if (!navigator.onLine) {
          setSaveState('offline');
          return false;
        }
        const [questionId, optionId] = Object.entries(pending.current)[0]!;
        setSaveState('saving');
        try {
          await save.mutateAsync({ attemptId: attempt.attemptId, questionId, optionId });
          if (pending.current[questionId] === optionId) delete pending.current[questionId];
        } catch (e) {
          const kind = (e as { kind?: string }).kind;
          if (kind === 'conflict') {
            // The server closed the attempt (time ran out): reload it to show the handed-in state.
            pending.current = {};
            void qc.invalidateQueries({ queryKey: qk.examAttempt(attempt.attemptId) });
            return false;
          }
          setSaveState(kind === 'offline' ? 'offline' : 'error');
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => void flush(), 5000);
          return false;
        }
      }
      setSaveState('saved');
      return true;
    } finally {
      inFlight.current = false;
    }
  }, [attempt.attemptId, qc, save]);

  useEffect(() => {
    const online = () => void flush();
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener('online', online);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('beforeunload', beforeUnload);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [flush]);

  const choose = (optionId: string) => {
    playSound('pop');
    setAnswers((a) => ({ ...a, [q.id]: optionId }));
    pending.current[q.id] = optionId;
    void flush();
  };

  // Countdown to the server's end time, corrected for the device clock.
  const skew = useMemo(() => Date.parse(attempt.serverNow) - Date.now(), [attempt.serverNow]);
  const secsLeft = () => Math.max(0, Math.round((Date.parse(attempt.serverEndsAt) - (Date.now() + skew)) / 1000));
  const [left, setLeft] = useState(secsLeft);
  const timeUp = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const s = secsLeft();
      setLeft(s);
      if (s === 0 && !timeUp.current) {
        timeUp.current = true;
        // The server hands the exam in at its end time; reload the attempt to show that.
        void flush().finally(() => {
          showModal("⏰ Time's up!", 'Your answers have been handed in. Well done for trying your best!', 'OK');
          void qc.invalidateQueries({ queryKey: qk.examAttempt(attempt.attemptId) });
          void qc.invalidateQueries({ queryKey: qk.exams });
        });
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.serverEndsAt, skew]);

  const onSubmit = async () => {
    const unanswered = questions.length - answeredCount;
    const ok = await confirmModal(
      'Hand in your exam?',
      unanswered > 0 ? `You have ${unanswered} question${unanswered === 1 ? '' : 's'} without an answer. You can't change answers after handing in.` : "You've answered every question. You can't change answers after handing in.",
      'Hand in ✓',
      'Keep working',
    );
    if (!ok) return;
    const saved = await flush();
    if (!saved && Object.keys(pending.current).length) {
      showModal('Not saved yet', "Some answers haven't saved. Check your internet, then try handing in again.", 'OK');
      return;
    }
    submit.mutate(
      { attemptId: attempt.attemptId, idempotencyKey: submitKeyFor(attempt.attemptId, newIdempotencyKey) },
      {
        onSuccess: () => {
          playSound('celebration');
          navigate(P.exam(attempt.examId), { replace: true });
        },
        onError: (e) =>
          showModal('Exam', e.kind === 'offline' ? "You're offline. Your answers are saved — hand in again when you're connected." : e.kind === 'conflict' ? e.message : "We couldn't hand in the exam. Please try again.", 'OK'),
      },
    );
  };

  return (
    <>
      <div className="qz-hud als-exam-hud">
        <span className="qz-hud-subject">
          <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="qz-hud-star" />
          <span>{attempt.title}</span>
        </span>{' '}
        <span className={`als-save-state${saveState === 'saving' ? ' is-saving' : saveState === 'saved' ? '' : ' is-error'}`} role="status" aria-live="polite">
          {SAVE_TEXT[saveState]}
        </span>{' '}
        <span className={`qz-hud-timer${left <= 60 ? ' is-low' : ''}`} role="timer" aria-label={`${formatClock(left)} left`}>
          {'⏱ '}
          <b>{formatClock(left)}</b>
        </span>
      </div>
      <div className="qz-card qz-question-card">
        <nav className="als-exam-qnav" aria-label="Questions">
          {questions.map((x, i) => (
            <button
              key={x.id}
              type="button"
              className={answers[x.id] ? 'is-answered' : undefined}
              aria-current={i === index}
              aria-label={`Question ${i + 1}${answers[x.id] ? ', answered' : ''}`}
              onClick={() => setIndex(i)}
            >
              {i + 1}
            </button>
          ))}
        </nav>
        <p className="qz-hud-counter als-exam-counter">
          Question {index + 1} of {questions.length} · {answeredCount} answered
        </p>
        <h1 className="qz-question" id="exam-q">{q.prompt}</h1>
        <div className="qz-options" role="radiogroup" aria-labelledby="exam-q">
          {q.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={answers[q.id] === o.id}
              className={`qz-option${answers[q.id] === o.id ? ' is-selected' : ''}`}
              onClick={() => choose(o.id)}
              disabled={submit.isPending}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="qz-nav-row">
          <button type="button" className="qz-btn qz-btn-white" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
            ‹ Previous
          </button>{' '}
          {index < questions.length - 1 ? (
            <button type="button" className="qz-btn qz-btn-green" onClick={() => setIndex(index + 1)}>
              Next ›
            </button>
          ) : (
            <button type="button" className="qz-btn qz-btn-green" onClick={() => void onSubmit()} disabled={submit.isPending}>
              {submit.isPending ? 'Handing in…' : 'Hand In ✓'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
