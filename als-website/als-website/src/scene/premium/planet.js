/**
 * A premium learning planet (built new for the Primary planet first).
 *
 * Closed: one complete blue planet - oceans, continents, clouds, relief and specular water from
 * generated textures (earth-worker.js), an atmosphere, and golden energy ribbons wrapping it.
 *
 * Opening: the planet parts into two thick curved hemispheres; the upper rises and tips back, the
 * lower sinks a little and tips towards the viewer. Inside the upper shell is the sky of the world
 * within; out of the lower shell rises a domed landscape that continues the planet's curve (no flat
 * platform), with the learning world on it. The golden ribbons are one continuous band around the
 * whole planet: as it opens they stretch across the gap at the sides, binding the halves together,
 * and they flow faster while it moves.
 *
 * Returns { group, prMats, mascot, update(u, dt, reduced, focus, open, m3) }.
 */
import * as THREE from 'three';
import { TAU, deg, planetMaterial, atmosphereMaterial, glowSprite } from '../fx.js';
import { SUN_DIR } from '../cosmos.js';
import { OPEN_TILT } from '../journey-timeline.js';
import { createSceneMascot } from './scene-mascot.js';

const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);

/** The halves' poses when fully open (rig space, units of R). */
export const OPEN_POSE = { up: { y: 1.0, z: -0.36, rx: -40 }, lo: { y: -0.18, z: 0.06, rx: 6 } };

// partial spheres get whole-sphere UVs, so one equirectangular map wraps both halves seamlessly
function sphereUV(geo, r) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, 1 - Math.acos(THREE.MathUtils.clamp(p.getY(i) / r, -1, 1)) / Math.PI);
  return geo;
}

function earthTextures(q, done) {
  const sizes = q.tier === 'high' ? [[512, 256], [2048, 1024]] : [[512, 256], [1024, 512]];
  let left = sizes.length, worker;
  try { worker = new Worker(new URL('../earth-worker.js', import.meta.url), { type: 'module' }); } catch (e) { return; }
  worker.onmessage = (ev) => {
    const d = ev.data;
    const t = (arr, srgb) => {
      const x = new THREE.DataTexture(arr, d.w, d.h, THREE.RGBAFormat);
      if (srgb) x.colorSpace = THREE.SRGBColorSpace;
      x.wrapS = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true;
      return x;
    };
    done({ color: t(d.color, true), glow: t(d.glow, true), relief: t(d.relief, false), clouds: t(d.clouds, true) });
    if (--left === 0) worker.terminate();
  };
  worker.onerror = () => worker.terminate();
  worker.postMessage({ sizes, seed: 9 });
}

