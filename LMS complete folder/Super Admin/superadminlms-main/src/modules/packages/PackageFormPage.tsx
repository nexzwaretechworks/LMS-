import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Note, PageHeader, ProgressBar } from '@/components/common/display';
import { CardsSkeleton, EmptyState, QueryView } from '@/components/common/states';
import { STEP_FORM, useUnsavedGuard, WizardCard } from '@/components/common/Wizard';
import { FieldGroup, FormError, FormField } from '@/components/forms/FormField';
import { ClassChips, PillChips } from '@/components/forms/ToggleChips';
import { Button } from '@/components/ui/button';
import { Checkbox, Input, Textarea } from '@/components/ui/controls';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { listContent } from '@/modules/content-library/service';
import { listBoards } from '@/modules/curriculum/service';
import type { Board, ContentItem, Package, PackageInput, PackageView } from '@/types';
import { CONTENT_TYPE_LABELS } from '@/utils/format';
import { requiredText, wholeNumber } from '@/utils/validation';
import { FEATURES } from './features';
import { PackageSummary } from './PackagesPage';
import { createPackage, getPackage, updatePackage } from './service';

const STEPS = ['Basics', 'Classes and subjects', 'Courses', 'Features and limits', 'Preview'];
const STEP_FIELDS: (keyof PackageInput)[][] = [
  ['name', 'description'],
  ['boardIds', 'classes', 'subjects'],
  ['courseIds'],
  ['features', 'seatLimit', 'validityMonths'],
  [],
];

const schema = z.object({
  name: requiredText('package name'),
  description: z.string().trim(),
  boardIds: z.array(z.string()).min(1, 'Select at least one board.'),
  classes: z.array(z.number()).min(1, 'Select at least one class.'),
  subjects: z.array(z.string()).min(1, 'Select at least one subject.'),
  courseIds: z.array(z.string()),
  features: z.object({
    games: z.boolean(),
    xp: z.boolean(),
    assessments: z.boolean(),
    competitions: z.boolean(),
    treasure: z.boolean(),
  }),
  seatLimit: wholeNumber(1, 100_000, 'Enter a seat limit from 1 to 100,000.'),
  validityMonths: wholeNumber(1, 60, 'Enter a validity from 1 to 60 months.'),
});

export function PackageFormPage() {
  const { packageId } = useParams();
  const title = packageId ? 'Edit Package' : 'Create Package';
  usePage(title, [{ label: 'Product Packages', to: '/packages' }, { label: title }]);
  const query = useQuery(`package-form:${packageId ?? 'new'}`, async () => {
    const [boards, content, pkg] = await Promise.all([
      listBoards(),
      listContent(),
      packageId ? getPackage(packageId) : null,
    ]);
    return { boards, published: content.filter((c) => c.status === 'published'), pkg };
  });
  if (!query.data) {
    return (
      <>
        <PageHeader title={title} />
        <QueryView query={query} what={packageId ? 'this package' : 'courses'} skeleton={<CardsSkeleton />}>
          {() => null}
        </QueryView>
      </>
    );
  }
  return <PackageForm key={packageId ?? 'new'} title={title} {...query.data} />;
}

