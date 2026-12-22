/**
 * Builds the FOUR existing Student portals into public/<path>/, so the ALS main website serves them
 * on its own origin and port. Same architecture as tools/build-teacher.mjs and tools/build-parent.mjs.
 *
 *   Primary           LMS complete folder/Primary/apps/web                 -> /primary/
 *   Middle            LMS complete folder/Middle/LMS-Middle-school-main      -> /middle/
 *   High School       LMS complete folder/High School                        -> /high-school/
 *   Higher Secondary  LMS complete folder/Higher Secondry/highersecondrylms-main -> /higher-secondary/
 *
 * Each portal is built in its own child process with ITS OWN tooling and node_modules (Primary and
 * High School: Vite 8; Higher Secondary: Vite 5; Middle: esbuild). No portal file is changed on disk,
 * and no portal's own dist/ folder is written. What is added:
 *   - Vite portals: base '/<path>/' and outDir public/<path>/, on top of the portal's own vite.config.
 *   - Path fixes for portals written to run at the site root, applied IN MEMORY while bundling (or to
 *     the OUTPUT copy of a public file). Each fails the build with a clear message if its anchor text
 *     is no longer in the source, so nothing breaks silently.
 *
 *   node tools/build-students.mjs                 build each portal that is missing or out of date
 *   node tools/build-students.mjs --force         rebuild all four      (npm run build:students)
 *   node tools/build-students.mjs --force middle  rebuild one
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const SELF = fileURLToPath(import.meta.url);
const LMS = process.env.ALS_LMS_DIR || resolve(HERE, '..', '..', 'LMS complete folder');

const replaceOnce = (code, find, repl, what) => {
  if (!code.includes(find)) throw new Error(`source changed: cannot apply "${what}". Update tools/build-students.mjs.`);
  return code.replace(find, repl);
};
const prefixLiterals = (code, folders, base) =>
  code.replace(new RegExp(`(["'\`])/(${folders.join('|')})/`, 'g'), `$1${base}$2/`);

/**
 * The portals. `dir`: project folder. `base`: served path. `kind`: 'vite' | 'esbuild'.
 * `spa`: true when the portal uses BrowserRouter (every /<path>/... address gets its page).
 * `patches`: [file relative to the portal dir, description, transform] applied in memory.
 * `literals`: absolute public folders referenced as string literals, prefixed with the base.
 * `after(out)`: fixes on the OUTPUT copy of public files.
 */
export const STUDENT_PORTALS = [
  {
    id: 'primary', label: 'Primary', base: '/primary/', kind: 'vite', spa: true,
    dir: join(LMS, 'Primary', 'apps', 'web'),
    viteFrom: [join(LMS, 'Primary', 'apps', 'web', 'node_modules'), join(LMS, 'Primary', 'node_modules')],
    sources: ['src', 'public', 'index.html', 'vite.config.ts', 'package.json', '../../packages', '../../package-lock.json'],
    srcRoots: ['src/', '../../packages/'],
    literals: ['mock-media', 'icons'],
    patches: [
      ['src/app/router.tsx', 'router basename /primary', (c) =>
        replaceOnce(c, 'export const router = createBrowserRouter(',
          "export const router = ((routes: Parameters<typeof createBrowserRouter>[0]) => createBrowserRouter(routes, { basename: '/primary' }))(",
          'router basename')],
      ['src/mocks/browser.ts', 'mock API worker under /primary/', (c) =>
        replaceOnce(c, "serviceWorker: { url: '/mock-sw.js' },",
          "serviceWorker: { url: '/primary/mock-sw.js', options: { scope: '/primary/' } },", 'mock worker URL')],
      ['src/mocks/handlers.ts', 'mock live room under /primary/', (c) =>
        replaceOnce(c, '`${location.origin}/mock-live-room.html', '`${location.origin}/primary/mock-live-room.html', 'mock live room URL')],
      ['src/modules/student/primary/pages/achievements/certificate.tsx', 'certificate verify URL under /primary', (c) =>
        replaceOnce(c, '`${window.location.origin}/certificates/verify/', '`${window.location.origin}/primary/certificates/verify/', 'certificate verify URL')],
    ],
    after(out) {
      const sw = join(out, 'mock-sw.js');
      writeFileSync(sw, replaceOnce(readFileSync(sw, 'utf8'), "importScripts('/mockServiceWorker.js');",
        "importScripts('/primary/mockServiceWorker.js');", 'mock-sw.js importScripts'));
      fixManifest(join(out, 'manifest.webmanifest'), '/primary/');
    },
  },
  {
    id: 'middle', label: 'Middle', base: '/middle/', kind: 'esbuild', spa: false,
    dir: join(LMS, 'Middle', 'LMS-Middle-school-main'),
    sources: ['src', 'css', 'assets', 'index.html', 'package.json', 'scripts/build.mjs'],
  },
  {
    id: 'high-school', label: 'High School', base: '/high-school/', kind: 'vite', spa: false,
    dir: join(LMS, 'High School'),
    sources: ['src', 'public', 'index.html', 'vite.config.ts', 'package.json'],
    srcRoots: ['src/'],
    literals: ['brand'],
    patches: [],
  },
  {
    id: 'higher-secondary', label: 'Higher Secondary', base: '/higher-secondary/', kind: 'vite', spa: false,
    dir: join(LMS, 'Higher Secondry', 'highersecondrylms-main'),
    sources: ['src', 'public', 'index.html', 'vite.config.ts', 'package.json'],
    srcRoots: ['src/'],
    literals: [],
    patches: [],
  },
];

