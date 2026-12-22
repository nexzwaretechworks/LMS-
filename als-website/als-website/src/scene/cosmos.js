/**
 * The cosmic environment around the ALS globe, in depth layers:
 *
 *   backdrop    nebula sky baked once into a cube map (also the reflection map), the sun
 *   far         star field, a spiral galaxy, distant planets and moons
 *   middle      ringed gas giants, ice and rocky worlds, nebula clouds, the asteroid belt
 *   near        light trails around the globe, energy dust, drifting rocks
 *   foreground  soft out-of-focus motes that slide past the lens as you scroll
 *
 * Everything is procedural. Counts scale with the quality tier (high / medium / low).
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, skyBakeMaterial, starMaterial, planetMaterial, ringMaterial, atmosphereMaterial, cloudMaterial, pulseMat, pointsMaterial, glowSprite, additive } from './fx.js';

const polar = (angle, r, y) => new THREE.Vector3(Math.cos(deg(angle)) * r, y, Math.sin(deg(angle)) * r);

/** Sun direction: high above, between the Parent and Contact views (warm light from upper left in the hero). */
export const SUN_DIR = polar(150, 1, 0.42).normalize();

export const TIERS = {
  high: { skySize: 1024, stars: [5200, 1600, 260], dust: 2600, asteroids: 520, rocks: 14, galaxy: 5200, clouds: 8, bokeh: 34, trails: 4, campus: 1, bloom: true },
  medium: { skySize: 768, stars: [3200, 1000, 160], dust: 1400, asteroids: 300, rocks: 9, galaxy: 3000, clouds: 6, bokeh: 22, trails: 3, campus: 1, bloom: true },
  low: { skySize: 512, stars: [1800, 520, 90], dust: 650, asteroids: 140, rocks: 5, galaxy: 1500, clouds: 4, bokeh: 12, trails: 2, campus: 0.8, bloom: false },
};

// ---------------------------------------------------------------- backdrop
function bakeSky(renderer, size) {
  const bake = new THREE.Scene();
  const mat = skyBakeMaterial(SUN_DIR);
  bake.add(new THREE.Mesh(new THREE.SphereGeometry(10, 96, 48), mat));
  const rt = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.1, 100, rt);
  const prevTM = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  cam.update(renderer, bake);
  renderer.toneMapping = prevTM;

  // reflection map: the same sky plus a few soft light panels, so metal and glass catch highlights
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  const panel = (color, pos, s, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); envScene.add(m);
  };
  panel(new THREE.Color('#ffd9a8'), SUN_DIR.clone().multiplyScalar(8), 3.5, 2.4);
  panel(C.cyan, polar(300, 8, -1.5), 5, 0.9);
  panel(C.violet, polar(30, 8, 3), 5, 0.8);
  panel(C.light, new THREE.Vector3(0, 8, 0), 6, 0.35);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
  envScene.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== mat) o.material.dispose(); });
  bake.traverse((o) => o.geometry?.dispose());
  mat.dispose();
  return { background: rt.texture, env, rt };
}

