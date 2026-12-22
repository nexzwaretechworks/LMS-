/**
 * ALS common login page (/login): FRONT END ONLY.
 *
 * The Teacher, Student and Parent options of the main website's Login dropdown all open this page.
 * There are no network requests and no stored tokens.
 *
 * Teacher (TEMPORARY DEMO): the Teacher option opens /login?role=teacher. The TEACHER_DEMO_LOGIN
 * credentials from config/portals.js redirect to the existing Teacher Portal (TEACHER_PORTAL_URL);
 * any other credentials on the teacher page show "Incorrect email or password". This is a
 * client-side check, not authentication. Replace it with back-end sign-in later.
 *
 * Parent (TEMPORARY DEMO): the Parent option opens /login?role=parent. The PARENT_DEMO_LOGIN
 * credentials open the existing Parent Portal (PARENT_PORTAL_URL) on this same origin. The password
 * is never stored: only a one-time { role: 'parent', at } marker goes to sessionStorage, and the
 * portal uses it to open its own demo session (tools/parent-handoff.ts). Other credentials on the
 * parent page show "Incorrect email or password".
 *
 * Student (TEMPORARY DEMO): the Student option opens /login?role=student. Each of the four
 * STUDENT_DEMO_LOGINS opens its own level's existing portal (Primary, Middle, High School, Higher
 * Secondary) on this same origin; nothing is stored. Other credentials on the student page show
 * "Incorrect email or password" and open nothing.
 *
 * With no role in the address, any of the demo credentials still opens its portal; anything else
 * says plainly that sign-in is not connected yet.
 */
import '@fontsource-variable/lexend';
import '@fontsource-variable/inter';
import './styles/main.css';
import './styles/login.css';
import { ICONS } from './ui/icons.js';
import { TEACHER_PORTAL_URL, TEACHER_DEMO_LOGIN, PARENT_PORTAL_URL, PARENT_DEMO_LOGIN, STUDENT_DEMO_LOGINS, STUDENT_LEVELS } from './config/portals.js';

const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOCAL_ICONS = {
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  lock: svg('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M3 3l18 18"/><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.2 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  back: svg('<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>'),
};
document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = LOCAL_ICONS[el.dataset.icon] || ICONS[el.dataset.icon] || ''; });
const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

const form = document.getElementById('lg-form');
const idInput = document.getElementById('lg-id');
const pwInput = document.getElementById('lg-pw');
const eye = form.querySelector('.lg-eye');
const caps = document.getElementById('lg-caps');
const status = document.getElementById('lg-status');
const role = new URLSearchParams(location.search).get('role');
const isTeacher = role === 'teacher';
const isParent = role === 'parent';
const isStudent = role === 'student';
if (isTeacher) {
  document.getElementById('lg-title').textContent = 'Teacher Login';
  document.querySelector('.lg-sub').textContent = 'Sign in to access the ALS Teacher Portal.';
  document.title = 'Teacher Login — Athena Learning Solutions';
}
if (isStudent) {
  document.getElementById('lg-title').textContent = 'Student Login';
  document.querySelector('.lg-sub').textContent = 'Sign in to open your class learning space (Classes 1–12).';
  document.title = 'Student Login — Athena Learning Solutions';
}
if (isParent) {
  document.getElementById('lg-title').textContent = 'Parent Login';
  document.querySelector('.lg-sub').textContent = 'Sign in to access the ALS Parent Portal.';
  document.title = 'Parent Login — Athena Learning Solutions';
}

// ---------------------------------------------------------------- show / hide password
eye.addEventListener('click', () => {
  const show = pwInput.type === 'password';
  const { selectionStart, selectionEnd } = pwInput;
  pwInput.type = show ? 'text' : 'password';
  eye.setAttribute('aria-pressed', String(show));
  eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  eye.innerHTML = show ? LOCAL_ICONS.eyeOff : LOCAL_ICONS.eye;
  pwInput.focus();
  try { pwInput.setSelectionRange(selectionStart, selectionEnd); } catch { /* not supported for this type */ }
});

