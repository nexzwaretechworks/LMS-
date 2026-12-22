/**
 * The learning campuses inside the four learning planets of the Student Portal journey.
 *
 * When a planet opens (its upper hemisphere rises and its lower hemisphere sinks), one of these
 * campuses rises on the lawn platform that tops the lower half. Each follows its reference
 * design: a school building with an ALS flag and a level sign, a path to a glowing door,
 * trees, and that level's own learning objects. They are independently designed, illustrative
 * scenes: no real school, lesson, textbook page, question, account or student data is shown.
 *
 *   primary  Classes 1–5   playful campus: pitched red roof, playground tower with slide,
 *                          ABC and 123 toy blocks, hopscotch, shapes, a picket fence, a star buddy
 *   middle   Classes 6–8   discovery campus: telescope, books, desk globe, atom model, flasks,
 *                          microscope, a geometry board, a robot and a coding station
 *   high     Classes 9–10  academic campus with columns: Newton's cradle, atom, subject books,
 *                          flasks, DNA helix, microscope, board and a board-exam prep stand
 *   higher   Classes 11–12 grand campus with glass wings: glass lab with a DNA hologram,
 *                          Science, Commerce and Humanities zone panels, a business-simulation
 *                          hologram, telescope, and a research desk with an exam-preparation laptop
 *
 * Each campus is built on a unit platform (radius 1, y = 0, +Z towards the viewer) and scaled
 * by the planet. build*(ctx) returns { group, floorTex, update(u, dt, reduced, open) }.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, glowSprite, hologramMaterial } from './fx.js';
import { buildSymbol } from './gateways.js';

const rnd = mulberry32(8080);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);
const FONT = (w, px) => `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`;

// ---------------------------------------------------------------- helpers
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const std = (color, ei = 0.18, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: rough, metalness: metal });
const glow = (color, i = 1.8) => new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: color, emissiveIntensity: i, roughness: 0.4 });
const glassM = (color, op = 0.35) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.3, roughness: 0.05, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 });
const goldM = () => new THREE.MeshPhysicalMaterial({ color: '#f2c46a', metalness: 0.75, roughness: 0.28, emissive: '#a8741c', emissiveIntensity: 0.5, clearcoat: 0.6 });
const texM = (tex, ei = 0.55) => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: ei, roughness: 0.6 });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const ball = (r, m, seg = 16) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
/** A triangular prism: a triangle (base `w`, height `h`) in the XY plane, extruded `depth` along Z (centred). */
function prism(w, h, depth, m) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, m);
}

/** The rise-in choreography: items rise from the lawn one after another as the planet opens. */
function stage() {
  const items = [];
  return {
    add(obj, { at: when = 0, lift = 0.25, idle = null } = {}) {
      obj.userData.base = obj.position.clone();
      obj.userData.scale = obj.scale.clone();
      items.push({ obj, at: when, lift, idle });
      return obj;
    },
    update(u, dt, reduced, open) {
      for (const it of items) {
        const k = reduced ? (open > 0.5 ? 1 : 0) : sstep(0.2 + it.at * 0.55, 0.2 + it.at * 0.55 + 0.28, open);
        const o = it.obj;
        o.visible = k > 0.01;
        if (!o.visible) continue;
        o.position.copy(o.userData.base);
        o.position.y -= (1 - k) * it.lift;
        o.scale.copy(o.userData.scale).multiplyScalar(Math.max(0.001, 0.25 + 0.75 * k));
        if (it.idle) it.idle(o, reduced ? 0 : u, k);
      }
    },
  };
}

/** A cuboid with a picture on its front face (+Z). */
function frontBox(w, h, d, tex, sideM, ei = 0.55) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideM, sideM, sideM, sideM, texM(tex, ei), sideM]);
}

/** The lawn platform: grass, a stone path to the door, flowers; or a polished plaza for the grand campus. */
function lawnTex({ plaza = false } = {}) {
  return canvasTex(1024, 1024, (g, w) => {
    const r = w / 2;
    const grd = g.createRadialGradient(r, r * 0.9, 0, r, r, r);
    grd.addColorStop(0, '#5cbf46'); grd.addColorStop(0.75, '#3a9a35'); grd.addColorStop(1, '#2a7a2c');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 1400; i++) { // blades of grass
      g.fillStyle = `rgba(${40 + rnd() * 60},${120 + rnd() * 80},${40 + rnd() * 40},0.35)`;
      g.fillRect(rnd() * w, rnd() * w, 2, 5);
    }
    if (plaza) {
      g.fillStyle = '#e9d9b8';
      g.beginPath(); g.moveTo(300, 1010); g.lineTo(724, 1010); g.lineTo(790, 330); g.lineTo(234, 330); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(160,130,80,0.5)'; g.lineWidth = 3;
      for (let y = 350; y < 1010; y += 46) { g.beginPath(); g.moveTo(230, y); g.lineTo(794, y); g.stroke(); }
      for (let x = 290; x < 750; x += 60) { g.beginPath(); g.moveTo(x, 330); g.lineTo(x + (x - 512) * 0.12, 1010); g.stroke(); }
      const lg = g.createLinearGradient(0, 330, 0, 1010); lg.addColorStop(0, 'rgba(255,230,160,0.6)'); lg.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = lg; g.fillRect(430, 330, 164, 680);
    } else {
      // a winding stone path from the front edge to the door
      g.fillStyle = '#e8d6ad'; g.strokeStyle = '#b89a66'; g.lineWidth = 4;
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, y = 1010 - t * 640, x = 512 + Math.sin(t * 3.2) * 70 * (1 - t), wd = 120 - t * 50;
        rr(g, x - wd / 2, y - 14, wd, 22, 6); g.fill(); g.stroke();
      }
    }
    for (let i = 0; i < 160; i++) { // flowers
      const x = rnd() * w, y = 250 + rnd() * 760;
      if (Math.hypot(x - r, y - r) > r - 20 || Math.abs(x - 512) < 150) continue;
      g.fillStyle = ['#ff6b8a', '#ffd84a', '#ffffff', '#c58aff', '#ff9a3d'][i % 5];
      g.beginPath(); g.arc(x, y, 4 + rnd() * 5, 0, TAU); g.fill();
    }
  });
}

