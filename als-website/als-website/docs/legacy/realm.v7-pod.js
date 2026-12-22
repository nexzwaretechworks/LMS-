/**
 * The learning realm behind the Student gateway: four learning planets visited by the
 * Student Portal journey (lazy-loaded, like the campus).
 *
 * It is built in the same language as the rest of the ALS universe (midnight space,
 * electric blue and cyan light, violet atmosphere, metallic gold) and uses the same
 * shaders: procedural planets, atmospheres, rings, nebula clouds, holograms and stars.
 *
 *   gateway    the realm side of the Student gateway (the same gateway design)
 *   Primary    deep blue and cyan ocean world with warm golden clouds
 *   Middle     electric blue and cyan bands
 *   High       deep navy and violet
 *   Higher     royal blue and gold
 *   light path a glowing route joining the gateway and the four planets
 *
 * Every planet opens the same way: it begins as one complete sphere, glows as the mascot
 * approaches while an energy wave flows over its surface, then splits through its centre into
 * two curved spherical halves that swing apart on a hinge at the back, revealing its learning
 * world (see worlds.js) on a platform at its core. It closes again before the journey moves
 * on. Nothing else floats round the planets: the energy wave is their only effect.
 *
 * Returns { group, gate, prMats, update(u, dt, reduced, focus[4], open[4]) }.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, planetMaterial, atmosphereMaterial, cloudMaterial, starMaterial, glowSprite, pulseMat } from './fx.js';
import { buildStudentGateway } from './gateways.js';
import { SUN_DIR } from './cosmos.js';
import { REALM, OPEN_TILT, OPEN_ANGLE } from './journey-timeline.js';
import { WORLD_BUILDERS } from './worlds.js';

const rnd = mulberry32(5151);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);

/** The glowing inside wall of an opened planet: soft latitude lines over a deep gradient. */
function interiorTex(deep, mid, line) {
  return canvasTex(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, deep); grd.addColorStop(0.5, mid); grd.addColorStop(1, deep);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = line; g.globalAlpha = 0.22; g.lineWidth = 2;
    for (let y = 16; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.globalAlpha = 0.08;
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A learning planet that opens. One complete sphere, split by a vertical plane through its
 * centre into two curved spherical halves that share a hinge line at the back. When it opens,
 * the halves swing outwards like the two shells of a pod and reveal the learning world on a
 * platform at the planet's core; each half keeps its curvature and shows its glowing inner shell.
 * The only effect round the planet is the energy wave that flows over its own surface.
 */
function learningPlanet(def, surface, rim, { glowTex, atmo2 }, index, inner) {
  const R = def.R;
  const g = new THREE.Group();
  g.position.fromArray(def.pos);
  const toCam = new THREE.Vector3(def.view[0], 0, def.view[2]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, toCam).normalize();
  const rig = new THREE.Group();
  rig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, toCam));
  rig.rotateX(deg(OPEN_TILT)); // lean the core platform slightly towards the viewer
  g.add(rig);

  const mat = planetMaterial({ ...surface, rim, sun: SUN_DIR });
  const shellR = R * 0.94;
  const wallM = new THREE.MeshBasicMaterial({ map: interiorTex(inner.deep, inner.mid, inner.line), side: THREE.BackSide });
  const edgeM = new THREE.MeshBasicMaterial({ color: rim.clone().lerp(new THREE.Color('#ffffff'), 0.3), side: THREE.DoubleSide });
  // side = -1: the left half (x < 0), +1: the right half
  const halves = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, -R); // the shared hinge line at the back
    const half = new THREE.Group();
    half.position.set(0, 0, R);
    const phi0 = side < 0 ? Math.PI * 1.5 : Math.PI * 0.5;
    half.add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48, phi0, Math.PI), mat));
    const wall = new THREE.Mesh(new THREE.SphereGeometry(shellR, 40, 28, phi0, Math.PI), wallM);
    // the shell's thickness at the cut: a thin bright edge in the split plane
    const edge = new THREE.Mesh(new THREE.RingGeometry(shellR, R * 1.002, 96, 1, side < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), edgeM);
    edge.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    half.add(wall, edge);
    pivot.add(half);
    rig.add(pivot);
    return { pivot, half, wall, edge, side };
  });

  // the core: an energy platform carrying the learning world, and the light that fills it
  const core = new THREE.Group();
  const world = WORLD_BUILDERS[index]({ glowTex });
  const floorY = -R * 0.28, floorR = R * 0.88;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(floorR, 96), new THREE.MeshStandardMaterial({ map: world.floorTex, emissive: '#ffffff', emissiveMap: world.floorTex, emissiveIntensity: 0.75, roughness: 0.7, transparent: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  core.add(floor);
  world.group.position.y = floorY;
  world.group.scale.setScalar(floorR * 0.98);
  core.add(world.group);
  const coreGlow = glowSprite(glowTex, rim, R * 2.4, 0);
  coreGlow.position.y = R * 0.05;
  core.add(coreGlow);
  rig.add(core);

  const atmo = atmosphereMaterial(rim, 2.6, 0.95, 1.07);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 24), atmo));
  const atmoB = atmo2 ? atmosphereMaterial(atmo2, 4.5, 0.5, 1.025) : null;
  if (atmoB) g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.025, 48, 24), atmoB));
  const halo = glowSprite(glowTex, rim, R * 3.3, 0.18);
  g.add(halo);

  let spin = rnd() * TAU, phase = rnd() * TAU;
  return {
    group: g,
    update(u, dt, reduced, focus, open, spinSpeed = 0.035) {
      const moving = Math.sin(Math.PI * Math.min(1, open)); // strongest while opening and closing
      if (!reduced) {
        spin += dt * spinSpeed * (1 - sstep(0, 0.3, open)); // the surface rests while the planet is open
        phase += dt * (0.55 + 1.6 * moving + 0.5 * focus);
      }
      mat.uniforms.uSpin.value = spin;
      mat.uniforms.uTime.value = u;
      const lift = sstep(0, 0.35, open);
      // activation: a gentle glow and the energy wave as the mascot approaches, the seam lights
      // up just before the halves part, then the wave keeps flowing softly while it is open
      mat.uniforms.uGlow.value = focus * 0.22 * (1 - lift) + lift * 0.06;
      mat.uniforms.uWave.value = focus * (0.55 + 0.55 * moving) * (1 - 0.35 * sstep(0.6, 1, open) * (1 - moving));
      mat.uniforms.uWaveP.value = phase;
      mat.uniforms.uSeam.value = sstep(0.3, 0.9, focus) * (1 - sstep(0.15, 0.45, open));
      const a = deg(OPEN_ANGLE) * ease(open);
      for (const h of halves) {
        h.pivot.rotation.y = h.side * a; // each half swings outwards round the back hinge
        h.pivot.position.x = h.side * R * 0.08 * lift;
      }
      const show = open > 0.002;
      core.visible = show;
      for (const h of halves) h.wall.visible = h.edge.visible = show;
      if (show) {
        const k = sstep(0.1, 0.6, open);
        floor.material.opacity = k;
        floor.scale.setScalar(0.6 + 0.4 * k);
        coreGlow.material.opacity = 0.5 * sstep(0, 0.5, open);
        world.update(u, dt, reduced, open);
      }
      atmo.uniforms.uStr.value = (0.85 + focus * 0.3) * (1 - 0.8 * lift);
      if (atmoB) atmoB.uniforms.uStr.value = 0.5 * (1 - 0.85 * lift);
      halo.material.opacity = (0.14 + focus * 0.12) * (1 - 0.5 * lift);
    },
  };
}

