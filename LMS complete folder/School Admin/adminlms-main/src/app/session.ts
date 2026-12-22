/* ==========================================================
   School Admin session guard for the dashboard (index.html).
   Frontend-only demo session: a sessionStorage flag set by the
   login page (login.ts). It lasts for the browser tab's session and
   is not a security boundary; replace it with real authentication
   when a backend exists.

   - No session  -> go to login.html (runs in <head>, before the dashboard renders).
   - Logout      -> clear the session and go to login.html.
   The login page sends an active session straight back to the dashboard,
   and each page redirects only on the opposite condition, so they cannot loop.
   ========================================================== */
const AdminSession = (function () {
  /** Keep in sync with SESSION_KEY in login.ts. */
  const KEY = 'als.schoolAdmin.session';
  const LOGIN = 'login.html';

  /** True when signed in. If sessionStorage is unavailable (blocked storage), allow access rather than lock the user out. */
  function active(): boolean {
    try { return !!sessionStorage.getItem(KEY); } catch { return true; }
  }
  function toLogin(): void { location.replace(LOGIN); }
  function logout(): void {
    try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable: nothing to clear */ }
    toLogin();
  }

  if (!active()) toLogin();

  // Back/forward can restore the dashboard from the page cache after logout, without re-running this script.
  window.addEventListener('pageshow', (e) => { if (e.persisted && !active()) toLogin(); });

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
  });

  return { active, logout };
})();

