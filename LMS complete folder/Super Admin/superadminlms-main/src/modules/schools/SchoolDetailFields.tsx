import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { FileUpload } from '@/components/forms/FileUpload';
import { FormField } from '@/components/forms/FormField';
import { Input } from '@/components/ui/controls';
import type { SchoolInput } from '@/types';
import { cn } from '@/utils/cn';
import { emailField, phoneField, requiredText } from '@/utils/validation';

export const detailsSchema = z.object({
  name: requiredText('school name'),
  city: requiredText('city'),
  address: requiredText('address'),
  contactPerson: z.string().trim(),
  phone: phoneField('phone number'),
  email: emailField('school email'),
  logoName: z.string().optional(),
});

/** School fields shared by the Add School wizard and the edit dialog. */
export function SchoolDetailFields({
  form,
  compact,
}: {
  form: UseFormReturn<SchoolInput>;
  compact?: boolean;
}) {
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <div className={cn('grid gap-x-4 gap-y-[18px]', compact ? 'sm:grid-cols-2' : 'md:grid-cols-3')}>
      <FormField label="School name" required error={errors.name?.message}>
        {(f) => <Input {...f} {...register('name')} autoComplete="off" />}
      </FormField>
      <FormField label="City" required error={errors.city?.message}>
        {(f) => <Input {...f} {...register('city')} autoComplete="off" />}
      </FormField>
      <FormField label="Address" required className="col-span-full" error={errors.address?.message}>
        {(f) => <Input {...f} {...register('address')} autoComplete="off" />}
      </FormField>
      <FormField label="Contact person" error={errors.contactPerson?.message}>
        {(f) => <Input {...f} {...register('contactPerson')} autoComplete="off" />}
      </FormField>
      <FormField label="Phone" required error={errors.phone?.message}>
        {(f) => <Input {...f} {...register('phone')} type="tel" autoComplete="off" />}
      </FormField>
      <FormField label="School email" required error={errors.email?.message}>
        {(f) => <Input {...f} {...register('email')} type="email" autoComplete="off" />}
      </FormField>
      <FileUpload
        label="School logo"
        fileName={form.watch('logoName')}
        onChange={(name) => form.setValue('logoName', name, { shouldDirty: true })}
      />
    </div>
  );
}
