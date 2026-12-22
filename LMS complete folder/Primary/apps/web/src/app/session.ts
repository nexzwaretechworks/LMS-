import { create } from 'zustand';
import { api, ApiError, refreshSessionResult, hasAccessToken, type Me } from '@als/api-client';

/**
 * The Primary portal has no login page: when there is no session, the app signs in
 * with this account on start-up. Defaults to the mock demo student (Class 3); override with env vars.
 */
const DEFAULT_ACCOUNT = {
  schoolId: import.meta.env.VITE_DEFAULT_SCHOOL_ID ?? 'ALS001',
  userId: import.meta.env.VITE_DEFAULT_STUDENT_ID ?? 'S1001',
  password: import.meta.env.VITE_DEFAULT_PASSWORD ?? 'Learn@123',
};

async function autoSignIn(): Promise<'ok' | 'offline' | 'denied'> {
  try {
    await api.login(DEFAULT_ACCOUNT);
    return 'ok';
  } catch (e) {
    return e instanceof ApiError && (e.kind === 'offline' || e.kind === 'server') ? 'offline' : 'denied';
  }
}

/** 'unreachable': we could not tell whether there is a session because the server could not be reached. */
type Status = 'booting' | 'anonymous' | 'authenticated' | 'unreachable';

interface SessionState {
  status: Status;
  me: Me | null;
  /** Set when the API reports the session ended (401 after refresh failed). */
  expired: boolean;
  boot: () => Promise<void>;
  loadMe: () => Promise<Me>;
  signedOut: (reason?: 'logout' | 'expired') => void;
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'booting',
  me: null,
  expired: false,
  async boot() {
    // The access token only lives in memory; after a reload the httpOnly refresh cookie gets a new one.
    if (!hasAccessToken()) {
      const r = await refreshSessionResult();
      if (r === 'offline') return set({ status: 'unreachable' });
      if (r === 'denied') {
        const a = await autoSignIn();
        if (a === 'offline') return set({ status: 'unreachable' });
        if (a === 'denied') return set({ status: 'anonymous' });
      }
    }
    try {
      await get().loadMe();
    } catch (e) {
      const unreachable = e instanceof ApiError && (e.kind === 'offline' || e.kind === 'server');
      set({ status: unreachable ? 'unreachable' : 'anonymous', me: null });
    }
  },
  async loadMe() {
    const me = await api.me();
    set({ status: 'authenticated', me, expired: false });
    return me;
  },
  signedOut(reason = 'logout') {
    set({ status: 'anonymous', me: null, expired: reason === 'expired' });
  },
}));
