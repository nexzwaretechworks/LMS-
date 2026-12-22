import { Bookmark, Download } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { call } from '../api';
import type { LessonContent, Resource } from '../data/types';
import { shortDate, useApp, useSession } from '../state';
import { Icon, type IconName } from './Icon';
import { Bar, downloadText } from './ui';

const ICON: Record<Resource['kind'], IconName> = { lesson: 'stepTheory', video: 'stepVideo', pdf: 'classNotes' };
export const KIND: Record<Resource['kind'], string> = { lesson: 'Lesson', video: 'Video', pdf: 'PDF' };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Opens at the place the student stopped. */
export const resourceLink = (r: Resource) =>
  r.kind === 'lesson' ? `/learning/${r.code}/${r.n}/theory${r.pct < 100 && r.position ? `?tab=${Math.min(2, r.position)}` : ''}` : r.file_id ? `/resources/${r.id}` : `/learning/${r.code}/${r.n}/video`;

export function resourceState(r: Resource) {
  if (r.completed_at) return `Completed ${shortDate(r.completed_at)}`;
  if (!r.updated_at) return r.kind === 'pdf' ? `${r.units} ${r.units === 1 ? 'page' : 'pages'}, not started` : 'Not started';
  return r.kind === 'pdf' ? `Page ${Math.max(1, r.position)} of ${r.units}` : r.kind === 'video' ? `${clock(r.position)} of ${clock(r.units)}` : `${Math.round((r.pct / 100) * r.units)} of ${r.units} parts read`;
}

const plain = (s: string) => s.replace(/[$"]/g, '').replace(/_(\w)/g, '$1').replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\^(\w)/g, '^$1');
export function downloadNotes(title: string, l: LessonContent) {
  downloadText(`${title}.txt`, [title, '', ...l.concept, ...(l.equations ?? []), l.conclusion, '', 'Example', l.example.problem, ...l.example.steps, '', 'Key points', ...l.keyPoints.map((k) => `- ${k}`)].map(plain).join('\r\n'));
}

export function BookmarkButton({ r, text }: { r: Resource; text?: boolean }) {
  const app = useApp();
  const { setToast } = useSession();
  const on = !!r.saved;
  const press = async () => { if (await app.toggleBookmark(r)) setToast(on ? 'Removed from My Bookmarks.' : 'Saved to My Bookmarks.'); };
  return (
    <button className={`mark-btn${on ? ' on' : ''}${text ? ' text' : ''}`} aria-pressed={on} aria-label={`${text ? (on ? 'Saved' : 'Save') : 'Bookmark'} ${r.title}`} title={on ? 'Remove bookmark' : 'Bookmark'} onClick={press}>
      <Bookmark size={24} fill={on ? 'currentColor' : 'none'} />{text && (on ? 'Saved' : 'Save')}
    </button>
  );
}

export function ResourceRow({ r, place }: { r: Resource; place?: boolean }) {
  const app = useApp();
  const lesson = r.kind === 'lesson' ? app.lesson(r.code, r.n) : undefined;
  return (
    <div className="row res">
      <Icon name={ICON[r.kind]} size={50} />
      <Link className="row-t" to={resourceLink(r)}>
        <b>{r.kind === 'lesson' ? `${r.title}: theory` : r.title}</b>{KIND[r.kind]}{place && `, ${r.subject} Ch. ${r.n}`}, {resourceState(r).replace(/^(Not|Completed)/, (m) => m.toLowerCase())}
        {r.pct > 0 && r.pct < 100 && <Bar pct={r.pct} gloss={r.code} label={`${r.title} progress`} />}
      </Link>
      <span className={`pill ${r.pct >= 100 ? 'green' : r.pct ? 'violet-pill' : 'line'}`}>{r.pct >= 100 ? 'Completed' : r.pct ? `${r.pct}%` : 'Not started'}</span>
      <span className="row-acts">
        {lesson && <button className="mark-btn" aria-label={`Download notes for ${r.title}`} title="Download notes" onClick={() => downloadNotes(`${r.subject} – Chapter ${r.n} ${r.chapter}`, lesson)}><Download size={24} /></button>}
        <BookmarkButton r={r} />
      </span>
    </div>
  );
}

/**
 * Records which parts of a resource were really opened or played. Parts that could not be sent
 * are kept and sent with the next ones, so a short loss of connection loses nothing.
 */
export function useTracker(r: Resource | undefined) {
  const app = useApp();
  const live = useRef({ app, r });
  live.current = { app, r };
  const box = useRef<{ id?: string; seen: [number, number][]; position: number; dirty: boolean; busy: boolean }>({ seen: [], position: 0, dirty: false, busy: false });
  if (box.current.id !== r?.id) box.current = { id: r?.id, seen: [], position: r?.position ?? 0, dirty: false, busy: false };

  const flush = useCallback(async (leaving = false) => {
    const b = box.current, item = live.current.r;
    if (!item || !b.dirty || (b.busy && !leaving)) return;
    const sent = b.seen, position = b.position;
    b.busy = true; b.seen = []; b.dirty = false;
    try {
      const x = await call<{ pct: number; completed: boolean }>('POST', `/resources/${item.id}/progress`, { position, seen: sent.slice(0, 50) }, leaving);
      live.current.app.setProgress(item.id, x.pct, position, x.completed);
      // Chapter progress, points and badges are worked out by the server.
      if (x.pct !== item.pct && (item.kind !== 'video' || x.completed || leaving)) await live.current.app.refresh();
    } catch { b.seen = [...sent, ...b.seen]; b.dirty = true; } finally { b.busy = false; }
  }, []);
  /** Marks from–to as seen. Without a range it only remembers the place. */
  const mark = useCallback((position: number, from?: number, to?: number) => {
    const b = box.current, last = b.seen[b.seen.length - 1];
    b.position = position; b.dirty = true;
    if (from === undefined || to === undefined || to <= from) return;
    if (last && Math.abs(last[1] - from) < 0.05) last[1] = to; else b.seen.push([from, to]);
  }, []);
  useEffect(() => {
    const id = setInterval(() => void flush(), 10_000);
    const hide = () => { if (document.hidden) void flush(true); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', hide); void flush(true); };
  }, [flush, r?.id]);
  return { mark, flush };
}
