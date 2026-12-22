// Type-checks the contract with a TypeScript already installed in the LMS folder (no install needed).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const tsc = [
  process.env.TSC_PATH,
  resolve(here, '../../../Content Creator/contentcreatorlms-main/node_modules/typescript/bin/tsc'),
  resolve(here, '../../../High School/node_modules/typescript/bin/tsc'),
].filter(Boolean).find((p) => existsSync(p));
if (!tsc) { console.error('TypeScript not found; set TSC_PATH'); process.exit(1); }
const r = spawnSync(process.execPath, [tsc, '-p', resolve(here, '../tsconfig.json')], { stdio: 'inherit' });
if (r.status === 0) console.log('typecheck: ok');
process.exit(r.status ?? 1);
