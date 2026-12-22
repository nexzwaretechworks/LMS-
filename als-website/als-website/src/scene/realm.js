/**
 * The learning realm behind the Student gateway: four learning planets visited by the
 * Student Portal journey (lazy-loaded, like the campus).
 *
 * It is built in the same language as the rest of the ALS universe (midnight space,
 * electric blue and cyan light, violet atmosphere, metallic gold) and uses the same
 * shaders: procedural planets, atmospheres, rings, nebula clouds, holograms and stars.
 *
 *   gateway    the realm side of the Student gateway (the same gateway design)
 *   planets    four glowing globes (Primary, Middle, High School, Higher Secondary)
 *   light path a glowing route joining the gateway and the four planets
 *
 * Every planet opens the same way: it begins as one complete globe, glows as the mascot
 * approaches while a golden seam lights at its equator and golden energy ribbons flow over it;
 * then its two spherical shell halves part (the upper one up and back, the lower one down and
 * forward), revealing a learning campus (see worlds.js) on the domed lawn of the lower half.
 * It closes again in reverse before the journey moves on.
 *
 * Returns { group, gate, prMats, update(u, dt, reduced, focus[4], open[4]) }.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, planetMaterial, atmosphereMaterial, cloudMaterial, starMaterial, glowSprite, pulseMat, ribbonMaterial } from './fx.js';
import { buildStudentGateway } from './gateways.js';
import { SUN_DIR } from './cosmos.js';
import { REALM, OPEN_TILT } from './journey-timeline.js';
import { WORLD_BUILDERS } from './worlds.js';
// the storybook Primary (premium/book.js) is kept on disk as a backup and is no longer imported
import { primaryOrb } from './premium/primary-orb.js';
import { middleLab } from './premium/middle-lab.js';
import { highArena } from './premium/high-arena.js';
import { higherPrism } from './premium/higher-prism.js';
import { createSceneMascot } from './premium/scene-mascot.js';

const rnd = mulberry32(5151);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);

/**
 * Golden energy ribbons for one half of a learning planet: a broad ribbon of flowing gold light
 * and a fine one, laid along the sphere's surface (they follow its curve), with small gold
 * sparks. Each half carries its own pair, so they travel with it when the planet opens.
 */