// ---------------------------------------------------------------- Caps Lock hint
const capsCheck = (e) => { if (typeof e.getModifierState === 'function') caps.hidden = !e.getModifierState('CapsLock'); };
pwInput.addEventListener('keydown', capsCheck);
pwInput.addEventListener('keyup', capsCheck);
pwInput.addEventListener('blur', () => { caps.hidden = true; });

// ---------------------------------------------------------------- required fields
const fieldError = (input) => document.getElementById(`${input.id}-err`);
function check(input) {
  const ok = input.value.trim().length > 0;
  input.closest('.lg-field').classList.toggle('is-invalid', !ok);
  input.setAttribute('aria-invalid', String(!ok));
  fieldError(input).hidden = ok;
  return ok;
}
[idInput, pwInput].forEach((input) => {
  input.addEventListener('input', () => {
    status.textContent = '';
    status.classList.remove('is-shown', 'is-error', 'is-ok');
    if (input.getAttribute('aria-invalid') === 'true') check(input);
  });
});

const say = (text, tone) => {
  status.textContent = text;
  status.classList.remove('is-error', 'is-ok');
  if (tone) status.classList.add(tone);
  status.classList.add('is-shown');
};

// TEMPORARY demo check (front end only). Email ignores case and spaces; the password is exact.
const isTeacherDemo = (id, pw) =>
  id.trim().toLowerCase() === TEACHER_DEMO_LOGIN.email.toLowerCase() && pw === TEACHER_DEMO_LOGIN.password;
const isParentDemo = (id, pw) =>
  id.trim().toLowerCase() === PARENT_DEMO_LOGIN.email.toLowerCase() && pw === PARENT_DEMO_LOGIN.password;

/** The student level whose demo credentials these are, or null. */
function studentDemoLevel(id, pw) {
  const email = id.trim().toLowerCase();
  const hit = STUDENT_DEMO_LOGINS.find((d) => d.email.toLowerCase() === email && d.password === pw);
  return hit ? STUDENT_LEVELS.find((l) => l.id === hit.level && l.portal) ?? null : null;
}

// One-time sign-in marker for the Parent Portal (same origin). No email, no password.
const PORTAL_HANDOFF_KEY = 'als-portal-handoff';
function openParentPortal() {
  try { sessionStorage.setItem(PORTAL_HANDOFF_KEY, JSON.stringify({ role: 'parent', at: Date.now() })); } catch { /* storage blocked */ }
  location.assign(PARENT_PORTAL_URL);
}

// ---------------------------------------------------------------- Login (nothing is sent anywhere)
const submitBtn = form.querySelector('.lg-submit');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const okId = check(idInput), okPw = check(pwInput);
  if (!okId) { idInput.focus(); return; }
  if (!okPw) { pwInput.focus(); return; }

  if (isTeacherDemo(idInput.value, pwInput.value)) {
    submitBtn.disabled = true;
    say('Signed in. Opening the Teacher Portal…', 'is-ok');
    location.assign(TEACHER_PORTAL_URL);
    return;
  }
  if (isParentDemo(idInput.value, pwInput.value)) {
    submitBtn.disabled = true;
    say('Signed in. Opening the Parent Portal…', 'is-ok');
    openParentPortal();
    return;
  }
  const level = studentDemoLevel(idInput.value, pwInput.value);
  if (level) {
    submitBtn.disabled = true;
    say(`Signed in. Opening ${level.label}…`, 'is-ok');
    location.assign(level.portal);
    return;
  }
  if (isTeacher || isParent || isStudent) {
    say('Incorrect email or password. Please check your details and try again.', 'is-error');
    pwInput.value = '';
    pwInput.focus();
    return;
  }
  say('Sign-in is not connected yet. Your details were not sent anywhere.');
});

// Coming back with the browser's Back button: re-enable the form.
window.addEventListener('pageshow', () => { submitBtn.disabled = false; });

// ---------------------------------------------------------------- Forgot password (visual only)
form.querySelector('[data-forgot]').addEventListener('click', (e) => {
  e.preventDefault();
  say('Password reset is not available yet.');
});
