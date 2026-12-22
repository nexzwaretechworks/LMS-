import { useNavigate } from 'react-router-dom';
import { useQuizzes } from '@als/api-client';
import { img } from '../../assets';
import { playSound } from '../../fx/sound';
import { showModal } from '../../state/modal';
import { QzScreen, quizPath } from './common';

export function QuizHub() {
  const navigate = useNavigate();
  const all = useQuizzes();
  const go = (to: string) => {
    playSound('pop');
    navigate(to);
  };
  const weekly = () => {
    const q = all.data?.find((x) => x.mode === 'weekly' && x.status !== 'locked');
    if (q) go(quizPath.quiz(q.id));
    else showModal('Weekly Challenge', all.isError ? "We couldn't load this week's challenge. Please try again." : 'There is no weekly challenge right now. Check back soon!');
  };
  return (
    <QzScreen label="Quizzes">
      <div className="qz-card qz-dashboard">
        <div className="qz-dash-head">
          <h1 className="als-visually-hidden">Quizzes</h1>
          <img src={img('signs/quiz-sign.webp')} alt="" className="qz-wood-sign" />
          <p className="qz-tagline">Practice, Learn and Test Your Knowledge!</p>
        </div>
        <div className="qz-dash-body">
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
          <div className="qz-mode-grid">
            <button type="button" className="qz-mode-card" onClick={() => go(quizPath.subjects('practice'))}>
              <img src={img('icons/quiz-mode-practice.webp')} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">Practice Quiz</span>{' '}
              <span className="qz-mode-desc">Learn at your own pace</span>
            </button>{' '}
            <button type="button" className="qz-mode-card" onClick={() => go(quizPath.subjects('chapter'))}>
              <img src={img('icons/quiz-mode-chapter.webp')} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">Chapter Quiz</span>{' '}
              <span className="qz-mode-desc">Test a topic you learned</span>
            </button>{' '}
            <button type="button" className="qz-mode-card" onClick={weekly}>
              <img src={img('icons/quiz-mode-weekly.webp')} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">Weekly Challenge</span>{' '}
              <span className="qz-mode-desc">A new challenge every week</span>
            </button>{' '}
            <button type="button" className="qz-mode-card" onClick={() => go(quizPath.history)}>
              <img src={img('icons/quiz-mode-results.webp')} alt="" className="qz-mode-icon" /> <span className="qz-mode-title">My Results</span>{' '}
              <span className="qz-mode-desc">View your past scores</span>
            </button>
          </div>
        </div>
      </div>
    </QzScreen>
  );
}
