import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type UseFormReturn } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { CopyRow, DetailRows, IdPreview, Note, PageHeader, SuccessCard } from '@/components/common/display';
import { CardsSkeleton, QueryView } from '@/components/common/states';
import { Chip } from '@/components/common/StatusChip';
import { STEP_FORM, Stepper, WizardCard } from '@/components/common/Wizard';
import { FieldGroup, FormError, FormField } from '@/components/forms/FormField';
import { ClassChips } from '@/components/forms/ToggleChips';
import { Button, LinkButton } from '@/components/ui/button';
import { DatePicker, Input, Select } from '@/components/ui/controls';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ACADEMIC_YEARS } from '@/config/policies';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies, useSettings } from '@/hooks/useSettings';
import { listBoards } from '@/modules/curriculum/service';
import { listPackages } from '@/modules/packages/service';
import { useSchoolDraft, type SchoolDraft } from '@/store/schoolDraft';
import type { Board, CreateSchoolResult, PackageView } from '@/types';
import { cn } from '@/utils/cn';
import { addDays, addMonths, formatDate, today } from '@/utils/dates';
import { classesLabel, formatNumber, plural, ROLE_LABELS } from '@/utils/format';
import { wholeNumber } from '@/utils/validation';
import { personSchema, PersonFields } from './AdminFields';
import { detailsSchema, SchoolDetailFields } from './SchoolDetailFields';
import { createSchool, getNextSchoolIds } from './service';

const STEPS = ['School details', 'Academic', 'Package', 'Admin', 'Review'];

interface Lookups {
  boards: Board[];
  packages: PackageView[];
  ids: { schoolId: string; adminId: string };
}

export function AddSchoolPage() {
  usePage('Add School', [{ label: 'School Management', to: '/schools' }, { label: 'Add School' }]);
  const hasDraft = useSchoolDraft((s) => Object.keys(s.draft).length > 0);
  const settings = useSettings();
  const [created, setCreated] = useState<CreateSchoolResult | null>(null);
  const query = useQuery('add-school', async (): Promise<Lookups> => {
    const [boards, packages, ids] = await Promise.all([listBoards(), listPackages(), getNextSchoolIds()]);
    return { boards, packages, ids };
  });

  return (
    <>
      <PageHeader
        title="Add School"
        subtitle="Onboard a school and create its first School Admin account."
        actions={hasDraft && !created && <Chip>Draft saved on this device</Chip>}
      />
      {created ? (
        <SuccessCard
          title={`${created.schoolName} is ready`}
          description="The school and its admin account were created in demo data."
          actions={
            <>
              <LinkButton to={`/schools/${created.schoolId}`}>View school</LinkButton>
              <LinkButton variant="secondary" to="/schools">
                Back to list
              </LinkButton>
              <Button variant="secondary" onClick={() => setCreated(null)}>
                Add another school
              </Button>
            </>
          }
        >
          <CopyRow label="School ID" value={created.schoolId} />
          <CopyRow label="Admin ID" value={created.adminId} />
          <CopyRow label="Temporary password" value={created.temporaryPassword} />
          <Note tone="warning" className="!mt-4 text-center">
            Simulated credential issue. In production the admin gets a one-time password that expires.
          </Note>
        </SuccessCard>
      ) : (
        <QueryView query={query} what="boards and packages" skeleton={<CardsSkeleton />}>
          {(lookups) =>
            settings ? <SchoolWizard lookups={lookups} onCreated={setCreated} /> : <CardsSkeleton />
          }
        </QueryView>
      )}
    </>
  );
}

function SchoolWizard({
  lookups,
  onCreated,
}: {
  lookups: Lookups;
  onCreated: (r: CreateSchoolResult) => void;
}) {
  const { draft, step, setStep, clear } = useSchoolDraft();
  const [cancelling, setCancelling] = useState(false);
  const navigate = useNavigate();
  const create = useMutation(createSchool, {
    inlineError: true,
    success: (r) => `${r.schoolName} created`,
    onSuccess: (r) => {
      clear();
      onCreated(r);
    },
  });
  const complete = draft.details && draft.academic && draft.plan && draft.admin;
  // A damaged or partly cleared draft goes back to the first step with missing data.
  const current = step === 4 && !complete ? 0 : Math.min(step, 4);
  const next = () => setStep(current + 1);

  const cancel = () => (Object.keys(draft).length ? setCancelling(true) : navigate('/schools'));
  const card = { step: current, onCancel: cancel, onBack: current ? () => setStep(current - 1) : undefined };

  return (
    <>
      <Stepper steps={STEPS} current={current} />
      {current === 0 && (
        <WizardCard title="School details" {...card}>
          <DetailsStep onNext={next} />
        </WizardCard>
      )}
      {current === 1 && (
        <WizardCard title="Academic setup" {...card}>
          <AcademicStep lookups={lookups} onNext={next} />
        </WizardCard>
      )}
      {current === 2 && (
        <WizardCard title="Package and access" {...card}>
          <PackageStep lookups={lookups} onNext={next} />
        </WizardCard>
      )}
      {current === 3 && (
        <WizardCard title="First School Admin" {...card}>
          <AdminStep lookups={lookups} onNext={next} />
        </WizardCard>
      )}
      {current === 4 && complete && (
        <WizardCard title="Review and create" {...card} nextLabel="Create School" loading={create.pending}>
          <form
            id={STEP_FORM}
            onSubmit={(e) => {
              e.preventDefault();
              void create.run({
                school: { ...draft.details!, ...draft.academic! },
                plan: draft.plan!,
                admin: draft.admin!,
              });
            }}
          >
            <FormError message={create.error} />
            <Review draft={draft as SchoolDraft} lookups={lookups} onEdit={setStep} />
          </form>
        </WizardCard>
      )}
      {cancelling && (
        <ConfirmDialog
          title="Discard this draft?"
          description="Everything you entered for this school will be removed. To finish later, keep the draft and use the menu to leave."
          confirmLabel="Discard draft"
          cancelLabel="Keep draft"
          destructive
          onConfirm={() => {
            clear();
            navigate('/schools');
          }}
          onClose={() => setCancelling(false)}
        />
      )}
    </>
  );
}

