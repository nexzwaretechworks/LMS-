import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, QueryView } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect, SearchInput } from '@/components/forms/Filters';
import { DataTable, NameButton, TitleCell } from '@/components/tables/DataTable';
import { PermissionMatrix } from '@/components/tables/PermissionMatrix';
import { RowMenu } from '@/components/tables/RowMenu';
import { Button } from '@/components/ui/button';
import { countGranted } from '@/config/permissions';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { useAccountActions } from '@/modules/users/useAccountActions';
import type { SchoolAdminView } from '@/types';
import { relativeTime } from '@/utils/dates';
import { AdminFormModal } from './AdminFormModal';
import { ADMIN_PERMISSIONS } from './permissions';
import { SchoolAdminDrawer } from './SchoolAdminDrawer';
import { listSchoolAdmins, updateAdminPermissions } from './service';

export const ADMIN_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'suspended', label: 'Suspended' },
];

export interface AdminFilters {
  q: string;
  school: string;
  status: string;
  page: string;
  /** Admin ID of the open drawer, or "new" for the add form. */
  admin: string;
}

type SetFilters = (changes: Partial<AdminFilters>, options?: { replace?: boolean }) => void;

function useFiltered(data: SchoolAdminView[] | undefined, f: AdminFilters) {
  return useMemo(() => {
    const text = f.q.trim().toLowerCase();
    return (data ?? []).filter(
      (a) =>
        (!text || [a.name, a.id, a.email, a.schoolName].some((v) => v.toLowerCase().includes(text))) &&
        (!f.school || a.schoolId === f.school) &&
        (!f.status || a.status === f.status),
    );
  }, [data, f.q, f.school, f.status]);
}

function Filters({
  data,
  filters,
  set,
}: {
  data: SchoolAdminView[];
  filters: AdminFilters;
  set: SetFilters;
}) {
  const schools = [...new Map(data.map((a) => [a.schoolId, a.schoolName])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([value, label]) => ({ value, label }));
  return (
    <FilterBar>
      <SearchInput
        value={filters.q}
        placeholder="Search by admin, ID or school"
        onChange={(q) => set({ q }, { replace: true })}
      />
      <FilterSelect
        label="School"
        all="All schools"
        value={filters.school}
        onChange={(school) => set({ school })}
        options={schools}
      />
      <FilterSelect
        label="Status"
        all="All statuses"
        value={filters.status}
        onChange={(status) => set({ status })}
        options={ADMIN_STATUSES}
      />
    </FilterBar>
  );
}

const noMatch = (set: SetFilters) => (
  <EmptyState
    message="No School Admins match these filters."
    action={{ label: 'Clear filters', onClick: () => set({ q: '', school: '', status: '' }) }}
  />
);

/** School Management › School Admins: every admin account across all schools. */
export function SchoolAdminsTab({ filters, set }: { filters: AdminFilters; set: SetFilters }) {
  const query = useQuery('school-admins', listSchoolAdmins);
  const rows = useFiltered(query.data, filters);
  const { actionsFor, dialogs } = useAccountActions();
  const [editing, setEditing] = useState<SchoolAdminView | null>(null);
  const open = (id: string) => set({ admin: id });

  const columns: ColumnDef<SchoolAdminView>[] = [
    {
      header: 'Admin',
      accessorKey: 'name',
      meta: { card: 'title' },
      cell: ({ row: { original: a } }) => (
        <TitleCell title={<NameButton onClick={() => open(a.id)}>{a.name}</NameButton>} detail={a.email} />
      ),
    },
    {
      header: 'Admin ID',
      accessorKey: 'id',
      meta: { card: 'line' },
      cell: ({ row }) => <span className="id">{row.original.id}</span>,
    },
    {
      header: 'School',
      accessorKey: 'schoolName',
      meta: { card: 'line' },
      cell: ({ row: { original: a } }) => (
        <Link to={`/schools/${a.schoolId}?tab=admins`} className="hover:text-primary hover:underline">
          {a.schoolName}
        </Link>
      ),
    },
    {
      header: 'Permissions',
      id: 'permissions',
      accessorFn: (a) => countGranted(ADMIN_PERMISSIONS, a.permissions),
      meta: { card: 'line', className: 'whitespace-nowrap' },
      cell: ({ getValue }) => `${getValue<number>()} of ${ADMIN_PERMISSIONS.length}`,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      meta: { card: 'status' },
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
    {
      header: 'Last active',
      id: 'lastActive',
      accessorFn: (a) => a.lastActive ?? '',
      meta: { className: 'whitespace-nowrap text-muted' },
      cell: ({ row }) => relativeTime(row.original.lastActive),
    },
    {
      header: 'Actions',
      id: 'actions',
      enableSorting: false,
      meta: { card: 'actions' },
      cell: ({ row: { original: a } }) => (
        <div className="flex justify-end gap-1.5 md:justify-start">
          <Button
            variant="secondary"
            size="sm"
            className="h-[34px]"
            aria-label={`Manage ${a.name}`}
            onClick={() => open(a.id)}
          >
            Manage
          </Button>
          <RowMenu
            name={a.name}
            actions={[
              { label: 'Edit details', onSelect: () => setEditing(a) },
              ...actionsFor({ role: 'school_admin', ...a }),
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          Every School Admin account. Assign each to its school and choose what they can manage.
        </p>
        <Button onClick={() => set({ admin: 'new' })}>
          <Plus className="size-4" aria-hidden /> Add School Admin
        </Button>
      </div>
      <QueryView query={query} what="School Admins">
        {(data) => (
          <>
            <Filters data={data} filters={filters} set={set} />
            <DataTable
              label="School Admins"
              noun="admins"
              data={rows}
              columns={columns}
              getRowId={(a) => a.id}
              page={Number(filters.page)}
              onPageChange={(p) => set({ page: String(p) })}
              empty={noMatch(set)}
            />
          </>
        )}
      </QueryView>
      {dialogs}
      {filters.admin === 'new' && (
        <AdminFormModal schoolId={filters.school || undefined} onClose={() => set({ admin: '' })} />
      )}
      {filters.admin && filters.admin !== 'new' && (
        <SchoolAdminDrawer
          key={filters.admin}
          id={filters.admin}
          onClose={() => set({ admin: '' })}
          onEdit={setEditing}
        />
      )}
      {editing && <AdminFormModal admin={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

/** School Management › Admin permissions: every admin against every permission. */
export function AdminPermissionsTab({ filters, set }: { filters: AdminFilters; set: SetFilters }) {
  const query = useQuery('school-admins', listSchoolAdmins);
  const rows = useFiltered(query.data, filters);
  const save = useMutation(updateAdminPermissions, { success: (a) => `Permissions for ${a.name} saved` });
  return (
    <QueryView query={query} what="School Admins">
      {(data) => (
        <>
          <Filters data={data} filters={filters} set={set} />
          <p className="mb-4 text-muted">
            Each box saves at once, in demo data only. The School Admin portal does not check these
            permissions yet.
          </p>
          <PermissionMatrix
            label="School Admin permissions"
            rows={rows}
            defs={ADMIN_PERMISSIONS}
            permissionsOf={(a) => a.permissions}
            detailOf={(a) => a.schoolName}
            pending={save.pending}
            onToggle={(a, next) => save.run(a.id, next)}
            empty={noMatch(set)}
          />
        </>
      )}
    </QueryView>
  );
}
