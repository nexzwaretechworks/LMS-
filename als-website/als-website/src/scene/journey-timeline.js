/**
 * Timeline of the Student Portal learning journey (shared by the page and the 3D scene).
 *
 * The journey value J runs 0..1 while the visitor scrolls through the journey track that
 * follows the Student Portal section. It is split into segments of relative length:
 *
 *   approach  the mascot flies into the centre of the Student gateway, the camera follows
 *   plunge    the camera passes through the portal (warp flash)
 *   emerge    inside the learning realm, heading for the first planet
 *   hold x4   a pause at each learning planet: it glows, an energy wave flows over it, it splits
 *             into two curved halves that swing apart, the camera moves in towards the learning
 *             world inside, the overview card is shown, then it closes again
 *   travel x3 flights between the planets
 *   toGate    back to the realm side of the same gateway
 *   plunge2   through the portal again
 *   pullout   the camera pulls back out of the Student gateway; the mascot flies out
 */
export const SEGMENTS = [
  { id: 'approach', len: 1.3, world: 'out' },
  { id: 'plunge', len: 0.5, world: 'out' },
  { id: 'emerge', len: 1.0, world: 'in' },
  { id: 'hold', stop: 0, len: 2.0, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 1, len: 2.0, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 2, len: 2.0, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 3, len: 2.0, world: 'in' },
  { id: 'toGate', len: 1.1, world: 'in' },
  { id: 'plunge2', len: 0.5, world: 'in' },
  { id: 'pullout', len: 1.2, world: 'out' },
];
export const STOPS = 4;

const TOTAL = SEGMENTS.reduce((s, g) => s + g.len, 0);
let acc = 0;
for (const g of SEGMENTS) { g.j0 = acc / TOTAL; acc += g.len; g.j1 = acc / TOTAL; }
/** Index of the first segment inside the realm (the realm path's knots start there). */
export const REALM_FIRST = SEGMENTS.findIndex((g) => g.world === 'in');

/** Segment at journey value J, with the local progress t (0..1) through it. */
export function journeyAt(J) {
  const j = Math.min(Math.max(J, 0), 1);
  let i = SEGMENTS.findIndex((g) => j <= g.j1);
  if (i < 0) i = SEGMENTS.length - 1;
  const g = SEGMENTS[i];
  return { index: i, seg: g, t: (j - g.j0) / (g.j1 - g.j0) };
}

/** [start, end] of the pause at each planet. */
export const STOP_RANGES = SEGMENTS.filter((g) => g.id === 'hold').map((g) => [g.j0, g.j1]);
const STAGE_BOUNDS = [0, ...STOP_RANGES.map(([, end]) => end), 1];

/** Consume scroll within one stage and require a new gesture to cross a completed boundary. */
export function createJourneyScrollController(initial = 0, gesture = 0) {
  let value = THREE_clamp(initial, 0, 1);
  let stage = 0;
  while (stage < STAGE_BOUNDS.length - 2 && value >= STAGE_BOUNDS[stage + 1] - 1e-6) stage++;
  let blockedGesture = null;
  let latestGesture = gesture;
  const lastStage = STAGE_BOUNDS.length - 2;

  return {
    get target() { return value; },
    input(deltaY, gestureId, progress, scrollRange) {
      if (!deltaY) return true;
      latestGesture = gestureId;

      const min = STAGE_BOUNDS[stage], max = STAGE_BOUNDS[stage + 1];
      const delta = deltaY / Math.max(1, scrollRange);
      const direction = Math.sign(delta);
      const atStart = value <= min + 1e-6 && progress <= min + 1e-6;
      const atEnd = value >= max - 1e-6 && progress >= max - 1e-6;

      if (atStart && direction < 0 && stage === 0) return 'exit-back';
      if (atEnd && direction > 0 && stage === lastStage) {
        return blockedGesture !== null && gestureId !== blockedGesture ? 'exit-forward' : true;
      }

      if (blockedGesture !== null) {
        if (atEnd && direction > 0) {
          if (gestureId === blockedGesture) return true;
          stage++;
          blockedGesture = null;
        } else if (atStart && direction < 0) {
          if (gestureId === blockedGesture) return true;
          stage--;
          blockedGesture = null;
        } else if ((atEnd && direction < 0) || (atStart && direction > 0)) {
          blockedGesture = null;
        } else if (gestureId === blockedGesture && ((value >= max - 1e-6 && direction > 0) || (value <= min + 1e-6 && direction < 0))) {
          return true;
        }
      }

      const nextMin = STAGE_BOUNDS[stage], nextMax = STAGE_BOUNDS[stage + 1];
      value = THREE_clamp(value + delta, nextMin, nextMax);
      if (value >= nextMax - 1e-6 && progress >= nextMax - 1e-6) blockedGesture = latestGesture;
      else if (value <= nextMin + 1e-6 && progress <= nextMin + 1e-6) blockedGesture = latestGesture;
      return true;
    },
    update(progress) {
      const min = STAGE_BOUNDS[stage], max = STAGE_BOUNDS[stage + 1];
      if (value >= max - 1e-6 && progress >= max - 1e-6) blockedGesture = latestGesture;
      else if (value <= min + 1e-6 && progress <= min + 1e-6) blockedGesture = latestGesture;
    },
  };
}