function goldRibbons(R, q, side) {
  const group = new THREE.Group();
  const mats = [];
  const strip = (lat0, amp, waves, turns, width, phase, r) => {
    const seg = 320, pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, th = phase + t * turns * TAU;
      const la = side * (lat0 + amp * Math.sin(waves * th + phase * 1.7));
      const cl = Math.cos(la), sl = Math.sin(la);
      const w = width * (0.08 + 0.92 * Math.pow(Math.sin(t * Math.PI), 0.6)); // tapers towards its ends
      const p = [cl * Math.cos(th) * r, sl * r, cl * Math.sin(th) * r];
      const d = [-sl * Math.cos(th), cl, -sl * Math.sin(th)]; // across the ribbon: along the meridian
      pos.push(p[0] - d[0] * w / 2, p[1] - d[1] * w / 2, p[2] - d[2] * w / 2, p[0] + d[0] * w / 2, p[1] + d[1] * w / 2, p[2] + d[2] * w / 2);
      uv.push(t, 0, t, 1);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    return geo;
  };
  const main = ribbonMaterial({ repeat: 3 });
  const fine = ribbonMaterial({ color: col('#fff2c8'), repeat: 5 });
  main.map.offset.x = side > 0 ? 0.2 : 0.7;
  mats.push(main, fine);
  const ribA = new THREE.Mesh(strip(deg(side > 0 ? 30 : 24), deg(12), 2, 1.6, R * 0.24, side > 0 ? 0 : 2.4, R * 1.045), main);
  const ribB = new THREE.Mesh(strip(deg(42), deg(16), 3, 1.1, R * 0.08, side > 0 ? 1.3 : 3.6, R * 1.06), fine);
  ribA.renderOrder = ribB.renderOrder = 6; // drawn after the planet's surface (which may be blended)
  group.add(ribA, ribB);
  // sparks close to the ribbons
  const n = q.tier === 'low' ? 70 : 140;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
  const gold = col('#ffbf4a'), pale = col('#fff0c0');
  for (let i = 0; i < n; i++) {
    const th = rnd() * TAU, la = side * (deg(32) + (rnd() - 0.5) * deg(46)), r = R * (1.05 + rnd() * 0.1);
    pos.set([Math.cos(la) * Math.cos(th) * r, Math.sin(la) * r, Math.cos(la) * Math.sin(th) * r], i * 3);
    const c = rnd() < 0.7 ? gold : pale;
    cl.set([c.r, c.g, c.b], i * 3);
    sz[i] = 0.35 + rnd() * rnd() * 1.1;
    sd[i] = rnd();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(cl, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const ptsMat = starMaterial({ size: 2.0, attenuate: true, twinkle: 0.85 });
  const pts = new THREE.Points(geo, ptsMat);
  pts.frustumCulled = false;
  pts.renderOrder = 7;
  group.add(pts);
  let rot = rnd() * TAU;
  return {
    group, ptsMat,
    /** k: how strongly it shows (0..1); surge: extra flow while the planet opens or closes */
    update(u, dt, reduced, k, surge) {
      group.visible = k > 0.01;
      if (!group.visible) return;
      if (!reduced) rot += dt * side * (0.12 + 0.5 * surge);
      group.rotation.y = rot;
      if (!reduced) {
        main.map.offset.x -= dt * (0.12 + 0.45 * surge);
        fine.map.offset.x -= dt * (0.2 + 0.6 * surge);
      }
      main.opacity = Math.min(1, k * (0.95 + 0.4 * surge));
      fine.opacity = Math.min(1, k * (0.85 + 0.5 * surge));
      ptsMat.uniforms.uTime.value = u;
      ptsMat.uniforms.uOp.value = k;
    },
  };
}

/**
 * A learning planet that opens. One complete glowing globe made of two spherical shell
 * halves. When it opens, the upper hemisphere moves up and back (tipping back to show its dark
 * inside and golden edge) and the lower hemisphere moves down and forward; nothing joins them.
 * The learning campus stands on the gently domed lawn that tops the lower half and fills the
 * opening. Golden energy ribbons flow over both halves. It closes the same way in reverse.
 */
function learningPlanet(def, rim, { glowTex, q }, index) {
  const R = def.R;
  const g = new THREE.Group();
  g.position.fromArray(def.pos);
  const toCam = new THREE.Vector3(def.view[0], 0, def.view[2]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, toCam).normalize();
  const rig = new THREE.Group();
  rig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, toCam));
  rig.rotateX(deg(OPEN_TILT)); // lean the campus slightly towards the viewer
  g.add(rig);

  // the globe surface: deep blue ocean, glowing teal-green land with bright coastlines and a fine grid
  const mat = planetMaterial({ type: 2, a: col('#06215e'), b: col('#13a89c'), c: col('#9fe4ff'), seed: 9, haze: 0.03, hazeColor: col('#0a2a5a'), rim, sun: SUN_DIR });
  mat.uniforms.uGrid.value = 0.4; mat.uniforms.uCoast.value = 1.0; mat.uniforms.uCloud.value = 0.08;
  const goldRimM = new THREE.MeshBasicMaterial({ color: col('#ffd27a') });
  const edgeM = new THREE.MeshStandardMaterial({ color: '#c98a2a', emissive: '#e0a040', emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
  const shellIn = new THREE.MeshStandardMaterial({ color: '#0a1a44', emissive: '#0c2a6a', emissiveIntensity: 0.55, roughness: 0.7, side: THREE.BackSide });
  const T = 0.955; // inner radius of the shell, as a fraction of R

  // one spherical shell half: outer surface, inner surface, the cut edge (its thickness) and a gold rim
  const shellHalf = (s) => {
    const h = new THREE.Group();
    const th0 = s > 0 ? 0 : Math.PI / 2;
    h.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 32, 0, TAU, th0, Math.PI / 2), mat));
    const inner = new THREE.Mesh(new THREE.SphereGeometry(R * T, 64, 20, 0, TAU, th0, Math.PI / 2), shellIn);
    h.add(inner);
    const edge = new THREE.Mesh(new THREE.RingGeometry(R * T, R * 1.001, 140, 1), edgeM);
    edge.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    h.add(edge);
    for (const r of [R * 1.0, R * T]) {
      const rimT = new THREE.Mesh(new THREE.TorusGeometry(r, R * 0.009, 6, 180), goldRimM);
      rimT.rotation.x = Math.PI / 2;
      h.add(rimT);
    }
    return { h, inner, edge };
  };
  const U = shellHalf(1), L = shellHalf(-1);
  const upper = U.h, lower = L.h;
  rig.add(upper, lower);

  // the lawn: a gently domed platform inside the lower shell, with the campus on it
  const world = WORLD_BUILDERS[index]({ glowTex, q });
  const lawnGeo = new THREE.RingGeometry(0.0001, R * T, 120, 18);
  const lp = lawnGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), y = lp.getY(i), rr2 = (x * x + y * y) / (R * T * R * T);
    lp.setZ(i, world.dome * R * 0.94 * (1 - rr2));
  }
  lawnGeo.computeVertexNormals();
  const platform = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ map: world.floorTex, emissive: '#ffffff', emissiveMap: world.floorTex, emissiveIntensity: 0.42, roughness: 0.9 }));
  platform.rotation.x = -Math.PI / 2;
  lower.add(platform);
  const campus = new THREE.Group();
  world.group.scale.setScalar(R * 0.94);
  campus.add(world.group);
  const warm = glowSprite(glowTex, col('#ffcf7a'), R * 2.4, 0);
  warm.position.y = R * 0.3;
  campus.add(warm);
  lower.add(campus);

  const rU = goldRibbons(R, q, 1), rL = goldRibbons(R, q, -1);
  upper.add(rU.group);
  lower.add(rL.group);

  const atmo = atmosphereMaterial(rim, 2.6, 1.05, 1.07);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 24), atmo);
  g.add(atmoMesh);
  const halo = glowSprite(glowTex, rim, R * 3.3, 0.2);
  g.add(halo);

  let spin = rnd() * TAU, lastOpen = 0, surge = 0;
  return {
    group: g,
    prMats: [rU.ptsMat, rL.ptsMat],
    update(u, dt, reduced, focus, open) {
      if (!reduced) spin += dt * 0.03 * (1 - sstep(0, 0.25, open)); // the globe rests while it is open
      mat.uniforms.uSpin.value = spin;
      mat.uniforms.uTime.value = u;
      const e = ease(open), lift = sstep(0, 0.3, open);
      // activation: a gentle glow and the golden seam at the equator, then the halves part
      mat.uniforms.uGlow.value = focus * 0.14 * (1 - lift) + 0.04;
      mat.uniforms.uSeam.value = sstep(0.3, 0.9, focus) * (1 - sstep(0.1, 0.4, open));
      upper.position.set(0, R * 0.98 * e, -R * 0.34 * e);
      upper.rotation.x = -deg(26) * e;
      lower.position.set(0, -R * 0.28 * e, R * 0.14 * e);
      lower.rotation.x = deg(5) * e;
      const show = open > 0.002;
      U.inner.visible = U.edge.visible = L.inner.visible = L.edge.visible = campus.visible = platform.visible = show;
      if (show) {
        warm.material.opacity = 0.3 * sstep(0.1, 0.6, open);
        world.update(u, dt, reduced, open);
      }
      goldRimM.color.setRGB(1, 0.82, 0.48).multiplyScalar(0.7 + 0.6 * lift);
      // the golden ribbons flow faster while the planet is opening or closing
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.5) - surge) * Math.min(1, dt * 4);
      const k = Math.max(focus * 0.85, open);
      rU.update(u, dt, reduced, k, reduced ? 0 : surge);
      rL.update(u, dt, reduced, k, reduced ? 0 : surge);
      atmo.uniforms.uStr.value = (0.9 + focus * 0.3) * (1 - 0.85 * lift);
      halo.material.opacity = (0.16 + focus * 0.12) * (1 - 0.5 * lift);
    },
  };
}

