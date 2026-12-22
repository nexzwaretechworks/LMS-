/* ==========================================================
   School Admin login (login.html).
   Frontend-only: no request is sent and no credentials are checked.
   Any non-empty password with a well-formed email ID starts a
   sessionStorage demo session and opens the School Admin dashboard,
   which session.ts guards. Connect backend authentication in signIn().
   ========================================================== */
(function () {
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const DASHBOARD = 'index.html#/dashboard';
  /** Frontend-only demo session for this browser tab. Keep in sync with KEY in session.ts. */
  const SESSION_KEY = 'als.schoolAdmin.session';

  const hasSession = (): boolean => { try { return !!sessionStorage.getItem(SESSION_KEY); } catch { return false; } };
  // Already signed in during this session: skip the login page.
  if (hasSession()) { location.replace(DASHBOARD); return; }
  // Back/forward can restore this page from the page cache after a sign-in.
  window.addEventListener('pageshow', (e) => { if (e.persisted && hasSession()) location.replace(DASHBOARD); });

  const svg = (body: string) =>
    `<svg class="lp-ico" aria-hidden="true" viewBox="0 0 24 24">${body}</svg>`;
  const EYE = svg('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" />');
  const EYE_OFF = svg('<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" /><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" /><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" /><path d="m2 2 20 20" />');

  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const form = byId<HTMLFormElement>('loginForm');
  const email = byId<HTMLInputElement>('login-email');
  const password = byId<HTMLInputElement>('login-password');
  const toggle = byId<HTMLButtonElement>('togglePassword');
  const submitBtn = byId<HTMLButtonElement>('loginBtn');

  byId('loginYear').textContent = String(new Date().getFullYear());

  /* ---------- Show / hide password ---------- */
  function setShown(shown: boolean): void {
    password.type = shown ? 'text' : 'password';
    toggle.innerHTML = shown ? EYE_OFF : EYE;
    toggle.setAttribute('aria-label', shown ? 'Hide password' : 'Show password');
    toggle.setAttribute('aria-pressed', String(shown));
  }
  setShown(false);
  toggle.addEventListener('click', () => setShown(password.type === 'password'));

  /* ---------- Validation (empty fields and email format only) ---------- */
  type Field = { input: HTMLInputElement; validate: (value: string) => string };
  const fields: Field[] = [
    { input: email, validate: (v) => (!v.trim() ? 'Enter the email ID.' : EMAIL.test(v.trim()) ? '' : 'Enter a valid email ID.') },
    { input: password, validate: (v) => (v ? '' : 'Enter your password.') },
  ];

  function showError({ input }: Field, message: string): void {
    const slot = byId<HTMLParagraphElement>(`${input.id}-error`);
    slot.textContent = message;
    slot.hidden = !message;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', slot.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  /** Validates every field; returns the first invalid input, or null when the form is valid. */
  function validateAll(): HTMLInputElement | null {
    let first: HTMLInputElement | null = null;
    for (const f of fields) {
      const message = f.validate(f.input.value);
      showError(f, message);
      if (message && !first) first = f.input;
    }
    return first;
  }

  // Like the Super Admin page: errors appear on submit, then update while the user corrects them.
  let submitted = false;
  for (const f of fields) {
    f.input.addEventListener('input', () => { if (submitted) showError(f, f.validate(f.input.value)); });
  }

  /* ---------- Sign-in (frontend only) ---------- */
  function signIn(emailId: string, _password: string): void {
    // No backend yet: no request and no credential check. Start the demo session (the password is never stored)
    // and open the School Admin dashboard; replace() keeps the login page out of the Back history.
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: emailId, since: Date.now() })); } catch { /* storage blocked: session.ts then allows access */ }
    location.replace(DASHBOARD);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitted = true;
    const invalid = validateAll();
    if (invalid) { invalid.focus(); return; }
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    signIn(email.value.trim(), password.value);
  });

  // Returning with the browser's Back button can restore a disabled button from the page cache.
  window.addEventListener('pageshow', () => { submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy'); });

  byId('loginTitle').focus();
})();
