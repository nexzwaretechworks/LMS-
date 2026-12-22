// Browser tests for Super Admin account permissions in the School Admin portal (frontend only):
// menu filtering, route guards for typed URLs, the Access Denied screen, the landing page when
// Dashboard access is off, Users tabs, locked in-page links and suspended accounts.
// Run: npm run test:e2e   (LU_TEST_VIEWPORT=390,844 runs the same checks at phone size)
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServers, launchBrowser, SESSION_KEY } from './harness.mjs';

let servers, browser, page, n = 0;

/** Signs in (demo session) as `email` and opens `route` with a fresh page load. */
async function openAs(email, route) {
  await page.eval(`sessionStorage.setItem(${JSON.stringify(SESSION_KEY)}, JSON.stringify({ email: ${JSON.stringify(email)}, since: Date.now() }))`);
  await page.goto(`${servers.adminUrl}index.html?load=${++n}#/${route}`);
  await page.waitFor(`!document.querySelector('.access-loading')`);
}
const navIds = () => page.eval(`[...document.querySelectorAll('#nav a[data-nav]')].map((a) => a.dataset.nav)`);
const denied = () => page.eval(`(() => { const d = document.querySelector('#view .access-denied'); return d ? d.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`);
const hash = () => page.eval('location.hash');
const goHash = async (route) => { await page.eval(`location.hash = '#/${route}'`); await page.waitFor(`location.hash === '#/${route}'`); };
const noSideScroll = () => page.eval('document.documentElement.scrollWidth <= window.innerWidth + 1');

const ALL = ['dashboard', 'users', 'parents', 'school', 'academic', 'content', 'learning', 'reports', 'communication', 'subscription', 'audit', 'settings'];
const OPEN = ['parents', 'content', 'learning', 'communication', 'subscription', 'audit'];

test.before(async () => {
  servers = await startServers();
  browser = await launchBrowser({ signedIn: false });
  page = browser.page;
  await page.eval(`location.href = ${JSON.stringify(servers.adminUrl + 'login.html')}`);
  await page.waitFor(`document.readyState === 'complete' && !!document.querySelector('#loginForm')`);
});
test.after(async () => { await browser?.close(); await servers?.close(); });

test('all permissions on: every menu item and page opens', async () => {
  await openAs('admin.all@als.demo', 'dashboard');
  assert.deepEqual(await navIds(), ALL);
  for (const r of ['dashboard', 'users', 'school', 'academic', 'academic/classes', 'reports', 'settings', 'settings/roles']) {
    await goHash(r);
    assert.equal(await denied(), '', r);
  }
  assert.deepEqual(page.errors, []);
});

test('an unlisted email keeps the original demo: everything granted', async () => {
  await openAs('school.admin@learninguniverse.edu', 'dashboard');
  assert.deepEqual(await navIds(), ALL);
  assert.ok(await page.eval(`!!document.querySelector('.welcome')`));
});

test('all permissions off: guarded items hidden, typed URLs denied, landing moves', async () => {
  await openAs('admin.none@als.demo', 'dashboard');
  assert.deepEqual(await navIds(), OPEN);
  assert.equal(await hash(), '#/parents', 'lands on the first page it may open');
  for (const [r, label] of [['dashboard', 'Dashboard access'], ['users', 'Teacher management or Student management'], ['academic/create-class', 'Class management'], ['reports', 'Reports access'], ['settings', 'School settings'], ['school', 'School settings']]) {
    await goHash(r);
    const t = await denied();
    assert.match(t, /Access denied/, r);
    assert.ok(t.includes(label), `${r}: ${t}`);
    assert.equal(await page.eval('document.title'), 'Access denied · Learning Universe Admin');
  }
  assert.ok(await noSideScroll());
});

test('Teacher management only: Users shows only the Teachers tab', async () => {
  await openAs('admin.teachers@als.demo', 'users');
  assert.deepEqual(await navIds(), ['users', ...OPEN]);
  assert.deepEqual(await page.eval(`[...document.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab)`), ['teachers']);
  assert.match(await page.eval(`document.querySelector('#addUserBtn').textContent`), /Add Teacher/);
});

test('Super Admin seed: Vignesh Raj without Student management and School settings', async () => {
  await openAs('vignesh.r@oakridge.demo', 'dashboard');
  assert.deepEqual(await navIds(), ALL.filter((r) => r !== 'school' && r !== 'settings'));
  await goHash('users');
  assert.deepEqual(await page.eval(`[...document.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab)`), ['teachers']);
  await goHash('settings');
  assert.match(await denied(), /School settings/);
  // The dashboard's quick "Add Student" action is shown but locked.
  await goHash('dashboard');
  assert.equal(await page.eval(`document.querySelector('[data-action="addUser"]').getAttribute('aria-disabled')`), 'true');
});

test('links inside a page to a denied page are locked, not hidden', async () => {
  await openAs('admin.reports@als.demo', 'dashboard');
  assert.deepEqual(await navIds(), ['dashboard', 'parents', 'content', 'learning', 'reports', 'communication', 'subscription', 'audit']);
  const locked = await page.eval(`[...document.querySelectorAll('#view a[href="#/users"], #view [data-go="users"]')].map((a) => a.getAttribute('aria-disabled'))`);
  assert.ok(locked.length > 0 && locked.every((v) => v === 'true'), JSON.stringify(locked));
  const before = await hash();
  await page.eval(`document.querySelector('#view a[href="#/users"], #view [data-go="users"]').click()`);
  assert.equal(await hash(), before, 'a locked link does not navigate');
});

test('a suspended account sees the suspended screen and can sign out', async () => {
  await openAs('deepa.s@brightfuture.demo', 'dashboard');
  assert.deepEqual(await navIds(), []);
  assert.match(await denied(), /Account suspended/);
  await page.eval(`document.querySelector('#blockedLogout').click()`);
  await page.waitFor(`location.pathname.endsWith('login.html')`);
  assert.equal(await page.eval(`sessionStorage.getItem(${JSON.stringify(SESSION_KEY)})`), null);
});

test('permissions are never written to storage', async () => {
  await openAs('admin.teachers@als.demo', 'users');
  const dump = await page.eval(`JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })`);
  assert.doesNotMatch(dump, /"teachers":(true|false)|Teacher management/);
});
