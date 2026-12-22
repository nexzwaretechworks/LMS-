/**
 * World 4 - Higher Secondary (Classes 11-12): the Prism of Paths.
 *
 * Closed: a tall crystal prism of royal-blue glass in a gold frame, gold motifs of its three
 * streams on its faces (an atom, a rising chart, a classical column) and a column of golden
 * light at its heart, crowned and based with gold finials; it turns slowly.
 *
 * Opening: the prism squares up and splits into its three wedges. They glide apart and settle
 * flat as three triangular daises pointing at the centre - Science at the back, Commerce to the
 * front right, Humanities to the front left - joined by bridges of light. The golden core grows
 * into the career-constellation spire with an entrance-success summit. Each zone assembles:
 * a crystal lattice, a telescope and an atom; 3D bar charts with a rising trend line and gold
 * coins; a classical pavilion with books, a globe and a quill.
 *
 * Built at unit scale (1 = R). Returns { group, prMats, update(u, dt, reduced, focus, open) }.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowSprite } from '../fx.js';
import { canvas, tex, rr, TAU, rng, metal, gold, gloss, matte, column } from './kit.js';
import { worldRig, energyWaves, holoMaterial, glowMat, screenMaterial, floorMaterial, motes, riser, sstep, ease, lerp, col, openEase } from './fxkit.js';
import { pedestal, contactShadow, holoCanvas, atomModel } from './middle-lab.js';

const F = (px, wt = '600') => `${wt} ${px}px "Lexend", "Segoe UI", Arial, sans-serif`;
const SERIF = (px, wt = 'bold') => `${wt} ${px}px "Georgia", "Times New Roman", serif`;
const GO = '#ffd27a';
const ZONES = [
  { id: 'science', name: 'SCIENCE', ang: -Math.PI / 2, tint: '#5fc8ff', floor: ['#061a3e', '#3fb8ff'] },
  { id: 'commerce', name: 'COMMERCE', ang: Math.PI / 6, tint: '#ffcf6a', floor: ['#241a06', '#ffc24a'] },
  { id: 'humanities', name: 'HUMANITIES', ang: Math.PI * 5 / 6, tint: '#d7a8ff', floor: ['#1c0e3a', '#c08cff'] },
];

// ---------------------------------------------------------------- textures
function motif(kind) {
  return tex(canvas(512, 1024, (g) => {
    g.clearRect(0, 0, 512, 1024);
    g.strokeStyle = '#ffd27a'; g.fillStyle = '#ffd27a'; g.lineWidth = 7; g.lineCap = 'round';
    rr(g, 26, 26, 460, 972, 30); g.stroke();
    g.lineWidth = 3; rr(g, 48, 48, 416, 928, 20); g.stroke();
    g.lineWidth = 8;
    const cx = 256, cy = 470;
    if (kind === 'science') {
      for (let i = 0; i < 3; i++) { g.save(); g.translate(cx, cy); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, 0, 150, 52, 0, 0, TAU); g.stroke(); g.restore(); }
      g.beginPath(); g.arc(cx, cy, 22, 0, TAU); g.fill();
    } else if (kind === 'commerce') {
      [[0.35, 0], [0.55, 1], [0.48, 2], [0.8, 3]].forEach(([hh, i]) => g.fillRect(126 + i * 72, cy + 140 - hh * 300, 46, hh * 300));
      g.beginPath(); g.moveTo(120, cy + 60); g.lineTo(220, cy - 20); g.lineTo(300, cy + 10); g.lineTo(400, cy - 140); g.stroke();
      g.beginPath(); g.moveTo(400, cy - 140); g.lineTo(368, cy - 130); g.moveTo(400, cy - 140); g.lineTo(392, cy - 108); g.stroke();
    } else {
      g.fillRect(cx - 140, cy - 170, 280, 22); g.beginPath(); g.moveTo(cx - 160, cy - 172); g.lineTo(cx, cy - 250); g.lineTo(cx + 160, cy - 172); g.closePath(); g.stroke();
      for (let i = 0; i < 4; i++) { g.fillRect(cx - 120 + i * 76, cy - 140, 18, 260); }
      g.fillRect(cx - 160, cy + 126, 320, 22);
    }
    g.textAlign = 'center'; g.font = SERIF(54); g.fillText(kind.toUpperCase(), cx, 820);
  }));
}
function label(text, color) {
  return holoCanvas(768, 160, (g, w, h) => {
    g.strokeStyle = color; g.lineWidth = 5; rr(g, 8, 8, w - 16, h - 16, 70); g.stroke();
    g.fillStyle = color; g.font = F(72, '700'); g.textAlign = 'center'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}
function careerTag(text) {
  return holoCanvas(384, 96, (g, w, h) => {
    g.fillStyle = 'rgba(255,210,122,0.12)'; rr(g, 4, 4, w - 8, h - 8, 44); g.fill();
    g.strokeStyle = GO; g.lineWidth = 4; rr(g, 4, 4, w - 8, h - 8, 44); g.stroke();
    g.fillStyle = '#fff3d6'; g.font = F(40); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function marketScreen() {
  return holoCanvas(800, 480, (g, w, h) => {
    g.strokeStyle = GO; g.lineWidth = 5; rr(g, 10, 10, w - 20, h - 20, 22); g.stroke();
    g.fillStyle = GO; g.font = F(38, '700'); g.fillText('MARKETS  ·  ACCOUNTS', 40, 66);
    const r = rng(9);
    let y = 300;
    for (let i = 0; i < 16; i++) {
      const x = 60 + i * 44, ny = y + (r() - 0.56) * 70, up = ny < y;
      g.strokeStyle = up ? '#5effa8' : '#ff6b7a'; g.fillStyle = g.strokeStyle; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + 10, Math.min(y, ny) - 18); g.lineTo(x + 10, Math.max(y, ny) + 18); g.stroke();
      g.fillRect(x, Math.min(y, ny), 20, Math.max(6, Math.abs(ny - y)));
      y = Math.max(140, Math.min(400, ny));
    }
    g.fillStyle = '#fff3d6'; g.font = F(28); g.fillText('₹  Profit & Loss  ·  Balance Sheet', 40, h - 36);
  });
}
function globeTex() {
  return tex(canvas(1024, 512, (g) => {
    const sea = g.createLinearGradient(0, 0, 0, 512); sea.addColorStop(0, '#1d3f8a'); sea.addColorStop(1, '#0f2a66');
    g.fillStyle = sea; g.fillRect(0, 0, 1024, 512);
    const r = rng(17);
    g.fillStyle = '#e3c27a';
    for (let i = 0; i < 26; i++) { const x = r() * 1024, y = 90 + r() * 330, rx = 30 + r() * 110, ry = 20 + r() * 60; g.beginPath(); g.ellipse(x, y, rx, ry, r() * 3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,220,150,0.35)'; g.lineWidth = 2;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
    for (let i = 1; i < 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); }
  }));
}

// ---------------------------------------------------------------- zone models
function lattice() {
  const g = new THREE.Group();
  const N = 3, s = 0.11;
  const sph = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 16, 12), new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1 }), N * N * N);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const pts = [];
  let k = 0;
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) {
    d.position.set((x - 1) * s, (y - 1) * s, (z - 1) * s); d.updateMatrix(); sph.setMatrixAt(k, d.matrix); sph.setColorAt(k, c.set((x + y + z) % 2 ? '#7fe8ff' : '#ffd27a')); k++;
    if (x < N - 1) pts.push(d.position.clone(), d.position.clone().add(new THREE.Vector3(s, 0, 0)));
    if (y < N - 1) pts.push(d.position.clone(), d.position.clone().add(new THREE.Vector3(0, s, 0)));
    if (z < N - 1) pts.push(d.position.clone(), d.position.clone().add(new THREE.Vector3(0, 0, s)));
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col('#9fd8ff').multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0.7 }));
  g.add(sph, lines);
  return g;
}
function telescope() {
  const g = new THREE.Group();
  const white = gloss('#eef2fa'), gld = gold(), dark = matte('#1c2440', 0.4, 0.5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.26, 8), dark); leg.position.set(Math.cos(a) * 0.06, 0.12, Math.sin(a) * 0.06); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(leg); }
  const mount = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), gld); mount.position.y = 0.25; g.add(mount);
  const tube = new THREE.Group(); tube.position.y = 0.25; tube.rotation.z = 0.75;
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 24), white); t1.position.y = 0.06;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 8, 32), gld); ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.2;
  const ring2 = ring1.clone(); ring2.position.y = -0.06;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), glowMat('#9fe9ff', 1.6)); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.211;
  tube.add(t1, ring1, ring2, lens);
  g.add(tube);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function barChart() {
  const g = new THREE.Group();
  const cols = ['#ffc24a', '#3fb8ff', '#ffe08a', '#5effa8'];
  const geo = new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, 0.5, 0);
  const bars = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const h = 0.06 + 0.04 * i + 0.05 * j + 0.03 * ((i * 7 + j * 3) % 4);
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: cols[j % 4], metalness: 0.3, roughness: 0.25, clearcoat: 1, emissive: cols[j % 4], emissiveIntensity: 0.06 }));
    m.position.set((i - 1.5) * 0.075, 0, (j - 1) * 0.075); m.scale.y = h; m.userData.h = h; m.castShadow = true;
    g.add(m); bars.push(m);
  }
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.02, 0.28, 2, 0.008), new THREE.MeshPhysicalMaterial({ color: '#241a06', metalness: 0.6, roughness: 0.3, clearcoat: 1 }));
  base.position.y = -0.01; g.add(base);
  // trend line above the bars, with an arrow
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.17, 0.18, 0.06), new THREE.Vector3(-0.07, 0.24, 0.02), new THREE.Vector3(0.02, 0.22, -0.01), new THREE.Vector3(0.1, 0.33, -0.03), new THREE.Vector3(0.17, 0.42, -0.04)]);
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.006, 8), glowMat('#ffd27a', 2.4));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 16), glowMat('#ffd27a', 2.4));
  head.position.copy(curve.getPoint(1)); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(1));
  g.add(line, head);
  return { g, bars, line };
}
function coins() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.03, 0.03, 0.008, 32);
  const im = new THREE.InstancedMesh(geo, metal('#f2c55c', 0.2), 30);
  const d = new THREE.Object3D();
  let k = 0;
  [[0, 0, 12], [0.07, 0.02, 8], [0.03, 0.07, 10]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) { d.position.set(x + (i % 3) * 0.001, 0.004 + i * 0.0085, z); d.rotation.y = i; d.updateMatrix(); im.setMatrixAt(k++, d.matrix); } });
  im.count = k; im.castShadow = true;
  g.add(im);
  return g;
}
function pavilion() {
  const g = new THREE.Group();
  const marble = gloss('#c9bfac'), gld = gold();
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.035, 0.24, 2, 0.008), marble); base.position.y = 0.0175;
  const step = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.015, 0.28, 2, 0.005), marble); step.position.y = 0.0075;
  g.add(step, base);
  for (let i = 0; i < 4; i++) { const c = column(0.24, 0.016, marble); c.position.set(-0.13 + i * 0.0867, 0.035, 0.07); g.add(c); const c2 = column(0.24, 0.016, marble); c2.position.set(-0.13 + i * 0.0867, 0.035, -0.07); g.add(c2); }
  const ent = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.03, 0.22), marble); ent.position.y = 0.29; g.add(ent);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.372, 0.006, 0.222), gld); trim.position.y = 0.272; g.add(trim);
  const ped = new THREE.Shape(); ped.moveTo(-0.19, 0); ped.lineTo(0.19, 0); ped.lineTo(0, 0.08); ped.closePath();
  const pg = new THREE.ExtrudeGeometry(ped, { depth: 0.22, bevelEnabled: false }); pg.translate(0, 0, -0.11);
  const pm = new THREE.Mesh(pg, marble); pm.position.y = 0.305; g.add(pm);
  const pedTrim = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 16), gld); pedTrim.position.set(0, 0.34, 0.111); g.add(pedTrim);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function books() {
  const g = new THREE.Group();
  const cols = ['#8a2f3c', '#1f4fb3', '#2f7d4f', '#6b3fa0', '#b3741f'];
  let y = 0;
  cols.forEach((c, i) => {
    const h = 0.018 + (i % 2) * 0.006;
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.12 - i * 0.008, h, 0.085, 1, 0.003), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, clearcoat: 0.3 }));
    b.position.set((i % 2 ? 0.006 : -0.004), y + h / 2, 0); b.rotation.y = (i - 2) * 0.12; b.castShadow = true; g.add(b);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.004, h * 0.6, 0.087), gold()); sp.position.set(b.position.x - (0.06 - i * 0.004), y + h / 2, 0); sp.rotation.y = b.rotation.y; g.add(sp);
    y += h;
  });
  return g;
}
function globe() {
  const g = new THREE.Group();
  const gld = gold();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.02, 32), gld); foot.position.y = 0.01;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), gld); stem.position.y = 0.05;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 48, 32), new THREE.MeshPhysicalMaterial({ map: globeTex(), roughness: 0.35, clearcoat: 0.8 }));
  ball.position.y = 0.155; ball.rotation.z = 0.4; ball.castShadow = true;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.004, 8, 48, Math.PI * 1.2), gld); arc.position.y = 0.155; arc.rotation.z = 0.4 - Math.PI * 0.1; arc.rotation.y = Math.PI / 2;
  g.add(foot, stem, ball, arc);
  return { g, ball };
}
function quill() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.04, 24), new THREE.MeshPhysicalMaterial({ color: '#141c3a', roughness: 0.15, clearcoat: 1 })); pot.position.y = 0.02;
  const fp = new THREE.Shape(); fp.moveTo(0, 0); fp.quadraticCurveTo(0.03, 0.08, 0.012, 0.2); fp.quadraticCurveTo(-0.012, 0.1, 0, 0);
  const feather = new THREE.Mesh(new THREE.ShapeGeometry(fp, 12), new THREE.MeshPhysicalMaterial({ color: '#ffd27a', metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide, emissive: '#5a3a08', emissiveIntensity: 0.5 }));
  feather.position.y = 0.03; feather.rotation.z = -0.3;
  g.add(pot, feather);
  return g;
}

// ---------------------------------------------------------------- the world
export function higherPrism(def, rim, { glowTex, q }) {
  const R = def.R;
  const { g, rig } = worldRig(def);
  const W = new THREE.Group();
  W.scale.setScalar(R * 0.85);
  rig.add(W);
  const hi = q.tier !== 'low';
  const FLOOR = -0.52, RC = 0.62, PH = 1.55, SPREAD = 1.22, D = 0.66;

  // ---- the prism: three wedges (centre, corner k, corner k+1), each with a glass face, frame and motif
  const prism = new THREE.Group();
  W.add(prism);
  const gld = gold();
  const wedges = ZONES.map((z, k) => {
    const n = z.ang;
    const a0 = n - Math.PI / 3, a1 = n + Math.PI / 3; // its two corners
    const c0 = new THREE.Vector2(Math.cos(a0) * RC, Math.sin(a0) * RC), c1 = new THREE.Vector2(Math.cos(a1) * RC, Math.sin(a1) * RC);
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), c0, c1]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: PH, bevelEnabled: false });
    // shape (x, y) -> (x, z) with the extrusion going up
    geo.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, -PH / 2, 0, 1, 0, 0, 0, 0, 0, 1));
    geo.computeVertexNormals();
    const glass = new THREE.MeshPhysicalMaterial({ color: '#1b3f9c', metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, emissive: z.tint, emissiveIntensity: 0.0, side: THREE.DoubleSide, depthWrite: false });
    const body = new THREE.Mesh(geo, [glass, glass]);
    body.renderOrder = 2;
    const w = new THREE.Group();
    w.add(body);
    // frame: corner pillars and the outer face's top and bottom bars
    for (const c of [c0, c1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, PH, 12), gld); p.position.set(c.x, 0, c.y); w.add(p); }
    const mid = c0.clone().add(c1).multiplyScalar(0.5), len = c0.distanceTo(c1);
    for (const y of [-PH / 2, PH / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), gld); b.position.set(mid.x, y, mid.y); b.rotation.y = -Math.atan2(c1.y - c0.y, c1.x - c0.x); w.add(b); }
    // motif on the outer face
    const mo = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.82, PH * 0.86), screenMaterial(motif(z.id), '#ffe2a0', 0.8));
    mo.position.set(mid.x * 1.02, 0, mid.y * 1.02);
    mo.rotation.y = Math.PI / 2 - n;
    w.add(mo);
    prism.add(w);
    return { w, glass, mo, n, dir: new THREE.Vector3(Math.cos(n), 0, Math.sin(n)) };
  });
  // the golden core and the finials
  const coreM = glowMat('#ffcf6a', 0.75, 0.8);
  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, PH * 0.92, 24), coreM);
  const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, PH * 0.95, 32, 1, true), holoMaterial('#ffcf6a', { fill: 0.08, rim: 0.7 }));
  prism.add(coreCol, coreGlow);
  const finials = [1, -1].map((s) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(RC * 0.5, 0.2, 3), gld);
    f.position.y = s * (PH / 2 + 0.1); f.rotation.y = -Math.PI / 2; if (s < 0) f.rotation.x = Math.PI;
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), glowMat(GO, 1.3)); tip.position.y = s * (PH / 2 + 0.24);
    prism.add(f, tip);
    return [f, tip];
  });
  const coreLight = new THREE.PointLight('#ffcf6a', 0, 4 * R, 2);
  prism.add(coreLight);

  // ---- the realm of paths (open)
  const paths = new THREE.Group();
  paths.position.y = FLOOR;
  W.add(paths);
  const rise = riser();
  const floorM = floorMaterial('#060d24', '#ffcf6a', { grid: 16 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.45, 96), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.03;
  paths.add(floor);
  // bridges of light from the hub to each zone
  const bridgeM = glowMat('#ffd27a', 1.6, 0.55);
  ZONES.forEach((z) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.62), bridgeM); b.rotation.x = -Math.PI / 2; b.rotation.z = Math.PI / 2 - z.ang; b.position.set(Math.cos(z.ang) * 0.45, 0.012, Math.sin(z.ang) * 0.45); rise.add(b, 0.05, 0); paths.add(b); });
  // zone contents (placed at the centroid of each settled wedge)
  const zc = (k, r = 1) => { const a = ZONES[k].ang, d = D + (RC / 3) * SPREAD * r; return new THREE.Vector3(Math.cos(a) * d, 0.06, Math.sin(a) * d); };
  // Science
  const sci = new THREE.Group(); sci.position.copy(zc(0));
  const lat = lattice(); const latG = new THREE.Group(); latG.add(pedestal(0.1, 0.12, '#7fe8ff'), contactShadow(0.15)); lat.position.y = 0.33; latG.add(lat);
  const tel = telescope(); tel.position.set(-0.3, 0, 0.08); tel.rotation.y = 0.6; tel.add(contactShadow(0.12));
  const atom = atomModel(); atom.g.scale.setScalar(0.42); atom.g.position.set(0.3, 0.3, 0.06);
  const atomPed = pedestal(0.07, 0.1, '#7fe8ff'); atomPed.position.set(0.3, 0, 0.06);
  sci.add(latG, tel, atom.g, atomPed);
  rise.add(latG, 0.3, 0.2); rise.add(tel, 0.4, 0.15); rise.add(atom.g, 0.45, 0.15); rise.add(atomPed, 0.35, 0.1);
  paths.add(sci);
  // Commerce
  const com = new THREE.Group(); com.position.copy(zc(1));
  const bc = barChart(); bc.g.position.set(-0.04, 0.0, 0.0); bc.g.rotation.y = -0.5; bc.g.scale.setScalar(1.15);
  const cn = coins(); cn.position.set(0.2, 0, 0.14);
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.25), screenMaterial(marketScreen(), '#ffffff', 1.0)); ms.position.set(0.12, 0.5, -0.2); ms.rotation.y = -0.35;
  com.add(bc.g, cn, ms, contactShadow(0.32, 0.4));
  rise.add(bc.g, 0.4, 0.1); rise.add(cn, 0.55, 0.1); rise.add(ms, 0.7, 0.1);
  paths.add(com);
  // Humanities
  const hum = new THREE.Group(); hum.position.copy(zc(2));
  const pav = pavilion(); pav.rotation.y = 0.5; pav.scale.setScalar(1.15);
  const bk = books(); bk.position.set(0.24, 0, 0.12); bk.rotation.y = -0.3;
  const gl = globe(); gl.g.position.set(-0.26, 0, 0.12);
  const ql = quill(); ql.position.set(0.12, 0, 0.24);
  hum.add(pav, bk, gl.g, ql, contactShadow(0.32, 0.4));
  rise.add(pav, 0.4, 0.2); rise.add(bk, 0.5, 0.08); rise.add(gl.g, 0.55, 0.1); rise.add(ql, 0.65, 0.06);
  paths.add(hum);
  // zone labels
  const labels = ZONES.map((z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.0875), screenMaterial(label(z.name, z.tint), '#ffffff', 1.1)); const p = zc(k); m.position.set(p.x, k === 0 ? 0.8 : 0.66, p.z - 0.3); rise.add(m, 0.75, 0.05); paths.add(m); return m; });
  // the career spire at the hub
  const spire = new THREE.Group();
  const beamM = holoMaterial('#ffd27a', { fill: 0.3, rim: 1.0 });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 32, 1, true), beamM); beam.position.y = 0.72;
  const hubPad = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 6), new THREE.MeshPhysicalMaterial({ color: '#141c3a', metalness: 0.7, roughness: 0.25, clearcoat: 1 })); hubPad.position.y = 0.03;
  const hubRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.007, 6, 6), gld); hubRim.rotation.x = Math.PI / 2; hubRim.rotation.z = Math.PI / 6; hubRim.position.y = 0.06;
  spire.add(beam, hubPad, hubRim);
  const spRings = [0.32, 0.78, 1.2].map((y, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.035, 0.007, 8, 64), gld); r.position.y = y; r.rotation.x = Math.PI / 2; spire.add(r); return r; });
  const CAREERS = ['Engineering', 'Medicine', 'Law', 'Design', 'Finance', 'Research', 'Civil Services', 'Media'];
  const nodes = [], nodePts = [];
  CAREERS.forEach((c, i) => {
    const a = i * 2.4, y = 0.22 + i * 0.13, r = 0.36 + (i % 2) * 0.06;
    const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const n = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), glowMat('#ffe2a0', 2.6)); n.position.copy(p);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), screenMaterial(careerTag(c), '#ffffff', 1.0)); tag.position.copy(p).add(new THREE.Vector3(Math.cos(a) * 0.13, 0.0, Math.sin(a) * 0.13 + 0.02));
    spire.add(n, tag); nodes.push({ n, tag, a, r, y }); nodePts.push(p);
  });
  const conPts = []; for (let i = 0; i < nodePts.length - 1; i++) conPts.push(nodePts[i], nodePts[i + 1]); for (let i = 0; i < nodePts.length - 2; i += 2) conPts.push(nodePts[i], nodePts[i + 2]);
  const con = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(conPts), new THREE.LineBasicMaterial({ color: col('#ffd27a').multiplyScalar(1.6), transparent: true, opacity: 0.55, toneMapped: false }));
  spire.add(con);
  // summit: entrance success
  const summit = new THREE.Group(); summit.position.y = 1.5;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshPhysicalMaterial({ color: '#ffd27a', metalness: 1, roughness: 0.15, emissive: '#ffb340', emissiveIntensity: 0.8 }));
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.105), screenMaterial(label('ENTRANCE READY', GO), '#ffffff', 1.1)); badge.position.y = 0.14;
  summit.add(star, badge, glowSprite(glowTex, col('#ffcf6a'), 0.6, 0.6));
  spire.add(summit);
  rise.add(spire, 0.1, 0.5);
  paths.add(spire);
  const air = motes(hi ? 150 : 60, 1.35, 1.5, '#ffd27a', 1.1);
  paths.add(air.pts);

  // ---- light
  const key = new THREE.DirectionalLight('#fff3e2', 1.1);
  key.position.set(-1.6 * R, 3.2 * R, 2.2 * R);
  key.castShadow = q.tier !== 'low';
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.7 * R, right: 1.7 * R, top: 1.7 * R, bottom: -1.7 * R, near: 0.5 * R, far: 7 * R });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02 * R;
  rig.add(key, key.target);
  const fill = new THREE.HemisphereLight('#dfe8ff', '#1a1406', 0);
  g.add(fill);
  const halo = glowSprite(glowTex, col('#ffb54a'), R * 3.6, 0);
  g.add(halo);
  const waves = energyWaves(1, q, [
    { a: [1.42, 1.0, 0.05, -0.3], b: [0.15, 2, 0.3, 0.085], i: 0.36, tint: 'gold' },
    { a: [1.5, 1.05, 0.12, -0.24], b: [0.12, 3, 2.2, 0.06], i: 0.28, tint: 'cyan' },
    { a: [1.6, 1.12, 0.0, -0.34], b: [0.09, 4, 4.4, 0.022], i: 0.5, tint: 'gold' },
  ], { grow: [0.06, 0.38] });
  W.add(waves.group);

  const prMats = [...waves.prMats, air.m];
  let lastOpen = 0, surge = 0, ang = 0.4;
  const ctr = new THREE.Vector3();
  const v = new THREE.Vector3();

  return {
    group: g, prMats,
    update(u, dt, reduced, focus, open) {
      const e = openEase(open);
      const t = reduced ? 0 : u;
      // closed: the prism turns; it squares up as it starts to open
      if (!reduced) ang += dt * 0.22 * (1 - sstep(0, 0.12, open));
      const settle = sstep(0, 0.16, open);
      prism.rotation.y = lerp(ang, Math.round(ang / TAU) * TAU, settle);
      prism.position.y = reduced ? 0 : Math.sin(u * 0.7) * 0.03 * (1 - e);
      prism.scale.setScalar(lerp(1.15, 1, sstep(0.05, 0.4, open)));
      // split: the wedges glide apart, then settle flat as the three zones' daises
      const kS = ease(sstep(0.1, 0.42, open)), kF = ease(sstep(0.32, 0.66, open));
      wedges.forEach((wd, k) => {
        v.copy(wd.dir).multiplyScalar(lerp(0, 0.38, kS) + (D - 0.38) * kF);
        wd.w.position.set(v.x, lerp(0, FLOOR + 0.03, kF) + kS * (1 - kF) * 0.12, v.z);
        wd.w.scale.set(lerp(1, SPREAD, kF), lerp(1, 0.04, kF), lerp(1, SPREAD, kF));
        wd.glass.opacity = lerp(0.55, 0.9, kF);
        wd.glass.color.lerpColors(col('#1b3f9c'), col('#0c1c4a'), kF);
        wd.glass.emissiveIntensity = 0.1 * kF;
        wd.mo.material.opacity = 1 - sstep(0.3, 0.5, open);
        wd.mo.visible = wd.mo.material.opacity > 0.01;
      });
      finials.forEach(([f, tip], i) => { const s = i ? -1 : 1; const k = sstep(0.05, 0.3, open); f.position.y = s * (PH / 2 + 0.1 + k * 0.6); tip.position.y = s * (PH / 2 + 0.24 + k * 0.6); f.scale.setScalar(1 - k * 0.999); tip.scale.setScalar(1 - k * 0.999); });
      const kc = sstep(0.1, 0.45, open);
      coreCol.scale.set(1 + kc, 1 - 0.999 * sstep(0.45, 0.6, open), 1 + kc);
      coreGlow.scale.copy(coreCol.scale);
      coreGlow.material.uniforms.uT.value = t;
      coreCol.visible = coreGlow.visible = open < 0.6;
      coreLight.intensity = R * R * (0.12 + 0.12 * focus + 0.5 * kc * (1 - kF));
      // the realm of paths
      const show = open > 0.3;
      paths.visible = show;
      if (show) {
        const k = THREE.MathUtils.clamp((open - 0.45) / 0.55, 0, 1);
        rise.update(k, reduced);
        floorM.uniforms.uT.value = t; floorM.uniforms.uOp.value = sstep(0.45, 0.75, open);
        lat.rotation.set(t * 0.3, t * 0.45, 0);
        atom.nuc.rotation.y = t * 0.6;
        atom.orbits.forEach((o, i) => { const a = t * o.sp + i * 2; o.e.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0); });
        bc.bars.forEach((b, i) => { b.scale.y = b.userData.h * (1 + 0.08 * Math.sin(t * 1.5 + i)); });
        gl.ball.rotation.y = t * 0.4;
        spRings.forEach((r, i) => { r.rotation.z = t * (0.4 + i * 0.2) * (i % 2 ? -1 : 1); });
        nodes.forEach((nd, i) => { nd.n.rotation.y = t * 1.5 + i; nd.n.scale.setScalar(1 + 0.25 * Math.sin(t * 2 + i)); });
        star.rotation.y = t * 0.9;
        summit.position.y = 1.5 + (reduced ? 0 : Math.sin(u * 1.1) * 0.02);
        beamM.uniforms.uT.value = t;
        air.m.uniforms.uT.value = t; air.m.uniforms.uOp.value = sstep(0.5, 0.85, open);
      }
      fill.intensity = 0.25 * sstep(0.4, 0.7, open);
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.2) - surge) * Math.min(1, dt * 4);
      ctr.set(0, 0.08 * e, 0);
      waves.update(u, reduced, Math.max(sstep(0.05, 0.6, focus), open), e, surge, ctr);
      halo.material.opacity = (0.03 + 0.03 * focus) * (1 - 0.4 * e);
    },
  };
}
