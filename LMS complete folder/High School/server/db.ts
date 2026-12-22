import pg from 'pg';
import { config } from './config';

// bigint and numeric as JS numbers: nothing here comes near 2^53.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1700, Number);
// A plain date stays text, so it never shifts with the server's time zone.
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 15 });
pool.on('error', (e) => console.error('Database connection lost:', e.message));

export type Row = Record<string, any>;
export interface Db {
  all<T = Row>(sql: string, args?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, args?: unknown[]): Promise<T | undefined>;
}
const wrap = (c: pg.Pool | pg.PoolClient): Db => ({
  all: async (sql, args) => (await c.query(sql, args)).rows,
  one: async (sql, args) => (await c.query(sql, args)).rows[0],
});
// Separate from `pool`: a request may use this while it holds a transaction, and one pool for both could lock up when full.
export const sharedPool = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });
sharedPool.on('error', (e) => console.error('Database connection lost:', e.message));
/** For the few tables that belong to no school: tenants, sessions, rate limits. */
export const shared = wrap(sharedPool);

/** Runs in one transaction that can only see this school's rows. */
export async function inSchool<T>(tenantId: string, fn: (db: Db) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  let broken: Error | undefined;
  try {
    await c.query('begin');
    await c.query("select set_config('app.tenant', $1, true)", [tenantId]);
    const out = await fn(wrap(c));
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch((x) => { broken = x; });
    throw e;
  } finally {
    c.release(broken);
  }
}
