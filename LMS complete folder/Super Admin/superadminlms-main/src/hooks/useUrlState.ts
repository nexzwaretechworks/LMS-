import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Keeps tabs, filters and pages in the URL. Default values are left out, so links stay short.
 * Changing anything except the page goes back to page 1.
 */
export function useUrlState<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams();
  const defaultsKey = JSON.stringify(defaults);

  const state = useMemo(() => {
    const base = JSON.parse(defaultsKey) as T;
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, params.get(k) ?? v])) as {
      [K in keyof T]: string;
    };
  }, [params, defaultsKey]);

  const update = useCallback(
    (changes: Partial<Record<keyof T, string>>, options: { replace?: boolean } = {}) => {
      const base = JSON.parse(defaultsKey) as T;
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (!('page' in changes)) next.delete('page');
          for (const [key, value] of Object.entries(changes) as [string, string][]) {
            if (!value || value === base[key]) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: options.replace, preventScrollReset: true },
      );
    },
    [setParams, defaultsKey],
  );

  return [state, update] as const;
}
