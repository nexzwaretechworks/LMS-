import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ActivityList } from '@/components/common/ActivityList';
import { Note } from '@/components/common/display';
import { QueryView } from '@/components/common/states';
import { Chip } from '@/components/common/StatusChip';
import { FormField } from '@/components/forms/FormField';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/controls';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import { listActivity } from '@/modules/users/service';
import { useAuth } from '@/store/auth';
import { useSchoolDraft } from '@/store/schoolDraft';
import type { Policies } from '@/types';
import { ROLE_LABELS } from '@/utils/format';
import { requiredText, wholeNumber } from '@/utils/validation';
import { resetDemoData, saveSettings } from './service';
import { SectionCard, type SectionProps } from './shared';

interface RoleRow {
  role: string;
  createdBy: string;
  creates: string;
  access: string;
}
const roleColumns: ColumnDef<RoleRow>[] = [
  {
    header: 'Role',
    accessorKey: 'role',
    enableSorting: false,
    meta: { card: 'title', className: 'font-semibold whitespace-nowrap' },
  },
  { header: 'Created by', accessorKey: 'createdBy', enableSorting: false },
  { header: 'Creates', accessorKey: 'creates', enableSorting: false },
  { header: 'Access', accessorKey: 'access', enableSorting: false },
];

const policySchema = z.object({
  studentAccountsBy: z.enum(['school_admin', 'teacher']),
  publishing: z.enum(['per_creator', 'approval_required']),
  creatorLabel: z.enum(['Content Creator', 'Course Creator']),
  pricePlaceholder: requiredText('price text').max(40, 'Use 40 characters or fewer.'),
  defaultSeatLimit: wholeNumber(1, 100_000, 'Enter 1 to 100,000 seats.'),
  defaultValidityMonths: wholeNumber(1, 60, 'Enter 1 to 60 months.'),
});

export function RolesSection({ settings }: SectionProps) {
  const { policies } = settings;
  const studentOwner = ROLE_LABELS[policies.studentAccountsBy];
  const byAdmin = policies.studentAccountsBy === 'school_admin';
  const rows: RoleRow[] = [
    { role: 'Super Admin', createdBy: 'ALS', creates: `${policies.creatorLabel}s, School Admins`, access: 'Whole platform' },
    { role: policies.creatorLabel, createdBy: 'Super Admin', creates: 'No accounts', access: 'Allocated board, classes and subjects' },
    { role: 'School Admin', createdBy: 'Super Admin', creates: byAdmin ? 'Teachers, students' : 'Teachers', access: 'Own school' },
    { role: 'Teacher', createdBy: 'School Admin', creates: byAdmin ? 'No accounts' : 'Students', access: 'Own classes' },
    { role: 'Student', createdBy: `${studentOwner} (to confirm)`, creates: 'No accounts', access: 'Portal of the enrolled class' },
    { role: 'Parent', createdBy: 'Registers with an email', creates: 'No accounts', access: 'Own children, after guardian verification' },
  ]; // prettier-ignore
  const form = useForm<Policies>({ resolver: zodResolver(policySchema), defaultValues: policies });
  const { errors } = form.formState;
  const save = useMutation(saveSettings, { success: 'Platform rules saved' });
  return (
    <div className="space-y-5">
      <SectionCard
        title="Roles and permissions"
        description="Who creates whom, and what each role can reach."
      >
        <DataTable
          label="Account hierarchy"
          data={rows}
          columns={roleColumns}
          getRowId={(r) => r.role}
          empty=""
        />
        <Note>
          A Student ID or School ID alone never grants a parent access. Role labels are display only; the
          backend must enforce access.
        </Note>
      </SectionCard>
      <SectionCard
        title="Open decisions"
        description="These rules are waiting for confirmation. Change them here and the portal follows."
        saving={save.pending}
        onSubmit={form.handleSubmit((v) => save.run({ policies: v }))}
      >
        <div className="grid gap-x-4 gap-y-5 lg:grid-cols-2">
          <FormField label="Student accounts are created by">
            {(f) => (
              <Select
                {...f}
                {...form.register('studentAccountsBy')}
                options={[
                  { value: 'school_admin', label: 'School Admin' },
                  { value: 'teacher', label: 'Teacher' },
                ]}
              />
            )}
          </FormField>
          <FormField label="Publishing rule" hint="Approval for all blocks new grants of “Publish content”.">
            {(f) => (
              <Select
                {...f}
                {...form.register('publishing')}
                options={[
                  { value: 'per_creator', label: 'Decide per creator' },
                  { value: 'approval_required', label: 'Approval required for all' },
                ]}
              />
            )}
          </FormField>
          <FormField label="Name of the creator role">
            {(f) => (
              <Select
                {...f}
                {...form.register('creatorLabel')}
                options={['Content Creator', 'Course Creator'].map((v) => ({ value: v, label: v }))}
              />
            )}
          </FormField>
          <FormField label="Text shown instead of prices" error={errors.pricePlaceholder?.message}>
            {(f) => <Input {...f} {...form.register('pricePlaceholder')} />}
          </FormField>
          <FormField label="Default seat limit" error={errors.defaultSeatLimit?.message}>
            {(f) => (
              <Input {...f} {...form.register('defaultSeatLimit', { valueAsNumber: true })} type="number" />
            )}
          </FormField>
          <FormField label="Default plan length (months)" error={errors.defaultValidityMonths?.message}>
            {(f) => (
              <Input
                {...f}
                {...form.register('defaultValidityMonths', { valueAsNumber: true })}
                type="number"
              />
            )}
          </FormField>
        </div>
      </SectionCard>
    </div>
  );
}

