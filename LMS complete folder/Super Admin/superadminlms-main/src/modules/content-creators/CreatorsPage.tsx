import type { ColumnDef } from '@tanstack/react-table';
import { getSchoolLevel } from '@als/content';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ActivityList } from '@/components/common/ActivityList';
import { Avatar, Note, PageHeader } from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect, SearchInput } from '@/components/forms/Filters';
import { ChoiceChips } from '@/components/forms/ToggleChips';
import { DataTable, TitleCell } from '@/components/tables/DataTable';
import { PermissionMatrix } from '@/components/tables/PermissionMatrix';
import { LinkButton } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import { listActivity } from '@/modules/users/service';
import type { CreatorView, SchoolLevelId } from '@/types';
import { allocationLabel, formatNumber } from '@/utils/format';
import { CreatorDrawer } from './CreatorDrawer';
import { LEVEL_OPTIONS, levelsLabel } from './levels';
import { APPROVAL_REQUIRED, CONTENT_TYPES, PERMISSIONS, WORKFLOW } from './permissions';
import { listCreators, updatePermissions } from './service';

const TABS = {
  all: 'All Creators',
  permissions: 'Permissions',
  content: 'Content tracking',
  activity: 'Activity',
} as const;
type Tab = keyof typeof TABS;

const DEFAULTS = {
  tab: 'all',
  q: '',
  status: '',
  level: '',
  board: '',
  group: WORKFLOW,
  kind: '',
  page: '1',
};
type State = typeof DEFAULTS;
type SetState = ReturnType<typeof useUrlState<State>>[1];

export function CreatorsPage() {
  const { creatorId } = useParams();
  const { creatorLabel } = usePolicies();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [state, setState] = useUrlState(DEFAULTS);
  const tab: Tab = state.tab in TABS ? (state.tab as Tab) : 'all';
  const title = `${creatorLabel}s`;
  usePage(title, [{ label: title, to: '/creators' }, { label: TABS[tab] }]);
  const query = useQuery('creators', listCreators);

  return (
    <>
      <PageHeader
        title={title}
        subtitle="Writers who author courses for the boards, levels, classes and subjects you allocate."
        actions={
          <LinkButton to="/creators/new">
            <Plus className="size-4" aria-hidden /> Add Creator
          </LinkButton>
        }
      />
      <Tabs
        label={title}
        value={tab}
        onChange={(v) => setState({ tab: v, q: '', status: '', level: '', board: '', kind: '' })}
        items={(Object.keys(TABS) as Tab[]).map((value) => ({
          value,
          label: TABS[value],
          ...(value === 'all' && { count: query.data?.length }),
        }))}
      >
        <QueryView query={query} what="creators">
          {(data) =>
            tab === 'permissions' ? (
              <Permissions creators={data} state={state} setState={setState} />
            ) : tab === 'content' ? (
              <ContentTracking creators={data} state={state} setState={setState} search={search} />
            ) : tab === 'activity' ? (
              <CreatorActivity creators={data} state={state} setState={setState} />
            ) : (
              <CreatorList data={data} state={state} setState={setState} search={search} />
            )
          }
        </QueryView>
      </Tabs>
      {creatorId && (
        <CreatorDrawer
          key={creatorId}
          id={creatorId}
          onClose={() => navigate({ pathname: '/creators', search })}
        />
      )}
    </>
  );
}

function useFiltered(data: CreatorView[], state: State) {
  return useMemo(() => {
    const q = state.q.trim().toLowerCase();
    return data.filter(
      (c) =>
        (!q || [c.name, c.id, c.email].some((v) => v.toLowerCase().includes(q))) &&
        (!state.status || c.status === state.status) &&
        (!state.level || c.levels.includes(state.level as SchoolLevelId)) &&
        (!state.board || c.allocation.boardId === state.board),
    );
  }, [data, state.q, state.status, state.level, state.board]);
}