/** A rounded tree: trunk and leafy clusters. */
function tree(s = 1, tone = '#3fa34a') {
  const t = new THREE.Group();
  t.add(at(cyl(0.018, 0.026, 0.14, std('#7a4a26', 0.1, 0.9), 8), 0, 0.07, 0));
  const leaf = std(tone, 0.22, 0.8);
  [[0, 0.2, 0, 0.09], [-0.05, 0.17, 0.02, 0.07], [0.05, 0.18, -0.01, 0.075], [0, 0.26, 0, 0.06]].forEach(([x, y, z, r]) => t.add(at(ball(r, leaf, 12), x, y, z)));
  t.scale.setScalar(s);
  return t;
}

/** The school building: lit facade with windows and an open glowing door, a roof, the level sign and the ALS flag. */
function school({ title, sub, wall = '#f2d3a6', trim = '#2f5fb8', roof = 'pitched', roofC = '#d9443a', w = 0.74, h = 0.26, d = 0.26, columns = false }) {
  const b = new THREE.Group();
  const facade = canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    g.fillStyle = trim; g.fillRect(0, H - 26, W, 26); g.fillRect(0, 0, W, 16);
    const win = (x, y, ww, hh) => {
      const lg = g.createLinearGradient(0, y, 0, y + hh); lg.addColorStop(0, '#fff2b0'); lg.addColorStop(1, '#ffc75a');
      g.fillStyle = '#4a3a2a'; g.fillRect(x - 5, y - 5, ww + 10, hh + 10);
      g.fillStyle = lg; g.fillRect(x, y, ww, hh);
      g.strokeStyle = '#4a3a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + hh); g.moveTo(x, y + hh / 2); g.lineTo(x + ww, y + hh / 2); g.stroke();
    };
    const rows = H > 360 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < 6; i++) {
      const x = 40 + i * 160 + (i >= 3 ? 40 : 0);
      if (Math.abs(x + 45 - W / 2) < 150) continue;
      const top = rows === 2 ? 60 + r * (H - 120) / 2 : H * 0.36;
      win(x, top, 90, Math.min(90, (H - 150) / rows));
    }
    const dw = 150, dh = Math.min(H * 0.55, 220), dx = W / 2 - dw / 2, dy = H - 26 - dh;
    g.fillStyle = '#6a4a2a'; rr(g, dx - 12, dy - 12, dw + 24, dh + 12, 60); g.fill();
    const dg = g.createRadialGradient(W / 2, dy + dh * 0.6, 10, W / 2, dy + dh * 0.6, dh);
    dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.4, '#fff0b8'); dg.addColorStop(1, '#ffb84a');
    g.fillStyle = dg; rr(g, dx, dy, dw, dh, 56); g.fill();
  });
  const wallM = std(wall, 0.2, 0.7);
  const body = frontBox(w, h, d, facade, wallM, 0.6);
  body.position.y = h / 2;
  b.add(body);
  if (roof === 'pitched') {
    const pr = prism(d + 0.07, d * 0.55, w + 0.07, std(roofC, 0.28, 0.6));
    pr.rotation.y = Math.PI / 2;
    pr.position.y = h;
    b.add(pr);
  } else {
    b.add(at(box(w + 0.05, 0.025, d + 0.05, std(roofC, 0.22, 0.6)), 0, h + 0.012, 0));
    b.add(at(prism(0.36, 0.08, 0.03, std(wall, 0.25, 0.6)), 0, h + 0.022, d / 2 + (columns ? 0.06 : 0)));
  }
  if (columns) {
    const cm = std('#f6ecd8', 0.25, 0.5);
    for (let i = 0; i < 4; i++) b.add(at(cyl(0.013, 0.015, h, cm, 12), -0.15 + i * 0.1, h / 2, d / 2 + 0.06));
    b.add(at(box(0.38, 0.022, 0.08, cm), 0, h + 0.011, d / 2 + 0.04));
    for (let s = 0; s < 3; s++) b.add(at(box(0.34 + s * 0.04, 0.012, 0.03, cm), 0, 0.006 + (2 - s) * 0.012, d / 2 + 0.09 + s * 0.025));
  }
  // the level sign over the door
  const signT = canvasTex(768, 300, (g, W, H) => {
    const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, '#1c3a9e'); lg.addColorStop(1, '#0f2470');
    g.fillStyle = '#e8b54a'; rr(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.fillStyle = lg; rr(g, 16, 16, W - 32, H - 32, 20); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 92; g.font = FONT(800, px); while (g.measureText(title).width > W - 70 && px > 40) { px -= 4; g.font = FONT(800, px); }
    g.fillStyle = '#ffd95a'; g.fillText(title, W / 2, H * 0.38);
    g.fillStyle = '#ffe9a8'; g.font = FONT(700, 72); g.fillText(sub, W / 2, H * 0.72);
  });
  const sign = frontBox(0.3, 0.117, 0.014, signT, std('#e8b54a', 0.4, 0.4), 0.95);
  sign.position.set(0, h * 0.84, d / 2 + (columns ? 0.1 : 0.012));
  b.add(sign);
  // the ALS flag on the roof
  const flag = new THREE.Group();
  flag.add(at(cyl(0.004, 0.004, 0.2, std('#d8dde6', 0.2, 0.3, 0.6), 6), 0, 0.1, 0));
  const flagT = canvasTex(256, 160, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b3fa8'; g.font = FONT(900, 92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', W / 2, H / 2 + 4);
  });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.056, 8, 1), new THREE.MeshStandardMaterial({ map: flagT, emissive: '#ffffff', emissiveMap: flagT, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
  cloth.position.set(0.047, 0.17, 0);
  flag.add(cloth);
  flag.position.y = h + (roof === 'pitched' ? d * 0.5 : 0.03);
  b.add(flag);
  b.userData.cloth = cloth;
  return b;
}
const flagIdle = (bld) => (o, u) => {
  const c = bld.userData.cloth, p = c.geometry.attributes.position;
  if (!c.userData.x0) c.userData.x0 = Float32Array.from({ length: p.count }, (_, i) => p.getX(i));
  for (let i = 0; i < p.count; i++) { const x = c.userData.x0[i]; p.setZ(i, Math.sin(x * 70 - u * 5) * 0.008 * (x + 0.045) * 12); }
  p.needsUpdate = true;
};

/** The campus base shared by all four levels. */
function campus(ctx, signOpts, { plaza = false, trees = [] } = {}) {
  const group = new THREE.Group();
  const st = stage();
  const bld = school(signOpts);
  bld.position.set(0, 0, -0.42);
  group.add(bld);
  st.add(bld, { at: 0, lift: 0.3, idle: flagIdle(bld) });
  const door = glowSprite(ctx.glowTex, col('#ffd27a'), 0.45, 0.7);
  door.position.set(0, 0.08, -0.26);
  group.add(door);
  st.add(door, { at: 0.15, lift: 0 });
  for (const [x, z, s, tone] of trees) {
    const t = tree(s, tone);
    t.position.set(x, 0, z);
    group.add(t);
    st.add(t, { at: 0.05 + rnd() * 0.2, lift: 0.15 });
  }
  return { group, st, floorTex: lawnTex({ plaza }) };
}

/** Toy alphabet or number block. */
function toyBlock(ch, bg, s = 0.1) {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 12; g.strokeRect(12, 12, 232, 232);
    g.font = FONT(900, 180); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.fillText(ch, 128, 140);
  });
  return new THREE.Mesh(new THREE.BoxGeometry(s, s, s), texM(t, 0.45));
}
/** A board, screen or panel with a picture on its front. */
function board(w, h, draw, frameC = '#7a5a3a', res = 512) {
  return frontBox(w, h, 0.012, canvasTex(res, Math.round(res * h / w), draw), std(frameC, 0.25, 0.6), 0.6);
}
function easel(bd, legH = 0.14) {
  const g = new THREE.Group();
  const m = std('#7a5a3a', 0.15, 0.8);
  for (const s of [-1, 1]) { const l = cyl(0.005, 0.005, legH + 0.12, m, 6); l.position.set(s * 0.08, (legH + 0.12) / 2, -0.01); l.rotation.z = s * 0.05; g.add(l); }
  bd.position.y = legH + 0.05;
  g.add(bd);
  return g;
}
const geometryBoard = () => easel(board(0.22, 0.14, (g, W, H) => {
  g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f4a3a'; g.fillRect(14, 14, W - 28, H - 28);
  g.strokeStyle = '#f2f2e8'; g.lineWidth = 5; g.beginPath(); g.moveTo(140, 130); g.lineTo(380, 130); g.lineTo(380, 44); g.closePath(); g.stroke();
  g.fillStyle = '#f2f2e8'; g.font = FONT(700, 46); g.textAlign = 'center'; g.fillText('a² + b² = c²', W / 2, H - 50);
}));
function flask(liq, s = 1) {
  const f = new THREE.Group();
  const pts = [[0, 0], [0.034, 0.002], [0.036, 0.014], [0.012, 0.06], [0.011, 0.085]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  f.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), glassM('#e6f6ff', 0.32)));
  f.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.03 * s, 0.03 * s, 20), glow(liq, 1.3)), 0, 0.015 * s, 0));
  return f;
}
function flaskTable() {
  const table = new THREE.Group();
  table.add(at(cyl(0.09, 0.09, 0.012, std('#e8dcc6', 0.2), 24), 0, 0.05, 0), at(cyl(0.01, 0.014, 0.05, std('#c8b8a0', 0.2), 8), 0, 0.025, 0));
  [['#3fa8ff', -0.04], ['#5ad8ff', 0.0], ['#c05aff', 0.045]].forEach(([c, x], i) => table.add(at(flask(c, i === 1 ? 1.3 : 1), x, 0.056, (i - 1) * 0.01)));
  return table;
}
function microscope() {
  const m = new THREE.Group();
  const w = std('#f0f2f6', 0.25, 0.4), k = std('#2a2e3a', 0.15, 0.5);
  m.add(at(box(0.07, 0.012, 0.05, w), 0, 0.006, 0));
  const arm = box(0.016, 0.09, 0.016, w); arm.position.set(-0.02, 0.05, -0.012); arm.rotation.z = 0.15; m.add(arm);
  const tube = cyl(0.009, 0.011, 0.07, k, 10); tube.position.set(0.004, 0.09, 0); tube.rotation.z = -0.5; m.add(tube);
  m.add(at(box(0.04, 0.005, 0.04, k), 0.01, 0.04, 0));
  m.scale.setScalar(1.3);
  return m;
}
function atomModel(ctx, s = 1) {
  const a = new THREE.Group();
  const core = ball(0.018 * s, glow('#5ab0ff', 1.8), 14);
  core.add(glowSprite(ctx.glowTex, C.cyan, 0.1 * s, 0.6));
  a.add(core);
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Group();
    o.rotation.set(deg(70), deg(i * 60), 0);
    o.add(new THREE.Mesh(new THREE.TorusGeometry(0.06 * s, 0.003 * s, 6, 48), goldM()));
    const e = ball(0.007 * s, glow('#ffffff', 2), 8);
    o.add(e);
    a.add(o);
    orbits.push({ e, ph: i * 2.1 });
  }
  const g = new THREE.Group();
  a.position.y = 0.2;
  g.add(a, at(cyl(0.004, 0.006, 0.14, goldM(), 8), 0, 0.07, 0));
  g.userData.spin = (u) => { a.rotation.y = u * 0.6; for (const o of orbits) { const t = u * 2 + o.ph; o.e.position.set(Math.cos(t) * 0.06 * s, Math.sin(t) * 0.06 * s, 0); } };
  return g;
}
function bookStack(list, w = 0.13) {
  const g = new THREE.Group();
  list.forEach(([label, c], i) => {
    const t = canvasTex(512, 96, (x, W, H) => {
      x.fillStyle = c; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, 6, W, 4); x.fillRect(0, H - 10, W, 4);
      if (label) { x.font = FONT(800, 50); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.fillText(label, W / 2, H / 2 + 2); }
    });
    const b = frontBox(w - i * 0.004, 0.026, 0.085, t, std(c, 0.25, 0.6), 0.7);
    b.position.set((rnd() - 0.5) * 0.008, 0.013 + i * 0.027, 0);
    b.rotation.y = (rnd() - 0.5) * 0.08;
    g.add(b);
  });
  return g;
}
function telescope() {
  const t = new THREE.Group();
  const m = std('#e6eaf2', 0.25, 0.35, 0.3), k = std('#2a2e3a', 0.15, 0.6);
  for (let i = 0; i < 3; i++) { const l = cyl(0.004, 0.004, 0.13, k, 6); const a = (i / 3) * TAU; l.position.set(Math.cos(a) * 0.03, 0.06, Math.sin(a) * 0.03); l.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); t.add(l); }
  const tube = new THREE.Group();
  tube.add(cyl(0.02, 0.016, 0.16, m, 16), at(cyl(0.023, 0.023, 0.02, k, 16), 0, 0.08, 0));
  tube.rotation.z = -0.9;
  tube.position.y = 0.14;
  t.add(tube);
  return t;
}
const tick = (st) => (u, dt, reduced, open) => st.update(u, dt, reduced, open);

