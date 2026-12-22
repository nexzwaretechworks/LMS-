import { Link } from 'react-router-dom';
import { Avatar, DetailRows, Note } from '@/components/common/display';
import { QueryView, Skeleton } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { PermissionToggles } from '@/components/forms/PermissionToggles';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/dialog';
import { countGranted } from '@/config/permissions';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useAccountActions } from '@/modules/users/useAccountActions';
import type { SchoolAdminDetail } from '@/types';
import { relativeTime } from '@/utils/dates';
import { ADMIN_PERMISSIONS } from './permissions';
import { getSchoolAdmin, updateAdminPermissions } from './service';

export function SchoolAdminDrawer({
  id,
  onClose,
  onEdit,
}: {
  id: string;
  onClose: () => void;
  onEdit: (admin: SchoolAdminDetail) => void;
}) {
  const query = useQuery(`school-admin:${id}`, () => getSchoolAdmin(id));
  const { show, dialogs } = useAccountActions();
  const admin = query.data;
  const target = admin && {
    role: 'school_admin' as const,
    id: admin.id,
    name: admin.name,
    status: admin.status,
    statusLocked: admin.statusLocked,
  };
  const inactive = admin?.status === 'suspended';
  return (
    <Drawer
      width={460}
      title={admin?.name ?? 'School Admin'}
      subtitle={admin ? `${admin.id} · ${admin.email}` : id}
      leading={admin && <Avatar name={admin.name} size={48} solid round />}
      onClose={onClose}
      footer={
        admin &&
        target && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => onEdit(admin)}>
              Edit details
            </Button>
            {admin.status === 'invited' && (
              <Button variant="secondary" onClick={() => show('invite', target)}>
                Resend invitation
              </Button>
            )}
            <Button variant="secondary" onClick={() => show('reset', target)}>
              Reset password
            </Button>
            <Button
              variant={inactive ? 'primary' : 'destructive'}
              disabledReason={admin.statusLocked}
              onClick={() => show('status', target)}
            >
              {inactive ? 'Activate' : 'Deactivate'}
            </Button>
          </div>
        )
      }
    >
      <QueryView
        query={query}
        what="this School Admin"
        skeleton={
          <div className="space-y-4">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        }
      >
        {(a) => <AdminBody admin={a} />}
      </QueryView>
      {dialogs}
    </Drawer>
  );
}

function AdminBody({ admin: a }: { admin: SchoolAdminDetail }) {
  const { studentAccountsBy } = usePolicies();
  const save = useMutation(updateAdminPermissions, { success: (x) => `Permissions for ${x.name} saved` });
  return (
    <div className="space-y-5">
      <StatusChip status={a.status} />
      <DetailRows
        stacked
        rows={[
          [
            'School',
            <Link key="s" to={`/schools/${a.schoolId}?tab=admins`} className="text-primary underline">
              {a.schoolName}
            </Link>,
          ],
          ['Mobile', a.mobile],
          ['Last active', a.lastActive ? relativeTime(a.lastActive) : 'Has not signed in yet'],
          [
            'Permissions',
            `${countGranted(ADMIN_PERMISSIONS, a.permissions)} of ${ADMIN_PERMISSIONS.length} on`,
          ],
        ]}
      />
      {a.statusLocked && <Note tone="warning">{a.statusLocked}</Note>}
      <section>
        <h3 className="mb-2 text-sm">Permissions</h3>
        <PermissionToggles
          defs={ADMIN_PERMISSIONS}
          value={a.permissions}
          owner={a.name}
          disabled={save.pending}
          onChange={(key, on) => save.run(a.id, { ...a.permissions, [key]: on })}
        />
        <Note className="mt-3">
          Each switch saves at once, in demo data only. The School Admin portal does not read these
          permissions yet, so nothing is enforced there.
          {studentAccountsBy === 'teacher' &&
            ' Under the current platform rule, teachers create student accounts.'}
        </Note>
      </section>
      <section>
        <h3 className="mb-1.5 text-sm">Account activity</h3>
        {a.activity.length === 0 ? (
          <p className="text-[13px] text-muted">No account changes recorded yet.</p>
        ) : (
          <ul className="space-y-1 text-[13px] text-muted">
            {a.activity.map((x) => (
              <li key={x.id}>
                {x.text} · {relativeTime(x.at)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
