import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { newIdempotencyKey, useAnswerQuiz, useSubmitQuiz, type QuizAnswerResult, type QuizAttemptStart } from '@als/api-client';
import { img } from '../../assets';
import { formatClock } from '@/modules/student/common/format';
import { playSound } from '../../fx/sound';
import { triggerConfetti } from '../../fx/confetti';
import { showModal } from '../../state/modal';
import { toast } from '../../state/toast';
import { QuestionCard, type AnswerMark } from './QuestionCard';
import { QzScreen, quizPath } from './common';

type Phase = 'question' | 'correct' | 'wrong';

/** Seconds left, from the server's end time (corrected for the device clock being off). */
function useCountdown(endsAt: string, serverNow: string, onZero: () => void) {
  const skew = useMemo(() => Date.parse(serverNow) - Date.now(), [serverNow]);
  const left = () => Math.max(0, Math.round((Date.parse(endsAt) - (Date.now() + skew)) / 1000));
  const [sec, setSec] = useState(left);
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const s = left();
      setSec(s);
      if (s === 0 && !fired.current) {
        fired.current = true;
        onZero();
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, skew]);
  return sec;
}

export function QuizPlayer() {
  const { quizId = '' } = useParams();
  const attempt = (useLocation().state as { attempt?: QuizAttemptStart } | null)?.attempt;
  // The attempt (questions without answers) arrives from the instructions screen; a reload starts again there.
  if (!attempt || attempt.quiz.id !== quizId) return <Navigate to={quizPath.quiz(quizId)} replace />;
  return <Player attempt={attempt} />;
}

