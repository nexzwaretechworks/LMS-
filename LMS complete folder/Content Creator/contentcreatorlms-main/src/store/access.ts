import { create } from 'zustand';
import { ApiError } from '@/services/http';
import { useSession } from '@/store/session';
import { accessService, type LoadedAccess } from '@/services/access';
import type { PermissionKey } from '@/types';

/**
 * The signed-in account's permissions, in memory only (never persisted).
 * Loaded on sign-in and page load, and refreshed when the window regains focus and after any
 * 403 from the API, so a change Super Admin makes reaches an open tab without a reload.
 * These values only shape the UI. The backend decides what is allowed.
 */
type Status = 'idle' | 'loading' | 'ready' | 'error' | 'suspended';

interface AccessState {
  status: Status;
  access: LoadedAccess | null;
  error: string | null;
  /** Loads once; later calls return the same promise until `refresh` or `clear`. */
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  clear: () => void;
}

let inflight: Promise<void> | null = null;
/** Bumped by `clear`, so an answer for a previous session is never applied. */
let generation = 0;

export const useAccess = create<AccessState>()((set, get) => {
  const fetchAccess = (quiet: boolean) => {
    if (inflight) return inflight;
    if (!quiet) set({ status: 'loading', error: null });
    const gen = generation;
    inflight = accessService
      .me()
      .then((access) => {
        if (gen !== generation) return;
        set({ access, status: access.status === 'suspended' ? 'suspended' : 'ready', error: null });
      })
      .catch((e: unknown) => {
        if (gen !== generation) return;
        if (e instanceof ApiError && e.status === 403) set({ access: null, status: 'suspended', error: e.message });
        // A failed background refresh keeps the last known permissions.
        else if (quiet && get().access) return;
        else set({ access: null, status: 'error', error: e instanceof Error ? e.message : 'Could not load your permissions.' });
      })
      .finally(() => {
        if (gen === generation) inflight = null;
      });
    return inflight;
  };
  return {
    status: 'idle',
    access: null,
    error: null,
    load: () => (get().status === 'idle' ? fetchAccess(false) : (inflight ?? Promise.resolve())),
    refresh: () => fetchAccess(get().access !== null),
    clear: () => {
      generation += 1;
      inflight = null;
      set({ status: 'idle', access: null, error: null });
    },
  };
});

const NONE = {} as Record<PermissionKey, boolean>;

/** The current permission set. Until access has loaded, every permission reads as not granted. */
export const currentPermissions = (): Record<PermissionKey, boolean> => useAccess.getState().access?.permissions ?? NONE;

// Signing out, or signing in as someone else, drops the permissions held for the previous account.
useSession.subscribe((s, prev) => {
  if (s.creator?.id !== prev.creator?.id) useAccess.getState().clear();
});
