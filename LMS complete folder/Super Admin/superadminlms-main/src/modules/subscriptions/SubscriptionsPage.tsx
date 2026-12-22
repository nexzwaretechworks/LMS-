import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DetailRows, Note, PageHeader, ProgressBar, StatRow, StatTile } from '@/components/common/display';
import { CardsSkeleton, QueryView, TableSkeleton } from '@/components/common/states';
import { Chip, StatusChip, type Tone } from '@/components/common/StatusChip';
import { DataTable, TitleCell } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { SEAT_WARNING_RATIO } from '@/config/policies';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import type { SubscriptionStatus, SubscriptionView } from '@/types';
import { formatDate } from '@/utils/dates';
import { formatNumber, plural } from '@/utils/format';
import { AssignModal, ChangePackageModal, LimitsModal, RenewModal, SuspendPlanDialog } from './PlanModals';
import { listSubscriptions } from './service';

const EMPTY: Record<SubscriptionStatus, string> = {
  active: 'No active plans.',
  expiring: 'No plans end in the next 30 days.',
  expired: 'No expired plans.',
  suspended: 'No suspended plans.',
};
const LABEL: Record<SubscriptionStatus, string> = {
  active: 'Active',
  expiring: 'Expiring',
  expired: 'Expired',
  suspended: 'Suspended',
};
const TONE: Record<SubscriptionStatus, Tone> = {
  active: 'success',
  expiring: 'warning',
  expired: 'error',
  suspended: 'neutral',
};

const timeLeft = (days: number) =>
  days < 0 ? `Ended ${plural(-days, 'day')} ago` : days === 0 ? 'Ends today' : `${plural(days, 'day')} left`;

type Dialog = 'renew' | 'upgrade' | 'limits' | 'billing' | 'suspend';

