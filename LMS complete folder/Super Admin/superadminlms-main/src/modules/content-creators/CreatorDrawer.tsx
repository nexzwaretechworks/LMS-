import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { getSchoolLevel } from '@als/content';
import { Avatar, Note } from '@/components/common/display';
import { QueryView, Skeleton } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { FormError } from '@/components/forms/FormField';
import { PermissionToggles } from '@/components/forms/PermissionToggles';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Drawer, Modal } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { listBoards } from '@/modules/curriculum/service';
import { personSchema, PersonFields } from '@/modules/schools/AdminFields';
import { ResetPasswordDialog } from '@/modules/users/ResetPasswordDialog';
import { resendInvitation, setAccountStatus } from '@/services/accounts';
import type { AdminInput, Allocation, Board, CreatorDetail } from '@/types';
import { relativeTime } from '@/utils/dates';
import { allocationLabel } from '@/utils/format';
import { AllocationFields, allocationSchema } from './AllocationFields';
import { APPROVAL_REQUIRED, PERMISSIONS } from './permissions';
import { getCreator, updateAllocation, updateCreator, updatePermissions } from './service';

export function CreatorDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery(`creator:${id}`, () => getCreator(id));
  const [dialog, setDialog] = useState<'details' | 'allocation' | 'reset' | 'status' | 'invite' | null>(null);
  const creator = query.data;
  const close = () => setDialog(null);
  const suspended = creator?.status === 'suspended';
  const status = useMutation(setAccountStatus, {
    success: `${creator?.name} ${suspended ? 'reactivated' : 'suspended'}`,
    onSuccess: close,
  });
  const invite = useMutation(resendInvitation, {
    success: 'Invitation sent again (simulated)',
    onSuccess: close,
  });
  return (
    <Drawer
      width={460}
      title={creator?.name ?? 'Creator'}
      subtitle={creator ? `${creator.id} · ${creator.email}` : id}
      leading={creator && <Avatar name={creator.name} size={48} solid round />}
      onClose={onClose}
      footer={
        creator && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setDialog('details')}>
              Edit details
            </Button>
            <Button variant="secondary" onClick={() => setDialog('allocation')}>
              Edit allocation
            </Button>
            {creator.status === 'invited' && (
              <Button variant="secondary" onClick={() => setDialog('invite')}>
                Resend invitation
              </Button>
            )}
            <Button variant="secondary" onClick={() => setDialog('reset')}>
              Reset password
            </Button>
            {suspended ? (
              <Button onClick={() => setDialog('status')}>Reactivate</Button>
            ) : (
              <Button variant="destructive" onClick={() => setDialog('status')}>
                Suspend
              </Button>
            )}
          </div>
        )
      }
    >
      <QueryView
        query={query}
        what="this creator"
        skeleton={
          <div className="space-y-4">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        }
      >
        {(c) => <CreatorBody creator={c} />}
      </QueryView>
      {creator && dialog === 'details' && <DetailsModal creator={creator} onClose={close} />}
      {creator && dialog === 'allocation' && <AllocationModal creator={creator} onClose={close} />}
      {creator && dialog === 'invite' && (
        <ConfirmDialog
          title={`Send the invitation to ${creator.name} again?`}
          description="In production they get a new sign-in link and the old one stops working. This demo only records it."
          confirmLabel="Resend invitation"
          loading={invite.pending}
          onConfirm={() => invite.run('creator', id)}
          onClose={close}
        />
      )}
      {creator && dialog === 'reset' && (
        <ResetPasswordDialog target={{ role: 'creator', id, name: creator.name }} onClose={close} />
      )}
      {creator && dialog === 'status' && (
        <ConfirmDialog
          title={`${suspended ? 'Reactivate' : 'Suspend'} ${creator.name}?`}
          description={
            suspended
              ? 'They can sign in and author content again.'
              : 'They cannot sign in or edit content until you reactivate them. Their published courses stay available.'
          }
          confirmLabel={suspended ? 'Reactivate creator' : 'Suspend creator'}
          destructive={!suspended}
          loading={status.pending}
          onConfirm={() => status.run('creator', id, suspended ? 'active' : 'suspended')}
          onClose={close}
        />
      )}
    </Drawer>
  );
}

const STATS: [key: keyof CreatorDetail['contentStats'], label: string][] = [
  ['created', 'Created'],
  ['edited', 'Edited'],
  ['draft', 'Drafts'],
  ['submitted', 'Submitted'],
  ['changesRequested', 'Changes requested'],
  ['published', 'Published'],
];

