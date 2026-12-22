import { useEffect } from 'react';
import { usePreferences, useUpdatePreferences, type Preferences } from '@als/api-client';
import { DEFAULT_PREFS, usePrefsStore } from './prefs';

/** Loads the child's preferences from the API, mirrors them into the local store and the <html> classes. */
export function usePrefsSync(): void {
  const q = usePreferences();
  const setPrefs = usePrefsStore((s) => s.setPrefs);
  const prefs = usePrefsStore((s) => s.prefs);
  useEffect(() => {
    if (q.data) setPrefs(q.data);
  }, [q.data, setPrefs]);
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('als-text-large', prefs.textSize === 'large');
    html.classList.toggle('als-text-extra-large', prefs.textSize === 'extra-large');
    html.classList.toggle('als-reduced-motion', prefs.reducedMotion);
    return () => html.classList.remove('als-text-large', 'als-text-extra-large', 'als-reduced-motion');
  }, [prefs]);
}

/** Current preferences + an updater that saves to the API (optimistic). */
export function usePrefs(): [Preferences, (patch: Partial<Preferences>) => void] {
  const prefs = usePrefsStore((s) => s.prefs) ?? DEFAULT_PREFS;
  const setPrefs = usePrefsStore((s) => s.setPrefs);
  const update = useUpdatePreferences();
  return [
    prefs,
    (patch) => {
      const next = { ...prefs, ...patch };
      setPrefs(next);
      update.mutate(next, { onError: () => setPrefs(prefs) });
    },
  ];
}
