import { readFileSync } from 'node:fs';
import pg from 'pg';
import { config } from './config';
import type { Db } from './db';
import { migrate, setup } from './migrate';

const [command, ...args] = process.argv.slice(2);
const usage = `Commands
  npm run db:setup                  create the database and apply all changes
  npm run db:migrate                apply new database changes
  npm run db:seed                   add a development school with sample accounts
  npm run lms -- school <slug> "<name>"            add a school with the Class 9 and 10 subjects, chapters and existing lessons
  npm run lms -- class <slug> <9|10> <section>
  npm run lms -- users <slug> <file.csv>           add accounts (see README for the columns); prints a first password for each
  npm run lms -- setting <slug> <name> <value>     for example lumiDailyLimit 20, or lumiRetentionDays 90; "none" removes it`;

/** Table owner, so it can add schools. Used only by these commands, never by the running app. */
async function asOwner(fn: (db: Db) => Promise<void>) {
  const c = new pg.Client({ connectionString: config.ownerUrl });
  await c.connect();
  const db: Db = { all: async (q, a) => (await c.query(q, a)).rows, one: async (q, a) => (await c.query(q, a)).rows[0] };
  try { await c.query('begin'); await fn(db); await c.query('commit'); } catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
}

try {
  if (command === 'setup') { await setup(); console.log('Database ready. Applied:', (await migrate()).join(', ') || 'nothing new'); }
  else if (command === 'migrate') console.log('Applied:', (await migrate()).join(', ') || 'nothing new');
  else if (command === 'seed') {
    if (config.production) throw new Error('The sample school is for development only.');
    const { seedDemo } = await import('./seed');
    await asOwner(seedDemo);
  } else if (command && args.length >= 2) {
    const s = await import('./seed');
    await asOwner(async (db) => {
      if (command === 'school') { await s.addSchool(db, args[0], args[1]); console.log(`Added ${args[1]}.`); return; }
      const t = await s.useSchool(db, args[0]);
      if (command === 'class' && args[2]) { await s.addClass(db, Number(args[1]), args[2]); console.log(`Added ${args[1]}-${args[2]}.`); }
      else if (command === 'users') for (const u of await s.importUsers(db, readFileSync(args[1], 'utf8'))) console.log(`${u.login}\t${u.password}`);
      else if (command === 'setting' && args[2]) {
        await db.one('reset role');
        if (args[2] === 'none') await db.one('update tenants set settings = settings - $2 where id = $1', [t, args[1]]);
        else await db.one('update tenants set settings = settings || jsonb_build_object($2::text, $3::jsonb) where id = $1', [t, args[1], /^\d+$|^\[/.test(args[2]) ? args[2] : JSON.stringify(args[2])]);
        console.log(`Set ${args[1]} to ${args[2]}.`);
      } else throw new Error(usage);
    });
  } else console.log(usage);
} catch (e) { console.error((e as Error).message); process.exitCode = 1; }
