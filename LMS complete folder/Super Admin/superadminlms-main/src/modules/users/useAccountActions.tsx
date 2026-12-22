import { useState } from 'react';
import type { RowAction } from '@/components/tables/RowMenu';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { resendInvitation, setAccountStatus } from '@/services/accounts';
import type { AccountStatus, ManagedRole } from '@/types';
import { ResetPasswordDialog } from './ResetPasswordDialog';

export interface AccountTarget {
  role: ManagedRole;
  id: string;
  name: string;
  status: AccountStatus;
  /** Why the status cannot be changed, for example a suspended school. */
  statusLocked?: string;
}

type Dialog = 'status' | 'reset' | 'invite';

/**
 * Activate, deactivate, password reset and resend invitation for one School Admin or creator.
 * Everything is simulated in the demo: no email or password is sent.
 */
export function useAccountActions() {
  const [open, setOpen] = useState<{ dialog: Dialog; target: AccountTarget } | null>(null);
  const close = () => setOpen(null);
  const target = open?.target;
  const inactive = target?.status === 'suspended';
  const status = useMutation(setAccountStatus, {
    success: (_, __, id, next) => `${target?.name ?? id} ${next === 'active' ? 'activated' : 'deactivated'}`,
    onSuccess: close,
  });
  const invite = useMutation(resendInvitation, {
    success: `Invitation sent again (simulated)`,
    onSuccess: close,
  });

  const show = (dialog: Dialog, t: AccountTarget) => setOpen({ dialog, target: t });

  const actionsFor = (t: AccountTarget): RowAction[] => [
    ...(t.status === 'invited' ? [{ label: 'Resend invitation', onSelect: () => show('invite', t) }] : []),
    { label: 'Reset password', onSelect: () => show('reset', t) },
    t.status === 'suspended'
      ? { label: 'Activate', onSelect: () => show('status', t), disabledReason: t.statusLocked }
      : {
          label: 'Deactivate',
          destructive: true,
          onSelect: () => show('status', t),
          disabledReason: t.statusLocked,
        },
  ];

  const dialogs = target && (
    <>
      {open.dialog === 'reset' && (
        <ResetPasswordDialog
          target={{ role: target.role, id: target.id, name: target.name }}
          onClose={close}
        />
      )}
      {open.dialog === 'invite' && (
        <ConfirmDialog
          title={`Send the invitation to ${target.name} again?`}
          description="In production they get a new sign-in link and the old one stops working. This demo only records it."
          confirmLabel="Resend invitation"
          loading={invite.pending}
          onConfirm={() => invite.run(target.role, target.id)}
          onClose={close}
        />
      )}
      {open.dialog === 'status' && (
        <ConfirmDialog
          title={`${inactive ? 'Activate' : 'Deactivate'} ${target.name}?`}
          description={
            inactive
              ? 'They can sign in again with their existing permissions.'
              : 'They cannot sign in until you activate the account. Their data and permissions are kept.'
          }
          confirmLabel={inactive ? 'Activate account' : 'Deactivate account'}
          destructive={!inactive}
          loading={status.pending}
          onConfirm={() => status.run(target.role, target.id, inactive ? 'active' : 'suspended')}
          onClose={close}
        />
      )}
    </>
  );

  return { actionsFor, show, dialogs };
}
