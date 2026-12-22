/**
 * Student gateway (/student/): ONE Student Login for Classes 1-12.
 *
 * When STUDENT_AUTH.sessionEndpoint is configured, it asks the shared ALS
 * student account service who is signed in ({ classId }) and redirects to the
 * learning space for that class (Primary, Middle, High School or Higher
 * Secondary). The student never chooses a level.
 *
 * Until that service exists, the page says plainly that Student Login is not
 * connected. No level picker, no login form, no stored credentials, no
 * simulated success.
 */
import '@fontsource-variable/lexend';
import '@fontsource-variable/inter';
import './styles/main.css';
import './styles/student.css';
import { resolveUrl, resolveStudentAuth, levelForClass } from './config/portals.js';
import { ICONS } from './ui/icons.js';

const body = document.getElementById('gw-body');
const intro = document.getElementById('gw-intro');

const note = (html) => `<p class="gw-note" role="note">${ICONS.plug}<span>${html}</span></p>`;
const show = (html) => { body.innerHTML = html; };

async function run() {
  const endpoint = resolveStudentAuth('sessionEndpoint');
  if (!endpoint) {
    intro.textContent = 'One Student Login for every class, from Class 1 to Class 12.';
    show(note('<b>Student Login is not connected yet.</b> When the shared ALS student account service is connected, signing in will take you straight to the learning space for your class.'));
    return;
  }
  show('<p class="gw-loading"><span class="spinner" aria-hidden="true"></span>Checking your account…</p>');
  let res;
  try {
    res = await fetch(endpoint, { credentials: 'include', headers: { Accept: 'application/json' } });
  } catch {
    show(note('We could not reach the ALS student account service. Please try again later.'));
    return;
  }
  if (res.status === 401 || res.status === 403) {
    const login = resolveStudentAuth('loginPath');
    show(login
      ? `<p>Please sign in with your Student ID first.</p><a class="btn btn-primary" href="${login}">Sign in ${ICONS.arrow}</a>`
      : note('You are not signed in, and the student sign-in page is not connected yet.'));
    return;
  }
  if (!res.ok) { show(note(`The account service answered with an error (${res.status}). Please try again later.`)); return; }
  let data = null;
  try { data = await res.json(); } catch { /* handled below */ }
  const level = levelForClass(data?.classId ?? data?.student?.classId);
  if (!level) { show(note('Your account does not show a class yet. Please ask your school.')); return; }
  const url = resolveUrl(level);
  if (url) {
    intro.textContent = 'Taking you to your class…';
    show('<p class="gw-loading"><span class="spinner" aria-hidden="true"></span>Opening your learning space…</p>');
    location.replace(url);
  } else {
    intro.textContent = `Your account is in ${level.classes}.`;
    show(note(`The learning space for ${level.classes} is not connected to this website yet.`));
  }
}

run();