export function AuditSection() {
  const query = useQuery('activity', listActivity);
  const [state, setState] = useUrlState({ page: '1' });
  return (
    <SectionCard title="Audit log" description="Every change made in the demo, newest first.">
      <QueryView query={query} what="the audit log">
        {(data) => (
          <ActivityList
            entries={data}
            empty="Nothing logged yet."
            page={Number(state.page)}
            onPageChange={(p) => setState({ page: String(p) })}
          />
        )}
      </QueryView>
    </SectionCard>
  );
}

const INTEGRATIONS = [
  ['Payment gateway', 'Collect subscription payments'],
  ['Email and SMS', 'Invitations, resets and announcements'],
  ['Exam engine', 'Timed online exams'],
  ['Single sign-on', 'One sign-in across all ALS portals'],
  ['School ERP', 'Sync students, teachers and classes'],
];

export function IntegrationsSection() {
  return (
    <SectionCard title="Integrations" description="Nothing is connected in Phase 1.">
      <ul className="divide-y divide-line">
        {INTEGRATIONS.map(([name, detail]) => (
          <li key={name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block font-semibold">{name}</span>
              <span className="text-[13px] text-muted">{detail}</span>
            </span>
            <Chip>Phase 2</Chip>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Connect ${name}`}
              disabledReason={`${name} is planned for Phase 2.`}
            >
              Connect
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export function ResetSection() {
  const [confirming, setConfirming] = useState(false);
  const updateUser = useAuth((s) => s.updateUser);
  const clearDraft = useSchoolDraft((s) => s.clear);
  const reset = useMutation(resetDemoData, {
    success: 'Demo data restored',
    onSuccess: (user) => {
      updateUser(user);
      clearDraft();
      setConfirming(false);
    },
  });
  return (
    <SectionCard title="Reset demo data" description="Restores the original sample data in this browser.">
      <p>
        Schools, creators, packages, settings, passwords and drafts you changed go back to their starting
        values. You stay signed in.
      </p>
      <Button variant="destructive" onClick={() => setConfirming(true)}>
        Reset demo data
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Reset all demo data?"
          description="Every change you made in this browser will be removed. This cannot be undone."
          confirmLabel="Reset demo data"
          destructive
          loading={reset.pending}
          onConfirm={() => reset.run()}
          onClose={() => setConfirming(false)}
        />
      )}
    </SectionCard>
  );
}
