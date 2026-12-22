import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Avatar, Note } from '@/components/common/display';
import { FileUpload } from '@/components/forms/FileUpload';
import { FormError, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Checkbox, Input, Select } from '@/components/ui/controls';
import { ACADEMIC_YEARS } from '@/config/policies';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { PasswordRules } from '@/modules/auth/LoginPage';
import { listBoards } from '@/modules/curriculum/service';
import { personSchema, PersonFields } from '@/modules/schools/AdminFields';
import { useAuth } from '@/store/auth';
import { toast } from '@/store/ui';
import type { AdminInput, Settings } from '@/types';
import { contrastWithWhite } from '@/utils/color';
import { formatDateTime } from '@/utils/dates';
import { newPasswordField } from '@/utils/validation';
import { changePassword, saveProfile, saveSettings } from './service';
import { SectionCard, type SectionProps } from './shared';

export function ProfileSection() {
  const user = useAuth((s) => s.session!.user);
  const updateUser = useAuth((s) => s.updateUser);
  const form = useForm<AdminInput>({
    resolver: zodResolver(personSchema),
    defaultValues: { name: user.name, email: user.email, mobile: user.mobile },
  });
  const [photoName, setPhotoName] = useState(user.photoName);
  const file = useRef<HTMLInputElement>(null);
  const save = useMutation(saveProfile, {
    inlineError: true,
    success: 'Profile saved',
    onSuccess: updateUser,
  });
  return (
    <SectionCard
      title="Profile"
      saving={save.pending}
      onSubmit={form.handleSubmit((v) => save.run({ ...v, photoName }))}
    >
      <FormError message={save.error} />
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={user.name} size={60} solid />
        <input
          ref={file}
          type="file"
          accept="image/*"
          aria-label="Profile photo"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (!chosen) return;
            setPhotoName(chosen.name);
            toast('Photo chosen (simulated). Save to keep its name.', 'info');
          }}
        />
        <Button variant="secondary" onClick={() => file.current?.click()}>
          Change photo
        </Button>
        <span className="text-[13px] text-muted">
          {photoName ? `${photoName} (simulated, not uploaded)` : 'Simulated upload'}
        </span>
      </div>
      <PersonFields form={form} />
      <FormField label="User ID" className="md:max-w-[33%]">
        {(f) => <Input {...f} value={user.id} readOnly disabled />}
      </FormField>
    </SectionCard>
  );
}

const passwordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    password: newPasswordField,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'The passwords do not match.' });

export function SecuritySection({ settings }: SectionProps) {
  const session = useAuth((s) => s.session!);
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: '', password: '', confirm: '' },
  });
  const { errors } = form.formState;
  const save = useMutation(changePassword, {
    inlineError: true,
    success: 'Password changed',
    onSuccess: () => form.reset(),
  });
  const twoStep = useMutation(saveSettings, {
    success: (s) => `Two-step verification ${s.security.twoStep ? 'on' : 'off'} (display only)`,
  });
  const password = { type: 'password' };
  return (
    <SectionCard
      title="Security"
      saving={save.pending}
      onSubmit={form.handleSubmit((v) => save.run(v.current, v.password))}
    >
      <FormError message={save.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <FormField label="Current password" error={errors.current?.message}>
          {(f) => (
            <Input {...f} {...password} {...form.register('current')} autoComplete="current-password" />
          )}
        </FormField>
        <FormField label="New password" error={errors.password?.message}>
          {(f) => <Input {...f} {...password} {...form.register('password')} autoComplete="new-password" />}
        </FormField>
        <FormField label="Confirm new password" error={errors.confirm?.message}>
          {(f) => <Input {...f} {...password} {...form.register('confirm')} autoComplete="new-password" />}
        </FormField>
      </div>
      <PasswordRules value={form.watch('password')} />
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-card border border-line px-4 py-3">
        <span className="leading-snug">
          <span className="block font-semibold">Two-step verification</span>
          <span className="text-[13px] text-muted">UI only in Phase 1. No real codes are sent.</span>
        </span>
        <Checkbox
          className="size-[22px]"
          checked={settings.security.twoStep}
          disabled={twoStep.pending}
          onChange={(e) => twoStep.run({ security: { twoStep: e.target.checked } })}
        />
      </label>
      <p className="text-[13px] text-muted">
        Active sessions: this browser · signed in {formatDateTime(session.signedInAt)}
      </p>
    </SectionCard>
  );
}

