import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Button } from './button';

const overlay = 'fixed inset-0 z-50 bg-ink/45 duration-page animate-in fade-in-0';

/** Remembers what had focus before a dialog opened and gives focus back when it closes. */
function useFocusReturn() {
  const previous = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      previous.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      if (previous.current?.isConnected) previous.current.focus();
    },
  };
}

const CloseButton = () => (
  <Primitive.Close asChild>
    <Button variant="secondary" size="icon" aria-label="Close">
      <X className="size-4" aria-hidden />
    </Button>
  </Primitive.Close>
);

interface ModalProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** Show the X button. Use it when there is no Cancel button. */
  closable?: boolean;
  wide?: boolean;
}

/** Render it only while it should be open. Esc, the backdrop and Cancel all call onClose. */
export function Modal({ title, description, onClose, children, footer, closable, wide }: ModalProps) {
  const focus = useFocusReturn();
  return (
    <Primitive.Root open onOpenChange={(open) => !open && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className={overlay} />
        <Primitive.Content
          {...focus}
          {...(!description && { 'aria-describedby': undefined })}
          className={cn(
            'fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-card bg-surface shadow-pop outline-none duration-page animate-in fade-in-0',
            wide ? 'max-w-[640px]' : 'max-w-[460px]',
          )}
        >
          <div className="flex items-start justify-between gap-3 px-6 pt-6">
            <Primitive.Title className="pt-0.5 text-[19px] leading-snug">{title}</Primitive.Title>
            {closable && <CloseButton />}
          </div>
          <div className="min-h-0 overflow-y-auto px-6 pb-6 pt-3">
            {description && (
              <Primitive.Description asChild>
                <div className="mb-4 text-muted">{description}</div>
              </Primitive.Description>
            )}
            {children}
            {footer && <div className="mt-5 flex flex-wrap justify-end gap-2.5">{footer}</div>}
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

interface ConfirmProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive,
  loading,
  onConfirm,
  onClose,
}: ConfirmProps) {
  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'destructive' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

interface DrawerProps {
  title: ReactNode;
  /** Small text above or below the title. */
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: 420 | 460 | 560;
}

const WIDTHS = { 420: 'md:w-[420px]', 460: 'md:w-[460px]', 560: 'md:w-[560px]' };

export function Drawer({
  title,
  eyebrow,
  subtitle,
  leading,
  onClose,
  children,
  footer,
  width = 420,
}: DrawerProps) {
  const focus = useFocusReturn();
  return (
    <Primitive.Root open onOpenChange={(open) => !open && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className={overlay} />
        <Primitive.Content
          {...focus}
          aria-describedby={undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-surface shadow-pop outline-none duration-page animate-in slide-in-from-right',
            WIDTHS[width],
          )}
        >
          <div className="flex items-start gap-3 px-6 pb-4 pt-6">
            {leading}
            <div className="min-w-0 flex-1">
              {eyebrow && <p className="text-xs text-muted">{eyebrow}</p>}
              <Primitive.Title className="text-xl leading-snug">{title}</Primitive.Title>
              {subtitle && <p className="break-words text-[13px] text-muted">{subtitle}</p>}
            </div>
            <CloseButton />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
          {footer && <div className="mx-6 border-t border-line py-4">{footer}</div>}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

/** Slides up from the bottom on phones. */
export function BottomSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const focus = useFocusReturn();
  return (
    <Primitive.Root open onOpenChange={(open) => !open && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className={overlay} />
        <Primitive.Content
          {...focus}
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-card bg-surface p-4 shadow-pop outline-none duration-page animate-in slide-in-from-bottom"
        >
          <Primitive.Title className="px-3 pb-2 text-base">{title}</Primitive.Title>
          {children}
          <Button variant="secondary" className="mt-2 w-full" onClick={onClose}>
            Cancel
          </Button>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