function PackageForm({
  title,
  boards,
  published,
  pkg,
}: {
  title: string;
  boards: Board[];
  published: ContentItem[];
  pkg: PackageView | null;
}) {
  const navigate = useNavigate();
  const { defaultSeatLimit, defaultValidityMonths, pricePlaceholder } = usePolicies();
  const [step, setStep] = useState(0);
  const form = useForm<PackageInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: pkg?.name ?? '',
      description: pkg?.description ?? '',
      boardIds: pkg?.boardIds ?? [],
      classes: pkg?.classes ?? [],
      subjects: pkg?.subjects ?? [],
      courseIds: pkg?.courseIds ?? [],
      features: pkg?.features ?? {
        games: true,
        xp: true,
        assessments: true,
        competitions: false,
        treasure: false,
      },
      seatLimit: pkg?.seatLimit ?? defaultSeatLimit,
      validityMonths: pkg?.validityMonths ?? defaultValidityMonths,
    },
  });
  const { errors, isDirty } = form.formState;
  const values = form.watch();
  const guard = useUnsavedGuard(isDirty);
  const [target, setTarget] = useState<Package['status']>('published');
  const save = useMutation(
    (input: PackageInput, status: Package['status']) =>
      pkg ? updatePackage(pkg.id, { ...input, status }) : createPackage({ ...input, status }),
    {
      inlineError: true,
      success: (p) =>
        p.status === 'draft'
          ? `${p.name} saved as a draft`
          : `${p.name} ${pkg?.status === 'published' ? 'saved' : 'published'}`,
      onSuccess: () => {
        guard.allowLeave();
        navigate('/packages');
      },
    },
  );

  const offered = [
    ...new Set(
      boards
        .filter((b) => values.boardIds.includes(b.id))
        .flatMap((b) => b.subjects.filter((s) => s.classes.some((c) => values.classes.includes(c))))
        .map((s) => s.name),
    ),
  ];
  const courses = published.filter(
    (c) =>
      values.boardIds.includes(c.boardId) &&
      values.classes.includes(c.classNo) &&
      values.subjects.includes(c.subject),
  );
  const chosen = courses.filter((c) => values.courseIds.includes(c.id));
  const set = <K extends 'boardIds' | 'classes' | 'subjects' | 'courseIds'>(key: K, value: PackageInput[K]) =>
    form.setValue(key, value as never, { shouldDirty: true, shouldValidate: Boolean(errors[key]) });

  const submit = async (status: Package['status']) => {
    if (step < STEPS.length - 1) {
      if (step === 1) {
        // Keep only choices that still fit the boards and classes.
        form.setValue(
          'subjects',
          values.subjects.filter((s) => offered.includes(s)),
        );
      }
      if (!(await form.trigger(STEP_FIELDS[step], { shouldFocus: true }))) return;
      if (step === 2) form.setValue('courseIds', chosen.map((c) => c.id)); // prettier-ignore
      setStep(step + 1);
      return;
    }
    setTarget(status);
    await form.handleSubmit((v) => save.run({ ...v, courseIds: chosen.map((c) => c.id) }, status))();
  };

  const last = step === STEPS.length - 1;
  const isPublished = pkg?.status === 'published';
  return (
    <>
      <PageHeader
        title={title}
        subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
        actions={
          <Button variant="secondary" onClick={() => navigate('/packages')}>
            Cancel
          </Button>
        }
      />
      <ProgressBar label="Package steps" value={step + 1} max={STEPS.length} className="mb-5 h-1.5" />
      <WizardCard
        narrow
        step={step}
        onBack={step ? () => setStep(step - 1) : undefined}
        nextLabel={last ? (isPublished ? 'Save changes' : 'Publish') : 'Next'}
        nextDisabledReason={
          last && chosen.length === 0 ? 'Add at least one published course before publishing.' : undefined
        }
        loading={save.pending && target === 'published'}
        extraActions={
          last &&
          !isPublished && (
            <Button
              variant="secondary"
              loading={save.pending && target === 'draft'}
              onClick={() => void submit('draft')}
            >
              Save draft
            </Button>
          )
        }
      >
        <form
          id={STEP_FORM}
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit('published');
          }}
        >
          {step === 0 && (
            <>
              <FormField label="Package name" required error={errors.name?.message}>
                {(f) => (
                  <Input
                    {...f}
                    {...form.register('name')}
                    placeholder="e.g. Primary Explorer Plus"
                    autoComplete="off"
                  />
                )}
              </FormField>
              <FormField label="Description" error={errors.description?.message}>
                {(f) => <Textarea {...f} {...form.register('description')} />}
              </FormField>
            </>
          )}
          {step === 1 && (
            <>
              <FieldGroup label="Boards" required error={errors.boardIds?.message}>
                <PillChips
                  options={boards.map((b) => ({ value: b.id, label: b.name }))}
                  value={values.boardIds}
                  onChange={(v) => set('boardIds', v)}
                />
              </FieldGroup>
              <FieldGroup label="Classes" required error={errors.classes?.message}>
                <ClassChips value={values.classes} onChange={(v) => set('classes', v)} />
              </FieldGroup>
              <FieldGroup
                label="Subjects"
                required
                hint="From the Curriculum of the selected boards"
                error={errors.subjects?.message}
              >
                {offered.length ? (
                  <PillChips
                    options={offered.map((s) => ({ value: s, label: s }))}
                    value={values.subjects}
                    onChange={(v) => set('subjects', v)}
                  />
                ) : (
                  <p className="text-[13px] text-muted">Select boards and classes to see their subjects.</p>
                )}
              </FieldGroup>
            </>
          )}
          {step === 2 && (
            <>
              <Note>Only published content that matches the boards, classes and subjects is listed.</Note>
              {courses.length === 0 ? (
                <EmptyState message="No published courses match yet. Continue and save a draft, or approve content in the library first." />
              ) : (
                <fieldset className="space-y-2">
                  <legend className="mb-1.5 text-[13px] font-semibold">
                    Courses ({chosen.length} of {courses.length} selected)
                  </legend>
                  {courses.map((c) => (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-3.5 py-2.5 hover:bg-subtle has-[:checked]:border-primary"
                    >
                      <Checkbox
                        checked={values.courseIds.includes(c.id)}
                        onChange={(e) =>
                          set(
                            'courseIds',
                            e.target.checked
                              ? [...values.courseIds, c.id]
                              : values.courseIds.filter((id) => id !== c.id),
                          )
                        }
                      />
                      <span className="leading-snug">
                        <span className="block font-semibold">{c.title}</span>
                        <span className="text-[13px] text-muted">
                          {CONTENT_TYPE_LABELS[c.type]} · {boards.find((b) => b.id === c.boardId)?.name} ·
                          Class {c.classNo} · {c.subject}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="mb-1.5 text-[13px] font-semibold">Features</legend>
                {FEATURES.map((f) => (
                  <label
                    key={f.key}
                    className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-3.5 py-2.5 hover:bg-subtle has-[:checked]:border-primary"
                  >
                    <Checkbox {...form.register(`features.${f.key}`)} />
                    <span className="leading-snug">
                      <span className="block font-semibold">{f.label}</span>
                      <span className="text-[13px] text-muted">{f.detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="grid gap-4 md:grid-cols-3">
                <FormField label="Seat limit" required error={errors.seatLimit?.message}>
                  {(f) => (
                    <Input
                      {...f}
                      {...form.register('seatLimit', { valueAsNumber: true })}
                      type="number"
                      min={1}
                    />
                  )}
                </FormField>
                <FormField label="Validity (months)" required error={errors.validityMonths?.message}>
                  {(f) => (
                    <Input
                      {...f}
                      {...form.register('validityMonths', { valueAsNumber: true })}
                      type="number"
                      min={1}
                      max={60}
                    />
                  )}
                </FormField>
                <FormField label="Price" hint="Unavailable until pricing is approved.">
                  {(f) => <Input {...f} value={pricePlaceholder} disabled readOnly />}
                </FormField>
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <FormError message={save.error} />
              <h2 className="text-[19px]">{values.name}</h2>
              <PackageSummary pkg={values} courses={chosen} />
            </>
          )}
        </form>
      </WizardCard>
      {guard.dialog}
    </>
  );
}
