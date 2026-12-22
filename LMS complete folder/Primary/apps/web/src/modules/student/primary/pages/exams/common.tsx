import type { ExamSummary } from '@als/api-client';
import { formatDate, formatTime } from '@/modules/student/common/format';

export const EXAM_STATUS: Record<ExamSummary['status'], { label: string; tone: string }> = {
  upcoming: { label: 'Upcoming', tone: 'is-grey' },
  open: { label: 'Open now', tone: 'is-green' },
  in_progress: { label: 'In progress', tone: 'is-orange' },
  submitted: { label: 'Submitted', tone: 'is-grey' },
  result_published: { label: 'Result ready', tone: 'is-green' },
  missed: { label: 'Missed', tone: 'is-red' },
};

export const when = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

/** Idempotency key for an exam submit, kept for the tab's life so a retry after a reload reuses it. */
export function submitKeyFor(attemptId: string, fresh: () => string) {
  const k = `als-exam-submit-${attemptId}`;
  try {
    const existing = sessionStorage.getItem(k);
    if (existing) return existing;
    const v = fresh();
    sessionStorage.setItem(k, v);
    return v;
  } catch {
    return fresh();
  }
}
