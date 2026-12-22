/**
 * The Golden Quill's trail through the learning realm: as the mascot flies from the gateway past the
 * four learning planets and back, it writes a continuous ribbon of golden light behind it.
 *
 * The ribbon is laid along the mascot's own flight path (the realm path of universe.js) and is
 * parameterised exactly like it, so its written end is always where the mascot is. It is drawn up to
 * the journey's progress: scrolling on writes it further, scrolling back un-writes it, at the same
 * paced speed as everything else (no timeline or ScrollTrigger of its own).
 *
 *   ribbon  a hot golden core and a soft outer glow; energy flows along it towards the head, and it
 *           is brightest near the head, settling to a calm glow behind
 *   head    the nib of the quill: a soft golden light with a few twinkling sparks around the mascot
 *
 * update(u, dt, { p, op, head, reduced }) - p: written length (0..1 along the path), op: overall
 * opacity, head: brightness of the nib (0..1).
 */
import * as THREE from 'three';
import { mulberry32, glowSprite, starMaterial } from './fx.js';

/** Samples the source curve uniformly in its own parameter (not arc length), so uv.x = path parameter. */
class ParamCurve extends THREE.Curve {
  constructor(src) { super(); this.src = src; }
  getPoint(t, out = new THREE.Vector3()) { return this.src.getPoint(t, out); }
  getPointAt(t, out) { return this.getPoint(t, out); }
  getTangentAt(t, out) { return this.getTangent(t, out); }
}

const trailMaterial = (gain, hot) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 }, uP: { value: 0 }, uOp: { value: 0 }, uGain: { value: gain }, uHot: { value: hot },
    uGold: { value: new THREE.Color('#ffb83d') }, uPale: { value: new THREE.Color('#fff1c9') }, uNear: { value: new THREE.Vector2(2.5, 9.0) },
  },
  vertexShader: /* glsl */ `
    varying float vT; varying float vZ; varying vec3 vN; varying vec3 vV;
    void main(){
      vT = uv.x;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vZ = -mv.z; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uP, uOp, uGain, uHot; uniform vec3 uGold, uPale; uniform vec2 uNear;
    varying float vT; varying float vZ; varying vec3 vN; varying vec3 vV;
    void main(){
      float age = uP - vT;                                   // 0 at the nib, growing behind it
      if (age < 0.0) discard;                                // not written yet
      float written = smoothstep(0.0, 0.0025, age);          // a soft nib, not a hard cut
      float nearHead = exp(-age * 22.0);
      float tail = mix(0.2, 1.0, exp(-age * 9.0));           // calmer further behind
      float flow = 0.72 + 0.28 * sin(vT * 340.0 - uTime * 5.0); // energy flowing towards the nib
      float edge = pow(abs(dot(vN, vV)), 1.5);               // soft tube edge
      float a = written * tail * flow * edge * uOp * uGain * smoothstep(uNear.x, uNear.y, vZ);
      vec3 c = mix(uGold, uPale, clamp(nearHead * 0.8 + uHot, 0.0, 1.0)) * (1.0 + 0.7 * nearHead);
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export function createQuillTrail({ glowTex, q }) {
  const low = q.tier === 'low';
  const group = new THREE.Group();
  group.name = 'quill-trail';
  group.visible = false;

  const core = trailMaterial(0.8, 0.4);
  const glow = trailMaterial(0.2, 0);
  const meshes = [new THREE.Mesh(undefined, core), new THREE.Mesh(undefined, glow)];
  meshes.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 8 + i; group.add(m); });

  // the nib: a soft golden light and twinkling sparks around the mascot
  const head = new THREE.Group();
  const nibGlow = glowSprite(glowTex, new THREE.Color('#ffc04d'), 1.7, 0);
  const nibCore = glowSprite(glowTex, new THREE.Color('#fff4d6'), 0.5, 0);
  head.add(nibGlow, nibCore);
  const rnd = mulberry32(777);
  const n = low ? 20 : 44;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
  const gold = new THREE.Color('#ffc861'), pale = new THREE.Color('#fff3d1');
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(0.18 + rnd() * 0.55);
    pos.set([v.x, v.y, v.z], i * 3);
    const c = rnd() < 0.7 ? gold : pale;
    cl.set([c.r, c.g, c.b], i * 3);
    sz[i] = 0.4 + rnd() * rnd() * 1.2; sd[i] = rnd();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(cl, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const sparkMat = starMaterial({ size: 2.2, attenuate: true, twinkle: 0.9, opacity: 0 });
  const sparks = new THREE.Points(g, sparkMat);
  sparks.frustumCulled = false;
  head.add(sparks);
  group.add(head);

  let curve = null;
  return {
    group,
    prMats: [sparkMat],
    /** (Re)build the ribbon along the mascot's realm path (called whenever that path is rebuilt). */
    setCurve(src) {
      curve = new ParamCurve(src);
      const segs = low ? 360 : 720;
      meshes[0].geometry?.dispose(); meshes[1].geometry?.dispose();
      meshes[0].geometry = new THREE.TubeGeometry(curve, segs, 0.016, low ? 5 : 7, false);
      meshes[1].geometry = new THREE.TubeGeometry(curve, segs, 0.06, low ? 6 : 10, false);
    },
    update(u, dt, { p = 0, op = 1, head: h = 1, reduced = false }) {
      if (!curve || !group.visible) return;
      for (const m of [core, glow]) { m.uniforms.uTime.value = u; m.uniforms.uP.value = p; m.uniforms.uOp.value = op; }
      curve.getPoint(THREE.MathUtils.clamp(p, 0, 1), head.position);
      const k = p > 0.0005 && p < 0.9995 ? op * h : 0;
      nibGlow.material.opacity = 0.55 * k;
      nibCore.material.opacity = 0.75 * k;
      sparkMat.uniforms.uOp.value = k;
      sparkMat.uniforms.uTime.value = u;
      if (!reduced) head.rotation.y += dt * 0.6;
    },
  };
}
