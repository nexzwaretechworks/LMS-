import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnDefTemplate,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Where the cell goes in the phone card. Other cells show as "label: value". */
    card?: 'title' | 'status' | 'line' | 'actions' | 'hide';
    className?: string;
  }
}

interface Props<T> {
  /** Names the table for screen readers. */
  label: string;
  data: T[];
  columns: ColumnDef<T>[];
  getRowId: (row: T) => string;
  empty: ReactNode;
  pageSize?: number;
  page?: number;
  onPageChange?: (page: number) => void;
  /** For "Showing 1–5 of 8 schools". */
  noun?: string;
  selectedId?: string;
  className?: string;
}

/**
 * Calls a header or cell function directly. flexRender would mount it as a component, and because
 * the pages define columns inline, every render would replace the buttons and lose their focus.
 */
function renderTemplate<C extends object>(template: ColumnDefTemplate<C> | undefined, context: C) {
  return typeof template === 'function' ? (template(context) as ReactNode) : template;
}

/** Table on tablets and desktops, cards on phones. The page number is owned by the parent (URL). */
export function DataTable<T>({
  label,
  data,
  columns,
  getRowId,
  empty,
  pageSize = 10,
  page = 1,
  onPageChange,
  noun = 'rows',
  selectedId,
  className,
}: Props<T>) {
  const phone = useIsPhone();
  const [sorting, setSorting] = useState<SortingState>([]);
  const paged = Boolean(onPageChange) && data.length > pageSize;
  const pageCount = Math.max(1, Math.ceil(data.length / pageSize));
  const current = Math.min(Math.max(1, page || 1), pageCount);

  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: {
      sorting,
      pagination: paged
        ? { pageIndex: current - 1, pageSize }
        : { pageIndex: 0, pageSize: Math.max(1, data.length) },
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });

  if (data.length === 0) return <>{typeof empty === 'string' ? <EmptyState message={empty} /> : empty}</>;

  const rows = table.getRowModel().rows;
  const footer = paged && (
    <nav
      aria-label={`${label} pages`}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted',
        phone ? 'pt-3' : 'border-t border-line px-4 py-3',
      )}
    >
      <span role="status">
        Showing {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, data.length)} of{' '}
        {formatNumber(data.length)} {noun}
      </span>
      <span className="flex items-center gap-3.5">
        <Button
          variant="secondary"
          size="sm"
          className="h-[34px] px-4"
          disabled={current === 1}
          onClick={() => onPageChange?.(current - 1)}
        >
          Previous
        </Button>
        <span>
          Page {current} of {pageCount}
        </span>
        <Button
          variant="secondary"
          size="sm"
          className="h-[34px] px-4"
          disabled={current === pageCount}
          onClick={() => onPageChange?.(current + 1)}
        >
          Next
        </Button>
      </span>
    </nav>
  );

  if (phone) {
    return (
      <div className={className}>
        <ul aria-label={label} className="space-y-2.5">
          {rows.map((row) => {
            const cells = row.getVisibleCells();
            const slot = (name: string) => cells.filter((c) => c.column.columnDef.meta?.card === name);
            const rest = cells.filter((c) => !c.column.columnDef.meta?.card);
            const render = (c: (typeof cells)[number]) => (
              <div key={c.id} className="min-w-0">
                {renderTemplate(c.column.columnDef.cell, c.getContext())}
              </div>
            );
            return (
              <li key={row.id} className={cn('card p-3.5', row.id === selectedId && 'border-primary')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">{slot('title').map(render)}</div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    {slot('status').map(render)}
                  </div>
                </div>
                {slot('line').length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted">
                    {slot('line').map(render)}
                  </div>
                )}
                {rest.length > 0 && (
                  <dl className="mt-2.5 space-y-1.5 text-[13px]">
                    {rest.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 text-muted">{c.column.columnDef.header as string}</dt>
                        <dd className="min-w-0 text-right">
                          {renderTemplate(c.column.columnDef.cell, c.getContext())}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {slot('actions').length > 0 && (
                  <div className="mt-3 border-t border-line pt-3">{slot('actions').map(render)}</div>
                )}
              </li>
            );
          })}
        </ul>
        {footer}
      </div>
    );
  }

  return (
    <div className={cn('card overflow-hidden', className)}>
      <div
        className="overflow-x-auto focus-visible:-outline-offset-2"
        role="region"
        aria-label={label}
        // Wide tables scroll sideways inside the card, so the keyboard must reach this region.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <table className="w-full min-w-[680px] text-left">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-line bg-subtle">
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const text = renderTemplate(header.column.columnDef.header, header.getContext());
                  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        header.column.getCanSort()
                          ? sorted === 'asc'
                            ? 'ascending'
                            : sorted === 'desc'
                              ? 'descending'
                              : 'none'
                          : undefined
                      }
                      className="h-9 whitespace-nowrap px-3.5 text-xs font-semibold uppercase tracking-wide text-muted"
                    >
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="group inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink"
                          onClick={() => {
                            header.column.toggleSorting();
                            if (current !== 1) onPageChange?.(1);
                          }}
                        >
                          {text}
                          <Icon
                            className={cn(
                              'size-3',
                              !sorted && 'opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60',
                            )}
                            aria-hidden
                          />
                        </button>
                      ) : (
                        text
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  'border-b border-line last:border-0',
                  row.id === selectedId && 'bg-info-soft/60',
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={cn('px-3.5 py-3', cell.column.columnDef.meta?.className)}>
                    {renderTemplate(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

/** Two-line cell: a strong first line and a muted second one. */
export function TitleCell({
  title,
  detail,
  leading,
}: {
  title: ReactNode;
  detail?: ReactNode;
  leading?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      {leading}
      <div className="min-w-0 leading-snug">
        <div className="font-semibold">{title}</div>
        {detail && <div className="break-words text-xs text-muted">{detail}</div>}
      </div>
    </div>
  );
}

/** Text button used for names that open a drawer. */
export function NameButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className="touch text-left font-semibold text-primary hover:underline"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
