import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PublicCreator, SessionCreator } from '@/types';

/** Drops permissions (and anything else not part of the session profile) before it is stored. */
function toSession(c: PublicCreator | SessionCreator): SessionCreator {
  const { permissions: _p, ...rest } = c as PublicCreator;
  return rest;
}

interface SessionState {
  /** Profile only. Permissions are never kept here: see store/access.ts. */
  creator: SessionCreator | null;
  remember: boolean;
  /** Set during first-time password flow, before a full session exists. */
  pendingFirstLogin: SessionCreator | null;
  signIn: (creator: PublicCreator | SessionCreator, remember: boolean) => void;
  setCreator: (creator: PublicCreator | SessionCreator) => void;
  setPending: (creator: PublicCreator | SessionCreator | null) => void;
  signOut: () => void;
}

const TAB_MARKER = 'als-cc-tab-alive';

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      creator: null,
      remember: false,
      pendingFirstLogin: null,
      signIn: (creator, remember) => {
        sessionStorage.setItem(TAB_MARKER, '1');
        set({ creator: toSession(creator), remember, pendingFirstLogin: null });
      },
      setCreator: (creator) => set({ creator: toSession(creator) }),
      setPending: (pending) => set({ pendingFirstLogin: pending ? toSession(pending) : null }),
      signOut: () => set({ creator: null, pendingFirstLogin: null }),
    }),
    {
      name: 'als-cc-session',
      onRehydrateStorage: () => (state) => {
        // Sessions stored by older builds still carry permissions: drop them.
        if (state?.creator && 'permissions' in state.creator) state.setCreator(state.creator);
        // Without "Remember me", the session only survives within the same browser tab session.
        if (state && state.creator && !state.remember && !sessionStorage.getItem(TAB_MARKER)) {
          state.signOut();
        }
      },
    },
  ),
);

export const currentCreatorId = () => useSession.getState().creator?.id ?? useSession.getState().pendingFirstLogin?.id ?? '';
