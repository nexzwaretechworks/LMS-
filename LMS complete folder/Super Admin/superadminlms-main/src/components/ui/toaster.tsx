import { X } from 'lucide-react';
import { useUi } from '@/store/ui';
import { cn } from '@/utils/cn';

const DOT = { success: 'bg-[#4FD1A1]', error: 'bg-[#FF8A8F]', info: 'bg-[#8FB4FF]' };

export function Toaster() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div
      role="status"
      aria-live="polite"
      className="on-navy pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex flex-col items-center gap-2 md:inset-x-auto md:right-6 md:items-end"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-control bg-ink py-2 pl-4 pr-2 text-sm text-white shadow-pop duration-page animate-in fade-in-0 slide-in-from-bottom-2"
        >
          <span className={cn('size-2 shrink-0 rounded-full', DOT[t.tone])} aria-hidden />
          <span>
            {t.tone === 'error' && <span className="sr-only">Error: </span>}
            {t.message}
          </span>
          <button
            type="button"
            aria-label="Dismiss message"
            className="touch-sq flex size-7 items-center justify-center rounded-lg text-white/70 hover:text-white"
            onClick={() => dismiss(t.id)}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