export function SubscriptionsPage() {
  usePage('Subscriptions');
  const query = useQuery('subscriptions', listSubscriptions);
  const [state, setState] = useUrlState({ tab: 'active', page: '1' });
  const tab = (state.tab in LABEL ? state.tab : 'active') as SubscriptionStatus;
  const [assigning, setAssigning] = useState(false);
  const [open, setOpen] = useState<{ dialog: Dialog; plan: SubscriptionView } | null>(null);
  const close = () => setOpen(null);

  const columns = useMemo(
    (): ColumnDef<SubscriptionView>[] => [
      {
        header: 'School',
        accessorKey: 'schoolName',
        meta: { card: 'title' },
        cell: ({ row: { original: s } }) => (
          <TitleCell
            title={
              <Link
                to={`/schools/${s.schoolId}?tab=subscription`}
                className="hover:text-primary hover:underline"
              >
                {s.schoolName}
              </Link>
            }
            detail={s.schoolId}
          />
        ),
      },
      { header: 'Package', id: 'package', accessorFn: (s) => s.packageNames.join(' + ') },
      {
        header: 'Validity',
        accessorKey: 'endsAt',
        cell: ({ row: { original: s } }) => (
          <div className="whitespace-nowrap">
            <p className="mb-0.5">{formatDate(s.endsAt)}</p>
            <Chip tone={TONE[s.status]}>{timeLeft(s.daysLeft)}</Chip>
            {s.suspended && <StatusChip status="suspended" className="ml-1" />}
          </div>
        ),
      },
      {
        header: 'Seats',
        id: 'seats',
        accessorFn: (s) => s.seatsUsed / s.seatLimit,
        cell: ({ row: { original: s } }) => {
          const full = s.seatsUsed / s.seatLimit >= SEAT_WARNING_RATIO;
          return (
            <div className="w-[154px] max-w-full">
              <p className={full ? 'font-semibold text-error' : ''}>
                {formatNumber(s.seatsUsed)} / {formatNumber(s.seatLimit)}
              </p>
              <ProgressBar
                label={`Seats used by ${s.schoolName}`}
                value={s.seatsUsed}
                max={s.seatLimit}
                tone={full ? 'error' : 'primary'}
                className="mt-0.5 h-1.5"
              />
              {full && <p className="mt-0.5 text-xs text-error">Almost full</p>}
            </div>
          );
        },
      },
      {
        header: 'Payment',
        accessorKey: 'payment',
        meta: { card: 'status' },
        cell: ({ row }) => <StatusChip status={row.original.payment} />,
      },
      {
        header: 'Actions',
        id: 'actions',
        enableSorting: false,
        meta: { card: 'actions' },
        cell: ({ row: { original: plan } }) => {
          const action = (dialog: Dialog, label: string) => (
            <Button
              key={dialog}
              variant={dialog === 'suspend' && !plan.suspended ? 'destructive-outline' : 'secondary'}
              size="sm"
              aria-label={`${label}: ${plan.schoolName}`}
              onClick={() => setOpen({ dialog, plan })}
            >
              {label}
            </Button>
          );
          return (
            <div className="flex min-w-[170px] flex-wrap gap-1.5">
              {action('renew', 'Renew')}
              {action('upgrade', 'Upgrade')}
              {action('limits', 'Limits')}
              {action('billing', 'Billing')}
              {action('suspend', plan.suspended ? 'Resume' : 'Suspend')}
            </div>
          );
        },
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Subscriptions"
        subtitle="Which school has which package, until when, and how many seats. Payment status is mock data."
        actions={<Button onClick={() => setAssigning(true)}>Assign a plan</Button>}
      />
      <QueryView
        query={query}
        what="subscriptions"
        skeleton={
          <div className="space-y-5">
            <CardsSkeleton />
            <TableSkeleton />
          </div>
        }
      >
        {(plans) => {
          const of = (s: SubscriptionStatus) => plans.filter((p) => p.status === s);
          // The Suspended tab appears only when it is needed.
          const tabs = (['active', 'expiring', 'expired', 'suspended'] as const).filter(
            (s) => s !== 'suspended' || tab === s || of(s).length > 0,
          );
          return (
            <>
              <StatRow>
                <StatTile label="Active" value={of('active').length} />
                <StatTile label="Expiring in 30 days" value={of('expiring').length} />
                <StatTile label="Expired" value={of('expired').length} />
                <StatTile
                  label="Seats in use"
                  value={formatNumber(
                    [...of('active'), ...of('expiring')].reduce((n, p) => n + p.seatsUsed, 0),
                  )}
                />
              </StatRow>
              <Tabs
                label="Plan status"
                value={tab}
                onChange={(v) => setState({ tab: v })}
                items={tabs.map((s) => ({ value: s, label: LABEL[s], count: of(s).length }))}
              >
                <DataTable
                  label={`${LABEL[tab]} subscriptions`}
                  noun="plans"
                  data={of(tab)}
                  columns={columns}
                  getRowId={(s) => s.id}
                  empty={EMPTY[tab]}
                  page={Number(state.page)}
                  onPageChange={(p) => setState({ page: String(p) })}
                />
              </Tabs>
            </>
          );
        }}
      </QueryView>
      {assigning && <AssignModal onClose={() => setAssigning(false)} />}
      {open?.dialog === 'renew' && <RenewModal plan={open.plan} onClose={close} />}
      {open?.dialog === 'limits' && <LimitsModal plan={open.plan} onClose={close} />}
      {open?.dialog === 'suspend' && <SuspendPlanDialog plan={open.plan} onClose={close} />}
      {open?.dialog === 'billing' && <BillingModal plan={open.plan} onClose={close} />}
      {open?.dialog === 'upgrade' && (
        <ChangePackageModal
          school={{ id: open.plan.schoolId, name: open.plan.schoolName, plan: open.plan }}
          onClose={close}
        />
      )}
    </>
  );
}

function BillingModal({ plan, onClose }: { plan: SubscriptionView; onClose: () => void }) {
  const { pricePlaceholder } = usePolicies();
  return (
    <Modal
      title={`Billing for ${plan.schoolName}`}
      description="Mock invoice. No payment gateway is connected."
      closable
      onClose={onClose}
    >
      <div className="rounded-card border border-line p-4">
        <DetailRows
          rows={[
            ['Invoice', `INV-${plan.id.replace('SUB-', '')} (mock)`],
            ['Plan', plan.planName],
            ['Packages', plan.packageNames.join(' + ')],
            ['Period', `${formatDate(plan.startsAt)} – ${formatDate(plan.endsAt)}`],
            ['Seats', formatNumber(plan.seatLimit)],
            ['Amount', pricePlaceholder],
            ['Payment', <StatusChip key="p" status={plan.payment} />],
          ]}
        />
      </div>
      <Note className="mt-4">Amounts stay empty until pricing and invoice rules are approved.</Note>
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" disabledReason="PDF invoices are unavailable in the demo.">
          PDF (unavailable in demo)
        </Button>
      </div>
    </Modal>
  );
}
