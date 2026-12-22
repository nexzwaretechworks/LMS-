/**
 * ALS Education Universe — the real-time Three.js scene behind the homepage.
 *
 * Everything is built procedurally (no downloaded models or textures), so the
 * whole scene is a few KB of code plus Three.js. Optional Spline/Blender assets
 * can replace individual objects later: see README, "Spline and Blender".
 *
 * Exports createUniverse(opts) -> controller.
 */
import * as THREE from 'three';

const C = {
  navy: new THREE.Color('#17324D'),
  royal: new THREE.Color('#1265B5'),
  orange: new THREE.Color('#F59A23'),
  white: new THREE.Color('#FFFFFF'),
  light: new THREE.Color('#EAF4FF'),
  sky: new THREE.Color('#5AB0FF'),
  gold: new THREE.Color('#FFC266'),
};

const TAU = Math.PI * 2;
const deg = (d) => (d * Math.PI) / 180;
const rand = mulberry32(20261214);
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- textures
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function windowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#dfe9f6';
  g.fillRect(0, 0, 64, 128);
  for (let y = 6; y < 124; y += 12) {
    for (let x = 5; x < 60; x += 11) {
      const r = rand();
      g.fillStyle = r > 0.55 ? '#ffd28a' : r > 0.3 ? '#9fd0ff' : '#2a4d70';
      g.fillRect(x, y, 7, 7);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- shaders
const pulseMat = (color, speed = 0.25, offset = 0, base = 0.1) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uSpeed: { value: speed }, uOffset: { value: offset }, uBase: { value: base }, uBoost: { value: 1 } },
    vertexShader: /* glsl */ `varying float vT; void main(){ vT = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uSpeed,uOffset,uBase,uBoost; uniform vec3 uColor; varying float vT;
      void main(){
        float head = fract(uTime*uSpeed + uOffset);
        float d = vT - head; if (d > 0.0) d -= 1.0;
        float p = exp(d * 14.0);
        float a = (uBase + 0.9 * p) * uBoost;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), p*0.6), a);
      }`,
  });

function globeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNavy: { value: C.navy }, uRoyal: { value: C.royal }, uOrange: { value: C.orange } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uNavy,uRoyal,uOrange;
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 p = normalize(vP);
        float lat = asin(p.y); float lon = atan(p.z, p.x);
        float gl = smoothstep(0.035, 0.0, abs(fract(lat * 5.7) - 0.5) - 0.465);
        float gm = smoothstep(0.035, 0.0, abs(fract(lon * 3.82) - 0.5) - 0.465);
        float grid = max(gl, gm) * 0.35;
        float rim = pow(1.0 - max(dot(vN, vV), 0.0), 2.6);
        float light = 0.35 + 0.65 * max(dot(vN, normalize(vec3(0.6,0.5,0.6))), 0.0);
        vec3 col = uNavy * (0.55 + 0.45*light);
        col += uRoyal * (grid + rim * 1.25);
        col += uOrange * pow(rim, 3.0) * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function atmosphereMaterial(color, power = 3.2, strength = 1.0) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: color.clone() }, uPow: { value: power }, uStr: { value: strength } },
    vertexShader: /* glsl */ `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uPow,uStr; varying vec3 vN;
      void main(){ float i = pow(max(0.72 - dot(vN, vec3(0,0,1.0)), 0.0), uPow) * uStr; gl_FragColor = vec4(uColor, 1.0) * i; }`,
  });
}

function portalMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uI: { value: 0.75 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uI; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        vec2 q = vUv*2.0-1.0; float r = length(q); if (r > 1.0) discard;
        float a = atan(q.y,q.x);
        float s = 0.5 + 0.5*sin(a*5.0 + r*14.0 - uTime*2.4);
        float s2 = 0.5 + 0.5*sin(-a*3.0 + r*9.0 + uTime*1.3);
        float core = smoothstep(0.55, 0.0, r);
        float edge = smoothstep(0.75, 1.0, r) * smoothstep(1.0, 0.92, r);
        float alpha = (smoothstep(1.0, 0.15, r) * (0.18 + 0.42*s*s2) + core*0.55 + edge*0.6) * uI;
        vec3 col = mix(uColor, vec3(1.0), core*0.7 + s*0.15);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

function pointsMaterial({ size, color, twinkle = 0, opacity = 1 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: size }, uColor: { value: color.clone() }, uTw: { value: twinkle }, uOp: { value: opacity }, uPR: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed; attribute float aBright;
      uniform float uTime,uSize,uTw,uPR; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        float tw = 1.0 - uTw + uTw * (0.5 + 0.5*sin(uTime*1.7 + aSeed*40.0));
        vA = aBright * tw;
        gl_PointSize = uSize * uPR * (0.6 + aBright*0.6) * (10.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOp; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(mix(uColor, vec3(1.0), a*0.5), a * vA * uOp); }`,
  });
}

// cheap 3D value noise for "continents" on the globe
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.1;

// ---------------------------------------------------------------- builders
function buildStars(count) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count), bright = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 45 + rand() * 60, th = rand() * TAU, ph = Math.acos(2 * rand() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.7, r * Math.sin(ph) * Math.sin(th)], i * 3);
    seed[i] = rand(); bright[i] = 0.3 + rand() * 0.7;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aBright', new THREE.BufferAttribute(bright, 1));
  return new THREE.Points(g, pointsMaterial({ size: 3.2, color: C.light, twinkle: 0.6, opacity: 0.9 }));
}

function surfacePoint(lat, lon, r) {
  return new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));
}

function buildGlobe({ dots, arcs, glowTex }) {
  const R = 2.2;
  const g = new THREE.Group();
  g.name = 'globe';

  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), globeMaterial());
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
  const dotMat = pointsMaterial({ size: 1.15, color: C.sky, twinkle: 0.25, opacity: 1 });
  g.add(new THREE.Points(pg, dotMat));

  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.17, 48, 32), atmosphereMaterial(C.royal, 3.0, 1.35));
  g.add(atmo);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C.royal, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(R * 5.2);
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
    const m = pulseMat(rand() > 0.35 ? C.orange : C.sky, 0.18 + rand() * 0.25, rand(), 0.06);
    arcMats.push(m);
    arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.011, 5, false), m));
  }
  g.add(arcGroup);

  // tilted orbit rings with satellites
  const rings = [];
  [[R * 1.45, deg(72), deg(18), C.sky], [R * 1.75, deg(105), deg(-24), C.orange]].forEach(([rad, rx, rz, col], idx) => {
    const holder = new THREE.Group();
    holder.rotation.set(rx, 0, rz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.006, 6, 160), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    holder.add(ring);
    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: col }));
    const sglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    sglow.scale.setScalar(0.55);
    sat.add(sglow);
    holder.add(sat);
    g.add(holder);
    rings.push({ holder, sat, rad, speed: idx ? -0.22 : 0.3, phase: idx * 2 });
  });

  return { group: g, body, dotMat, arcMats, rings, R, halo };
}

function makeIsland(radius, accent, windowTex) {
  const grp = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.18, radius * 1.05, 9, 3),
    new THREE.MeshStandardMaterial({ color: '#2b4a6b', roughness: 0.85, metalness: 0.05, flatShading: true }),
  );
  // roughen the underside
  const p = rock.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < radius * 0.4) { p.setX(i, p.getX(i) * (0.85 + rand() * 0.3)); p.setZ(i, p.getZ(i) * (0.85 + rand() * 0.3)); }
  }
  rock.geometry.computeVertexNormals();
  rock.position.y = -radius * 0.52;
  grp.add(rock);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: C.light, roughness: 0.35, metalness: 0.2 }),
  );
  deck.position.y = 0.02;
  grp.add(deck);

  const trim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.03, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color: accent }));
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.08;
  grp.add(trim);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.35, 0.012, 6, 128),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.25;
  grp.add(halo);

  const buildingMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: windowTex, emissive: '#ffffff', emissiveMap: windowTex, emissiveIntensity: 0.45, roughness: 0.45, metalness: 0.15 });
  const roofMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4, metalness: 0.3, emissive: accent, emissiveIntensity: 0.15 });
  const blueMat = new THREE.MeshStandardMaterial({ color: C.royal, roughness: 0.35, metalness: 0.35 });
  return { grp, halo, buildingMat, roofMat, blueMat };
}

function addBuilding(parent, mat, { x, z, w, d, h }) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, h / 2 + 0.08, z);
  parent.add(m);
  return m;
}

/** level: 0 primary, 1 middle, 2 high, 3 higher secondary */
function buildCampus(level, accent, windowTex, glowTex) {
  const radius = [1.35, 1.45, 1.55, 1.65][level];
  const { grp, halo, buildingMat, roofMat, blueMat } = makeIsland(radius, accent, windowTex);
  const add = (o) => addBuilding(grp, buildingMat, o);

  if (level === 0) {
    // friendly low blocks with pitched roofs and a dome
    [[-0.55, 0.2, 0.55, 0.5], [0.3, -0.45, 0.6, 0.42], [0.5, 0.45, 0.45, 0.36]].forEach(([x, z, w, h]) => {
      add({ x, z, w, d: w, h });
      const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 0.32, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(x, h + 0.24, z);
      grp.add(roof);
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 12, 0, TAU, 0, Math.PI / 2), blueMat);
    dome.position.set(-0.25, 0.08, -0.55);
    grp.add(dome);
  } else if (level === 1) {
    [[-0.5, 0.1, 0.5, 0.75], [0.2, -0.5, 0.55, 0.6], [0.55, 0.35, 0.45, 0.9], [-0.1, 0.65, 0.4, 0.5]].forEach(([x, z, w, h]) => add({ x, z, w, d: w * 0.9, h }));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 12, 0, TAU, 0, Math.PI / 2), roofMat);
    dome.position.set(-0.55, 0.08, -0.55);
    grp.add(dome);
  } else if (level === 2) {
    [[-0.45, 0.15, 0.42, 1.25], [0.25, -0.45, 0.48, 1.0], [0.55, 0.4, 0.38, 1.55], [-0.2, 0.7, 0.35, 0.7], [-0.7, -0.5, 0.32, 0.6]].forEach(([x, z, w, h]) => add({ x, z, w, d: w, h }));
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), roofMat);
    ant.position.set(0.55, 1.55 + 0.38, 0.4);
    grp.add(ant);
  } else {
    // spire + observatory + arch
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 2.4, 8), buildingMat);
    spire.position.set(0.1, 1.28, 0.05);
    grp.add(spire);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 8), roofMat);
    tip.position.set(0.1, 2.7, 0.05);
    grp.add(tip);
    [[-0.65, 0.3, 0.45, 1.1], [0.7, -0.35, 0.45, 1.3], [0.6, 0.6, 0.35, 0.8]].forEach(([x, z, w, h]) => add({ x, z, w, d: w, h }));
    const obs = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 12, 0, TAU, 0, Math.PI / 2), blueMat);
    obs.position.set(-0.45, 0.08, -0.6);
    grp.add(obs);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 32, Math.PI), roofMat);
    arch.position.set(0.05, 0.08, 0.95);
    grp.add(arch);
  }

  // beacon orb
  const orbY = [1.0, 1.35, 2.25, 3.1][level];
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: accent }));
  orb.position.y = orbY;
  const og = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: accent, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  og.scale.setScalar(0.9);
  orb.add(og);
  grp.add(orb);

  return { group: grp, halo, orb, orbGlow: og };
}

function buildGateway(color, glowTex, opts = {}) {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({ color: '#dfe9f6', metalness: 0.6, roughness: 0.25, emissive: color, emissiveIntensity: 0.35 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 20, 96), ringMat);
  g.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.022, 8, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(inner);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.0, 64), portalMaterial(color));
  g.add(disc);
  // nodes on the frame
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.26), new THREE.MeshStandardMaterial({ color: C.navy, metalness: 0.5, roughness: 0.3, emissive: color, emissiveIntensity: 0.6 }));
    n.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
    n.rotation.z = a;
    g.add(n);
  }
  // base: a pedestal, or for the Student Portal a small floating campus
  let campus = null, beacons = null;
  if (opts.student) {
    campus = buildCampus(1, color, opts.windowTex, glowTex);
    campus.group.scale.setScalar(0.62);
    campus.group.position.y = -2.05;
    g.add(campus.group);
    // four level beacons (Primary, Middle, High, Higher Secondary): decoration only, not login choices
    beacons = new THREE.Group();
    [C.orange, C.sky, C.royal, C.gold].forEach((col, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: col }));
      const bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
      bg.scale.setScalar(0.6);
      b.add(bg);
      const a = (i / 4) * TAU;
      b.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0.12);
      beacons.add(b);
    });
    g.add(beacons);
  } else {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.22, 32), new THREE.MeshStandardMaterial({ color: '#203f5e', metalness: 0.4, roughness: 0.5 }));
    ped.position.y = -1.45;
    g.add(ped);
  }
  const pedGlow = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 6, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  pedGlow.rotation.x = Math.PI / 2;
  pedGlow.position.y = opts.student ? -2.12 : -1.33;
  if (opts.student) pedGlow.scale.setScalar(1.6);
  g.add(pedGlow);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(4.2);
  g.add(glow);
  // orbiting motes
  const motes = new THREE.Group();
  const mg = new THREE.BufferGeometry();
  const mp = [], ms = [], mb = [];
  for (let i = 0; i < 40; i++) {
    const a = rand() * TAU, r = 1.3 + rand() * 0.5;
    mp.push(Math.cos(a) * r, Math.sin(a) * r, (rand() - 0.5) * 0.6); ms.push(rand()); mb.push(0.5 + rand() * 0.5);
  }
  mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
  mg.setAttribute('aSeed', new THREE.Float32BufferAttribute(ms, 1));
  mg.setAttribute('aBright', new THREE.Float32BufferAttribute(mb, 1));
  const moteMat = pointsMaterial({ size: 1.4, color, twinkle: 0.8 });
  motes.add(new THREE.Points(mg, moteMat));
  g.add(motes);
  return { group: g, disc, ringMat, motes, moteMat, glow, pedGlow, campus, beacons };
}

// ---------------------------------------------------------------- world layout
// The public portal gateways around the globe, in the order the scroll journey visits them.
// (Only the Student, Teacher and Parent portals are shown on the public site.)
const GATEWAYS = [
  { id: 'student', name: 'Student Portal', angle: 20, r: 10.2, y: 0.5, color: C.orange, student: true, scale: 1.25 },
  { id: 'teacher', name: 'Teacher Portal', angle: 80, r: 10.6, y: 1.5, color: C.royal },
  { id: 'parent', name: 'Parent Connect', angle: 140, r: 10.2, y: -0.8, color: new THREE.Color('#FFB27A') },
];
const polar = (angle, r, y) => new THREE.Vector3(Math.cos(deg(angle)) * r, y, Math.sin(deg(angle)) * r);

/**
 * Camera shot for each section. `around` = position of the subject;
 * az/el in degrees relative to the subject's outward direction; dist from subject.
 */
const SHOTS = {
  hero: { around: [0, 0, 0], dir: 110, az: 0, el: 12, dist: 8.6 },
  about: { around: [0, 0, 0], dir: 50, az: 0, el: -8, dist: 6.6 },
  ecosystem: { around: [0, 0, 0], dir: 70, az: 0, el: 42, dist: 27 },
  features: { around: [0, 0.4, 0], dir: 200, az: 0, el: 20, dist: 15 },
  how: { around: [0, 0, 0], dir: 280, az: 0, el: 62, dist: 24 },
  contact: { around: [0, 0, 0], dir: 350, az: 0, el: 6, dist: 8.4 },
};

// ---------------------------------------------------------------- main
export function createUniverse({ canvas, mobile = false, reducedMotion = false, onHover = () => {}, onPick = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  let maxPR = mobile ? 1.25 : 1.6;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#0b1c2e', 0.012);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 260);
  camera.position.set(0, 1.5, 12);

  scene.add(new THREE.HemisphereLight('#EAF4FF', '#17324D', 1.1));
  const key = new THREE.DirectionalLight('#ffd9a8', 2.2);
  key.position.set(8, 10, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#5AB0FF', 1.6);
  rim.position.set(-9, 3, -8);
  scene.add(rim);

  const glowTex = glowTexture();
  const winTex = windowTexture();

  const stars = buildStars(mobile ? 700 : 1600);
  scene.add(stars);

  const globe = buildGlobe({ dots: mobile ? 2600 : 5200, arcs: mobile ? 14 : 26, glowTex });
  const globePivot = new THREE.Group();
  globePivot.add(globe.group);
  scene.add(globePivot);

  const pickables = [];
  const objects = {}; // id -> { group, base:Vector3, hoverT, ... }
  const register = (id, name, group, extra) => {
    group.traverse((o) => { o.userData.pickId = id; });
    if (group !== globe.group) pickables.push(group);
    objects[id] = { id, name, group, base: group.position.clone(), hover: 0, ...extra };
  };
  globe.body.userData.pickId = 'globe';
  pickables.push(globe.body);
  objects.globe = { id: 'globe', name: 'ALS learning network', group: globe.group, base: new THREE.Vector3(), hover: 0 };

  GATEWAYS.forEach((gw, i) => {
    const gate = buildGateway(gw.color, glowTex, { student: gw.student, windowTex: winTex });
    gate.group.position.copy(polar(gw.angle, gw.r, gw.y));
    gate.group.lookAt(0, gw.y * 0.5, 0);
    scene.add(gate.group);
    register(gw.id, gw.name, gate.group, { gate, phase: i * 0.9, kind: 'gate', baseScale: gw.scale || 1, links: [], reveal: 1, active: 0 });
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
  scene.add(net);

  // ---------------------------------------------------------------- camera shots
  const shotFor = (id, aspect) => {
    const s = SHOTS[id];
    let subject, dirAngle, dist, el;
    if (s) {
      subject = new THREE.Vector3(...s.around); dirAngle = s.dir; dist = s.dist; el = s.el;
    } else if (objects[id]) {
      subject = objects[id].base.clone();
      const kind = objects[id].kind;
      const big = objects[id].baseScale || 1;
      if (big > 1) subject.y -= 0.35; // include the student campus base in frame
      dirAngle = THREE.MathUtils.radToDeg(Math.atan2(subject.z, subject.x)) - 10;
      dist = 6.6 * (big > 1 ? 1.15 : 1);
      el = 6;
    } else {
      return shotFor('hero', aspect);
    }
    if (aspect < 0.8) dist *= 1.35; // portrait screens need more room
    const d = deg(dirAngle), e = deg(el);
    const pos = new THREE.Vector3(Math.cos(d) * Math.cos(e), Math.sin(e), Math.sin(d) * Math.cos(e)).multiplyScalar(dist).add(subject);
    return { pos, target: subject, dist, kind: s ? (s.dist > 12 ? 'wide' : 'globe') : 'gate', scale: objects[id]?.baseScale || 1 };
  };

  let order = ['hero'];
  let sides = ['left'];
  let shots = [];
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
      if (s.kind === 'gate') m.addScaledVector(camera.up, 1.85 * s.scale).addScaledVector(toCam, 1.3).addScaledVector(right, -0.9 * edge);
      else if (s.kind === 'globe') m.addScaledVector(camera.up, globe.R * 1.15).addScaledVector(toCam, globe.R * 1.1).addScaledVector(right, globe.R * 0.95 * edge);
      else m.copy(t).addScaledVector(toCam, s.dist * 0.45).addScaledVector(right, half * 0.55 * edge * (aspect >= 1.05 ? aspect * 0.75 : 0.5)).addScaledVector(up, half * 0.3);
      return { pos: s.pos, target: t, mascot: m };
    });
    gateIndex = {};
    order.forEach((id, i) => { if (objects[id]?.gate) gateIndex[id] = i; });
  };
  let gateIndex = {};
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
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const mascotWorld = new THREE.Vector3(), mascotNdc = new THREE.Vector3();
  const mascotOut = { x: 0, y: 0, scale: 1, visible: false, globe: { x: 0, y: 0, r: 0 } };
  const globeC = new THREE.Vector3(), globeE = new THREE.Vector3(), camRight = new THREE.Vector3();
  let sSmooth = 0;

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
  };

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 52 : 42;
    camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    [stars.material, globe.dotMat, ...Object.values(objects).filter((o) => o.gate).map((o) => o.gate.moteMat)].forEach((m) => (m.uniforms.uPR.value = pr));
    rebuildShots();
    computeDesired();
    if (first) { camera.position.copy(desiredPos); lookAt.copy(desiredTarget); }
    requestRender();
  };

  // ---------------------------------------------------------------- loop
  let running = true, rafId = 0, last = performance.now(), time = 0, first = true;
  let needsRender = true;
  const requestRender = () => { needsRender = true; if (reducedMotion && running && !rafId) rafId = requestAnimationFrame(frame); };

  // adaptive quality: watch frame times for the first seconds
  let sampleFrames = 0, sampleTime = 0, adapted = false;

  function frame(now) {
    rafId = 0;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!reducedMotion) time += dt;

    computeDesired();
    const k = reducedMotion || first ? 1 : 1 - Math.exp(-dt * 3.2);
    camera.position.lerp(desiredPos, k);
    lookAt.lerp(desiredTarget, k);
    first = false;

    // pointer parallax
    pointerSmooth.lerp(pointer, reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    const right = tmpA.subVectors(lookAt, camera.position).normalize().cross(camera.up).normalize();
    const camPos = tmpB.copy(camera.position).addScaledVector(right, pointerSmooth.x * 0.35).addScaledVector(camera.up, pointerSmooth.y * 0.25);
    const savedPos = camera.position.clone();
    camera.position.copy(camPos);
    camera.lookAt(lookAt);

    // animate world
    if (!reducedMotion) {
      globe.group.rotation.y += dt * 0.06;
      globePivot.rotation.x = THREE.MathUtils.lerp(globePivot.rotation.x, pointerSmooth.y * 0.12, 0.05);
      globePivot.rotation.z = THREE.MathUtils.lerp(globePivot.rotation.z, -pointerSmooth.x * 0.08, 0.05);
      stars.rotation.y += dt * 0.004;
      globe.rings.forEach((r) => {
        const a = time * r.speed + r.phase;
        r.sat.position.set(Math.cos(a) * r.rad, Math.sin(a) * r.rad, 0);
      });
    }
    const u = time;
    stars.material.uniforms.uTime.value = u;
    globe.dotMat.uniforms.uTime.value = u;
    globe.arcMats.forEach((m) => (m.uniforms.uTime.value = u));
    netMats.forEach((m) => (m.uniforms.uTime.value = u));

    // journey progress: portals appear one by one and the current one is highlighted
    const sTarget = reducedMotion ? Math.round(scroll) : scroll;
    sSmooth = reducedMotion ? sTarget : sSmooth + (sTarget - sSmooth) * k;
    for (const o of Object.values(objects)) {
      if (o.id === 'globe') continue;
      const target = hovered === o.id ? 1 : 0;
      o.hover += (target - o.hover) * (reducedMotion ? 1 : Math.min(1, dt * 8));
      const gi = gateIndex[o.id];
      const rv = gi === undefined ? 1 : THREE.MathUtils.clamp(sSmooth - (gi - 1), 0, 1);
      o.reveal = rv * rv * (3 - 2 * rv);
      o.active = gi === undefined ? 0 : THREE.MathUtils.clamp(1 - Math.abs(sSmooth - gi) * 1.6, 0, 1);
      const hi = Math.max(o.hover, o.active);
      const bob = reducedMotion ? 0 : Math.sin(u * 0.8 + o.phase) * 0.12;
      o.group.position.y = o.base.y + bob;
      o.group.scale.setScalar(o.baseScale * (0.4 + 0.6 * o.reveal) * (1 + hi * 0.06));
      const g = o.gate;
      g.disc.material.uniforms.uTime.value = u;
      g.disc.material.uniforms.uI.value = 0.22 + 0.53 * o.reveal + hi * 0.6;
      g.ringMat.emissiveIntensity = 0.12 + 0.23 * o.reveal + hi * 0.95;
      g.glow.material.opacity = 0.1 + 0.25 * o.reveal + hi * 0.4;
      g.pedGlow.material.opacity = 0.4 + 0.5 * o.reveal + o.active * 0.1;
      g.pedGlow.scale.setScalar((o.baseScale > 1 ? 1.6 : 1) * (1 + (reducedMotion ? 0 : o.active * 0.12 * Math.sin(u * 3))));
      g.motes.rotation.z += reducedMotion ? 0 : dt * (0.25 + hi * 1.2);
      g.moteMat.uniforms.uTime.value = u;
      g.moteMat.uniforms.uOp.value = 0.3 + 0.7 * o.reveal;
      if (g.beacons && !reducedMotion) g.beacons.rotation.z += dt * (0.3 + hi * 0.6);
      if (g.campus) {
        g.campus.halo.rotation.z += reducedMotion ? 0 : dt * 0.4;
        g.campus.orbGlow.scale.setScalar(0.9 + hi * 0.7);
      }
      for (const m of o.links) m.uniforms.uBoost.value = 0.25 + 0.75 * o.reveal + o.active * 0.8;
    }

    renderer.render(scene, camera);
    mascotNdc.copy(mascotWorld).project(camera);
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
    mascotOut.x = (mascotNdc.x + 1) * 0.5 * cw;
    mascotOut.y = (1 - mascotNdc.y) * 0.5 * ch;
    mascotOut.visible = mascotNdc.z < 1;
    mascotOut.scale = THREE.MathUtils.clamp(9 / camera.position.distanceTo(mascotWorld), 0.72, 1.18);
    // the planet's disc on screen, so the mascot can keep clear of it
    globe.group.getWorldPosition(globeC);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    globeE.copy(globeC).addScaledVector(camRight, globe.R);
    globeC.project(camera); globeE.project(camera);
    mascotOut.globe.x = (globeC.x + 1) * 0.5 * cw;
    mascotOut.globe.y = (1 - globeC.y) * 0.5 * ch;
    mascotOut.globe.r = globeC.z < 1 ? Math.abs(globeE.x - globeC.x) * 0.5 * cw : 0;
    camera.position.copy(savedPos);
    needsRender = false;

    if (!adapted && !reducedMotion) {
      sampleFrames++; sampleTime += dt;
      if (sampleTime > 2.5) {
        adapted = true;
        const fps = sampleFrames / sampleTime;
        if (fps < 40 && renderer.getPixelRatio() > 1) { maxPR = 1; renderer.setPixelRatio(1); resize(); }
      }
    }

    if (running && (!reducedMotion || needsRender)) rafId = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- picking
  const pick = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, true).find((h) => h.object.userData.pickId && h.object.visible && !(h.object.material && h.object.material.blending === THREE.AdditiveBlending && h.object.type === 'Sprite'));
    return hit ? hit.object.userData.pickId : null;
  };

  const api = {
    setOrder(ids, panelSides) { order = ids; sides = panelSides; rebuildShots(); requestRender(); },
    setScroll(s) { scroll = s; requestRender(); },
    setPointer(x, y, clientX, clientY, allowPick) {
      pointer.set(reducedMotion ? 0 : x, reducedMotion ? 0 : y);
      pointerActive = true;
      let id = allowPick ? pick(clientX, clientY) : null;
      if (id !== hovered) {
        hovered = id;
        onHover(id ? { id, name: objects[id]?.name } : null);
      }
      requestRender();
    },
    clearHover() { if (hovered) { hovered = null; onHover(null); requestRender(); } },
    click() { if (hovered) onPick(hovered); return !!hovered; },
    resize,
    pause() { running = false; cancelAnimationFrame(rafId); rafId = 0; },
    resume() { if (running) return; running = true; last = performance.now(); rafId = requestAnimationFrame(frame); },
    dispose() {
      api.pause();
      renderer.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose()); });
    },
    get pointerActive() { return pointerActive; },
    /** Screen position (CSS px) where the flying mascot should be, from the 3D journey. */
    mascot() { return mascotOut; },
    /** Ids of the portal gateways in the scene (read-only, for tests). */
    gateways() { return Object.values(objects).filter((o) => o.gate).map((o) => ({ id: o.id, reveal: +o.reveal.toFixed(2), active: +o.active.toFixed(2) })); },
  };

  resize();
  rafId = requestAnimationFrame(frame);
  return api;
}
