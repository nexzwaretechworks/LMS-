/* Plan dialogs shared by Subscriptions, School Management and Packages. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState, QueryView, Skeleton } from '@/components/common/states';
import { FieldGroup, FormError, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Checkbox, DatePicker, Input, Select } from '@/components/ui/controls';
import { ConfirmDialog, Modal } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { listPackages } from '@/modules/packages/service';
import { listSchools } from '@/modules/schools/service';
import type { PackageView, SubscriptionView } from '@/types';
import { addDays, addMonths, formatDate, today } from '@/utils/dates';
import { classesLabel, formatNumber } from '@/utils/format';
import { wholeNumber } from '@/utils/validation';
import { assignPackages, renewSubscription, setSeatLimit, setSuspension } from './service';

const FormActions = ({
  onClose,
  label,
  pending,
}: {
  onClose: () => void;
  label: string;
  pending: boolean;
}) => (
  <div className="mt-5 flex flex-wrap justify-end gap-2.5">
    <Button variant="secondary" onClick={onClose}>
      Cancel
    </Button>
    <Button type="submit" loading={pending}>
      {label}
    </Button>
  </div>
);

const seats = wholeNumber(1, 100_000, 'Enter a number of seats from 1 to 100,000.');

export function RenewModal({ plan, onClose }: { plan: SubscriptionView; onClose: () => void }) {
  const { defaultValidityMonths } = usePolicies();
  const base = plan.endsAt > today() ? plan.endsAt : today();
  const schema = useMemo(
    () =>
      z.object({
        endsAt: z
          .string()
          .min(1, 'Choose an end date.')
          .refine((v) => v === '' || v > base, `Choose a date after ${formatDate(base)}.`),
      }),
    [base],
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { endsAt: addMonths(base, defaultValidityMonths) },
  });
  const save = useMutation(renewSubscription, {
    inlineError: true,
    success: (r) => `${r.schoolName} renewed until ${formatDate(r.endsAt)}`,
    onSuccess: onClose,
  });
  return (
    <Modal
      title={`Renew ${plan.schoolName}`}
      description="Choose the new end date. No real payment is taken; the mock payment shows as pending."
      onClose={onClose}
    >
      <form noValidate onSubmit={form.handleSubmit((v) => save.run(plan.id, v.endsAt))}>
        <FormError message={save.error} />
        <FormField
          label="New end date"
          hint={`The current plan ${plan.daysLeft < 0 ? 'ended' : 'ends'} on ${formatDate(plan.endsAt)}.`}
          error={form.formState.errors.endsAt?.message}
        >
          {(f) => <DatePicker {...f} {...form.register('endsAt')} min={addDays(base, 1)} />}
        </FormField>
        <FormActions onClose={onClose} label="Renew" pending={save.pending} />
      </form>
    </Modal>
  );
}

export function LimitsModal({ plan, onClose }: { plan: SubscriptionView; onClose: () => void }) {
  const schema = useMemo(
    () =>
      z.object({
        seatLimit: seats.refine(
          (v) => v >= plan.seatsUsed,
          `${formatNumber(plan.seatsUsed)} seats are in use, so the limit cannot be lower.`,
        ),
      }),
    [plan.seatsUsed],
  );
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { seatLimit: plan.seatLimit } });
  const save = useMutation(setSeatLimit, {
    inlineError: true,
    success: (r) => `Seat limit for ${r.schoolName} set to ${formatNumber(r.seatLimit)}`,
    onSuccess: onClose,
  });
  return (
    <Modal title={`Seat limit for ${plan.schoolName}`} onClose={onClose}>
      <form noValidate onSubmit={form.handleSubmit((v) => save.run(plan.id, v.seatLimit))}>
        <FormError message={save.error} />
        <FormField
          label="Seats"
          hint={`${formatNumber(plan.seatsUsed)} seats are in use.`}
          error={form.formState.errors.seatLimit?.message}
        >
          {(f) => (
            <Input {...f} {...form.register('seatLimit', { valueAsNumber: true })} type="number" min={1} />
          )}
        </FormField>
        <FormActions onClose={onClose} label="Save limit" pending={save.pending} />
      </form>
    </Modal>
  );
}

export function SuspendPlanDialog({ plan, onClose }: { plan: SubscriptionView; onClose: () => void }) {
  const resume = plan.suspended;
  const save = useMutation(setSuspension, {
    success: (r) => `Plan for ${r.schoolName} ${r.suspended ? 'suspended' : 'resumed'}`,
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog
      title={`${resume ? 'Resume' : 'Suspend'} the plan for ${plan.schoolName}?`}
      description={
        resume
          ? 'The school gets its package content back. The end date does not change.'
          : 'The school loses access to its package content until you resume the plan. People can still sign in.'
      }
      confirmLabel={resume ? 'Resume plan' : 'Suspend plan'}
      destructive={!resume}
      loading={save.pending}
      onConfirm={() => save.run(plan.id, !resume)}
      onClose={onClose}
    />
  );
}

const SmallSkeleton = () => (
  <div className="space-y-4 py-2">
    <Skeleton className="h-4 w-2/3" />
    <Skeleton className="h-4 w-1/2" />
    <Skeleton className="h-4 w-3/5" />
  </div>
);

/** Used for "Change package" and "Upgrade". Replaces the packages of one school. */
export function ChangePackageModal({
  school,
  onClose,
}: {
  school: { id: string; name: string; plan: SubscriptionView | null };
  onClose: () => void;
}) {
  const packages = useQuery('packages', listPackages);
  return (
    <Modal
      title={`${school.plan ? 'Change package' : 'Assign a package'} for ${school.name}`}
      description={
        school.plan
          ? 'Choose the packages this school should have. The end date stays the same.'
          : 'This school has no plan yet. Saving creates its subscription.'
      }
      onClose={onClose}
    >
      <QueryView query={packages} what="packages" skeleton={<SmallSkeleton />}>
        {(list) => <ChangePackageForm school={school} packages={list} onClose={onClose} />}
      </QueryView>
    </Modal>
  );
}

