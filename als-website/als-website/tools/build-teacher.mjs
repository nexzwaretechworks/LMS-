/**
 * Builds the EXISTING Teacher Portal (LMS complete folder/Teacher/teacherlms-main) into
 * public/teacher/, so the ALS main website serves it at /teacher/ on its own origin and port.
 *
 * The portal is built with its own Vite, plugins and node_modules, exactly as it is. Only two
 * command-line options are added: --base /teacher/ and --outDir pointing here. No Teacher Portal
 * file is changed, and its own dist/ folder is left alone.
 *
 *   node tools/build-teacher.mjs          build only if missing or older than the portal sources
 *   node tools/build-teacher.mjs --force  always rebuild   (npm run build:teacher)
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

/** The Teacher Portal project. Override with the ALS_TEACHER_PORTAL_DIR environment variable. */
export const TEACHER_DIR = process.env.ALS_TEACHER_PORTAL_DIR
  || resolve(HERE, '..', '..', 'LMS complete folder', 'Teacher', 'teacherlms-main');
export const TEACHER_BASE = '/teacher/';
export const TEACHER_OUT = join(HERE, 'public', 'teacher');

const SOURCES = ['src', 'public', 'index.html', 'vite.config.ts', 'package.json', 'package-lock.json'];

function newestMtime(p) {
  if (!existsSync(p)) return 0;
  const s = statSync(p);
  if (!s.isDirectory()) return s.mtimeMs;
  let max = s.mtimeMs;
  for (const name of readdirSync(p)) max = Math.max(max, newestMtime(join(p, name)));
  return max;
}

export function teacherBuildIsStale() {
  const built = join(TEACHER_OUT, 'index.html');
  if (!existsSync(built)) return true;
  const src = Math.max(...SOURCES.map((s) => newestMtime(join(TEACHER_DIR, s))));
  return src > statSync(built).mtimeMs;
}

/** Builds the portal; resolves when done, rejects with a readable message on failure. */
export function buildTeacherPortal({ force = false, log = console.log } = {}) {
  const viteBin = join(TEACHER_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(join(TEACHER_DIR, 'package.json'))) {
    return Promise.reject(new Error(`Teacher Portal not found at ${TEACHER_DIR}`));
  }
  if (!existsSync(viteBin)) {
    return Promise.reject(new Error(`Teacher Portal dependencies are missing. Run "npm install" in ${TEACHER_DIR}`));
  }
  if (!force && !teacherBuildIsStale()) {
    log('[teacher-portal] build is up to date: served at /teacher/');
    return Promise.resolve(false);
  }
  log('[teacher-portal] building the existing Teacher Portal into public/teacher/ ...');
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath,
      [viteBin, 'build', '--base', TEACHER_BASE, '--outDir', TEACHER_OUT, '--emptyOutDir', '--logLevel', 'warn'],
      { cwd: TEACHER_DIR, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0
      ? (log('[teacher-portal] built: served at /teacher/'), ok(true))
      : fail(new Error(`Teacher Portal build failed (exit code ${code})`))));
  });
}

// Run directly from the command line.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildTeacherPortal({ force: process.argv.includes('--force') })
    .catch((e) => { console.error(`[teacher-portal] ${e.message}`); process.exit(1); });
}
