import type { ColumnDef } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import type { PermissionDef } from '@/config/permissions';
import { Checkbox } from '@/components/ui/controls';
import { DataTable, TitleCell } from './DataTable';

/** Accounts down the side, permissions across the top. Each box saves on its own. */
export function PermissionMatrix<K extends string, T extends { id: string; name: string }>({
  label,
  rows,
  defs,
  permissionsOf,
  detailOf,
  onToggle,
  pending,
  blockedReason,
  empty,
}: {
  label: string;
  rows: T[];
  defs: PermissionDef<K>[];
  permissionsOf: (row: T) => Record<K, boolean>;
  detailOf: (row: T) => ReactNode;
  onToggle: (row: T, next: Record<K, boolean>) => void;
  pending: boolean;
  /** A reason means the box cannot be ticked (it can still be cleared). */
  blockedReason?: (key: K) => string | undefined;
  empty: ReactNode;
}) {
  const columns: ColumnDef<T>[] = [
    {
      header: 'Account',
      id: 'name',
      enableSorting: false,
      meta: { card: 'title', className: 'bg-subtle' },
      cell: ({ row: { original: r } }) => <TitleCell title={r.name} detail={detailOf(r)} />,
    },
    ...defs.map((p): ColumnDef<T> => ({
      header: p.short,
      id: p.key,
      enableSorting: false,
      cell: ({ row: { original: r } }) => {
        const value = permissionsOf(r);
        const blocked = Boolean(blockedReason?.(p.key)) && !value[p.key];
        return (
          <label
            className="touch-sq relative inline-flex cursor-pointer items-center justify-center p-1"
            title={blocked ? blockedReason?.(p.key) : undefined}
          >
            <span className="sr-only">
              {p.short} for {r.name}
            </span>
            <Checkbox
              checked={value[p.key]}
              disabled={pending || blocked}
              onChange={(e) => onToggle(r, { ...value, [p.key]: e.target.checked })}
            />
          </label>
        );
      },
    })),
  ];
  return <DataTable label={label} data={rows} columns={columns} getRowId={(r) => r.id} empty={empty} />;
}
