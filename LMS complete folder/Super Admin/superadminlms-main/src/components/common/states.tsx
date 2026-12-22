import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { Query } from '@/hooks/useQuery';
import { cn } from '@/utils/cn';

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-full bg-line', className)} />
);

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden" aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      <div className="h-9 border-b border-line bg-subtle" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-line px-4 py-5 last:border-0">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3.5 w-1/5" />
          <Skeleton className="h-3.5 w-1/6" />
          <Skeleton className="h-3.5 w-1/12" />
        </div>
      ))}
    </div>
  );
}

export function CardsSkeleton({ cards = 4, className }: { cards?: number; className?: string }) {
  return (
    <div className={cn('grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4', className)} aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="card space-y-3 p-[18px]">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="rounded-control border border-dashed border-control bg-surface px-4 py-8 text-center text-muted">
      {message}{' '}
      {action && (
        <button
          type="button"
          className="touch font-semibold text-primary hover:underline"
          onClick={action.onClick}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  what,
  message,
  onRetry,
}: {
  what: string;
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-error-soft px-3.5 py-3 text-error"
    >
      <span>
        Could not load {what}. {message}
      </span>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

/** Shows the loading, error or loaded state of a query. */
export function QueryView<T>({
  query,
  what,
  skeleton,
  children,
}: {
  query: Query<T>;
  /** Used in "Could not load …". */
  what: string;
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.error) return <ErrorState what={what} message={query.error} onRetry={query.retry} />;
  if (query.data === undefined) return <>{skeleton ?? <TableSkeleton />}</>;
  return <>{children(query.data)}</>;
}