function Player({ attempt }: { attempt: QuizAttemptStart }) {
  const navigate = useNavigate();
  const questions = attempt.questions;
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, AnswerMark>>({});
  const [last, setLast] = useState<QuizAnswerResult | null>(null);
  const [phase, setPhase] = useState<Phase>('question');
  const answer = useAnswerQuiz();
  const submit = useSubmitQuiz();
  const submitKey = useRef(newIdempotencyKey());
  const q = questions[index]!;
  const allAnswered = questions.every((x) => marks[x.id]);
  const hud = attempt.quiz.mode === 'weekly' ? attempt.quiz.title : `${attempt.quiz.subjectName} – ${attempt.quiz.chapterTitle ?? attempt.quiz.title}`;

  const finish = () => {
    if (submit.isPending || submit.isSuccess) return;
    submit.mutate(
      { attemptId: attempt.attemptId, idempotencyKey: submitKey.current },
      {
        onSuccess: (r) => {
          playSound('celebration');
          triggerConfetti(window.innerWidth / 2 - 100, window.innerHeight / 2);
          triggerConfetti(window.innerWidth / 2 + 100, window.innerHeight / 2);
          if (r.xpAwarded > 0) toast(`⭐ +${r.xpAwarded} XP for your quiz!`);
          navigate(quizPath.result(r.attemptId), { replace: true });
        },
        onError: (e) => showModal('Quiz', e.kind === 'offline' ? "You're offline. Your answers are saved — try again when you're connected." : "We couldn't finish the quiz. Please try again."),
      },
    );
  };

  const secLeft = useCountdown(attempt.endsAt, attempt.serverNow, () => {
    showModal('⏰ Time is up!', "Great effort! Let's see how you did.");
    finish();
  });

  const goNextUnanswered = () => {
    const after = questions.findIndex((x, i) => i > index && !marks[x.id]);
    const any = after !== -1 ? after : questions.findIndex((x) => !marks[x.id]);
    if (any === -1) return finish();
    setIndex(any);
    setSelected(null);
    setPhase('question');
  };

  const onNext = () => {
    if (marks[q.id]) return goNextUnanswered();
    if (!selected) return;
    answer.mutate(
      { attemptId: attempt.attemptId, questionId: q.id, optionId: selected },
      {
        onSuccess: (r) => {
          setMarks((m) => ({ ...m, [q.id]: { chosen: selected, correctOptionId: r.correctOptionId } }));
          setLast(r);
          if (r.correct) {
            playSound('celebration');
            triggerConfetti(window.innerWidth / 2, window.innerHeight / 2 - 50);
            setPhase('correct');
          } else {
            playSound('pop');
            setPhase('wrong');
          }
        },
        onError: (e) => showModal('Quiz', e.kind === 'offline' ? "You're offline. Connect and tap Next again." : e.kind === 'conflict' ? e.message : "We couldn't check that answer. Please try again."),
      },
    );
  };

  const onPrev = () => {
    playSound('pop');
    if (index > 0) {
      setIndex(index - 1);
      setSelected(null);
    } else navigate(quizPath.quiz(attempt.quiz.id));
  };

  const continueLabel = questions.every((x) => marks[x.id]) ? 'See My Score' : 'Next Question';
  const onContinue = () => {
    playSound('pop');
    if (allAnswered) finish();
    else goNextUnanswered();
  };
  const correctLabel = (id: string) => q.options.find((o) => o.id === id)?.label ?? '';

  if (phase === 'correct' && last)
    return (
      <QzScreen label="Correct answer">
        <div className="qz-card qz-feedback qz-feedback-correct" role="status">
          <div className="qz-star-field" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <img key={n} src={img('icons/stat-star-3d.webp')} alt="" className={`qz-twinkle tw${n}`} />
            ))}
          </div>
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-feedback" />
          <div className="qz-feedback-main">
            <img src={img('quiz/banner-correct.webp')} alt="Correct!" className="qz-banner-img" />
            <h2 className="qz-great">Great Job!</h2>
            <p className="qz-equation">{last.equation}</p>
            <div className="qz-star-pill">
              <img src={img('icons/stat-star-3d.webp')} alt="" className="qz-pill-star" />
              +1 Mark
            </div>
            <button type="button" className="qz-btn qz-btn-green qz-btn-big" onClick={onContinue} disabled={submit.isPending} autoFocus>
              <span className="qz-continue-label">{submit.isPending ? 'Saving…' : continueLabel}</span>
              {' ›'}
            </button>
          </div>
        </div>
      </QzScreen>
    );

  if (phase === 'wrong' && last)
    return (
      <QzScreen label="Incorrect answer">
        <div className="qz-card qz-feedback qz-feedback-wrong" role="status">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-feedback" />
          <div className="qz-feedback-main">
            <img src={img('quiz/banner-oops.webp')} alt="Oops! Not Quite." className="qz-banner-img" />
            <p className="qz-correct-answer">
              {'The correct answer is '}
              <strong>{correctLabel(last.correctOptionId)}</strong>
            </p>
            <div className="qz-explain">
              <div className="qz-explain-title">💡 Explanation:</div>
              <p>{last.explanation}</p>
            </div>
            <button type="button" className="qz-btn qz-btn-green qz-btn-big" onClick={onContinue} disabled={submit.isPending} autoFocus>
              <span className="qz-continue-label">{submit.isPending ? 'Saving…' : continueLabel}</span>
              {' ›'}
            </button>
          </div>
        </div>
      </QzScreen>
    );

  return (
    <QzScreen label="Quiz question">
      <div className="qz-hud">
        <span className="qz-hud-subject">
          <img src={img('icons/stat-star-3d.webp')} alt="" className="qz-hud-star" />
          <span>{hud}</span>
        </span>{' '}
        <span className="qz-hud-counter">
          Q {index + 1} of {questions.length}
        </span>{' '}
        <span className={`qz-hud-timer${secLeft <= 60 ? ' is-low' : ''}`} role="timer" aria-label={`${formatClock(secLeft)} left`}>
          {'⏱ '}
          <b>{formatClock(secLeft)}</b>
        </span>
      </div>
      <QuestionCard
        questions={questions}
        index={index}
        marks={marks}
        selected={selected}
        onSelect={(id) => {
          playSound('pop');
          setSelected(id);
        }}
        onPrev={onPrev}
        onNext={onNext}
        nextLabel="Next ›"
        nextDisabled={!marks[q.id] && !selected}
        busy={answer.isPending || submit.isPending}
      />
    </QzScreen>
  );
}
