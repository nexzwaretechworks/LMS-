import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { QuizMode } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';

export const MODE_LABEL: Record<QuizMode, string> = { chapter: 'Chapter Quiz', practice: 'Practice Quiz', weekly: 'Weekly Challenge' };
export const modeFrom = (v: string | null): Exclude<QuizMode, 'weekly'> => (v === 'practice' ? 'practice' : 'chapter');

export const quizPath = {
  hub: P.quizzes,
  subjects: (mode: QuizMode) => `${P.quizzes}/subjects?mode=${mode}`,
  chapters: (subjectId: string, mode: QuizMode) => `${P.quizzes}/subjects/${subjectId}?mode=${mode}`,
  quiz: (quizId: string) => `${P.quizzes}/${quizId}`,
  play: (quizId: string) => `${P.quizzes}/${quizId}/play`,
  result: (attemptId: string) => `${P.quizzes}/attempts/${attemptId}`,
  history: `${P.quizzes}/results`,
};

/** The quiz screens' crumb row. Items with `to` are links; the last is the current page. */
export function QuizCrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="qz-crumbs" aria-label="Breadcrumb">
      <img src={img('icons/stat-star-3d.webp')} alt="" className="qz-crumb-icon" />
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <>
              {' '}
              <span className="qz-crumb-sep" aria-hidden="true">›</span>
            </>
          )}{' '}
          {c.to ? (
            <Link className="qz-crumb-link" to={c.to}>{c.label}</Link>
          ) : (
            <span className="qz-crumb-current" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

export function QzScreen({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="qz-screen is-active" aria-label={label} role="region">
      {children}
    </div>
  );
}

export function starsFor(score: number, total: number) {
  const pct = total ? score / total : 0;
  return pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : pct >= 0.3 ? 1 : 0;
}
export const STAR_MSG = ["Let's practise and try again 💪", 'Good try! Keep practising 💪', 'Great work! 👏', 'Superstar! 🌟'];
export const scoreClass = (score: number, total: number) => {
  const pct = total ? score / total : 0;
  return pct >= 0.8 ? 'score-green' : pct >= 0.5 ? 'score-orange' : 'score-red';
};
