import type { ChoiceQuestion } from '@als/api-client';

export interface AnswerMark {
  chosen: string | null;
  correctOptionId: string;
}

/** Screen 5: progress dots, question, options and the review note. Shared by the live player and review mode. */
export function QuestionCard({
  questions,
  index,
  marks,
  selected,
  onSelect,
  onPrev,
  onNext,
  nextLabel,
  nextDisabled,
  busy,
}: {
  questions: ChoiceQuestion[];
  index: number;
  marks: Record<string, AnswerMark>;
  selected: string | null;
  onSelect?: (optionId: string) => void;
  onPrev: () => void;
  onNext: () => void;
  nextLabel: string;
  nextDisabled: boolean;
  busy?: boolean;
}) {
  const q = questions[index]!;
  const mark = marks[q.id];
  const locked = !!mark;
  const label = (id: string | null) => q.options.find((o) => o.id === id)?.label ?? '';
  return (
    <div className="qz-card qz-question-card">
      <div className="qz-progress-dots" aria-hidden="true">
        {questions.map((item, i) => {
          const m = marks[item.id];
          const cls = ['qz-dot', m ? (m.chosen === m.correctOptionId ? 'dot-right' : 'dot-wrong') : '', i === index ? 'dot-current' : ''].filter(Boolean).join(' ');
          return <span key={item.id} className={cls}></span>;
        })}
      </div>
      <h2 className="qz-question" id="qz-question">{q.prompt}</h2>
      <div className="qz-options" role="group" aria-labelledby="qz-question">
        {q.options.map((o) => {
          let cls = 'qz-option';
          if (locked) {
            if (o.id === mark.correctOptionId) cls += ' is-right';
            else if (o.id === mark.chosen) cls += ' is-wrong';
          } else if (o.id === selected) cls += ' is-selected';
          return (
            <button key={o.id} type="button" className={cls} disabled={locked || busy} aria-pressed={locked ? o.id === mark.chosen : o.id === selected} onClick={() => onSelect?.(o.id)}>
              {o.label}
            </button>
          );
        })}
      </div>
      {locked && (
        <p className={`qz-review-note ${mark.chosen === mark.correctOptionId ? 'note-right' : 'note-wrong'}`}>
          {mark.chosen === null ? (
            <>
              ⏰ Not answered. The correct answer is <strong>{label(mark.correctOptionId)}</strong>.
            </>
          ) : mark.chosen === mark.correctOptionId ? (
            <>
              ✓ You answered <strong>{label(mark.chosen)}</strong> — correct!
            </>
          ) : (
            <>
              ✕ You answered <strong>{label(mark.chosen)}</strong>. The correct answer is <strong>{label(mark.correctOptionId)}</strong>.
            </>
          )}
        </p>
      )}
      <div className="qz-nav-row">
        <button type="button" className="qz-btn qz-btn-white" onClick={onPrev}>
          ‹ Previous
        </button>{' '}
        <button type="button" className="qz-btn qz-btn-green" disabled={nextDisabled || busy} onClick={onNext}>
          {busy ? 'Checking…' : nextLabel}
        </button>
      </div>
    </div>
  );
}
