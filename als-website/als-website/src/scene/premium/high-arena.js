/**
 * World 3 - High School (Classes 9-10): the Astrolabe Gateway.
 *
 * Closed: an ornate gold astrolabe - four engraved rings turning on different axes around a
 * violet energy core, on a gold polar axis.
 *
 * Opening: the rings slow and align into concentric portal rings facing the viewer; the core
 * bursts into a swirling violet gateway; the gateway lays itself down as the arena floor while
 * the rings sink and widen into orbits around it. The academic arena rises: an exam hourglass
 * with orbiting answer papers at the centre, a DNA double helix, Newton's cradle, a live wave
 * tank, a chemistry molecule, a 3D maths surface, readiness bars and a gold trophy.
 *
 * Built at unit scale (1 = R). Returns { group, prMats, update(u, dt, reduced, focus, open) }.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowSprite } from '../fx.js';
import { canvas, tex, rr, TAU, rng, metal, gold, gloss } from './kit.js';
import { worldRig, energyWaves, holoMaterial, glowMat, screenMaterial, floorMaterial, motes, riser, sstep, ease, lerp, col, openEase } from './fxkit.js';
import { molecule, pedestal, contactShadow, holoCanvas } from './middle-lab.js';

const F = (px, wt = '600') => `${wt} ${px}px "Lexend", "Segoe UI", Arial, sans-serif`;
const VI = '#b9a2ff', GO = '#ffd27a';

// ---------------------------------------------------------------- shaders
function portalMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x);
        float sw = sin(a * 5.0 + r * 14.0 - uT * 2.4) * 0.5 + 0.5;
        float sw2 = sin(a * 3.0 - r * 9.0 + uT * 1.7) * 0.5 + 0.5;
        vec3 deep = vec3(0.12, 0.05, 0.42), vio = vec3(0.55, 0.32, 1.0), gold = vec3(1.0, 0.75, 0.32);
        vec3 c = mix(deep, vio, sw * 0.7 + sw2 * 0.3) + gold * pow(1.0 - r, 6.0) * 1.6 + vio * smoothstep(0.85, 1.0, r) * 1.2;
        float a2 = smoothstep(1.0, 0.96, r) * uOp;
        gl_FragColor = vec4(c * a2, a2);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
function waveTankMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */`
      uniform float uT; varying float vH; varying vec2 vP;
      float wv(vec2 p, vec2 s) { float d = length(p - s); return sin(d * 38.0 - uT * 3.2) / (1.0 + d * 9.0); }
      void main() {
        vP = position.xy;
        float h = 0.018 * (wv(position.xy, vec2(-0.12, -0.1)) + wv(position.xy, vec2(0.12, 0.1)));
        vH = h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, h, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying float vH; varying vec2 vP;
      void main() {
        float k = clamp(vH / 0.03 + 0.5, 0.0, 1.0);
        vec3 c = mix(vec3(0.16, 0.08, 0.5), vec3(0.45, 0.85, 1.0), k) + vec3(1.0, 0.8, 0.4) * pow(k, 6.0) * 0.8;
        float grid = max(step(0.97, fract(vP.x * 30.0)), step(0.97, fract(vP.y * 30.0))) * 0.25;
        gl_FragColor = vec4(c * 1.3 + grid, 1.0);
      }`,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

