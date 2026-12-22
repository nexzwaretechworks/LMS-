/**
 * ALS Education Universe — the real-time Three.js scene behind the homepage.
 *
 * Built procedurally (no downloaded models or textures). The scene is assembled from:
 *   cosmos.js     nebula sky, star layers, galaxy, planets, moons, asteroids, light trails, dust
 *   gateways.js   the Student, Teacher and Parent portal gateways
 *   campus.js     the floating education campus (lazy-loaded after the first frame)
 *   post.js       bloom + tone mapping (lazy-loaded on tiers that use it)
 * and the ALS globe at the centre, built here.
 *
 * Scroll drives a camera journey: each section has a shot, and the camera swings between
 * them around the globe with a slight bank and lens breathing. Lighting shifts with the section.
 *
 * Exports createUniverse(opts) -> controller.
 */
import * as THREE from 'three';
import { C, TAU, deg, rand, NOISE, pulseMat, pointsMaterial, atmosphereMaterial, glowTexture, glowSprite, additive } from './fx.js';
import { buildCosmos, TIERS, SUN_DIR } from './cosmos.js';
import { GATEWAY_BUILDERS } from './gateways.js';

// ---------------------------------------------------------------- the ALS globe
function globeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNavy: { value: C.navy }, uRoyal: { value: C.royal }, uOrange: { value: C.orange }, uCyan: { value: C.cyan }, uSun: { value: SUN_DIR } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vWN;
      void main(){
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uNavy,uRoyal,uOrange,uCyan,uSun;
      varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vWN;
      ${NOISE}
      void main(){
        vec3 p = normalize(vP);
        float lat = asin(p.y); float lon = atan(p.z, p.x);
        // thin glowing latitude / longitude lines
        float gl = smoothstep(0.012, 0.035, abs(fract(lat * 5.7) - 0.5) - 0.465);
        float gm = smoothstep(0.012, 0.035, abs(fract(lon * 3.82) - 0.5) - 0.465);
        float grid = max(gl, gm);
        float sea = fbm2o(p*2.4 + vec3(0.0, 0.0, uTime*0.01))*0.5+0.5;
        float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float rim = pow(max(1.0 - ndv, 0.0), 2.6);
        float light = smoothstep(-0.25, 0.8, dot(normalize(vWN), normalize(uSun)));
        vec3 col = uNavy * (0.1 + 0.55*light) * (0.7 + 0.6*sea);
        col += uRoyal * (0.05 + grid * (0.35 + 0.35*light) + rim * 0.9);
        col += uCyan * pow(rim, 4.0) * 0.35;
        col += uOrange * pow(rim, 3.0) * 0.22 * light;
        gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function surfacePoint(lat, lon, r) {
  return new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));
}
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.1;

