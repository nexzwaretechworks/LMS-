import { CREATOR_PERMISSION_KEYS, CONTENT_CREATOR_APP_KEYS, CREATOR_PERMISSION_LABELS, fromContentCreatorPermissions, allPermissions } from '@als/content';
import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { api, ApiError } from '@/services/http';
import { useAccess } from '@/store/access';
import type { PermissionKey } from '@/types';

/** Preset combinations for trying the portal under different Super Admin grants. */
const PRESETS: { label: string; set: () => Record<PermissionKey, boolean> }[] = [
  { label: 'All on', set: () => toApp(allPermissions(CREATOR_PERMISSION_KEYS, true)) },
  { label: 'All off', set: () => toApp(allPermissions(CREATOR_PERMISSION_KEYS, false)) },
  {
    label: 'Seeded default',
    set: () => ({ ...toApp(allPermissions(CREATOR_PERMISSION_KEYS, true)), publishDirectly: false }),
  },
  {
    label: 'View only',
    set: () => ({ ...toApp(allPermissions(CREATOR_PERMISSION_KEYS, false)), viewLibrary: true }),
  },
];

function toApp(p: Record<(typeof CREATOR_PERMISSION_KEYS)[number], boolean>): Record<PermissionKey, boolean> {
  const out = {} as Record<PermissionKey, boolean>;
  for (const k of CREATOR_PERMISSION_KEYS) out[CONTENT_CREATOR_APP_KEYS[k]] = p[k];
  return out;
}

/**
 * Dev only. Stands in for Super Admin changing this account's permissions, through the mock-only
 * POST /dev/access. In the product the permissions are changed in the Super Admin portal and this
 * portal only reads them (GET /me/access).
 */
export function SimulateAccess() {
  const current = useAccess((s) => s.access?.permissions);
  const [draft, setDraft] = useState<Record<PermissionKey, boolean>>(() => ({ ...(current ?? PRESETS[0]!.set()) }));
  const [busy, setBusy] = useState(false);
  const apply = async () => {
    setBusy(true);
    try {
      await api.post('/dev/access', { permissions: fromContentCreatorPermissions(draft) });
      await useAccess.getState().refresh();
      toast.success('Simulated: Super Admin updated your permissions.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Simulation failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="mt-6 rounded-card border-2 border-dashed border-accent/60 bg-[#FFFBF2] p-4">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-warning">
        <FlaskConical className="size-4" aria-hidden /> Dev only · Simulate Super Admin permissions
      </summary>
      <p className="mt-2 text-[13px] text-muted">
        Stands in for the Super Admin portal in this demo (mock data in this browser only). Not part of the Content Creator product, and not a security control.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Button key={p.label} variant="secondary" size="sm" onClick={() => setDraft(p.set())}>
            {p.label}
          </Button>
        ))}
      </div>
      <fieldset className="mt-3">
        <legend className="sr-only">Permissions to simulate</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CREATOR_PERMISSION_KEYS.map((k) => {
            const app = CONTENT_CREATOR_APP_KEYS[k];
            return <Checkbox key={k} checked={draft[app] === true} onCheckedChange={(v) => setDraft((d) => ({ ...d, [app]: v }))} label={CREATOR_PERMISSION_LABELS[k]} />;
          })}
        </div>
      </fieldset>
      <Button className="mt-4" size="sm" onClick={apply} disabled={busy}>
        {busy ? 'Applying…' : 'Apply permissions'}
      </Button>
    </details>
  );
}
