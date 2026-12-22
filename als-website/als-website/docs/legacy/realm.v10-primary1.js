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
import { premiumPlanet } from './premium/planet.js';
import { buildPrimaryCampus } from './premium/primary-campus.js';

const rnd = mulberry32(5151);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);

/**
 * Golden energy ribbons for one half of a learning planet: a broad ribbon of flowing gold light
 * and a fine one, laid along the sphere's surface (they follow its curve), with small gold
 * sparks. Each half carries its own pair, so they travel with it when the planet opens.
 */
function goldRibbons(R, q, side, { glow = false } = {}) {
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
  // premium: a soft amber glow under the main ribbon (layered light)
  let glowMat = null;
  if (glow) {
    glowMat = ribbonMaterial({ color: col('#ffb347'), repeat: 3 });
    glowMat.blending = THREE.AdditiveBlending;
    const ribG = new THREE.Mesh(strip(deg(side > 0 ? 30 : 24), deg(12), 2, 1.6, R * 0.52, side > 0 ? 0 : 2.4, R * 1.04), glowMat);
    ribG.renderOrder = 5;
    group.add(ribG);
  }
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
      if (glowMat) { glowMat.map.offset.x = main.map.offset.x; glowMat.opacity = Math.min(1, k * (0.16 + 0.24 * surge)); }
      fine.opacity = Math.min(1, k * (0.85 + 0.5 * surge));
      ptsMat.uniforms.uTime.value = u;
      ptsMat.uniforms.uOp.value = k;
    },
  };
}

// SphereGeometry gives a partial sphere UVs relative to its own theta range: give the two halves
// whole-sphere UVs so one equirectangular map wraps both and lines up across the seam.
function sphereUV(geo, r) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, 1 - Math.acos(THREE.MathUtils.clamp(p.getY(i) / r, -1, 1)) / Math.PI);
  uv.needsUpdate = true;
  return geo;
}

