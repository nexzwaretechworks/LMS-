import '@fontsource-variable/lexend';
import '@fontsource-variable/inter';
import './styles/main.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { activeStop, snapJourney, STOP_RANGES, createJourneyPacer, createJourneyScrollController } from './scene/journey-timeline.js';
import Lenis from 'lenis';
import { PUBLIC_LOGIN_ROLES, CONTACT } from './config/portals.js';
import { ICONS } from './ui/icons.js';
import { mountLoginMenu, roleTarget } from './ui/login-menu.js';
import { createMascotFlight } from './ui/mascot-flight.js';
import { mountInteractions } from './ui/fx-interactions.js';

gsap.registerPlugin(ScrollTrigger);

const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = mqReduce.matches;
const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
// 3D quality: full on desktop, optimised on tablets, lightweight on phones (?tier=high|medium|low to override)
const tierParam = new URLSearchParams(location.search).get('tier');
const sceneTier = ['high', 'medium', 'low'].includes(tierParam) ? tierParam
  : matchMedia('(max-width: 760px)').matches ? 'low'
  : (matchMedia('(pointer: coarse)').matches || innerWidth < 1100) ? 'medium' : 'high';
const root = document.documentElement;
root.classList.toggle('reduced-motion', reduced);

// ------------------------------------------------------------------ icons
document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = ICONS[el.dataset.icon] || ''; });
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

// ------------------------------------------------------------------ login dropdown + role CTAs
const loginMenu = mountLoginMenu(document.getElementById('login-menu'));
document.querySelectorAll('[data-open-login]').forEach((b) =>
  b.addEventListener('click', (e) => { e.stopPropagation(); loginMenu.open(); document.querySelector('.lm-item')?.focus(); }));

const NOT_CONNECTED = 'Not connected yet';
document.querySelectorAll('[data-login-role]').forEach((a) => {
  const role = PUBLIC_LOGIN_ROLES.find((r) => r.id === a.dataset.loginRole);
  const t = role && roleTarget(role);
  const status = document.querySelector(`[data-role-status="${a.dataset.loginRole}"]`);
  if (t?.href) {
    a.href = t.href;
    a.insertAdjacentHTML('beforeend', ` <span class="btn-ico">${ICONS.arrow}</span>`);
  } else {
    a.removeAttribute('href');
    a.setAttribute('role', 'link');
    a.setAttribute('aria-disabled', 'true');
    a.classList.add('is-off');
    if (status) { status.innerHTML = `${ICONS.plug}<span>${NOT_CONNECTED}</span>`; status.classList.add('is-off'); }
  }
});

const footerLogins = document.getElementById('footer-logins');
PUBLIC_LOGIN_ROLES.forEach((r) => {
  const t = roleTarget(r);
  footerLogins.insertAdjacentHTML('beforeend', t.href
    ? `<a href="${t.href}">${r.label}</a>`
    : `<span class="is-off" title="${NOT_CONNECTED}">${r.label} <em>${NOT_CONNECTED}</em></span>`);
});

// ------------------------------------------------------------------ contact
const contactList = document.getElementById('contact-list');
const contactRows = [
  CONTACT.email && `<a class="contact-card" href="mailto:${CONTACT.email}">${ICONS.mail}<span><b>Email</b>${CONTACT.email}</span></a>`,
  CONTACT.phone && `<a class="contact-card" href="tel:${CONTACT.phone.replace(/[^+\d]/g, '')}">${ICONS.phone}<span><b>Phone</b>${CONTACT.phone}</span></a>`,
  CONTACT.address && `<div class="contact-card">${ICONS.pin}<span><b>Address</b>${CONTACT.address}</span></div>`,
].filter(Boolean);
contactList.innerHTML = contactRows.length
  ? contactRows.join('')
  : `<p class="contact-pending" data-placeholder="contact">${ICONS.mail}<span>Contact details are being finalised. Existing users can reach the ALS team through their school.</span></p>`;

