/**
 * Timeline of the Student Portal learning journey (shared by the page and the 3D scene).
 *
 * The journey value J runs 0..1 while the visitor scrolls through the journey track that
 * follows the Student Portal section. It is split into segments of relative length:
 *
 *   approach  the mascot flies into the centre of the Student gateway, the camera follows
 *   plunge    the camera passes through the portal (warp flash)
 *   emerge    inside the learning realm, heading for the first planet
 *   hold x4   a pause at each learning planet (its overview card is shown)
 *   travel x3 flights between the planets
 *   toGate    back to the realm side of the same gateway
 *   plunge2   through the portal again
 *   pullout   the camera pulls back out of the Student gateway; the mascot flies out
 */
export const SEGMENTS = [
  { id: 'approach', len: 1.3, world: 'out' },
  { id: 'plunge', len: 0.5, world: 'out' },
  { id: 'emerge', len: 1.0, world: 'in' },
  { id: 'hold', stop: 0, len: 1.3, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 1, len: 1.3, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 2, len: 1.3, world: 'in' },
  { id: 'travel', len: 1.0, world: 'in' },
  { id: 'hold', stop: 3, len: 1.3, world: 'in' },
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

/** Which overview card to show (-1 = none). Cards appear a little before the pause and stay to its end. */
export function activeStop(J) {
  const lead = 0.25 / TOTAL;
  return STOP_RANGES.findIndex(([a, b]) => J >= a - lead && J <= b);
}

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