const changeSchema = z.object({
  packageIds: z.array(z.string()).min(1, 'Select at least one package.'),
  seatLimit: seats,
});

function ChangePackageForm({
  school,
  packages,
  onClose,
}: {
  school: { id: string; name: string; plan: SubscriptionView | null };
  packages: PackageView[];
  onClose: () => void;
}) {
  const { defaultSeatLimit } = usePolicies();
  const held = school.plan?.packageIds ?? [];
  const form = useForm({
    resolver: zodResolver(changeSchema),
    defaultValues: { packageIds: held, seatLimit: school.plan?.seatLimit ?? defaultSeatLimit },
  });
  const { errors } = form.formState;
  const save = useMutation(assignPackages, {
    inlineError: true,
    success: (r) => `${r.schoolName} now has ${r.packageNames.join(' and ')}`,
    onSuccess: onClose,
  });
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) => save.run({ schoolId: school.id, ...v, mode: 'replace' }))}
    >
      <FormError message={save.error} />
      <FieldGroup label="Packages" error={errors.packageIds?.message}>
        <div className="space-y-2">
          {packages.map((p) => {
            const blocked = p.status !== 'published' && !held.includes(p.id);
            return (
              <label
                key={p.id}
                className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-3 py-2.5 hover:bg-subtle has-[:disabled]:cursor-not-allowed has-[:checked]:border-primary"
              >
                <Checkbox value={p.id} disabled={blocked} {...form.register('packageIds')} />
                <span className="leading-snug">
                  <span className="block font-semibold">{p.name}</span>
                  <span className="block text-[13px] text-muted">
                    {blocked ? 'Draft. Publish it before assigning it.' : classesLabel(p.classes)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </FieldGroup>
      <FormField label="Seats" className="mt-4" error={errors.seatLimit?.message}>
        {(f) => (
          <Input {...f} {...form.register('seatLimit', { valueAsNumber: true })} type="number" min={1} />
        )}
      </FormField>
      <FormActions onClose={onClose} label="Save packages" pending={save.pending} />
    </form>
  );
}

/** Assign from a package card (package fixed) or from Subscriptions (package chosen here). */
export function AssignModal({ pkg, onClose }: { pkg?: PackageView; onClose: () => void }) {
  const query = useQuery('assign', async () => {
    const [schools, packages] = await Promise.all([listSchools(), listPackages()]);
    return { schools, packages };
  });
  return (
    <Modal title={pkg ? `Assign ${pkg.name}` : 'Assign a plan'} onClose={onClose}>
      <QueryView query={query} what="schools" skeleton={<SmallSkeleton />}>
        {({ schools, packages }) =>
          schools.length === 0 ? (
            <EmptyState message="Add a school first." />
          ) : (
            <AssignForm
              schools={schools.map((s) => ({
                id: s.id,
                name: s.name,
                plan: s.subscription,
                students: s.studentCount,
              }))}
              packages={pkg ? [pkg] : packages.filter((p) => p.status === 'published')}
              fixed={Boolean(pkg)}
              onClose={onClose}
            />
          )
        }
      </QueryView>
    </Modal>
  );
}

function AssignForm({
  schools,
  packages,
  fixed,
  onClose,
}: {
  schools: { id: string; name: string; plan: SubscriptionView | null; students: number }[];
  packages: PackageView[];
  fixed: boolean;
  onClose: () => void;
}) {
  const { defaultSeatLimit, defaultValidityMonths } = usePolicies();
  // Start with a school that does not have the package yet.
  const [first] = useState(
    () =>
      schools.find((s) => !s.plan) ??
      schools.find((s) => !s.plan?.packageIds.includes(packages[0]?.id)) ??
      schools[0],
  );
  const suggested = (id: string) => schools.find((s) => s.id === id)?.plan?.seatLimit ?? defaultSeatLimit;
  const schema = useMemo(
    () =>
      z
        .object({
          schoolId: z.string().min(1),
          packageId: z.string().min(1, 'Choose a package.'),
          seatLimit: seats,
        })
        .superRefine((v, ctx) => {
          const used = schools.find((s) => s.id === v.schoolId)?.students ?? 0;
          if (v.seatLimit < used) {
            ctx.addIssue({
              code: 'custom',
              path: ['seatLimit'],
              message: `${formatNumber(used)} seats are in use, so the limit cannot be lower.`,
            });
          }
        }),
    [schools],
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { schoolId: first.id, packageId: packages[0]?.id ?? '', seatLimit: suggested(first.id) },
  });
  const { errors } = form.formState;
  const school = schools.find((s) => s.id === form.watch('schoolId'));
  const save = useMutation(assignPackages, {
    inlineError: true,
    success: (r) => `${r.schoolName} now has ${r.packageNames.join(' and ')}`,
    onSuccess: onClose,
  });
  const effect = !school?.plan
    ? `This creates a ${defaultValidityMonths}-month subscription from today.`
    : school.plan.daysLeft < 0
      ? `The old plan has ended, so this starts a new ${defaultValidityMonths}-month term from today.`
      : `This adds the package to the plan that ends on ${formatDate(school.plan.endsAt)}.`;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((v) =>
        save.run({ schoolId: v.schoolId, packageIds: [v.packageId], seatLimit: v.seatLimit, mode: 'add' }),
      )}
    >
      <FormError message={save.error} />
      <FormField label="School" error={errors.schoolId?.message}>
        {(f) => (
          <Select
            {...f}
            {...form.register('schoolId', {
              onChange: (e: { target: { value: string } }) =>
                form.setValue('seatLimit', suggested(e.target.value)),
            })}
            options={schools.map((s) => ({ value: s.id, label: s.name }))}
          />
        )}
      </FormField>
      {!fixed && (
        <FormField label="Package" error={errors.packageId?.message}>
          {(f) => (
            <Select
              {...f}
              {...form.register('packageId')}
              options={packages.map((p) => ({
                value: p.id,
                label: `${p.name} (${classesLabel(p.classes)})`,
              }))}
            />
          )}
        </FormField>
      )}
      <FormField label="Seats" error={errors.seatLimit?.message}>
        {(f) => (
          <Input {...f} {...form.register('seatLimit', { valueAsNumber: true })} type="number" min={1} />
        )}
      </FormField>
      <p className="text-[13px] text-muted">{effect}</p>
      <FormActions onClose={onClose} label="Assign package" pending={save.pending} />
    </form>
  );
}
