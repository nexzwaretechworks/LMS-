import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { newIdempotencyKey, useProgressEvent, type Lesson } from '@als/api-client';
import { img } from '../../assets';
import { formatClock } from '@/modules/student/common/format';
import { playSound } from '../../fx/sound';
import { useCompleteStep } from './shared';

const REPORT_EVERY_MS = 12_000;

/** Attaches an HLS stream with hls.js where the browser has no native HLS; plain files play natively. */
function useSource(video: HTMLVideoElement | null, url: string, onError: () => void) {
  useEffect(() => {
    if (!video) return;
    const isHls = /\.m3u8(\?|$)/i.test(url);
    if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      return () => {
        video.removeAttribute('src');
        video.load();
      };
    }
    let destroyed = false;
    let hls: { destroy: () => void } | null = null;
    void import('hls.js').then(({ default: Hls }) => {
      if (destroyed) return;
      if (!Hls.isSupported()) return onError();
      const h = new Hls({ startPosition: -1 });
      h.on(Hls.Events.ERROR, (_e, data) => data.fatal && onError());
      h.loadSource(url);
      h.attachMedia(video);
      hls = h;
    });
    return () => {
      destroyed = true;
      hls?.destroy();
    };
  }, [video, url, onError]);
}

/** With no poster image, the lesson's own picture sum and equation are drawn as the poster (as in the demo). */
function PosterArt({ lesson }: { lesson: Lesson }) {
  const pic = lesson.theory.blocks.find((b) => b.type === 'picture-sum');
  const eq = lesson.theory.blocks.find((b) => b.type === 'equation');
  if (!pic && !eq) return null;
  return (
    <div className="video-apples-graphic" aria-hidden="true">
      {pic?.type === 'picture-sum' && (
        <div className="video-apples-row">
          {pic.terms.map((t, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <>
                  {' '}
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', color: '#ffffff', fontWeight: '900', margin: '0 8px' }}>+</span>{' '}
                </>
              )}
              {t.art === 'apple' && t.count >= 1 && t.count <= 3 ? (
                <img src={img(`illustrations/apple-group-${t.count}.webp`)} alt="" style={{ height: '52px', width: 'auto' }} />
              ) : (
                <span style={{ fontSize: '2rem' }}>{'🍎'.repeat(Math.min(t.count, 6))}</span>
              )}
            </Fragment>
          ))}
        </div>
      )}
      {eq?.type === 'equation' && <div className="video-equation-text">{eq.text}</div>}
    </div>
  );
}

