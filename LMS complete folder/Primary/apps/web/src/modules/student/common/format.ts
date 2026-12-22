// Formatting shared by every student portal. Indian English conventions (en-IN): 1,250 · 19 Nov 2026 · 4:00 pm → "4:00 PM".
const LOCALE = 'en-IN';

export function formatNumber(n: number): string {
  return n.toLocaleString(LOCALE);
}

/** "19 Nov 2026" */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** "4:00 PM" (12-hour, upper-case meridiem) */
export function formatTime(iso: string, pad = false): string {
  const d = new Date(iso);
  const h = d.getHours() % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${pad ? String(h).padStart(2, '0') : h}:${m} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
}

function dayDiff(iso: string, now: Date): number {
  const a = new Date(iso);
  const startA = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const startB = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((startA - startB) / 86_400_000);
}

/** "Today", "Tomorrow", "Yesterday" or "19 Nov 2026" */
export function relativeDay(iso: string, now = new Date()): string {
  const diff = dayDiff(iso, now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDate(iso);
}

/** "Today, 4:00 PM" */
export function relativeDayTime(iso: string, now = new Date(), padHour = false): string {
  return `${relativeDay(iso, now)}, ${formatTime(iso, padHour)}`;
}

/** Due-date label for children: "Due Today", "Due Tomorrow", "Due in 3 Days", "Overdue". */
export function dueLabel(iso: string, now = new Date()): { text: string; urgent: boolean } {
  const due = new Date(iso).getTime();
  if (due < now.getTime()) return { text: 'Overdue', urgent: true };
  const diff = dayDiff(iso, now);
  if (diff <= 0) return { text: 'Due Today', urgent: true };
  if (diff === 1) return { text: 'Due Tomorrow', urgent: true };
  return { text: `Due in ${diff} Days`, urgent: false };
}

/** Seconds → "mm:ss" (or "h:mm:ss" past an hour). Negative values clamp to 0. */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** File size for upload rows: "245 KB", "1.2 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
