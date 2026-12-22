import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { ActivityList } from '@/components/common/ActivityList';
import { DetailRows, Note, PageHeader } from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { SearchInput } from '@/components/forms/Filters';
import { DataTable, NameButton, TitleCell } from '@/components/tables/DataTable';
import { Button, LinkButton } from '@/components/ui/button';
import { ConfirmDialog, Drawer } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import { setAccountStatus } from '@/services/accounts';
import { useAuth } from '@/store/auth';
import type { Role, UserRecord, UsersData } from '@/types';
import { relativeTime } from '@/utils/dates';
import { plural, ROLE_LABELS } from '@/utils/format';
import { ResetPasswordDialog } from './ResetPasswordDialog';
import { getUsers, listActivity } from './service';

const ROLE_TABS: { value: Role; label: string }[] = [
  { value: 'super_admin', label: 'Super Admins' },
  { value: 'school_admin', label: 'School Admins' },
  { value: 'creator', label: 'Creators' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'student', label: 'Students' },
  { value: 'parent', label: 'Parents' },
];

export function UsersPage() {
  usePage('User Management');
  const users = useQuery('users', getUsers);
  const [state, setState] = useUrlState({ tab: 'super_admin', q: '', page: '1', user: '' });
  const tab =
    state.tab === 'activity' || ROLE_TABS.some((t) => t.value === state.tab) ? state.tab : 'super_admin';
  const q = state.q.trim().toLowerCase();
  const matches = (users.data?.users ?? []).filter(
    (u) => !q || [u.name, u.id, u.email, u.scope].some((v) => v.toLowerCase().includes(q)),
  );
  const selected = users.data?.users.find((u) => u.role === tab && u.id === state.user);

  return (
    <>
      <PageHeader
        title="User Management"
        subtitle="Everyone on the platform by role. Account forms are shared with Schools and Creators, not duplicated here."
        actions={
          <SearchInput
            className="w-[300px] max-w-full"
            value={state.q}
            placeholder={tab === 'activity' ? 'Search activity' : 'Search name, ID or email'}
            onChange={(v) => setState({ q: v }, { replace: true })}
          />
        }
      />
      <Tabs
        label="Roles"
        value={tab}
        onChange={(v) => setState({ tab: v, user: '' })}
        items={[
          ...ROLE_TABS.map((t) => ({
            ...t,
            count: users.data && matches.filter((u) => u.role === t.value).length,
          })),
          { value: 'activity', label: 'Activity log' },
        ]}
      >
        {tab === 'activity' ? (
          <Activity q={q} page={Number(state.page)} onPage={(p) => setState({ page: String(p) })} />
        ) : (
          <QueryView query={users} what="users">
            {(data) => (
              <RoleTable
                role={tab as Role}
                data={data}
                rows={matches.filter((u) => u.role === tab)}
                page={Number(state.page)}
                onPage={(p) => setState({ page: String(p) })}
                onOpen={(id) => setState({ user: id, page: state.page })}
                onClear={() => setState({ q: '' })}
              />
            )}
          </QueryView>
        )}
      </Tabs>
      {selected && <UserDrawer user={selected} onClose={() => setState({ user: '', page: state.page })} />}
    </>
  );
}

function Activity({ q, page, onPage }: { q: string; page: number; onPage: (p: number) => void }) {
  const query = useQuery('activity', listActivity);
  return (
    <QueryView query={query} what="the activity log">
      {(data) => (
        <ActivityList
          entries={data.filter(
            (a) => !q || [a.text, a.actorName, a.module].some((v) => v.toLowerCase().includes(q)),
          )}
          empty="No activity matches this search."
          page={page}
          onPageChange={onPage}
        />
      )}
    </QueryView>
  );
}

