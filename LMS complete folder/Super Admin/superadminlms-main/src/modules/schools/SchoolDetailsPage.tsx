import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { BarRows, ChartCard } from '@/components/charts/charts';
import { ActivityList } from '@/components/common/ActivityList';
import {
  Avatar,
  CopyRow,
  IdPreview,
  Note,
  ProgressBar,
  StatRow,
  StatTile,
} from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { FormError } from '@/components/forms/FormField';
import { FilterSelect } from '@/components/forms/Filters';
import { DataTable, TitleCell } from '@/components/tables/DataTable';
import { Button, LinkButton } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { SEAT_WARNING_RATIO } from '@/config/policies';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import { ResetPasswordDialog, type ResetTarget } from '@/modules/users/ResetPasswordDialog';
import type { AdminInput, SchoolAdminView, SchoolDetail, SchoolView, Student, Teacher } from '@/types';
import { formatDate, formatMonth, relativeTime } from '@/utils/dates';
import { classesLabel, formatNumber, plural, ROLE_LABELS } from '@/utils/format';
import { personSchema, PersonFields } from './AdminFields';
import { addSchoolAdmin, getSchool } from './service';
import { NO_PLAN, useSchoolActions } from './useSchoolActions';

const TABS = ['overview', 'admins', 'teachers', 'students', 'package', 'subscription', 'analytics', 'logs'];

export function SchoolDetailsPage() {
  const { schoolId = '' } = useParams();
  const query = useQuery(`school:${schoolId}`, () => getSchool(schoolId));
  const name = query.data?.school.name ?? 'School details';
  usePage(name, [{ label: 'School Management', to: '/schools' }, { label: name }]);
  return (
    <QueryView query={query} what="this school">
      {(data) => <Details key={schoolId} data={data} />}
    </QueryView>
  );
}

type Show = ReturnType<typeof useSchoolActions>['show'];

function Details({ data }: { data: SchoolDetail }) {
  const { school } = data;
  const [state, setState] = useUrlState({ tab: 'overview', class: '' });
  const tab = TABS.includes(state.tab) ? state.tab : 'overview';
  const { show, dialogs } = useSchoolActions();
  const noPlan = school.subscription ? undefined : NO_PLAN;

  return (
    <>
      <div className="card mb-5 flex flex-wrap items-center gap-4 p-5 md:px-[22px]">
        <Avatar name={school.name} size={60} solid />
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="text-[22px] leading-tight md:text-2xl">{school.name}</h1>
            <StatusChip status={school.status} />
          </div>
          <p className="mt-0.5 text-muted">
            {school.id} · {school.boardName} · {school.city} · Since {formatMonth(school.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => show('edit', school)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => show('package', school)}>
            {school.subscription ? 'Change package' : 'Assign package'}
          </Button>
          <Button variant="secondary" disabledReason={noPlan} onClick={() => show('renew', school)}>
            Renew
          </Button>
          {school.status === 'setup' && (
            <Button disabledReason={noPlan} onClick={() => show('activate', school)}>
              Finish setup
            </Button>
          )}
          {school.status === 'suspended' ? (
            <Button onClick={() => show('reactivate', school)}>Reactivate</Button>
          ) : (
            <Button variant="destructive" onClick={() => show('suspend', school)}>
              Suspend
            </Button>
          )}
        </div>
      </div>
      <Tabs
        label={`${school.name} sections`}
        value={tab}
        onChange={(v) => setState({ tab: v, class: '' })}
        items={TABS.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))}
      >
        {tab === 'overview' && <Overview school={school} />}
        {tab === 'admins' && <Admins data={data} />}
        {tab === 'teachers' && (
          <Teachers data={data} classNo={state.class} onClass={(v) => setState({ class: v })} />
        )}
        {tab === 'students' && (
          <Students data={data} classNo={state.class} onClass={(v) => setState({ class: v })} />
        )}
        {tab === 'package' && <PackageTab data={data} show={show} />}
        {tab === 'subscription' && <SubscriptionTab school={school} show={show} />}
        {tab === 'analytics' && <Analytics data={data} />}
        {tab === 'logs' && (
          <ActivityList entries={data.logs} empty="Nothing has been logged for this school yet." />
        )}
      </Tabs>
      {dialogs}
    </>
  );
}

