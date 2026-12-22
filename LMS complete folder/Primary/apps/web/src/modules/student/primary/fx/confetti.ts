import { motionReduced } from '../state/prefs';

// Particle confetti ported from the demo (js/app.js triggerConfetti). Skipped when motion is reduced.
const COLORS = ['#f43f5e', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#facc15'];

export function triggerConfetti(originX?: number, originY?: number): void {
  if (motionReduced() || typeof document === 'undefined') return;
  const ox = originX ?? window.innerWidth / 2;
  const oy = originY ?? window.innerHeight / 2;
  for (let i = 0; i < 40; i++) {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    const size = 6 + Math.random() * 8;
    Object.assign(el.style, {
      position: 'fixed', pointerEvents: 'none', zIndex: '9999', left: `${ox}px`, top: `${oy}px`,
      backgroundColor: COLORS[Math.floor(Math.random() * COLORS.length)],
      width: `${size}px`, height: `${size * (Math.random() > 0.5 ? 1 : 2)}px`,
      borderRadius: Math.random() > 0.5 ? '50%' : '2px',
    });
    document.body.appendChild(el);
    const angle = Math.random() * Math.PI * 2;
    const velocity = 80 + Math.random() * 200;
    const vx = Math.cos(angle) * velocity;
    let vy = Math.sin(angle) * velocity - 90;
    let x = ox;
    let y = oy;
    const start = performance.now();
    const step = (time: number) => {
      const elapsed = (time - start) / 1000;
      vy += 500 * 0.016;
      x += vx * 0.016;
      y += vy * 0.016;
      const opacity = Math.max(0, 1 - elapsed / 2);
      el.style.transform = `translate3d(${x - ox}px, ${y - oy}px, 0) rotate(${elapsed * 400}deg)`;
      el.style.opacity = String(opacity);
      if (opacity > 0) requestAnimationFrame(step);
      else el.remove();
    };
    requestAnimationFrame(step);
  }
}

/** Confetti from the centre of an element (used for buttons and islands). */
export function confettiFrom(el: Element | null | undefined): void {
  if (!el) return triggerConfetti();
  const r = el.getBoundingClientRect();
  triggerConfetti(r.left + r.width / 2, r.top + r.height / 2);
}
