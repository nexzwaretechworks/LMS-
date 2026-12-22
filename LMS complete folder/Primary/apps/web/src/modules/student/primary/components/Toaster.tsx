import { useToasts } from '../state/toast';

/** Small, polite announcements ("+10 XP"), stacked at the bottom of the screen. */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="als-toaster" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="als-toast">
          {t.text}
        </div>
      ))}
    </div>
  );
}