/** Saves every change of a step in the draft, finished or not. */
function useDraftSync<T extends FieldValues>(form: UseFormReturn<T>, save: (value: T) => void) {
  useEffect(() => {
    const subscription = form.watch(() => save(form.getValues()));
    return () => subscription.unsubscribe();
    // The form object is stable for the life of a step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function StepForm({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      id={STEP_FORM}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}

function DetailsStep({ onNext }: { onNext: () => void }) {
  const { draft, save } = useSchoolDraft();
  const form = useForm<SchoolDraft['details']>({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      name: '',
      city: '',
      address: '',
      contactPerson: '',
      phone: '',
      email: '',
      ...draft.details,
    },
  });
  useDraftSync(form, (v) => save('details', v));
  return (
    <StepForm
      onSubmit={form.handleSubmit((v) => {
        save('details', v);
        onNext();
      })}
    >
      <SchoolDetailFields form={form} />
    </StepForm>
  );
}

const academicSchema = z.object({
  boardId: z.string().min(1, 'Choose a board.'),
  academicYear: z.string().min(1, 'Choose an academic year.'),
  classes: z.array(z.number()).min(1, 'Select at least one class.'),
});

function AcademicStep({ lookups, onNext }: { lookups: Lookups; onNext: () => void }) {
  const { draft, save } = useSchoolDraft();
  const defaults = useSettings()!.academic;
  const form = useForm<SchoolDraft['academic']>({
    resolver: zodResolver(academicSchema),
    defaultValues: {
      boardId: defaults.boardId,
      academicYear: defaults.academicYear,
      classes: [],
      ...draft.academic,
    },
  });
  useDraftSync(form, (v) => save('academic', v));
  const { errors, isSubmitted } = form.formState;
  return (
    <StepForm
      onSubmit={form.handleSubmit((v) => {
        save('academic', v);
        onNext();
      })}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Board" required error={errors.boardId?.message}>
          {(f) => (
            <Select
              {...f}
              {...form.register('boardId')}
              options={lookups.boards.map((b) => ({ value: b.id, label: b.fullName }))}
            />
          )}
        </FormField>
        <FormField label="Academic year" required error={errors.academicYear?.message}>
          {(f) => (
            <Select
              {...f}
              {...form.register('academicYear')}
              options={ACADEMIC_YEARS.map((y) => ({ value: y, label: y }))}
            />
          )}
        </FormField>
      </div>
      <FieldGroup label="Classes offered" required hint="Tap to select" error={errors.classes?.message}>
        <ClassChips
          value={form.watch('classes')}
          onChange={(v) => form.setValue('classes', v, { shouldValidate: isSubmitted })}
        />
      </FieldGroup>
      <IdPreview label="Generated School ID (preview)" value={lookups.ids.schoolId} />
    </StepForm>
  );
}

const planSchema = z
  .object({
    packageIds: z.array(z.string()).min(1, 'Select at least one package.'),
    seatLimit: wholeNumber(1, 100_000, 'Enter a student limit from 1 to 100,000.'),
    startsAt: z.string().min(1, 'Choose a start date.'),
    endsAt: z.string().min(1, 'Choose an end date.'),
  })
  .refine((v) => v.endsAt > v.startsAt, { path: ['endsAt'], message: 'Choose a date after the start date.' })
  .refine((v) => v.endsAt > today(), { path: ['endsAt'], message: 'Choose a date in the future.' });

function PackageStep({ lookups, onNext }: { lookups: Lookups; onNext: () => void }) {
  const { draft, save } = useSchoolDraft();
  const { defaultSeatLimit, defaultValidityMonths } = usePolicies();
  const form = useForm<SchoolDraft['plan']>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      packageIds: [],
      seatLimit: defaultSeatLimit,
      startsAt: today(),
      endsAt: addDays(addMonths(today(), defaultValidityMonths), -1),
      ...draft.plan,
    },
  });
  useDraftSync(form, (v) => save('plan', v));
  const { errors, isSubmitted } = form.formState;
  const selected = form.watch('packageIds');
  return (
    <StepForm
      onSubmit={form.handleSubmit((v) => {
        save('plan', v);
        onNext();
      })}
    >
      <div role="group" aria-label="Packages">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {lookups.packages.map((p) => {
            const on = selected.includes(p.id);
            const draftPackage = p.status !== 'published';
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                disabled={draftPackage}
                className={cn(
                  'rounded-card border-2 p-4 text-left transition-colors duration-hover disabled:cursor-not-allowed disabled:bg-subtle',
                  on ? 'border-primary bg-info-soft/50' : 'border-line enabled:hover:border-primary/50',
                )}
                onClick={() =>
                  form.setValue('packageIds', on ? selected.filter((x) => x !== p.id) : [...selected, p.id], {
                    shouldValidate: isSubmitted,
                  })
                }
              >
                <span className="block font-heading text-[15px] font-semibold">{p.name}</span>
                <span className="mt-0.5 block text-[13px] text-muted">
                  {classesLabel(p.classes)} · {plural(p.courses.length, 'course')}
                </span>
                <span
                  className={cn(
                    'mt-1 block text-xs font-semibold',
                    draftPackage ? 'text-muted' : 'text-primary',
                  )}
                >
                  {draftPackage ? 'Draft. Publish it first.' : on ? 'Selected' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>
        {errors.packageIds && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-error">
            {errors.packageIds.message}
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField label="Student limit" required error={errors.seatLimit?.message}>
          {(f) => (
            <Input {...f} {...form.register('seatLimit', { valueAsNumber: true })} type="number" min={1} />
          )}
        </FormField>
        <FormField label="Valid from" error={errors.startsAt?.message}>
          {(f) => <DatePicker {...f} {...form.register('startsAt')} />}
        </FormField>
        <FormField label="Valid until" error={errors.endsAt?.message}>
          {(f) => <DatePicker {...f} {...form.register('endsAt')} />}
        </FormField>
      </div>
      <p className="text-[13px] text-muted">
        Course access follows the selected packages. Pricing rules are pending approval, so no price is set
        here.
      </p>
    </StepForm>
  );
}

function AdminStep({ lookups, onNext }: { lookups: Lookups; onNext: () => void }) {
  const { draft, save } = useSchoolDraft();
  const { studentAccountsBy } = usePolicies();
  const form = useForm<SchoolDraft['admin']>({
    resolver: zodResolver(personSchema),
    defaultValues: { name: '', email: '', mobile: '', ...draft.admin },
  });
  useDraftSync(form, (v) => save('admin', v));
  return (
    <StepForm
      onSubmit={form.handleSubmit((v) => {
        save('admin', v);
        onNext();
      })}
    >
      <PersonFields form={form} />
      <IdPreview label="Generated Admin ID" value={lookups.ids.adminId} />
      <p className="text-[13px] text-muted">
        {studentAccountsBy === 'school_admin'
          ? 'The admin will create teachers and students for this school from the School Admin portal.'
          : `The admin will create teachers from the School Admin portal. Student accounts are created by the ${ROLE_LABELS.teacher}.`}
      </p>
    </StepForm>
  );
}

function Review({
  draft,
  lookups,
  onEdit,
}: {
  draft: SchoolDraft;
  lookups: Lookups;
  onEdit: (step: number) => void;
}) {
  const { details, academic, plan, admin } = draft;
  const cards: { title: string; step: number; rows: [string, string][] }[] = [
    {
      title: 'School',
      step: 0,
      rows: [
        ['Name', details.name],
        ['City', details.city],
        ['Address', details.address],
        ['Contact', details.contactPerson || 'Not added'],
        ['Email', details.email],
        ['Phone', details.phone],
        ['Logo', details.logoName ?? 'Not added'],
      ],
    },
    {
      title: 'Academic',
      step: 1,
      rows: [
        ['Board', lookups.boards.find((b) => b.id === academic.boardId)?.name ?? ''],
        ['Year', academic.academicYear],
        ['Classes', classesLabel(academic.classes)],
        ['School ID', lookups.ids.schoolId],
      ],
    },
    {
      title: 'Package',
      step: 2,
      rows: [
        ['Packages', plan.packageIds.map((id) => lookups.packages.find((p) => p.id === id)?.name).join(', ')],
        ['Student limit', formatNumber(plan.seatLimit)],
        ['Validity', `${formatDate(plan.startsAt)} to ${formatDate(plan.endsAt)}`],
      ],
    },
    {
      title: 'School Admin',
      step: 3,
      rows: [
        ['Name', admin.name],
        ['Email', admin.email],
        ['Mobile', admin.mobile],
        ['Admin ID', lookups.ids.adminId],
      ],
    },
  ];
  return (
    <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <section
          key={c.title}
          aria-label={c.title}
          className="rounded-card border border-line p-4 text-[13px]"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-sm">{c.title}</h3>
            <Button variant="ghost" size="sm" aria-label={`Edit ${c.title}`} onClick={() => onEdit(c.step)}>
              Edit
            </Button>
          </div>
          <DetailRows rows={c.rows} />
        </section>
      ))}
    </div>
  );
}
