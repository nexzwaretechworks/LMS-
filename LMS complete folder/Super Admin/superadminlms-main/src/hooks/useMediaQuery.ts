import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
  );
}

export const useIsPhone = () => useMediaQuery('(max-width: 767.98px)');
export const useIsDesktop = () => useMediaQuery('(min-width: 1200px)');
export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)');