/**
 * How open a planet is (0 closed .. 1 fully open) at progress t through its pause:
 * it glows and opens at the start, stays open while the visitor reads, and closes before the next flight.
 */
export function holdOpen(t) {
  const s = (a, b, v) => { const x = Math.min(Math.max((v - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
  return s(0.04, 0.3, t) * (1 - s(0.84, 0.99, t));
}

/** How open each of the four planets is at journey progress J. */
export function openAt(J, out = [0, 0, 0, 0]) {
  out.fill(0);
  const { seg, t } = journeyAt(J);
  if (seg.id === 'hold') out[seg.stop] = holdOpen(t);
  return out;
}

/** The opening planet: its frame leans towards the viewer by OPEN_TILT degrees; each of its two halves swings out by OPEN_ANGLE. */
export const OPEN_TILT = 12;
export const OPEN_ANGLE = 64;

/** Which overview card to show (-1 = none): while the planet is open. */
export function activeStop(J) {
  return STOP_RANGES.findIndex(([a, b]) => J >= a + (b - a) * 0.26 && J <= b - (b - a) * 0.14);
}

/**
 * Cinematic pacing. The journey follows the scroll position, but never faster than these times
 * (seconds) per part, so a fast flick of the wheel cannot snap a planet open or shut: the
 * planet opens over ~5.6 s, stays open for at least ~5.2 s, closes over ~6.2 s, and the flight to the
 * next planet takes ~2.3 s. Scrolling back plays the same timeline in reverse; excess input is
 * discarded at each stage boundary rather than speeding up later stages.
 */
const HOLD_PHASES = [[0, 0.04, 1.05], [0.04, 0.3, 5.6], [0.3, 0.84, 5.2], [0.84, 0.99, 6.2], [0.99, 1.0001, 0.5]];
const SEG_TIME = { approach: 3.0, plunge: 1.25, emerge: 2.3, travel: 2.3, toGate: 2.7, plunge2: 1.25, pullout: 2.7 };
function paceLimit(J, dir) {
  const { seg, t } = journeyAt(J + dir * 1e-6);
  const L = seg.j1 - seg.j0;
  if (seg.id === 'hold') {
    const ph = HOLD_PHASES.find(([a, b]) => t >= a && t < b) || HOLD_PHASES[HOLD_PHASES.length - 1];
    return ((ph[1] - ph[0]) * L) / ph[2];
  }
  return L / (SEG_TIME[seg.id] || 2.6);
}
/** A paced copy of the journey value: step(target, dt) each frame; value is what the scene shows. */
export function createJourneyPacer() {
  let x = 0, v = 0, init = false;
  return {
    get value() { return x; },
    step(target, dt, snap = false) {
      if (snap) { x = THREE_clamp(target, 0, 1); v = 0; init = true; return x; }
      if (!init) { x = 0; v = 0; init = true; }
      const goal = THREE_clamp(target, 0, 1);
      const d = goal - x;
      if (Math.abs(d) < 1e-6 && Math.abs(v) < 1e-5) { x = goal; v = 0; return x; }
      const dir = Math.sign(d) || 1;
      const vmax = paceLimit(x, dir);
      const want = THREE_clamp(d * 1.6, -vmax, vmax);   // eases out as it arrives
      v += (want - v) * Math.min(1, dt * 2.2);          // eases in as it starts
      const nx = x + v * dt;
      x = (goal - x) * (goal - nx) <= 0 ? goal : nx; // never overshoot
      if (x === goal) v = 0;
      return x;
    },
  };
}
const THREE_clamp = (v, a, b) => Math.min(Math.max(v, a), b);

/** Reduced motion: no flying. Snap to the nearest resting point (outside, or one of the planets). */
export function snapJourney(J) {
  if (J <= 0 || J >= 1) return J;
  const points = [0, ...STOP_RANGES.map(([a, b]) => (a + b) / 2), 1];
  return points.reduce((best, p) => (Math.abs(p - J) < Math.abs(best - J) ? p : best), 0);
}

/**
 * Layout of the learning realm behind the Student gateway (realm-local units, gateway at 0,0,0;
 * the realm opens towards -Z). Placed far from the main universe, beyond the camera's range,
 * so the two never draw over each other. `view` = direction from the planet to the camera
 * during its pause; `side` = where its overview card sits on wide screens.
 */
export const REALM = {
  origin: [0, 900, 0],
  planets: [
    { id: 'primary', pos: [-9, 0.6, -16], R: 3.0, side: 'left', view: [-0.35, 0.22, 0.92], dist: 11 },
    { id: 'middle', pos: [-4, 1.6, -40], R: 3.2, side: 'right', view: [-0.55, 0.2, 0.8], dist: 11.5 },
    { id: 'high', pos: [12, -0.4, -42], R: 3.6, side: 'left', view: [-0.72, 0.25, 0.62], dist: 13.5 },
    { id: 'higher', pos: [14, 1, -16], R: 3.4, side: 'right', view: [-0.85, 0.2, 0.5], dist: 12 },
  ],
};
