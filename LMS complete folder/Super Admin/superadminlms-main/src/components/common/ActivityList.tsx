import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/tables/DataTable';
import type { ActivityEntry } from '@/types';
import { formatDateTime } from '@/utils/dates';

const columns: ColumnDef<ActivityEntry>[] = [
  {
    header: 'Activity',
    accessorKey: 'text',
    meta: { card: 'title' },
    cell: ({ row }) => <span className="font-medium">{row.original.text}</span>,
  },
  { header: 'By', accessorKey: 'actorName', meta: { card: 'line', className: 'whitespace-nowrap' } },
  { header: 'Module', accessorKey: 'module', meta: { card: 'line', className: 'whitespace-nowrap' } },
  {
    header: 'When',
    accessorKey: 'at',
    meta: { card: 'line', className: 'whitespace-nowrap text-muted' },
    cell: ({ row }) => formatDateTime(row.original.at),
  },
];

export function ActivityList({
  entries,
  empty,
  page,
  onPageChange,
}: {
  entries: ActivityEntry[];
  empty: string;
  page?: number;
  onPageChange?: (page: number) => void;
}) {
  return (
    <DataTable
      label="Activity log"
      noun="entries"
      data={entries}
      columns={columns}
      getRowId={(a) => a.id}
      empty={empty}
      page={page}
      onPageChange={onPageChange}
    />
  );
}