// ---------------------------------------------------------------- models
function ringTicks(r, n, tube) {
  const geo = new THREE.BoxGeometry(tube * 0.5, tube * 2.4, tube * 1.2);
  const im = new THREE.InstancedMesh(geo, gold(), n);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = i / n * TAU; d.position.set(Math.cos(a) * (r + tube * 1.1), Math.sin(a) * (r + tube * 1.1), 0); d.rotation.set(0, 0, a); d.scale.setScalar(i % 5 === 0 ? 1.6 : 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
  return im;
}
function astroRing(r, tube) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 18, 220), metal('#e2b04a', 0.2));
  band.scale.z = 1.8; // a flat band, like an engraved ring
  const inlay = new THREE.Mesh(new THREE.TorusGeometry(r, tube * 0.3, 8, 220), glowMat(VI, 1.25, 0.85));
  inlay.position.z = tube * 1.6;
  const inlay2 = inlay.clone(); inlay2.position.z = -tube * 1.6;
  g.add(band, inlay, inlay2, ringTicks(r, 72, tube));
  band.castShadow = true;
  return g;
}
function dna() {
  const g = new THREE.Group();
  const N = 30, Hh = 1.0, rad = 0.13;
  const sph = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1 }), N * 2);
  const rung = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, emissive: '#ffffff', emissiveIntensity: 0.15 }), N);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const pal = ['#ffd27a', '#b9a2ff', '#7fe8ff', '#ff7aa8'];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = t * TAU * 2.2, y = t * Hh;
    const A = new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad), B = new THREE.Vector3(-Math.cos(a) * rad, y, -Math.sin(a) * rad);
    d.position.copy(A); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); sph.setMatrixAt(i * 2, d.matrix); sph.setColorAt(i * 2, c.set('#6f8cff'));
    d.position.copy(B); d.updateMatrix(); sph.setMatrixAt(i * 2 + 1, d.matrix); sph.setColorAt(i * 2 + 1, c.set('#c08cff'));
    d.position.copy(A).add(B).multiplyScalar(0.5); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); d.scale.set(1, rad * 2, 1); d.updateMatrix();
    rung.setMatrixAt(i, d.matrix); rung.setColorAt(i, c.set(pal[i % 4]));
    d.quaternion.identity();
  }
  sph.castShadow = rung.castShadow = true;
  g.add(sph, rung);
  return g;
}
function newtonsCradle() {
  const g = new THREE.Group();
  const gld = gold(), chrome = metal('#e6ecf5', 0.08);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.03, 0.2, 2, 0.01), new THREE.MeshPhysicalMaterial({ color: '#1a1446', metalness: 0.6, roughness: 0.25, clearcoat: 1 }));
  base.position.y = 0.015;
  g.add(base);
  for (const x of [-0.19, 0.19]) for (const z of [-0.08, 0.08]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 8), gld); p.position.set(x, 0.18, z); g.add(p); }
  for (const z of [-0.08, 0.08]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.38, 8), gld); t.rotation.z = Math.PI / 2; t.position.set(0, 0.33, z); g.add(t); }
  const balls = [];
  const wireM = new THREE.LineBasicMaterial({ color: '#d8dde8' });
  for (let i = 0; i < 5; i++) {
    const piv = new THREE.Group(); piv.position.set(-0.1 + i * 0.05, 0.33, 0);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 24, 16), chrome); ball.position.y = -0.2; ball.castShadow = true;
    const wg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 0, 0.08)]);
    piv.add(ball, new THREE.LineSegments(wg, wireM));
    g.add(piv); balls.push(piv);
  }
  base.castShadow = true;
  return { g, balls };
}
function hourglass() {
  const g = new THREE.Group();
  const gld = gold();
  const prof = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, y = t * 0.4; const w = 0.025 + 0.11 * Math.pow(Math.abs(t - 0.5) * 2, 0.8); prof.push(new THREE.Vector2(w, y)); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshPhysicalMaterial({ color: '#e4dcff', roughness: 0.03, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 0.03;
  const sandM = new THREE.MeshStandardMaterial({ color: '#ffcf6a', emissive: '#ffb340', emissiveIntensity: 0.7, roughness: 0.6 });
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.13, 40), sandM); top.rotation.x = Math.PI; top.position.y = 0.03 + 0.3;
  const bot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 40), sandM); bot.position.y = 0.03 + 0.06;
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 8), sandM); stream.position.y = 0.03 + 0.18;
  const discs = [0, 0.43].map((y) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 48), gld); d.position.y = y + 0.015; d.castShadow = true; return d; });
  g.add(glass, top, bot, stream, ...discs);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.43, 10), gld); rod.position.set(Math.cos(a) * 0.14, 0.23, Math.sin(a) * 0.14); g.add(rod); }
  return { g, top, bot };
}
function trophy() {
  const g = new THREE.Group();
  const gld = metal('#f0c25a', 0.14);
  const prof = [[0, 0], [0.09, 0], [0.09, 0.03], [0.05, 0.04], [0.02, 0.06], [0.018, 0.14], [0.03, 0.16], [0.11, 0.2], [0.12, 0.3], [0.115, 0.31], [0.0, 0.25]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), gld);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24, Math.PI), gld); h.position.set(s * 0.12, 0.24, 0); h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), glowMat(GO, 2.6));
  star.position.y = 0.37;
  cup.castShadow = true;
  g.add(cup, star);
  return { g, star };
}
function mathSurface() {
  const geo = new THREE.PlaneGeometry(0.5, 0.5, 36, 36);
  const p = geo.attributes.position;
  const cl = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = 0.07 * Math.sin(x * 12) * Math.cos(y * 12);
    p.setZ(i, z);
    c.lerpColors(col('#5b3bff'), col('#ffd27a'), (z / 0.07 + 1) / 2); cl.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  geo.computeVertexNormals();
  geo.rotateX(-Math.PI / 2);
  const g = new THREE.Group();
  const surf = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide, emissive: '#2a1a66', emissiveIntensity: 0.35 }));
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(geo), new THREE.LineBasicMaterial({ color: col('#d8c8ff').multiplyScalar(1.3), transparent: true, opacity: 0.35, toneMapped: false }));
  wire.position.y = 0.001;
  // axes
  const axM = glowMat(GO, 1.8);
  for (const [rx, rz] of [[0, 0], [0, Math.PI / 2]]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 6), axM); a.rotation.set(rx, 0, Math.PI / 2); a.rotation.y = rz; g.add(a); }
  const ay = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), axM); ay.position.y = 0.1; g.add(ay);
  g.add(surf, wire);
  return g;
}
function paperTex() {
  return tex(canvas(256, 340, (g) => {
    g.fillStyle = '#f6f2ff'; g.fillRect(0, 0, 256, 340);
    g.fillStyle = '#5b3bff'; g.font = F(28, '700'); g.fillText('MOCK TEST', 20, 42);
    g.strokeStyle = 'rgba(80,70,140,0.35)'; g.lineWidth = 3;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(24, 80 + i * 34); g.lineTo(200, 80 + i * 34); g.stroke(); g.strokeStyle = '#2fbf71'; g.lineWidth = 5; g.beginPath(); g.moveTo(212, 74 + i * 34); g.lineTo(220, 82 + i * 34); g.lineTo(236, 64 + i * 34); g.stroke(); g.strokeStyle = 'rgba(80,70,140,0.35)'; g.lineWidth = 3; }
    g.strokeStyle = '#e2324a'; g.lineWidth = 5; g.beginPath(); g.arc(200, 300, 28, 0, TAU); g.stroke();
    g.fillStyle = '#e2324a'; g.font = F(28, '700'); g.textAlign = 'center'; g.fillText('A+', 200, 310);
  }));
}
function readinessScreen() {
  return holoCanvas(1000, 620, (g, w, h) => {
    g.strokeStyle = VI; g.lineWidth = 6; rr(g, 12, 12, w - 24, h - 24, 26); g.stroke();
    g.fillStyle = VI; g.font = F(46, '700'); g.fillText('EXAM READINESS', 50, 80);
    g.lineWidth = 26; g.strokeStyle = 'rgba(185,162,255,0.25)'; g.beginPath(); g.arc(250, 350, 150, 0, TAU); g.stroke();
    g.strokeStyle = GO; g.beginPath(); g.arc(250, 350, 150, -Math.PI / 2, -Math.PI / 2 + TAU * 0.92); g.stroke();
    g.fillStyle = '#ffffff'; g.font = F(84, '700'); g.textAlign = 'center'; g.fillText('92%', 250, 380);
    g.textAlign = 'left'; g.font = F(34); g.fillStyle = VI;
    ['Physics', 'Chemistry', 'Biology', 'Maths'].forEach((s, i) => {
      const y = 200 + i * 92; g.fillText(s, 470, y);
      g.fillStyle = 'rgba(185,162,255,0.2)'; rr(g, 470, y + 16, 460, 22, 11); g.fill();
      g.fillStyle = i % 2 ? GO : '#7fe8ff'; rr(g, 470, y + 16, 460 * [0.94, 0.86, 0.9, 0.97][i], 22, 11); g.fill(); g.fillStyle = VI;
    });
    g.font = F(26); g.fillStyle = GO; g.fillText('Illustrative overview', 50, h - 40);
  });
}

