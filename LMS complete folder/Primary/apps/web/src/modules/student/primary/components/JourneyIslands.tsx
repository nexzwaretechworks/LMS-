import { useNavigate } from 'react-router-dom';
import { newIdempotencyKey, useProgressEvent, type Journey, type StepKind } from '@als/api-client';
import { img } from '../assets';
import { P } from '../paths';
import { islandArt, STEP_LABEL } from '../theme/art';
import { showModal } from '../state/modal';
import { playSound } from '../fx/sound';
import { confettiFrom } from '../fx/confetti';

const HALO: Record<StepKind, string> = {
  theory: 'pulse-halo-green',
  video: 'pulse-halo-purple',
  game: 'pulse-halo-yellow',
  challenge: 'pulse-halo-gold',
  treasure: 'pulse-halo-treasure',
};

const LOCKED_MSG: Record<StepKind, [string, string]> = {
  theory: ['🔒 Theory Locked', 'Finish the chapter before this one first!'],
  video: ['🔒 Video Lesson Locked', 'Please complete the Theory lesson first to unlock this video lesson!'],
  game: ['🔒 Game Practice Locked', 'Watch and complete the Video lesson first to unlock Game Practice!'],
  challenge: ['🔒 Class Challenge Locked', 'Complete the Game Practice first to unlock the Class Challenge!'],
  treasure: ['🔒 Magical Treasure Locked', 'Complete all chapter stages (Theory, Video, Game Practice & Challenge) to unlock the Treasure Chest!'],
};

/** Next step the student should do: the first one that is available. */
export const nextStep = (j: Journey) => j.steps.find((s) => s.status === 'available') ?? null;

/** Opens a step: lesson steps navigate; the treasure claims the chapter reward through the progress API. */
export function useOpenStep(journey: Journey) {
  const navigate = useNavigate();
  const progress = useProgressEvent();
  return (kind: StepKind, el: HTMLElement) => {
    const step = journey.steps.find((s) => s.kind === kind);
    if (!step) return;
    if (step.status === 'locked') {
      playSound('pop');
      showModal(...LOCKED_MSG[kind]);
      return;
    }
    if (kind !== 'treasure') {
      playSound('chime');
      navigate(P.lesson(journey.lessonId, kind));
      return;
    }
    if (journey.rewardClaimed || step.status === 'completed') {
      showModal('🎁 Treasure already opened', `You already collected the ${journey.chapterTitle} treasure. Keep learning to find more!`);
      return;
    }
    progress.mutate(
      { type: 'lesson.completed', lessonId: journey.lessonId, step: 'treasure', idempotencyKey: newIdempotencyKey() },
      {
        onSuccess: (r) => {
          playSound('celebration');
          confettiFrom(el);
          showModal(
            `🎉 ${journey.chapterTitle} Chapter Mastered! 🏆`,
            <>
              <p>You completed Theory, Video, Game Practice and Class Challenge! 🌟</p>
              <p><strong>🎁 Reward:</strong> +{r.xpAwarded} bonus stars</p>
            </>,
          );
        },
        onError: (e) => showModal('Treasure', e.kind === 'offline' ? "You're offline. Try again when you're connected." : "We couldn't open the treasure. Please try again."),
      },
    );
  };
}

/** The five stepping islands on the parchment scroll (Home: "Today's Learning Plan"; Journey page). */
export function JourneyIslands({ journey, variant }: { journey: Journey; variant: 'home' | 'journey' }) {
  const open = useOpenStep(journey);
  const next = nextStep(journey);
  const allDone = journey.steps.filter((s) => s.kind !== 'treasure').every((s) => s.status === 'completed');
  return (
    <div className="islands-stepping-row" role="list" id={variant === 'journey' ? 'journeySteppingStonesContainer' : undefined}>
      <img src={img('illustrations/dotted-path.webp')} alt="" className="stepping-path-graphic" />
      {journey.steps.map((st) => {
        const art = islandArt(st.kind, st.status, variant);
        const label = STEP_LABEL[st.kind];
        const state = st.status === 'completed' ? 'Completed' : st.status === 'locked' ? 'Locked' : 'Ready';
        const showHalo = variant === 'journey' && next?.kind === st.kind;
        return (
          <div
            key={st.kind}
            role="listitem"
            className={`stepping-island${variant === 'journey' && st.status === 'locked' ? ' island-locked' : ''}`}
            data-step={st.kind}
            data-station={st.kind}
          >
            <img src={img(art.src)} alt="" className="island-img" data-art={art.src.replace(/^.*\/|\.webp$/g, '')} />
            {art.lockBadge && (
              <>
                {' '}
                <img src={img('learning-plan/badge-lock-clean.webp')} alt="" className="island-lock-badge" />
              </>
            )}{' '}
            <span className={`island-label${variant === 'home' ? ' home-island-label' : ''}`} aria-hidden="true">{label}</span>
            {variant === 'journey' && (
              <div className={`island-halo-pulse ${HALO[st.kind]}`} style={showHalo ? undefined : { display: 'none' }} aria-hidden="true"></div>
            )}
            {variant === 'journey' && st.kind === 'treasure' && (
              <div className="treasure-sparkle-fx" style={allDone && !journey.rewardClaimed ? undefined : { display: 'none' }} aria-hidden="true"></div>
            )}
            <button
              type="button"
              className="als-island-hit"
              data-locked={st.status === 'locked' || undefined}
              aria-label={`${label}: ${state}`}
              title={`${label} (${state})`}
              onClick={(e) => open(st.kind, e.currentTarget)}
            />
          </div>
        );
      })}
    </div>
  );
}

/** "n of 4 Completed" meter (CSS bar in place of the demo's static progress-bar image). */
export function JourneyMeter({ j }: { j: Journey }) {
  const steps = j.steps.filter((s) => s.kind !== 'treasure');
  const done = steps.filter((s) => s.status === 'completed').length;
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;
  return (
    <div className="scroll-meter-block">
      <div className="custom-progress-bar-wrap">
        <div className="als-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${j.chapterTitle} progress`}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="meter-label">
        {done} of {steps.length} Completed
      </span>
    </div>
  );
}
