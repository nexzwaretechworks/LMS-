import { useCallback, useEffect, useRef, useState } from 'react';
import { toast, useUi } from '@/store/ui';

interface Options<A extends unknown[], R> {
  success?: string | ((result: R, ...args: A) => string);
  onSuccess?: (result: R, ...args: A) => void;
  /** Show the error in the form instead of a toast. */
  inlineError?: boolean;
}

/** Runs a save with a pending flag, a toast and a refresh of every open list. */
export function useMutation<A extends unknown[], R>(
  action: (...args: A) => Promise<R>,
  options: Options<A, R> = {},
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ action, options });
  latest.current = { action, options };
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (...args: A) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await latest.current.action(...args);
      const { success, onSuccess } = latest.current.options;
      if (success) toast(typeof success === 'function' ? success(result, ...args) : success);
      useUi.getState().invalidate();
      if (mounted.current) onSuccess?.(result, ...args);
    } catch (e) {
      const { message } = e as Error;
      if (mounted.current && latest.current.options.inlineError) setError(message);
      else toast(message, 'error');
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  }, []);

  return { run, pending, error };
}
