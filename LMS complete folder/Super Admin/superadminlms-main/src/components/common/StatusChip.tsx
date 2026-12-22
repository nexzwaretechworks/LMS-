import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const TONES: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
  info: 'bg-info-soft text-info',
  neutral: 'bg-track text-ink/80',
};

const STATUS: Record<string, [label: string, tone: Tone]> = {
  active: ['Active', 'success'],
  published: ['Published', 'success'],
  enabled: ['Enabled', 'success'],
  paid: ['Paid', 'success'],
  easy: ['Easy', 'success'],
  expiring: ['Expiring', 'warning'],
  in_review: ['In review', 'warning'],
  changes_requested: ['Changes requested', 'warning'],
  pending: ['Pending', 'warning'],
  medium: ['Medium', 'warning'],
  suspended: ['Suspended', 'error'],
  expired: ['Expired', 'error'],
  overdue: ['Overdue', 'error'],
  hard: ['Hard', 'error'],
  invited: ['Invited', 'info'],
  setup: ['Setup', 'info'],
  scheduled: ['Scheduled', 'info'],
  draft: ['Draft', 'neutral'],
  disabled: ['Disabled', 'neutral'],
  not_started: ['Not started', 'neutral'],
};

export const statusLabel = (status: string) => STATUS[status]?.[0] ?? status;

export function Chip({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Colour always comes with a word. */
export function StatusChip({ status, className }: { status: string; className?: string }) {
  const [label, tone] = STATUS[status] ?? [status, 'neutral'];
  return (
    <Chip tone={tone} className={className}>
      {label}
    </Chip>
  );
}
