/**
 * Shared effects for the four premium learning worlds: the energy waves that wrap each world
 * (gold, with a per-world tint), holograms, glowing lines, energy floors, motes and the rig
 * that turns a world towards its camera.
 *
 * Sizes are in world radii (R) unless noted.
 */
import * as THREE from 'three';
import { deg } from '../fx.js';
import { OPEN_TILT } from '../journey-timeline.js';

export const ease = (t) => t * t * (3 - 2 * t);
export const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
export const lerp = THREE.MathUtils.lerp;
export const col = (h) => new THREE.Color(h);

/** The world's root (at its position) and its rig: +Z towards the camera's view, leaning by OPEN_TILT. */
export function worldRig(def) {
  const g = new THREE.Group();
  g.position.fromArray(def.pos);
  const toCam = new THREE.Vector3(def.view[0], 0, def.view[2]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, toCam).normalize();
  const rig = new THREE.Group();
  rig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, toCam));
  rig.rotateX(deg(OPEN_TILT));
  g.add(rig);
  return { g, rig };
}

// ---------------------------------------------------------------- energy waves
// A closed wave round the world: an ellipse whose height rolls in travelling waves, twisting as
// it flows. Computed on the GPU, so it breathes with the opening.
const WAVE_GLSL = /* glsl */`
  uniform vec4 uA; // rx, rz, y0, tilt
  uniform vec4 uB; // amp, waves, phase, width
  uniform vec3 uC; // centre
  uniform vec2 uGrow; // growth of rx, rz when open
  uniform float uT, uOpen;
  vec3 wavePos(float th, float side) {
    float rx = uA.x * (1.0 + uGrow.x * uOpen), rz = uA.y * (1.0 + uGrow.y * uOpen);
    float y = uA.z + uA.w * (1.0 + 0.4 * uOpen) * cos(th) + uB.x * (0.7 + 0.5 * uOpen) * sin(uB.y * th + uB.z + uT * 0.45);
    vec3 p = uC + vec3(rx * sin(th), y, rz * cos(th));
    vec3 radial = normalize(vec3(sin(th), 0.0, cos(th)));
    float tw = 0.9 + 0.6 * sin(2.0 * th + uB.z + uT * 0.3);
    vec3 across = normalize(vec3(0.0, cos(tw), 0.0) + radial * sin(tw));
    return p + across * side * uB.w * 0.5 * (0.75 + 0.25 * sin(3.0 * th + uB.z));
  }
`;
const waveUniforms = () => ({
  uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector3() }, uGrow: { value: new THREE.Vector2(0.08, 1.25) },
  uT: { value: 0 }, uOpen: { value: 0 }, uOp: { value: 0 }, uSurge: { value: 0 },
});
function waveMaterial(halo, tint) {
  return new THREE.ShaderMaterial({
    uniforms: { ...waveUniforms(), uI: { value: 1 }, uHalo: { value: halo ? 1 : 0 }, uCa: { value: tint.a.clone() }, uCb: { value: tint.b.clone() }, uCw: { value: tint.w.clone() } },
    vertexShader: WAVE_GLSL + /* glsl */`
      attribute vec2 aUV;
      varying vec2 vUV;
      void main() { vUV = aUV; gl_Position = projectionMatrix * modelViewMatrix * vec4(wavePos(aUV.x * 6.2831853, aUV.y), 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp, uI, uSurge, uHalo;
      uniform vec3 uCa, uCb, uCw;
      varying vec2 vUV;
      void main() {
        float s = vUV.x, v = vUV.y, av = abs(v);
        float sp = 1.0 + 2.5 * uSurge;
        float f1 = 0.5 + 0.5 * sin(s * 6.2832 * 7.0 - uT * 2.0 * sp + v * 1.5);
        float f2 = 0.5 + 0.5 * sin(s * 6.2832 * 19.0 - uT * 3.6 * sp);
        float f3 = 0.5 + 0.5 * sin(s * 6.2832 * 2.0 - uT * 0.8 * sp);
        float streak = pow(f1, 4.0) * 0.8 + pow(f2, 8.0) * 0.7 + f3 * 0.4;
        float a; vec3 c;
        if (uHalo > 0.5) { a = exp(-av * av * 3.0) * (0.3 + 0.45 * f3); c = mix(uCa, uCb, 0.45); }
        else {
          float core = exp(-pow(v * 3.4, 2.0));
          float body = smoothstep(1.0, 0.4, av);
          float fil = exp(-pow((av - 0.62) * 14.0, 2.0)) * (0.4 + 0.6 * pow(f2, 2.0));
          a = body * (0.3 + 0.5 * streak) + core * (0.7 + 0.6 * streak) + fil * 0.7;
          c = mix(uCa, uCb, body) * (0.75 + streak * 0.6) + uCw * core * (0.25 + 0.5 * streak);
        }
        a *= uOp;
        gl_FragColor = vec4(c * uI * (1.0 + uSurge * 0.7) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
function waveGeometry(seg) {
  const uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { uv.push(i / seg, -1, i / seg, 1); if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((seg + 1) * 6), 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function waveSparks(n, color) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([Math.random(), (Math.random() - 0.5) * 2, Math.random(), 0.5 + Math.random()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...waveUniforms(), uPR: { value: 1 }, uCol: { value: color.clone() } },
    vertexShader: WAVE_GLSL + /* glsl */`
      uniform float uSurge, uPR;
      attribute vec4 aP;
      varying float vA;
      void main() {
        float s = fract(aP.x + uT * (0.015 + 0.035 * uSurge) * aP.w);
        vec4 mv = modelViewMatrix * vec4(wavePos(s * 6.2831853, aP.y * 1.6), 1.0);
        gl_Position = projectionMatrix * mv;
        vA = 0.5 + 0.5 * sin(uT * 6.0 + aP.z * 40.0);
        gl_PointSize = (1.4 + 2.4 * aP.z) * uPR * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOp; uniform vec3 uCol;
      varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 18.0) * uOp * (0.4 + 0.6 * vA); gl_FragColor = vec4(uCol * 1.5 * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return { pts, m };
}
export const TINTS = {
  gold: { a: new THREE.Color(1.0, 0.45, 0.07), b: new THREE.Color(1.0, 0.72, 0.24), w: new THREE.Color(1.0, 0.88, 0.6), spark: new THREE.Color(1.0, 0.8, 0.42) },
  cyan: { a: new THREE.Color(0.08, 0.55, 1.0), b: new THREE.Color(0.3, 0.9, 1.0), w: new THREE.Color(0.85, 0.97, 1.0), spark: new THREE.Color(0.55, 0.92, 1.0) },
  rose: { a: new THREE.Color(1.0, 0.3, 0.6), b: new THREE.Color(1.0, 0.62, 0.82), w: new THREE.Color(1.0, 0.9, 0.95), spark: new THREE.Color(1.0, 0.72, 0.86) },
  violet: { a: new THREE.Color(0.42, 0.2, 1.0), b: new THREE.Color(0.72, 0.5, 1.0), w: new THREE.Color(0.95, 0.88, 1.0), spark: new THREE.Color(0.8, 0.7, 1.0) },
};
/**
 * Energy waves round a world. defs: [{ a: [rx, rz, y0, tilt], b: [amp, waves, phase, width], i, tint }] (R units).
 * update(u, reduced, opacity, openE, surge, centre)
 */
export function energyWaves(R, q, defs, { grow = [0.08, 1.25] } = {}) {
  const group = new THREE.Group();
  const mats = [], sparkMats = [];
  const geo = waveGeometry(q.tier === 'low' ? 300 : 600);
  const setShape = (m, d, wMul = 1) => {
    m.uniforms.uA.value.set(d.a[0] * R, d.a[1] * R, d.a[2] * R, d.a[3] * R);
    m.uniforms.uB.value.set(d.b[0] * R, d.b[1], d.b[2], d.b[3] * R * wMul);
    m.uniforms.uGrow.value.set(grow[0], grow[1]);
  };
  defs.forEach((d, i) => {
    const tint = TINTS[d.tint || 'gold'];
    for (const halo of i < 2 ? [false, true] : [false]) {
      const m = waveMaterial(halo, tint);
      setShape(m, d, halo ? 2.4 : 1);
      m.uniforms.uI.value = halo ? 0.18 : d.i;
      const mesh = new THREE.Mesh(geo, m);
      mesh.frustumCulled = false; mesh.renderOrder = halo ? 5 : 6;
      group.add(mesh); mats.push(m);
    }
    if (i < 2) {
      const s = waveSparks(q.tier === 'low' ? 80 : 200, tint.spark);
      setShape(s.m, d);
      group.add(s.pts); sparkMats.push(s.m);
    }
  });
  return {
    group, prMats: sparkMats,
    update(u, reduced, op, e, surge, centre) {
      group.visible = op > 0.01;
      for (const m of [...mats, ...sparkMats]) {
        m.uniforms.uT.value = reduced ? 0 : u * 0.72; // a slow, elegant flow m.uniforms.uOp.value = op * (1 - 0.45 * e); m.uniforms.uOpen.value = e; // quieter once the world is open
        m.uniforms.uSurge.value = reduced ? 0 : surge; m.uniforms.uC.value.copy(centre);
      }
    },
  };
}

// ---------------------------------------------------------------- holograms and glow
/** A fresnel hologram: glowing rim, scanlines and a soft flicker (additive). */
export function holoMaterial(color, { opacity = 1, scan = 1, rim = 2.2, fill = 0.12 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: opacity }, uCol: { value: col(color) }, uScan: { value: scan }, uRim: { value: rim }, uFill: { value: fill } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vW = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp, uScan, uRim, uFill; uniform vec3 uCol;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(f, uRim);
        float scan = 0.75 + 0.25 * sin(vW.y * 60.0 - uT * 4.0) * uScan;
        float flick = 0.92 + 0.08 * sin(uT * 13.0 + vW.x * 3.0);
        float a = (uFill + rim * 0.9) * scan * flick * uOp;
        gl_FragColor = vec4(uCol * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
/** Additive glowing colour (for lines, cores and edges); intensity > 1 blooms. */
export const glowMat = (color, intensity = 1.5, opacity = 1) => new THREE.MeshBasicMaterial({
  color: col(color).multiplyScalar(intensity), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});
/** A screen showing a canvas, glowing (for holographic panels). */
export function screenMaterial(tex, color = '#9fe9ff', intensity = 1.2) {
  return new THREE.MeshBasicMaterial({ map: tex, color: col(color).multiplyScalar(intensity), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
}

/** An energy floor: a disc/polygon with an animated grid, rings and radial pulses. */
export function floorMaterial(colorA, colorB, { grid = 18, sides = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 }, uA: { value: col(colorA) }, uB: { value: col(colorB) }, uGrid: { value: grid }, uSides: { value: sides } },
    vertexShader: /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp, uGrid, uSides; uniform vec3 uA, uB;
      varying vec2 vP;
      float line(float v, float w) { float d = abs(fract(v) - 0.5); return smoothstep(0.5 - w, 0.5, d); }
      void main() {
        float r = length(vP);
        float g = max(line(vP.x * uGrid, 0.035), line(vP.y * uGrid, 0.035));
        float rings = line(r * uGrid * 0.5 - uT * 0.25, 0.02);
        float pulse = exp(-pow(fract(r * 1.2 - uT * 0.18) - 0.5, 2.0) * 60.0);
        float edge = smoothstep(0.86, 0.995, r);
        vec3 c = uA * (0.55 + 0.45 * (1.0 - r)) + uB * (g * 0.2 + rings * 0.28 + pulse * 0.28 + edge * 0.9);
        float a = (0.85 - 0.25 * r + edge * 0.4) * uOp * (1.0 - smoothstep(0.995, 1.0, r));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
}

/** Floating motes in a cylinder (radius, height), drifting upwards. */
export function motes(n, radius, height, color, size = 1.4) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius; a.set([Math.cos(ang) * r, Math.random(), Math.sin(ang) * r, Math.random()], i * 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 0 }, uH: { value: height }, uPR: { value: 1 }, uCol: { value: col(color) }, uSize: { value: size } },
    vertexShader: /* glsl */`
      uniform float uT, uH, uPR, uSize; attribute vec4 aP; varying float vA;
      void main() {
        float s = fract(aP.y + uT * (0.02 + 0.04 * aP.w));
        vec3 p = vec3(aP.x + sin(uT * 0.5 + aP.w * 30.0) * 0.06 * uH, s * uH, aP.z + cos(uT * 0.4 + aP.w * 20.0) * 0.06 * uH);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = sin(s * 3.14159);
        gl_PointSize = (0.8 + 2.0 * aP.w) * uSize * uPR * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOp; uniform vec3 uCol; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 16.0) * uOp * vA; gl_FragColor = vec4(uCol * 1.4 * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return { pts, m };
}

/** Rise-in helper: items appear in order (when 0..1) as `k` goes 0..1, growing from the floor with a little overshoot. */
export function riser() {
  const items = [];
  return {
    add(obj, when, lift = 0.1) { obj.userData.base = obj.position.clone(); obj.userData.s0 = obj.scale.clone(); items.push({ obj, when, lift }); return obj; },
    update(k, reduced) {
      for (const it of items) {
        const t = reduced ? (k > 0.5 ? 1 : 0) : sstep(it.when * 0.7, it.when * 0.7 + 0.3, k);
        const o = it.obj;
        o.visible = t > 0.01;
        if (!o.visible) continue;
        o.position.copy(o.userData.base); o.position.y -= (1 - t) * it.lift;
        const b = Math.max(0.02, t) * (1 + 0.12 * Math.sin(Math.PI * t) * (1 - t));
        o.scale.copy(o.userData.s0).multiplyScalar(b);
      }
    },
  };
}

/** Ease for the open state, shared by all worlds. */
export const openEase = (open) => ease(sstep(0.0, 0.7, open));