// ---------------------------------------------------------------- golden energy
const RIBBON_GLSL = /* glsl */`
  uniform mat4 uUp; uniform mat4 uLo; uniform float uR;
  vec3 halves(vec3 p, float k) { return mix((uLo * vec4(p, 1.0)).xyz, (uUp * vec4(p, 1.0)).xyz, k); }
`;
function ribbonMaterial(halo) {
  return new THREE.ShaderMaterial({
    uniforms: { uUp: { value: new THREE.Matrix4() }, uLo: { value: new THREE.Matrix4() }, uR: { value: 1 }, uT: { value: 0 }, uOp: { value: 0 }, uI: { value: 1 }, uSurge: { value: 0 }, uHalo: { value: halo ? 1 : 0 }, uOpen: { value: 0 } },
    vertexShader: RIBBON_GLSL + /* glsl */`
      attribute float aK; attribute vec2 aUV;
      uniform float uOpen;
      varying vec2 vUV; varying float vBridge;
      void main() {
        vUV = aUV;
        vBridge = uOpen * (1.0 - smoothstep(0.04, 0.1, abs(aK)));
        float k = smoothstep(-0.07, 0.07, aK);
        vec3 p = halves(position, k);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp, uI, uSurge, uHalo;
      varying vec2 vUV; varying float vBridge;
      void main() {
        float s = vUV.x, v = vUV.y;            // along (0..1 per turn), across (-1..1)
        float av = abs(v);
        float sp = 1.0 + 2.5 * uSurge;
        float f1 = 0.5 + 0.5 * sin(s * 6.2832 * 9.0 - uT * 2.2 * sp + v * 1.5);
        float f2 = 0.5 + 0.5 * sin(s * 6.2832 * 23.0 - uT * 4.1 * sp);
        float f3 = 0.5 + 0.5 * sin(s * 6.2832 * 3.0 - uT * 0.9 * sp);
        float streak = pow(f1, 4.0) * 0.8 + pow(f2, 8.0) * 0.7 + f3 * 0.35;
        vec3 amber = vec3(1.0, 0.42, 0.06), gold = vec3(1.0, 0.7, 0.22), white = vec3(1.0, 0.86, 0.55);
        float a;
        vec3 c;
        if (uHalo > 0.5) {
          a = exp(-av * av * 3.0) * (0.35 + 0.4 * f3);
          c = mix(amber, gold, 0.4);
        } else {
          float core = exp(-pow(v * 3.2, 2.0));
          float body = smoothstep(1.0, 0.45, av);
          float fil = exp(-pow((av - 0.62) * 14.0, 2.0)) * (0.4 + 0.6 * pow(f2, 2.0));
          a = body * (0.35 + 0.5 * streak) + core * (0.8 + 0.6 * streak) + fil * 0.7;
          c = mix(amber, gold, body) * (0.7 + streak * 0.6) + white * core * (0.3 + 0.6 * streak);
        }
        // where it bridges the gap of the open planet, it thins to a stream of energy
        a *= uOp * mix(1.0, smoothstep(0.55, 0.0, av) * (0.35 + 0.65 * pow(f2, 3.0)), vBridge);
        gl_FragColor = vec4(c * uI * (1.0 + uSurge * 0.6) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
/** A band laid on the sphere: lat(lon) = A cos(lon - lon0) * sign + wobble; its sides cross the equator at lon0 +- 90 deg. */
function ribbonGeometry({ R, r, A, sign, lon0 = 0, width, wob = 0.06, seg = 720 }) {
  const pos = [], uvs = [], ks = [], idx = [];
  const P = (lon) => {
    const lat = sign * A * Math.cos(lon - lon0) + wob * Math.sin(2 * (lon - lon0)) * Math.sin(lon * 3);
    return [Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r, lat];
  };
  for (let i = 0; i <= seg; i++) {
    const lon = (i / seg) * TAU;
    const [x, y, z, lat] = P(lon);
    // across: along the meridian (so the band lies on the sphere)
    const d = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
    const w = width * (0.85 + 0.15 * Math.sin(lon * 5 + sign));
    for (const sd of [-1, 1]) { pos.push(x + d[0] * w * sd / 2, y + d[1] * w * sd / 2, z + d[2] * w * sd / 2); uvs.push(i / seg, sd); ks.push(y / R); }
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(ks, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 3);
  return g;
}
/** Sparks streaming along a ribbon (computed on the GPU from the same band formula). */
function sparks({ R, r, A, sign, lon0 = 0, n, pr }) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([Math.random(), (Math.random() - 0.5) * 2, Math.random(), 0.5 + Math.random()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 3);
  const m = new THREE.ShaderMaterial({
    uniforms: { uUp: { value: new THREE.Matrix4() }, uLo: { value: new THREE.Matrix4() }, uR: { value: R }, uT: { value: 0 }, uOp: { value: 0 }, uSurge: { value: 0 }, uPR: { value: pr }, uRad: { value: r }, uA: { value: A }, uSign: { value: sign }, uLon0: { value: lon0 } },
    vertexShader: RIBBON_GLSL + /* glsl */`
      uniform float uT, uSurge, uPR, uRad, uA, uSign, uLon0;
      attribute vec4 aP;
      varying float vA;
      void main() {
        float s = fract(aP.x + uT * (0.012 + 0.03 * uSurge) * aP.w);
        float lon = s * 6.2832;
        float lat = uSign * uA * cos(lon - uLon0) + 0.06 * sin(2.0 * (lon - uLon0)) * sin(lon * 3.0) + aP.y * 0.05;
        float rr = uRad * (1.0 + 0.02 * aP.y);
        vec3 p = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)) * rr;
        float k = smoothstep(-0.07, 0.07, p.y / uR);
        vec4 mv = modelViewMatrix * vec4(halves(p, k), 1.0);
        gl_Position = projectionMatrix * mv;
        vA = 0.5 + 0.5 * sin(uT * 6.0 + aP.z * 40.0);
        gl_PointSize = (1.5 + 2.5 * aP.z) * uPR * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOp;
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = exp(-dot(c, c) * 18.0) * uOp * (0.4 + 0.6 * vA);
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.45) * 1.6 * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return { pts, m };
}

