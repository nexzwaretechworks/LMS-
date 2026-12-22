/**
 * The ALS floating education campus, in the distance beyond the globe.
 * Loaded lazily (a separate chunk) after the first frame of the universe.
 *
 *   main island    glass Great Hall dome with a golden knowledge core, a ringed spire with a
 *                  light beam, a twisting glass tower, stepped library terraces
 *   satellites     three smaller islands (labs, observatory, garden) joined by glowing bridges
 *   holograms      a giant rotating atom above the dome, learning symbols circling the campus
 *   motion         light pulses crossing the bridges, energy falling from the island edges
 *
 * Static parts are merged per material to keep the draw calls low.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, TAU, deg, mulberry32, windowTexture, pulseMat, flowMaterial, flowGeometry, glowSprite, additive } from './fx.js';
import { buildSymbol } from './gateways.js';

class Batch {
  constructor() { this.parts = new Map(); }
  add(geo, mat, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(matrix);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  mesh(geo, mat, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
    this.add(geo, mat, m);
  }
  build(parent) {
    for (const [mat, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      parent.add(new THREE.Mesh(merged, mat));
    }
  }
}

function rockGeo(radius, height, seed) {
  const r = mulberry32(seed);
  const g = new THREE.CylinderGeometry(radius, radius * 0.12, height, 14, 5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < height * 0.45) {
      const k = 0.8 + r() * 0.35;
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
      p.setY(i, y - r() * 0.25 * radius);
    }
  }
  g.computeVertexNormals();
  g.translate(0, -height / 2, 0);
  return g;
}

export function buildCampus({ glowTex, q }) {
  const root = new THREE.Group();
  root.name = 'campus';
  const r = mulberry32(3030);
  const batch = new Batch();

  const winTex = windowTexture(r);
  winTex.repeat.set(1, 1);
  const M = {
    rock: new THREE.MeshStandardMaterial({ color: '#33465f', roughness: 0.92, metalness: 0.08, flatShading: true }),
    deck: new THREE.MeshPhysicalMaterial({ color: '#dde7f3', roughness: 0.3, metalness: 0.4, clearcoat: 0.7, envMapIntensity: 1.2 }),
    white: new THREE.MeshPhysicalMaterial({ color: '#eef4fb', roughness: 0.25, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.1 }),
    windows: new THREE.MeshStandardMaterial({ color: '#ffffff', map: winTex, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.25, roughness: 0.3, metalness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#9fd4ff', roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.32, envMapIntensity: 2.2, clearcoat: 1, depthWrite: false }),
    gold: new THREE.MeshPhysicalMaterial({ color: '#f3c56f', roughness: 0.22, metalness: 1, clearcoat: 0.5, envMapIntensity: 1.3 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: C.cyan, emissiveIntensity: 2.2 }),
    goldGlow: new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: C.gold, emissiveIntensity: 2.4 }),
    violetGlow: new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: C.violet, emissiveIntensity: 2 }),
  };

  // ------------------------------------------------ islands
  const ISLANDS = [
    { p: [0, 0, 0], R: 3.2, h: 3.4 },
    { p: [-5.6, 1.3, 1.8], R: 1.5, h: 1.8 },
    { p: [4.9, -0.9, 2.6], R: 1.35, h: 1.6 },
    { p: [1.2, 2.0, -5.2], R: 1.3, h: 1.6 },
  ];
  ISLANDS.forEach((isl, i) => {
    batch.mesh(rockGeo(isl.R, isl.h, 50 + i), M.rock, { p: isl.p });
    batch.mesh(new THREE.CylinderGeometry(isl.R * 1.02, isl.R * 1.02, 0.14, 48), M.deck, { p: [isl.p[0], isl.p[1] + 0.07, isl.p[2]] });
    batch.mesh(new THREE.TorusGeometry(isl.R * 1.03, 0.03, 6, 96), M.cyanGlow, { p: [isl.p[0], isl.p[1] + 0.12, isl.p[2]], r: [Math.PI / 2, 0, 0] });
  });
  const Y0 = 0.14;

  // ------------------------------------------------ main island: Great Hall
  batch.mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.35, 48), M.white, { p: [0, Y0 + 0.17, 0] });
  batch.mesh(new THREE.TorusGeometry(1.24, 0.03, 6, 96), M.goldGlow, { p: [0, Y0 + 0.36, 0], r: [Math.PI / 2, 0, 0] });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 24, 0, TAU, 0, Math.PI / 2), M.glass);
  dome.position.y = Y0 + 0.35;
  dome.renderOrder = 2;
  root.add(dome);
  // dome ribs
  for (let i = 0; i < 8; i++) batch.mesh(new THREE.TorusGeometry(1.16, 0.014, 5, 32, Math.PI / 2), M.gold, { p: [0, Y0 + 0.35, 0], r: [0, (i / 8) * TAU, 0], s: [1, 1, 1] });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), M.goldGlow);
  core.position.y = Y0 + 0.85;
  core.add(glowSprite(glowTex, C.gold, 2.4, 0.7));
  root.add(core);

  // spire with rings and a light beam
  const sx = 1.85, sz = -0.9;
  [[0.28, 0.34, 1.2], [0.22, 0.27, 1.1], [0.15, 0.2, 1.0]].forEach(([t, b, h], i) => {
    const y = Y0 + [0, 1.2, 2.3][i];
    batch.mesh(new THREE.CylinderGeometry(t, b, h, 12), i === 1 ? M.windows : M.white, { p: [sx, y + h / 2, sz] });
    batch.mesh(new THREE.TorusGeometry(b + 0.1, 0.022, 6, 48), M.cyanGlow, { p: [sx, y + h, sz], r: [Math.PI / 2, 0, 0] });
  });
  batch.mesh(new THREE.ConeGeometry(0.15, 0.6, 12), M.gold, { p: [sx, Y0 + 3.6, sz] });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), M.goldGlow);
  beacon.position.set(sx, Y0 + 3.95, sz);
  beacon.add(glowSprite(glowTex, C.gold, 1.4, 0.8));
  root.add(beacon);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.22, 7, 16, 1, true), additive(C.gold, 0.16, { side: THREE.DoubleSide }));
  beam.position.set(sx, Y0 + 7.5, sz);
  root.add(beam);
  const spireRings = new THREE.Group();
  spireRings.position.set(sx, Y0 + 2.9, sz);
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.22, 0.012, 6, 96), additive(i ? C.violet : C.cyan, 0.8));
    ring.rotation.x = Math.PI / 2 + (i ? 0.3 : -0.2);
    spireRings.add(ring);
  }
  root.add(spireRings);

  // twisting glass tower
  const tx = -1.7, tz = -1.2;
  for (let i = 0; i < 14; i++) {
    const y = Y0 + 0.1 + i * 0.2;
    batch.mesh(new THREE.BoxGeometry(0.62, 0.17, 0.62), i % 3 === 2 ? M.white : M.windows, { p: [tx, y + 0.085, tz], r: [0, deg(i * 6.5), 0] });
  }
  batch.mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), M.gold, { p: [tx, Y0 + 2.95, tz], r: [0, deg(14 * 6.5), 0] });
  const towerGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.9, 4, 1, true), M.glass);
  towerGlass.position.set(tx, Y0 + 1.55, tz);
  towerGlass.rotation.y = deg(45 + 45);
  root.add(towerGlass);

  // library terraces
  const lx = -0.6, lz = 1.9;
  [[0.95, 0.25], [0.72, 0.25], [0.5, 0.25]].forEach(([rad, h], i) => {
    const y = Y0 + i * 0.25;
    batch.mesh(new THREE.CylinderGeometry(rad, rad, h, 32, 1, false, 0, Math.PI), i === 1 ? M.windows : M.white, { p: [lx, y + h / 2, lz], r: [0, Math.PI, 0] });
    batch.mesh(new THREE.TorusGeometry(rad, 0.015, 5, 48, Math.PI), M.goldGlow, { p: [lx, y + h, lz], r: [Math.PI / 2, 0, 0] });
  });
  // classroom blocks
  [[1.5, 1.3, 0.9, 0.6, 0.7], [2.3, 0.3, 0.6, 0.9, 0.6], [0.6, -2.1, 0.8, 0.5, 0.6]].forEach(([x, z, w, h, d]) => {
    batch.mesh(new THREE.BoxGeometry(w, h, d), M.windows, { p: [x, Y0 + h / 2, z], r: [0, Math.atan2(x, z), 0] });
    batch.mesh(new THREE.BoxGeometry(w + 0.08, 0.05, d + 0.08), M.white, { p: [x, Y0 + h + 0.025, z], r: [0, Math.atan2(x, z), 0] });
  });

  // ------------------------------------------------ satellites
  const [s1, s2, s3] = ISLANDS.slice(1).map((i) => new THREE.Vector3(...i.p));
  // science lab (glass cube + dish)
  batch.mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), M.windows, { p: [s1.x, s1.y + Y0 + 0.35, s1.z] });
  const labGlass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 1.05), M.glass);
  labGlass.position.set(s1.x, s1.y + Y0 + 0.42, s1.z);
  root.add(labGlass);
  batch.mesh(new THREE.SphereGeometry(0.35, 20, 10, 0, TAU, 0, Math.PI / 2), M.white, { p: [s1.x + 0.6, s1.y + Y0, s1.z - 0.5], r: [deg(-30), 0, deg(20)] });
  // observatory
  batch.mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.45, 24), M.white, { p: [s2.x, s2.y + Y0 + 0.22, s2.z] });
  batch.mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, TAU, 0, Math.PI / 2), M.gold, { p: [s2.x, s2.y + Y0 + 0.45, s2.z] });
  batch.mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 10), M.white, { p: [s2.x + 0.2, s2.y + Y0 + 0.9, s2.z], r: [0, 0, deg(-40)] });
  // learning garden: glowing tree-like crystals
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, rr = 0.6;
    batch.mesh(new THREE.ConeGeometry(0.16, 0.6 + (i % 2) * 0.3, 6), i % 2 ? M.cyanGlow : M.violetGlow, { p: [s3.x + Math.cos(a) * rr, s3.y + Y0 + 0.35, s3.z + Math.sin(a) * rr] });
  }
  batch.mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 24), M.windows, { p: [s3.x, s3.y + Y0 + 0.25, s3.z] });

  batch.build(root);

  // ------------------------------------------------ bridges (solid deck + flowing light)
  const pulses = [];
  const bridge = (a, b, color) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += 0.9;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.045, 6, false), M.white));
    const pm = pulseMat(color, 0.25 + r() * 0.15, r(), 0.18, 10);
    pulses.push(pm);
    const glowT = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.07, 6, false), pm);
    root.add(glowT);
  };
  const main = new THREE.Vector3(0, Y0, 0);
  const edge = (to, R) => main.clone().add(to.clone().sub(main).setY(0).setLength(R));
  bridge(edge(s1, 3.1), s1.clone().add(new THREE.Vector3(0, Y0, 0)).add(s1.clone().negate().setY(0).setLength(1.4)), C.cyan);
  bridge(edge(s2, 3.1), s2.clone().add(new THREE.Vector3(0, Y0, 0)).add(s2.clone().negate().setY(0).setLength(1.3)), C.gold);
  bridge(edge(s3, 3.1), s3.clone().add(new THREE.Vector3(0, Y0, 0)).add(s3.clone().negate().setY(0).setLength(1.25)), C.violet);

  // ------------------------------------------------ holograms
  const atom = new THREE.Group();
  atom.position.set(0, Y0 + 2.6, 0);
  const orbitMats = [];
  for (let i = 0; i < 3; i++) {
    const m = additive(i === 1 ? C.gold : C.cyan, 0.75);
    orbitMats.push(m);
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.015, 6, 128), m);
    o.scale.set(1, 0.38, 1);
    o.rotation.set(0, 0, (i / 3) * Math.PI);
    atom.add(o);
  }
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.cyanGlow);
  nucleus.add(glowSprite(glowTex, C.cyan, 1.6, 0.7));
  atom.add(nucleus);
  const electrons = [0, 1, 2].map((i) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.goldGlow);
    e.add(glowSprite(glowTex, C.gold, 0.6, 0.8));
    atom.add(e);
    return e;
  });
  root.add(atom);
  const holoBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.16, 1.2, 24, 1, true), additive(C.cyan, 0.1, { side: THREE.DoubleSide }));
  holoBeam.position.set(0, Y0 + 1.75, 0);
  root.add(holoBeam);

  // learning symbols circling the campus
  const symMat = new THREE.MeshPhysicalMaterial({ color: '#bfefff', emissive: C.cyan, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.9 });
  const symbols = ['book', 'atom', 'cap', 'bulb', 'star', 'pencil'].map((k, i) => {
    const s = buildSymbol(k, symMat, M.goldGlow);
    s.scale.setScalar(1.3);
    s.add(glowSprite(glowTex, C.cyan, 1, 0.3));
    root.add(s);
    return { s, a: (i / 6) * TAU, rad: 4.2 + (i % 2) * 0.8, y: 1.2 + (i % 3) * 0.7 };
  });

  // underside: halo rings and energy falling from the edges
  const halo = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.02, 6, 160), additive(C.sky, 0.45));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -2.2;
  root.add(halo);
  const falls = new THREE.Points(flowGeometry(Math.round(220 * q.campus)), flowMaterial({ mode: 'fall', color: C.cyan, color2: C.gold, size: 1.4, speed: 0.08, height: 5, radius: 3.15 }));
  falls.frustumCulled = false;
  root.add(falls);
  const glow = glowSprite(glowTex, C.sky, 16, 0.12);
  glow.position.y = 0.5;
  root.add(glow);

  return {
    group: root,
    prMats: [falls.material],
    update(u, dt, reduced, focus) {
      for (const m of pulses) { m.uniforms.uTime.value = u; m.uniforms.uBoost.value = 0.7 + focus * 0.6; }
      falls.material.uniforms.uTime.value = u;
      M.windows.emissiveIntensity = 1.0 + focus * 0.5;
      if (reduced) return;
      atom.rotation.y += dt * 0.35;
      atom.rotation.x = Math.sin(u * 0.3) * 0.25;
      electrons.forEach((e, i) => {
        const a = u * (1.4 + i * 0.3) + i * 2;
        const v = new THREE.Vector3(Math.cos(a) * 0.95, Math.sin(a) * 0.95 * 0.38, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), (i / 3) * Math.PI);
        e.position.copy(v);
      });
      core.rotation.y += dt * 0.5;
      spireRings.rotation.y += dt * 0.6;
      halo.rotation.z += dt * 0.08;
      root.position.y = root.userData.baseY + Math.sin(u * 0.35) * 0.18;
      for (const o of symbols) {
        const a = o.a + u * 0.09;
        o.s.position.set(Math.cos(a) * o.rad, o.y + Math.sin(u * 0.7 + o.a) * 0.2, Math.sin(a) * o.rad);
        o.s.rotation.y += dt * 0.5;
      }
    },
  };
}
