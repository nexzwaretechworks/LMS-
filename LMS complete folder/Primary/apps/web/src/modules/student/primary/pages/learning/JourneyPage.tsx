import { Navigate, useParams } from 'react-router-dom';
import { useChapters, useJourney, type Journey } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { STEP_LABEL } from '../../theme/art';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ErrorState, Skeleton } from '../../components/QueryState';
import { JourneyIslands, JourneyMeter } from '../../components/JourneyIslands';

const lessonSteps = (j: Journey) => j.steps.filter((s) => s.kind !== 'treasure');

function Banner({ j }: { j: Journey }) {
  const steps = lessonSteps(j);
  const done = steps.filter((s) => s.status === 'completed');
  if (done.length === 0)
    return (
      <div className="journey-notice-capsule" role="status">
        <span className="notice-icon" aria-hidden="true">ℹ️</span>{' '}
        <span className="notice-text">Start the chapter! Only Theory is available now.</span>
      </div>
    );
  if (done.length === steps.length)
    return (
      <div className="chapter-completed-ribbon-wrap" role="status">
        <div className="celebration-ribbon-tail left-tail" aria-hidden="true"></div>
        <div className="celebration-ribbon-body">
          <span className="ribbon-sparkle" aria-hidden="true">✨</span>
          <span className="ribbon-text">Chapter Completed!</span>
          <span className="ribbon-sparkle" aria-hidden="true">🎉</span>
        </div>
        <div className="celebration-ribbon-tail right-tail" aria-hidden="true"></div>
      </div>
    );
  const last = done[done.length - 1]!;
  const next = steps.find((s) => s.status === 'available');
  return (
    <div className="journey-success-capsule" role="status">
      <span className="success-check-badge" aria-hidden="true">✓</span>{' '}
      <span className="success-text">
        {STEP_LABEL[last.kind]} Completed!{next ? ` ${STEP_LABEL[next.kind]} Unlocked!` : ''}
      </span>
    </div>
  );
}

export default function JourneyPage() {
  const { subjectId = '', chapterId = '' } = useParams();
  const q = useJourney(chapterId);
  const chapters = useChapters(subjectId);
  const subjectName = chapters.data?.subject.displayName ?? q.data?.subjectName ?? '…';
  const j = q.data;
  // Keep the URL honest if a chapter is opened under the wrong subject.
  if (j && j.subjectId !== subjectId) return <Navigate to={P.chapter(j.subjectId, j.chapterId)} replace />;

  return (
    <section className="app-view active" id="view-chapter-journey" aria-labelledby="journey-h">
      <Breadcrumbs
        items={[{ label: 'My Learning', to: P.learning }, { label: subjectName, to: P.subject(subjectId) }, { label: j?.chapterTitle ?? '…' }]}
      />
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !j ? (
        <Skeleton rows={4} label="Loading chapter" />
      ) : (
        <>
          <div className="journey-top-intro-card">
            <div className="journey-header-intro">
              <h1 className="journey-heading" id="journey-h">{j.chapterTitle}</h1>
              <p className="journey-subheading">Learn, Practice, Play and Win Rewards!</p>
            </div>
            <div className="journey-banner-slot">
              <Banner j={j} />
            </div>
          </div>
          <section className="scroll-banner-wrapper" aria-labelledby="journey-scroll-h">
            <img src={img('illustrations/parchment-scroll.webp')} alt="" className="parchment-bg-image" />
            <div className="scroll-inner-content">
              <div className="scroll-header-bar">
                <div className="scroll-title-badge">
                  <img src={img('icons/target-dart.webp')} alt="" className="target-dart-icon" />
                  <h2 id="journey-scroll-h">{j.chapterTitle} Chapter Journey</h2>
                </div>
                <JourneyMeter j={j} />
              </div>
              <JourneyIslands journey={j} variant="journey" />
            </div>
          </section>
        </>
      )}
    </section>
  );
}
