import { useId } from 'react';
import { groupPermissions, type PermissionDef } from '@/config/permissions';
import { Switch } from '@/components/ui/controls';
import { cn } from '@/utils/cn';

/**
 * One switch per permission, under its group's heading. Used in drawers (each change saves) and in
 * create forms (changes stay local until the form is saved).
 */
export function PermissionToggles<K extends string>({
  defs,
  value,
  onChange,
  disabled,
  blockedReason,
  owner,
}: {
  defs: PermissionDef<K>[];
  value: Record<K, boolean>;
  onChange: (key: K, on: boolean) => void;
  disabled?: boolean;
  /** Text that explains why one permission cannot be switched on. */
  blockedReason?: (key: K) => string | undefined;
  /** Account name, for screen readers. */
  owner?: string;
}) {
  const base = useId();
  return (
    <div className="space-y-4">
      {groupPermissions(defs).map(({ group, items }) => (
        <fieldset key={group}>
          <legend className="mb-1.5 text-sm font-semibold">{group}</legend>
          <ul className="divide-y divide-line rounded-card border border-line">
            {items.map((p) => {
              const blocked = blockedReason?.(p.key);
              const id = `${base}-${p.key}`;
              return (
                <li key={p.key} className="flex items-center justify-between gap-4 px-4 py-3">
                  <label htmlFor={id} className={cn('leading-snug', !blocked && 'cursor-pointer')}>
                    <span className="block font-semibold">{p.title}</span>
                    <span className="block text-[13px] text-muted">{blocked ?? p.detail}</span>
                  </label>
                  <Switch
                    id={id}
                    aria-label={owner ? `${p.title} for ${owner}` : p.title}
                    checked={value[p.key]}
                    disabled={disabled || (Boolean(blocked) && !value[p.key])}
                    onCheckedChange={(on) => onChange(p.key, on)}
                  />
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}
    </div>
  );
}
