import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Session, SuperAdmin } from '@/types';

const KEY = 'als-session';

interface AuthState {
  session: Session | null;
  remember: boolean;
  signIn: (session: Session, remember: boolean) => void;
  updateUser: (user: SuperAdmin) => void;
  signOut: () => void;
}

/** "Remember me" keeps the session in localStorage. Otherwise it ends with the browser tab. */
const storage: StateStorage = {
  getItem: (name) => sessionStorage.getItem(name) ?? localStorage.getItem(name),
  setItem: (name, value) => {
    const remember = (JSON.parse(value) as { state: { remember: boolean } }).state.remember;
    (remember ? sessionStorage : localStorage).removeItem(name);
    (remember ? localStorage : sessionStorage).setItem(name, value);
  },
  removeItem: (name) => {
    sessionStorage.removeItem(name);
    localStorage.removeItem(name);
  },
};

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      remember: false,
      signIn: (session, remember) => set({ session, remember }),
      updateUser: (user) => set((s) => (s.session ? { session: { ...s.session, user } } : s)),
      signOut: () => {
        set({ session: null, remember: false });
        storage.removeItem(KEY);
      },
    }),
    { name: KEY, storage: createJSONStorage(() => storage) },
  ),
);