function buildGlobe({ dots, arcs, glowTex }) {
  const R = 2.2;
  const g = new THREE.Group();
  g.name = 'globe';
  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), globeMaterial());
  g.add(body);

  // dotted "knowledge continents"
  const pts = [], seed = [], bright = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < dots; i++) {
    const y = 1 - (i / (dots - 1)) * 2, rr = Math.sqrt(1 - y * y), th = golden * i;
    const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
    const n = fbm(x * 1.6 + 3.1, y * 1.6 + 1.7, z * 1.6 + 0.3);
    const land = n > 0.5;
    if (!land && rand() > 0.12) continue;
    pts.push(x * R * 1.006, y * R * 1.006, z * R * 1.006);
    seed.push(rand());
    bright.push(land ? 0.55 + (n - 0.5) * 1.8 : 0.18);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  pg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  pg.setAttribute('aBright', new THREE.Float32BufferAttribute(bright, 1));
  const dotMat = pointsMaterial({ size: 1.05, color: C.sky, twinkle: 0.25, opacity: 0.65 });
  g.add(new THREE.Points(pg, dotMat));

  g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 32), atmosphereMaterial(C.royal, 2.8, 0.9, 1.12)));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 64, 32), atmosphereMaterial(C.cyan, 5.0, 0.5, 1.035)));
  const halo = glowSprite(glowTex, C.royal, R * 5.2, 0.22);
  halo.renderOrder = -1;
  g.add(halo);

  // learning arcs between surface points
  const arcMats = [];
  const arcGroup = new THREE.Group();
  for (let i = 0; i < arcs; i++) {
    const a = surfacePoint((rand() - 0.5) * 2.4, rand() * TAU, R);
    const b = surfacePoint((rand() - 0.5) * 2.4, rand() * TAU, R);
    if (a.distanceTo(b) < 1.2) continue;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.setLength(R + 0.35 + a.distanceTo(b) * 0.32);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const m = pulseMat(rand() > 0.35 ? C.orange : C.sky, 0.18 + rand() * 0.25, rand(), 0.04);
    m.uniforms.uBoost.value = 0.6;
    arcMats.push(m);
    arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.011, 5, false), m));
  }
  g.add(arcGroup);

  // tilted orbit rings with satellites
  const rings = [];
  [[R * 1.45, deg(72), deg(18), C.sky], [R * 1.75, deg(105), deg(-24), C.orange]].forEach(([rad, rx, rz, col], idx) => {
    const holder = new THREE.Group();
    holder.rotation.set(rx, 0, rz);
    holder.add(new THREE.Mesh(new THREE.TorusGeometry(rad, 0.006, 6, 160), additive(col, 0.55)));
    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: col }));
    sat.add(glowSprite(glowTex, col, 0.55, 0.9));
    holder.add(sat);
    g.add(holder);
    rings.push({ holder, sat, rad, speed: idx ? -0.22 : 0.3, phase: idx * 2 });
  });
  return { group: g, body, dotMat, arcMats, rings, R, halo };
}

// ---------------------------------------------------------------- world layout
// The public portal gateways around the globe, in the order the scroll journey visits them.
// (Only the Student, Teacher and Parent portals are shown on the public site.)
const GATEWAYS = [
  { id: 'student', name: 'Student Portal', angle: 20, r: 10.2, y: 0.5, color: C.cyan },
  { id: 'teacher', name: 'Teacher Portal', angle: 80, r: 10.6, y: 1.5, color: C.violet },
  { id: 'parent', name: 'Parent Connect', angle: 140, r: 10.2, y: -0.8, color: C.gold },
];
const polar = (angle, r, y) => new THREE.Vector3(Math.cos(deg(angle)) * r, y, Math.sin(deg(angle)) * r);
const CAMPUS_ANGLE = 235;
const CAMPUS_POS = polar(CAMPUS_ANGLE, 24, 2.5);

/**
 * Camera shot for each section. `around` = position of the subject;
 * dir/el in degrees (direction from the subject to the camera); dist from subject.
 */
const SHOTS = {
  hero: { around: [0, 0, 0], dir: 110, el: 12, dist: 8.6, kind: 'globe' },
  about: { around: [0, 0, 0], dir: 50, el: -8, dist: 6.6, kind: 'globe' },
  ecosystem: { around: [0, 0, 0], dir: 70, el: 30, dist: 22, kind: 'wide' },
  features: { around: [0, 0.4, 0], dir: 200, el: 9, dist: 15.5, kind: 'wide' },
  how: { around: [CAMPUS_POS.x, CAMPUS_POS.y + 1, CAMPUS_POS.z], dir: CAMPUS_ANGLE + 24, el: 15, dist: 13, kind: 'campus' },
  contact: { around: [0, 0, 0], dir: 350, el: 6, dist: 8.4, kind: 'globe' },
};

/** Lighting mood per section: accent light colour, cloud glow, bloom strength. */
const MOODS = {
  hero: ['#5AB0FF', 1.0, 0.5], about: ['#3FD8FF', 1.05, 0.48], ecosystem: ['#8f7bff', 1.2, 0.55],
  student: ['#3FD8FF', 1.0, 0.6], teacher: ['#8f6bff', 1.1, 0.6], parent: ['#FFC266', 1.0, 0.6],
  features: ['#FFB547', 1.15, 0.5], how: ['#3FD8FF', 1.1, 0.55], contact: ['#FFC266', 1.0, 0.5],
};

