import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import type { SchoolInput, SchoolView } from '@/types';
import { detailsSchema, SchoolDetailFields } from './SchoolDetailFields';
import { updateSchool } from './service';

export function EditSchoolModal({ school, onClose }: { school: SchoolView; onClose: () => void }) {
  const { name, city, address, contactPerson, phone, email, logoName } = school;
  const form = useForm<SchoolInput>({
    resolver: zodResolver(detailsSchema),
    defaultValues: { name, city, address, contactPerson, phone, email, logoName },
  });
  const save = useMutation(updateSchool, {
    inlineError: true,
    success: 'School details saved',
    onSuccess: onClose,
  });
  return (
    <Modal
      title={`Edit ${school.name}`}
      description={`${school.id} · ${school.boardName}`}
      wide
      onClose={onClose}
    >
      <form noValidate onSubmit={form.handleSubmit((v) => save.run(school.id, v))}>
        <FormError message={save.error} />
        <SchoolDetailFields form={form} compact />
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.pending}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