// ---------------------------------------------------------------- stars
function starLayer(n, rMin, rMax, { size, attenuate, twinkle, flatY = 0.85, seed }) {
  const r = mulberry32(seed);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
  const palette = [new THREE.Color('#cfe3ff'), new THREE.Color('#ffffff'), new THREE.Color('#9fd0ff'), new THREE.Color('#ffe2b0'), new THREE.Color('#c9b8ff')];
  for (let i = 0; i < n; i++) {
    const rad = rMin + r() * (rMax - rMin), th = r() * TAU, ph = Math.acos(2 * r() - 1);
    pos.set([rad * Math.sin(ph) * Math.cos(th), rad * Math.cos(ph) * flatY, rad * Math.sin(ph) * Math.sin(th)], i * 3);
    const c = palette[Math.floor(r() * r() * palette.length)];
    const b = 0.55 + r() * 0.6;
    col.set([c.r * b, c.g * b, c.b * b], i * 3);
    sz[i] = 0.5 + Math.pow(r(), 6) * 2.4;
    sd[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const p = new THREE.Points(g, starMaterial({ size, attenuate, twinkle }));
  p.frustumCulled = false;
  return p;
}

function buildGalaxy(n, glowTex) {
  const r = mulberry32(77);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
  const inner = new THREE.Color('#ffe7c2'), outer = new THREE.Color('#7fb2ff'), pink = new THREE.Color('#c7a6ff');
  for (let i = 0; i < n; i++) {
    const arm = i % 2, t = Math.pow(r(), 0.7);
    const a = t * 7.5 + arm * Math.PI + (r() - 0.5) * 0.6 * (1 - t * 0.5);
    const rad = 0.4 + t * 9;
    const spread = (r() - 0.5) * (1.4 - t) * 1.2;
    pos.set([Math.cos(a) * rad + spread, (r() - 0.5) * 0.5 * (1 - t), Math.sin(a) * rad + spread], i * 3);
    const c = inner.clone().lerp(r() > 0.85 ? pink : outer, t);
    const b = 0.5 + r() * 0.5;
    col.set([c.r * b, c.g * b, c.b * b], i * 3);
    sz[i] = 0.5 + r() * 0.9;
    sd[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const grp = new THREE.Group();
  const pts = new THREE.Points(g, starMaterial({ size: 1.6, twinkle: 0.15 }));
  grp.add(pts);
  grp.add(glowSprite(glowTex, new THREE.Color('#ffd9a8'), 9, 0.75));
  grp.add(glowSprite(glowTex, new THREE.Color('#6f8dff'), 24, 0.22));
  return { group: grp, mat: pts.material };
}

// ---------------------------------------------------------------- planets
function buildPlanet(def, glowTex) {
  const grp = new THREE.Group();
  grp.position.copy(def.pos);
  const mat = planetMaterial({ ...def.surface, sun: SUN_DIR });
  const body = new THREE.Mesh(new THREE.SphereGeometry(def.R, def.seg || 64, (def.seg || 64) / 2), mat);
  body.rotation.z = def.tilt || 0;
  grp.add(body);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(def.R * 1.06, 48, 24), atmosphereMaterial(def.surface.rim, 2.6, (def.atmo ?? 1.1) * 0.8, 1.06));
  grp.add(atmo);
  let ring = null;
  if (def.ring) {
    const geo = new THREE.RingGeometry(def.R * def.ring.inner, def.R * def.ring.outer, 160, 1);
    // RingGeometry uv is planar; give uv.x = normalised radius for the band shader
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const rr = Math.hypot(p.getX(i), p.getY(i));
      uv.setXY(i, (rr - def.R * def.ring.inner) / (def.R * (def.ring.outer - def.ring.inner)), 0);
    }
    ring = new THREE.Mesh(geo, ringMaterial({ a: def.ring.a, b: def.ring.b, sun: SUN_DIR, planetPos: def.pos, planetR: def.R }));
    ring.rotation.set(deg(def.ring.tiltX), 0, deg(def.ring.tiltZ));
    grp.add(ring);
  }
  if (def.glow) grp.add(glowSprite(glowTex, def.surface.rim, def.R * 3.4, def.glow));
  const moons = (def.moons || []).map((m, i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(deg(m.incl || 8), 0, deg(m.node || 0));
    const mm = new THREE.Mesh(new THREE.SphereGeometry(m.R, 32, 16), planetMaterial({ type: 1, a: m.a, b: m.b, c: m.c || C.light, rim: m.rim || C.sky, seed: 3 + i * 5, sun: SUN_DIR }));
    mm.position.set(m.dist, 0, 0);
    pivot.add(mm);
    if (m.glow) mm.add(glowSprite(glowTex, m.rim || C.sky, m.R * 4, m.glow));
    grp.add(pivot);
    return { pivot, speed: m.speed, phase: m.phase || i * 2 };
  });
  moons.forEach((m) => (m.pivot.rotation.y = m.phase));
  return { group: grp, body, mat, ring, moons, spin: def.spin ?? 0.01 };
}

const PLANETS = [
  // hero backdrop: a large violet gas giant low on the right
  { pos: polar(300, 78, -13), R: 15, tilt: 0.25, spin: 0.006, glow: 0.18,
    surface: { type: 0, a: new THREE.Color('#251d63'), b: new THREE.Color('#4a3ab0'), c: new THREE.Color('#8ea6f0'), rim: new THREE.Color('#7a6bff'), seed: 4, bands: 17, haze: 0.28, hazeColor: new THREE.Color('#0b1430') },
    moons: [{ R: 1.3, dist: 22, speed: 0.02, a: new THREE.Color('#5f6f8f'), b: new THREE.Color('#c8d6ee'), rim: C.cyan, glow: 0.35, incl: 6, phase: 2.2 }] },
  // features backdrop: the golden ringed giant
  { pos: polar(-15, 92, -2), R: 12, tilt: -0.18, spin: 0.008, glow: 0.2,
    surface: { type: 0, a: new THREE.Color('#8a5a2e'), b: new THREE.Color('#d2a05e'), c: new THREE.Color('#f0d9ad'), rim: new THREE.Color('#ffc266'), seed: 9, bands: 19, haze: 0.18, hazeColor: new THREE.Color('#14182e') },
    ring: { inner: 1.35, outer: 2.35, tiltX: 62, tiltZ: 28, a: new THREE.Color('#c79a5e'), b: new THREE.Color('#f5dcae') },
    moons: [{ R: 1.1, dist: 34, speed: 0.025, a: new THREE.Color('#6b5a48'), b: new THREE.Color('#e9d6b5'), rim: C.gold, glow: 0.3, incl: 12 }] },
  // student backdrop: an ocean-ice world with clouds and a moon
  { pos: polar(198, 50, 7), R: 3.6, tilt: 0.4, spin: 0.03, glow: 0.3,
    surface: { type: 2, a: new THREE.Color('#0c3d7a'), b: new THREE.Color('#2a8fb8'), c: new THREE.Color('#e8f6ff'), rim: new THREE.Color('#4fd8ff'), seed: 2 },
    moons: [{ R: 0.55, dist: 6.5, speed: 0.12, a: new THREE.Color('#4d5d78'), b: new THREE.Color('#d9e4f5'), rim: C.cyan, glow: 0.4, incl: 18 }] },
  // teacher backdrop: a cool rocky world
  { pos: polar(252, 44, 10), R: 2.6, tilt: 0.1, spin: 0.02, glow: 0.25,
    surface: { type: 1, a: new THREE.Color('#1d2a55'), b: new THREE.Color('#6d7fc2'), c: new THREE.Color('#c7b8ff'), rim: new THREE.Color('#8f7bff'), seed: 7 } },
  // parent backdrop: a small warm amber planet
  { pos: polar(322, 46, -5), R: 2.4, tilt: 0.3, spin: 0.025, glow: 0.32,
    surface: { type: 0, a: new THREE.Color('#6b3510'), b: new THREE.Color('#f0a040'), c: new THREE.Color('#ffe3a8'), rim: new THREE.Color('#ffb547'), seed: 13, bands: 8 } },
  // distant bodies
  { pos: polar(120, 120, 30), R: 3.2, seg: 40, spin: 0.01, glow: 0.2, atmo: 0.8,
    surface: { type: 1, a: new THREE.Color('#283a5c'), b: new THREE.Color('#8fa6c8'), c: C.light, rim: C.sky, seed: 21, haze: 0.25, hazeColor: new THREE.Color('#0b1a33') } },
  { pos: polar(70, 130, -22), R: 4.5, seg: 40, spin: 0.01, glow: 0.15, atmo: 0.8,
    surface: { type: 2, a: new THREE.Color('#132a66'), b: new THREE.Color('#3a63b0'), c: new THREE.Color('#cfe0ff'), rim: C.sky, seed: 5, haze: 0.3, hazeColor: new THREE.Color('#0b1a33') } },
  { pos: polar(175, 110, -18), R: 2.2, seg: 32, spin: 0.01, glow: 0.3, atmo: 0.9,
    surface: { type: 0, a: new THREE.Color('#3d2a7a'), b: new THREE.Color('#a48cff'), c: new THREE.Color('#ffd7a0'), rim: C.violet, seed: 31, bands: 7, haze: 0.2, hazeColor: new THREE.Color('#0b1a33') } },
];

// ---------------------------------------------------------------- asteroids
function rockGeometry(seed, detail = 1) {
  const r = mulberry32(seed);
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const k = [r() * 3, r() * 3, r() * 3];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + k[0]) * Math.sin(v.y * 2.7 + k[1]) * Math.sin(v.z * 3.3 + k[2]);
    v.multiplyScalar(0.78 + n * 0.22 + r() * 0.08);
    v.y *= 0.75;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function buildBelt(n, seed) {
  const r = mulberry32(seed);
  const geo = rockGeometry(5, 1);
  const mat = new THREE.MeshStandardMaterial({ color: '#4a5a72', roughness: 0.88, metalness: 0.12, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rad = 31 + (r() + r() + r()) / 3 * 12;
    p.set(Math.cos(a) * rad, (r() - 0.5) * 3.2 * (1 + (rad - 37) * 0.05), Math.sin(a) * rad);
    e.set(r() * TAU, r() * TAU, r() * TAU); q.setFromEuler(e);
    const sc = 0.06 + Math.pow(r(), 3) * 0.55;
    s.set(sc * (0.8 + r() * 0.5), sc, sc * (0.8 + r() * 0.5));
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    tint.setHSL(0.6 + r() * 0.05, 0.12 + r() * 0.1, 0.32 + r() * 0.22);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  const grp = new THREE.Group();
  grp.rotation.set(deg(7), 0, deg(-4));
  grp.add(mesh);
  return { group: grp, mesh };
}

/** Larger individual rocks drifting near the camera paths: foreground depth and parallax. */
function buildRocks(n, glowTex) {
  const r = mulberry32(404);
  const mat = new THREE.MeshStandardMaterial({ color: '#4c5d78', roughness: 0.8, metalness: 0.2, flatShading: true });
  const crystal = new THREE.MeshStandardMaterial({ color: '#7fe3ff', emissive: '#3fd8ff', emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.1 });
  const spots = [
    polar(35, 15.5, -3.4), polar(95, 16, -2.9), polar(160, 15, -3.1), polar(215, 14, -2.6), polar(275, 13, -3.4),
    polar(330, 14.5, -2.8), polar(5, 12.5, -3.8), polar(185, 9.5, -4.2), polar(250, 17, -3.6), polar(300, 9, -4.4), polar(40, 9, -4.4), polar(350, 17, -2.4), polar(125, 18, -3), polar(62, 18, -3.2),
  ];
  const rocks = [];
  for (let i = 0; i < Math.min(n, spots.length); i++) {
    const g = new THREE.Group();
    const s = 0.25 + r() * 0.45;
    const rock = new THREE.Mesh(rockGeometry(100 + i, 1), mat);
    rock.scale.setScalar(s);
    g.add(rock);
    if (i % 2 === 0) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.35, 0), crystal);
      c.position.set(s * 0.3, s * 0.65, 0); c.scale.y = 1.8;
      g.add(c);
      c.add(glowSprite(glowTex, C.cyan, 2.2, 0.55));
    }
    g.position.copy(spots[i]);
    g.rotation.set(r() * TAU, r() * TAU, r() * TAU);
    rocks.push({ g, spin: new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.5) * 0.4, (r() - 0.5) * 0.3), base: g.position.clone(), ph: r() * TAU });
  }
  return rocks;
}