// ---------------------------------------------------------------- the world
export function highArena(def, rim, { glowTex, q }) {
  const R = def.R;
  const { g, rig } = worldRig(def);
  const W = new THREE.Group();
  W.scale.setScalar(R * 0.85);
  rig.add(W);
  const hi = q.tier !== 'low';
  const FLOOR = -0.55;

  // ---- the astrolabe
  const astro = new THREE.Group();
  W.add(astro);
  const RINGS = [
    { r: 1.0, tube: 0.024, spin: [0.31, 0.17, 0], open: { r: 1.36, y: FLOOR + 0.01, tx: 0, tz: 0 } },
    { r: 0.86, tube: 0.018, spin: [-0.22, 0.29, 0.1], open: { r: 1.39, y: FLOOR + 0.04, tx: 0.02, tz: 0 } },
    { r: 0.72, tube: 0.022, spin: [0.18, -0.34, -0.12], open: { r: 0.46, y: 1.28, tx: 0.12, tz: 0.06 } },
    { r: 0.58, tube: 0.02, spin: [-0.27, 0.21, 0.2], open: { r: 0.34, y: 1.42, tx: -0.1, tz: -0.08 } },
  ];
  const rings = RINGS.map((d) => { const m = astroRing(d.r, d.tube); astro.add(m); return { m, d, ang: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0) }; });
  // polar axis with finials
  const axis = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.3, 12), gold());
  axis.add(rod);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 16), gold()); f.position.y = s * 1.2; f.rotation.x = s > 0 ? 0 : Math.PI; axis.add(f); const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), gold()); b.position.y = s * 1.12; axis.add(b); }
  axis.rotation.z = 0.32;
  astro.add(axis);
  // the violet core
  const core = new THREE.Group();
  const coreBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 3), new THREE.MeshPhysicalMaterial({ color: '#2a1470', emissive: '#7a4dff', emissiveIntensity: 1.6, roughness: 0.2, clearcoat: 1 }));
  const coreShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), holoMaterial(VI, { fill: 0.05, rim: 1.4 }));
  const coreGlow = glowSprite(glowTex, col('#8f6bff'), 1.3, 0.55);
  core.add(coreBall, coreShell, coreGlow);
  astro.add(core);
  const coreLight = new THREE.PointLight('#a98bff', 0, 4 * R, 2);
  astro.add(coreLight);
  // the gateway disc: vertical portal, then the arena floor
  const portalM = portalMaterial();
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1, 96), portalM);
  W.add(portal);

  // ---- the arena
  const arena = new THREE.Group();
  arena.position.y = FLOOR;
  W.add(arena);
  const rise = riser();
  const floorM = floorMaterial('#0c0630', '#9b7bff', { grid: 20 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.36, 96), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.004;
  arena.add(floor);
  // central dais with the exam hourglass
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 64), new THREE.MeshPhysicalMaterial({ color: '#1a1446', metalness: 0.7, roughness: 0.22, clearcoat: 1 }));
  dais.position.y = 0.04; dais.receiveShadow = true;
  const daisRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.008, 8, 96), glowMat(GO, 1.8)); daisRim.rotation.x = Math.PI / 2; daisRim.position.y = 0.081;
  const hg = hourglass(); hg.g.position.y = 0.08; hg.g.scale.setScalar(1.15);
  const centre = new THREE.Group(); centre.add(dais, daisRim, hg.g, contactShadow(0.42));
  rise.add(centre, 0.05, 0.3);
  arena.add(centre);
  // answer papers orbiting the hourglass
  const papers = new THREE.Group();
  const pM = new THREE.MeshStandardMaterial({ map: paperTex(), side: THREE.DoubleSide, roughness: 0.7, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), pM); m.userData.a = i / 4 * TAU; papers.add(m); }
  papers.position.y = 0.42;
  rise.add(papers, 0.6, 0.1);
  arena.add(papers);
  // DNA (back left)
  const helix = dna();
  const helixG = new THREE.Group(); helixG.add(pedestal(0.17, 0.06, VI), contactShadow(0.25)); helix.position.y = 0.08; helixG.add(helix);
  helixG.position.set(-0.78, 0, -0.62);
  rise.add(helixG, 0.15, 0.4);
  arena.add(helixG);
  // Newton's cradle (back right)
  const nc = newtonsCradle();
  nc.g.position.set(0.8, 0, -0.55); nc.g.rotation.y = -0.4; nc.g.scale.setScalar(1.25);
  nc.g.add(contactShadow(0.3));
  rise.add(nc.g, 0.25, 0.2);
  arena.add(nc.g);
  // wave tank (front right)
  const tank = new THREE.Group();
  const tankBase = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.1, 0.56, 2, 0.02), new THREE.MeshPhysicalMaterial({ color: '#1a1446', metalness: 0.7, roughness: 0.25, clearcoat: 1 }));
  tankBase.position.y = 0.05; tankBase.castShadow = true;
  const tankM = waveTankMaterial();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5, 80, 80), tankM);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.11;
  const tankRim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.006, 6, 4), gold()); tankRim.rotation.set(Math.PI / 2, 0, Math.PI / 4); tankRim.position.y = 0.105;
  tank.add(tankBase, water, tankRim, contactShadow(0.38));
  tank.position.set(0.86, 0, 0.42); tank.rotation.y = -0.35;
  rise.add(tank, 0.35, 0.15);
  arena.add(tank);
  // maths surface (front left)
  const msurf = mathSurface();
  const mG = new THREE.Group(); const mp = pedestal(0.2, 0.12, GO); msurf.position.y = 0.26; mG.add(mp, msurf, contactShadow(0.3));
  mG.position.set(-0.86, 0, 0.4);
  rise.add(mG, 0.45, 0.2);
  arena.add(mG);
  // chemistry molecule (left)
  const ring6 = []; const bonds = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ring6.push([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0.032, '#3b3f4a']); ring6.push([Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, 0.022, '#f2f6ff']); bonds.push([i * 2, ((i + 1) % 6) * 2], [i * 2, i * 2 + 1]); }
  const benz = molecule({ atoms: ring6, bonds });
  const bG = new THREE.Group(); bG.add(pedestal(0.1, 0.2, VI), contactShadow(0.16)); benz.position.y = 0.42; bG.add(benz);
  bG.position.set(-1.12, 0, -0.06);
  rise.add(bG, 0.3, 0.2);
  arena.add(bG);
  // achievement: readiness screen, rising bars and the trophy (back)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), screenMaterial(readinessScreen(), '#ffffff', 1.05));
  screen.position.set(0, 0.95, -0.95); screen.rotation.x = 0.12;
  rise.add(screen, 0.7, 0.2);
  arena.add(screen);
  const bars = new THREE.Group();
  const barM = holoMaterial(GO, { fill: 0.35, rim: 1.2 });
  const barMs = [];
  for (let i = 0; i < 5; i++) { const h = 0.12 + i * 0.07; const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07).translate(0, h / 2, 0), i % 2 ? barM : holoMaterial(VI, { fill: 0.3, rim: 1.2 })); b.position.set(-0.36 + i * 0.18, 0, -0.98); bars.add(b); barMs.push(b.material); }
  rise.add(bars, 0.55, 0.1);
  arena.add(bars);
  const tr = trophy();
  const trG = new THREE.Group(); trG.add(pedestal(0.13, 0.32, GO)); tr.g.position.y = 0.32; trG.add(tr.g, contactShadow(0.2));
  trG.position.set(0.42, 0, -0.98);
  rise.add(trG, 0.8, 0.3);
  arena.add(trG);
  const air = motes(hi ? 150 : 60, 1.3, 1.3, VI, 1.1);
  arena.add(air.pts);
  const sparks = motes(hi ? 50 : 20, 0.25, 0.5, GO, 1.2);
  sparks.pts.position.set(0.42, 0.3, -0.98);
  arena.add(sparks.pts);

  // ---- light
  const key = new THREE.DirectionalLight('#fff0e0', 1.4);
  key.position.set(-1.4 * R, 3 * R, 2 * R);
  key.castShadow = q.tier !== 'low';
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.6 * R, right: 1.6 * R, top: 1.6 * R, bottom: -1.6 * R, near: 0.5 * R, far: 7 * R });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02 * R;
  rig.add(key, key.target);
  const fill = new THREE.HemisphereLight('#d9ccff', '#140a3a', 0);
  g.add(fill);
  const halo = glowSprite(glowTex, col('#7a4dff'), R * 3.6, 0);
  g.add(halo);
  const waves = energyWaves(1, q, [
    { a: [1.42, 0.98, 0.0, -0.3], b: [0.14, 2, 1.0, 0.08], i: 0.36, tint: 'violet' },
    { a: [1.5, 1.02, 0.1, -0.24], b: [0.12, 3, 3.0, 0.06], i: 0.34, tint: 'gold' },
    { a: [1.6, 1.1, 0.0, -0.34], b: [0.09, 4, 5.0, 0.022], i: 0.5, tint: 'gold' },
  ], { grow: [0.06, 0.4] });
  W.add(waves.group);

  const prMats = [...waves.prMats, air.m, sparks.m];
  let lastOpen = 0, surge = 0;
  const ctr = new THREE.Vector3();
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  return {
    group: g, prMats,
    update(u, dt, reduced, focus, open) {
      const e = openEase(open);
      const t = reduced ? 0 : u;
      // rings: gyroscopic turning -> aligned portal -> laid down as orbits round the arena
      const kAlign = ease(sstep(0.02, 0.22, open)), kLay = ease(sstep(0.3, 0.62, open));
      rings.forEach(({ m, d, ang }, i) => {
        if (!reduced) { const sl = (1 - kAlign) + 0.15 * kLay; ang.x += dt * d.spin[0] * sl * 2; ang.y += dt * d.spin[1] * sl * 2; ang.z += dt * d.spin[2] * sl; }
        const ax = lerp(wrap(ang.x), 0, kAlign), ay = lerp(wrap(ang.y), 0, kAlign), az = lerp(wrap(ang.z), 0, kAlign);
        m.rotation.set(lerp(ax, -Math.PI / 2 + d.open.tx, kLay), lerp(ay, 0, kLay), lerp(az, d.open.tz, kLay));
        if (kLay > 0) m.rotation.z += kLay * (t * 0.05 * (i % 2 ? 1 : -1));
        m.position.y = lerp(0, d.open.y, kLay);
        const sc = lerp(1, d.open.r / d.r, kLay); m.scale.set(sc, sc, 1);
      });
      astro.scale.setScalar(lerp(1.22, 1, sstep(0.05, 0.4, open))); // fills the frame while closed
      axis.visible = kLay < 0.98;
      axis.scale.setScalar(1 - 0.999 * sstep(0.15, 0.4, open));
      // core -> portal -> floor
      const kBurst = sstep(0.12, 0.3, open);
      core.scale.setScalar(1 + 0.6 * kBurst);
      core.visible = kBurst < 0.99;
      coreBall.material.emissiveIntensity = 1.6 + 2 * kBurst;
      coreShell.material.uniforms.uT.value = t; coreShell.material.uniforms.uOp.value = 1 - kBurst;
      coreShell.rotation.y = t * 0.4;
      core.position.y = reduced ? 0 : Math.sin(u * 1.1) * 0.03 * (1 - e);
      const pOp = sstep(0.12, 0.26, open) * (1 - sstep(0.55, 0.75, open));
      portal.visible = pOp > 0.005;
      portalM.uniforms.uT.value = t; portalM.uniforms.uOp.value = pOp;
      portal.scale.setScalar(lerp(0.05, 0.56, sstep(0.12, 0.28, open)) * lerp(1, 1.36 / 0.56, kLay));
      portal.rotation.x = -Math.PI / 2 * kLay;
      portal.position.y = lerp(0, FLOOR + 0.02, kLay);
      coreLight.intensity = R * R * (0.5 + 0.5 * focus + 1.5 * pOp);
      // the arena
      const show = open > 0.25;
      arena.visible = show;
      if (show) {
        const k = THREE.MathUtils.clamp((open - 0.45) / 0.55, 0, 1);
        rise.update(k, reduced);
        floorM.uniforms.uT.value = t; floorM.uniforms.uOp.value = sstep(0.5, 0.75, open);
        helix.rotation.y = t * 0.5;
        const sw = Math.sin(t * 3.2);
        nc.balls[0].rotation.z = sw < 0 ? sw * 0.6 : 0; nc.balls[4].rotation.z = sw > 0 ? sw * 0.6 : 0;
        tankM.uniforms.uT.value = t;
        msurf.rotation.y = t * 0.3;
        benz.rotation.set(0.5, t * 0.5, 0);
        const sd = (t * 0.08) % 1;
        hg.top.scale.set(1 - sd * 0.6, 1 - sd * 0.6, 1 - sd * 0.6); hg.bot.scale.setScalar(0.4 + sd * 0.6);
        papers.children.forEach((p, i) => { const a = p.userData.a + t * 0.35; p.position.set(Math.cos(a) * 0.48, Math.sin(t + i) * 0.03, Math.sin(a) * 0.48); p.rotation.set(-0.2, -a + Math.PI / 2, 0.1); });
        tr.star.rotation.y = t * 1.2;
        for (const m of barMs) m.uniforms.uT.value = t;
        air.m.uniforms.uT.value = t; air.m.uniforms.uOp.value = sstep(0.5, 0.85, open);
        sparks.m.uniforms.uT.value = t; sparks.m.uniforms.uOp.value = sstep(0.8, 0.95, open);
      }
      fill.intensity = 0.4 * sstep(0.4, 0.7, open);
      key.intensity = 1.4;
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.2) - surge) * Math.min(1, dt * 4);
      ctr.set(0, 0.05 * e, 0);
      waves.update(u, reduced, Math.max(sstep(0.05, 0.6, focus), open), e, surge, ctr);
      halo.material.opacity = (0.05 + 0.06 * focus) * (1 - 0.4 * e) + 0.05 * pOp;
    },
  };
}
