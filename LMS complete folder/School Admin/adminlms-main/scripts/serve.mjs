// Zero-dependency static dev server for the admin portal.
// Serves the project root as files are laid out on disk: no clean-URL redirects
// (so /login.html stays /login.html) and no SPA fallback. The root URL / is the
// entry page, the School Admin Login (login.html); the dashboard is /index.html.
//   node scripts/serve.mjs          -> http://localhost:5173/
//   node scripts/serve.mjs --open   -> same, and opens it in the default browser (npm start)
//   PORT=8080 (bash) or $env:PORT=8080 (PowerShell) changes the port; NO_OPEN=1 skips --open.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || 'localhost';
const ENTRY = '/login.html';
const OPEN = process.argv.includes('--open') && !process.env.NO_OPEN && !process.env.CI;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.zip': 'application/zip', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg',
};

const server = http.createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (path === '/') path = ENTRY;
  else if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); return res.end('Forbidden'); }
  try {
    if (!(await stat(file)).isFile()) throw new Error('not a file');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`404 Not Found: ${path}`);
  }
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Set another port: $env:PORT=8080 (PowerShell) or PORT=8080 (bash), then npm start` : e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const base = `http://${HOST}:${PORT}`;
  console.log(`Admin LMS dev server running from ${ROOT}`);
  console.log(`  School Admin Login (entry page): ${base}/`);
  console.log(`  School Admin Dashboard        : ${base}/index.html#/dashboard`);
  console.log('Press Ctrl+C to stop.');
  if (OPEN) openBrowser(`${base}/`);
});

/** Opens url in the default browser; failure is not fatal (the URL is printed above). */
function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
    child.on('error', () => console.log(`Could not open a browser automatically. Open ${url}`));
    child.unref();
  } catch { console.log(`Could not open a browser automatically. Open ${url}`); }
}
