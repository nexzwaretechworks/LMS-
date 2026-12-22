import type { ISODate } from '@/types';

const DAY = 86_400_000;

export function toISODate(date: Date): ISODate {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses YYYY-MM-DD as a local date, so the day never shifts with the time zone. */
export function parseDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = (): ISODate => toISODate(new Date());

export function addDays(value: ISODate, days: number): ISODate {
  const d = parseDate(value);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Adds months and clamps to the last day of the target month. */
export function addMonths(value: ISODate, months: number): ISODate {
  const d = parseDate(value);
  const end = new Date(d.getFullYear(), d.getMonth() + months + 1, 0);
  return toISODate(new Date(end.getFullYear(), end.getMonth(), Math.min(d.getDate(), end.getDate())));
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / DAY);
}

export const daysUntil = (value: ISODate) => daysBetween(today(), value);

export function formatDate(value: string): string {
  const d = value.length > 10 ? new Date(value) : parseDate(value);
  return shortDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatMonth(value: string): string {
  return shortDate(parseDate(value), { month: 'short', year: 'numeric' });
}

export function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export const formatDateTime = (value: string) => `${formatDate(value)}, ${formatTime(value)}`;

export function relativeTime(value: string | null): string {
  if (!value) return 'Never';
  const then = new Date(value);
  const minutes = Math.floor((Date.now() - then.getTime()) / 60_000);
  if (minutes < 2) return 'Now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 12 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const days = daysBetween(toISODate(then), today());
  if (days === 0) return `Today, ${formatTime(value)}`;
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDate(value);
}

/** en-GB date text, with "Sept" shortened so every month name has three letters. */
export function shortDate(d: Date, options: Intl.DateTimeFormatOptions) {
  return d.toLocaleDateString('en-GB', options).replace('Sept', 'Sep');
}
