/**
 * Builds the EXISTING Parent Portal (LMS complete folder/Parent) into public/parent/, so the ALS
 * main website serves it at /parent/ on its own origin and port. Same architecture as
 * tools/build-teacher.mjs.
 *
 * The portal is built by its OWN Vite (v6), with its own vite.config.ts, plugins, Tailwind/PostCSS
 * and node_modules. No Parent Portal file is changed on disk. Because the portal was written to
 * run at the site root, this build adds:
 *   - base '/parent/' and outDir public/parent/
 *   - a few path fixes applied IN MEMORY while bundling (see PATCHES). Each one fails the build
 *     with a clear message if its anchor text is no longer in the source, so nothing breaks silently.
 *   - tools/parent-handoff.ts: opens the portal session after the main website's Parent Login.
 *
 *   node tools/build-parent.mjs          build only if missing or older than the portal sources
 *   node tools/build-parent.mjs --force  always rebuild   (npm run build:parent)
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const SELF = fileURLToPath(import.meta.url);

/** The Parent Portal project. Override with the ALS_PARENT_PORTAL_DIR environment variable. */
export const PARENT_DIR = process.env.ALS_PARENT_PORTAL_DIR
  || resolve(HERE, '..', '..', 'LMS complete folder', 'Parent');
export const PARENT_BASE = '/parent/';
export const PARENT_OUT = join(HERE, 'public', 'parent');
const HANDOFF = join(HERE, 'tools', 'parent-handoff.ts');

const SOURCES = ['src', 'public', 'index.html', 'vite.config.ts', 'package.json', 'package-lock.json',
  'tailwind.config.ts', 'postcss.config.js'];

function newestMtime(p) {
  if (!existsSync(p)) return 0;
  const s = statSync(p);
  if (!s.isDirectory()) return s.mtimeMs;
  let max = s.mtimeMs;
  for (const name of readdirSync(p)) {
    if (name === 'test' || /\.test\.tsx?$/.test(name)) continue;
    max = Math.max(max, newestMtime(join(p, name)));
  }
  return max;
}

export function parentBuildIsStale() {
  const built = join(PARENT_OUT, 'index.html');
  if (!existsSync(built)) return true;
  const src = Math.max(
    ...SOURCES.map((s) => newestMtime(join(PARENT_DIR, s))),
    newestMtime(HANDOFF), newestMtime(SELF),
  );
  return src > statSync(built).mtimeMs;
}

/** Builds the portal in a child process (its own Vite version); resolves when done. */
export function buildParentPortal({ force = false, log = console.log } = {}) {
  if (!existsSync(join(PARENT_DIR, 'package.json'))) {
    return Promise.reject(new Error(`Parent Portal not found at ${PARENT_DIR}`));
  }
  if (!existsSync(join(PARENT_DIR, 'node_modules', 'vite', 'package.json'))) {
    return Promise.reject(new Error(`Parent Portal dependencies are missing. Run "npm install" in ${PARENT_DIR}`));
  }
  if (!force && !parentBuildIsStale()) {
    log('[parent-portal] build is up to date: served at /parent/');
    return Promise.resolve(false);
  }
  log('[parent-portal] building the existing Parent Portal into public/parent/ ...');
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [SELF, '--child'],
      { cwd: PARENT_DIR, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0
      ? (log('[parent-portal] built: served at /parent/'), ok(true))
      : fail(new Error(`Parent Portal build failed (exit code ${code})`))));
  });
}

// ------------------------------------------------------------------ in-memory path fixes
const norm = (id) => id.split('?')[0].replace(/\\/g, '/');
const SRC = `${PARENT_DIR.replace(/\\/g, '/')}/src/`;

/** [file (relative to src/), description, transform(code) -> code]; transform throws if the anchor is missing. */
const replaceOnce = (code, find, repl, what) => {
  if (!code.includes(find)) throw new Error(`Parent Portal source changed: cannot apply "${what}". Update tools/build-parent.mjs.`);
  return code.replace(find, repl);
};
const PATCHES = [
  ['App.tsx', 'router basename /parent', (c) =>
    replaceOnce(c, '<BrowserRouter future=', '<BrowserRouter basename="/parent" future=', 'router basename')],
  ['main.tsx', 'MSW worker under /parent/ + main-website sign-in handoff', (c) =>
    replaceOnce(c,
      "await worker.start({ onUnhandledRequest: 'bypass', quiet: true });",
      "await worker.start({ onUnhandledRequest: 'bypass', quiet: true, serviceWorker: { url: '/parent/mockServiceWorker.js', options: { scope: '/parent/' } } });\n"
      + "  await (await import('virtual:als-parent-handoff')).consumeAlsHandoff();",
      'MSW worker URL')],
  ['components/common/CertificateCard.tsx', 'certificate verify URL under /parent', (c) =>
    replaceOnce(c, '`${origin}/verify/${id}`', '`${origin}/parent/verify/${id}`', 'certificate verify URL')],
];

function alsParentPatches() {
  const applied = new Set();
  return {
    name: 'als-parent-portal-paths',
    enforce: 'pre',
    resolveId(id) { return id === 'virtual:als-parent-handoff' ? HANDOFF : null; },
    transform(code, id) {
      const file = norm(id);
      if (!file.startsWith(SRC) || !/\.(tsx?|jsx?)$/.test(file)) return null;
      const rel = file.slice(SRC.length);
      let out = code;
      for (const [target, , fn] of PATCHES) if (rel === target) { out = fn(out); applied.add(target); }
      // Public brand images are referenced as absolute "/brand/..." string literals.
      out = out.replace(/(["'`])\/brand\//g, '$1/parent/brand/');
      return out === code ? null : { code: out, map: null };
    },
    buildEnd(err) {
      if (err) return;
      const missing = PATCHES.filter(([t]) => !applied.has(t)).map(([t, what]) => `${t} (${what})`);
      if (missing.length) this.error(`Parent Portal path fixes not applied: ${missing.join(', ')}`);
    },
  };
}

/** The manifest is a public file copied as-is; point its paths at /parent/ in the OUTPUT copy only. */
function fixManifest() {
  const p = join(PARENT_OUT, 'manifest.webmanifest');
  if (!existsSync(p)) return;
  const m = JSON.parse(readFileSync(p, 'utf8'));
  m.start_url = '/parent/parent';
  m.scope = '/parent/';
  for (const icon of m.icons ?? []) if (typeof icon.src === 'string' && icon.src.startsWith('/')) icon.src = `/parent${icon.src}`;
  writeFileSync(p, `${JSON.stringify(m, null, 2)}\n`);
}

async function childBuild() {
  const vite = await import(pathToFileURL(join(PARENT_DIR, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href);
  await vite.build({
    root: PARENT_DIR,
    configFile: join(PARENT_DIR, 'vite.config.ts'),
    mode: 'production',
    base: PARENT_BASE,
    logLevel: 'warn',
    plugins: [alsParentPatches()],
    build: { outDir: PARENT_OUT, emptyOutDir: true },
  });
  fixManifest();
}

// ------------------------------------------------------------------ command line
if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  const run = process.argv.includes('--child') ? childBuild() : buildParentPortal({ force: process.argv.includes('--force') });
  run.catch((e) => { console.error(`[parent-portal] ${e.message}`); process.exit(1); });
}
