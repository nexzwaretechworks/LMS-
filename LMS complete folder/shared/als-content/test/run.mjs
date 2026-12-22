// Runs test/*.test.ts: bundles each with esbuild (no install needed: uses an esbuild already present
// in the LMS folder), then runs it with Node's built-in test runner.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const candidates = [
  process.env.ESBUILD_PATH,
  resolve(here, '../../../Middle/LMS-Middle-school-main/node_modules/esbuild/lib/main.js'),
  resolve(here, '../../../Content Creator/contentcreatorlms-main/node_modules/esbuild/lib/main.js'),
].filter(Boolean);
const found = candidates.find((p) => existsSync(p));
if (!found) { console.error('esbuild not found; set ESBUILD_PATH'); process.exit(1); }
const { default: esbuild } = await import(pathToFileURL(found).href);
const out = mkdtempSync(join(tmpdir(), 'als-content-test-'));
const files = readdirSync(here).filter((f) => f.endsWith('.test.ts'));
const built = [];
for (const f of files) {
  const outfile = join(out, f.replace(/\.ts$/, '.mjs'));
  await esbuild.build({ entryPoints: [join(here, f)], bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'warning' });
  built.push(outfile);
}
const r = spawnSync(process.execPath, ['--test', ...built], { stdio: 'inherit' });
process.exit(r.status ?? 1);