function Overview({ school }: { school: SchoolView }) {
  const plan = school.subscription;
  const facts: [string, string][] = [
    ['Contact person', school.contactPerson || 'Not added'],
    ['Email', school.email],
    ['Phone', school.phone],
    ['Address', school.address],
    ['Classes', classesLabel(school.classes)],
    ['Academic year', school.academicYear],
    ['Logo', school.logoName ?? 'Not added'],
  ];
  return (
    <>
      <StatRow>
        <StatTile
          label="Students"
          value={formatNumber(school.studentCount)}
          note={plan ? `of ${formatNumber(plan.seatLimit)} seats` : 'No seats yet'}
        />
        <StatTile
          label="Teachers"
          value={formatNumber(school.teacherCount)}
          note={`across ${plural(school.classes.length, 'class', 'classes')}`}
        />
        <StatTile
          label="Avg. completion"
          value={school.studentCount ? `${school.metrics.completion}%` : 'None yet'}
          note="last 30 days"
        />
        <StatTile
          label="Plan ends"
          value={plan ? formatDate(plan.endsAt) : 'No plan'}
          note={plan?.planName}
        />
      </StatRow>
      <dl className="card grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-0.5 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Admins({ data }: { data: SchoolDetail }) {
  const { studentAccountsBy } = usePolicies();
  const [adding, setAdding] = useState(false);
  const [issued, setIssued] = useState<{ id: string; temporaryPassword: string } | null>(null);
  const [reset, setReset] = useState<ResetTarget | null>(null);
  const columns = useMemo(
    (): ColumnDef<SchoolAdminView>[] => [
      {
        header: 'Name',
        accessorKey: 'name',
        meta: { card: 'title' },
        cell: ({ row: { original: a } }) => <TitleCell title={a.name} detail={a.email} />,
      },
      {
        header: 'Admin ID',
        accessorKey: 'id',
        meta: { card: 'line' },
        cell: ({ row }) => <span className="id">{row.original.id}</span>,
      },
      { header: 'Last sign-in', id: 'lastActive', cell: ({ row }) => relativeTime(row.original.lastActive) },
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
        cell: ({ row: { original: a } }) => (
          <div className="flex flex-wrap gap-1.5">
            <LinkButton
              variant="secondary"
              size="sm"
              to={`/schools?tab=admins&admin=${encodeURIComponent(a.id)}`}
              aria-label={`Manage access for ${a.name}`}
            >
              Manage access
            </LinkButton>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Reset password for ${a.name}`}
              onClick={() => setReset({ role: 'school_admin', id: a.id, name: a.name })}
            >
              Reset password
            </Button>
          </div>
        ),
      },
    ],
    [],
  );
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          School Admins create teachers{studentAccountsBy === 'school_admin' && ' and students'} for this
          school.
        </p>
        {!adding && (
          <Button
            onClick={() => {
              setIssued(null);
              setAdding(true);
            }}
          >
            Add admin
          </Button>
        )}
      </div>
      {adding && (
        <AddAdminForm
          data={data}
          onClose={() => setAdding(false)}
          onAdded={(r) => {
            setAdding(false);
            setIssued(r);
          }}
        />
      )}
      {issued && (
        <section aria-label="New admin credentials" className="card mb-5 space-y-2.5 p-5">
          <CopyRow label="Admin ID" value={issued.id} />
          <CopyRow label="Temporary password" value={issued.temporaryPassword} />
          <Note tone="warning">
            Simulated credential issue. In production the admin gets a one-time password that expires.
          </Note>
        </section>
      )}
      <DataTable
        label="School Admins"
        data={data.admins}
        columns={columns}
        getRowId={(a) => a.id}
        empty="No admins yet."
      />
      {reset && <ResetPasswordDialog target={reset} onClose={() => setReset(null)} />}
    </>
  );
}

function AddAdminForm({
  data,
  onClose,
  onAdded,
}: {
  data: SchoolDetail;
  onClose: () => void;
  onAdded: (r: { id: string; temporaryPassword: string }) => void;
}) {
  const form = useForm<AdminInput>({
    resolver: zodResolver(personSchema),
    defaultValues: { name: '', email: '', mobile: '' },
  });
  const save = useMutation(addSchoolAdmin, {
    inlineError: true,
    success: (_, __, input) => `${input.name} added as School Admin`,
    onSuccess: onAdded,
  });
  return (
    <form
      noValidate
      aria-label="Add admin"
      className="card mb-5 space-y-4 p-5"
      onSubmit={form.handleSubmit((v) => save.run(data.school.id, v))}
    >
      <h2 className="text-[17px]">Add another admin</h2>
      <FormError message={save.error} />
      <PersonFields form={form} />
      <IdPreview label="Generated Admin ID" value={data.nextAdminId} />
      <div className="flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.pending}>
          Add admin
        </Button>
      </div>
    </form>
  );
}

interface MonitorProps {
  data: SchoolDetail;
  classNo: string;
  onClass: (v: string) => void;
}

function MonitorBar({
  note,
  sample,
  school,
  classNo,
  onClass,
}: {
  note: string;
  sample: string | null;
  school: SchoolView;
  classNo: string;
  onClass: (v: string) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Note>
        Monitoring view. {note} {sample}
      </Note>
      <div className="w-40">
        <FilterSelect
          label="Class"
          all="All classes"
          value={classNo}
          onChange={onClass}
          options={school.classes.map((c) => ({ value: String(c), label: `Class ${c}` }))}
        />
      </div>
    </div>
  );
}

const sampleText = (shown: number, total: number, noun: string) =>
  shown < total ? `The demo holds ${shown} sample records of ${plural(total, noun)}.` : null;

function Teachers({ data, classNo, onClass }: MonitorProps) {
  const columns = useMemo(
    (): ColumnDef<Teacher>[] => [
      {
        header: 'Name',
        accessorKey: 'name',
        meta: { card: 'title' },
        cell: ({ row: { original: t } }) => <TitleCell title={t.name} detail={t.email} />,
      },
      {
        header: 'ID',
        accessorKey: 'id',
        meta: { card: 'line' },
        cell: ({ row }) => <span className="id">{row.original.id}</span>,
      },
      { header: 'Subject', accessorKey: 'subject' },
      {
        header: 'Classes',
        id: 'classes',
        enableSorting: false,
        cell: ({ row }) => classesLabel(row.original.classes),
      },
      { header: 'Last active', id: 'lastActive', cell: ({ row }) => relativeTime(row.original.lastActive) },
    ],
    [],
  );
  const rows = data.teachers.filter((t) => !classNo || t.classes.includes(Number(classNo)));
  return (
    <>
      <MonitorBar
        note="Teacher accounts are created by the School Admin, not here."
        sample={sampleText(data.teachers.length, data.school.teacherCount, 'teacher')}
        {...{ classNo, onClass }}
        school={data.school}
      />
      <DataTable
        label="Teachers"
        data={rows}
        columns={columns}
        getRowId={(t) => t.id}
        empty={
          classNo ? (
            <EmptyState
              message="No sample teachers in this class."
              action={{ label: 'Show all classes', onClick: () => onClass('') }}
            />
          ) : (
            'The School Admin has not added teachers yet.'
          )
        }
      />
    </>
  );
}

function Students({ data, classNo, onClass }: MonitorProps) {
  const creator = ROLE_LABELS[usePolicies().studentAccountsBy];
  const columns = useMemo(
    (): ColumnDef<Student>[] => [
      {
        header: 'Name',
        accessorKey: 'name',
        meta: { card: 'title' },
        cell: ({ row }) => <span className="font-semibold">{row.original.name}</span>,
      },
      {
        header: 'ID',
        accessorKey: 'id',
        meta: { card: 'line' },
        cell: ({ row }) => <span className="id">{row.original.id}</span>,
      },
      { header: 'Class', accessorKey: 'classNo', cell: ({ row }) => `Class ${row.original.classNo}` },
      { header: 'Completion', accessorKey: 'completion', cell: ({ row }) => `${row.original.completion}%` },
    ],
    [],
  );
  const rows = data.students.filter((s) => !classNo || s.classNo === Number(classNo));
  return (
    <>
      <MonitorBar
        note={`Student accounts are created by the ${creator}, not here.`}
        sample={sampleText(data.students.length, data.school.studentCount, 'student')}
        {...{ classNo, onClass }}
        school={data.school}
      />
      <DataTable
        label="Students"
        data={rows}
        columns={columns}
        getRowId={(s) => s.id}
        empty={
          classNo ? (
            <EmptyState
              message="No sample students in this class."
              action={{ label: 'Show all classes', onClick: () => onClass('') }}
            />
          ) : (
            `The ${creator} has not added students yet.`
          )
        }
      />
    </>
  );
}

function PackageTab({ data, show }: { data: SchoolDetail; show: Show }) {
  if (data.packages.length === 0) {
    return (
      <EmptyState
        message="This school has no package yet."
        action={{ label: 'Assign a package', onClick: () => show('package', data.school) }}
      />
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.packages.map((p) => (
        <section key={p.id} aria-label={p.name} className="card p-5">
          <Chip tone="info">{classesLabel(p.classes)}</Chip>
          <h2 className="mt-2 text-[19px]">{p.name}</h2>
          <p className="mt-1 text-muted">{p.description}</p>
          <h3 className="mb-1 mt-3 text-sm">{plural(p.courses.length, 'course')}</h3>
          <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
            {p.courses.map((c) => (
              <li key={c.id}>
                {c.title} <span className="text-muted">(Class {c.classNo})</span>
              </li>
            ))}
          </ul>
          <LinkButton variant="secondary" className="mt-4" to={`/packages?view=${p.id}`}>
            View package
          </LinkButton>
        </section>
      ))}
    </div>
  );
}

function SubscriptionTab({ school, show }: { school: SchoolView; show: Show }) {
  const plan = school.subscription;
  if (!plan) {
    return (
      <EmptyState
        message="This school has no subscription yet."
        action={{ label: 'Assign a package', onClick: () => show('package', school) }}
      />
    );
  }
  return (
    <section aria-label="Subscription" className="card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px]">{plan.planName}</h2>
          <p className="text-muted">
            {formatDate(plan.startsAt)} – {formatDate(plan.endsAt)}
          </p>
        </div>
        <div className="flex gap-1.5">
          <StatusChip status={plan.status} />
          <Chip tone={plan.payment === 'paid' ? 'success' : plan.payment === 'pending' ? 'warning' : 'error'}>
            {plan.payment[0].toUpperCase() + plan.payment.slice(1)} (mock)
          </Chip>
        </div>
      </div>
      <div className="mb-1.5 flex justify-between text-[13px]">
        <span>Seats used</span>
        <span className="font-semibold">
          {formatNumber(plan.seatsUsed)} of {formatNumber(plan.seatLimit)}
        </span>
      </div>
      <ProgressBar
        label="Seats used"
        value={plan.seatsUsed}
        max={plan.seatLimit}
        tone={plan.seatsUsed / plan.seatLimit >= SEAT_WARNING_RATIO ? 'error' : 'primary'}
        className="h-2.5"
      />
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button onClick={() => show('renew', school)}>Renew</Button>
        <LinkButton variant="secondary" to={`/subscriptions?tab=${plan.status}`}>
          Open in Subscriptions
        </LinkButton>
      </div>
    </section>
  );
}

function Analytics({ data }: { data: SchoolDetail }) {
  const { school, completionByClass } = data;
  if (completionByClass.length === 0) {
    return <EmptyState message="Analytics appear after students start learning." />;
  }
  return (
    <>
      <StatRow>
        <StatTile label="Avg. completion" value={`${school.metrics.completion}%`} note="last 30 days" />
        <StatTile label="Avg. quiz score" value={`${school.metrics.quiz}%`} note="last 30 days" />
        <StatTile label="Content views" value={formatNumber(school.metrics.views)} note="last 30 days" />
      </StatRow>
      <ChartCard title="Completion by class" caption="Last 30 days">
        <BarRows
          data={completionByClass.map((c) => ({ label: `Class ${c.classNo}`, value: c.completion }))}
          max={100}
          unit="%"
        />
      </ChartCard>
    </>
  );
}
