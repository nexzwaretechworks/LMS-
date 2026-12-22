import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { ApiError } from '@als/api-client';
import { img } from '../assets';
import { P } from '../paths';

/** Card-shaped loading placeholder in the Primary style. */
export function Skeleton({ rows = 3, label = 'Loading…' }: { rows?: number; label?: string }) {
  return (
    <div className="qz-card als-skeleton-card" role="status" aria-live="polite" aria-busy="true">
      <span className="als-visually-hidden">{label}</span>
      <div className="als-skeleton als-skeleton-title" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="als-skeleton als-skeleton-row" style={{ width: `${92 - i * 9}%` }} />
      ))}
    </div>
  );
}

interface MessageProps {
  title: string;
  body: ReactNode;
  fox?: string;
  action?: ReactNode;
  tone?: 'info' | 'warn' | 'error';
}

/** Fox + message card used for empty, error and blocked states. */
export function MessageCard({ title, body, fox = 'characters/hedgehog-mascot.webp', action, tone = 'info' }: MessageProps) {
  return (
    <div className={`qz-card als-message-card als-tone-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <img src={img(fox)} alt="" className="als-message-fox" />
      <div className="als-message-main">
        <h2 className="qz-heading">{title}</h2>
        <div className="als-message-body">{body}</div>
        {action && <div className="als-message-actions">{action}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return <MessageCard title={title} body={body} action={action} fox="characters/hedgehog-mascot.webp" />;
}

export function ErrorState({ error, onRetry }: { error: ApiError | Error | null; onRetry?: () => void }) {
  const kind = (error as ApiError | null)?.kind;
  const retry = onRetry ? (
    <button type="button" className="qz-btn qz-btn-green" onClick={onRetry}>
      Try again
    </button>
  ) : null;
  const home = (
    <Link to={P.home} className="qz-btn qz-btn-white">
      Go Home
    </Link>
  );
  switch (kind) {
    case 'forbidden':
      return <MessageCard tone="warn" fox="characters/hedgehog-mascot.webp" title="You can't open this page" body="This page belongs to another class or school. If you think this is a mistake, ask your teacher." action={home} />;
    case 'not_found':
      return <MessageCard tone="warn" title="We couldn't find that" body="It may have been moved or removed." action={home} />;
    case 'offline':
      return <MessageCard tone="warn" fox="characters/hedgehog-mascot.webp" title="You're offline" body="Check your internet connection, then try again." action={retry} />;
    case 'rate_limited':
      return <MessageCard tone="warn" title="Let's take a little break" body={(error as ApiError).message || "You've reached today's limit. Try again later."} action={home} />;
    case 'subscription_expired':
      return <MessageCard tone="warn" title="Your school's ALS plan has ended" body="Please ask your teacher or school office. Your work is saved." />;
    case 'conflict':
    case 'invalid':
      return <MessageCard tone="warn" title="That didn't work" body={(error as ApiError).message} action={retry ?? home} />;
    default:
      return <MessageCard tone="error" fox="characters/hedgehog-mascot.webp" title="Something went wrong" body="It's not your fault. Please try again in a moment." action={<>{retry}{home}</>} />;
  }
}

/** Renders loading / error / data for a query, so every screen gets the same states. */
export function QueryState<T>({
  query,
  children,
  rows,
  empty,
}: {
  query: UseQueryResult<T, ApiError>;
  children: (data: T) => ReactNode;
  rows?: number;
  /** Return a node to show instead of children when the data is "empty". */
  empty?: (data: T) => ReactNode | null;
}) {
  if (query.isPending) return <Skeleton rows={rows} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const e = empty?.(query.data);
  return <>{e ?? children(query.data)}</>;
}