// ---------------------------------------------------------------- Primary (Classes 1–5)
export function buildPrimary(ctx) {
  const { group, st, floorTex } = campus(ctx, { title: 'Primary', sub: 'Classes 1 – 5', wall: '#f5c98f', trim: '#2f6fd0', roof: 'pitched', roofC: '#d9443a' },
    { trees: [[-0.52, -0.55, 1.15], [-0.72, -0.25, 1], [0.55, -0.56, 1.2], [0.76, -0.2, 1.05], [-0.36, -0.74, 0.9], [0.36, -0.75, 0.9]] });
  const abc = new THREE.Group();
  abc.add(at(toyBlock('B', '#2fb36b'), -0.055, 0.05, 0), at(toyBlock('C', '#f5b400'), 0.055, 0.05, 0), at(toyBlock('A', '#e5484d'), 0, 0.15, 0));
  abc.position.set(-0.58, 0, 0.24); abc.rotation.y = 0.35;
  group.add(abc); st.add(abc, { at: 0.35, lift: 0.3 });
  const n123 = new THREE.Group();
  n123.add(at(toyBlock('2', '#1f8bff'), -0.055, 0.05, 0), at(toyBlock('3', '#f5b400'), 0.055, 0.05, 0), at(toyBlock('1', '#e5484d'), 0, 0.15, 0));
  n123.position.set(0.6, 0, 0.12); n123.rotation.y = -0.35;
  group.add(n123); st.add(n123, { at: 0.4, lift: 0.3 });
  // playground tower with a red roof and a yellow slide
  const play = new THREE.Group();
  const post = std('#f2f2f2', 0.2, 0.5);
  for (const [x, z] of [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]]) play.add(at(cyl(0.006, 0.006, 0.2, post, 6), x, 0.1, z));
  play.add(at(box(0.12, 0.012, 0.12, std('#2f6fd0', 0.25)), 0, 0.1, 0));
  for (const z of [-0.06, 0.06]) play.add(at(box(0.12, 0.03, 0.006, std('#ffb400', 0.3)), 0, 0.125, z));
  const pr = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.07, 4), std('#e0453a', 0.3));
  pr.rotation.y = Math.PI / 4; pr.position.y = 0.235;
  play.add(pr);
  const slide = box(0.17, 0.006, 0.05, std('#ffc21a', 0.35, 0.35));
  slide.position.set(0.12, 0.052, 0); slide.rotation.z = -0.6;
  play.add(slide);
  play.position.set(-0.42, 0, -0.1); play.rotation.y = 0.3;
  group.add(play); st.add(play, { at: 0.2, lift: 0.2 });
  // hopscotch
  const hop = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), texM(canvasTex(400, 240, (g) => {
    const c = ['#e5484d', '#ffb400', '#2fb36b', '#1f8bff', '#8f5cff', '#ff7ad1', '#3fd8ff', '#f59a23'];
    for (let i = 0; i < 8; i++) { const x = (i % 4) * 100, y = i < 4 ? 0 : 120; g.fillStyle = c[i]; g.fillRect(x + 4, y + 4, 92, 112); g.fillStyle = '#ffffff'; g.font = FONT(900, 60); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x + 50, y + 62); }
  }), 0.4));
  hop.rotation.x = -Math.PI / 2; hop.rotation.z = 0.25; hop.position.set(-0.28, 0.003, 0.36);
  group.add(hop); st.add(hop, { at: 0.3, lift: 0 });
  // picket fence
  const fence = new THREE.Group();
  ['#e5484d', '#ffb400', '#2fb36b', '#1f8bff', '#8f5cff', '#ff7ad1', '#ffb400', '#2fb36b'].forEach((c, i) => fence.add(at(box(0.016, 0.07, 0.006, std(c, 0.3)), i * 0.026, 0.035, 0)));
  fence.add(at(box(0.2, 0.008, 0.004, std('#e9e2d0', 0.2)), 0.09, 0.05, 0.004));
  fence.position.set(0.4, 0, 0.42); fence.rotation.y = -0.5;
  group.add(fence); st.add(fence, { at: 0.3, lift: 0.1 });
  // shapes
  [[new THREE.SphereGeometry(0.025, 16, 12), '#3fd8ff', 0.28, 0.52], [new THREE.ConeGeometry(0.028, 0.05, 3), '#ffb400', 0.18, 0.6], [new THREE.TorusGeometry(0.022, 0.009, 10, 24), '#ff6b6b', 0.08, 0.64]].forEach(([geo, c, x, z], i) => {
    const m = new THREE.Mesh(geo, std(c, 0.4, 0.3));
    m.position.set(x, 0.03, z);
    group.add(m);
    st.add(m, { at: 0.5 + i * 0.05, idle: (o, u) => { o.rotation.y = u + i; o.position.y += Math.abs(Math.sin(u * 2.4 + i)) * 0.03; } });
  });
  const star = buildSymbol('star', std('#ffd84a', 0.6, 0.3), glow(C.gold, 1.6));
  star.scale.setScalar(0.38);
  star.position.set(0.32, 0.3, 0.1);
  group.add(star); st.add(star, { at: 0.55, lift: 0.3, idle: (o, u) => { o.rotation.y = u; o.position.y += Math.sin(u * 1.6) * 0.02; } });
  return { group, floorTex, update: tick(st) };
}