// ---------------------------------------------------------------- the sky inside the upper shell
function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main() { vP = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp;
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n(p) * a; p *= 2.03; a *= 0.5; } return s; }
      void main() {
        float y = clamp(vP.y, 0.0, 1.0);
        vec3 zen = vec3(0.03, 0.09, 0.3), mid = vec3(0.1, 0.28, 0.6), hor = vec3(0.22, 0.42, 0.7);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.35, y));
        c = mix(c, zen, smoothstep(0.35, 1.0, y));
        // soft clouds drifting round the sky
        float lon = atan(vP.x, vP.z);
        vec2 uv = vP.xz / (0.35 + y) * 2.4 + vec2(uT * 0.004, 0.0); // seamless (no longitude wrap)
        float cl = smoothstep(0.52, 0.78, fbm(uv * 1.6));
        c = mix(c, vec3(0.85, 0.9, 0.97), cl * 0.55 * (1.0 - smoothstep(0.55, 0.9, y)));
        // a warm glow near the horizon, and faint stars high up
        c += vec3(1.0, 0.7, 0.35) * 0.12 * (1.0 - smoothstep(0.0, 0.18, y));
        float st = step(0.9965, h(floor(vec2(lon * 120.0, y * 60.0))));
        c += vec3(st) * smoothstep(0.55, 0.95, y) * 0.8;
        // concave shading: the wall seen at a grazing angle falls into shade, so the shell reads as a hollow dome
        float facing = abs(dot(normalize(vN), normalize(vV)));
        c *= mix(0.35, 1.0, smoothstep(0.05, 0.7, facing)) * mix(0.7, 1.0, smoothstep(0.0, 0.3, y));
        gl_FragColor = vec4(c * uOp * 0.8, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
}

