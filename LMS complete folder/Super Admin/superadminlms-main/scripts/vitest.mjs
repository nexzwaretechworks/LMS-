// Vitest on Windows loads itself twice, and finds no tests, when the terminal's folder starts with
// a lower-case drive letter (some editors open it that way). Start it from the upper-case path.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase());
const args = [`${root}node_modules/vitest/vitest.mjs`, ...process.argv.slice(2)];
const { status } = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
