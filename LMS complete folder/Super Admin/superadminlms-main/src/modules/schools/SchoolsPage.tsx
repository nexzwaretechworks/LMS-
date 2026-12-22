import type { ColumnDef } from '@tanstack/react-table';
import { Eye, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, PageHeader } from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect, SearchInput } from '@/components/forms/Filters';
import { ChoiceChips } from '@/components/forms/ToggleChips';
import { DataTable, TitleCell } from '@/components/tables/DataTable';
import { RowMenu } from '@/components/tables/RowMenu';
import { LinkButton } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import { listBoards } from '@/modules/curriculum/service';
import { AdminPermissionsTab, SchoolAdminsTab } from '@/modules/school-admins/SchoolAdminsTab';
import type { SchoolView } from '@/types';
import { formatNumber, plural } from '@/utils/format';
import { listSchoolAdmins, listSchools } from './service';
import { useSchoolActions } from './useSchoolActions';

const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'expiring', label: 'Expiring' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'setup', label: 'Setup' },
  { value: 'expired', label: 'Expired' },
];
const TAB_LABELS: Record<string, string> = {
  all: 'All Schools',
  admins: 'School Admins',
  'admin-permissions': 'Admin Permissions',
};

const SORTS: Record<string, (a: SchoolView, b: SchoolView) => number> = {
  newest: (a, b) => b.id.localeCompare(a.id),
  name: (a, b) => a.name.localeCompare(b.name),
  students: (a, b) => b.studentCount - a.studentCount,
};

export function SchoolsPage() {
  const [state, setState] = useUrlState({
    tab: 'all',
    q: '',
    board: '',
    status: '',
    sort: 'newest',
    page: '1',
    school: '',
    admin: '',
  });
  const tab = TAB_LABELS[state.tab] ? state.tab : 'all';
  usePage('School Management', [{ label: 'School Management', to: '/schools' }, { label: TAB_LABELS[tab] }]);
  const schools = useQuery('schools', listSchools);
  const admins = useQuery('school-admins', listSchoolAdmins);

  return (
    <>
      <PageHeader
        title="School Management"
        subtitle="Onboard schools, manage their admins, packages and status."
        actions={
          <LinkButton to="/schools/new">
            <Plus className="size-4" aria-hidden /> Add School
          </LinkButton>
        }
      />
      <Tabs
        label="School Management"
        value={tab}
        onChange={(v) => setState({ tab: v, q: '', board: '', status: '', sort: '', school: '', admin: '' })}
        items={[
          { value: 'all', label: TAB_LABELS.all, count: schools.data?.length },
          { value: 'admins', label: TAB_LABELS.admins, count: admins.data?.length },
          { value: 'admin-permissions', label: TAB_LABELS['admin-permissions'] },
        ]}
      >
        {tab === 'admins' ? (
          <SchoolAdminsTab filters={state} set={setState} />
        ) : tab === 'admin-permissions' ? (
          <AdminPermissionsTab filters={state} set={setState} />
        ) : (
          <QueryView query={schools} what="schools">
            {(data) => <AllSchools data={data} state={state} setState={setState} />}
          </QueryView>
        )}
      </Tabs>
    </>
  );
}

type SetState = ReturnType<
  typeof useUrlState<Record<'tab' | 'q' | 'board' | 'status' | 'sort' | 'page' | 'school' | 'admin', string>>
>[1];

function AllSchools({
  data,
  state,
  setState,
}: {
  data: SchoolView[];
  state: Record<'q' | 'board' | 'status' | 'sort' | 'page', string>;
  setState: SetState;
}) {
  const phone = useIsPhone();
  const { menuFor, dialogs } = useSchoolActions();
  const boards = useQuery('boards', listBoards);

  const rows = useMemo(() => {
    const q = state.q.trim().toLowerCase();
    return data
      .filter(
        (s) =>
          (!q || [s.name, s.id, s.city].some((v) => v.toLowerCase().includes(q))) &&
          (!state.board || s.boardId === state.board) &&
          (!state.status || s.status === state.status),
      )
      .sort(SORTS[state.sort] ?? SORTS.newest);
  }, [data, state.q, state.board, state.status, state.sort]);

  const columns: ColumnDef<SchoolView>[] = [
    {
      header: 'School',
      id: 'school',
      enableSorting: false,
      meta: { card: 'title' },
      cell: ({ row: { original: s } }) => (
        <TitleCell
          leading={<Avatar name={s.name} />}
          title={
            <Link to={`/schools/${s.id}`} className="hover:text-primary hover:underline">
              {s.name}
            </Link>
          }
          detail={s.city}
        />
      ),
    },
    {
      header: 'School ID',
      id: 'id',
      enableSorting: false,
      meta: { card: 'line' },
      cell: ({ row }) => <span className="id">{row.original.id}</span>,
    },
    {
      header: 'Board',
      id: 'board',
      enableSorting: false,
      meta: { card: 'line', className: 'whitespace-nowrap' },
      cell: ({ row }) => row.original.boardName,
    },
    {
      header: 'Students',
      id: 'students',
      enableSorting: false,
      meta: { card: 'line' },
      cell: ({ row }) =>
        phone ? plural(row.original.studentCount, 'student') : formatNumber(row.original.studentCount),
    },
    {
      header: 'Status',
      id: 'status',
      enableSorting: false,
      meta: { card: 'status' },
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
    {
      header: 'Actions',
      id: 'actions',
      enableSorting: false,
      meta: { card: 'actions' },
      cell: ({ row: { original: s } }) => (
        <div className="flex justify-end gap-1.5 md:justify-start">
          <LinkButton variant="secondary" size="icon" to={`/schools/${s.id}`} aria-label={`View ${s.name}`}>
            <Eye className="size-4" aria-hidden />
          </LinkButton>
          <RowMenu name={s.name} actions={menuFor(s)} />
        </div>
      ),
    },
  ];

  return (
    <>
      <FilterBar>
        <SearchInput
          value={state.q}
          placeholder="Search by name, ID or city"
          onChange={(q) => setState({ q }, { replace: true })}
        />
        <FilterSelect
          label="Board"
          all="All boards"
          value={state.board}
          onChange={(board) => setState({ board })}
          options={(boards.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
        />
        {!phone && (
          <FilterSelect
            label="Status"
            all="All statuses"
            value={state.status}
            onChange={(status) => setState({ status })}
            options={STATUSES}
          />
        )}
        <FilterSelect
          label="Sort"
          value={state.sort}
          onChange={(sort) => setState({ sort })}
          options={[
            { value: 'newest', label: 'Newest first' },
            { value: 'name', label: 'Name A to Z' },
            { value: 'students', label: 'Most students' },
          ]}
        />
      </FilterBar>
      {phone && (
        <div className="mb-4">
          <ChoiceChips
            label="Status"
            value={state.status}
            onChange={(status) => setState({ status })}
            options={[{ value: '', label: 'All' }, ...STATUSES]}
          />
        </div>
      )}
      <DataTable
        label="Schools"
        noun="schools"
        data={rows}
        columns={columns}
        getRowId={(s) => s.id}
        pageSize={5}
        page={Number(state.page)}
        onPageChange={(page) => setState({ page: String(page) })}
        empty={
          <EmptyState
            message="No schools match these filters."
            action={{ label: 'Clear filters', onClick: () => setState({ q: '', board: '', status: '' }) }}
          />
        }
      />
      {dialogs}
    </>
  );
}