// ---------------------------------------------------------------- the planet
export function premiumPlanet(def, rim, { glowTex, q }, buildWorld) {
  const R = def.R;
  const g = new THREE.Group();
  g.position.fromArray(def.pos);
  const toCam = new THREE.Vector3(def.view[0], 0, def.view[2]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, toCam).normalize();
  const rig = new THREE.Group();
  rig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, toCam));
  rig.rotateX(deg(OPEN_TILT));
  g.add(rig);

  // surface: the procedural globe until the generated maps arrive, then a physical surface
  const shaderSurf = planetMaterial({ type: 2, a: col('#06215e'), b: col('#13a89c'), c: col('#9fe4ff'), seed: 9, haze: 0.03, hazeColor: col('#0a2a5a'), rim, sun: SUN_DIR });
  shaderSurf.uniforms.uGrid.value = 0.15; shaderSurf.uniforms.uCoast.value = 0.7;
  const cloudM = new THREE.MeshStandardMaterial({ color: '#e4eef8', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  const T = 0.94; // inner radius of the shell
  const goldM = new THREE.MeshPhysicalMaterial({ color: '#e7b24c', metalness: 1, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.4, emissive: '#3a2406', emissiveIntensity: 0.4 });
  const crustM = new THREE.MeshStandardMaterial({ color: '#1a2140', roughness: 0.6, metalness: 0.3, emissive: '#0e2a66', emissiveIntensity: 0.6 });
  const glowLineM = new THREE.MeshBasicMaterial({ color: col('#7fe3ff'), toneMapped: false, transparent: true, opacity: 0.9 });
  const sky = skyMaterial();

  const half = (s) => {
    const h = new THREE.Group();
    const th0 = s > 0 ? 0 : Math.PI / 2;
    const outer = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(R, 192, 56, 0, TAU, th0, Math.PI / 2), R), shaderSurf);
    const cloud = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(R * 1.012, 128, 32, 0, TAU, th0, Math.PI / 2), R * 1.012), cloudM);
    cloud.renderOrder = 2;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(R * T, 96, 28, 0, TAU, th0, Math.PI / 2), s > 0 ? sky : new THREE.MeshStandardMaterial({ color: '#2a1d14', roughness: 1, side: THREE.BackSide }));
    // the cut face: dark crust with a glowing line, and a polished gold lip on the outside
    const crust = new THREE.Mesh(new THREE.RingGeometry(R * T, R * 0.972, 192, 1), crustM);
    const lip = new THREE.Mesh(new THREE.RingGeometry(R * 0.972, R * 1.002, 192, 1), goldM);
    const line = new THREE.Mesh(new THREE.RingGeometry(R * 0.952, R * 0.957, 192, 1), glowLineM);
    for (const m of [crust, lip, line]) { m.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; m.position.y = s > 0 ? -0.0005 : 0.0005; }
    line.position.y *= 2;
    const bead = new THREE.Mesh(new THREE.TorusGeometry(R * 0.987, R * 0.012, 12, 240), goldM);
    bead.rotation.x = Math.PI / 2;
    h.add(outer, cloud, inner, crust, lip, line, bead);
    return { h, outer, cloud, inner, cut: [crust, lip, line, bead] };
  };
  const U = half(1), L = half(-1);
  rig.add(U.h, L.h);

  earthTextures(q, (t) => {
    const prev = U.outer.material;
    if (prev.isMeshPhysicalMaterial) {
      for (const k of ['map', 'emissiveMap', 'bumpMap']) prev[k].dispose();
      prev.map = t.color; prev.emissiveMap = t.glow; prev.bumpMap = prev.roughnessMap = t.relief;
      if (cloudM.map) cloudM.map.dispose();
      cloudM.map = t.clouds;
      return;
    }
    const surf = new THREE.MeshPhysicalMaterial({ map: t.color, emissive: '#ffffff', emissiveMap: t.glow, emissiveIntensity: 0.55, bumpMap: t.relief, bumpScale: 3, roughnessMap: t.relief, roughness: 1, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.8 });
    U.outer.material = L.outer.material = surf;
    cloudM.map = t.clouds; cloudM.needsUpdate = true;
  });

  // the world inside, on the lower half
  const world = buildWorld({ glowTex, q });
  const worldRoot = new THREE.Group();
  world.group.scale.setScalar(R);
  worldRoot.add(world.group);
  L.h.add(worldRoot);

  // light for the world (on only while open): a warm key that casts the shadows, and sky fill
  const key = new THREE.DirectionalLight('#fff1dc', 0);
  key.position.set(-R * 1.4, R * 2.1, R * 0.9);
  key.castShadow = q.tier !== 'low';
  const sm = q.tier === 'high' ? 4096 : 2048;
  key.shadow.mapSize.set(sm, sm);
  Object.assign(key.shadow.camera, { left: -R * 1.05, right: R * 1.05, top: R * 1.05, bottom: -R * 1.05, near: R * 0.5, far: R * 5 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012 * R; key.shadow.radius = 2;
  key.visible = false;
  L.h.add(key, key.target);
  const fill = new THREE.HemisphereLight('#cfe6ff', '#3f5f2c', 0);
  fill.visible = false;
  g.add(fill);

  // golden energy: two broad counter-crossing bands and a fine filament, plus a soft halo and sparks
  const RIB = [
    { A: deg(36), sign: 1, lon0: 0, width: R * 0.1, r: R * 1.04 },
    { A: deg(36), sign: -1, lon0: 0, width: R * 0.08, r: R * 1.05 },
    { A: deg(24), sign: 1, lon0: deg(18), width: R * 0.028, r: R * 1.065 },
  ];
  const ribMats = [];
  const ribbons = new THREE.Group();
  RIB.forEach((d, i) => {
    const m = ribbonMaterial(false); m.uniforms.uR.value = R; m.uniforms.uI.value = i < 2 ? 0.55 : 0.8;
    const mesh = new THREE.Mesh(ribbonGeometry({ R, ...d }), m);
    mesh.renderOrder = 6; mesh.frustumCulled = false;
    ribbons.add(mesh); ribMats.push(m);
    if (i < 2) {
      const hm = ribbonMaterial(true); hm.uniforms.uR.value = R; hm.uniforms.uI.value = 0.2;
      const hmesh = new THREE.Mesh(ribbonGeometry({ R, ...d, width: d.width * 2.2, r: d.r * 1.002 }), hm);
      hmesh.renderOrder = 5; hmesh.frustumCulled = false;
      ribbons.add(hmesh); ribMats.push(hm);
    }
  });
  const sparkSets = RIB.slice(0, 2).map((d) => sparks({ R, ...d, n: q.tier === 'low' ? 90 : 220, pr: 1 }));
  sparkSets.forEach((s) => ribbons.add(s.pts));
  rig.add(ribbons);
  // the seam at the equator, lit as the planet wakes
  const seam = new THREE.Mesh(new THREE.TorusGeometry(R * 1.003, R * 0.01, 8, 220), new THREE.MeshBasicMaterial({ color: col('#ffd27a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  seam.rotation.x = Math.PI / 2;
  rig.add(seam);

  const atmo = atmosphereMaterial(rim, 2.4, 1.05, 1.07);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 64, 32), atmo);
  g.add(atmoMesh);
  const halo = glowSprite(glowTex, rim, R * 3.3, 0.2);
  g.add(halo);

  const mascot = createSceneMascot();
  g.add(mascot.group);
  const mLocal = new THREE.Vector3(), inv = new THREE.Matrix4();
  let spin = 0.6, lastOpen = 0, surge = 0;
  const upM = new THREE.Matrix4(), loM = new THREE.Matrix4();
  const prMats = sparkSets.map((s) => s.m);
  return {
    group: g, prMats, mascot,
    update(u, dt, reduced, focus, open) {
      if (!reduced) spin += dt * 0.03 * (1 - sstep(0, 0.25, open));
      shaderSurf.uniforms.uSpin.value = spin; shaderSurf.uniforms.uTime.value = u;
      U.outer.rotation.y = L.outer.rotation.y = -spin;
      U.cloud.rotation.y = L.cloud.rotation.y = -spin * 1.2 - (reduced ? 0 : u * 0.003);
      const e = ease(open), lift = sstep(0, 0.3, open);
      const P = OPEN_POSE;
      U.h.position.set(0, R * P.up.y * e, R * P.up.z * e); U.h.rotation.x = deg(P.up.rx) * e;
      L.h.position.set(0, R * P.lo.y * e, R * P.lo.z * e); L.h.rotation.x = deg(P.lo.rx) * e;
      U.h.updateMatrix(); L.h.updateMatrix();
      upM.copy(U.h.matrix); loM.copy(L.h.matrix);
      const show = open > 0.002;
      U.inner.visible = L.inner.visible = worldRoot.visible = show;
      for (const m of [...U.cut, ...L.cut]) m.visible = show;
      sky.uniforms.uT.value = u;
      cloudM.opacity = cloudM.map ? 0.38 * (1 - 0.4 * lift) : 0;
      shaderSurf.uniforms.uGlow.value = focus * 0.12 * (1 - lift) + 0.03;
      const seamV = sstep(0.3, 0.9, focus) * (1 - sstep(0.06, 0.3, open));
      seam.material.opacity = seamV; seam.visible = seamV > 0.01;
      shaderSurf.uniforms.uSeam.value = 0;
      // the world and its light
      if (show) world.update(u, dt, reduced, open);
      key.visible = fill.visible = show;
      key.intensity = 1.5 * sstep(0.05, 0.5, open);
      fill.intensity = 0.5 * sstep(0.05, 0.5, open);
      glowLineM.opacity = 0.9 * sstep(0, 0.3, open);
      // energy: flows faster while the planet is opening or closing
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.2) - surge) * Math.min(1, dt * 4);
      const k = Math.max(sstep(0.05, 0.6, focus), open);
      ribbons.visible = k > 0.01;
      for (const m of ribMats) { m.uniforms.uUp.value.copy(upM); m.uniforms.uLo.value.copy(loM); m.uniforms.uT.value = reduced ? 0 : u; m.uniforms.uOp.value = k; m.uniforms.uSurge.value = reduced ? 0 : surge; m.uniforms.uOpen.value = e; }
      for (const s of sparkSets) { s.m.uniforms.uUp.value.copy(upM); s.m.uniforms.uLo.value.copy(loM); s.m.uniforms.uT.value = reduced ? 0 : u; s.m.uniforms.uOp.value = k; s.m.uniforms.uSurge.value = reduced ? 0 : surge; }
      atmo.uniforms.uStr.value = (0.55 + focus * 0.2) * (1 - 0.8 * lift);
      halo.material.opacity = (0.12 + focus * 0.08) * (1 - 0.6 * lift);
    },
    /** m3: { show, pos (world), scale (planet radii), opacity, toCam (world) } */
    updateMascot(dt, m3) {
      if (!m3 || !m3.show) { mascot.update(dt, { show: false }); return; }
      g.updateWorldMatrix(true, false);
      mLocal.copy(m3.pos).applyMatrix4(inv.copy(g.matrixWorld).invert());
      mascot.update(dt, { show: true, pos: mLocal, scale: m3.scale * R, toCam: m3.toCam, opacity: m3.opacity });
    },
  };
}