export const outDirOf = (p) => join(HERE, 'public', p.base.replace(/^\/|\/$/g, ''));

function fixManifest(file, base) {
  if (!existsSync(file)) return;
  const m = JSON.parse(readFileSync(file, 'utf8'));
  m.start_url = base;
  m.scope = base;
  for (const icon of m.icons ?? []) if (typeof icon.src === 'string' && icon.src.startsWith('/')) icon.src = base + icon.src.slice(1);
  writeFileSync(file, `${JSON.stringify(m, null, 2)}\n`);
}

// ------------------------------------------------------------------ staleness
function newestMtime(p) {
  if (!existsSync(p)) return 0;
  const s = statSync(p);
  if (!s.isDirectory()) return s.mtimeMs;
  let max = s.mtimeMs;
  for (const name of readdirSync(p)) {
    if (name === 'node_modules' || name === 'dist' || name === 'test' || name === 'tests' || /\.test\.tsx?$/.test(name)) continue;
    max = Math.max(max, newestMtime(join(p, name)));
  }
  return max;
}
export function isStale(p) {
  const built = join(outDirOf(p), 'index.html');
  if (!existsSync(built)) return true;
  const src = Math.max(...p.sources.map((s) => newestMtime(resolve(p.dir, s))), newestMtime(SELF));
  return src > statSync(built).mtimeMs;
}

// ------------------------------------------------------------------ parent process
function buildOne(p, log) {
  if (!existsSync(join(p.dir, 'package.json'))) return Promise.reject(new Error(`${p.label} portal not found at ${p.dir}`));
  log(`[student-portals] building the existing ${p.label} portal into public${p.base} ...`);
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [SELF, '--child', p.id],
      { cwd: p.dir, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0
      ? (log(`[student-portals] ${p.label} built: served at ${p.base}`), ok(true))
      : fail(new Error(`${p.label} portal build failed (exit code ${code})`))));
  });
}

/**
 * One build per portal at a time, across processes: the dev server rebuilds on start and restarts
 * when this file changes, so it can overlap with `npm run build:students`. A second build waits,
 * then re-checks whether the portal is still out of date. A lock older than 10 minutes is stale.
 */
const LOCKS = join(HERE, 'node_modules', '.cache', 'als-portal-locks');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withLock(p, fn) {
  const lock = join(LOCKS, p.id);
  mkdirSync(LOCKS, { recursive: true });
  let waited = false;
  for (;;) {
    try { mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let age = 0;
      try { age = Date.now() - statSync(lock).mtimeMs; } catch { continue; }
      if (age > 10 * 60 * 1000) { rmSync(lock, { recursive: true, force: true }); continue; }
      waited = true;
      await sleep(500);
    }
  }
  try { return await fn(waited); } finally { rmSync(lock, { recursive: true, force: true }); }
}

/** Builds every portal that is missing or out of date (or all of `only` with force); in parallel. */
export async function buildStudentPortals({ force = false, only = null, log = console.log } = {}) {
  const list = STUDENT_PORTALS.filter((p) => !only || only.includes(p.id));
  const todo = list.filter((p) => force || isStale(p));
  for (const p of list) if (!todo.includes(p)) log(`[student-portals] ${p.label} is up to date: served at ${p.base}`);
  const results = await Promise.allSettled(todo.map((p) => withLock(p, (waited) =>
    (waited && !force && !isStale(p)
      ? (log(`[student-portals] ${p.label} was just built by another process: served at ${p.base}`), false)
      : buildOne(p, log)))));
  const failed = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failed.length) throw new Error(failed.join('; '));
}