// ---------------------------------------------------------------- energy and light
function buildDust(n) {
  const r = mulberry32(55);
  const pos = new Float32Array(n * 3), seed = new Float32Array(n), bright = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const rad = 4 + Math.pow(r(), 0.8) * 26, a = r() * TAU;
    pos.set([Math.cos(a) * rad, (r() - 0.5) * 12 * (0.4 + rad / 30), Math.sin(a) * rad], i * 3);
    seed[i] = r(); bright[i] = 0.2 + r() * 0.8;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aBright', new THREE.BufferAttribute(bright, 1));
  const cyan = new THREE.Points(g, pointsMaterial({ size: 0.9, color: new THREE.Color('#8fe6ff'), twinkle: 0.7, opacity: 0.75 }));
  cyan.frustumCulled = false;
  return cyan;
}

/** Long elliptical light trails sweeping around the globe, each with a bright travelling head. */
function buildTrails(n) {
  const defs = [
    { a: 4.6, b: 3.9, tilt: [deg(58), deg(24)], color: C.cyan, speed: 0.07, r: 0.01 },
    { a: 7.2, b: 5.8, tilt: [deg(62), deg(-34)], color: C.gold, speed: -0.05, r: 0.012 },
    { a: 13.5, b: 12.2, tilt: [deg(55), deg(40)], color: C.violet, speed: 0.03, r: 0.016 },
    { a: 20, b: 17, tilt: [deg(50), deg(-48)], color: C.sky, speed: -0.02, r: 0.02 },
  ].slice(0, n);
  const grp = new THREE.Group();
  const mats = [];
  defs.forEach((d, i) => {
    const pts = [];
    for (let k = 0; k <= 200; k++) { const t = (k / 200) * TAU; pts.push(new THREE.Vector3(Math.cos(t) * d.a, Math.sin(t) * d.b, 0)); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const m = pulseMat(d.color, Math.abs(d.speed), i * 0.31, 0.03, 6);
    m.uniforms.uBoost.value = 0.55;
    m.uniforms.uNear.value.set(5, 16); // the big trails pass close to the camera: keep them in the distance
    if (d.speed < 0) m.uniforms.uSpeed.value = d.speed;
    mats.push(m);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, d.r, 5, true), m);
    mesh.rotation.set(d.tilt[0], 0, d.tilt[1]);
    grp.add(mesh);
  });
  return { group: grp, mats };
}

