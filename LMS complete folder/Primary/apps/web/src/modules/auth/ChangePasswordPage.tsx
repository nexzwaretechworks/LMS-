import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ChangePasswordRequestSchema, useChangePassword } from '@als/api-client';
import { studentHomePath } from '@als/shared-types';
import { useSession } from '@/app/session';
import { AuthShell } from './AuthShell';
import { useSignOut } from './useSignOut';

type Values = z.input<typeof ChangePasswordRequestSchema>;

/** Shown on first login (forced) and reachable from settings. */
export default function ChangePasswordPage() {
  const me = useSession((s) => s.me)!;
  const loadMe = useSession((s) => s.loadMe);
  const navigate = useNavigate();
  const change = useChangePassword();
  const { signOut } = useSignOut();
  const form = useForm<Values>({ resolver: zodResolver(ChangePasswordRequestSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const err = form.formState.errors;
  const forced = me.mustChangePassword;

  const onSubmit = form.handleSubmit(({ currentPassword, newPassword }) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: async () => {
          form.reset();
          const fresh = await loadMe();
          navigate(studentHomePath(fresh.enrolledGrade), { replace: true });
        },
      },
    ),
  );

  return (
    <AuthShell
      title={forced ? 'Make your own password' : 'Change password'}
      lead={forced ? `Hi ${me.user.firstName}! Before you start, choose a new password only you know.` : 'Choose a new password.'}
    >
      {change.error && (
        <p className="als-auth-alert" role="alert">
          {change.error.kind === 'invalid' || change.error.kind === 'unauthorized'
            ? 'Your current password is not right.'
            : change.error.kind === 'offline'
              ? 'You are offline. Connect to the internet and try again.'
              : 'Something went wrong. Please try again.'}
        </p>
      )}
      <form onSubmit={onSubmit} noValidate>
        <label>
          Current password
          <input type="password" autoComplete="current-password" aria-invalid={!!err.currentPassword} {...form.register('currentPassword')} />
          {err.currentPassword && <span className="als-field-error">{err.currentPassword.message}</span>}
        </label>
        <label>
          New password
          <input type="password" autoComplete="new-password" aria-invalid={!!err.newPassword} aria-describedby="pw-rule" {...form.register('newPassword')} />
          <span id="pw-rule" className="als-auth-hint">At least 8 characters, with a letter and a number.</span>
          {err.newPassword && <span className="als-field-error">{err.newPassword.message}</span>}
        </label>
        <label>
          Type it again
          <input type="password" autoComplete="new-password" aria-invalid={!!err.confirmPassword} {...form.register('confirmPassword')} />
          {err.confirmPassword && <span className="als-field-error">{err.confirmPassword.message}</span>}
        </label>
        <button className="als-auth-btn" type="submit" disabled={change.isPending}>
          {change.isPending ? 'Saving…' : 'Save password'}
        </button>
        <div className="als-auth-row">
          {forced ? (
            <button type="button" className="als-auth-btn secondary" onClick={signOut}>Log out</button>
          ) : (
            <button type="button" className="als-auth-btn secondary" onClick={() => navigate(-1)}>Cancel</button>
          )}
        </div>
      </form>
    </AuthShell>
  );
}
