import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, Plus, UserPlus } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarRows, ChartCard, ColumnChart } from '@/components/charts/charts';
import { KpiCard } from '@/components/common/display';
import { CardsSkeleton, EmptyState, QueryView, TableSkeleton } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { DataTable, TitleCell } from '@/components/tables/DataTable';
import { LinkButton } from '@/components/ui/button';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import { useAuth } from '@/store/auth';
import type { AccountSummary, DashboardData, DateRange, SchoolView } from '@/types';
import { cn } from '@/utils/cn';
import { relativeTime } from '@/utils/dates';
import { formatNumber, plural, RANGE_LABELS, rangePhrase, toOptions } from '@/utils/format';
import { getDashboard } from './service';

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  usePage('Dashboard');
  const user = useAuth((s) => s.session?.user);
  const [state, setState] = useUrlState({ range: '30d' });
  const range = (state.range in RANGE_LABELS ? state.range : '30d') as DateRange;
  const query = useQuery(`dashboard:${range}`, () => getDashboard(range), { keepPrevious: true });

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] leading-tight md:text-[26px]">
            {greeting()}, {user?.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-muted">Here is what is happening across ALS today.</p>
        </div>
        <div
          role="group"
          aria-label="Date range"
          className="flex w-full rounded-control border border-line bg-surface p-[3px] sm:w-auto"
        >
          {toOptions(RANGE_LABELS).map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={range === o.value}
              className={cn(
                'touch h-8 flex-1 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors duration-hover',
                range === o.value ? 'bg-primary text-white' : 'text-ink hover:bg-info-soft',
              )}
              onClick={() => setState({ range: o.value })}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2.5 md:flex">
        <LinkButton to="/schools/new">
          <Plus className="size-4" aria-hidden /> Add School
        </LinkButton>
        <LinkButton to="/creators/new" variant="secondary">
          Add Creator
        </LinkButton>
        <LinkButton to="/packages/new" variant="secondary">
          Create Package
        </LinkButton>
        <LinkButton to="/reports" variant="secondary">
          Reports
        </LinkButton>
      </div>
      <QueryView
        query={query}
        what="the dashboard"
        skeleton={
          <div className="space-y-5">
            <CardsSkeleton cards={8} className="grid-cols-2" />
            <TableSkeleton />
          </div>
        }
      >
        {(data) => <Overview data={data} range={range} />}
      </QueryView>
    </>
  );
}

