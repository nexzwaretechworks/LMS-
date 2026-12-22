import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { PageHeader } from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { useUnsavedGuard } from '@/components/common/Wizard';
import { FieldGroup, FormError, FormField } from '@/components/forms/FormField';
import { ChoiceChips } from '@/components/forms/ToggleChips';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/controls';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { listSchools } from '@/modules/schools/service';
import { useUrlState } from '@/hooks/useUrlState';
import type { Announcement, Audience } from '@/types';
import { cn } from '@/utils/cn';
import { formatDate, relativeTime } from '@/utils/dates';
import { requiredText } from '@/utils/validation';
import {
  createAnnouncement,
  listAlerts,
  listAnnouncements,
  markAlertsRead,
  publishAnnouncement,
} from './service';

const ROLE_AUDIENCES = [
  { value: 'school_admin', label: 'School Admins' },
  { value: 'creator', label: 'Creators' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'student', label: 'Students' },
  { value: 'parent', label: 'Parents' },
];

export function NotificationsPage() {
  usePage('Notifications');
  const query = useQuery('notifications', async () => {
    const [announcements, alerts] = await Promise.all([listAnnouncements(), listAlerts()]);
    return { announcements, alerts };
  });
  const [state, setState] = useUrlState({ tab: 'published' });
  const tab = ['published', 'drafts', 'alerts'].includes(state.tab) ? state.tab : 'published';
  const [composing, setComposing] = useState(false);
  const [publishing, setPublishing] = useState<Announcement | null>(null);
  const publish = useMutation(publishAnnouncement, {
    success: (a) => `${a.title} published (simulated)`,
    onSuccess: () => setPublishing(null),
  });
  const markRead = useMutation(markAlertsRead);
  const published = query.data?.announcements.filter((a) => a.status === 'published');
  const drafts = query.data?.announcements.filter((a) => a.status === 'draft');
  const alerts = query.data?.alerts;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Announcements to roles or schools, and system alerts. Publishing is simulated."
        actions={!composing && <Button onClick={() => setComposing(true)}>New announcement</Button>}
      />
      {composing && (
        <Composer
          onClose={() => setComposing(false)}
          onSaved={(a) => {
            setComposing(false);
            setState({ tab: a.status === 'draft' ? 'drafts' : 'published' });
          }}
        />
      )}
      <Tabs
        label="Notifications"
        value={tab}
        onChange={(v) => setState({ tab: v })}
        items={[
          { value: 'published', label: 'Published', count: published?.length },
          { value: 'drafts', label: 'Drafts', count: drafts?.length },
          { value: 'alerts', label: 'Alerts', count: alerts?.length },
        ]}
      >
        <QueryView query={query} what="notifications">
          {() => (
            <>
              {tab === 'published' && <AnnouncementList items={published!} empty="Nothing published yet." />}
              {tab === 'drafts' && (
                <AnnouncementList items={drafts!} empty="No drafts." onPublish={setPublishing} />
              )}
              {tab === 'alerts' && (
                <>
                  {alerts!.some((a) => !a.read) && (
                    <div className="mb-3 flex justify-end">
                      <Button variant="secondary" loading={markRead.pending} onClick={() => markRead.run()}>
                        Mark all read
                      </Button>
                    </div>
                  )}
                  {alerts!.length === 0 && <EmptyState message="No alerts." />}
                  <ul className="space-y-2.5">
                    {alerts!.map((a) => (
                      <li key={a.id} className="card flex items-center justify-between gap-4 px-[18px] py-4">
                        <div className="min-w-0">
                          <Link
                            to={a.to}
                            className="font-heading text-[15px] font-semibold hover:text-primary hover:underline"
                            onClick={() => !a.read && markRead.run(a.id)}
                          >
                            {a.title}
                          </Link>
                          <p className="text-muted">{a.detail}</p>
                          <p className="text-xs text-muted">{relativeTime(a.at)}</p>
                        </div>
                        <Chip tone={a.read ? 'neutral' : 'info'}>{a.read ? 'Read' : 'New'}</Chip>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </QueryView>
      </Tabs>
      {publishing && (
        <ConfirmDialog
          title={`Publish “${publishing.title}”?`}
          description={`It goes to ${publishing.audience.label}. Publishing is simulated, so nobody receives a message.`}
          confirmLabel="Publish"
          loading={publish.pending}
          onConfirm={() => publish.run(publishing.id)}
          onClose={() => setPublishing(null)}
        />
      )}
    </>
  );
}

function AnnouncementList({
  items,
  empty,
  onPublish,
}: {
  items: Announcement[];
  empty: string;
  onPublish?: (a: Announcement) => void;
}) {
  if (items.length === 0) return <EmptyState message={empty} />;
  return (
    <ul className="space-y-2.5">
      {items.map((a) => (
        <li
          key={a.id}
          className="card flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-[18px] py-4"
        >
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-[15px]">{a.title}</h2>
            <p className="break-words text-muted">{a.message}</p>
            <p className="text-xs text-muted">
              To {a.audience.label} · {formatDate(a.date)}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <StatusChip status={a.status} />
            {onPublish && (
              <Button size="sm" aria-label={`Publish ${a.title}`} onClick={() => onPublish(a)}>
                Publish
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const schema = z
  .object({
    kind: z.enum(['everyone', 'role', 'school']),
    role: z.string(),
    school: z.string(),
    title: requiredText('title').max(80, 'Use 80 characters or fewer.'),
    message: requiredText('message').max(500, 'Use 500 characters or fewer.'),
  })
  .refine((v) => v.kind !== 'school' || v.school !== '', { path: ['school'], message: 'Choose a school.' });

type Draft = z.infer<typeof schema>;

function Composer({ onClose, onSaved }: { onClose: () => void; onSaved: (a: Announcement) => void }) {
  const schools = useQuery('schools', listSchools);
  const form = useForm<Draft>({
    resolver: zodResolver(schema),
    defaultValues: { kind: 'everyone', role: 'teacher', school: '', title: '', message: '' },
  });
  const { errors, isDirty } = form.formState;
  const guard = useUnsavedGuard(isDirty);
  const [status, setStatus] = useState<Announcement['status']>('published');
  const [discarding, setDiscarding] = useState(false);
  const values = form.watch();
  const save = useMutation(createAnnouncement, {
    inlineError: true,
    success: (a) => (a.status === 'draft' ? 'Draft saved' : `${a.title} published (simulated)`),
    onSuccess: onSaved,
  });

  const audience = (v: Draft): Audience => {
    if (v.kind === 'role') {
      return { kind: 'role', value: v.role, label: ROLE_AUDIENCES.find((r) => r.value === v.role)!.label };
    }
    if (v.kind === 'school') {
      const school = schools.data?.find((s) => s.id === v.school);
      return { kind: 'school', value: v.school, label: school?.name ?? 'a school' };
    }
    return { kind: 'everyone', label: 'All roles' };
  };
  const submit = (next: Announcement['status']) => {
    setStatus(next);
    void form.handleSubmit((v) =>
      save.run({ title: v.title, message: v.message, audience: audience(v), status: next }),
    )();
  };

  return (
    <div className="mb-6 grid items-start gap-4 lg:grid-cols-[1fr_444px]">
      <form
        noValidate
        aria-label="Create announcement"
        className="card space-y-4 p-5 md:px-[22px]"
        onSubmit={(e) => {
          e.preventDefault();
          submit('published');
        }}
      >
        <h2 className="text-[17px]">Create announcement</h2>
        <FormError message={save.error} />
        <FieldGroup label="Audience">
          <ChoiceChips
            label="Audience type"
            value={values.kind}
            onChange={(v) => form.setValue('kind', v as Draft['kind'], { shouldDirty: true })}
            options={[
              { value: 'everyone', label: 'Everyone' },
              { value: 'role', label: 'A role' },
              { value: 'school', label: 'A school' },
            ]}
          />
        </FieldGroup>
        {values.kind === 'role' && (
          <FormField label="Role" required>
            {(f) => <Select {...f} {...form.register('role')} options={ROLE_AUDIENCES} />}
          </FormField>
        )}
        {values.kind === 'school' && (
          <FormField
            label="School"
            required
            error={errors.school?.message ?? (schools.error ? 'Could not load schools.' : undefined)}
          >
            {(f) => (
              <Select
                {...f}
                {...form.register('school')}
                placeholder={schools.loading ? 'Loading schools…' : 'Choose a school'}
                options={(schools.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
          </FormField>
        )}
        <FormField label="Title" required error={errors.title?.message}>
          {(f) => <Input {...f} {...form.register('title')} autoComplete="off" />}
        </FormField>
        <FormField label="Message" required error={errors.message?.message}>
          {(f) => <Textarea {...f} {...form.register('message')} rows={4} />}
        </FormField>
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={() => (isDirty ? setDiscarding(true) : onClose())}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            loading={save.pending && status === 'draft'}
            disabled={save.pending}
            onClick={() => submit('draft')}
          >
            Save draft
          </Button>
          <Button type="submit" loading={save.pending && status === 'published'} disabled={save.pending}>
            Publish
          </Button>
        </div>
      </form>
      <section aria-label="Preview">
        <h2 className="mb-2 font-sans text-[13px]">Preview</h2>
        <div className="card flex gap-3 p-4">
          <img
            src="/brand/als-mark.png"
            alt=""
            className="size-9 shrink-0 rounded-control border border-line"
          />
          <div className="min-w-0 break-words">
            <p className={cn('font-semibold', !values.title && 'text-muted')}>
              {values.title || 'Announcement title'}
            </p>
            <p className="whitespace-pre-line text-[13px] text-muted">
              {values.message || 'Your message appears here.'}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-primary">To: {audience(values).label}</p>
          </div>
        </div>
      </section>
      {discarding && (
        <ConfirmDialog
          title="Discard this announcement?"
          description="The text you entered will be lost. Save a draft to keep it."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          destructive
          onConfirm={onClose}
          onClose={() => setDiscarding(false)}
        />
      )}
      {guard.dialog}
    </div>
  );
}