// ---------------------------------------------------------------- the four learning planets
// Same opening mechanism; each has its own surface and its own world inside.
const PLANETS = [
  // Primary (Classes 1–5): deep blue and cyan ocean world with warm golden clouds
  (def, ctx) => learningPlanet(def, { type: 2, a: col('#0a3a86'), b: col('#1784c4'), c: col('#d9b066'), seed: 6, haze: 0.06, hazeColor: col('#0c2a5a') }, C.cyan, { ...ctx, atmo2: C.gold }, 0, { deep: '#0b2c6e', mid: '#1f8fd8', line: '#ffe3a0' }),
  // Middle (Classes 6–8): electric blue and cyan bands
  (def, ctx) => learningPlanet(def, { type: 0, a: col('#0a2f7a'), b: col('#1b74d8'), c: col('#8af0ff'), seed: 11, bands: 13 }, C.cyan, ctx, 1, { deep: '#05173f', mid: '#1466c8', line: '#8af0ff' }),
  // High School (Classes 9–10): deep navy and violet
  (def, ctx) => learningPlanet(def, { type: 0, a: col('#11164a'), b: col('#33289a'), c: col('#7f9cff'), seed: 17, bands: 15, haze: 0.1, hazeColor: col('#0b1030') }, col('#8f7bff'), ctx, 2, { deep: '#0a0b30', mid: '#3a2a9c', line: '#c3cbff' }),
  // Higher Secondary (Classes 11–12): royal blue and gold
  (def, ctx) => learningPlanet(def, { type: 0, a: col('#0b2a6e'), b: col('#1f5fc8'), c: col('#f3c770'), seed: 23, bands: 11 }, C.gold, { ...ctx, atmo2: C.sky }, 3, { deep: '#071a4a', mid: '#1f5fc8', line: '#ffd88a' }),
];

