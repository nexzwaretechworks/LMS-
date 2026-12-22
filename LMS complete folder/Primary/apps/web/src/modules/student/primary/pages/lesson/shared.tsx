import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { newIdempotencyKey, useProgressEvent, useSetBookmark, type Lesson, type StepKind } from '@als/api-client';
import { P } from '../../paths';
import { STEP_LABEL } from '../../theme/art';
import { playSound } from '../../fx/sound';
import { confettiFrom } from '../../fx/confetti';
import { toast } from '../../state/toast';
import { showModal } from '../../state/modal';

export type LessonStep = Exclude<StepKind, 'treasure'>;
export const LESSON_STEPS: LessonStep[] = ['theory', 'video', 'game', 'challenge'];

export function LessonHeader({ lesson, step }: { lesson: Lesson; step: LessonStep }) {
  const bookmark = useSetBookmark();
  const journey = P.chapter(lesson.subjectId, lesson.chapterId);
  const saved = bookmark.isPending ? !!bookmark.variables?.bookmarked : lesson.bookmarked;
  return (
    <div className="lesson-breadcrumbs-header">
      <h1 className="als-visually-hidden">
        {lesson.chapterTitle}: {STEP_LABEL[step]}
      </h1>
      <nav className="lesson-breadcrumb-pill" aria-label="Breadcrumb">
        <span className="breadcrumb-star" aria-hidden="true">⭐</span>{' '}
        <Link className="breadcrumb-step-link" to={P.subject(lesson.subjectId)}>My Learning</Link>{' '}
        <span className="bc-sep" aria-hidden="true">{'>'}</span>{' '}
        <Link className="breadcrumb-step-link" to={journey}>{lesson.chapterTitle}</Link>{' '}
        <span className="bc-sep" aria-hidden="true">{'>'}</span>{' '}
        <span className="bc-current-step" aria-current="page">{STEP_LABEL[step]}</span>
      </nav>
      <div className="als-lesson-actions">
        <button
          type="button"
          className="btn-back-journey-compact als-bookmark-btn"
          aria-pressed={saved}
          onClick={() => bookmark.mutate({ lessonId: lesson.id, bookmarked: !saved }, { onSuccess: (r) => toast(r.bookmarked ? '🔖 Saved to your bookmarks' : 'Bookmark removed') })}
        >
          {saved ? '🔖 Saved' : '🔖 Save'}
        </button>
        <Link className="btn-back-journey-compact" to={journey}>← Back to Journey</Link>
      </div>
    </div>
  );
}

/**
 * Marks a lesson step complete through the progress API, celebrates, shows the XP the server awarded and moves on.
 * One idempotency key per page visit, so a double tap or a retry never counts twice.
 */
export function useCompleteStep(lesson: Lesson, step: LessonStep) {
  const progress = useProgressEvent();
  const navigate = useNavigate();
  const key = useRef(newIdempotencyKey());
  const complete = (el: HTMLElement | null, then: 'journey' | 'next' = 'journey') => {
    if (progress.isPending) return;
    progress.mutate(
      { type: 'lesson.completed', lessonId: lesson.id, step, idempotencyKey: key.current },
      {
        onSuccess: (r) => {
          playSound('celebration');
          confettiFrom(el);
          if (r.xpAwarded > 0) toast(`⭐ +${r.xpAwarded} XP — ${STEP_LABEL[step]} done!`);
          const idx = LESSON_STEPS.indexOf(step);
          const next = LESSON_STEPS[idx + 1];
          navigate(then === 'next' && next ? P.lesson(lesson.id, next) : P.chapter(lesson.subjectId, lesson.chapterId));
        },
        onError: (e) =>
          showModal(
            STEP_LABEL[step],
            e.kind === 'offline'
              ? "You're offline. Your answer is safe — try again when you're connected."
              : e.kind === 'conflict'
                ? e.message
                : "We couldn't save that. Please try again.",
          ),
      },
    );
  };
  return { complete, pending: progress.isPending };
}