// ---------------------------------------------------------------- Middle (Classes 6–8)
export function buildMiddle(ctx) {
  const { group, st, floorTex } = campus(ctx, { title: 'Middle School', sub: 'Classes 6 – 8', wall: '#efcf9e', trim: '#2a4f9e', roof: 'flat', roofC: '#3a5a9a', h: 0.27 },
    { trees: [[-0.55, -0.56, 1.1], [0.56, -0.57, 1.15], [-0.76, -0.2, 0.95], [0.78, -0.22, 1]] });
  group.add(at(cyl(0.08, 0.085, 0.015, std('#d9c9b8', 0.2), 24), -0.6, 0.007, 0.05));
  const tel = telescope(); tel.position.set(-0.6, 0.01, 0.05);
  group.add(tel); st.add(tel, { at: 0.2 });
  const books = bookStack([[null, '#2f6fd0'], [null, '#f59a23'], [null, '#2fb36b'], [null, '#2f6fd0']]);
  books.position.set(-0.38, 0, 0.32); books.rotation.y = 0.3;
  group.add(books); st.add(books, { at: 0.3 });
  const globe = new THREE.Group();
  const gl = ball(0.04, std('#2a7bd8', 0.35, 0.4), 20);
  gl.position.y = 0.09;
  globe.add(gl, at(cyl(0.004, 0.004, 0.06, goldM(), 6), 0, 0.03, 0), at(cyl(0.025, 0.03, 0.008, goldM(), 16), 0, 0.004, 0));
  const mer = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.003, 6, 32, Math.PI * 1.4), goldM());
  mer.position.y = 0.09; mer.rotation.z = 0.4;
  globe.add(mer);
  globe.position.set(-0.2, 0, 0.28);
  group.add(globe); st.add(globe, { at: 0.35, idle: (o, u) => { gl.rotation.y = u * 0.8; } });
  const atom = atomModel(ctx, 1.1); atom.position.set(-0.38, 0, -0.2);
  group.add(atom); st.add(atom, { at: 0.25, idle: (o, u) => o.userData.spin(u) });
  const table = flaskTable(); table.position.set(0.3, 0, 0.26);
  group.add(table); st.add(table, { at: 0.35 });
  const mic = microscope(); mic.position.set(0.52, 0, 0.12); mic.rotation.y = -0.6;
  group.add(mic); st.add(mic, { at: 0.4 });
  const bd = geometryBoard(); bd.position.set(0.6, 0, -0.16); bd.rotation.y = -0.5;
  group.add(bd); st.add(bd, { at: 0.3 });
  // robotics and coding
  const robot = new THREE.Group();
  const rm = std('#dfe6f2', 0.3, 0.35, 0.3);
  robot.add(at(box(0.05, 0.05, 0.035, rm), 0, 0.045, 0), at(box(0.04, 0.032, 0.032, rm), 0, 0.09, 0));
  for (const s of [-1, 1]) robot.add(at(ball(0.006, glow(C.cyan, 2.4), 8), s * 0.01, 0.093, 0.017), at(box(0.012, 0.02, 0.012, std('#2a7bd8', 0.3)), s * 0.016, 0.01, 0), at(box(0.008, 0.035, 0.01, std('#2a7bd8', 0.3)), s * 0.032, 0.05, 0));
  robot.add(at(cyl(0.002, 0.002, 0.025, rm, 4), 0, 0.118, 0), at(ball(0.006, glow('#ff6b6b', 2), 8), 0, 0.132, 0));
  robot.position.set(0.14, 0, 0.52);
  group.add(robot); st.add(robot, { at: 0.5, idle: (o, u) => { o.rotation.y = -0.3 + Math.sin(u * 1.2) * 0.4; o.position.y += Math.abs(Math.sin(u * 2.4)) * 0.01; } });
  const code = easel(board(0.15, 0.1, (g, W, H) => {
    g.fillStyle = '#0d1630'; g.fillRect(0, 0, W, H);
    g.font = FONT(800, 44); g.fillStyle = '#3fd8ff'; g.fillText('</>', 24, 60);
    ['#ffb400', '#5fd38d', '#c58aff', '#3fd8ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(40 + (i % 2) * 30, 100 + i * 46, 160 + ((i * 70) % 160), 14); });
  }, '#2a2e3a'), 0.06);
  code.position.set(0.68, 0, 0.36); code.rotation.y = -0.7;
  group.add(code); st.add(code, { at: 0.55 });
  return { group, floorTex, update: tick(st) };
}

