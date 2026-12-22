/**
 * Premium pointer interactions for the page layer (cards, portal panels, buttons, hero text).
 *
 * Everything here moves elements with the independent CSS `rotate` / `translate` properties, which
 * compose with `transform`: the GSAP reveals and ScrollTrigger scrubs that already set inline
 * transforms on these elements keep working untouched. One delegated pointer listener feeds targets;
 * the existing GSAP ticker eases them and goes idle as soon as everything has settled.
 *
 * Only for a precise hovering pointer (mouse / trackpad); never with reduced motion or on the
 * lightweight tier. Hover lighting (the --mx / --my spotlight variables) is cheap and also runs
 * without the motion parts.
 */
import { gsap } from 'gsap';

const TILT = [
  ['.bento-card.b-lg', 3],
  ['.bento-card', 5],
  ['.about-card', 5],
  ['.eco-tile', 7],
];
const TILT_SEL = TILT.map(([s]) => s).join(', ');
const SPOT_SEL = `${TILT_SEL}, .panel-portal`;
const MAGNET_SEL = '.btn:not(.is-off)';
const MAGNET_MAX = 6;   // px
const HERO_DEPTH = [['.panel-hero .hero-title', 10], ['.panel-hero .lead', 6], ['.panel-hero .cta-row', 4], ['.panel-hero .hero-stats', 3]];

export function mountInteractions({ motion = true } = {}) {
  const states = new WeakMap(); // element -> { kind, targets (ax, ay, deg, tx, ty), current (c*) }
  const live = new Set();       // elements still easing towards their target
  const state = (el, kind) => {
    let s = states.get(el);
    if (!s) { s = { kind, ax: 0, ay: 0, deg: 0, tx: 0, ty: 0, cax: 0, cay: 0, cdeg: 0, ctx: 0, cty: 0 }; states.set(el, s); }
    live.add(el);
    return s;
  };

  let tiltEl = null, magnetEl = null;
  let px = 0, py = 0, pending = false, heroOn = false;
  const heroEls = motion ? HERO_DEPTH.map(([sel, d]) => [document.querySelector(sel), d]).filter(([el]) => el) : [];

  function release(el) { const s = states.get(el); if (s && (s.deg || s.tx || s.ty || s.cdeg || s.ctx || s.cty)) { s.deg = 0; s.tx = 0; s.ty = 0; live.add(el); } }

  function frame() {
    pending = false;
    const target = document.elementFromPoint(px, py);
    // hover lighting
    const spot = target?.closest(SPOT_SEL);
    if (spot) {
      const r = spot.getBoundingClientRect();
      spot.style.setProperty('--mx', `${(px - r.left).toFixed(0)}px`);
      spot.style.setProperty('--my', `${(py - r.top).toFixed(0)}px`);
    }
    if (!motion) return;
    // tilt: rotate about the axis perpendicular to the pointer offset, towards the pointer
    const card = target?.closest(TILT_SEL) || null;
    if (card !== tiltEl) { if (tiltEl) release(tiltEl); tiltEl = card; }
    if (card) {
      const r = card.getBoundingClientRect();
      const nx = ((px - r.left) / r.width) * 2 - 1, ny = ((py - r.top) / r.height) * 2 - 1;
      const max = TILT.find(([s]) => card.matches(s))[1];
      const s = state(card, 'tilt');
      s.ax = -ny; s.ay = nx; s.deg = Math.min(1, Math.hypot(nx, ny)) * max;
    }
    // magnetic buttons: drift a little towards the pointer while hovered
    const btn = target?.closest(MAGNET_SEL) || null;
    if (btn !== magnetEl) { if (magnetEl) release(magnetEl); magnetEl = btn; }
    if (btn) {
      const r = btn.getBoundingClientRect();
      const s = state(btn, 'magnet');
      s.tx = gsap.utils.clamp(-MAGNET_MAX, MAGNET_MAX, (px - (r.left + r.width / 2)) * 0.18);
      s.ty = gsap.utils.clamp(-MAGNET_MAX, MAGNET_MAX, (py - (r.top + r.height / 2)) * 0.3);
    }
    // hero depth: layers drift against the pointer, nearer layers further (only while the hero is in view)
    heroOn = scrollY < innerHeight * 0.9;
    if (heroOn) {
      const nx = (px / innerWidth) * 2 - 1, ny = (py / innerHeight) * 2 - 1;
      heroEls.forEach(([el, d]) => { const s = state(el, 'hero'); s.tx = -nx * d; s.ty = -ny * d * 0.6; });
    } else heroEls.forEach(([el]) => release(el));
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    if (!pending) { pending = true; requestAnimationFrame(frame); }
  }, { passive: true });
  document.addEventListener('mouseout', (e) => { // the pointer left the window: everything eases home
    if (e.relatedTarget) return;
    if (tiltEl) release(tiltEl); if (magnetEl) release(magnetEl); tiltEl = magnetEl = null; heroEls.forEach(([el]) => release(el));
  });

  if (!motion) return;
  // ease every live element towards its target on the shared ticker; drop it once settled
  gsap.ticker.add((time, deltaMs) => {
    if (!live.size) return;
    const k = 1 - Math.exp(-Math.min(deltaMs, 50) / 1000 * 9);
    for (const el of live) {
      const s = states.get(el);
      s.cax += (s.ax - s.cax) * k; s.cay += (s.ay - s.cay) * k; s.cdeg += (s.deg - s.cdeg) * k;
      s.ctx += (s.tx - s.ctx) * k; s.cty += (s.ty - s.cty) * k;
      const still = Math.abs(s.deg - s.cdeg) < 0.01 && Math.abs(s.tx - s.ctx) < 0.05 && Math.abs(s.ty - s.cty) < 0.05;
      if (still) { s.cdeg = s.deg; s.ctx = s.tx; s.cty = s.ty; live.delete(el); } // land exactly, then stop updating it
      if (s.kind === 'tilt') el.style.rotate = s.cdeg > 0.01 ? `${s.cax.toFixed(3)} ${s.cay.toFixed(3)} 0 ${s.cdeg.toFixed(2)}deg` : '';
      else el.style.translate = Math.abs(s.ctx) + Math.abs(s.cty) > 0.05 ? `${s.ctx.toFixed(2)}px ${s.cty.toFixed(2)}px` : '';
    }
  });
}