// ------------------------------------------------------------------ nav: burger, scrolled state, rail
const nav = document.getElementById('nav');
const burger = document.getElementById('nav-burger');
const links = document.getElementById('nav-links');
burger.innerHTML = ICONS.menu;
const setMenu = (open) => {
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  burger.innerHTML = open ? ICONS.close : ICONS.menu;
  nav.classList.toggle('menu-open', open);
};
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

const sections = [...document.querySelectorAll('main > .sec')];
const rail = document.getElementById('rail');
sections.forEach((s) => {
  const title = s.querySelector('h1, h2')?.textContent.trim() ?? s.id;
  rail.insertAdjacentHTML('beforeend', `<a href="#${s.id}" data-for="${s.id}"><span class="rail-dot"></span><span class="rail-label">${title.length > 34 ? s.querySelector('.eyebrow')?.textContent.trim() || title : title}</span></a>`);
});

// ------------------------------------------------------------------ smooth scroll
let lenis = null;
let journey = 0, journeyTarget = 0, sjStop = -2, journeyTrigger = null;
let journeyController = null, journeyControlActive = false;
let journeyGesture = 0, lastWheelAt = -Infinity, touchActive = false, navigating = false;
const JOURNEY_SCROLL_RESPONSE = 2.0; // +~18% vs 1.7: less wheel travel per school level (pacing and per-stage clamps unchanged)
function journeyVirtualScroll({ deltaY, event }) {
  if (event.type === 'wheel') {
    if (event.timeStamp - lastWheelAt > 250) journeyGesture++;
    lastWheelAt = event.timeStamp;
  } else if (event.type === 'touchstart') {
    journeyGesture++;
    touchActive = true;
  } else if (event.type === 'touchend') {
    touchActive = false;
    if (journeyControlActive) {
      if (event.cancelable) event.preventDefault();
      return false;
    }
    return true;
  } else if (event.type === 'touchmove' && !touchActive) {
    journeyGesture++;
    touchActive = true;
  }

  if (navigating && event.type !== 'touchend') {
    // the visitor took over from a link scroll; if that left the page inside the track, take control there
    navigating = false;
    if (journeyTrigger?.isActive && !journeyControlActive && !reduced) enterJourney(journeyTrigger, journeyTrigger.progress > 0.5);
  }
  if (!journeyControlActive || !journeyController || event.ctrlKey || !deltaY) return true;
  const card = event.composedPath().find((node) => node instanceof HTMLElement && node.matches('.sj-card.is-on'));
  if (card && ((deltaY > 0 && card.scrollTop + card.clientHeight < card.scrollHeight - 1) || (deltaY < 0 && card.scrollTop > 0))) return false;

  const result = journeyController.input(deltaY * JOURNEY_SCROLL_RESPONSE, journeyGesture, journey, journeyTrigger.end - journeyTrigger.start);
  if (result === 'exit-back') {
    journeyControlActive = false;
    journeyController = null;
    // leave the track at its start (trigger inactive there); this input then scrolls on upward from it
    lenis?.scrollTo(journeyTrigger.start, { immediate: true, force: true });
    return true;
  }
  if (result === 'exit-forward') {
    journeyControlActive = false;
    journeyController = null;
    if (event.cancelable) event.preventDefault();
    lenis?.scrollTo(journeyTrigger.end, { immediate: true, force: true });
    return false;
  }

  journeyTarget = journeyController.target;
  if (event.cancelable) event.preventDefault();
  return false;
}
if (!reduced) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true, easing: (t) => 1 - Math.pow(1 - t, 3), virtualScroll: journeyVirtualScroll });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (el) => {
  if (!el) return;
  if (lenis) {
    if (journeyControlActive) { journeyControlActive = false; journeyController = null; }
    navigating = true;
    lenis.scrollTo(el, { offset: 0, duration: 1.6, onComplete: () => { navigating = false; } });
  }
  else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  history.replaceState(null, '', `#${el.id}`);
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const el = document.querySelector(a.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  scrollToEl(el);
  if (el.matches('section')) el.querySelector('h1, h2')?.setAttribute('tabindex', '-1');
});