// ---------------------------------------------------------------- High School (Classes 9–10)
export function buildHigh(ctx) {
  const { group, st, floorTex } = campus(ctx, { title: 'High School', sub: 'Classes 9 – 10', wall: '#e9c49a', trim: '#2a3f8e', roof: 'flat', roofC: '#2d4a8a', h: 0.29, columns: true },
    { trees: [[-0.57, -0.57, 1.15], [0.58, -0.57, 1.15], [-0.78, -0.22, 0.95], [0.78, -0.24, 1]] });
  // Newton's cradle
  const cradle = new THREE.Group();
  const fm = goldM();
  for (const x of [-0.07, 0.07]) for (const z of [-0.025, 0.025]) cradle.add(at(cyl(0.003, 0.003, 0.14, fm, 6), x, 0.07, z));
  for (const z of [-0.025, 0.025]) cradle.add(at(box(0.15, 0.004, 0.004, fm), 0, 0.14, z));
  cradle.add(at(box(0.17, 0.008, 0.07, std('#6a4a2a', 0.15)), 0, 0.004, 0));
  const swings = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    p.position.set(-0.04 + i * 0.02, 0.14, 0);
    p.add(at(cyl(0.0012, 0.0012, 0.09, std('#cccccc', 0.3), 4), 0, -0.045, 0), at(ball(0.01, std('#d8dde6', 0.3, 0.2, 0.9), 12), 0, -0.095, 0));
    cradle.add(p);
    swings.push(p);
  }
  cradle.position.set(-0.62, 0, 0.02); cradle.rotation.y = 0.4;
  group.add(cradle); st.add(cradle, { at: 0.2, idle: (o, u) => { const s = Math.sin(u * 3.2); swings[0].rotation.z = Math.min(0, s) * 0.6; swings[4].rotation.z = Math.max(0, s) * 0.6; } });
  const atom = atomModel(ctx, 1.2); atom.position.set(-0.4, 0, -0.2);
  group.add(atom); st.add(atom, { at: 0.25, idle: (o, u) => o.userData.spin(u) });
  const books = bookStack([['Mathematics', '#1f3f9e'], ['Biology', '#2f9e4a'], ['Chemistry', '#d33a3a'], ['Physics', '#2a5ad0']], 0.17);
  books.position.set(-0.36, 0, 0.32); books.rotation.y = 0.25;
  group.add(books); st.add(books, { at: 0.3 });
  const table = flaskTable(); table.position.set(0.26, 0, 0.28);
  group.add(table); st.add(table, { at: 0.35 });
  const dna = new THREE.Group();
  const nA = std('#ff9a3d', 0.4, 0.4), nB = std('#3fa8ff', 0.4, 0.4), rung = std('#f2f2f2', 0.3);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.55, y = 0.02 + i * 0.014;
    dna.add(at(ball(0.008, nA, 8), Math.cos(a) * 0.03, y, Math.sin(a) * 0.03), at(ball(0.008, nB, 8), -Math.cos(a) * 0.03, y, -Math.sin(a) * 0.03));
    const r = cyl(0.0025, 0.0025, 0.06, rung, 4); r.position.y = y; r.rotation.set(0, -a, Math.PI / 2); dna.add(r);
  }
  dna.position.set(0.44, 0, -0.04);
  group.add(dna); st.add(dna, { at: 0.4, idle: (o, u) => { o.rotation.y = u * 0.7; } });
  const mic = microscope(); mic.position.set(0.6, 0, 0.2); mic.rotation.y = -0.6;
  group.add(mic); st.add(mic, { at: 0.45 });
  const bd = geometryBoard(); bd.position.set(0.64, 0, -0.2); bd.rotation.y = -0.5;
  group.add(bd); st.add(bd, { at: 0.3 });
  const prep = easel(board(0.16, 0.12, (g, W, H) => {
    g.fillStyle = '#f6f2e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f3f9e'; g.font = FONT(800, 46); g.fillText('Board exam prep', 22, 64);
    ['Practice tests', 'Revision plan', 'Progress'].forEach((t, i) => {
      g.strokeStyle = '#2f9e4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, 130 + i * 70); g.lineTo(44, 146 + i * 70); g.lineTo(70, 114 + i * 70); g.stroke();
      g.fillStyle = '#2a2e3a'; g.font = FONT(600, 38); g.fillText(t, 90, 144 + i * 70);
    });
  }, '#2a3f8e'), 0.05);
  prep.position.set(0.04, 0, 0.56); prep.rotation.y = -0.15;
  group.add(prep); st.add(prep, { at: 0.55 });
  return { group, floorTex, update: tick(st) };
}

