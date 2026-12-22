import { useRef, useState } from 'react';
import { fileUrl } from '../api';
import type { Resource } from '../data/types';
import { useTracker } from './Resources';
import { Problem } from './ui';

/** Plays an uploaded video from the saved place. Skipping ahead does not count as watching. */
export function VideoFile({ r }: { r: Resource }) {
  const { mark, flush } = useTracker(r);
  const last = useRef<number | null>(null);
  const [bad, setBad] = useState(false);
  const start = useRef(r.pct < 100 && r.position < r.units - 3 ? r.position : 0);
  if (bad) return <Problem text="This video could not be played. Check your connection, then try again." retry={() => setBad(false)} />;
  return (
    <video
      src={fileUrl(r.file_id!)} controls playsInline controlsList="nodownload" onError={() => setBad(true)}
      onLoadedMetadata={(e) => { if (start.current) e.currentTarget.currentTime = start.current; }}
      onSeeking={() => { last.current = null; }} onPause={() => void flush()} onEnded={(e) => { mark(r.units, last.current ?? r.units, Math.max(r.units, e.currentTarget.duration)); void flush(); }}
      onTimeUpdate={(e) => {
        const t = e.currentTarget.currentTime, from = last.current;
        // Normal playback moves forward a little at a time. Anything else is a jump.
        if (!e.currentTarget.seeking) { if (from !== null && t > from && t - from < 2) mark(t, from, t); last.current = t; }
      }}
    />
  );
}
