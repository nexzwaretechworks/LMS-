import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <>
      <p className="mb-4 font-semibold md:hidden">
        <span className="text-muted">
          Step {current + 1} of {steps.length}
        </span>{' '}
        · {steps[current]}
        <span className="mt-2 flex gap-1.5" aria-hidden>
          {steps.map((s, i) => (
            <span
              key={s}
              className={cn('h-1.5 flex-1 rounded-full', i <= current ? 'bg-primary' : 'bg-line')}
            />
          ))}
        </span>
      </p>
      <ol className="mb-5 hidden gap-2 md:flex" aria-label="Progress">
        {steps.map((label, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li
              key={label}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'flex min-w-0 flex-1 items-center gap-2.5 rounded-control border px-3.5 py-2.5',
                active ? 'border-primary bg-surface' : 'border-line bg-subtle',
              )}
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold',
                  done ? 'bg-success text-white' : active ? 'bg-primary text-white' : 'bg-track text-muted',
                )}
              >
                {done ? <Check className="size-4" strokeWidth={2.5} aria-label="Done" /> : i + 1}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[11px] font-semibold uppercase text-muted">Step {i + 1}</span>
                <span className="block truncate font-semibold">{label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The ID of the form inside the current step. "Next" submits it, so each step checks itself. */
export const STEP_FORM = 'wizard-step';

interface WizardCardProps {
  title?: string;
  /** Changes when the step changes, so focus moves to the new step. */
  step: number;
  children: ReactNode;
  onCancel?: () => void;
  onBack?: () => void;
  nextLabel?: string;
  nextDisabledReason?: string;
  loading?: boolean;
  extraActions?: ReactNode;
  narrow?: boolean;
}

export function WizardCard({
  title,
  step,
  children,
  onCancel,
  onBack,
  nextLabel = 'Next',
  nextDisabledReason,
  loading,
  extraActions,
  narrow,
}: WizardCardProps) {
  const heading = useRef<HTMLDivElement>(null);
  const first = useRef(step);
  useEffect(() => {
    if (step === first.current) return;
    first.current = -1;
    heading.current?.focus();
  }, [step]);
  return (
    <div className={cn('card p-5 md:p-7', narrow && 'max-w-[960px]')}>
      <div ref={heading} tabIndex={-1} className="outline-none">
        {title && <h2 className="mb-5 text-[19px]">{title}</h2>}
      </div>
      {children}
      <div className="mt-5 flex flex-wrap justify-between gap-2.5 border-t border-line pt-[18px]">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : (
          <span />
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-2.5">
          {onBack && (
            <Button variant="secondary" onClick={onBack}>
              Back
            </Button>
          )}
          {extraActions}
          <Button type="submit" form={STEP_FORM} loading={loading} disabledReason={nextDisabledReason}>
            {nextLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Asks before leaving a page with unsaved work, both inside the app and when the tab closes.
 * Call allowLeave() before a navigation that follows a successful save.
 */
export function useUnsavedGuard(dirty: boolean) {
  const [allowed] = useState(() => ({ current: false }));
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const dialog =
    blocker.state === 'blocked' ? (
      <ConfirmDialog
        title="Leave without saving?"
        description="What you entered on this page will be lost."
        confirmLabel="Leave page"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => blocker.proceed()}
        onClose={() => blocker.reset()}
      />
    ) : null;
  return {
    dialog,
    allowLeave: () => {
      allowed.current = true;
    },
  };
}