function CreatorFilters({
  data,
  state,
  setState,
}: {
  data: CreatorView[];
  state: State;
  setState: SetState;
}) {
  const boards = [...new Map(data.map((c) => [c.allocation.boardId, c.boardName])).entries()].map(
    ([value, label]) => ({ value, label }),
  );
  return (
    <FilterBar>
      <SearchInput
        value={state.q}
        placeholder="Search by name or ID"
        onChange={(v) => setState({ q: v }, { replace: true })}
      />
      <FilterSelect
        label="Status"
        all="All statuses"
        value={state.status}
        onChange={(status) => setState({ status })}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'invited', label: 'Invited' },
          { value: 'suspended', label: 'Suspended' },
        ]}
      />
      <FilterSelect
        label="School level"
        all="All levels"
        value={state.level}
        onChange={(level) => setState({ level })}
        options={LEVEL_OPTIONS}
      />
      <FilterSelect
        label="Board"
        all="All boards"
        value={state.board}
        onChange={(board) => setState({ board })}
        options={boards}
      />
    </FilterBar>
  );
}

const noMatch = (setState: SetState) => (
  <EmptyState
    message="No creators match these filters."
    action={{ label: 'Clear filters', onClick: () => setState({ q: '', status: '', level: '', board: '' }) }}
  />
);

const LevelChips = ({ levels }: { levels: SchoolLevelId[] }) =>
  levels.length ? (
    <span className="flex flex-wrap gap-1">
      {levels.map((l) => (
        <Chip key={l} tone="info">
          {getSchoolLevel(l).label}
        </Chip>
      ))}
    </span>
  ) : (
    <span className="text-muted">None</span>
  );

function CreatorList({
  data,
  state,
  setState,
  search,
}: {
  data: CreatorView[];
  state: State;
  setState: SetState;
  search: string;
}) {
  const rows = useFiltered(data, state);
  const columns = useMemo(
    (): ColumnDef<CreatorView>[] => [
      {
        header: 'Creator',
        accessorKey: 'name',
        meta: { card: 'title' },
        cell: ({ row: { original: c } }) => (
          <TitleCell leading={<Avatar name={c.name} round />} title={c.name} detail={c.email} />
        ),
      },
      {
        header: 'Creator ID',
        accessorKey: 'id',
        meta: { card: 'line' },
        cell: ({ row }) => <span className="id">{row.original.id}</span>,
      },
      {
        header: 'Levels',
        id: 'levels',
        accessorFn: (c) => levelsLabel(c.levels),
        meta: { card: 'line' },
        cell: ({ row }) => <LevelChips levels={row.original.levels} />,
      },
      {
        header: 'Allocation',
        id: 'allocation',
        accessorFn: (c) => allocationLabel(c.allocation, c.boardName),
        meta: { card: 'line' },
      },
      { header: 'Courses', accessorKey: 'courseCount' },
      {
        header: 'Status',
        accessorKey: 'status',
        meta: { card: 'status' },
        cell: ({ row }) => <StatusChip status={row.original.status} />,
      },
      {
        header: 'Actions',
        id: 'actions',
        enableSorting: false,
        meta: { card: 'actions' },
        cell: ({ row: { original: c } }) => (
          <LinkButton
            variant="secondary"
            size="sm"
            className="h-[34px] px-3 max-md:w-full"
            to={{ pathname: `/creators/${c.id}`, search }}
            preventScrollReset
            aria-label={`View ${c.name}`}
          >
            View
          </LinkButton>
        ),
      },
    ],
    [search],
  );
  return (
    <>
      <CreatorFilters data={data} state={state} setState={setState} />
      <DataTable
        label="Creators"
        noun="creators"
        data={rows}
        columns={columns}
        getRowId={(c) => c.id}
        page={Number(state.page)}
        onPageChange={(p) => setState({ page: String(p) })}
        empty={noMatch(setState)}
      />
    </>
  );
}

function Permissions({
  creators,
  state,
  setState,
}: {
  creators: CreatorView[];
  state: State;
  setState: SetState;
}) {
  const approvalRequired = usePolicies().publishing === 'approval_required';
  const rows = useFiltered(creators, state);
  const save = useMutation(updatePermissions, { success: (c) => `Permissions for ${c.name} saved` });
  const group = state.group === CONTENT_TYPES ? CONTENT_TYPES : WORKFLOW;
  return (
    <>
      <CreatorFilters data={creators} state={state} setState={setState} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <ChoiceChips
          label="Permission group"
          value={group}
          onChange={(v) => setState({ group: v })}
          options={[WORKFLOW, CONTENT_TYPES].map((g) => ({ value: g, label: g }))}
        />
      </div>
      <p className="mb-4 text-muted">
        Changes save instantly in demo data.{' '}
        {approvalRequired
          ? APPROVAL_REQUIRED
          : 'Publishing without review is off by default while the approval rule is unconfirmed.'}
      </p>
      <PermissionMatrix
        label="Creator permissions"
        rows={rows}
        defs={PERMISSIONS.filter((p) => p.group === group)}
        permissionsOf={(c) => c.permissions}
        detailOf={(c) => c.id}
        pending={save.pending}
        blockedReason={(key) => (key === 'publish' && approvalRequired ? APPROVAL_REQUIRED : undefined)}
        onToggle={(c, next) => save.run(c.id, next)}
        empty={creators.length ? noMatch(setState) : 'No creators yet.'}
      />
    </>
  );
}