export function VideoStep({ lesson }: { lesson: Lesson }) {
  const v = lesson.video;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [el, setEl] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(v.resumeAtSec);
  const [duration, setDuration] = useState(v.durationSec);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [watched, setWatched] = useState(v.completed);
  const report = useProgressEvent();
  const { complete, pending } = useCompleteStep(lesson, 'video');
  const doneBtn = useRef<HTMLButtonElement>(null);
  const lastSent = useRef(0);
  const resumed = useRef(false);

  useEffect(() => setEl(videoRef.current), []);
  const onSourceError = useCallback(() => setFailed(true), []);
  useSource(el, v.url, onSourceError);

  const send = () => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    lastSent.current = Date.now();
    report.mutate(
      { type: 'video.progress', lessonId: lesson.id, position: Math.floor(video.currentTime), duration: Math.floor(video.duration), idempotencyKey: newIdempotencyKey() },
      { onSuccess: (r) => r.videoCompleted && setWatched(true) },
    );
  };

  // Report position every ~12 s while playing.
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => Date.now() - lastSent.current >= REPORT_EVERY_MS - 500 && send(), REPORT_EVERY_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // Report once more when the student leaves the page mid-video.
  useEffect(
    () => () => {
      const video = videoRef.current;
      if (video && !video.paused) send();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const toggle = () => {
    const video = videoRef.current;
    if (!video || failed) return;
    setStarted(true);
    playSound(video.paused ? 'pop' : 'click');
    // An AbortError only means the load was restarted; anything else means this video can't play here.
    if (video.paused) void video.play().catch((e: unknown) => (e as DOMException)?.name !== 'AbortError' && setFailed(true));
    else video.pause();
  };

  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="lesson-page-body">
      <div className="lesson-content-card video-lesson-card lesson-card-fullwidth">
        <div className="video-lesson-title-bar">
          <h2 className="video-lesson-heading">{v.title}</h2>
        </div>
        <div className="video-player-frame">
          <div className="video-screen-canvas">
            <video
              ref={videoRef}
              className={`als-video-el${started ? '' : ' is-idle'}`}
              playsInline
              preload="metadata"
              poster={v.posterUrl ?? undefined}
              muted={muted}
              aria-label={v.title}
              onLoadedMetadata={(e) => {
                const video = e.currentTarget;
                if (Number.isFinite(video.duration)) setDuration(video.duration);
                // Resume where the student stopped (once; unless they were almost at the end).
                if (resumed.current) return;
                resumed.current = true;
                if (v.resumeAtSec > 0 && v.resumeAtSec < video.duration - 5) video.currentTime = v.resumeAtSec;
              }}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onPlay={() => setPlaying(true)}
              onPause={() => {
                setPlaying(false);
                send();
              }}
              onEnded={() => {
                setPlaying(false);
                send();
              }}
              onClick={toggle}
            />
            {!started && !v.posterUrl && <PosterArt lesson={lesson} />}
            {!playing && (
              <button type="button" className="video-center-play-btn" onClick={toggle} aria-label={started ? 'Play video' : `Play ${v.title}`} disabled={failed}>
                <div className="play-btn-circle">
                  <span className="play-icon-triangle" aria-hidden="true">▶</span>
                </div>
              </button>
            )}
            {!started && (
              <div className="video-teacher-fox" aria-hidden="true">
                <img src={img('characters/hedgehog-mascot.webp')} alt="" className="video-fox-img" />
              </div>
            )}
            {failed && <p className="als-video-error" role="alert">This video can't play right now. Check your internet and try again later.</p>}
          </div>
          <div className="video-player-controls-bar">
            <div className="video-scrubber-track">
              <div className="video-scrubber-progress" style={{ width: `${pct}%` }}></div>
              <input
                type="range"
                className="als-scrubber-input"
                min={0}
                max={Math.max(1, Math.floor(duration))}
                step={1}
                value={Math.floor(time)}
                aria-label="Seek"
                aria-valuetext={`${formatClock(time)} of ${formatClock(duration)}`}
                onChange={(e) => {
                  const video = videoRef.current;
                  if (video) video.currentTime = Number(e.target.value);
                  setTime(Number(e.target.value));
                }}
              />
            </div>
            <div className="video-controls-row">
              <div className="video-time-indicator">
                {formatClock(time)} / {formatClock(duration)}
              </div>
              <div className="video-mini-actions">
                {playing && (
                  <button type="button" className="video-act-icon als-bare-btn" onClick={toggle} aria-label="Pause">
                    ❚❚
                  </button>
                )}
                <button type="button" className="video-act-icon als-bare-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Unmute' : 'Mute'} aria-pressed={muted}>
                  {muted ? '🔇' : '🔊'}
                </button>{' '}
                <button
                  type="button"
                  className="video-act-icon als-bare-btn"
                  aria-label="Full screen"
                  onClick={() => void videoRef.current?.closest('.video-player-frame')?.requestFullscreen?.().catch(() => undefined)}
                >
                  ⛶
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="video-footer-actions">
          <button
            ref={doneBtn}
            type="button"
            className="btn-complete-continue"
            aria-disabled={!watched}
            disabled={pending}
            aria-describedby={watched ? undefined : 'video-done-hint'}
            onClick={() => (watched ? complete(doneBtn.current) : undefined)}
          >
            {pending ? 'Saving…' : '✓ Mark as Completed'}
          </button>
          {!watched && (
            <p id="video-done-hint" className="als-video-hint">
              Watch the video to the end to finish this step.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