/** Occasional shooting stars streaking across the far sky. */
function buildMeteors(count) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uColor: { value: (i % 2 ? C.gold : C.cyan).clone() } },
      vertexShader: /* glsl */ 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: /* glsl */ `uniform float uA; uniform vec3 uColor; varying vec2 vUv;
        void main(){ float w = exp(-pow((vUv.y-0.5)*7.0, 2.0)); float t = pow(vUv.x, 3.0);
          float a = w * t * uA; gl_FragColor = vec4(mix(uColor, vec3(1.0), t) * a * 2.0, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(14, 0.25, 1);
    m.visible = false;
    list.push({ m, mat, t: -1 - i * 4.5, dur: 1.4, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  }
  return list;
}

/** Big soft motes very close to the lens; they slide across the frame with scroll (foreground parallax). */
function buildBokeh(n, glowTex) {
  const r = mulberry32(909);
  const grp = new THREE.Group();
  const items = [];
  const cols = [C.cyan, C.gold, C.sky, C.violet];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: cols[i % cols.length], transparent: true, opacity: 0.08 + r() * 0.14, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    const base = new THREE.Vector3((r() - 0.5) * 2, (r() - 0.5) * 2, -(1.6 + r() * 3.4));
    s.scale.setScalar(0.08 + r() * 0.22);
    s.renderOrder = 10;
    grp.add(s);
    items.push({ s, base, speed: 0.4 + r() * 1.2, ph: r() * TAU });
  }
  return { group: grp, items };
}

// ---------------------------------------------------------------- build
export function buildCosmos({ renderer, scene, camera, q, glowTex }) {
  const { background, env } = bakeSky(renderer, q.skySize);
  scene.background = background;
  scene.environment = env;
  scene.environmentIntensity = 0.75;

  const prMats = [];
  const timeMats = [];

  // far: stars (three shells at different distances, so they parallax against each other)
  const farStars = starLayer(q.stars[0], 150, 200, { size: 1.6, twinkle: 0.45, seed: 11 });
  const midStars = starLayer(q.stars[1], 60, 110, { size: 2.1, twinkle: 0.6, seed: 12 });
  const nearStars = starLayer(q.stars[2], 24, 46, { size: 1.6, attenuate: true, twinkle: 0.8, seed: 13 });
  [farStars, midStars, nearStars].forEach((s) => { scene.add(s); prMats.push(s.material); timeMats.push(s.material); });

  // the sun: a warm star with a wide halo and an anamorphic streak
  const sun = new THREE.Group();
  sun.position.copy(SUN_DIR).multiplyScalar(185);
  sun.add(glowSprite(glowTex, new THREE.Color('#fff3dc'), 7, 0.5));
  sun.add(glowSprite(glowTex, new THREE.Color('#ffc266'), 34, 0.28));
  sun.add(glowSprite(glowTex, new THREE.Color('#ff9a3d'), 90, 0.16));
  const streak = glowSprite(glowTex, new THREE.Color('#ffd9a8'), 1, 0.35);
  streak.scale.set(60, 1.2, 1);
  streak.material.opacity = 0.18;
  sun.add(streak);
  scene.add(sun);

  const galaxy = buildGalaxy(q.galaxy, glowTex);
  galaxy.group.position.copy(polar(240, 165, 62));
  galaxy.group.lookAt(0, 0, 0);
  galaxy.group.rotateX(deg(62));
  galaxy.group.scale.setScalar(1.6);
  scene.add(galaxy.group);
  prMats.push(galaxy.mat); timeMats.push(galaxy.mat);

  // middle: planets and moons
  const planets = PLANETS.map((d) => buildPlanet(d, glowTex));
  planets.forEach((p) => scene.add(p.group));

  // nebula clouds at several depths in front of the baked sky
  const clouds = [];
  const cloudDefs = [
    [polar(290, 95, 8), 70, C.violet, C.royal, 0.55], [polar(30, 100, 26), 80, C.royal, C.cyan, 0.4],
    [polar(200, 85, -12), 60, C.cyan, C.violet, 0.4], [polar(110, 90, 18), 65, new THREE.Color('#ff9a3d'), C.violet, 0.28],
    [polar(250, 70, 20), 50, C.violet, C.cyan, 0.4], [polar(340, 80, -16), 55, C.gold, C.royal, 0.3],
    [polar(160, 100, 40), 75, C.royal, C.violet, 0.35], [polar(70, 75, -20), 50, C.cyan, C.royal, 0.3],
  ].slice(0, q.clouds);
  cloudDefs.forEach(([pos, size, a, b, op], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMaterial({ a, b, seed: i * 3.7 + 1, opacity: op }));
    m.position.copy(pos); m.scale.setScalar(size);
    m.frustumCulled = false;
    m.renderOrder = -2;
    scene.add(m);
    clouds.push(m.material); timeMats.push(m.material);
  });

  const belt = buildBelt(q.asteroids, 31);
  scene.add(belt.group);
  const rocks = buildRocks(q.rocks, glowTex);
  rocks.forEach((r) => scene.add(r.g));

  // near: light trails and energy dust
  const trails = buildTrails(q.trails);
  scene.add(trails.group);
  timeMats.push(...trails.mats);
  const dust = buildDust(q.dust);
  scene.add(dust);
  prMats.push(dust.material); timeMats.push(dust.material);

  const meteors = buildMeteors(2);
  meteors.forEach((m) => scene.add(m.m));

  // foreground: lens motes, attached to the camera
  const bokeh = buildBokeh(q.bokeh, glowTex);
  camera.add(bokeh.group);

  const mr = mulberry32(2024);
  const tmp = new THREE.Vector3();

  return {
    sunDir: SUN_DIR,
    prMats,
    layers: { farStars, midStars, nearStars, dust, belt: belt.group, bokeh: bokeh.group },
    /** u: seconds; s: smoothed scroll (sections); vel: scroll velocity. */
    update(u, dt, s, vel, reduced) {
      for (const m of timeMats) m.uniforms.uTime.value = u;
      for (const p of planets) {
        p.mat.uniforms.uTime.value = u;
        if (!reduced) {
          p.body.rotation.y += dt * p.spin;
          for (const m of p.moons) m.pivot.rotation.y += dt * m.speed;
        }
      }
      // depth layers turn at different rates with scroll: far ones barely, near ones more (parallax)
      farStars.rotation.y = s * 0.004 + u * 0.001;
      midStars.rotation.y = s * 0.012 + u * 0.002;
      nearStars.rotation.y = s * 0.03 + u * 0.004;
      dust.rotation.y = s * 0.05 + u * 0.01;
      belt.group.rotation.y = s * 0.035 + u * 0.006;
      galaxy.group.rotateOnAxis(tmp.set(0, 1, 0), reduced ? 0 : dt * 0.01);
      trails.group.rotation.y = s * 0.02;
      if (!reduced) {
        for (const r of rocks) {
          r.g.rotation.x += r.spin.x * dt; r.g.rotation.y += r.spin.y * dt; r.g.rotation.z += r.spin.z * dt;
          r.g.position.y = r.base.y + Math.sin(u * 0.4 + r.ph) * 0.25;
        }
        // shooting stars
        for (const m of meteors) {
          m.t += dt;
          if (m.t > m.dur) {
            m.t = -(4 + mr() * 7);
            m.m.visible = false;
          } else if (m.t >= 0) {
            if (!m.m.visible) {
              const a = mr() * TAU;
              m.from.copy(polar(a * 57.3, 120, 20 + mr() * 40));
              m.dir.set(-Math.sin(a), -0.35 - mr() * 0.3, Math.cos(a)).normalize();
              m.m.visible = true;
            }
            const k = m.t / m.dur;
            m.m.position.copy(m.from).addScaledVector(m.dir, k * 70);
            m.m.quaternion.setFromUnitVectors(tmp.set(1, 0, 0), m.dir);
            m.mat.uniforms.uA.value = Math.sin(k * Math.PI);
          }
        }
      }
      // lens motes: drift slowly and slide sideways with scroll; wrap around the frame
      for (const b of bokeh.items) {
        let x = b.base.x - s * 0.35 * b.speed - (reduced ? 0 : u * 0.006 * b.speed);
        x = ((x + 1) % 2 + 2) % 2 - 1;
        const y = b.base.y + Math.sin(u * 0.2 + b.ph) * 0.05 + vel * 0.02 * b.speed;
        const z = b.base.z;
        const half = Math.tan(deg(camera.fov / 2)) * -z;
        b.s.position.set(x * half * camera.aspect * 1.1, y * half, z);
      }
    },
    setMood(cloudBoost) { for (const m of clouds) m.uniforms.uMood.value = cloudBoost; },
    setDetail(level) {
      // adaptive quality: 0 = everything, 1 = fewer particles, 2 = minimum
      const frac = [1, 0.6, 0.35][level];
      [farStars, midStars, dust].forEach((p) => p.geometry.setDrawRange(0, Math.floor(p.geometry.attributes.position.count * frac)));
      bokeh.group.visible = level < 2;
    },
  };
}