// ------------------------------------------------------------------ child process: one portal
function pathPatches(p) {
  const dir = p.dir.replace(/\\/g, '/');
  const roots = p.srcRoots.map((r) => resolve(p.dir, r).replace(/\\/g, '/') + '/');
  const applied = new Set();
  return {
    name: 'als-student-portal-paths',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0].replace(/\\/g, '/');
      if (!roots.some((r) => file.startsWith(r)) || !/\.(tsx?|jsx?)$/.test(file)) return null;
      let out = code;
      for (const [target, , fn] of p.patches) {
        if (file === resolve(dir, target).replace(/\\/g, '/')) { out = fn(out); applied.add(target); }
      }
      if (p.literals.length) out = prefixLiterals(out, p.literals, p.base);
      return out === code ? null : { code: out, map: null };
    },
    buildEnd(err) {
      if (err) return;
      const missing = p.patches.filter(([t]) => !applied.has(t)).map(([t, what]) => `${t} (${what})`);
      if (missing.length) this.error(`${p.label} portal path fixes not applied: ${missing.join(', ')}`);
    },
  };
}

function findVite(p) {
  for (const nm of p.viteFrom ?? [join(p.dir, 'node_modules')]) {
    const entry = join(nm, 'vite', 'dist', 'node', 'index.js');
    if (existsSync(entry)) return entry;
  }
  throw new Error(`${p.label} portal dependencies are missing. Run "npm install" in ${p.dir}`);
}

async function viteChild(p) {
  const vite = await import(pathToFileURL(findVite(p)).href);
  const configFile = ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'].map((f) => join(p.dir, f)).find(existsSync);
  const out = outDirOf(p);
  await vite.build({
    root: p.dir,
    configFile,
    mode: 'production',
    base: p.base,
    logLevel: 'warn',
    plugins: [pathPatches(p)],
    build: { outDir: out, emptyOutDir: true },
  });
  p.after?.(out);
}

/** Middle: the same esbuild options as its own scripts/build.mjs, written to OUR folder (its dist/ is untouched). */
async function esbuildChild(p) {
  const esbuildEntry = join(p.dir, 'node_modules', 'esbuild', 'lib', 'main.js');
  if (!existsSync(esbuildEntry)) throw new Error(`${p.label} portal dependencies are missing. Run "npm install" in ${p.dir}`);
  const { default: esbuild } = await import(pathToFileURL(esbuildEntry).href);
  const out = outDirOf(p);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await esbuild.build({
    absWorkingDir: p.dir,
    entryPoints: ['src/app.ts'],
    outfile: join(out, 'dist', 'bundle.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    charset: 'utf8',
    sourcemap: 'linked',
    minify: false,
    legalComments: 'none',
    banner: { js: '// ALS Middle School LMS - Unified Offline Bundle (compiled from TypeScript – edit src/, not this file)' },
    logLevel: 'warning',
  });
  // The page and its static files, exactly as they are (all paths in them are relative).
  cpSync(join(p.dir, 'index.html'), join(out, 'index.html'));
  cpSync(join(p.dir, 'css'), join(out, 'css'), { recursive: true });
  cpSync(join(p.dir, 'assets'), join(out, 'assets'), { recursive: true });
  // The copy keeps the source's old timestamp; stamp the page now so the up-to-date check works.
  const now = new Date();
  utimesSync(join(out, 'index.html'), now, now);
}

// ------------------------------------------------------------------ command line
if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  const args = process.argv.slice(2);
  let run;
  if (args[0] === '--child') {
    const p = STUDENT_PORTALS.find((x) => x.id === args[1]);
    run = !p ? Promise.reject(new Error(`unknown portal ${args[1]}`)) : (p.kind === 'esbuild' ? esbuildChild(p) : viteChild(p));
  } else {
    const ids = args.filter((a) => !a.startsWith('--'));
    run = buildStudentPortals({ force: args.includes('--force'), only: ids.length ? ids : null });
  }
  run.catch((e) => { console.error(`[student-portals] ${e.message}`); process.exit(1); });
}