// ---------------------------------------------------------------- the realm
export function buildRealm({ glowTex, q }) {
  const group = new THREE.Group();
  group.name = 'learning-realm';
  group.position.fromArray(REALM.origin);
  const origin = group.position.clone();
  const prMats = [];
  const centre = new THREE.Vector3(3, 0, -28);

  // the realm side of the Student gateway: same design, facing into the realm (-Z)
  const gate = buildStudentGateway({ glowTex, q });
  gate.group.rotation.y = Math.PI;
  group.add(gate.group);
  prMats.push(...gate.prMats);

  // stars and dust of the realm
  const stars = (n, rMin, rMax, size, attenuate, palette) => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(rnd() - 0.5, (rnd() - 0.5) * 0.8, rnd() - 0.5).normalize().multiplyScalar(rMin + rnd() * (rMax - rMin)).add(centre);
      pos.set([v.x, v.y, v.z], i * 3);
      const c = palette[Math.floor(rnd() * palette.length)];
      cl.set([c.r, c.g, c.b], i * 3);
      sz[i] = 0.5 + rnd() * rnd() * 1.6;
      sd[i] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(cl, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const m = starMaterial({ size, attenuate, twinkle: 0.5 });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    group.add(pts);
    prMats.push(m);
    return m;
  };
  const nStars = q.tier === 'low' ? 700 : q.tier === 'medium' ? 1300 : 2000;
  const white = col('#e6eeff'), cyan = col('#9fe9ff'), gold = col('#ffd89a'), violet = col('#b9a8ff');
  const starMats = [
    stars(nStars, 85, 170, 2.0, false, [white, white, white, cyan, gold, violet]),
    stars(Math.round(nStars * 0.22), 10, 48, 1.3, true, [cyan, gold, white]),
  ];

  // nebula clouds behind the planets
  const cloudDefs = [['#1b3a8a', '#3FD8FF', 0.32], ['#2a1f7a', '#7B5CFF', 0.34], ['#123a6a', '#5AB0FF', 0.3], ['#3a2a10', '#FFC266', 0.18], ['#1a1460', '#8f7bff', 0.3], ['#0f2f5a', '#3FD8FF', 0.24]];
  const clouds = cloudDefs.slice(0, q.tier === 'low' ? 4 : 6).map(([a, b, op], i) => {
    const m = cloudMaterial({ a: col(a), b: col(b), seed: 11 + i * 4.3, opacity: op });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    const ang = (i / cloudDefs.length) * TAU + 0.4;
    mesh.position.set(centre.x + Math.cos(ang) * 88, centre.y + (rnd() - 0.5) * 40, centre.z + Math.sin(ang) * 88);
    mesh.scale.setScalar(70 + rnd() * 30);
    mesh.frustumCulled = false;
    group.add(mesh);
    return m;
  });

  // the four learning planets
  const ctx = { glowTex };
  const planets = REALM.planets.map((def, i) => {
    const p = PLANETS[i](def, ctx);
    group.add(p.group);
    return p;
  });

  // a glowing route: gateway -> four planets -> back to the gateway
  const loop = [new THREE.Vector3(0, -1.2, -2.5)];
  REALM.planets.forEach((def) => {
    const pp = new THREE.Vector3(...def.pos);
    const toC = centre.clone().sub(pp).setY(0).normalize();
    loop.push(pp.clone().addScaledVector(toC, def.R * 1.9).add(new THREE.Vector3(0, -def.R * 0.7, 0)));
  });
  const curve = new THREE.CatmullRomCurve3(loop, true, 'centripetal');
  const routeMats = [pulseMat(C.cyan, 0.045, 0, 0.12, 26), pulseMat(C.gold, 0.045, 0.5, 0.0, 30)];
  routeMats.forEach((m) => (m.uniforms.uNear.value.set(2, 9)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.03, 6, true), routeMats[0]));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.014, 5, true), routeMats[1]));
  return {
    group,
    gate,
    prMats,
    update(u, dt, reduced, focus, open = [0, 0, 0, 0]) {
      gate.update(u, dt, { reveal: 1, hi: 0.45, active: 1, reduced });
      for (const m of starMats) m.uniforms.uTime.value = u;
      for (const m of clouds) m.uniforms.uTime.value = u;
      for (const m of routeMats) m.uniforms.uTime.value = u;
      planets.forEach((p, i) => p.update(u, dt, reduced, focus[i] || 0, open[i] || 0));
    },
  };
}