function RoleTable({
  role,
  data,
  rows,
  page,
  onPage,
  onOpen,
  onClear,
}: {
  role: Role;
  data: UsersData;
  rows: UserRecord[];
  page: number;
  onPage: (p: number) => void;
  onOpen: (id: string) => void;
  onClear: () => void;
}) {
  const columns: ColumnDef<UserRecord>[] = [
    {
      header: 'User',
      accessorKey: 'name',
      meta: { card: 'title' },
      cell: ({ row: { original: u } }) => (
        <TitleCell title={<NameButton onClick={() => onOpen(u.id)}>{u.name}</NameButton>} detail={u.email} />
      ),
    },
    // A parent's ID is their email, which the first column already shows.
    ...(role === 'parent'
      ? []
      : [
          {
            header: 'ID',
            accessorKey: 'id',
            meta: { card: 'line' as const },
            cell: ({ row }: { row: { original: UserRecord } }) => (
              <span className="id">{row.original.id}</span>
            ),
          },
        ]),
    { header: 'School or scope', accessorKey: 'scope', meta: { card: 'line' } },
    {
      header: 'Status',
      accessorKey: 'status',
      meta: { card: 'status' },
      cell: ({ row }) => <StatusChip status={row.original.status} />,
    },
    {
      header: 'Last active',
      id: 'lastActive',
      accessorFn: (u) => u.lastActive ?? '',
      meta: { className: 'whitespace-nowrap text-muted' },
      cell: ({ row }) => relativeTime(row.original.lastActive),
    },
  ];
  const reported =
    role === 'teacher' ? data.reported.teachers : role === 'student' ? data.reported.students : 0;
  const held = data.users.filter((u) => u.role === role).length;
  return (
    <>
      {reported > held && (
        <Note className="mb-4 w-fit">
          Schools report {plural(reported, role)}. The demo holds {held} sample records of them.
        </Note>
      )}
      <DataTable
        key={role}
        label={ROLE_TABS.find((t) => t.value === role)!.label}
        noun="users"
        data={rows}
        columns={columns}
        getRowId={(u) => u.id}
        page={page}
        onPageChange={onPage}
        empty={
          <EmptyState
            message="No users match this search."
            action={{ label: 'Clear search', onClick: onClear }}
          />
        }
      />
    </>
  );
}

function UserDrawer({ user, onClose }: { user: UserRecord; onClose: () => void }) {
  const me = useAuth((s) => s.session?.user.id);
  const { creatorLabel } = usePolicies();
  const [dialog, setDialog] = useState<'reset' | 'status' | null>(null);
  const suspended = user.status === 'suspended';
  const verb = suspended ? 'Activate' : 'Deactivate';
  const save = useMutation(setAccountStatus, {
    success: `${user.name} ${suspended ? 'activated' : 'deactivated'}`,
    onSuccess: () => setDialog(null),
  });
  const blocked = user.id === me ? 'You cannot deactivate your own account.' : user.blockedReason;
  const rows = useMemo(
    (): [string, string][] => [
      ...(user.email ? [['Email', user.email] as [string, string]] : []),
      ['Scope', user.scope],
      ['Last active', relativeTime(user.lastActive)],
    ],
    [user],
  );
  return (
    <Drawer
      width={460}
      title={user.name}
      subtitle={`${user.role === 'creator' ? creatorLabel : ROLE_LABELS[user.role]} · ${user.id}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          {user.manage && (
            <LinkButton variant="secondary" to={user.manage.to}>
              {user.manage.label}
            </LinkButton>
          )}
          <Button variant="secondary" onClick={() => setDialog('reset')}>
            Send password reset (simulated)
          </Button>
          <Button
            variant={suspended ? 'primary' : 'destructive'}
            disabledReason={blocked}
            onClick={() => setDialog('status')}
          >
            {verb}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <StatusChip status={user.status} />
        <DetailRows rows={rows} stacked />
        <Note>Role labels here are display only. Real access control is enforced by the backend later.</Note>
        {user.role === 'parent' && (
          <Note>
            Parents register themselves and link a child through guardian verification. IDs alone never grant
            access.
          </Note>
        )}
      </div>
      {dialog === 'reset' && (
        <ResetPasswordDialog
          target={{ role: user.role, id: user.id, name: user.name }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'status' && (
        <ConfirmDialog
          title={`${verb} ${user.name}?`}
          description={
            suspended
              ? 'They can sign in again.'
              : 'They cannot sign in until you activate the account. Their data is kept.'
          }
          confirmLabel={`${verb} account`}
          destructive={!suspended}
          loading={save.pending}
          onConfirm={() => save.run(user.role, user.id, suspended ? 'active' : 'suspended')}
          onClose={() => setDialog(null)}
        />
      )}
    </Drawer>
  );
}
