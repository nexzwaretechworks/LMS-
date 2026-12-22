import { useRef, useState } from 'react';
import type { Lesson } from '@als/api-client';
import { img } from '../../assets';
import { playSound } from '../../fx/sound';
import { confettiFrom } from '../../fx/confetti';
import { useCompleteStep } from './shared';

/** Practice game: answers are checked on the device (practice only; graded work never ships answers). */
export function GameStep({ lesson }: { lesson: Lesson }) {
  const g = lesson.game;
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const { complete, pending } = useCompleteStep(lesson, 'game');
  const cont = useRef<HTMLButtonElement>(null);
  const q = g.questions[qi]!;
  const isCorrect = picked === q.answerOptionId;
  const last = qi === g.questions.length - 1;
  const score = Math.min(g.scoreTotal, g.scoreBefore + right);

  const pick = (optId: string, el: HTMLElement) => {
    if (isCorrect) return;
    setPicked(optId);
    if (optId === q.answerOptionId) {
      playSound('celebration');
      confettiFrom(el);
      setRight((n) => n + 1);
    } else {
      playSound('pop');
      setShake(optId);
      setTimeout(() => setShake(null), 400);
    }
  };

  return (
    <div className="lesson-page-body">
      <div className="lesson-content-card game-practice-card lesson-card-fullwidth">
        <div className="game-top-hud">
          <div className="game-hud-pill badge-practice-title">
            <span className="hud-icon" aria-hidden="true">🎮</span> <span>{g.title}</span>
          </div>
          <div className="game-hud-pill badge-practice-score">
            <span className="hud-icon" aria-hidden="true">⭐</span>{' '}
            <span>
              Score: {score} / {g.scoreTotal}
            </span>
          </div>
        </div>
        <div className="game-question-area">
          <h2 className="game-question-title" id="game-q">{q.prompt}</h2>
          <div className="game-interactive-row">
            <div className="game-fox-thinking" aria-hidden="true">
              <img src={img('characters/hedgehog-mascot.webp')} alt="" className="game-fox-img" />
            </div>
            <div className="game-options-trio" role="group" aria-labelledby="game-q">
              {q.options.map((o) => {
                const chosen = picked === o.id;
                const cls = [
                  'game-opt-card',
                  chosen && o.id === q.answerOptionId ? 'opt-correct-glow' : '',
                  chosen && o.id !== q.answerOptionId ? 'opt-wrong' : '',
                  shake === o.id ? 'opt-shake' : '',
                ].filter(Boolean).join(' ');
                return (
                  <button key={o.id} type="button" className={cls} aria-pressed={chosen} onClick={(e) => pick(o.id, e.currentTarget)}>
                    <span className="opt-text">{o.label}</span>
                    {o.id === q.answerOptionId && (
                      <>
                        {' '}
                        <span className="opt-check-badge" aria-hidden="true">✓</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <p className={`game-feedback-msg${picked ? (isCorrect ? ' is-correct' : ' is-wrong') : ''}`} aria-live="polite">
            {!picked ? 'Tap the right answer!' : isCorrect ? q.feedbackCorrect : q.feedbackWrong}
          </p>
        </div>
        <div className="game-practice-footer">
          {isCorrect &&
            (last ? (
              <button ref={cont} type="button" className="btn-complete-continue" disabled={pending} onClick={() => complete(cont.current, 'next')}>
                {pending ? 'Saving…' : 'Continue to Challenge >'}
              </button>
            ) : (
              <button
                type="button"
                className="btn-complete-continue"
                onClick={() => {
                  playSound('chime');
                  setPicked(null);
                  setQi((i) => i + 1);
                }}
              >
                {'Next question >'}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
