import * as Menu from '@radix-ui/react-dropdown-menu';
import { Ellipsis } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/dialog';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';

export interface RowAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabledReason?: string;
}

/** Row actions: a menu on larger screens and a bottom sheet on phones. */
export function RowMenu({ name, actions }: { name: string; actions: RowAction[] }) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  // The action starts after the menu has closed and focus is back on the button,
  // so a dialog opened by it can return focus there.
  const chosen = useRef<RowAction | null>(null);

  const item = (a: RowAction) =>
    cn(
      'block w-full cursor-pointer select-none rounded-lg px-3 py-2 text-left outline-none',
      a.destructive ? 'text-error' : 'text-ink',
      a.disabledReason && 'cursor-not-allowed text-muted',
    );
  const body = (a: RowAction) => (
    <>
      {a.label}
      {a.disabledReason && <span className="block text-xs">{a.disabledReason}</span>}
    </>
  );
  const triggerProps = {
    ref: trigger,
    variant: 'secondary' as const,
    size: 'icon' as const,
    'aria-label': `More actions for ${name}`,
  };

  if (phone) {
    return (
      <>
        <Button {...triggerProps} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Ellipsis className="size-4" aria-hidden />
        </Button>
        {open && (
          <BottomSheet title={name} onClose={() => setOpen(false)}>
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                className={cn(item(a), 'min-h-11')}
                aria-disabled={a.disabledReason ? true : undefined}
                onClick={() => {
                  if (a.disabledReason) return;
                  setOpen(false);
                  setTimeout(() => {
                    trigger.current?.focus();
                    a.onSelect();
                  });
                }}
              >
                {body(a)}
              </button>
            ))}
          </BottomSheet>
        )}
      </>
    );
  }

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <Button {...triggerProps}>
          <Ellipsis className="size-4" aria-hidden />
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-40 w-[214px] rounded-control border border-line bg-surface p-1 shadow-pop duration-hover animate-in fade-in-0"
          onCloseAutoFocus={(e) => {
            const action = chosen.current;
            chosen.current = null;
            if (!action) return;
            e.preventDefault();
            trigger.current?.focus();
            action.onSelect();
          }}
        >
          {actions.map((a) => (
            <Menu.Item
              key={a.label}
              className={cn(item(a), 'data-[highlighted]:bg-info-soft')}
              aria-disabled={a.disabledReason ? true : undefined}
              onSelect={(e) => {
                if (a.disabledReason) e.preventDefault();
                else chosen.current = a;
              }}
            >
              {body(a)}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