// the inside of a premium shell: dark navy panels with a fine hexagonal circuit of cyan and gold light
function circuitTexture() {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0a1838'); gr.addColorStop(1, '#06102a');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = 26, hx = r * Math.sqrt(3);
  g.lineWidth = 2;
  for (let row = -1; row * r * 1.5 < H + r; row++) {
    for (let c = -1; c * hx < W + hx; c++) {
      const cx = c * hx + (row % 2 ? hx / 2 : 0), cy = row * r * 1.5;
      g.strokeStyle = 'rgba(70,170,255,0.28)';
      g.beginPath();
      for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      const v = rnd();
      if (v < 0.12) { g.fillStyle = 'rgba(63,216,255,0.16)'; g.fill(); }
      if (v > 0.93) { g.fillStyle = 'rgba(255,196,90,0.85)'; g.beginPath(); g.arc(cx, cy, 3.2, 0, TAU); g.fill(); }
    }
  }
  // a few gold circuit traces
  g.strokeStyle = 'rgba(255,190,80,0.55)'; g.lineWidth = 2.5;
  for (let i = 0; i < 26; i++) {
    let x = rnd() * W, y = rnd() * H;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { if (k % 2) x += (rnd() - 0.5) * 220; else y += (rnd() - 0.5) * 120; g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = 'rgba(255,214,130,0.9)'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 2);
  t.anisotropy = 4;
  return t;
}

// the premium planet surface, painted in a worker: colour, glow, relief / roughness and clouds
function earthTextures(q, done) {
  const sizes = q.tier === 'high' ? [[512, 256], [2048, 1024]] : [[512, 256], [1024, 512]];
  let left = sizes.length;
  let worker;
  try { worker = new Worker(new URL('./earth-worker.js', import.meta.url), { type: 'module' }); } catch (e) { return; }
  worker.onmessage = (ev) => {
    const d = ev.data;
    const tex = (arr, srgb) => {
      const t = new THREE.DataTexture(arr, d.w, d.h, THREE.RGBAFormat);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    };
    done({ color: tex(d.color, true), glow: tex(d.glow, true), relief: tex(d.relief, false), clouds: tex(d.clouds, true) });
    if (--left === 0) worker.terminate();
  };
  worker.onerror = () => worker.terminate();
  worker.postMessage({ sizes, seed: 9 });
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
  const premium = index === 0; // the premium design (Primary first; the others follow once it is approved)
  const T = premium ? 0.92 : 0.955; // inner radius of the shell, as a fraction of R
  let circuit = null;
  if (premium) {
    circuit = circuitTexture();
    shellIn.map = circuit; shellIn.emissiveMap = circuit;
    shellIn.color.set('#9fb4e0'); shellIn.emissive.set('#ffffff'); shellIn.emissiveIntensity = 0.75;
    shellIn.metalness = 0.4; shellIn.roughness = 0.5;
    edgeM.color.set('#e0a84a'); edgeM.metalness = 0.9; edgeM.roughness = 0.26; edgeM.emissive.set('#7a4a12'); edgeM.emissiveIntensity = 0.42; edgeM.roughness = 0.34;
  }

  const cloudM = premium ? new THREE.MeshStandardMaterial({ color: '#d6e4f2', transparent: true, opacity: 0, roughness: 1, depthWrite: false }) : null;
  const sweepM = premium ? new THREE.MeshBasicMaterial({ color: col('#ffe3a0'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }) : null;
  // one spherical shell half: outer surface, inner surface, the cut edge (its thickness) and a gold rim
  const shellHalf = (s) => {
    const h = new THREE.Group();
    const th0 = s > 0 ? 0 : Math.PI / 2;
    const outer = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(R, premium ? 160 : 96, premium ? 48 : 32, 0, TAU, th0, Math.PI / 2), R), mat);
    h.add(outer);
    let cloud = null, sweep = null;
    if (premium) {
      cloud = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(R * 1.014, 96, 28, 0, TAU, th0, Math.PI / 2), R * 1.014), cloudM);
      cloud.renderOrder = 3;
      h.add(cloud);
      // light sweeps: two short arcs of bright gold that run around the cut edge
      sweep = new THREE.Group();
      sweep.rotation.x = Math.PI / 2;
      for (const a of [0, Math.PI]) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(R * 1.004, R * 0.016, 8, 60, 1.1), sweepM);
        arc.rotation.z = a;
        arc.renderOrder = 8;
        sweep.add(arc);
      }
      h.add(sweep);
    }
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
    return { h, inner, edge, outer, cloud, sweep };
  };
  const U = shellHalf(1), L = shellHalf(-1);
  const upper = U.h, lower = L.h;
  rig.add(upper, lower);
  let seam = null, sun = null, surf = null;
  if (premium) {
    earthTextures(q, (t) => {
      if (surf) {
        // the full-size map replaces the quick first one
        for (const k of ['map', 'emissiveMap', 'bumpMap']) surf[k].dispose();
        if (cloudM.map) cloudM.map.dispose();
        surf.map = t.color; surf.emissiveMap = t.glow; surf.bumpMap = surf.roughnessMap = t.relief;
        cloudM.map = t.clouds;
        return;
      }
      surf = new THREE.MeshPhysicalMaterial({
        map: t.color, emissive: '#ffffff', emissiveMap: t.glow, emissiveIntensity: 0.6,
        bumpMap: t.relief, bumpScale: 3, roughnessMap: t.relief, roughness: 1, metalness: 0,
        clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.8,
      });
      U.outer.material = L.outer.material = surf;
      cloudM.map = t.clouds; cloudM.needsUpdate = true;
    });
    // the golden seam at the equator, lit while the planet wakes
    seam = new THREE.Mesh(new THREE.TorusGeometry(R * 1.003, R * 0.011, 8, 200), new THREE.MeshBasicMaterial({ color: col('#ffd27a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    seam.rotation.x = Math.PI / 2;
    seam.renderOrder = 8;
    rig.add(seam);
    // a warm key light that casts the campus shadows (on only while the planet is open)
    sun = new THREE.DirectionalLight('#fff0d8', 0);
    sun.position.set(-R * 1.6, R * 1.9, R * 0.25); // from the side, so the shadows fall where they can be seen
    sun.castShadow = q.tier !== 'low';
    const sz = q.tier === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(sz, sz);
    Object.assign(sun.shadow.camera, { left: -R * 1.1, right: R * 1.1, top: R * 1.1, bottom: -R * 1.1, near: R * 0.5, far: R * 5 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02 * R; sun.shadow.radius = 3;
    sun.visible = false;
    lower.add(sun, sun.target);
  }

  // the lawn: a gently domed platform inside the lower shell, with the campus on it
  const world = WORLD_BUILDERS[index]({ glowTex, q });
  // (a world with its own sculpted ground, like the premium Primary world, needs no lawn platform)
  const platform = new THREE.Group();
  if (!world.ownGround) {
    const lawnGeo = new THREE.RingGeometry(0.0001, R * T, 120, 18);
    const lp = lawnGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i), y = lp.getY(i), rr2 = (x * x + y * y) / (R * T * R * T);
      lp.setZ(i, world.dome * R * 0.94 * (1 - rr2));
    }
    lawnGeo.computeVertexNormals();
    const lawn = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ map: world.floorTex, emissive: '#ffffff', emissiveMap: world.floorTex, emissiveIntensity: 0.42, roughness: 0.9 }));
    lawn.rotation.x = -Math.PI / 2;
    platform.add(lawn);
    lower.add(platform);
  }
  const campus = new THREE.Group();
  world.group.scale.setScalar(R * (world.ownGround ? 0.9 : 0.94));
  campus.add(world.group);
  const warm = glowSprite(glowTex, col('#ffcf7a'), R * 2.4, 0);
  warm.position.y = R * 0.3;
  campus.add(warm);
  lower.add(campus);

  const rU = goldRibbons(R, q, 1, { glow: premium }), rL = goldRibbons(R, q, -1, { glow: premium });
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
      const seamV = sstep(0.3, 0.9, focus) * (1 - sstep(0.1, 0.4, open));
      mat.uniforms.uSeam.value = seamV;
      if (premium) {
        // the physical surface turns with the globe; the clouds drift a little faster
        U.outer.rotation.y = L.outer.rotation.y = -spin;
        U.cloud.rotation.y = L.cloud.rotation.y = -spin * 1.25 - u * (reduced ? 0 : 0.004);
        cloudM.opacity = cloudM.map ? 0.6 * (1 - 0.5 * lift) : 0;
        seam.material.opacity = seamV;
        seam.visible = seamV > 0.01;
        if (!reduced) circuit.offset.x = u * 0.004;
      }
      upper.position.set(0, R * 0.98 * e, -R * 0.34 * e);
      upper.rotation.x = -deg(26) * e;
      lower.position.set(0, -R * 0.28 * e, R * 0.14 * e);
      lower.rotation.x = deg(5) * e;
      const show = open > 0.002;
      U.inner.visible = U.edge.visible = L.inner.visible = L.edge.visible = campus.visible = platform.visible = show;
      if (premium) {
        sun.visible = show;
        sun.intensity = 1.35 * sstep(0.05, 0.5, open);
        const sw = show ? (0.25 + 0.75 * surge) * sstep(0, 0.2, open) : 0;
        sweepM.opacity = Math.min(1, sw);
        U.sweep.visible = L.sweep.visible = sw > 0.01;
        if (!reduced) { U.sweep.rotation.z += dt * 1.6; L.sweep.rotation.z -= dt * 1.6; }
      }
      if (show) {
        warm.material.opacity = 0.3 * sstep(0.1, 0.6, open);
        world.update(u, dt, reduced, open);
      }
      goldRimM.color.setRGB(1, 0.82, 0.48).multiplyScalar(premium ? 0.62 + 0.18 * lift : 0.7 + 0.6 * lift);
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
// Primary uses the premium planet (premium/planet.js + premium/primary-campus.js); the others the
// earlier design until the premium Primary is approved
const PLANETS = [0, 1, 2, 3].map((i) => (i === 0
  ? (def, ctx) => premiumPlanet(def, RIMS[i], ctx, buildPrimaryCampus)
  : (def, ctx) => learningPlanet(def, RIMS[i], ctx, i)));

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
    update(u, dt, reduced, focus, open = [0, 0, 0, 0], m3 = null) {
      for (const p of planets) if (p.updateMascot) p.updateMascot(dt, m3);
      gate.update(u, dt, { reveal: 1, hi: 0.45, active: 1, reduced });
      for (const m of starMats) m.uniforms.uTime.value = u;
      for (const m of clouds) m.uniforms.uTime.value = u;
      for (const m of routeMats) m.uniforms.uTime.value = u;
      // while one planet is open, the others step out of view so it stands alone
      const openI = open.findIndex((v) => v > 0.02);
      planets.forEach((p, i) => {
        p.group.visible = openI < 0 || openI === i;
        p.update(u, dt, reduced, focus[i] || 0, open[i] || 0);
      });
    },
  };
}
