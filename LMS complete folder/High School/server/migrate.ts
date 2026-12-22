import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT, config } from './config';

const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`Use only lower-case letters, digits and _ in "${s}".`); return s; };

/** Creates the database and its two accounts. Safe to run again: it also resets their passwords to the ones in .env. */
export async function setup() {
  const owner = new URL(config.ownerUrl), app = new URL(config.databaseUrl);
  const db = ident(owner.pathname.slice(1));
  if (app.username !== 'lms_app') throw new Error('DATABASE_URL must use the account name lms_app.');
  const c = new pg.Client({ connectionString: config.adminUrl });
  await c.connect();
  try {
    for (const u of [owner, app]) {
      const name = ident(decodeURIComponent(u.username));
      const exists = (await c.query('select 1 from pg_roles where rolname = $1', [name])).rowCount;
      await c.query(`${exists ? 'alter' : 'create'} role ${name} login nosuperuser nobypassrls password ${c.escapeLiteral(decodeURIComponent(u.password))}`);
    }
    // Lets the setup commands act under the app's own per-school rules.
    await c.query(`grant lms_app to ${ident(decodeURIComponent(owner.username))}`);
    if (!(await c.query('select 1 from pg_database where datname = $1', [db])).rowCount) {
      await c.query(`create database ${db} owner ${ident(decodeURIComponent(owner.username))} encoding 'UTF8' template template0`);
    }
  } finally { await c.end(); }
}

/** Applies each new file in server/migrations once, in name order. */
export async function migrate() {
  const c = new pg.Client({ connectionString: config.ownerUrl });
  await c.connect();
  const done: string[] = [];
  try {
    await c.query('select pg_advisory_lock(7301)');
    await c.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    const have = new Set((await c.query('select name from schema_migrations')).rows.map((r) => r.name));
    const dir = path.join(ROOT, 'server', 'migrations');
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      if (have.has(name)) continue;
      await c.query('begin');
      try {
        await c.query(readFileSync(path.join(dir, name), 'utf8'));
        await c.query('insert into schema_migrations (name) values ($1)', [name]);
        await c.query('commit');
      } catch (e) { await c.query('rollback'); throw e; }
      done.push(name);
    }
  } finally { await c.end(); }
  return done;
}