function ContentTracking({
  creators,
  state,
  setState,
  search,
}: {
  creators: CreatorView[];
  state: State;
  setState: SetState;
  search: string;
}) {
  const rows = useFiltered(creators, state);
  const totals = rows.reduce(
    (t, c) => {
      for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += c.contentStats[k];
      return t;
    },
    { created: 0, edited: 0, draft: 0, submitted: 0, changesRequested: 0, published: 0 },
  );
  const stat = (key: keyof CreatorView['contentStats'], header: string): ColumnDef<CreatorView> => ({
    header,
    id: key,
    accessorFn: (c) => c.contentStats[key],
    cell: ({ getValue }) => formatNumber(getValue<number>()),
  });
  const columns: ColumnDef<CreatorView>[] = [
    {
      header: 'Creator',
      accessorKey: 'name',
      meta: { card: 'title' },
      cell: ({ row: { original: c } }) => (
        <TitleCell
          title={
            <Link
              className="hover:text-primary hover:underline"
              to={{ pathname: `/creators/${c.id}`, search }}
              preventScrollReset
            >
              {c.name}
            </Link>
          }
          detail={levelsLabel(c.levels)}
        />
      ),
    },
    stat('created', 'Created'),
    stat('edited', 'Edited'),
    stat('draft', 'Drafts'),
    stat('submitted', 'Submitted'),
    stat('changesRequested', 'Changes requested'),
    stat('published', 'Published'),
  ];
  return (
    <>
      <CreatorFilters data={creators} state={state} setState={setState} />
      <Note className="mb-4">
        Counted from the content library in this portal: {formatNumber(totals.created)} items,{' '}
        {formatNumber(totals.published)} published, {formatNumber(totals.submitted)} waiting for review.
        Edited means revised after the first version. The separately hosted Content Creator portal keeps its
        own data, so its drafts do not appear here until both use the ALS backend.
      </Note>
      <DataTable
        label="Content by creator"
        noun="creators"
        data={rows}
        columns={columns}
        getRowId={(c) => c.id}
        empty={noMatch(setState)}
      />
    </>
  );
}

const KINDS = [
  { value: 'account', label: 'Account and permission changes' },
  { value: 'content', label: 'Content work' },
];

function CreatorActivity({
  creators,
  state,
  setState,
}: {
  creators: CreatorView[];
  state: State;
  setState: SetState;
}) {
  const query = useQuery('activity', listActivity);
  const ids = useFiltered(creators, { ...state, q: '' }).map((c) => c.id);
  return (
    <QueryView query={query} what="the activity log">
      {(entries) => {
        const q = state.q.trim().toLowerCase();
        const rows = entries.filter(
          (a) =>
            a.creatorId &&
            ids.includes(a.creatorId) &&
            (!state.kind || (state.kind === 'account' ? a.account : !a.account)) &&
            (!q || [a.text, a.actorName].some((v) => v.toLowerCase().includes(q))),
        );
        return (
          <>
            <FilterBar>
              <SearchInput
                value={state.q}
                placeholder="Search activity"
                onChange={(v) => setState({ q: v }, { replace: true })}
              />
              <FilterSelect
                label="Kind"
                all="All activity"
                value={state.kind}
                onChange={(kind) => setState({ kind })}
                options={KINDS}
              />
              <FilterSelect
                label="School level"
                all="All levels"
                value={state.level}
                onChange={(level) => setState({ level })}
                options={LEVEL_OPTIONS}
              />
            </FilterBar>
            <ActivityList
              entries={rows}
              empty="No creator activity matches these filters."
              page={Number(state.page)}
              onPageChange={(p) => setState({ page: String(p) })}
            />
          </>
        );
      }}
    </QueryView>
  );
}
