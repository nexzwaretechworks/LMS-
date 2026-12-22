import { useCallback, useEffect, useRef, useState } from 'react';
import { allowRetry } from '@/services/apiClient';
import { useUi } from '@/store/ui';

export interface Query<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  retry: () => void;
}

/**
 * Loads data for a key. It reloads when the key changes or after any save. Data already on screen
 * stays visible while the same key refreshes; a new key shows the loading state unless keepPrevious is set.
 */
export function useQuery<T>(
  key: string | null,
  load: () => Promise<T>,
  options: { keepPrevious?: boolean } = {},
): Query<T> {
  const version = useUi((s) => s.dataVersion);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string | null; data?: T; error: string | null }>({
    key: null,
    error: null,
  });
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (key === null) return;
    let current = true;
    loadRef.current().then(
      (data) => current && setState({ key, data, error: null }),
      (e: Error) => current && setState({ key, error: e.message }),
    );
    return () => {
      current = false;
    };
  }, [key, version, attempt]);

  const retry = useCallback(() => {
    allowRetry();
    setState({ key: null, error: null });
    setAttempt((n) => n + 1);
  }, []);

  const fresh = state.key === key;
  return {
    data: fresh || options.keepPrevious ? state.data : undefined,
    error: fresh ? state.error : null,
    loading: key !== null && !fresh && !(options.keepPrevious && state.data !== undefined),
    retry,
  };
}