// ------------------------------------------------------------------ section state + camera progress
let universe = null;
let lastPushed = -1;
let progressTriggers = null;
progressTriggers = sections.slice(1).map((s) =>
  ScrollTrigger.create({ trigger: s, start: 'top bottom', end: 'top top', onUpdate: pushScroll, onRefresh: pushScroll }));
function scrollValue() { return (progressTriggers || []).reduce((sum, t) => sum + t.progress, 0); }
function pushScroll() {
  if (!universe) return; // the 3D scene loads lazily; nothing to update before that
  const v = scrollValue();
  if (Math.abs(v - lastPushed) > 0.002) universe.clearHover(); // hover labels belong to the old view
  lastPushed = v;
  universe.setScroll(v);
}

function setSection(sid) {
  if (document.body.dataset.section === sid) return;
  rail.querySelectorAll('a').forEach((a) => a.classList.toggle('is-active', a.dataset.for === sid));
  links.querySelectorAll('a').forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    const group = ['student', 'teacher', 'parent'].includes(sid) ? 'student' : sid;
    a.classList.toggle('is-active', id === group);
  });
  document.body.dataset.section = sid;
}
sections.forEach((s) => {
  ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 45%',
    onToggle: (self) => { if (self.isActive) setSection(s.id); },
  });
});
ScrollTrigger.create({ start: 40, onToggle: (self) => nav.classList.toggle('is-scrolled', self.isActive) });

// ------------------------------------------------------------------ Student Portal learning journey
// The track after the Student section: scrolling through it flies the mascot and camera through
// the Student gateway, past the four learning planets and back out. Its progress (0..1) drives the
// 3D journey; the overview cards and the progress bar follow it here (also without WebGL).
const journeyEl = document.getElementById('student-journey');
const sjCards = [...journeyEl.querySelectorAll('.sj-card')];
const sjHud = journeyEl.querySelector('.sj-hud');
const sjSteps = [...sjHud.querySelectorAll('li')];
// the scroll sets the target; the scene and the cards follow it at a cinematic pace (see createJourneyPacer)
const pacer = createJourneyPacer();
function pushJourney(self) {
  const t = self && typeof self.progress === 'number' ? self : journeyTrigger;
  if (reduced) {
    journeyTarget = t ? t.progress : 0;
    applyJourney(pacer.step(journeyTarget, 0, true));
  }
}
let lastPace = 0;
gsap.ticker.add((time) => {
  const dt = Math.min(0.25, Math.max(0, time - lastPace)); lastPace = time; // real time, so slow devices keep the same pace
  const before = journey;
  const x = pacer.step(journeyTarget, dt, reduced);
  journeyController?.update(x);
  if (x !== before || sjStop === -2) applyJourney(x);
});
function applyJourney(x) {
  journey = x;
  const stop = activeStop(reduced ? snapJourney(journey) : journey); // reduced motion: the scene cuts to the nearest planet
  if (stop !== sjStop) {
    sjStop = stop;
    sjCards.forEach((c, i) => { c.classList.toggle('is-on', i === stop); c.classList.toggle('sj-off', i !== stop); });
  }
  sjSteps.forEach((li, i) => {
    li.classList.toggle('is-active', i === stop);
    li.classList.toggle('is-done', journey >= STOP_RANGES[i][0]);
  });
  sjHud.classList.toggle('is-on', journey > 0.015 && journey < 0.985);
  if (journey > 0 && journey < 1) setSection('student'); // the journey belongs to the Student Portal
  universe?.setJourney(journey);
}
// Take over the scroll inside the track. Forward entry starts at J=0 (page held at start+1);
// backward entry (from the Teacher Portal side) starts at J=1 (page held at end-1), so the same
// timeline plays in reverse: out of the pullout, back past the four planets, out of the gateway.
function enterJourney(self, backward) {
  const initial = backward ? 1 : 0;
  document.body.classList.add('journey-active');
  journeyControlActive = true;
  journeyController = createJourneyScrollController(initial, journeyGesture);
  journeyTarget = initial;
  applyJourney(pacer.step(initial, 0, true));
  lenis?.scrollTo(backward ? self.end - 1 : self.start + 1, { immediate: true, force: true });
}
journeyTrigger = ScrollTrigger.create({
  trigger: journeyEl, start: 'top 40%', end: 'bottom bottom',
  onToggle(self) {
    if (reduced) {
      document.body.classList.toggle('journey-active', self.isActive);
      return;
    }
    if (self.isActive && !journeyControlActive) {
      if (navigating) return; // a menu / rail link passes through the track without entering the journey
      enterJourney(self, self.direction < 0);
    } else if (!self.isActive) {
      document.body.classList.remove('journey-active');
      if (journeyControlActive) {
        journeyControlActive = false;
        journeyController = null;
      }
    }
  },
  onUpdate: pushJourney,
  onRefresh: pushJourney,
});

