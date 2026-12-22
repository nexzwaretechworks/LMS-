import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { CopyRow, IdPreview, Note } from '@/components/common/display';
import { QueryView, Skeleton } from '@/components/common/states';
import { FormError, FormField } from '@/components/forms/FormField';
import { PermissionToggles } from '@/components/forms/PermissionToggles';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/controls';
import { Modal } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { personSchema, PersonFields } from '@/modules/schools/AdminFields';
import { listSchools } from '@/modules/schools/service';
import type { AdminInput, SchoolAdminView, SchoolView } from '@/types';
import { DEFAULT_ADMIN_PERMISSIONS, ADMIN_PERMISSIONS } from './permissions';
import { createSchoolAdmin, getNextAdminId, updateSchoolAdmin } from './service';

/** Add a School Admin to any school, or edit one: name, email, mobile and school. */
export function AdminFormModal({
  admin,
  schoolId,
  onClose,
}: {
  /** Leave out to add a new admin. */
  admin?: SchoolAdminView;
  /** School chosen at the start when adding. */
  schoolId?: string;
  onClose: () => void;
}) {
  const schools = useQuery('schools', listSchools);
  const [issued, setIssued] = useState<{ id: string; temporaryPassword: string; name: string } | null>(null);
  return (
    <Modal
      wide
      title={issued ? `${issued.name} is invited` : admin ? `Edit ${admin.name}` : 'Add School Admin'}
      onClose={onClose}
      footer={issued && <Button onClick={onClose}>Done</Button>}
    >
      {issued ? (
        <div className="space-y-2.5">
          <CopyRow label="Admin ID" value={issued.id} />
          <CopyRow label="Temporary password" value={issued.temporaryPassword} />
          <Note tone="warning">
            Simulated credential issue. In production the admin gets a one-time password that expires. This
            demo does not create a sign-in for the School Admin portal.
          </Note>
        </div>
      ) : (
        <QueryView query={schools} what="schools" skeleton={<Skeleton className="h-4 w-1/2" />}>
          {(data) => (
            <AdminForm
              schools={data}
              admin={admin}
              initialSchool={admin?.schoolId ?? schoolId ?? ''}
              onClose={onClose}
              onIssued={setIssued}
            />
          )}
        </QueryView>
      )}
    </Modal>
  );
}

function AdminForm({
  schools,
  admin,
  initialSchool,
  onClose,
  onIssued,
}: {
  schools: SchoolView[];
  admin?: SchoolAdminView;
  initialSchool: string;
  onClose: () => void;
  onIssued: (r: { id: string; temporaryPassword: string; name: string }) => void;
}) {
  const [schoolId, setSchoolId] = useState(initialSchool);
  const [schoolError, setSchoolError] = useState<string>();
  const [permissions, setPermissions] = useState(DEFAULT_ADMIN_PERMISSIONS);
  const form = useForm<AdminInput>({
    resolver: zodResolver(personSchema),
    defaultValues: admin
      ? { name: admin.name, email: admin.email, mobile: admin.mobile }
      : { name: '', email: '', mobile: '' },
  });
  const nextId = useQuery(!admin && schoolId ? `next-admin:${schoolId}` : null, () =>
    getNextAdminId(schoolId),
  );
  const create = useMutation(createSchoolAdmin, {
    inlineError: true,
    success: (_, input) => `${input.name} added as School Admin`,
    onSuccess: (r, input) => onIssued({ ...r, name: input.name }),
  });
  const update = useMutation(updateSchoolAdmin, {
    inlineError: true,
    success: (a) => `${a.name} saved`,
    onSuccess: onClose,
  });
  const save = admin ? update : create;
  const moving = admin && schoolId !== admin.schoolId;

  const validated = form.handleSubmit((person) => {
    if (!schoolId) return;
    if (admin) void update.run(admin.id, { ...person, schoolId });
    else void create.run({ ...person, schoolId, permissions });
  });
  // Shows the school error together with the other field errors.
  const submit = (e: FormEvent) => {
    if (!schoolId) setSchoolError('Choose a school.');
    void validated(e);
  };

  return (
    <form noValidate aria-label={admin ? 'Edit School Admin' : 'Add School Admin'} onSubmit={submit}>
      <div className="space-y-5">
        <FormError message={save.error} />
        <FormField label="School" required error={schoolError} className="max-w-[420px]">
          {(f) => (
            <Select
              {...f}
              value={schoolId}
              placeholder="Choose a school"
              onChange={(e) => {
                setSchoolId(e.target.value);
                setSchoolError(undefined);
              }}
              options={schools.map((s) => ({
                value: s.id,
                label: `${s.name}, ${s.city}${s.status === 'suspended' ? ' (suspended)' : ''}`,
              }))}
            />
          )}
        </FormField>
        <PersonFields form={form} />
        {moving && (
          <Note tone="warning">
            {admin.name} moves to {schools.find((s) => s.id === schoolId)?.name}. Their Admin ID {admin.id},
            sign-in and permissions stay the same.
          </Note>
        )}
        {!admin && (
          <>
            <PermissionToggles
              defs={ADMIN_PERMISSIONS}
              value={permissions}
              onChange={(key, on) => setPermissions({ ...permissions, [key]: on })}
            />
            {schoolId && <IdPreview label="Generated Admin ID" value={nextId.data?.id} />}
          </>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.pending}>
          {admin ? 'Save changes' : 'Add School Admin'}
        </Button>
      </div>
    </form>
  );
}
