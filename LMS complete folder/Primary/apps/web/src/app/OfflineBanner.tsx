import { useEffect, useState } from 'react';

/** Small banner while the browser reports no connection. Screens show their own retry states too. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="als-offline-banner" role="status" aria-live="polite">
      📡 You're offline. We'll keep trying when you're back.
    </div>
  );
}