/** Sparkle trail the mascot leaves in the 3D world (ring buffer of particles, animated on the GPU). */
function buildTrail(n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n).fill(-99), 1));
  const sd = new Float32Array(n); for (let i = 0; i < n; i++) sd[i] = rand();
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uLife: { value: 1.3 } },
    vertexShader: /* glsl */ `
      attribute float aBirth; attribute float aSeed; uniform float uTime,uPR,uLife; varying float vA; varying float vS;
      void main(){
        float age = uTime - aBirth; float k = clamp(age/uLife, 0.0, 1.0);
        vec3 p = position + vec3(sin(aSeed*40.0)*0.25, -0.35*k - 0.1, cos(aSeed*30.0)*0.25) * k;
        vA = (age < 0.0 || age > uLife) ? 0.0 : (1.0-k)*(1.0-k); vS = aSeed;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_PointSize = uPR * (14.0 / -mv.z) * (0.5 + aSeed) * (1.0 - k*0.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vS;
      void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); if (r>0.5 || vA <= 0.0) discard;
        float a = exp(-r*r*16.0) * vA;
        vec3 c = mix(vec3(1.0,0.76,0.3), vec3(0.4,0.85,1.0), step(0.55, vS));
        gl_FragColor = vec4(c * a * 1.6, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { pts, mat, n, head: 0 };
}

// ---------------------------------------------------------------- main
export function createUniverse({ canvas, mobile = false, tier = mobile ? 'low' : 'high', reducedMotion = false, onHover = () => {}, onPick = () => {} }) {
  const q = { ...TIERS[tier] || TIERS.high, tier };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'low', alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(C.midnight, 1);
  renderer.info.autoReset = false; // counted per frame (the bloom pass renders several times)
  let maxPR = tier === 'high' ? 1.6 : 1.25;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#0a1730', 0.0085);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 320);
  camera.position.set(0, 1.5, 12);
  scene.add(camera);

  // light: warm key from the sun, cool hemisphere, an accent rim that follows the section mood
  const hemi = new THREE.HemisphereLight('#cfe3ff', '#0d1f3a', 0.65);
  scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffd9a8', 2.6);
  key.position.copy(SUN_DIR).multiplyScalar(40);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#5AB0FF', 1.8);
  rim.position.set(-30, 8, -24);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#7b5cff', 0.5);
  fill.position.set(10, -12, 20);
  scene.add(fill);

  const glowTex = glowTexture();
  const cosmos = buildCosmos({ renderer, scene, camera, q, glowTex });
  const prMats = [...cosmos.prMats];

  const globe = buildGlobe({ dots: tier === 'low' ? 2600 : 5200, arcs: tier === 'low' ? 14 : 26, glowTex });
  const globePivot = new THREE.Group();
  globePivot.add(globe.group);
  scene.add(globePivot);
  prMats.push(globe.dotMat);

  const pickables = [];
  const objects = {}; // id -> { group, base:Vector3, hover, ... }
  const register = (id, name, group, extra) => {
    group.traverse((o) => { o.userData.pickId = id; });
    pickables.push(group);
    objects[id] = { id, name, group, base: group.position.clone(), hover: 0, ...extra };
  };
  globe.body.userData.pickId = 'globe';
  pickables.push(globe.body);
  objects.globe = { id: 'globe', name: 'ALS learning network', group: globe.group, base: new THREE.Vector3(), hover: 0 };

  GATEWAYS.forEach((gw, i) => {
    const gate = GATEWAY_BUILDERS[gw.id]({ glowTex, q });
    gate.group.position.copy(polar(gw.angle, gw.r, gw.y));
    gate.group.lookAt(0, gw.y * 0.5, 0);
    gate.group.rotateY(Math.PI); // the designed front (+Z) faces outward, towards the camera
    // arrival shock-wave: fires when the journey (and the mascot) reaches this portal
    const wave = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.32, 96), additive(gw.color, 0, { side: THREE.DoubleSide }));
    gate.group.add(wave);
    scene.add(gate.group);
    prMats.push(...gate.prMats);
    register(gw.id, gw.name, gate.group, { gate, phase: i * 0.9, kind: 'gate', links: [], reveal: 1, active: 0, wave, waveT: 1, armed: true, color: gw.color });
  });

  // connected learning network: globe -> each gateway, plus a ring linking the gateways
  const netMats = [];
  const net = new THREE.Group();
  const link = (a, b, color, lift = 1.2, radius = 0.016, owner = null) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += lift;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const m = pulseMat(color, 0.12 + rand() * 0.12, rand(), 0.12);
    netMats.push(m);
    if (owner) objects[owner].links.push(m);
    net.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, radius, 5, false), m));
  };
  GATEWAYS.forEach((g, i) => {
    const p = polar(g.angle, g.r, g.y);
    link(p.clone().setLength(globe.R * 1.02), p.clone().add(new THREE.Vector3(0, -0.3, 0)), g.color, 2.0, 0.016, g.id);
    const n = GATEWAYS[(i + 1) % GATEWAYS.length];
    link(p, polar(n.angle, n.r, n.y), C.sky, 1.4, 0.009, g.id);
  });
  // the campus joins the network with a long golden link
  link(CAMPUS_POS.clone().setLength(globe.R * 1.02), CAMPUS_POS.clone().add(new THREE.Vector3(0, -1.6, 0)), C.gold, 4, 0.014);
  netMats[netMats.length - 1].uniforms.uBoost.value = 0.45;
  scene.add(net);

  const trail = buildTrail(tier === 'low' ? 90 : 180);
  scene.add(trail.pts);
  prMats.push(trail.mat);

  // ---------------------------------------------------------------- lazy parts: campus, post-processing
  let campus = null, post = null, postWanted = q.bloom;
  const loadExtras = () => {
    import('./campus.js').then(({ buildCampus }) => {
      campus = buildCampus({ glowTex, q });
      campus.group.position.copy(CAMPUS_POS);
      campus.group.userData.baseY = CAMPUS_POS.y;
      campus.group.rotation.y = -deg(CAMPUS_ANGLE) + Math.PI / 2 + deg(200);
      campus.group.scale.setScalar(0.95);
      scene.add(campus.group);
      prMats.push(...campus.prMats);
      register('campus', 'ALS learning campus', campus.group, { kind: 'campus' });
      setPR();
      requestRender();
    }).catch((e) => console.warn('[ALS] campus unavailable', e));
    if (postWanted) {
      import('./post.js').then(({ createPost }) => {
        if (!postWanted) return;
        post = createPost(renderer, scene, camera, { strength: 0.5, radius: 0.32, threshold: 0.92, samples: tier === 'high' ? 4 : 0 });
        resize();
      }).catch((e) => console.warn('[ALS] post-processing unavailable', e));
    }
  };

  // ---------------------------------------------------------------- camera shots
  const shotFor = (id, aspect) => {
    const s = SHOTS[id];
    let subject, dirAngle, dist, el, kind;
    if (s) {
      subject = new THREE.Vector3(...s.around); dirAngle = s.dir; dist = s.dist; el = s.el; kind = s.kind;
    } else if (objects[id]?.kind === 'gate') {
      subject = objects[id].base.clone();
      subject.y -= 0.35; // include the dais in frame
      dirAngle = THREE.MathUtils.radToDeg(Math.atan2(subject.z, subject.x)) - 10;
      dist = 10.2;
      el = 6;
      kind = 'gate';
    } else {
      return shotFor('hero', aspect);
    }
    if (aspect < 0.8) dist *= 1.35; // portrait screens need more room
    const d = deg(dirAngle), e = deg(el);
    const pos = new THREE.Vector3(Math.cos(d) * Math.cos(e), Math.sin(e), Math.sin(d) * Math.cos(e)).multiplyScalar(dist).add(subject);
    return { pos, target: subject, dist, kind };
  };

  let order = ['hero'];
  let sides = ['left'];
  let shots = [];
  let gateIndex = {};
  const rebuildShots = () => {
    const aspect = camera.aspect;
    shots = order.map((id, i) => {
      const s = shotFor(id, aspect);
      // shift the target so the subject sits beside the text panel
      const fwd = s.target.clone().sub(s.pos).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      const half = Math.tan(deg(camera.fov / 2)) * s.dist;
      const side = sides[i] || 'center';
      const t = s.target.clone();
      if (aspect >= 1.05) {
        if (side === 'left') t.addScaledVector(right, -half * aspect * 0.42);
        if (side === 'right') t.addScaledVector(right, half * aspect * 0.42);
      } else {
        t.addScaledVector(up, -half * 0.42); // subject in upper part on portrait
      }
      // where the flying mascot should be for this section (world space)
      const toCam = s.pos.clone().sub(s.target).normalize();
      const edge = side === 'left' ? 1 : side === 'right' ? -1 : 1; // the side away from the text
      const m = s.target.clone();
      if (s.kind === 'gate') m.addScaledVector(camera.up, 2.3).addScaledVector(toCam, 1.6).addScaledVector(right, -1.9 * edge);
      else if (s.kind === 'campus') m.addScaledVector(camera.up, 3.1).addScaledVector(toCam, 2.6).addScaledVector(right, -2.2 * edge);
      else if (s.kind === 'globe') m.addScaledVector(camera.up, globe.R * 1.15).addScaledVector(toCam, globe.R * 1.1).addScaledVector(right, globe.R * 0.95 * edge);
      else m.copy(t).addScaledVector(toCam, s.dist * 0.45).addScaledVector(right, half * 0.55 * edge * (aspect >= 1.05 ? aspect * 0.75 : 0.5)).addScaledVector(up, half * 0.3);
      const mood = MOODS[id] || MOODS.hero;
      return { pos: s.pos, target: t, mascot: m, mood: { color: new THREE.Color(mood[0]), cloud: mood[1], bloom: mood[2] } };
    });
    gateIndex = {};
    order.forEach((id, i) => { if (objects[id]?.gate) gateIndex[id] = i; });
  };
  // orbit-style interpolation around the globe (used for camera and mascot paths)
  const orbitLerp = (out, a, b, e, liftAmt) => {
    const ra = a.length(), rb = b.length();
    tmpA.copy(a).normalize(); tmpB.copy(b).normalize();
    const ang = Math.acos(THREE.MathUtils.clamp(tmpA.dot(tmpB), -1, 1));
    if (ang > 1e-3) {
      const sa = Math.sin(ang);
      out.copy(tmpA).multiplyScalar(Math.sin((1 - e) * ang) / sa).addScaledVector(tmpB, Math.sin(e * ang) / sa);
    } else out.copy(tmpA);
    return out.multiplyScalar(THREE.MathUtils.lerp(ra, rb, e) + Math.sin(e * Math.PI) * Math.min(ang, 1.2) * liftAmt);
  };

  // ---------------------------------------------------------------- state
  let scroll = 0;
  const desiredPos = new THREE.Vector3(), desiredTarget = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const pointer = new THREE.Vector2(0, 0), pointerSmooth = new THREE.Vector2(0, 0);
  let pointerActive = false;
  let hovered = null;
  const raycaster = new THREE.Raycaster();
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
  const mascotWorld = new THREE.Vector3(), mascotNdc = new THREE.Vector3();
  const mascotOut = { x: 0, y: 0, scale: 1, visible: false, globe: { x: 0, y: 0, r: 0 } };
  const globeC = new THREE.Vector3(), globeE = new THREE.Vector3(), camRight = new THREE.Vector3();
  const mood = { color: new THREE.Color('#5AB0FF'), cloud: 1, bloom: 0.85 };
  let sSmooth = 0, sPrev = 0, vel = 0, segE = 0, segTurn = 0;
  const mascotScreen = { x: 0, y: 0, speed: 0, t: -1 };
  let emitAcc = 0;

  const computeDesired = () => {
    if (!shots.length) return;
    const max = shots.length - 1;
    const s = THREE.MathUtils.clamp(reducedMotion ? Math.round(scroll) : scroll, 0, max);
    const i = Math.min(Math.floor(s), max - (max > 0 ? 1 : 0));
    const f = max === 0 ? 0 : s - i;
    const e = f * f * (3 - 2 * f);
    const A = shots[i], B = shots[Math.min(i + 1, max)];
    // orbit-style interpolation so the camera swings around the globe instead of through it
    orbitLerp(desiredPos, A.pos, B.pos, e, 3.5);
    // the mascot uses the raw scroll position (no camera lag), so it leads the camera into the next section
    orbitLerp(mascotWorld, A.mascot, B.mascot, e, 1.6);
    if (desiredPos.length() < globe.R * 2.2) desiredPos.setLength(globe.R * 2.2);
    desiredTarget.lerpVectors(A.target, B.target, e);
    mood.color.copy(A.mood.color).lerp(B.mood.color, e);
    mood.cloud = THREE.MathUtils.lerp(A.mood.cloud, B.mood.cloud, e);
    mood.bloom = THREE.MathUtils.lerp(A.mood.bloom, B.mood.bloom, e);
    segE = e;
    segTurn = Math.sign(tmpC.crossVectors(A.pos, B.pos).y) || 0;
  };

  let W = 1, H = 1;
  const setPR = () => { const pr = renderer.getPixelRatio(); for (const m of prMats) if (m.uniforms?.uPR) m.uniforms.uPR.value = pr; };
  const resize = () => {
    W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
    setPR();
    post?.setSize(W, H, renderer.getPixelRatio());
    rebuildShots();
    computeDesired();
    if (first) { camera.position.copy(desiredPos); lookAt.copy(desiredTarget); }
    requestRender();
  };
  const baseFov = () => (camera.aspect < 0.8 ? 52 : 42);

  // ---------------------------------------------------------------- loop
  let running = true, rafId = 0, last = performance.now(), time = 0, first = true;
  let needsRender = true;
  const requestRender = () => { needsRender = true; if (reducedMotion && running && !rafId) rafId = requestAnimationFrame(frame); };
  // opening shot: the camera glides in from deep space (skipped with reduced motion)
  let intro = reducedMotion ? 1 : 0;
  const introFrom = new THREE.Vector3();

  // adaptive quality: watch frame times and step down if the device struggles
  const quality = { pr: 0, bloom: q.bloom, detail: 0, fps: null };
  let sampleFrames = 0, sampleTime = 0, windows = 0;
  const adapt = (fps) => {
    quality.fps = Math.round(fps);
    if (fps < 45 && renderer.getPixelRatio() > 1) { maxPR = 1; renderer.setPixelRatio(1); quality.pr = 1; resize(); return; }
    if (fps < 34 && post) { post.dispose(); post = null; postWanted = false; quality.bloom = false; return; }
    if (fps < 26 && quality.detail < 2) { quality.detail++; cosmos.setDetail(quality.detail); }
  };

  let extrasQueued = false;
  function frame(now) {
    rafId = 0;
    renderer.info.reset();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!reducedMotion) time += dt;

    computeDesired();
    const k = reducedMotion || first ? 1 : 1 - Math.exp(-dt * 3.2);
    if (first) introFrom.copy(desiredPos).multiplyScalar(2.6).add(tmpA.set(0, 7, 0));
    camera.position.lerp(desiredPos, k);
    lookAt.lerp(desiredTarget, k);
    first = false;

    // scroll velocity (sections per second), smoothed
    const sTarget = reducedMotion ? Math.round(scroll) : scroll;
    sSmooth = reducedMotion ? sTarget : sSmooth + (sTarget - sSmooth) * k;
    vel += ((sSmooth - sPrev) / Math.max(dt, 1e-3) - vel) * Math.min(1, dt * 6);
    sPrev = sSmooth;

    // pointer parallax + intro dolly
    pointerSmooth.lerp(pointer, reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    const right = tmpA.subVectors(lookAt, camera.position).normalize().cross(camera.up).normalize();
    const camPos = tmpB.copy(camera.position).addScaledVector(right, pointerSmooth.x * 0.35).addScaledVector(camera.up, pointerSmooth.y * 0.25);
    if (intro < 1) {
      intro = Math.min(1, intro + dt / 3.4);
      const ie = 1 - Math.pow(1 - intro, 3);
      camPos.lerpVectors(introFrom, camPos, ie);
    }
    const savedPos = camera.position.clone();
    camera.position.copy(camPos);
    camera.lookAt(lookAt);
    // cinematic bank into the turn and lens breathing while travelling between sections
    if (!reducedMotion) {
      const travel = Math.sin(segE * Math.PI);
      camera.rotateZ(-segTurn * travel * 0.045 + (1 - intro) * 0.08);
      const fov = baseFov() + travel * 5 + (1 - intro) * 10;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }

    // section mood: accent light, cloud glow, bloom
    rim.color.lerp(mood.color, reducedMotion ? 1 : Math.min(1, dt * 3));
    fill.color.copy(rim.color).lerp(C.violet, 0.5);
    hemi.color.copy(C.light).lerp(mood.color, 0.25);
    cosmos.setMood(mood.cloud);
    if (post) post.bloom.strength = mood.bloom;

    // animate world
    const u = time;
    if (!reducedMotion) {
      globe.group.rotation.y += dt * 0.06;
      globePivot.rotation.x = THREE.MathUtils.lerp(globePivot.rotation.x, pointerSmooth.y * 0.12, 0.05);
      globePivot.rotation.z = THREE.MathUtils.lerp(globePivot.rotation.z, -pointerSmooth.x * 0.08, 0.05);
      globe.rings.forEach((r) => {
        const a = time * r.speed + r.phase;
        r.sat.position.set(Math.cos(a) * r.rad, Math.sin(a) * r.rad, 0);
      });
    }
    globe.body.material.uniforms.uTime.value = u;
    globe.dotMat.uniforms.uTime.value = u;
    globe.arcMats.forEach((m) => (m.uniforms.uTime.value = u));
    netMats.forEach((m) => (m.uniforms.uTime.value = u));
    cosmos.update(u, dt, sSmooth, vel, reducedMotion);

    // journey progress: portals rise into view one by one; the current one is highlighted
    for (const o of Object.values(objects)) {
      if (o.kind !== 'gate') continue;
      const target = hovered === o.id ? 1 : 0;
      o.hover += (target - o.hover) * (reducedMotion ? 1 : Math.min(1, dt * 8));
      const gi = gateIndex[o.id];
      const rv = gi === undefined ? 1 : THREE.MathUtils.clamp(sSmooth - (gi - 1.2), 0, 1);
      o.reveal = rv * rv * (3 - 2 * rv);
      o.active = gi === undefined ? 0 : THREE.MathUtils.clamp(1 - Math.abs(sSmooth - gi) * 1.6, 0, 1);
      const hi = Math.max(o.hover, o.active);
      const bob = reducedMotion ? 0 : Math.sin(u * 0.8 + o.phase) * 0.12;
      o.group.position.y = o.base.y + bob + (1 - o.reveal) * -1.4;
      o.group.scale.setScalar((0.35 + 0.65 * o.reveal) * (1 + hi * 0.05));
      o.gate.update(u, dt, { reveal: o.reveal, hi, active: o.active, reduced: reducedMotion });
      for (const m of o.links) m.uniforms.uBoost.value = 0.25 + 0.75 * o.reveal + o.active * 0.8;
      // arrival wave
      if (o.active > 0.9 && o.armed && !reducedMotion) { o.armed = false; o.waveT = 0; }
      if (o.active < 0.4) o.armed = true;
      if (o.waveT < 1) {
        o.waveT = Math.min(1, o.waveT + dt / 1.4);
        o.wave.scale.setScalar(1 + o.waveT * 1.8);
        o.wave.material.opacity = (1 - o.waveT) * 0.9;
      } else o.wave.material.opacity = 0;
    }
    if (campus) {
      const ci = order.indexOf('how');
      const focus = ci < 0 ? 0 : THREE.MathUtils.clamp(1 - Math.abs(sSmooth - ci), 0, 1);
      campus.update(u, dt, reducedMotion, focus);
    }

    // the mascot's sparkle trail, placed in the world at the depth of its flight path
    trail.mat.uniforms.uTime.value = u;
    if (!reducedMotion && mascotScreen.t > 0 && now - mascotScreen.t < 200 && mascotScreen.speed > 70 && mascotNdc.z < 1) {
      emitAcc += dt * Math.min(70, mascotScreen.speed * 0.12);
      const pa = trail.pts.geometry.attributes.position, ba = trail.pts.geometry.attributes.aBirth;
      while (emitAcc >= 1) {
        emitAcc -= 1;
        tmpC.set((mascotScreen.x / W) * 2 - 1, -(mascotScreen.y / H) * 2 + 1, mascotNdc.z).unproject(camera);
        pa.setXYZ(trail.head, tmpC.x, tmpC.y, tmpC.z);
        ba.setX(trail.head, u);
        trail.head = (trail.head + 1) % trail.n;
      }
      pa.needsUpdate = true; ba.needsUpdate = true;
    }

    if (post) post.render(); else renderer.render(scene, camera);

    mascotNdc.copy(mascotWorld).project(camera);
    mascotOut.x = (mascotNdc.x + 1) * 0.5 * W;
    mascotOut.y = (1 - mascotNdc.y) * 0.5 * H;
    mascotOut.visible = mascotNdc.z < 1;
    mascotOut.scale = THREE.MathUtils.clamp(9 / camera.position.distanceTo(mascotWorld), 0.72, 1.18);
    // the planet's disc on screen, so the mascot can keep clear of it
    globe.group.getWorldPosition(globeC);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    globeE.copy(globeC).addScaledVector(camRight, globe.R);
    globeC.project(camera); globeE.project(camera);
    mascotOut.globe.x = (globeC.x + 1) * 0.5 * W;
    mascotOut.globe.y = (1 - globeC.y) * 0.5 * H;
    mascotOut.globe.r = globeC.z < 1 ? Math.abs(globeE.x - globeC.x) * 0.5 * W : 0;
    camera.position.copy(savedPos);
    needsRender = false;

    if (!extrasQueued) {
      extrasQueued = true;
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
      idle(loadExtras, { timeout: 1200 });
    }

    if (!reducedMotion && windows < 5) {
      sampleFrames++; sampleTime += dt;
      if (sampleTime > 2.5) { windows++; adapt(sampleFrames / sampleTime); sampleFrames = 0; sampleTime = 0; }
    }

    if (running && (!reducedMotion || needsRender)) rafId = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- picking
  const pick = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, true).find((h) => h.object.userData.pickId && h.object.visible && h.object.isMesh && !(h.object.material && h.object.material.blending === THREE.AdditiveBlending));
    return hit ? hit.object.userData.pickId : null;
  };

  const api = {
    setOrder(ids, panelSides) { order = ids; sides = panelSides; rebuildShots(); requestRender(); },
    setScroll(s) { scroll = s; requestRender(); },
    setPointer(x, y, clientX, clientY, allowPick) {
      pointer.set(reducedMotion ? 0 : x, reducedMotion ? 0 : y);
      pointerActive = true;
      const id = allowPick ? pick(clientX, clientY) : null;
      if (id !== hovered) {
        hovered = id;
        onHover(id ? { id, name: objects[id]?.name } : null);
      }
      requestRender();
    },
    /** The flying mascot reports where it is on screen, so the world can answer (sparkle trail). */
    setMascotScreen(x, y, speed) { mascotScreen.x = x; mascotScreen.y = y; mascotScreen.speed = speed; mascotScreen.t = performance.now(); },
    hasTrail: true,
    clearHover() { if (hovered) { hovered = null; onHover(null); requestRender(); } },
    click() { if (hovered) onPick(hovered); return !!hovered; },
    resize,
    pause() { running = false; cancelAnimationFrame(rafId); rafId = 0; },
    resume() { if (running) return; running = true; last = performance.now(); rafId = requestAnimationFrame(frame); },
    dispose() {
      api.pause();
      post?.dispose();
      renderer.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose()); });
    },
    get pointerActive() { return pointerActive; },
    /** Screen position (CSS px) where the flying mascot should be, from the 3D journey. */
    mascot() { return mascotOut; },
    /** Ids of the portal gateways in the scene (read-only, for tests). */
    gateways() { return Object.values(objects).filter((o) => o.gate).map((o) => ({ id: o.id, reveal: +o.reveal.toFixed(2), active: +o.active.toFixed(2) })); },
    /** The scene graph (for the automated visual checks only). */
    get debugScene() { return scene; },
    /** Quality state (read-only, for tests). */
    quality() { return { tier, ...quality, pixelRatio: renderer.getPixelRatio(), post: !!post, campus: !!campus, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  };

  resize();
  rafId = requestAnimationFrame(frame);
  return api;
}
