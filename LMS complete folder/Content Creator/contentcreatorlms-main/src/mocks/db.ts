import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Creator, Db } from '@/types';
import { buildSeed } from './seed';

interface DbState {
  db: Db;
  /** Apply a change to a copy of the db and commit it only if the recipe does not throw. */
  mutate: <T>(recipe: (draft: Db) => T) => T;
  reset: () => void;
}

export const DB_STORAGE_KEY = 'als-cc-demo-db';

export const useDb = create<DbState>()(
  persist(
    (set, get) => ({
      db: buildSeed(),
      mutate: (recipe) => {
        const draft = structuredClone(get().db);
        const result = recipe(draft);
        set({ db: draft });
        return result;
      },
      reset: () => set({ db: buildSeed() }),
    }),
    {
      name: DB_STORAGE_KEY,
      version: 5,
      partialize: (s) => ({ db: s.db }),
      // v4 -> v5 keeps the demo data and turns on the four permissions added in v5 for existing accounts
      // (as the seed does). Older versions start from a fresh seed.
      migrate: (persisted, version) => {
        const db = (persisted as { db?: Db } | undefined)?.db;
        if (version !== 4 || !db?.creators) return { db: buildSeed() };
        for (const c of db.creators) c.permissions = { ...{ editContent: true, saveDrafts: true, submitForApproval: true, viewLibrary: true }, ...(c.permissions as Partial<Creator["permissions"]>) } as Creator["permissions"];
        return { db };
      },
    },
  ),
);
