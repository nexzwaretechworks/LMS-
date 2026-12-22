/**
 * World 2 - Middle School (Classes 6-8): the Discovery Cube.
 *
 * Closed: a floating cube of dark glass in a chrome-and-gold frame, its edges glowing cyan,
 * circuit glyphs and formulas drifting over its faces and a small atom burning inside; it turns
 * slowly on a tilted axis.
 *
 * Opening: it squares up to the viewer and unfolds like a box net - the front panel folds down
 * into an entrance ramp, the side walls glide out into floating display screens (Chemistry, Maths),
 * the back wall tilts back into the main lab screen, and the lid rises into a glowing ceiling
 * light. A holographic floor spreads out beneath and the lab assembles: an atom reactor at the
 * centre, molecule models, a floating geometry garden, a lab bench with bubbling flasks, a
 * microscope, and an XP / level hologram.
 *
 * Built at unit scale (1 = R). Returns { group, prMats, update(u, dt, reduced, focus, open) }.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowSprite } from '../fx.js';
import { canvas, tex, rr, TAU, rng, gloss, metal, gold, matte } from './kit.js';
import { worldRig, energyWaves, holoMaterial, glowMat, screenMaterial, floorMaterial, motes, riser, sstep, ease, lerp, col, openEase } from './fxkit.js';

const MONO = (px, wt = '600') => `${wt} ${px}px "Lexend", "Segoe UI", Arial, sans-serif`;

// ---------------------------------------------------------------- holographic screens (canvas)
export function holoCanvas(w, h, draw) {
  return tex(canvas(w, h, (g) => { g.clearRect(0, 0, w, h); draw(g, w, h); }));
}
const CY = '#7fe8ff', CY2 = '#3fb8ff', GOLD = '#ffd27a';
function frame(g, w, h, title) {
  g.strokeStyle = CY; g.lineWidth = 6; rr(g, 14, 14, w - 28, h - 28, 26); g.stroke();
  g.globalAlpha = 0.35; g.lineWidth = 2; rr(g, 30, 30, w - 60, h - 60, 18); g.stroke(); g.globalAlpha = 1;
  // corner brackets
  g.lineWidth = 8; g.strokeStyle = GOLD;
  for (const [x, y, sx, sy] of [[14, 14, 1, 1], [w - 14, 14, -1, 1], [14, h - 14, 1, -1], [w - 14, h - 14, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * 70); g.lineTo(x, y); g.lineTo(x + sx * 70, y); g.stroke(); }
  if (title) { g.fillStyle = CY; g.font = MONO(46, '700'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(title, 64, 78); g.fillRect(64, 112, 220, 4); }
}
function circuitFace() {
  return holoCanvas(1024, 1024, (g, w, h) => {
    const r = rng(5);
    g.strokeStyle = CY2; g.lineWidth = 3; g.globalAlpha = 0.6;
    for (let i = 0; i < 46; i++) {
      let x = 60 + Math.floor(r() * 15) * 60, y = 60 + Math.floor(r() * 15) * 60;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { if (r() < 0.5) x += (r() < 0.5 ? -1 : 1) * 60 * (1 + Math.floor(r() * 3)); else y += (r() < 0.5 ? -1 : 1) * 60 * (1 + Math.floor(r() * 3)); g.lineTo(Math.max(40, Math.min(w - 40, x)), Math.max(40, Math.min(h - 40, y))); }
      g.stroke();
      g.beginPath(); g.arc(Math.max(40, Math.min(w - 40, x)), Math.max(40, Math.min(h - 40, y)), 7, 0, TAU); g.fillStyle = CY; g.fill();
    }
    g.globalAlpha = 0.85; g.fillStyle = CY; g.textAlign = 'center'; g.textBaseline = 'middle';
    const glyphs = ['E = mc²', 'H₂O', 'πr²', 'a² + b² = c²', 'F = ma', 'CO₂', '√2', 'v = d/t'];
    glyphs.forEach((t, i) => { g.font = MONO(40 + (i % 3) * 8); g.fillText(t, 170 + (i % 3) * 330, 190 + Math.floor(i / 3) * 300 + (i % 2) * 60); });
    g.globalAlpha = 1; g.strokeStyle = CY; g.lineWidth = 5; rr(g, 10, 10, w - 20, h - 20, 30); g.stroke();
  });
}
function labScreen() {
  return holoCanvas(1600, 1000, (g, w, h) => {
    frame(g, w, h, 'DISCOVERY LAB  ·  CLASSES 6–8');
    // sine and growth curves
    g.save(); g.translate(80, 180);
    g.strokeStyle = 'rgba(127,232,255,0.25)'; g.lineWidth = 2;
    for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(i * 70, 0); g.lineTo(i * 70, 360); g.stroke(); }
    for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(0, i * 60); g.lineTo(700, i * 60); g.stroke(); }
    g.lineWidth = 6; g.strokeStyle = CY; g.beginPath(); for (let x = 0; x <= 700; x += 6) g.lineTo(x, 180 - Math.sin(x / 55) * 120); g.stroke();
    g.strokeStyle = GOLD; g.beginPath(); for (let x = 0; x <= 700; x += 6) g.lineTo(x, 340 - Math.pow(x / 700, 2) * 300); g.stroke();
    g.fillStyle = CY; g.font = MONO(30); g.fillText('y = sin x', 20, 400); g.fillStyle = GOLD; g.fillText('y = x²', 260, 400);
    g.restore();
    // periodic tiles
    const el = [['H', 1], ['He', 2], ['Li', 3], ['C', 6], ['N', 7], ['O', 8], ['Na', 11], ['Mg', 12], ['Al', 13], ['Si', 14], ['Cl', 17], ['Fe', 26]];
    el.forEach(([s, n], i) => {
      const x = 880 + (i % 4) * 160, y = 180 + Math.floor(i / 4) * 150;
      g.strokeStyle = i % 3 === 0 ? GOLD : CY; g.lineWidth = 4; rr(g, x, y, 136, 126, 14); g.stroke();
      g.fillStyle = 'rgba(63,184,255,0.12)'; rr(g, x, y, 136, 126, 14); g.fill();
      g.fillStyle = CY; g.font = MONO(22); g.textAlign = 'left'; g.fillText(String(n), x + 12, y + 26);
      g.font = MONO(54, '700'); g.textAlign = 'center'; g.fillText(s, x + 68, y + 78);
    });
    // chapter progress
    g.textAlign = 'left'; g.font = MONO(30); g.fillStyle = CY;
    ['Light & Shadows', 'Fractions', 'Cells', 'Magnetism'].forEach((t, i) => {
      const y = 680 + i * 72;
      g.fillText(t, 80, y);
      g.strokeStyle = 'rgba(127,232,255,0.4)'; g.lineWidth = 3; rr(g, 420, y - 18, 600, 32, 16); g.stroke();
      g.fillStyle = i % 2 ? GOLD : CY; rr(g, 424, y - 14, 592 * [0.9, 0.7, 0.55, 0.35][i], 24, 12); g.fill(); g.fillStyle = CY;
    });
    g.font = MONO(30); g.fillStyle = GOLD; g.fillText('★ Illustrative overview', 1100, 920);
  });
}
function chemScreen() {
  return holoCanvas(1000, 1000, (g, w, h) => {
    frame(g, w, h, 'CHEMISTRY');
    // benzene-like ring diagram and bonds
    const cx = 500, cy = 470;
    g.strokeStyle = CY; g.lineWidth = 6;
    g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170); } g.stroke();
    g.beginPath(); g.arc(cx, cy, 100, 0, TAU); g.strokeStyle = GOLD; g.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; g.fillStyle = CY; g.beginPath(); g.arc(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170, 22, 0, TAU); g.fill(); g.strokeStyle = CY; g.beginPath(); g.moveTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 190); g.lineTo(cx + Math.cos(a) * 270, cy + Math.sin(a) * 270); g.stroke(); }
    g.fillStyle = CY; g.font = MONO(44, '700'); g.textAlign = 'center'; g.fillText('2H₂ + O₂ → 2H₂O', cx, 860);
  });
}
function mathScreen() {
  return holoCanvas(1000, 1000, (g, w, h) => {
    frame(g, w, h, 'MATHEMATICS');
    g.strokeStyle = CY; g.lineWidth = 6;
    // right triangle with squares
    g.beginPath(); g.moveTo(260, 720); g.lineTo(640, 720); g.lineTo(260, 420); g.closePath(); g.stroke();
    g.strokeStyle = GOLD; g.strokeRect(260, 720, 380, 120 * 0 + 0.1);
    g.globalAlpha = 0.5; g.strokeRect(160, 420, 100, 300); g.globalAlpha = 1;
    g.strokeStyle = CY; g.strokeRect(260, 735, 380, 70);
    g.fillStyle = CY; g.font = MONO(40, '700'); g.textAlign = 'center'; g.fillText('a² + b² = c²', 500, 300);
    // circle with radius
    g.beginPath(); g.arc(760, 520, 110, 0, TAU); g.strokeStyle = GOLD; g.stroke();
    g.beginPath(); g.moveTo(760, 520); g.lineTo(870, 520); g.stroke(); g.fillStyle = GOLD; g.font = MONO(34); g.fillText('A = πr²', 760, 690);
    g.fillStyle = CY; g.font = MONO(34); g.fillText('angles  ·  area  ·  volume', 500, 900);
  });
}
function rampFace() {
  return holoCanvas(1024, 1024, (g, w, h) => {
    g.strokeStyle = CY; g.lineWidth = 5; rr(g, 16, 16, w - 32, h - 32, 26); g.stroke();
    for (let i = 0; i < 7; i++) { g.globalAlpha = 0.25 + i * 0.1; g.strokeStyle = i % 2 ? GOLD : CY; g.lineWidth = 8; g.beginPath(); g.moveTo(200, 120 + i * 120); g.lineTo(512, 60 + i * 120); g.lineTo(824, 120 + i * 120); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = CY; g.font = MONO(56, '700'); g.textAlign = 'center'; g.fillText('CLASSES 6–8', 512, 940);
  });
}
function xpBadge() {
  return holoCanvas(512, 512, (g, w, h) => {
    g.strokeStyle = GOLD; g.lineWidth = 12; g.beginPath(); g.arc(256, 256, 200, 0, TAU); g.stroke();
    g.strokeStyle = CY; g.lineWidth = 18; g.beginPath(); g.arc(256, 256, 170, -Math.PI / 2, -Math.PI / 2 + TAU * 0.72); g.stroke();
    g.fillStyle = GOLD; g.font = MONO(52, '700'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LEVEL', 256, 200);
    g.font = MONO(130, '700'); g.fillStyle = '#ffffff'; g.fillText('7', 256, 300);
    g.font = MONO(34); g.fillStyle = CY; g.fillText('+120 XP', 256, 395);
  });
}

// ---------------------------------------------------------------- models
export function atomModel() {
  const g = new THREE.Group();
  const nuc = new THREE.Group();
  const pM = new THREE.MeshPhysicalMaterial({ color: '#ff5a5a', roughness: 0.25, clearcoat: 1, emissive: '#5a0a0a', emissiveIntensity: 0.6 });
  const nM = new THREE.MeshPhysicalMaterial({ color: '#4f9dff', roughness: 0.25, clearcoat: 1, emissive: '#0a204a', emissiveIntensity: 0.6 });
  const sg = new THREE.SphereGeometry(0.045, 24, 16);
  const r = rng(3);
  for (let i = 0; i < 14; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.045 * Math.cbrt(r()) * 1.6); const s = new THREE.Mesh(sg, i % 2 ? pM : nM); s.position.copy(v); nuc.add(s); }
  g.add(nuc);
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Group();
    o.rotation.set(i * 1.05, i * 0.6, i * 0.4);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34 + i * 0.03, 0.005, 8, 160), glowMat('#7fe8ff', 1.8, 0.85));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), glowMat('#bff6ff', 3.0));
    e.position.x = 0.34 + i * 0.03;
    o.add(ring, e);
    g.add(o);
    orbits.push({ o, e, r: 0.34 + i * 0.03, sp: 1.4 + i * 0.5 });
  }
  return { g, nuc, orbits };
}
export function molecule(spec) {
  // spec: atoms [[x, y, z, r, color]], bonds [[i, j]]
  const g = new THREE.Group();
  const bondM = metal('#dfe8f5', 0.25);
  spec.atoms.forEach(([x, y, z, r, c]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })); m.position.set(x, y, z); m.castShadow = true; g.add(m); });
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  spec.bonds.forEach(([i, j]) => {
    a.fromArray(spec.atoms[i]); b.fromArray(spec.atoms[j]);
    const len = a.distanceTo(b);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 10), bondM);
    cyl.position.copy(a).add(b).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(cyl);
  });
  return g;
}
export function pedestal(r, h, ringC = '#7fe8ff') {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 6), new THREE.MeshPhysicalMaterial({ color: '#16264f', metalness: 0.7, roughness: 0.25, clearcoat: 0.8 }));
  body.position.y = h / 2;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.008, 6), glowMat(ringC, 1.6, 0.9));
  top.position.y = h + 0.004;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.005, 6, 6), gold());
  trim.rotation.x = Math.PI / 2; trim.rotation.z = Math.PI / 6; trim.position.y = h;
  body.castShadow = true;
  g.add(body, top, trim);
  return g;
}
function flask(color, kind = 0) {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfefff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  const liquid = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2, transparent: true, opacity: 0.85 });
  if (kind === 0) {
    const pts = [[0, 0], [0.05, 0], [0.055, 0.01], [0.05, 0.05], [0.016, 0.095], [0.016, 0.13], [0.019, 0.135]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), glass));
    const lq = [[0, 0.004], [0.048, 0.004], [0.052, 0.012], [0.047, 0.05], [0.0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(lq, 32), liquid));
  } else {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 24, 1, true).translate(0, 0.06, 0), glass));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.06, 24).translate(0, 0.032, 0), liquid));
  }
  return g;
}
function microscope() {
  const g = new THREE.Group();
  const white = gloss('#e9eef7'), dark = matte('#1b2540', 0.4, 0.4), chrome = metal('#cfd8e6', 0.18);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.025, 0.12, 2, 0.008), white); base.position.y = 0.0125;
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.2, 0.04, 2, 0.01), white); arm.position.set(-0.05, 0.12, 0); arm.rotation.z = 0.15;
  const stage = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 0.08), dark); stage.position.set(0.01, 0.09, 0);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.14, 20), chrome); tube.position.set(0.02, 0.19, 0); tube.rotation.z = 0.35;
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 16), dark); eye.position.set(-0.005, 0.265, 0); eye.rotation.z = 0.35;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.007, 0.03, 12), chrome); lens.position.set(0.035, 0.11, 0);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 8), glowMat('#bff6ff', 3)); light.position.set(0.01, 0.075, 0);
  g.add(base, arm, stage, tube, eye, lens, light);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function contactShadow(r, strength = 0.55) {
  const t = tex(canvas(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(0,0,0,${strength})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ---------------------------------------------------------------- the world
export function middleLab(def, rim, { glowTex, q }) {
  const R = def.R;
  const { g, rig } = worldRig(def);
  const W = new THREE.Group(); // unit-scale world
  W.scale.setScalar(R * 0.85);
  rig.add(W);
  const hi = q.tier !== 'low';

  // ---- the cube
  const E = 1.25, H = E / 2;
  const FLOOR = -H; // the lab stands on the cube's base
  const cube = new THREE.Group();
  const spin = new THREE.Group(); // closed-state turning
  spin.add(cube);
  W.add(spin);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#0e2a66', metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  const panelM = new THREE.MeshPhysicalMaterial({ color: '#13265a', metalness: 0.75, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 1.2 });
  const chrome = metal('#d3dceb', 0.16);
  const gld = gold();
  const circuit = circuitFace();
  const circM = screenMaterial(circuit, '#7fe8ff', 0.9);
  const edgeGlow = glowMat('#7fe8ff', 2.2, 0.9);
  const panelGeo = new RoundedBoxGeometry(E * 0.97, E * 0.97, 0.02, 2, 0.008);
  const barGeo = new THREE.BoxGeometry(E * 1.02, 0.028, 0.028);
  const glowBarGeo = new THREE.BoxGeometry(E * 0.96, 0.008, 0.008);
  // a face: hinge at its group origin, panel extends +y from the hinge, outward = +z
  const face = (inner, innerOpacity = 1, solid = false, flipInner = false) => {
    const f = new THREE.Group();
    const body = new THREE.Group(); // panel centred at (0, H, 0)
    body.position.y = H;
    const p = new THREE.Mesh(panelGeo, solid ? panelM : glassM);
    p.renderOrder = 2;
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(E * 0.93, E * 0.93), circM); outer.position.z = 0.012; outer.renderOrder = 3;
    body.add(p, outer);
    let innerMesh = null;
    if (inner) {
      innerMesh = new THREE.Mesh(new THREE.PlaneGeometry(E * 0.9, E * 0.9), screenMaterial(inner, '#9fefff', 1.15));
      innerMesh.position.z = -0.013; innerMesh.rotation.y = Math.PI; innerMesh.material.opacity = 0; innerMesh.renderOrder = 4;
      if (flipInner) innerMesh.rotation.z = Math.PI; // reads the right way up once folded down
      body.add(innerMesh);
    }
    // frame: the four bars (chrome) with a gold bar along the hinge and a glowing line inside
    for (const [x, y, rz] of [[0, -H, 0], [0, H, 0], [-H, 0, Math.PI / 2], [H, 0, Math.PI / 2]]) {
      const b = new THREE.Mesh(barGeo, y === -H ? gld : chrome); b.position.set(x, y, 0); b.rotation.z = rz; body.add(b);
      const gl = new THREE.Mesh(glowBarGeo, edgeGlow); gl.position.set(x * 0.94, y * 0.94, 0.016); gl.rotation.z = rz; body.add(gl);
    }
    f.add(body);
    return { f, body, innerMesh, outer };
  };
  // faces (closed = a cube of edge E centred on the origin)
  const F = {
    front: face(rampFace(), 1, false, true), back: face(labScreen(), 1, true), left: face(chemScreen()), right: face(mathScreen()), top: face(null), bottom: face(null, 1, true),
  };
  // hinge placements
  F.front.f.position.set(0, -H, H);                              // hinge at the bottom front edge
  F.back.f.position.set(0, -H, -H); F.back.f.rotation.y = Math.PI; // outward = -z
  F.left.f.position.set(-H, -H, 0); F.left.f.rotation.y = -Math.PI / 2;
  F.right.f.position.set(H, -H, 0); F.right.f.rotation.y = Math.PI / 2;
  F.top.f.position.set(0, H, H); F.top.f.rotation.x = -Math.PI / 2; // lid: from the top front edge, extending back, outside up
  F.bottom.f.position.set(0, -H, -H); F.bottom.f.rotation.x = Math.PI / 2; // base: from the back bottom edge, extending forward, outside down
  for (const k in F) cube.add(F[k].f);
  // the inner pivots: each side face rotates about its local X (the hinge) - wrap so we can rotate after placement
  const hinge = {};
  for (const k of ['front', 'back', 'left', 'right']) { const h = new THREE.Group(); F[k].f.add(h); h.add(F[k].body); hinge[k] = h; }
  // the lid lifts as a whole
  // the small atom glowing inside the closed cube
  const coreAtom = atomModel();
  coreAtom.g.scale.setScalar(0.85);
  cube.add(coreAtom.g);
  const innerLight = new THREE.PointLight('#7fe8ff', 0, 3 * R, 2);
  cube.add(innerLight);

  // ---- the lab (assembled on the floor when open)
  const lab = new THREE.Group();
  lab.position.y = FLOOR + 0.022;
  W.add(lab);
  const rise = riser();
  const floorM = floorMaterial('#06163c', '#3fd8ff', { grid: 22 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.42, 96), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.006;
  lab.add(floor);
  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.012, 8, 160), gld);
  floorRing.rotation.x = Math.PI / 2; floorRing.position.y = -0.004;
  lab.add(floorRing);
  // atom reactor at the centre
  const reactor = new THREE.Group();
  const rPed = pedestal(0.17, 0.12);
  const atom = atomModel();
  atom.g.position.y = 0.5;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.38, 32, 1, true), holoMaterial('#7fe8ff', { fill: 0.25, rim: 1.2 }));
  beam.position.y = 0.31;
  reactor.add(rPed, atom.g, beam, contactShadow(0.26));
  rise.add(reactor, 0.1, 0.25);
  lab.add(reactor);
  // molecules on the left (water, carbon dioxide, methane)
  const mols = [
    molecule({ atoms: [[0, 0, 0, 0.05, '#ff4d4d'], [-0.07, -0.05, 0, 0.032, '#f2f6ff'], [0.07, -0.05, 0, 0.032, '#f2f6ff']], bonds: [[0, 1], [0, 2]] }),
    molecule({ atoms: [[0, 0, 0, 0.045, '#3b3f4a'], [-0.1, 0, 0, 0.045, '#ff4d4d'], [0.1, 0, 0, 0.045, '#ff4d4d']], bonds: [[0, 1], [0, 2]] }),
    molecule({ atoms: [[0, 0, 0, 0.045, '#3b3f4a'], [0, 0.085, 0, 0.03, '#f2f6ff'], [0.08, -0.03, 0.0, 0.03, '#f2f6ff'], [-0.04, -0.03, 0.07, 0.03, '#f2f6ff'], [-0.04, -0.03, -0.07, 0.03, '#f2f6ff']], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] }),
  ];
  const molSpots = [[-1.12, 0.32], [-0.95, 0.75], [-0.7, 1.08]];
  const molGroups = mols.map((m, i) => {
    const grp = new THREE.Group();
    const p = pedestal(0.09, 0.16 + i * 0.03);
    m.position.y = 0.32 + i * 0.03;
    const label = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.003, 6, 64), glowMat('#7fe8ff', 1.6, 0.8)); label.rotation.x = Math.PI / 2; label.position.y = m.position.y - 0.09;
    grp.add(p, m, label, contactShadow(0.15));
    grp.position.set(molSpots[i][0], 0, molSpots[i][1]);
    rise.add(grp, 0.3 + i * 0.08, 0.2);
    lab.add(grp);
    return m;
  });
  // geometry garden on the right: floating solids
  const geoSolids = [new THREE.IcosahedronGeometry(0.085, 0), new THREE.DodecahedronGeometry(0.08, 0), new THREE.OctahedronGeometry(0.09, 0), new THREE.TorusKnotGeometry(0.055, 0.017, 96, 12)];
  const solidCols = ['#ffd27a', '#7fe8ff', '#b28bff', '#5effc8'];
  const solidSpots = [[1.12, 0.3], [0.95, 0.72], [0.72, 1.06], [1.2, -0.12]];
  const solids = geoSolids.map((gg, i) => {
    const grp = new THREE.Group();
    const p = pedestal(0.075, 0.1, solidCols[i]);
    const s = new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: solidCols[i], metalness: 0.2, roughness: 0.15, transmission: 0, transparent: true, opacity: 0.55, clearcoat: 1, emissive: solidCols[i], emissiveIntensity: 0.25, depthWrite: false }));
    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(gg), new THREE.LineBasicMaterial({ color: col(solidCols[i]).multiplyScalar(2), toneMapped: false, transparent: true, opacity: 0.9 }));
    const fl = new THREE.Group(); fl.add(s, wire); fl.position.y = 0.27;
    grp.add(p, fl, contactShadow(0.12));
    grp.position.set(solidSpots[i][0], 0, solidSpots[i][1]);
    rise.add(grp, 0.35 + i * 0.07, 0.2);
    lab.add(grp);
    return fl;
  });
  // lab bench with flasks (front left) and the microscope (front right)
  const bench = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.025, 0.16, 2, 0.008), gloss('#eef3fb'));
  top.position.y = 0.17;
  const legM = metal('#aab7cc', 0.3);
  for (const x of [-0.2, 0.2]) for (const z of [-0.06, 0.06]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), legM); l.position.set(x, 0.08, z); bench.add(l); }
  const flasks = [flask('#3fd8ff', 0), flask('#ff5d8f', 1), flask('#ffd84a', 0), flask('#5effc8', 1)];
  flasks.forEach((fk, i) => { fk.position.set(-0.16 + i * 0.105, 0.183, (i % 2) * 0.03 - 0.015); bench.add(fk); });
  bench.add(top, contactShadow(0.3, 0.4));
  bench.position.set(-0.36, 0, 0.92); bench.rotation.y = 0.25;
  bench.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  rise.add(bench, 0.55, 0.15);
  lab.add(bench);
  const bubbles = motes(hi ? 60 : 24, 0.18, 0.35, '#9ff3ff', 0.9);
  bubbles.pts.position.set(-0.36, 0.2, 0.92);
  lab.add(bubbles.pts);
  const scope = microscope();
  scope.position.set(0.38, 0, 0.95); scope.rotation.y = -0.6; scope.scale.setScalar(1.25);
  scope.add(contactShadow(0.14));
  rise.add(scope, 0.6, 0.15);
  lab.add(scope);
  // XP / level hologram floating above the right
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), screenMaterial(xpBadge(), '#ffffff', 1.1));
  badge.position.set(0.62, 1.12, 0.1);
  rise.add(badge, 0.7, 0.2);
  lab.add(badge);
  // quiz cards orbiting the reactor
  const quizTex = holoCanvas(512, 320, (c, w, h) => { c.strokeStyle = CY; c.lineWidth = 6; rr(c, 8, 8, w - 16, h - 16, 24); c.stroke(); c.fillStyle = CY; c.font = MONO(44, '700'); c.textAlign = 'center'; c.fillText('QUICK QUIZ', w / 2, 90); c.font = MONO(34); c.fillStyle = GOLD; c.fillText('✓  ✓  ✓   +30 XP', w / 2, 190); c.fillStyle = CY; c.fillText('streak ★ 5 days', w / 2, 260); });
  const quizM = screenMaterial(quizTex, '#bff6ff', 1.0);
  const quiz = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), quizM); const a = i / 3 * TAU; m.position.set(Math.cos(a) * 0.5, 0.62 + (i % 2) * 0.06, Math.sin(a) * 0.5); quiz.add(m); }
  rise.add(quiz, 0.75, 0.1);
  lab.add(quiz);
  // motes in the lab air
  const air = motes(hi ? 140 : 60, 1.3, 1.1, '#7fe8ff', 1.1);
  lab.add(air.pts);

  // ---- light
  const key = new THREE.DirectionalLight('#e8f4ff', 1.5);
  key.position.set(-1.2 * R, 2.6 * R, 2.2 * R);
  rig.add(key, key.target);
  const lidLight = new THREE.PointLight('#9fefff', 0, 3.5 * R, 2);
  F.top.body.add(lidLight);
  lidLight.position.set(0, 0, -0.2);
  const fill = new THREE.HemisphereLight('#bfe8ff', '#0a1a3a', 0);
  g.add(fill);
  const halo = glowSprite(glowTex, col('#3fd8ff'), R * 3.4, 0);
  g.add(halo);

  // ---- energy waves (cyan and gold)
  const waves = energyWaves(1, q, [
    { a: [1.38, 0.95, 0.05, -0.3], b: [0.14, 2, 0.6, 0.08], i: 0.36, tint: 'cyan' },
    { a: [1.48, 1.0, 0.12, -0.24], b: [0.12, 3, 2.4, 0.06], i: 0.34, tint: 'gold' },
    { a: [1.56, 1.06, 0.0, -0.34], b: [0.09, 4, 4.2, 0.022], i: 0.5, tint: 'cyan' },
  ], { grow: [0.05, 0.45] });
  W.add(waves.group);

  const prMats = [...waves.prMats, air.m, bubbles.m];
  let lastOpen = 0, surge = 0, ang = 0.6;
  const ctr = new THREE.Vector3();
  const holos = [beam.material];

  return {
    group: g, prMats,
    update(u, dt, reduced, focus, open) {
      const e = openEase(open);
      // closed: the cube turns on a tilted axis; it squares up to the viewer as it starts to open
      if (!reduced) ang += dt * 0.25 * (1 - sstep(0, 0.12, open));
      const settle = sstep(0.0, 0.16, open);
      const tgt = Math.round(ang / TAU) * TAU; // always square to the viewer, front face forward
      spin.rotation.set(lerp(0.42, 0, settle), lerp(ang, tgt, settle), lerp(0.18, 0, settle));
      spin.position.y = reduced ? 0 : Math.sin(u * 0.8) * 0.03 * (1 - e);
      spin.scale.setScalar(lerp(1.32, 1, sstep(0.05, 0.4, open))); // fills the frame while closed
      // unfold
      const k1 = ease(sstep(0.12, 0.5, open)), k2 = ease(sstep(0.18, 0.58, open)), k3 = ease(sstep(0.1, 0.45, open));
      hinge.front.rotation.x = k1 * Math.PI / 2;          // folds down towards the viewer
      // the side walls detach and glide out into floating screens turned towards the viewer
      for (const [k, sx] of [['left', -1], ['right', 1]]) {
        const f = F[k].f;
        f.position.set(sx * lerp(H, 0.98, k2), lerp(-H, FLOOR + 0.26, k2), lerp(0, -0.12, k2));
        f.rotation.y = sx * (Math.PI / 2 + k2 * 1.08);
        f.scale.setScalar(1 - 0.28 * k2);
      }
      hinge.back.rotation.x = k2 * 0.2;                    // tips back a little
      F.top.f.position.y = H + k3 * 0.78; F.top.f.position.z = H - k3 * 0.15;
      F.top.body.scale.setScalar(1 - 0.15 * k3);
      for (const k of ['front', 'back', 'left', 'right']) if (F[k].innerMesh) F[k].innerMesh.material.opacity = sstep(0.35, 0.7, open);
      circM.opacity = 1 - sstep(0.3, 0.6, open);
      glassM.opacity = lerp(0.5, 0.82, sstep(0.3, 0.7, open));
      // the small inner atom fades as the lab's reactor takes over
      coreAtom.g.visible = open < 0.5;
      coreAtom.g.scale.setScalar(0.85 * (1 - sstep(0.2, 0.45, open)) + 0.001);
      innerLight.intensity = (0.6 + 0.6 * focus) * R * R * (1 - sstep(0.2, 0.5, open));
      const t = reduced ? 0 : u;
      coreAtom.orbits.forEach((o, i) => { const a = t * o.sp + i; o.e.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0); });
      // the lab
      const show = open > 0.002;
      lab.visible = show;
      if (show) {
        const k = THREE.MathUtils.clamp((open - 0.3) / 0.7, 0, 1);
        rise.update(k, reduced);
        floorM.uniforms.uT.value = t; floorM.uniforms.uOp.value = sstep(0.25, 0.6, open);
        floor.scale.setScalar(0.3 + 0.7 * sstep(0.25, 0.65, open)); floorRing.scale.copy(floor.scale); floorRing.scale.z = 1;
        atom.nuc.rotation.y = t * 0.6; atom.nuc.rotation.x = t * 0.3;
        atom.orbits.forEach((o, i) => { const a = t * o.sp + i * 2; o.e.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0); o.o.rotation.y += reduced ? 0 : dt * 0.2; });
        atom.g.position.y = 0.5 + (reduced ? 0 : Math.sin(u * 1.2) * 0.02);
        mols.forEach((m, i) => { m.rotation.y = t * (0.5 + i * 0.15); });
        solids.forEach((s, i) => { s.rotation.set(t * 0.4 + i, t * (0.6 + i * 0.1), 0); s.position.y = 0.27 + (reduced ? 0 : Math.sin(u * 1.3 + i) * 0.02); });
        quiz.rotation.y = t * 0.15;
        quiz.children.forEach((c) => c.lookAt(c.getWorldPosition(ctr).clone().add(new THREE.Vector3(0, 0, 1))));
        for (const m of holos) m.uniforms.uT.value = t;
        air.m.uniforms.uT.value = t; air.m.uniforms.uOp.value = sstep(0.4, 0.8, open);
        bubbles.m.uniforms.uT.value = t; bubbles.m.uniforms.uOp.value = sstep(0.6, 0.9, open);
      }
      lidLight.intensity = 1.4 * R * R * sstep(0.3, 0.7, open);
      fill.intensity = 0.45 * sstep(0.2, 0.6, open);
      key.intensity = 1.5 - 0.3 * e;
      // waves: faster while moving
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.2) - surge) * Math.min(1, dt * 4);
      ctr.set(0, 0.05 * e, -0.05 * e);
      waves.update(u, reduced, Math.max(sstep(0.05, 0.6, focus), open), e, surge, ctr);
      halo.material.opacity = (0.05 + 0.06 * focus) * (1 - 0.4 * e);
    },
  };
}
