import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RowAction } from '@/components/tables/RowMenu';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useMutation } from '@/hooks/useMutation';
import { ChangePackageModal, RenewModal } from '@/modules/subscriptions/PlanModals';
import type { SchoolView } from '@/types';
import { EditSchoolModal } from './EditSchoolModal';
import { completeSetup, reactivateSchool, suspendSchool } from './service';

type Dialog = 'edit' | 'package' | 'renew' | 'suspend' | 'reactivate' | 'activate';

export const NO_PLAN = 'No plan yet. Assign a package first.';

/** The actions of one school and the dialogs they open. Used by the list and the details page. */
export function useSchoolActions() {
  const [open, setOpen] = useState<{ dialog: Dialog; school: SchoolView } | null>(null);
  const navigate = useNavigate();
  const close = () => setOpen(null);
  const suspend = useMutation(suspendSchool, { success: (s) => `${s.name} suspended`, onSuccess: close });
  const reactivate = useMutation(reactivateSchool, {
    success: (s) => `${s.name} reactivated`,
    onSuccess: close,
  });
  const activate = useMutation(completeSetup, { success: (s) => `${s.name} is active`, onSuccess: close });

  const show = (dialog: Dialog, school: SchoolView) => setOpen({ dialog, school });
  const school = open?.school;

  const menuFor = (s: SchoolView): RowAction[] => [
    { label: 'View details', onSelect: () => navigate(`/schools/${s.id}`) },
    { label: 'Edit school', onSelect: () => show('edit', s) },
    { label: 'Manage admin', onSelect: () => navigate(`/schools/${s.id}?tab=admins`) },
    { label: s.subscription ? 'Change package' : 'Assign package', onSelect: () => show('package', s) },
    {
      label: 'Renew plan',
      onSelect: () => show('renew', s),
      disabledReason: s.subscription ? undefined : NO_PLAN,
    },
    ...(s.status === 'setup'
      ? [
          {
            label: 'Finish setup',
            onSelect: () => show('activate', s),
            disabledReason: s.subscription ? undefined : NO_PLAN,
          },
        ]
      : []),
    s.status === 'suspended'
      ? { label: 'Reactivate school', onSelect: () => show('reactivate', s) }
      : { label: 'Suspend school', destructive: true, onSelect: () => show('suspend', s) },
  ];

  const dialogs = school && (
    <>
      {open.dialog === 'edit' && <EditSchoolModal school={school} onClose={close} />}
      {open.dialog === 'package' && (
        <ChangePackageModal
          school={{ id: school.id, name: school.name, plan: school.subscription }}
          onClose={close}
        />
      )}
      {open.dialog === 'renew' && school.subscription && (
        <RenewModal plan={school.subscription} onClose={close} />
      )}
      {open.dialog === 'suspend' && (
        <ConfirmDialog
          title={`Suspend ${school.name}?`}
          description="Admins, teachers and students of this school will not be able to sign in until you reactivate it. Their data is kept."
          confirmLabel="Suspend school"
          destructive
          loading={suspend.pending}
          onConfirm={() => suspend.run(school.id)}
          onClose={close}
        />
      )}
      {open.dialog === 'reactivate' && (
        <ConfirmDialog
          title={`Reactivate ${school.name}?`}
          description="Admins, teachers and students of this school will be able to sign in again."
          confirmLabel="Reactivate school"
          loading={reactivate.pending}
          onConfirm={() => reactivate.run(school.id)}
          onClose={close}
        />
      )}
      {open.dialog === 'activate' && (
        <ConfirmDialog
          title={`Finish setup of ${school.name}?`}
          description="The school changes from Setup to Active."
          confirmLabel="Make active"
          loading={activate.pending}
          onConfirm={() => activate.run(school.id)}
          onClose={close}
        />
      )}
    </>
  );

  return { menuFor, show, dialogs };
}