// ---------------------------------------------------------------- Higher Secondary (Classes 11–12)
export function buildHigher(ctx) {
  const { group, st, floorTex } = campus(ctx, { title: 'Higher Secondary', sub: 'Classes 11 – 12', wall: '#efd3a8', trim: '#1f3a8e', roof: 'flat', roofC: '#1f3a7a', w: 0.62, h: 0.32, columns: true },
    { plaza: true, trees: [[-0.68, -0.46, 1], [0.7, -0.44, 1]] });
  for (const s of [-1, 1]) { // glass wings either side of the main building
    const wing = new THREE.Group();
    wing.add(at(box(0.26, 0.2, 0.22, glassM('#9fd6ff', 0.55)), 0, 0.1, 0), at(box(0.27, 0.012, 0.23, std('#1f3a7a', 0.25)), 0, 0.205, 0));
    for (let i = 0; i < 3; i++) wing.add(at(box(0.004, 0.2, 0.004, std('#d8dde6', 0.3)), -0.12 + i * 0.12, 0.1, 0.111));
    wing.add(at(glowSprite(ctx.glowTex, col('#ffd27a'), 0.22, 0.25), 0, 0.1, 0));
    wing.position.set(s * 0.45, 0, -0.5);
    group.add(wing); st.add(wing, { at: 0.08, lift: 0.25 });
  }
  // glass science lab with a DNA hologram
  const lab = new THREE.Group();
  lab.add(at(box(0.22, 0.14, 0.14, glassM('#bfe9ff', 0.28)), 0, 0.07, 0), at(box(0.23, 0.01, 0.15, std('#d8dde6', 0.3, 0.3, 0.5)), 0, 0.145, 0));
  const holo = new THREE.Group();
  holo.add(at(cyl(0.035, 0.035, 0.2, glassM('#7fdcff', 0.22), 24), 0, 0.1, 0));
  const sa = std('#5ad8ff', 0.9, 0.3), sb = std('#ff7ad1', 0.9, 0.3);
  for (let i = 0; i < 12; i++) { const a = i * 0.6, y = 0.02 + i * 0.014; holo.add(at(ball(0.006, sa, 6), Math.cos(a) * 0.02, y, Math.sin(a) * 0.02), at(ball(0.006, sb, 6), -Math.cos(a) * 0.02, y, -Math.sin(a) * 0.02)); }
  holo.add(at(glowSprite(ctx.glowTex, C.cyan, 0.22, 0.4), 0, 0.1, 0));
  holo.position.x = -0.04;
  lab.add(holo, at(flask('#3fa8ff', 1.1), 0.06, 0, 0.03), at(flask('#ff5fd1', 1.1), 0.09, 0, -0.02));
  const mic = microscope(); mic.position.set(-0.15, 0, 0.1); mic.scale.setScalar(1.1);
  lab.add(mic);
  lab.position.set(-0.58, 0, -0.04); lab.rotation.y = 0.45;
  group.add(lab); st.add(lab, { at: 0.2, idle: () => { holo.rotation.y += 0.01; } });
  // the three stream zone panels
  const zone = (label, c1, c2, icon) => {
    const t = canvasTex(512, 220, (g, W, H) => {
      const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
      g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, 2, 2, W - 4, H - 4, 34); g.fill();
      g.fillStyle = lg; rr(g, 10, 10, W - 20, H - 20, 28); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.font = FONT(800, 64); g.fillText(label, W / 2, H * 0.68);
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; icon(g, W / 2, H * 0.3);
    });
    const s = new THREE.Group();
    s.add(at(frontBox(0.2, 0.086, 0.014, t, std(c2, 0.4, 0.3), 0.9), 0, 0.075, 0), at(box(0.01, 0.032, 0.01, std('#d8dde6', 0.3, 0.3, 0.5)), 0, 0.016, 0));
    return s;
  };
  [
    ['Science', '#3a4ac8', '#262e8a', (g, x, y) => { g.beginPath(); g.ellipse(x, y, 34, 12, 0.6, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(x, y, 34, 12, -0.6, 0, TAU); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }, -0.36],
    ['Commerce', '#e0862a', '#a8541a', (g, x, y) => { g.fillStyle = '#ffffff'; [[-24, 14], [-6, 24], [12, 34]].forEach(([dx, h]) => g.fillRect(x + dx, y + 18 - h, 12, h)); }, 0],
    ['Humanities', '#7a3ab8', '#4e1f86', (g, x, y) => { g.beginPath(); g.moveTo(x, y - 14); g.quadraticCurveTo(x - 20, y - 22, x - 34, y - 16); g.lineTo(x - 34, y + 18); g.quadraticCurveTo(x - 20, y + 12, x, y + 20); g.quadraticCurveTo(x + 20, y + 12, x + 34, y + 18); g.lineTo(x + 34, y - 16); g.quadraticCurveTo(x + 20, y - 22, x, y - 14); g.lineTo(x, y + 20); g.stroke(); }, 0.36],
  ].forEach(([label, c1, c2, icon, x], i) => {
    const z = zone(label, c1, c2, icon);
    z.position.set(x, 0, 0.3); z.rotation.y = -x * 0.35;
    group.add(z); st.add(z, { at: 0.45 + i * 0.06, lift: 0.2 });
  });
  // business simulation hologram
  const simM = hologramMaterial(canvasTex(512, 320, (g, W, H) => {
    g.strokeStyle = 'rgba(160,230,255,0.95)'; g.fillStyle = 'rgba(200,240,255,0.95)'; g.lineWidth = 5;
    g.font = FONT(800, 38); g.fillText('Business simulation', 24, 52);
    g.beginPath(); g.moveTo(40, H - 40); g.lineTo(W - 30, H - 40); g.moveTo(40, H - 40); g.lineTo(40, 90); g.stroke();
    g.strokeStyle = '#ffd36a'; g.lineWidth = 7; g.beginPath();
    [[60, 250], [140, 220], [220, 236], [300, 170], [380, 186], [470, 110]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = 'rgba(63,216,255,0.45)'; [[80, 50], [180, 80], [280, 110], [380, 150]].forEach(([x, h]) => g.fillRect(x, H - 40 - h, 40, h));
  }), C.cyan);
  const sim = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), simM);
  sim.position.set(0.5, 0.25, -0.16); sim.rotation.y = -0.5;
  group.add(sim); st.add(sim, { at: 0.35, lift: 0.2, idle: (o, u) => { o.position.y += Math.sin(u * 1.1) * 0.01; } });
  const tel = telescope(); tel.position.set(0.68, 0, 0.02); tel.rotation.y = Math.PI;
  group.add(tel); st.add(tel, { at: 0.3 });
  // research desk with books and an exam-preparation laptop (career and entrance preparation)
  const desk = new THREE.Group();
  desk.add(at(box(0.2, 0.01, 0.1, std('#8a5a32', 0.2, 0.6)), 0, 0.06, 0));
  for (const x of [-0.09, 0.09]) desk.add(at(box(0.008, 0.06, 0.08, std('#6a4426', 0.15)), x, 0.03, 0));
  const lap = board(0.1, 0.065, (g, W, H) => {
    g.fillStyle = '#f4f7ff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f3f9e'; g.font = FONT(800, 50); g.textAlign = 'center'; g.fillText('Exam', W / 2, 90); g.fillText('Preparation', W / 2, 150);
    g.strokeStyle = '#2f9e4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(140, 230); g.lineTo(162, 252); g.lineTo(200, 210); g.stroke();
    g.fillStyle = '#9aa6c8'; g.fillRect(220, 220, 170, 12); g.fillRect(220, 250, 130, 12);
  }, '#2a2e3a');
  lap.position.set(0.03, 0.1, -0.02); lap.rotation.x = -0.25;
  desk.add(lap, at(box(0.1, 0.005, 0.06, std('#3a3e4a', 0.2)), 0.03, 0.068, 0.01));
  const bs = bookStack([[null, '#c0392b'], [null, '#2a5ad0'], [null, '#e8b54a']], 0.07);
  bs.position.set(-0.06, 0.065, 0);
  desk.add(bs);
  desk.position.set(0.52, 0, 0.24); desk.rotation.y = -0.5;
  group.add(desk); st.add(desk, { at: 0.4 });
  const cap = buildSymbol('cap', std('#1b2b6a', 0.35, 0.4), glow(C.gold, 1.6));
  cap.scale.setScalar(0.22);
  cap.position.set(0, 0.46, -0.3);
  group.add(cap); st.add(cap, { at: 0.6, lift: 0.2, idle: (o, u) => { o.rotation.y = u * 0.7; o.position.y += Math.sin(u * 1.4) * 0.01; } });
  return { group, floorTex, update: (u, dt, reduced, open) => { st.update(u, dt, reduced, open); simM.uniforms.uTime.value = u; } };
}

export const WORLD_BUILDERS = [buildPrimary, buildMiddle, buildHigh, buildHigher];
