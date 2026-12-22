import { Link, Navigate, useParams } from 'react-router-dom';
import { useJourney, useLesson } from '@als/api-client';
import { P } from '../../paths';
import { STEP_LABEL } from '../../theme/art';
import { ErrorState, MessageCard, Skeleton } from '../../components/QueryState';
import { LESSON_STEPS, LessonHeader, type LessonStep } from './shared';
import { TheoryStep } from './TheoryStep';
import { VideoStep } from './VideoStep';
import { GameStep } from './GameStep';
import { ChallengeStep } from './ChallengeStep';

const VIEW_ID: Record<LessonStep, string> = {
  theory: 'view-theory-lesson',
  video: 'view-video-lesson',
  game: 'view-game-practice',
  challenge: 'view-class-challenge',
};

export default function LessonStepPage() {
  const { lessonId = '', step: raw = '' } = useParams();
  const step = (LESSON_STEPS as string[]).includes(raw) ? (raw as LessonStep) : null;
  const lesson = useLesson(lessonId);
  const journey = useJourney(lesson.data?.chapterId);

  if (!step) return <Navigate to={P.lesson(lessonId, 'theory')} replace />;
  const wrap = (body: React.ReactNode) => (
    <section className="app-view active" id={VIEW_ID[step]} aria-label={`${STEP_LABEL[step]} lesson`}>
      {body}
    </section>
  );
  if (lesson.isError) return wrap(<ErrorState error={lesson.error} onRetry={() => lesson.refetch()} />);
  if (journey.isError) return wrap(<ErrorState error={journey.error} onRetry={() => journey.refetch()} />);
  if (!lesson.data || !journey.data) return wrap(<Skeleton rows={5} label="Loading lesson" />);

  const l = lesson.data;
  // Locks come from the API's journey; the server also rejects completing a locked step.
  const status = journey.data.steps.find((s) => s.kind === step)?.status ?? 'locked';
  if (status === 'locked') {
    const prev = LESSON_STEPS[LESSON_STEPS.indexOf(step) - 1];
    return wrap(
      <>
        <LessonHeader lesson={l} step={step} />
        <MessageCard
          tone="warn"
          fox="characters/hedgehog-mascot.webp"
          title={`🔒 ${STEP_LABEL[step]} is locked`}
          body={prev ? `Finish ${STEP_LABEL[prev]} first to unlock this step!` : 'Finish the chapter before this one first!'}
          action={
            <Link className="qz-btn qz-btn-green" to={P.chapter(l.subjectId, l.chapterId)}>
              Back to Journey
            </Link>
          }
        />
      </>,
    );
  }

  return wrap(
    <>
      <LessonHeader lesson={l} step={step} />
      {step === 'theory' && <TheoryStep lesson={l} />}
      {step === 'video' && <VideoStep lesson={l} />}
      {step === 'game' && <GameStep key={l.id} lesson={l} />}
      {step === 'challenge' && <ChallengeStep key={l.id} lesson={l} />}
    </>,
  );
}
