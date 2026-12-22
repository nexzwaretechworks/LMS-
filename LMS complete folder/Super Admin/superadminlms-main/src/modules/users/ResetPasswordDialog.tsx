import { ConfirmDialog } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { resetPassword } from '@/services/accounts';
import type { Role } from '@/types';

export interface ResetTarget {
  role: Role;
  id: string;
  name: string;
}

export function ResetPasswordDialog({ target, onClose }: { target: ResetTarget; onClose: () => void }) {
  const reset = useMutation(resetPassword, {
    success: 'Temporary password issued (simulated)',
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog
      title={`Reset the password for ${target.name}?`}
      description="In production their current password stops working and they get a one-time password. This demo only simulates it."
      confirmLabel="Reset password"
      loading={reset.pending}
      onConfirm={() => reset.run(target.role, target.id)}
      onClose={onClose}
    />
  );
}