// ------------------------------------------------------------------ reveals (per-section treatments)
// How it works: each step lights up as the drawn line reaches it (driven by the line's own scrub, so it reverses too)
const stepsEl = document.querySelector('.steps');
const stepItems = stepsEl ? [...stepsEl.children] : [];
function lightSteps(p) {
  const h = Math.max(1, stepsEl.clientHeight - 20);
  stepItems.forEach((li) => li.classList.toggle('is-lit', p >= (li.offsetTop + 10) / h - 0.005));
}
if (!reduced) {
  // hero headline: the first line arrives word by word, then "Learning Unlocks It." lights up
  const heroMain = document.querySelector('.hero-main');
  if (heroMain) {
    heroMain.innerHTML = heroMain.textContent.trim().split(/\s+/).map((w) => `<span class="hw">${w}</span>`).join(' ');
    gsap.from('.hero-main .hw', { yPercent: 55, opacity: 0, rotateX: -45, transformOrigin: '50% 100%', stagger: 0.07, duration: 1.1, ease: 'power3.out', delay: 0.15 });
    gsap.from('.hero-unlock', { opacity: 0, duration: 1.3, ease: 'power2.out', delay: 0.7 });
    gsap.from('.panel-hero .lead, .panel-hero .cta-row, .panel-hero .hero-stats', { y: 26, opacity: 0, stagger: 0.12, duration: 1, ease: 'power3.out', delay: 0.85 });
  }
  gsap.utils.toArray('.reveal:not(.hero-title):not(.panel-hero .reveal)').forEach((el) => {
    gsap.from(el, { y: 34, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  gsap.from('.panel-hero .eyebrow', { opacity: 0, y: 16, duration: 0.8, delay: 0.1 });
  gsap.from('.eco-tile', { opacity: 0, stagger: 0.05, duration: 0.7, ease: 'power2.out', scrollTrigger: { trigger: '.eco-groups', start: 'top 80%', once: true } });
  gsap.from('.bento-card', { opacity: 0, y: 30, rotateX: -12, stagger: 0.06, duration: 0.8, ease: 'power2.out', scrollTrigger: { trigger: '.bento', start: 'top 82%', once: true } });
  // portal panels glide in from their side
  document.querySelectorAll('.sec-portal').forEach((s) => {
    const dir = s.dataset.side === 'right' ? 1 : -1;
    gsap.fromTo(s.querySelector('.panel'), { x: 60 * dir, opacity: 0, rotateY: 8 * dir }, {
      x: 0, opacity: 1, rotateY: 0, ease: 'none',
      scrollTrigger: { trigger: s, start: 'top 85%', end: 'top 35%', scrub: 0.6 },
    });
  });
  // timeline line draws as you scroll
  gsap.fromTo('.steps', { '--line': 0 }, { '--line': 1, ease: 'none', onUpdate() { if (stepsEl) lightSteps(this.progress()); }, scrollTrigger: { trigger: '.steps', start: 'top 75%', end: 'bottom 60%', scrub: true } });
  // hero fades back as the journey starts
  gsap.to('.panel-hero', { opacity: 0, y: -60, ease: 'none', scrollTrigger: { trigger: '#about', start: 'top 95%', end: 'top 35%', scrub: true } });
} else {
  document.querySelector('.steps')?.style.setProperty('--line', '1');
  stepItems.forEach((li) => li.classList.add('is-lit'));
}

// ------------------------------------------------------------------ 3D universe (lazy)
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
const saveData = navigator.connection?.saveData === true;
const forceNo3D = new URLSearchParams(location.search).has('no3d');

const tip = document.getElementById('scene-tip');
let tipXY = [0, 0];
const showTip = (info) => {
  document.body.classList.toggle('scene-hover', !!info);
  if (!info) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${info.name}</b><span>Click to visit</span>`;
  tip.hidden = false;
  tip.style.transform = `translate(${tipXY[0] + 16}px, ${tipXY[1] + 16}px)`;
};
const pickToSection = { globe: 'about', campus: 'how' };

async function startUniverse() {
  const canvas = document.getElementById('universe');
  try {
    const { createUniverse } = await import('./scene/universe.js');
    universe = createUniverse({
      canvas, mobile: isMobile, tier: sceneTier, reducedMotion: reduced,
      onHover: showTip,
      onPick: (id) => scrollToEl(document.getElementById(pickToSection[id] || id)),
    });
  } catch (err) {
    console.warn('[ALS] 3D scene unavailable, using the static poster.', err);
    root.classList.add('no-webgl');
    return;
  }
  universe.setOrder(sections.map((s) => s.dataset.scene), sections.map((s) => s.dataset.side || 'center'));
  ScrollTrigger.refresh();
  pushScroll();
  pushJourney(journeyTrigger);
  requestAnimationFrame(() => root.classList.add('scene-ready'));

  const interactive = (el) => el.closest('a, button, input, textarea, select, .panel, .nav, .rail, .footer');
  window.addEventListener('pointermove', (e) => {
    tipXY = [e.clientX, e.clientY];
    const x = (e.clientX / innerWidth) * 2 - 1, y = -((e.clientY / innerHeight) * 2 - 1);
    const allow = e.pointerType === 'mouse' && !interactive(e.target);
    universe.setPointer(x, y, e.clientX, e.clientY, allow);
    if (!tip.hidden) tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 16}px)`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => universe.clearHover());
  window.addEventListener('click', (e) => { if (!interactive(e.target)) universe.click(); });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { universe.resize(); universe.setOrder(sections.map((s) => s.dataset.scene), sections.map((s) => s.dataset.side || 'center')); pushScroll(); }, 120); });
  document.addEventListener('visibilitychange', () => (document.hidden ? universe.pause() : universe.resume()));
}