const colour = z
  .string()
  .trim()
  .regex(/^#[0-9a-f]{6}$/i, 'Use a six-digit colour such as #1650D8.')
  .refine(
    (v) => !/^#[0-9a-f]{6}$/i.test(v) || contrastWithWhite(v) >= 4.5,
    'Choose a darker colour. White text must stay readable on it.',
  );
const brandingSchema = z.object({ primary: colour, navy: colour, logoName: z.string().optional() });

export function BrandingSection({ settings }: SectionProps) {
  const form = useForm<Settings['branding']>({
    resolver: zodResolver(brandingSchema),
    defaultValues: settings.branding,
  });
  const { errors } = form.formState;
  const save = useMutation(saveSettings, { success: 'Branding saved' });
  return (
    <SectionCard
      title="Branding"
      description="Colours apply to this portal as soon as you save."
      saving={save.pending}
      onSubmit={form.handleSubmit((v) => save.run({ branding: v }))}
    >
      <Note tone="warning">
        Final brand assets are pending. The logo shown comes from the approved design.
      </Note>
      <div className="flex flex-wrap items-center gap-5">
        <div className="rounded-card border border-line bg-white p-3">
          <img src="/brand/als-logo.png" alt="Current ALS logo" width={94} height={78} />
        </div>
        <div className="min-w-0 max-w-md flex-1 basis-64">
          <FileUpload
            label="New logo"
            fileName={form.watch('logoName')}
            onChange={(name) => form.setValue('logoName', name)}
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['primary', 'Action colour', 'Buttons, links and active states'],
            ['navy', 'Sidebar colour', 'Sidebar and phone top bar'],
          ] as const
        ).map(([key, label, hint]) => (
          <FormField key={key} label={label} hint={hint} error={errors[key]?.message}>
            {(f) => (
              <span className="flex gap-2">
                <input
                  type="color"
                  aria-label={`Pick the ${label.toLowerCase()}`}
                  className="touch-sq size-10 shrink-0 cursor-pointer rounded-control border border-control bg-surface p-1"
                  value={/^#[0-9a-f]{6}$/i.test(form.watch(key)) ? form.watch(key) : '#000000'}
                  onChange={(e) => form.setValue(key, e.target.value.toUpperCase(), { shouldValidate: true })}
                />
                <Input {...f} {...form.register(key)} className="font-mono" spellCheck={false} />
              </span>
            )}
          </FormField>
        ))}
      </div>
      <Button
        variant="ghost"
        onClick={() => {
          form.setValue('primary', '#1650D8', { shouldValidate: true });
          form.setValue('navy', '#103B73', { shouldValidate: true });
        }}
      >
        Use the ALS default colours
      </Button>
    </SectionCard>
  );
}

const MONTHS = ['January', 'April', 'June', 'July'];

export function AcademicSection({ settings }: SectionProps) {
  const boards = useQuery('boards', listBoards);
  const form = useForm({ defaultValues: settings.academic });
  const save = useMutation(saveSettings, { success: 'Academic defaults saved' });
  return (
    <SectionCard
      title="Academic defaults"
      description="Used as starting values when you add schools, creators and boards."
      saving={save.pending}
      onSubmit={form.handleSubmit((v) => save.run({ academic: v }))}
    >
      {boards.data ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <FormField label="Default board">
            {(f) => (
              <Select
                {...f}
                {...form.register('boardId')}
                options={boards.data!.map((b) => ({ value: b.id, label: b.fullName }))}
              />
            )}
          </FormField>
          <FormField label="Current academic year">
            {(f) => (
              <Select
                {...f}
                {...form.register('academicYear')}
                options={ACADEMIC_YEARS.map((y) => ({ value: y, label: y }))}
              />
            )}
          </FormField>
          <FormField label="Academic year starts in">
            {(f) => (
              <Select
                {...f}
                {...form.register('yearStartMonth')}
                options={MONTHS.map((m) => ({ value: m, label: m }))}
              />
            )}
          </FormField>
        </div>
      ) : (
        <p className="text-muted">{boards.error ?? 'Loading…'}</p>
      )}
    </SectionCard>
  );
}

const PREFERENCES: [keyof Settings['preferences'], string, string][] = [
  ['approvals', 'Content waiting for review', 'When a creator submits content'],
  ['expiring', 'Plans expiring soon', '30 days before a plan ends'],
  ['newSchools', 'New schools', 'When a school is added. This one already works in the demo'],
  ['weeklyDigest', 'Weekly summary', 'A digest every Monday'],
];

export function PreferencesSection({ settings }: SectionProps) {
  const form = useForm({ defaultValues: settings.preferences });
  const save = useMutation(saveSettings, { success: 'Notification preferences saved' });
  return (
    <SectionCard
      title="Notification preferences"
      description="Alerts appear under the bell. No email or SMS is sent in this phase."
      saving={save.pending}
      onSubmit={form.handleSubmit((v) => save.run({ preferences: v }))}
    >
      <div className="space-y-2.5">
        {PREFERENCES.map(([key, label, detail]) => (
          <label
            key={key}
            className="flex cursor-pointer items-center justify-between gap-4 rounded-card border border-line px-4 py-3 hover:bg-subtle"
          >
            <span className="leading-snug">
              <span className="block font-semibold">{label}</span>
              <span className="text-[13px] text-muted">{detail}</span>
            </span>
            <Checkbox className="size-[22px]" {...form.register(key)} />
          </label>
        ))}
      </div>
    </SectionCard>
  );
}
