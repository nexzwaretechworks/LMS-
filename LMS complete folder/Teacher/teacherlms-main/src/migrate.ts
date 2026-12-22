import type { DB } from './types'

/** Brings data saved by an earlier version of the portal up to date without losing the teacher's changes:
 *  every collection that already exists is kept as it is, and new Phase 1 collections and settings come
 *  from the fresh sample data. */
export function migrate(raw: Partial<DB>, fresh: DB): DB {
  const out = { ...fresh, ...raw } as DB
  out.settings = { ...fresh.settings, ...raw.settings, notify: { ...fresh.settings.notify, ...raw.settings?.notify } }
  out.ai = { ...fresh.ai, ...raw.ai }
  return out
}
