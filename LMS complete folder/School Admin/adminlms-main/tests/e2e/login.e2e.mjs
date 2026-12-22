// Browser tests for the School Admin login page (login.html): form contents, validation,
// show/hide password, frontend-only sign-in, the session flow (guard, no re-login, logout),
// the dev server entry page and viewport fit.
// Run: npm run test:e2e   (needs Chrome or Edge; set CHROME_PATH if it is not in a standard location)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { startServers, launchBrowser, ROOT, SESSION_KEY } from './harness.mjs';

let servers, browser, page;
const onLogin = `document.readyState === 'complete' && !!document.querySelector('#loginForm') && location.pathname.endsWith('login.html')`;
const onDashboard = `document.readyState === 'complete' && location.pathname.endsWith('index.html') && location.hash === '#/dashboard' && !!document.querySelector('.welcome')`;
const go = (url) => page.eval(`location.href = ${JSON.stringify(url)}`);
const hasSession = () => page.eval(`!!sessionStorage.getItem(${JSON.stringify(SESSION_KEY)})`);
/** Opens login.html signed out (clears any session a previous test started). */
const open = async () => {
  await go(servers.adminUrl + 'login.html');
  await page.waitFor(`document.readyState === 'complete' && (${onLogin} || location.pathname.endsWith('index.html'))`);
  if (await hasSession()) { await page.eval('sessionStorage.clear()'); await go(servers.adminUrl + 'login.html'); }
  await page.waitFor(onLogin);
};
const signIn = async () => {
  await open();
  await type('#login-email', 'school.admin@learninguniverse.edu');
  await type('#login-password', 'demo-password');
  await submit();
  await page.waitFor(onDashboard);
};
const text = (sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).textContent.trim()`);
const type = (sel, value) => page.eval(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const submit = () => page.eval(`document.querySelector('#loginBtn').click()`);
const errorOf = (id) => page.eval(`(() => { const e = document.querySelector('#${id}-error'); return e.hidden ? '' : e.textContent; })()`);

test.before(async () => {
  servers = await startServers();
  browser = await launchBrowser({ signedIn: false });
  page = browser.page;
  await open();
});
test.after(async () => { await browser?.close(); await servers?.close(); });

test('login card shows only Email ID, Password (with show/hide) and Login', async () => {
  assert.equal(await text('h1'), 'School Admin Login');
  assert.equal(await text('.lp-title p'), 'Sign in to your ALS School Admin Portal.');
  assert.equal(await text('.lp-headline'), 'Welcome to ALS School Administration');
  assert.match(await text('.lp-desc'), /^Manage your school's students, teachers, academic activities, learning resources and reports from one centralized portal\.$/);
  const controls = await page.eval(`[...document.querySelectorAll('#loginForm input, #loginForm select, #loginForm textarea, #loginForm button')].map((c) => c.id)`);
  assert.deepEqual(controls, ['login-email', 'login-password', 'togglePassword', 'loginBtn']);
  assert.deepEqual(await page.eval(`[...document.querySelectorAll('#loginForm label')].map((l) => l.textContent)`), ['Email ID', 'Password']);
  assert.equal(await text('#loginBtn'), 'Login');
  assert.equal(await page.eval(`document.querySelectorAll('a').length`), 0, 'no forgot-password or other links');
  assert.deepEqual((await page.ax('#login-email')).name, 'Email ID');
  assert.deepEqual((await page.ax('#login-password')).name, 'Password');
});

test('show/hide password toggles the field type and the button state', async () => {
  await open();
  assert.equal(await page.eval(`document.querySelector('#login-password').type`), 'password');
  assert.equal((await page.ax('#togglePassword')).name, 'Show password');
  await page.eval(`document.querySelector('#togglePassword').click()`);
  assert.equal(await page.eval(`document.querySelector('#login-password').type`), 'text');
  assert.equal(await page.eval(`document.querySelector('#togglePassword').getAttribute('aria-pressed')`), 'true');
  assert.equal((await page.ax('#togglePassword')).name, 'Hide password');
  await page.eval(`document.querySelector('#togglePassword').click()`);
  assert.equal(await page.eval(`document.querySelector('#login-password').type`), 'password');
});

test('empty fields and a malformed email are reported, linked and focused', async () => {
  await open();
  await submit();
  assert.equal(await errorOf('login-email'), 'Enter the email ID.');
  assert.equal(await errorOf('login-password'), 'Enter your password.');
  assert.equal(await page.eval(`document.activeElement.id`), 'login-email');
  const ax = await page.ax('#login-email');
  assert.equal(ax.invalid, 'true');
  assert.equal(ax.description, 'Enter the email ID.');
  await type('#login-email', 'school.admin@');
  assert.equal(await errorOf('login-email'), 'Enter a valid email ID.', 're-validates while typing after a submit');
  await type('#login-email', 'school.admin@learninguniverse.edu');
  assert.equal(await errorOf('login-email'), '');
  assert.equal(await page.eval(`document.querySelector('#login-email').hasAttribute('aria-invalid')`), false);
  await submit();
  assert.equal(await page.eval(`document.activeElement.id`), 'login-password');
  assert.ok(await page.eval(`location.pathname.endsWith('login.html')`), 'stays on the login page while invalid');
});

test('any well-formed email and password open the School Admin dashboard (no credential check)', async () => {
  await open();
  await type('#login-email', '  anyone@example.org ');
  await type('#login-password', 'whatever-password');
  await submit();
  await page.waitFor(onDashboard);
  assert.ok(await hasSession(), 'a frontend-only session is started');
  assert.ok(!(await page.eval(`sessionStorage.getItem(${JSON.stringify(SESSION_KEY)})`)).includes('whatever-password'), 'the password is not stored');
  assert.deepEqual(page.errors, []);
});

test('signed out, the dashboard sends the visitor to the login page first', async () => {
  await open();
  for (const path of ['', 'index.html', 'index.html#/students']) {
    await go(servers.adminUrl + path);
    await page.waitFor(onLogin);
    assert.equal(await page.eval(`!!document.querySelector('.welcome')`), false);
  }
});

test('after login the login page is skipped for the rest of the session', async () => {
  await signIn();
  await go(servers.adminUrl + 'login.html');
  await page.waitFor(onDashboard);
  await page.eval('location.reload()');
  await page.waitFor(onDashboard);
  await go(servers.adminUrl + 'index.html#/students');
  await page.waitFor(`location.hash === '#/students' && document.readyState === 'complete' && location.pathname.endsWith('index.html')`);
  assert.deepEqual(page.errors, []);
});

test('Log out ends the session and returns to the login page', async () => {
  await signIn();
  const ax = await page.ax('#logoutBtn');
  assert.equal(ax.name, 'Log out');
  await page.eval(`document.querySelector('#logoutBtn').click()`);
  await page.waitFor(onLogin);
  assert.equal(await hasSession(), false);
  await page.eval('history.back()');
  await new Promise((r) => setTimeout(r, 500));
  await page.waitFor(onLogin);
  await go(servers.adminUrl + 'index.html#/dashboard');
  await page.waitFor(onLogin);
  assert.deepEqual(page.errors, []);
});

test('npm start dev server: the root URL / is the School Admin Login page', async () => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, [join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    let res;
    for (let i = 0; i < 50 && !res; i++) { res = await fetch(`http://localhost:${port}/`, { redirect: 'manual' }).catch(() => null); if (!res) await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(res.status, 200);
    assert.match(await res.text(), /<title>Sign in · ALS School Admin<\/title>/);
    for (const p of ['/login.html', '/index.html', '/js/login.js', '/js/session.js', '/css/login.css']) {
      assert.equal((await fetch(`http://localhost:${port}${p}`, { redirect: 'manual' })).status, 200, p);
    }
    await go(`http://localhost:${port}/`);
    await page.waitFor(`document.readyState === 'complete' && !!document.querySelector('#loginForm')`);
    await type('#login-email', 'school.admin@learninguniverse.edu');
    await type('#login-password', 'demo-password');
    await submit();
    await page.waitFor(onDashboard);
    assert.equal(await page.eval('location.href'), `http://localhost:${port}/index.html#/dashboard`);
  } finally { proc.kill(); }
});

test('the page fits the viewport without scrolling', async () => {
  await open();
  const fit = await page.eval(`({ doc: document.documentElement.scrollHeight <= innerHeight, main: document.querySelector('.lp-main').scrollHeight <= document.querySelector('.lp-main').clientHeight })`);
  assert.deepEqual(fit, { doc: true, main: true });
});
