import { useEffect, useRef, useState } from 'react';
import type { Lesson } from '@als/api-client';
import { img } from '../../assets';
import { formatClock } from '@/modules/student/common/format';
import { playSound } from '../../fx/sound';
import { confettiFrom } from '../../fx/confetti';
import { useCompleteStep } from './shared';

const CHALLENGE_SECONDS = 5 * 60;

/** Timed class challenge (practice; the timer is for fun and never blocks finishing). */
export function ChallengeStep({ lesson }: { lesson: Lesson }) {
  const c = lesson.challenge;
  const [qi, setQi] = useState(0);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [shake, setShake] = useState<string | null>(null);
  const [left, setLeft] = useState(CHALLENGE_SECONDS - 1);
  const [hint, setHint] = useState('');
  const { complete, pending } = useCompleteStep(lesson, 'challenge');
  const next = useRef<HTMLButtonElement>(null);
  const q = c.questions[qi]!;
  const last = qi === c.questions.length - 1;

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const pick = (optId: string, el: HTMLElement) => {
    if (solved[q.id]) return;
    setHint('');
    if (optId === q.answerOptionId) {
      playSound('celebration');
      confettiFrom(el);
      setSolved((s) => ({ ...s, [q.id]: true }));
    } else {
      playSound('pop');
      setShake(optId);
      setTimeout(() => setShake(null), 400);
      setHint(q.feedbackWrong);
    }
  };

  const onNext = () => {
    if (!solved[q.id]) {
      setHint('Pick the right answer first!');
      return;
    }
    if (last) complete(next.current);
    else {
      playSound('chime');
      setHint('');
      setQi((i) => i + 1);
    }
  };

  return (
    <div className="lesson-page-body">
      <div className="lesson-content-card challenge-quiz-card lesson-card-fullwidth">
        <div className="challenge-top-hud">
          <div className="challenge-hud-pill badge-challenge-title">
            <span className="hud-icon" aria-hidden="true">🏆</span> <span>{c.title}</span>
          </div>
          <div className="challenge-hud-pill badge-challenge-timer">
            <span className="hud-icon" aria-hidden="true">⏱</span>{' '}
            <span role="timer" aria-live="off">{left > 0 ? `Time: ${formatClock(left)}` : "Time's up!"}</span>
          </div>
        </div>
        <div className="challenge-question-area">
          <h2 className="challenge-question-text" id="ch-q">{q.prompt}</h2>
          <div className="challenge-body-grid">
            <div className="challenge-options-row" role="group" aria-labelledby="ch-q">
              {q.options.map((o) => {
                const good = solved[q.id] && o.id === q.answerOptionId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    className={['challenge-opt-btn', good ? 'opt-correct-glow' : '', shake === o.id ? 'opt-shake' : ''].filter(Boolean).join(' ')}
                    aria-pressed={good}
                    onClick={(e) => pick(o.id, e.currentTarget)}
                  >
                    {o.id === q.answerOptionId ? (
                      <>
                        <span>{o.label}</span>{' '}
                        <span className="challenge-check-mark" aria-hidden="true">✓</span>
                      </>
                    ) : (
                      o.label
                    )}
                  </button>
                );
              })}
            </div>
            <div className="challenge-fox-corner" aria-hidden="true">
              <img src={img('characters/hedgehog-mascot.webp')} alt="" className="challenge-fox-img" />
            </div>
          </div>
          <p className="als-visually-hidden" aria-live="polite">
            {solved[q.id] ? q.feedbackCorrect : hint}
          </p>
          {hint && <p className="als-challenge-hint" aria-hidden="true">{hint}</p>}
        </div>
        <div className="challenge-footer-hud">
          <span className="challenge-q-status">
            Question {qi + 1} of {c.questions.length}
          </span>{' '}
          <button ref={next} type="button" className="btn-complete-continue" disabled={pending} onClick={onNext}>
            {pending ? 'Saving…' : last ? 'Finish >' : 'Next >'}
          </button>
        </div>
      </div>
    </div>
  );
}
