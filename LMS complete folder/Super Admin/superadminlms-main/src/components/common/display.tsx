import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { toast } from '@/store/ui';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-tight md:text-[26px]">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Avatar({
  name,
  size = 36,
  solid,
  round,
}: {
  name: string;
  size?: 32 | 36 | 48 | 60;
  solid?: boolean;
  round?: boolean;
}) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size >= 48 ? size / 3 : 13 }}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center font-heading font-semibold',
        round ? 'rounded-full' : size >= 48 ? 'rounded-card' : 'rounded-[9px]',
        solid ? 'bg-navy text-white' : 'bg-info-soft text-info',
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Small figure with a label. Four fit in a row. */
export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card min-w-0 px-4 py-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="font-heading text-[22px] font-semibold leading-tight md:text-2xl">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}

export const StatRow = ({ children }: { children: ReactNode }) => (
  <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-4">{children}</div>
);

export function KpiCard({
  label,
  value,
  delta,
  tone,
  to,
}: {
  label: string;
  value: string;
  delta: string;
  tone: 'success' | 'warning' | 'neutral';
  to: string;
}) {
  return (
    <Link
      to={to}
      className="card group block min-w-0 px-4 py-3.5 transition-colors duration-hover hover:border-primary md:px-[18px] md:py-4"
    >
      <span className="block text-[13px] text-muted group-hover:text-primary">{label}</span>
      <span className="block font-heading text-2xl font-semibold leading-snug md:text-[28px]">{value}</span>
      <span
        className={cn(
          'mt-1 block text-xs font-semibold',
          { success: 'text-success', warning: 'text-warning', neutral: 'text-muted' }[tone],
        )}
      >
        {delta}
      </span>
    </Link>
  );
}

export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'primary',
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: 'primary' | 'navy' | 'success' | 'error';
  className?: string;
}) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={cn('h-2 overflow-hidden rounded-full bg-track', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500',
          { primary: 'bg-primary', navy: 'bg-navy', success: 'bg-success', error: 'bg-error' }[tone],
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function Note({
  tone = 'info',
  className,
  children,
}: {
  tone?: 'info' | 'warning';
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        'rounded-control px-3 py-2.5 text-[13px] leading-snug',
        tone === 'info' ? 'bg-info-soft text-info' : 'bg-warning-soft text-warning',
        className,
      )}
    >
      {children}
    </p>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast(`${label} copied`);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Copying is blocked by the browser. Select the text and copy it.', 'error');
    }
  };
  return (
    <Button variant="secondary" size="sm" aria-label={`Copy ${label}`} onClick={copy}>
      {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

export function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-line px-3.5 py-3">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="break-all font-mono text-[15px] font-semibold text-navy">{value}</span>
      <CopyButton value={value} label={label} />
    </div>
  );
}

export function IdPreview({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-info-soft px-4 py-3">
      <span className="text-ink/80">{label}</span>
      <span className="font-mono text-base font-semibold text-navy">{value ?? '…'}</span>
    </div>
  );
}

/** Label and value pairs in review cards and drawers. */
export function DetailRows({
  rows,
  stacked,
}: {
  rows: [label: string, value: ReactNode][];
  stacked?: boolean;
}) {
  return (
    <dl className="space-y-1.5">
      {rows.map(([label, value]) => (
        <div key={label} className={cn('flex gap-4', !stacked && 'justify-between')}>
          <dt className={cn('shrink-0 text-muted', stacked && 'w-[106px]')}>{label}</dt>
          <dd className={cn('min-w-0 break-words', !stacked && 'text-right font-medium')}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SuccessCard({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="card mx-auto flex max-w-[640px] flex-col items-center px-5 py-9 md:px-9">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
        <Check className="size-7" strokeWidth={2.5} aria-hidden />
      </span>
      <h2 ref={heading} tabIndex={-1} className="text-center text-[22px] outline-none">
        {title}
      </h2>
      {description && <p className="mt-2 text-center text-muted">{description}</p>}
      <div className="mt-4 w-full space-y-2.5">{children}</div>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">{actions}</div>
    </div>
  );
}