function Overview({ data, range }: { data: DashboardData; range: DateRange }) {
  const columns = useMemo(
    (): ColumnDef<SchoolView>[] => [
      {
        header: 'School',
        accessorKey: 'name',
        meta: { card: 'title' },
        cell: ({ row: { original: s } }) => (
          <TitleCell
            title={
              <Link to={`/schools/${s.id}`} className="hover:text-primary hover:underline">
                {s.name}
              </Link>
            }
            detail={s.id}
          />
        ),
      },
      { header: 'Board', accessorKey: 'boardName', meta: { card: 'line', className: 'whitespace-nowrap' } },
      {
        header: 'Students',
        accessorKey: 'studentCount',
        cell: ({ row }) => formatNumber(row.original.studentCount),
      },
      {
        header: 'Status',
        accessorKey: 'status',
        meta: { card: 'status' },
        cell: ({ row }) => <StatusChip status={row.original.status} />,
      },
    ],
    [],
  );
  const link = 'text-[13px] font-semibold text-primary underline hover:no-underline';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {data.kpis.map(({ key, value, ...kpi }) => (
          <KpiCard key={key} value={formatNumber(value)} {...kpi} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="School growth" caption={data.growthCaption}>
          <ColumnChart data={data.growth} label={data.growthCaption} />
        </ChartCard>
        <ChartCard
          title="Content and engagement"
          caption={rangePhrase(range).replace(/^\w/, (c) => c.toUpperCase())}
        >
          <BarRows data={data.engagement} tone="navy" layout="stacked" />
        </ChartCard>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Recent schools"
          action={
            <Link to="/schools" className={link}>
              View all
            </Link>
          }
        >
          <DataTable
            label="Recent schools"
            data={data.recentSchools}
            columns={columns}
            getRowId={(s) => s.id}
            empty="No schools yet."
            className="md:rounded-none md:border-0 [&_table]:min-w-[440px]"
          />
        </Panel>
        <Panel
          padded
          title="Waiting for review"
          action={
            <Link to="/library?tab=review" className={link}>
              Open library
            </Link>
          }
        >
          {data.reviews.length === 0 ? (
            <EmptyState message="Nothing is waiting for review." />
          ) : (
            <ul className="space-y-3">
              {data.reviews.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/library?tab=review&item=${c.id}`}
                    className="flex items-center justify-between gap-3 rounded-control bg-subtle px-3 py-2.5 transition-colors duration-hover hover:bg-info-soft"
                  >
                    <TitleCell
                      title={c.title}
                      detail={`${c.subject} · Class ${c.classNo} · ${c.authorName}`}
                    />
                    <StatusChip status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Accounts data={data.accounts} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          padded
          title="Plans expiring soon"
          action={
            <Link to="/subscriptions?tab=expiring" className={link}>
              Manage
            </Link>
          }
        >
          {data.expiring.length === 0 ? (
            <EmptyState message="No plans end in the next 30 days." />
          ) : (
            <ul className="divide-y divide-line">
              {data.expiring.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <TitleCell
                    title={
                      <Link
                        to={`/schools/${s.schoolId}?tab=subscription`}
                        className="hover:text-primary hover:underline"
                      >
                        {s.schoolName}
                      </Link>
                    }
                    detail={`${s.packageNames.join(' + ')} · ${formatNumber(s.seatsUsed)} seats`}
                  />
                  {s.daysLeft < 0 ? (
                    <StatusChip status="expired" />
                  ) : (
                    <Chip tone="warning">{s.daysLeft === 0 ? 'Ends today' : plural(s.daysLeft, 'day')}</Chip>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          padded
          title="Recent activity"
          action={
            <Link to="/users?tab=activity" className={link}>
              View log
            </Link>
          }
        >
          <ul className="space-y-2.5">
            {data.activity.map((a) => (
              <ActivityRow key={a.id} text={a.text} detail={`${a.actorName} · ${relativeTime(a.at)}`} />
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function Accounts({ data }: { data: AccountSummary }) {
  const { schoolAdmins: a, creators: c } = data;
  const link = 'text-[13px] font-semibold text-primary underline hover:no-underline';
  const cards = [
    { key: 'admins', label: 'Total School Admins', value: a.total, delta: `${plural(a.invited, 'invitation')} open`, tone: 'neutral', to: '/schools?tab=admins' },
    { key: 'admins-active', label: 'Active School Admins', value: a.active, delta: 'Can sign in', tone: 'success', to: '/schools?tab=admins&status=active' },
    { key: 'admins-inactive', label: 'Inactive School Admins', value: a.inactive, delta: a.inactive ? 'Deactivated or school suspended' : 'None deactivated', tone: a.inactive ? 'warning' : 'neutral', to: '/schools?tab=admins&status=suspended' },
    { key: 'creators-all', label: 'Total Content Creators', value: c.total, delta: `${plural(c.inactive, 'suspended account')}`, tone: 'neutral', to: '/creators' },
    { key: 'creators-active', label: 'Active Content Creators', value: c.active, delta: 'Can author content', tone: 'success', to: '/creators?status=active' },
    { key: 'invitations', label: 'Pending creator invitations', value: c.invited, delta: c.invited ? 'Not accepted yet' : 'All accepted', tone: c.invited ? 'warning' : 'success', to: '/creators?status=invited' },
  ] as const; // prettier-ignore
  return (
    <section aria-labelledby="accounts-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="accounts-heading" className="text-[17px]">
          Accounts and access
        </h2>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/schools?tab=admins&admin=new" variant="secondary" size="sm">
            <UserPlus className="size-4" aria-hidden /> Add School Admin
          </LinkButton>
          <LinkButton to="/creators/new" variant="secondary" size="sm">
            <UserPlus className="size-4" aria-hidden /> Invite Creator
          </LinkButton>
          <LinkButton to="/schools?tab=admin-permissions" variant="secondary" size="sm">
            <KeyRound className="size-4" aria-hidden /> Admin permissions
          </LinkButton>
          <LinkButton to="/creators?tab=permissions" variant="secondary" size="sm">
            <KeyRound className="size-4" aria-hidden /> Creator permissions
          </LinkButton>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3">
          {cards.map(({ key, value, ...kpi }) => (
            <KpiCard key={key} value={formatNumber(value)} {...kpi} />
          ))}
        </div>
        <Panel
          padded
          title="Recent account activity"
          action={
            <Link to="/users?tab=activity" className={link}>
              View log
            </Link>
          }
        >
          {data.recent.length === 0 ? (
            <EmptyState message="No account changes yet." />
          ) : (
            <ul className="space-y-2.5">
              {data.recent.map((x) => (
                <ActivityRow key={x.id} text={x.text} detail={`${x.actorName} · ${relativeTime(x.at)}`} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}

const ActivityRow = ({ text, detail }: { text: string; detail: string }) => (
  <li className="flex gap-3 leading-snug">
    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
    <span>
      {text}
      <span className="block text-xs text-muted">{detail}</span>
    </span>
  </li>
);

function Panel({
  title,
  action,
  padded,
  children,
}: {
  title: string;
  action: ReactNode;
  padded?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="card min-w-0 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-[18px] py-4">
        <h2 className="text-[17px]">{title}</h2>
        {action}
      </div>
      <div className={padded ? 'px-[18px] pb-[18px]' : 'max-md:px-3.5 max-md:pb-3.5'}>{children}</div>
    </section>
  );
}
