import { useNavigate, useParams } from 'react-router-dom';
import { useChapters, type Chapter } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { showModal } from '../../state/modal';
import { playSound } from '../../fx/sound';

const PLANK: Record<Chapter['status'], { row: string; badge: string }> = {
  completed: { row: 'plank-completed', badge: 'mylearning-syllabus/play-btn-green.webp' },
  in_progress: { row: 'plank-active', badge: 'mylearning-syllabus/play-btn-orange.webp' },
  not_started: { row: 'plank-active', badge: 'mylearning-syllabus/play-btn-orange.webp' },
  locked: { row: 'plank-locked', badge: 'mylearning-syllabus/play-btn-grey.webp' },
};

export default function ChapterListPage() {
  const { subjectId = '' } = useParams();
  const navigate = useNavigate();
  const q = useChapters(subjectId);
  const subjectName = q.data?.subject.displayName ?? '…';

  const open = (c: Chapter) => {
    if (c.status === 'locked') {
      playSound('pop');
      showModal('🔒 Chapter Locked', 'Finish the chapter before this one to unlock it!');
      return;
    }
    playSound('chime');
    navigate(P.chapter(subjectId, c.id));
  };

  return (
    <section className="app-view active" id="view-chapter-list" aria-labelledby="chapters-h">
      <Breadcrumbs className="syllabus-breadcrumbs" items={[{ label: 'My Learning', to: P.learning }, { label: subjectName }]} />
      <h1 id="chapters-h" className="als-visually-hidden">{subjectName} chapters</h1>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <Skeleton rows={5} label="Loading chapters" />
      ) : (
        <>
          <div className="syllabus-header-bar">
            <div className="chapter-overall-progress">
              <span className="progress-lbl">Overall Progress:</span>{' '}
              <span className="progress-pct">{Math.round(q.data.overallPercent)}%</span>
              <div className="chapter-progress-track" role="progressbar" aria-label={`${subjectName} overall progress`} aria-valuenow={Math.round(q.data.overallPercent)} aria-valuemin={0} aria-valuemax={100}>
                <div className="chapter-progress-fill" style={{ width: `${q.data.overallPercent}%` }}></div>
              </div>
            </div>
          </div>
          {q.data.chapters.length === 0 ? (
            <EmptyState title="No chapters yet" body="Your teacher will add chapters soon." />
          ) : (
            <div className="wooden-ladder-signboard-wrapper">
              <div className="ladder-hanging-rope ladder-rope-left" aria-hidden="true"></div>
              <div className="ladder-hanging-rope ladder-rope-right" aria-hidden="true"></div>
              <ol className="wooden-ladder-planks-stack als-unstyled-list">
                {q.data.chapters.map((c) => {
                  const look = PLANK[c.status];
                  const stateText = c.status === 'completed' ? 'Completed' : c.status === 'locked' ? 'Locked' : c.status === 'in_progress' ? 'Continue' : 'Start';
                  return (
                    <li key={c.id} className={`wooden-plank-row ${look.row}`} data-chapter={c.number}>
                      <button type="button" className="als-plank-hit" aria-label={`Chapter ${c.number}: ${c.title} — ${stateText}`} onClick={() => open(c)} />
                      <div className="plank-left-group">
                        <img src={img(look.badge)} alt="" className="plank-play-badge" />{' '}
                        <span className="plank-chapter-num">Chapter {c.number}</span>{' '}
                        <span className="plank-divider-bar" aria-hidden="true">|</span>{' '}
                        <span className="plank-chapter-name">{c.title}</span>
                      </div>
                      <div className="plank-right-group" aria-hidden="true">
                        {c.status === 'completed' ? (
                          <span className="plank-status-pill pill-completed">✓ Completed</span>
                        ) : c.status === 'locked' ? (
                          <span className="plank-status-pill pill-locked">
                            <img src={img('mylearning-syllabus/padlock-gold.webp')} alt="" className="plank-lock-ico" /> <span>Locked</span>
                          </span>
                        ) : (
                          <span className="plank-btn-continue">{c.status === 'in_progress' ? 'Continue ▶' : 'Start ▶'}</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  );
}