if (!webglAvailable() || forceNo3D || saveData) {
  root.classList.add('no-webgl');
} else {
  const go = () => startUniverse();
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 250));
  if (document.readyState === 'complete') idle(go, { timeout: 1500 });
  else window.addEventListener('load', () => idle(go, { timeout: 1500 }), { once: true });
}

// handle a hash on first load
if (location.hash && document.querySelector(location.hash)) {
  window.addEventListener('load', () => setTimeout(() => scrollToEl(document.querySelector(location.hash)), 60), { once: true });
}

// ------------------------------------------------------------------ premium hover: spotlight, tilt, magnetic buttons, hero depth
// (one delegated listener; motion only for a precise hovering pointer, never with reduced motion or on the light tier)
mountInteractions({ motion: !reduced && sceneTier !== 'low' && matchMedia('(hover: hover) and (pointer: fine)').matches });

// ------------------------------------------------------------------ flying mascot (works with or without the 3D scene)
const flight = createMascotFlight({
  getScroll: scrollValue,
  getUniverse: () => universe,
  sections,
  reduced,
  mobile: isMobile,
  // the rigged 3D hero when WebGL is available; the 2D hero otherwise (or with ?hero2d)
  try3D: webglAvailable() && !forceNo3D && !saveData && !new URLSearchParams(location.search).has('hero2d'),
});
gsap.ticker.add(flight.tick);
window.__alsFlight = flight; // read-only hooks used by the automated tests
Object.defineProperty(window, '__alsUniverse', { get: () => universe });
