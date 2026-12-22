import { createApp } from './app';
import { config } from './config';
import { pool, shared, sharedPool } from './db';
import { startJobs } from './jobs';

// Fail at start, not when the first certificate is issued.
void config.certificateSecret;
// The per-school rules do not apply to a superuser or to the owner of the tables.
const role = await shared.one(`select r.rolsuper or r.rolbypassrls or exists (select 1 from pg_tables where schemaname = 'public' and tableowner = current_user) as unsafe from pg_roles r where r.rolname = current_user`);
if (role?.unsafe) throw new Error('DATABASE_URL must use the lms_app account, not the owner or an administrator.');

const server = createApp().listen(config.port, () => console.log(`High School LMS API on http://localhost:${config.port}`));
const stopJobs = startJobs();
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { stopJobs(); server.close(() => { void pool.end(); void sharedPool.end(); }); });
