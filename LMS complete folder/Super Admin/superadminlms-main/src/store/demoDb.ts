import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSeed } from '@/mocks/seed';
import type { DemoDb } from '@/types';

export const DEMO_DB_KEY = 'als-demo-db';

interface DemoDbState {
  db: DemoDb;
  reset: () => void;
}

/** The mock backend's storage. Only files in src/mocks may read or write it. */
export const useDemoDb = create<DemoDbState>()(
  persist((set) => ({ db: createSeed(), reset: () => set({ db: createSeed() }) }), {
    name: DEMO_DB_KEY,
    // 2: School Admin permissions, more creator permissions, account activity.
    version: 2,
    // A stored state from an older shape is replaced by a fresh seed.
    migrate: () => ({ db: createSeed() }) as DemoDbState,
    partialize: (s) => ({ db: s.db }) as DemoDbState,
  }),
);

// Keep several open browser tabs on the same data.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DEMO_DB_KEY) void useDemoDb.persist.rehydrate();
  });
}

export const readDb = (): DemoDb => useDemoDb.getState().db;

/** Runs a change on a copy and stores it. If the change throws, nothing is saved. */
export function writeDb<T>(change: (db: DemoDb) => T): T {
  const copy = structuredClone(readDb());
  const result = change(copy);
  useDemoDb.setState({ db: copy });
  return result;
}
