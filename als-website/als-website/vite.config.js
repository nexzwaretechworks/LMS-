import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { existsSync, statSync } from 'node:fs';
import { buildTeacherPortal } from './tools/build-teacher.mjs';
import { buildParentPortal } from './tools/build-parent.mjs';
import { buildStudentPortals, STUDENT_PORTALS } from './tools/build-students.mjs';

// /login (without the trailing slash) serves the common login page in dev and preview,
// as static hosts do for login/index.html.
const cleanLoginUrl = {
  name: 'als-clean-login-url',
  configureServer(server) { server.middlewares.use(rewriteLogin); },
  configurePreviewServer(server) { server.middlewares.use(rewriteLogin); },
};
function rewriteLogin(req, _res, next) {
  if (req.url === '/login' || req.url.startsWith('/login?')) req.url = '/login/' + req.url.slice(6);
  next();
}

// The existing Teacher Portal (LMS complete folder/Teacher/teacherlms-main) is built with its own
// tooling into public/teacher/ (see tools/build-teacher.mjs) and served by this site at /teacher/,
// on the same origin and port. `npm run dev` and `npm run build` rebuild it when its sources changed.
const teacherPortal = {
  name: 'als-teacher-portal',
  async config(_cfg, { command, isPreview }) {
    if (isPreview) return;
    try {
      await buildTeacherPortal();
    } catch (e) {
      if (command === 'build') throw e;
      console.warn(`[teacher-portal] ${e.message}. /teacher/ will not be available.`);
    }
  },
  configureServer(server) { server.middlewares.use(rewriteTeacher); },
  configurePreviewServer(server) { server.middlewares.use(rewriteTeacher); },
};
// /teacher and /teacher/ -> the portal's built page (the dev server does not serve folder indexes
// from public/). The portal uses HashRouter, so its own routes never reach the server.
function rewriteTeacher(req, _res, next) {
  const m = req.url.match(/^\/teacher\/?(\?.*)?$/);
  if (m) req.url = '/teacher/index.html' + (m[1] || '');
  next();
}

// The existing Parent Portal (LMS complete folder/Parent) is built the same way into public/parent/
// (see tools/build-parent.mjs) and served at /parent/. It uses BrowserRouter (basename /parent), so
// every /parent/... address that is not a real file gets the portal's page (SPA fallback).
const parentPortal = {
  name: 'als-parent-portal',
  async config(_cfg, { command, isPreview }) {
    if (isPreview) return;
    try {
      await buildParentPortal();
    } catch (e) {
      if (command === 'build') throw e;
      console.warn(`[parent-portal] ${e.message}. /parent/ will not be available.`);
    }
  },
  configureServer(server) { server.middlewares.use(parentFallback(resolve(import.meta.dirname, 'public'))); },
  configurePreviewServer(server) { server.middlewares.use(parentFallback(resolve(import.meta.dirname, 'dist'))); },
};
function parentFallback(rootDir) {
  return (req, _res, next) => {
    const [path, query = ''] = req.url.split(/\?(.*)/s);
    if (path === '/parent' || path.startsWith('/parent/')) {
      let file = '';
      try { file = resolve(rootDir, '.' + decodeURIComponent(path)); } catch { /* bad escape: treat as a route */ }
      const isFile = file.startsWith(resolve(rootDir, 'parent')) && existsSync(file) && statSync(file).isFile();
      if (!isFile) req.url = '/parent/index.html' + (query ? `?${query}` : '');
    }
    next();
  };
}

// The four existing Student portals (Primary, Middle, High School, Higher Secondary) are built the
// same way into public/<path>/ (see tools/build-students.mjs) and served at /primary/, /middle/,
// /high-school/ and /higher-secondary/. Primary uses BrowserRouter (basename /primary), so it gets a
// page fallback for every route; the other three use #hash routes and need only their folder page.
const studentPortals = {
  name: 'als-student-portals',
  async config(_cfg, { command, isPreview }) {
    if (isPreview) return;
    try {
      await buildStudentPortals();
    } catch (e) {
      if (command === 'build') throw e;
      console.warn(`[student-portals] ${e.message}. That portal will not be available.`);
    }
  },
  configureServer(server) { server.middlewares.use(studentFallback(resolve(import.meta.dirname, 'public'))); },
  configurePreviewServer(server) { server.middlewares.use(studentFallback(resolve(import.meta.dirname, 'dist'))); },
};
function studentFallback(rootDir) {
  const portals = STUDENT_PORTALS.map((p) => ({ prefix: p.base.slice(0, -1), spa: p.spa }));
  return (req, res, next) => {
    const [path, query = ''] = req.url.split(/\?(.*)/s);
    const p = portals.find((x) => path === x.prefix || path.startsWith(x.prefix + '/'));
    if (p) {
      const page = `${p.prefix}/index.html${query ? `?${query}` : ''}`;
      // '/middle' -> '/middle/': the portals' relative paths (css/, assets/) need the trailing slash.
      if (path === p.prefix) { res.statusCode = 301; res.setHeader('Location', `${p.prefix}/${query ? `?${query}` : ''}`); res.end(); return; }
      if (path === p.prefix + '/') req.url = page;
      else if (p.spa) {
        let file = '';
        try { file = resolve(rootDir, '.' + decodeURIComponent(path)); } catch { /* bad escape: treat as a route */ }
        const isFile = file.startsWith(resolve(rootDir, p.prefix.slice(1))) && existsSync(file) && statSync(file).isFile();
        if (!isFile) req.url = page;
      }
    }
    next();
  };
}

export default defineConfig({
  plugins: [cleanLoginUrl, teacherPortal, parentPortal, studentPortals],
 server: {
  port: 5180,
  host: '0.0.0.0',
  allowedHosts: ['chase-profile-tweak.ngrok-free.dev'],
},
  preview: { port: 4180 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        student: resolve(import.meta.dirname, 'student/index.html'),
        login: resolve(import.meta.dirname, 'login/index.html'),
      },
    },
  },
});
