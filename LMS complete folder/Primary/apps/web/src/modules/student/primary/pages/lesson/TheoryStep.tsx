import { Fragment, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Lesson, TheoryBlock } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { useCompleteStep } from './shared';

/** "2 apples" → the demo's apple art when there is one; otherwise a row of emoji. */
function PictureGroup({ count, art, label }: { count: number; art: string; label: string }) {
  const known = art === 'apple' && count >= 1 && count <= 3;
  return (
    <div className="apple-group-wrap" title={label}>
      {known ? (
        <img src={img(`illustrations/apple-group-${count}.webp`)} alt={label} className="apple-img-cluster" />
      ) : (
        <span className="als-emoji-group" role="img" aria-label={label}>
          {(art === 'apple' ? '🍎' : '⭐').repeat(Math.min(count, 12))}
        </span>
      )}
    </div>
  );
}

/** Splits "2 + 1 = 3" into the demo's big digit and operator chips. */
function Equation({ text }: { text: string }) {
  const tokens = text.split(/\s+/).filter(Boolean);
  const eq = tokens.indexOf('=');
  return (
    <div className="lesson-math-digits-row" role="math" aria-label={text}>
      {tokens.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span aria-hidden="true" className={/^[+\-×÷x=*/]$/.test(t) ? 'math-operator-digit' : `math-digit-cluster${eq >= 0 && i > eq ? ' font-sum' : ''}`}>
            {t}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

function renderBlocks(blocks: TheoryBlock[]) {
  const out: ReactNode[] = [];
  let text: ReactNode[] = [];
  const flush = () => {
    if (text.length) out.push(<div key={`t${out.length}`} className="lesson-text-block">{text}</div>);
    text = [];
  };
  blocks.forEach((b, i) => {
    if (b.type === 'heading') text.push(<h2 key={i} className="lesson-subheading">{b.text}</h2>);
    else if (b.type === 'paragraph') text.push(<p key={i} className="lesson-desc">{b.text}</p>);
    else {
      flush();
      if (b.type === 'picture-sum')
        out.push(
          <div key={i} className="lesson-apples-equation-row">
            {b.terms.map((t, j) => (
              <Fragment key={j}>
                {j > 0 && <span className="math-operator-giant" aria-hidden="true">+</span>}
                <PictureGroup {...t} />
              </Fragment>
            ))}
            <span className="math-operator-giant" aria-hidden="true">=</span>
            <PictureGroup {...b.result} />
          </div>,
        );
      else if (b.type === 'equation') out.push(<Equation key={i} text={b.text} />);
      else if (b.type === 'tip') out.push(<p key={i} className="als-lesson-tip">💡 {b.text}</p>);
    }
  });
  flush();
  return out;
}

export function TheoryStep({ lesson }: { lesson: Lesson }) {
  const { complete, pending } = useCompleteStep(lesson, 'theory');
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <div className="lesson-page-body">
      <div className="lesson-content-card lesson-card-fullwidth">
        <div className="theory-main-content-layout">
          <div className="theory-explanation-col">{renderBlocks(lesson.theory.blocks)}</div>
          <div className="theory-fox-teacher-wrap" aria-hidden="true">
            <img src={img('characters/hedgehog-mascot.webp')} alt="" className="fox-teacher-img" />
          </div>
        </div>
        <div className="lesson-footer-nav">
          <Link className="btn-lesson-prev" to={P.chapter(lesson.subjectId, lesson.chapterId)}>{'< Previous'}</Link>{' '}
          {lesson.resources.length > 0 && (
            <ul className="als-resource-row als-unstyled-list" aria-label="Lesson resources">
              {lesson.resources.map((r) => (
                <li key={r.id}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="als-resource-chip">
                    📄 {r.title}
                    {r.sizeLabel && <small> · {r.sizeLabel}</small>}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <button ref={btn} type="button" className="btn-complete-continue" disabled={pending} onClick={() => complete(btn.current)}>
            {pending ? 'Saving…' : 'Complete & Continue >'}
          </button>
        </div>
      </div>
    </div>
  );
}
