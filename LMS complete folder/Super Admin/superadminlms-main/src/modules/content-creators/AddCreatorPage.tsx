import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { CopyRow, DetailRows, Note, PageHeader, SuccessCard } from '@/components/common/display';
import { CardsSkeleton, QueryView } from '@/components/common/states';
import { STEP_FORM, Stepper, useUnsavedGuard, WizardCard } from '@/components/common/Wizard';
import { FormError } from '@/components/forms/FormField';
import { Button, LinkButton } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies, useSettings } from '@/hooks/useSettings';
import { groupPermissions } from '@/config/permissions';
import { listBoards } from '@/modules/curriculum/service';
import { personSchema, PersonFields } from '@/modules/schools/AdminFields';
import type { AdminInput, Allocation, Board, CreatorView } from '@/types';
import { classRange } from '@/utils/format';
import { AllocationFields, allocationSchema } from './AllocationFields';
import { levelsLabel, levelsOfClasses } from './levels';
import { APPROVAL_REQUIRED, DEFAULT_PERMISSIONS, PERMISSIONS } from './permissions';
import { createCreator, getNextCreatorId } from './service';

const STEPS = ['Personal details', 'Allocation', 'Permissions', 'Review'];

export function AddCreatorPage() {
  const { creatorLabel } = usePolicies();
  const settings = useSettings();
  usePage('Add Creator', [{ label: `${creatorLabel}s`, to: '/creators' }, { label: 'Add Creator' }]);
  const [created, setCreated] = useState<CreatorView | null>(null);
  const query = useQuery('add-creator', async () => {
    const [boards, next] = await Promise.all([listBoards(), getNextCreatorId()]);
    return { boards, nextId: next.id };
  });
  return (
    <>
      <PageHeader
        title={`Add ${creatorLabel}`}
        subtitle="Create a creator account and allocate the curriculum they can author."
      />
      {created ? (
        <SuccessCard
          title={`${created.name} can start writing`}
          actions={
            <>
              <LinkButton to="/creators">Back to creators</LinkButton>
              <Button variant="secondary" onClick={() => setCreated(null)}>
                Add another
              </Button>
            </>
          }
        >
          <CopyRow label="Creator ID" value={created.id} />
          <Note tone="warning" className="!mt-4 text-center">
            Invitation and temporary password are simulated in this phase.
          </Note>
        </SuccessCard>
      ) : (
        <QueryView query={query} what="the curriculum" skeleton={<CardsSkeleton />}>
          {(data) =>
            settings ? (
              <CreatorWizard
                boards={data.boards}
                nextId={data.nextId}
                defaultBoard={settings.academic.boardId}
                onCreated={setCreated}
              />
            ) : (
              <CardsSkeleton />
            )
          }
        </QueryView>
      )}
    </>
  );
}

function CreatorWizard({
  boards,
  nextId,
  defaultBoard,
  onCreated,
}: {
  boards: Board[];
  nextId: string;
  defaultBoard: string;
  onCreated: (c: CreatorView) => void;
}) {
  const navigate = useNavigate();
  const approvalRequired = usePolicies().publishing === 'approval_required';
  const [step, setStep] = useState(0);
  const person = useForm<AdminInput>({
    resolver: zodResolver(personSchema),
    defaultValues: { name: '', email: '', mobile: '' },
  });
  const allocation = useForm<Allocation>({
    resolver: zodResolver(allocationSchema),
    defaultValues: { boardId: defaultBoard, classes: [], subjects: [] },
  });
  const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS);
  const guard = useUnsavedGuard(person.formState.isDirty || allocation.formState.isDirty);
  const create = useMutation(createCreator, {
    inlineError: true,
    success: (c) => `${c.name} added`,
    onSuccess: onCreated,
  });

  const next = () => setStep(step + 1);
  const submit = [
    person.handleSubmit(next),
    allocation.handleSubmit(next),
    next,
    () => create.run({ ...person.getValues(), allocation: allocation.getValues(), permissions }),
  ][step];
  const a = allocation.getValues();

  return (
    <>
      <Stepper steps={STEPS} current={step} />
      <WizardCard
        narrow
        step={step}
        title={['Personal details', 'Curriculum allocation', 'Permissions', 'Review'][step]}
        onCancel={() => navigate('/creators')}
        onBack={step ? () => setStep(step - 1) : undefined}
        nextLabel={step === 3 ? 'Create creator' : 'Next'}
        loading={create.pending}
      >
        <form
          id={STEP_FORM}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {step === 0 && <PersonFields form={person} />}
          {step === 1 && <AllocationFields form={allocation} boards={boards} />}
          {step === 2 && (
            <div className="space-y-5">
              {groupPermissions(PERMISSIONS).map(({ group, items }) => (
                <fieldset key={group} className="space-y-3 md:space-y-4">
                  <legend className="mb-2 text-sm font-semibold">{group}</legend>
                  {items.map((p) => {
                    const blocked = p.key === 'publish' && approvalRequired;
                    return (
                      <label
                        key={p.key}
                        className="flex cursor-pointer items-center justify-between gap-4 rounded-card border border-line px-4 py-3 hover:bg-subtle"
                      >
                        <span className="leading-snug">
                          <span className="block font-semibold">{p.title}</span>
                          <span className="block text-[13px] text-muted">
                            {blocked ? APPROVAL_REQUIRED : p.detail}
                          </span>
                        </span>
                        <Checkbox
                          className="size-[22px]"
                          checked={permissions[p.key]}
                          disabled={blocked}
                          onChange={(e) => setPermissions({ ...permissions, [p.key]: e.target.checked })}
                        />
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            </div>
          )}
          {step === 3 && (
            <>
              <FormError message={create.error} />
              <div className="rounded-card border border-line p-4">
                <DetailRows
                  rows={[
                    ['Name', person.getValues('name')],
                    ['Email', person.getValues('email')],
                    ['Mobile', person.getValues('mobile')],
                    ['Board', boards.find((b) => b.id === a.boardId)?.name],
                    ['School levels', levelsLabel(levelsOfClasses(a.classes))],
                    ['Classes', classRange(a.classes)],
                    ['Subjects', a.subjects.join(', ')],
                    [
                      'Permissions',
                      PERMISSIONS.filter((p) => permissions[p.key])
                        .map((p) => p.title)
                        .join('; ') || 'None',
                    ],
                    ['Creator ID', nextId],
                  ]}
                />
              </div>
            </>
          )}
        </form>
      </WizardCard>
      {guard.dialog}
    </>
  );
}