function CreatorBody({ creator: c }: { creator: CreatorDetail }) {
  const approvalRequired = usePolicies().publishing === 'approval_required';
  const save = useMutation(updatePermissions, { success: (x) => `Permissions for ${x.name} saved` });
  return (
    <div className="space-y-5">
      <StatusChip status={c.status} />
      <section>
        <h3 className="mb-1 text-sm">Allocation</h3>
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {c.levels.map((l) => (
            <Chip key={l} tone="info">
              {getSchoolLevel(l).label}
            </Chip>
          ))}
        </div>
        <p>{allocationLabel(c.allocation, c.boardName)}</p>
      </section>
      <section aria-label="Content">
        <h3 className="mb-1.5 text-sm">Content</h3>
        <dl className="grid grid-cols-3 gap-2">
          {STATS.map(([key, label]) => (
            <div key={key} className="rounded-control bg-subtle px-3 py-2">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="font-heading text-lg font-semibold">{c.contentStats[key]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3 className="mb-2 text-sm">Permissions</h3>
        <PermissionToggles
          defs={PERMISSIONS}
          value={c.permissions}
          owner={c.name}
          disabled={save.pending}
          blockedReason={(key) => (key === 'publish' && approvalRequired ? APPROVAL_REQUIRED : undefined)}
          onChange={(key, on) => save.run(c.id, { ...c.permissions, [key]: on })}
        />
        <Note className="mt-3">
          Each switch saves at once, in demo data only. The Content Creator portal checks its own copy of the
          first five permissions and does not read these yet.
        </Note>
      </section>
      <section>
        <h3 className="mb-1.5 text-sm">Recent courses</h3>
        {c.recentCourses.length === 0 && <p className="text-muted">No courses yet.</p>}
        <ul className="space-y-2">
          {c.recentCourses.map((item) => (
            <li key={item.id}>
              <Link
                to={`/library?item=${item.id}`}
                className="flex items-center justify-between gap-3 rounded-control bg-subtle px-3 py-2.5 hover:bg-info-soft"
              >
                {item.title}
                <StatusChip status={item.status} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-1.5 text-sm">Activity</h3>
        <ul className="space-y-1 text-[13px] text-muted">
          {c.activity.map((a) => (
            <li key={a.id}>
              {a.text} · {relativeTime(a.at)}
            </li>
          ))}
          <li>{c.lastActive ? `Last active · ${relativeTime(c.lastActive)}` : 'Has not signed in yet'}</li>
        </ul>
        <Link
          to={`/creators?tab=activity&q=${encodeURIComponent(c.name)}`}
          className="mt-2 inline-block text-[13px] font-semibold text-primary underline hover:no-underline"
        >
          View all activity
        </Link>
      </section>
    </div>
  );
}

function DetailsModal({ creator, onClose }: { creator: CreatorDetail; onClose: () => void }) {
  const form = useForm<AdminInput>({
    resolver: zodResolver(personSchema),
    defaultValues: { name: creator.name, email: creator.email, mobile: creator.mobile },
  });
  const save = useMutation(updateCreator, {
    inlineError: true,
    success: (c) => `${c.name} saved`,
    onSuccess: onClose,
  });
  return (
    <Modal title={`Edit ${creator.name}`} wide onClose={onClose}>
      <form noValidate onSubmit={form.handleSubmit((v) => save.run(creator.id, v))}>
        <FormError message={save.error} />
        <PersonFields form={form} />
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.pending}>
            Save details
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function AllocationModal({ creator, onClose }: { creator: CreatorDetail; onClose: () => void }) {
  const boards = useQuery('boards', listBoards);
  return (
    <Modal title={`Edit allocation for ${creator.name}`} wide onClose={onClose}>
      <QueryView query={boards} what="the curriculum" skeleton={<Skeleton className="h-4 w-1/2" />}>
        {(data) => <AllocationForm creator={creator} boards={data} onClose={onClose} />}
      </QueryView>
    </Modal>
  );
}

function AllocationForm({
  creator,
  boards,
  onClose,
}: {
  creator: CreatorDetail;
  boards: Board[];
  onClose: () => void;
}) {
  const form = useForm<Allocation>({
    resolver: zodResolver(allocationSchema),
    defaultValues: creator.allocation,
  });
  const save = useMutation(updateAllocation, {
    inlineError: true,
    success: `Allocation for ${creator.name} saved`,
    onSuccess: onClose,
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.run(creator.id, v))}>
      <FormError message={save.error} />
      <AllocationFields form={form} boards={boards} />
      <div className="mt-5 flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.pending}>
          Save allocation
        </Button>
      </div>
    </form>
  );
}
