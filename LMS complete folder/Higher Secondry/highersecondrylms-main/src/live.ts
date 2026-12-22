import { TEACHERS, type Person } from './data/lms';
import { SUBJECT_NAMES, type SubjectId } from './data/subjects';
import { dayPlus, today, type App } from './state';

/** Class start times, one subject per slot. Replace with the timetable from your API. */
const SLOTS = ['16:00', '17:30', '19:00'];
export const MINUTES = 60;

export interface Session { id: string; date: string; time: string; end: string; minutes: number; sid: SubjectId; n: number; chapter: string; teacher: Person; title: string; kind: 'class' | 'doubt' }
export type LiveState = 'live' | 'upcoming' | 'ended';

export const fmtTime = (t: string) => new Date(`2000-01-01T${t}`).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
export function addMin(t: string, m: number) {
  const [h, min] = t.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + min + m);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
export const clockNow = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Sessions from `from` to `to` days around today; Sundays are free. Includes one doubt-clearing session running now. */
export function schedule(app: App, from = -6, to = 6): Session[] {
  const list: Session[] = [];
  for (let d = from; d <= to; d++) {
    const date = dayPlus(d);
    if (new Date(`${date}T00:00`).getDay() === 0) continue;
    SLOTS.forEach((time, i) => {
      const sid = app.subjects[(((d + 7) * SLOTS.length) + i) % app.subjects.length];
      const n = Math.max(1, app.next(sid) + Math.min(0, d));
      const chapter = app.chapters(sid)[n - 1] ?? app.chapters(sid)[0];
      list.push({ id: `${date}-${time}`, date, time, end: addMin(time, MINUTES), minutes: MINUTES, sid, n, chapter, teacher: TEACHERS[sid], title: `${SUBJECT_NAMES[sid]}: ${chapter}`, kind: 'class' });
    });
  }
  // A doubt-clearing session that is live right now, so the join flow can always be tried.
  const now = new Date();
  const start = `${String(now.getHours()).padStart(2, '0')}:${now.getMinutes() < 30 ? '00' : '30'}`;
  const sid = app.subjects[0];
  const n = app.next(sid);
  if (start < '23:00') list.push({ id: `${today()}-doubt-${start}`, date: today(), time: start, end: addMin(start, MINUTES), minutes: MINUTES, sid, n, chapter: app.chapters(sid)[n - 1], teacher: TEACHERS[sid], title: `Doubt clearing: ${SUBJECT_NAMES[sid]}`, kind: 'doubt' });
  return list.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

export function stateOf(s: Session): LiveState {
  const t = today();
  const c = clockNow();
  if (s.date < t || (s.date === t && s.end <= c)) return 'ended';
  if (s.date === t && s.time <= c) return 'live';
  return 'upcoming';
}
