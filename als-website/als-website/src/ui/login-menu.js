import { PUBLIC_LOGIN_ROLES, COMMON_LOGIN_PATH, resolveUrl, resolveStudentAuth } from '../config/portals.js';
import { ICONS } from './icons.js';

/** Where a role's option leads: { href } when connected, else { href: null }. */
export function roleTarget(role) {
  if (role.loginPath) return { href: role.loginPath };
  if (role.needsStudentAuth) return resolveStudentAuth('sessionEndpoint') ? { href: role.gateway, internal: true } : { href: null };
  return { href: resolveUrl(role) };
}

// Every option of the Login dropdown opens the same common sign-in page
// (with ?role=teacher|student|parent so the page can sign that role in).
function itemHtml(role) {
  const t = { href: role.loginPath || COMMON_LOGIN_PATH, internal: false };
  const inner = `
    <span class="lm-icon lm-icon--${role.id}">${ICONS[role.icon]}</span>
    <span class="lm-text"><span class="lm-label">${role.label}</span>
      <span class="lm-sub">${t.href ? (t.internal ? 'Opens your class automatically' : 'Opens the ALS sign-in page') : 'Not connected yet'}</span></span>
    ${t.href ? `<span class="lm-go">${ICONS.arrow}</span>` : `<span class="lm-badge">Not connected</span>`}`;
  return t.href
    ? `<li role="none"><a role="menuitem" class="lm-item" data-role="${role.id}" href="${t.href}">${inner}</a></li>`
    : `<li role="none"><button type="button" role="menuitem" class="lm-item is-off" data-role="${role.id}" aria-disabled="true"
         aria-describedby="lm-why">${inner}</button></li>`;
}

export function mountLoginMenu(host) {
  host.innerHTML = `
    <button type="button" class="lm-trigger" id="lm-trigger" aria-haspopup="menu" aria-expanded="false" aria-controls="lm-menu">
      ${ICONS.login}<span>Login</span><span class="lm-caret">${ICONS.chevron}</span>
    </button>
    <div class="lm-panel" id="lm-panel" hidden>
      <p class="lm-head">Sign in to your ALS portal</p>
      <ul class="lm-menu" id="lm-menu" role="menu" aria-labelledby="lm-trigger">
        ${PUBLIC_LOGIN_ROLES.map(itemHtml).join('')}
      </ul>
      <p class="lm-why" id="lm-why" role="status" aria-live="polite"></p>
    </div>`;

  const trigger = host.querySelector('#lm-trigger');
  const panel = host.querySelector('#lm-panel');
  const why = host.querySelector('#lm-why');
  const items = () => [...host.querySelectorAll('.lm-item')];
  let open = false;

  const setOpen = (v, focusFirst = false) => {
    open = v;
    trigger.setAttribute('aria-expanded', String(v));
    host.classList.toggle('is-open', v);
    if (v) {
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('is-shown'));
      if (focusFirst) items()[0]?.focus();
    } else {
      panel.classList.remove('is-shown');
      why.textContent = '';
      const done = () => { if (!open) panel.hidden = true; };
      matchMedia('(prefers-reduced-motion: reduce)').matches ? done() : setTimeout(done, 220);
    }
  };

  trigger.addEventListener('click', () => setOpen(!open));
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true, true); }
  });

  panel.addEventListener('keydown', (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); trigger.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  });

  panel.addEventListener('click', (e) => {
    const off = e.target.closest('.lm-item.is-off');
    if (!off) return;
    e.preventDefault();
    const role = PUBLIC_LOGIN_ROLES.find((r) => r.id === off.dataset.role);
    why.textContent = role.needsStudentAuth
      ? 'Student sign-in isn\'t connected yet. It turns on when the shared ALS student account service is configured; students will then go straight to their class.'
      : `${role.short} sign-in isn't connected yet. The ALS portal address and its ${role.short.toLowerCase()} route still need to be configured.`;
  });

  document.addEventListener('pointerdown', (e) => { if (open && !host.contains(e.target)) setOpen(false); });
  window.addEventListener('resize', () => open && setOpen(false));

  return { open: () => setOpen(true), close: () => setOpen(false) };
}