// ---------------------------------------------------------------- the four learning planets
// One design language: the same glowing globe, the same opening and the same golden streams;
// a different learning campus inside each (worlds.js).
const RIMS = [C.cyan, C.cyan, col('#7fb8ff'), col('#8fd0ff')];
// Primary is the premium storybook (premium/book.js + premium/primary-campus.js; the premium planet
// version is kept in premium/planet.js); the others keep the earlier design until Primary is approved
// Four premium learning worlds, each with its own way in (the earlier planet design, learningPlanet,
// is kept above as a reference): a playful planet that splits open, a cube that unfolds, an astrolabe gateway,
// a prism that splits. (The storybook Primary is kept in premium/book.js.)
const PLANETS = [
  (def, ctx) => primaryOrb(def, RIMS[0], ctx),
  (def, ctx) => middleLab(def, RIMS[1], ctx),
  (def, ctx) => highArena(def, RIMS[2], ctx),
  (def, ctx) => higherPrism(def, RIMS[3], ctx),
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
  const ctx = { glowTex, q };
  const planets = REALM.planets.map((def, i) => {
    const p = PLANETS[i](def, ctx);
    group.add(p.group);
    prMats.push(...(p.prMats || []));
    return p;
  });

  // planet atmosphere, the same for all four: golden and cyan motes drifting in a slow swirl around
  // the planet, and a soft nebula backdrop behind it in the planet's own mood colour
  const MOOD = ['#3FD8FF', '#5AB0FF', '#8f7bff', '#FFC266'];
  const aura = REALM.planets.map((def, i) => {
    const R = def.R, n = q.tier === 'low' ? 60 : q.tier === 'medium' ? 110 : 160;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
    const pal = [col('#ffd27a'), col('#ffc861'), col(MOOD[i]), col('#eaf4ff')];
    for (let k = 0; k < n; k++) {
      const th = rnd() * TAU, r = R * (1.45 + rnd() * 0.75), y = (rnd() - 0.5) * R * 1.0 * (1 - (r - R * 1.45) / (R * 1.5)); // inside the closest camera distance (2.6 R)
      pos.set([Math.cos(th) * r, y, Math.sin(th) * r], k * 3);
      const c = pal[Math.floor(rnd() * pal.length)];
      cl.set([c.r, c.g, c.b], k * 3);
      sz[k] = 0.35 + rnd() * rnd() * 1.1; sd[k] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(cl, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const m = starMaterial({ size: 1.7, attenuate: true, twinkle: 0.7, opacity: 0 });
    const motes = new THREE.Points(g, m);
    motes.frustumCulled = false;
    motes.position.fromArray(def.pos);
    motes.rotation.x = deg(i % 2 ? 9 : -7);
    group.add(motes);
    prMats.push(m);
    let backdrop = null;
    if (q.tier !== 'low') {
      const cm = cloudMaterial({ a: col('#0d1d4a'), b: col(MOOD[i]), seed: 31 + i * 7.7, opacity: 0 });
      backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cm);
      const view = new THREE.Vector3(...def.view).normalize();
      backdrop.position.fromArray(def.pos).addScaledVector(view, -R * 4.2);
      backdrop.lookAt(backdrop.position.clone().add(view));
      backdrop.scale.setScalar(R * 9);
      backdrop.frustumCulled = false;
      backdrop.renderOrder = -1;
      group.add(backdrop);
    }
    return { motes, m, backdrop, dir: i % 2 ? 1 : -1 };
  });

  // the Golden Quill inside the worlds (one in-scene copy of the GLB, shared by all four), with a soft
  // golden aura so it reads as the hero of each world
  const mascot = createSceneMascot();
  group.add(mascot.group);
  const mLocal = new THREE.Vector3();
  const quillAura = glowSprite(glowTex, col('#ffc04d'), 1, 0);
  quillAura.renderOrder = 9;
  group.add(quillAura);

  // the grand exit: as the Golden Quill returns from Higher Secondary the gateway answers in gold,
  // a ring of golden light opens on its frame and a warm flare fills it
  const finaleRingMat = new THREE.MeshBasicMaterial({ color: col('#ffc861'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const finaleRing = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.035, 8, 160), finaleRingMat);
  finaleRing.position.z = -0.06;
  const finaleFlare = glowSprite(glowTex, col('#ffb64a'), 4.2, 0);
  finaleFlare.position.z = -0.2;
  group.add(finaleRing, finaleFlare);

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
  const route = [new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.03, 6, true), routeMats[0]), new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.014, 5, true), routeMats[1])];
  route.forEach((m) => group.add(m));
  return {
    group,
    gate,
    prMats,
    update(u, dt, reduced, focus, open = [0, 0, 0, 0], m3 = null, { finale = 0 } = {}) {
      if (m3 && m3.show) {
        mLocal.copy(m3.pos).sub(group.position);
        const R = (REALM.planets[m3.stop] || REALM.planets[0]).R;
        mascot.update(dt, { show: true, pos: mLocal, scale: m3.scale * R, toCam: m3.toCam, opacity: m3.opacity });
        quillAura.position.copy(mLocal);
        quillAura.scale.setScalar(m3.scale * R * 2.2);
        quillAura.material.opacity = 0.28 * m3.opacity;
        quillAura.visible = true;
      } else { mascot.update(dt, { show: false }); quillAura.visible = false; }
      gate.update(u, dt, { reveal: 1, hi: 0.45 + 0.3 * finale, active: 1, reduced });
      finaleRing.visible = finaleFlare.visible = finale > 0.002;
      if (finaleRing.visible) {
        const beat = reduced ? 1 : 0.85 + 0.15 * Math.sin(u * 3.2);
        finaleRingMat.opacity = 0.85 * finale * beat;
        finaleRing.scale.setScalar(1 + 0.1 * finale);
        finaleFlare.material.opacity = 0.22 * finale;
      }
      for (const m of starMats) m.uniforms.uTime.value = u;
      for (const m of clouds) m.uniforms.uTime.value = u;
      for (const m of routeMats) m.uniforms.uTime.value = u;
      // while one planet is open, the others step out of view so it stands alone
      // each world stands alone from the moment it is in view (no other worlds, no route)
      let openI = open.findIndex((v) => v > 0.02);
      if (openI < 0) { let best = 0.2; focus.forEach((f, i) => { if (f > best) { best = f; openI = i; } }); }
      for (const m of route) m.visible = openI < 0;
      planets.forEach((p, i) => {
        p.group.visible = openI < 0 || openI === i;
        p.update(u, dt, reduced, focus[i] || 0, open[i] || 0);
        // its atmosphere: present whenever the planet is, strongest as it is approached, quieter while it is open
        const a = aura[i], f = focus[i] || 0, o = open[i] || 0;
        a.motes.visible = p.group.visible;
        if (a.motes.visible) {
          a.m.uniforms.uOp.value = (0.3 + 0.55 * f) * (1 - 0.85 * o);
          a.m.uniforms.uTime.value = u;
          if (!reduced) a.motes.rotation.y += dt * 0.05 * a.dir;
        }
        if (a.backdrop) {
          a.backdrop.visible = p.group.visible && f > 0.01;
          a.backdrop.material.uniforms.uTime.value = u;
          a.backdrop.material.uniforms.uOp.value = 0.26 * f;
        }
      });
    },
  };
}
