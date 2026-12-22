import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/forms/FormField';
import { Input } from '@/components/ui/controls';
import type { AdminInput } from '@/types';
import { emailField, phoneField, requiredText } from '@/utils/validation';

export const personSchema = z.object({
  name: requiredText('full name'),
  email: emailField(),
  mobile: phoneField(),
});

/** Name, email and mobile. Shared by School Admins and creators. */
export function PersonFields({ form }: { form: UseFormReturn<AdminInput> }) {
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <div className="grid gap-x-4 gap-y-[18px] md:grid-cols-3">
      <FormField label="Full name" required error={errors.name?.message}>
        {(f) => <Input {...f} {...register('name')} autoComplete="off" />}
      </FormField>
      <FormField label="Email" required error={errors.email?.message}>
        {(f) => <Input {...f} {...register('email')} type="email" autoComplete="off" />}
      </FormField>
      <FormField label="Mobile" required error={errors.mobile?.message}>
        {(f) => <Input {...f} {...register('mobile')} type="tel" autoComplete="off" />}
      </FormField>
    </div>
  );
}
