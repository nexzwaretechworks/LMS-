/**
 * The learning campuses inside the four learning planets of the Student Portal journey.
 *
 * When a planet opens, one of these campuses rises on the gently domed lawn that tops its lower
 * half and fills the opening. Each is a full school: a large main building with wings, an
 * entrance tower with the level sign and an ALS flag, a canopy and steps, landscaped grounds
 * (paths, hedges, trees, lamps, benches, flowerbeds), soft contact shadows, and the learning
 * zones of its level:
 *
 *   primary  Classes 1–5   colourful, playful campus: red roofs, a playground (tower, slide,
 *                          swings, seesaw), an ABC zone and a 123 zone, hopscotch, a picket fence
 *   middle   Classes 6–8   modern campus with an observatory: a science garden, a maths zone,
 *                          a robotics arena, a coding station, an atom sculpture
 *   high     Classes 9–10  premium academic campus with columns and a dome: physics, chemistry,
 *                          biology and mathematics zones and a board-exam preparation stand
 *   higher   Classes 11–12 advanced campus with glass wings: Science, Commerce and Humanities
 *                          zones, a glass lab, a business-simulation hologram, a research desk
 *
 * They are independently designed illustrations: no real school, lesson, textbook page,
 * question, account or student data. Each is built on a unit platform (radius 1, +Z towards
 * the viewer) and scaled by the planet. build*(ctx) returns
 * { group, floorTex, dome, update(u, dt, reduced, open) }.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, glowSprite, hologramMaterial } from './fx.js';
import { buildSymbol } from './gateways.js';
import { buildPrimaryWorld } from './primary-world.js';

const rnd = mulberry32(8080);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);
const FONT = (w, px) => `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`;

/** The lawn is a gentle dome: its height at the centre (unit platform) and at any point. */
const DOME = 0.06, LAWN_R = 1.016;
const ground = (x, z) => DOME * Math.max(0, 1 - (x * x + z * z) / (LAWN_R * LAWN_R));
/** Unit platform coordinates -> lawn texture pixels (1024 square). */
const PX = (v) => 512 + v * 504;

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
const mats = new Map();
/** Shared physically based materials (cached by their settings). */
const std = (color, ei = 0.12, rough = 0.6, metal = 0) => {
  const k = `${color}|${ei}|${rough}|${metal}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: rough, metalness: metal }));
  return mats.get(k);
};
const glow = (color, i = 1.8) => new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: color, emissiveIntensity: i, roughness: 0.4 });
const glassM = (color, op = 0.35) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.3, roughness: 0.05, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 });
const goldM = () => std('#f2c46a', 0.35, 0.28, 0.75);
const texM = (tex, ei = 0.5, rough = 0.6) => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: ei, roughness: rough });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const ball = (r, m, seg = 16) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const grp = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
/** A triangular prism: a triangle (base `w`, height `h`) in the XY plane, extruded `depth` along Z (centred). */
function prism(w, h, depth, m) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, m);
}
/** A box with its own material on each face: front (+Z), sides, top. */
function texBox(w, h, d, front, side, top, back = side) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, top, front, back]);
}

// soft contact shadows under everything that stands on the lawn
let blobTex = null;
function shadowBlob(w, d, op = 0.55) {
  blobTex ||= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, color: '#000000', transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = 1;
  return m;
}

/** The rise-in choreography: everything stands on the domed lawn and rises in turn as the planet opens. */
function stage(group) {
  const items = [];
  return {
    add(obj, { at: when = 0, lift = 0.25, idle = null, shadow = null, float = false } = {}) {
      if (!float) obj.position.y += ground(obj.position.x, obj.position.z);
      if (shadow) obj.add(shadowBlob(shadow[0], shadow[1], shadow[2] ?? 0.55));
      obj.userData.base = obj.position.clone();
      obj.userData.scale = obj.scale.clone();
      group.add(obj);
      items.push({ obj, at: when, lift, idle });
      return obj;
    },
    update(u, dt, reduced, open) {
      for (const it of items) {
        const k = reduced ? (open > 0.5 ? 1 : 0) : sstep(0.18 + it.at * 0.5, 0.18 + it.at * 0.5 + 0.3, open);
        const o = it.obj;
        o.visible = k > 0.01;
        if (!o.visible) continue;
        o.position.copy(o.userData.base);
        o.position.y -= (1 - k) * it.lift;
        o.scale.copy(o.userData.scale).multiplyScalar(Math.max(0.001, 0.3 + 0.7 * k));
        if (it.idle) it.idle(o, reduced ? 0 : u, k);
      }
    },
  };
}

// ---------------------------------------------------------------- landscape
/** The lawn texture: grass, a plaza in front of the entrance, a path to the front edge, flowerbeds and level-specific ground art. */
function lawnTex({ plaza = '#e8d6ad', grand = false, art = null } = {}) {
  return canvasTex(1024, 1024, (g, w) => {
    const r = w / 2;
    const grd = g.createRadialGradient(r, r * 0.95, 0, r, r, r);
    grd.addColorStop(0, '#63c24a'); grd.addColorStop(0.7, '#43a23a'); grd.addColorStop(1, '#2e7f2e');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2600; i++) { // grass texture
      g.fillStyle = `rgba(${40 + rnd() * 70},${110 + rnd() * 90},${30 + rnd() * 40},0.32)`;
      g.fillRect(rnd() * w, rnd() * w, 2, 4 + rnd() * 4);
    }
    g.globalAlpha = 0.06; g.fillStyle = '#ffffff'; // mown stripes
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, w);
    g.globalAlpha = 1;
    // soft ambient occlusion where the building stands
    const ao = g.createRadialGradient(PX(0), PX(-0.48), 40, PX(0), PX(-0.48), 470);
    ao.addColorStop(0, 'rgba(0,30,0,0.35)'); ao.addColorStop(1, 'rgba(0,30,0,0)');
    g.fillStyle = ao; g.fillRect(0, 0, w, w);
    // the entrance plaza and the path to the front edge
    g.fillStyle = plaza; g.strokeStyle = 'rgba(120,90,50,0.45)'; g.lineWidth = 3;
    if (grand) {
      g.beginPath(); g.moveTo(PX(-0.22), PX(1.0)); g.lineTo(PX(0.22), PX(1.0)); g.lineTo(PX(0.5), PX(-0.24)); g.lineTo(PX(-0.5), PX(-0.24)); g.closePath(); g.fill();
      for (let y = PX(-0.24); y < PX(1); y += 34) { g.beginPath(); g.moveTo(PX(-0.6), y); g.lineTo(PX(0.6), y); g.stroke(); }
      const lg = g.createLinearGradient(0, PX(-0.24), 0, PX(1)); lg.addColorStop(0, 'rgba(255,236,170,0.7)'); lg.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = lg; g.fillRect(PX(-0.08), PX(-0.24), PX(0.08) - PX(-0.08), PX(1) - PX(-0.24));
    } else {
      rr(g, PX(-0.34), PX(-0.3), PX(0.34) - PX(-0.34), PX(0.02) - PX(-0.3), 30); g.fill(); g.stroke();
      for (let i = 0; i <= 22; i++) {
        const t = i / 22, y = PX(0.02 + t * 0.98), x = PX(Math.sin(t * 2.6) * 0.05 * t), wd = 70 + t * 30;
        rr(g, x - wd / 2, y - 12, wd, 20, 6); g.fill(); g.stroke();
      }
    }
    if (art) art(g);
    // flowerbeds along the front of the building
    for (const s of [-1, 1]) {
      g.fillStyle = '#6b4a2a'; rr(g, PX(s * 0.62) - 90, PX(-0.16) - 16, 180, 32, 14); g.fill();
      for (let i = 0; i < 40; i++) {
        g.fillStyle = ['#ff6b8a', '#ffd84a', '#ffffff', '#c58aff', '#ff9a3d'][i % 5];
        g.beginPath(); g.arc(PX(s * 0.62) - 82 + rnd() * 164, PX(-0.16) - 10 + rnd() * 20, 4 + rnd() * 3, 0, TAU); g.fill();
      }
    }
    for (let i = 0; i < 220; i++) { // wild flowers
      const x = rnd() * w, y = rnd() * w;
      if (Math.hypot(x - r, y - r) > r - 24 || Math.abs(x - 512) < 120) continue;
      g.fillStyle = ['#ff6b8a', '#ffd84a', '#ffffff', '#c58aff', '#ff9a3d'][i % 5];
      g.beginPath(); g.arc(x, y, 3 + rnd() * 4, 0, TAU); g.fill();
    }
  });
}

/** A leafy tree (clusters of soft foliage) or a conifer. */
function tree(s = 1, tone = '#3f9e45', kind = 'round') {
  const t = new THREE.Group();
  const trunk = std('#6e4424', 0.05, 0.9);
  if (kind === 'pine') {
    t.add(at(cyl(0.012, 0.018, 0.08, trunk, 7), 0, 0.04, 0));
    const m = std('#2f7d3e', 0.1, 0.8);
    [[0.09, 0.12, 0.1], [0.07, 0.1, 0.17], [0.045, 0.08, 0.23]].forEach(([r, h, y]) => t.add(at(new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), m), 0, y, 0)));
  } else {
    t.add(at(cyl(0.014, 0.024, 0.16, trunk, 7), 0, 0.08, 0));
    const c = col(tone);
    const shades = [c.clone(), c.clone().offsetHSL(0.02, 0, 0.06), c.clone().offsetHSL(-0.02, 0, -0.05)].map((x) => std(`#${x.getHexString()}`, 0.1, 0.85));
    [[0, 0.22, 0, 0.09], [-0.06, 0.18, 0.02, 0.07], [0.06, 0.19, -0.02, 0.075], [0.01, 0.28, 0.01, 0.065], [0.02, 0.2, 0.06, 0.06]].forEach(([x, y, z, r], i) => {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), shades[i % 3]);
      leaf.position.set(x, y, z);
      t.add(leaf);
    });
  }
  t.scale.setScalar(s);
  return t;
}
const hedge = (w, tone = '#2f8a3a') => { const h = box(w, 0.045, 0.045, std(tone, 0.08, 0.9)); h.position.y = 0.022; return grp(h); };
function lamp() {
  const l = new THREE.Group();
  l.add(at(cyl(0.004, 0.006, 0.14, std('#2a2e3a', 0.1, 0.4, 0.6), 6), 0, 0.07, 0));
  l.add(at(ball(0.012, glow('#ffe2a0', 2.2), 10), 0, 0.146, 0));
  return l;
}
function bench() {
  const b = new THREE.Group(), wd = std('#a8683a', 0.1, 0.8), mt = std('#2a2e3a', 0.1, 0.4, 0.6);
  b.add(at(box(0.08, 0.006, 0.025, wd), 0, 0.025, 0), at(box(0.08, 0.02, 0.004, wd), 0, 0.04, -0.012));
  for (const x of [-0.034, 0.034]) b.add(at(box(0.004, 0.025, 0.022, mt), x, 0.012, 0));
  return b;
}

// ---------------------------------------------------------------- the school building
function facadeTex(w, h, { wall, trim, floors = 2, door = false, glass = false, stone = false }) {
  const W = 1024, H = Math.min(1024, Math.round(1024 * h / w));
  return canvasTex(W, H, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (stone) { g.strokeStyle = 'rgba(0,0,0,0.06)'; g.lineWidth = 2; for (let y = 0; y < H; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
    g.fillStyle = trim; g.fillRect(0, H - 18, W, 18); g.fillRect(0, 0, W, 12);
    const fh = (H - 30) / floors;
    for (let f = 0; f < floors - 1; f++) g.fillRect(0, 12 + fh * (f + 1) - 3, W, 6);
    const n = Math.max(2, Math.round(w * 9));
    const gap = W / n;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const cx = gap * (i + 0.5);
      if (door && f === floors - 1 && Math.abs(cx - W / 2) < gap * 0.9) continue;
      const ww = gap * (glass ? 0.8 : 0.52), hh = fh * (glass ? 0.74 : 0.56), x = cx - ww / 2, y = 12 + fh * f + fh * (glass ? 0.12 : 0.2);
      const lg = g.createLinearGradient(0, y, 0, y + hh);
      if (glass) { lg.addColorStop(0, '#bfe6ff'); lg.addColorStop(0.5, '#6fb4e8'); lg.addColorStop(1, '#ffe3a0'); } else { lg.addColorStop(0, '#fff4c0'); lg.addColorStop(1, '#ffbf55'); }
      g.fillStyle = 'rgba(40,30,20,0.85)'; g.fillRect(x - 5, y - 5, ww + 10, hh + 10);
      g.fillStyle = lg; g.fillRect(x, y, ww, hh);
      g.strokeStyle = 'rgba(40,30,20,0.85)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + hh); if (!glass) { g.moveTo(x, y + hh * 0.45); g.lineTo(x + ww, y + hh * 0.45); } g.stroke();
      if (!glass) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x - 6, y + hh + 4, ww + 12, 6); }
    }
    if (door) {
      const dw = gap * 1.3, dh = fh * 0.86, dx = W / 2 - dw / 2, dy = H - 18 - dh;
      g.fillStyle = '#5a3a20'; rr(g, dx - 10, dy - 10, dw + 20, dh + 10, dw / 2); g.fill();
      const dg = g.createRadialGradient(W / 2, dy + dh * 0.65, 8, W / 2, dy + dh * 0.6, dh);
      dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.4, '#fff0b8'); dg.addColorStop(1, '#ffae3a');
      g.fillStyle = dg; rr(g, dx, dy, dw, dh, dw / 2 - 4); g.fill();
      g.strokeStyle = 'rgba(90,58,32,0.8)'; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, dy + 10); g.lineTo(W / 2, dy + dh); g.stroke();
    }
  });
}
function signTex(title, sub) {
  return canvasTex(768, 300, (g, W, H) => {
    const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, '#1c3a9e'); lg.addColorStop(1, '#0f2470');
    g.fillStyle = '#e8b54a'; rr(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.fillStyle = lg; rr(g, 16, 16, W - 32, H - 32, 20); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = 96; g.font = FONT(800, px); while (g.measureText(title).width > W - 70 && px > 40) { px -= 4; g.font = FONT(800, px); }
    g.fillStyle = '#ffd95a'; g.fillText(title, W / 2, H * 0.38);
    g.fillStyle = '#ffe9a8'; g.font = FONT(700, 70); g.fillText(sub, W / 2, H * 0.73);
  });
}
function flagOn(parent, x, y, z) {
  const flag = new THREE.Group();
  flag.add(at(cyl(0.004, 0.004, 0.2, std('#d8dde6', 0.15, 0.3, 0.6), 6), 0, 0.1, 0));
  const flagT = canvasTex(256, 160, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b3fa8'; g.font = FONT(900, 92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', W / 2, H / 2 + 4);
  });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.062, 10, 1), new THREE.MeshStandardMaterial({ map: flagT, emissive: '#ffffff', emissiveMap: flagT, emissiveIntensity: 0.45, side: THREE.DoubleSide }));
  cloth.position.set(0.052, 0.165, 0);
  const p0 = cloth.geometry.attributes.position;
  const x0 = Float32Array.from({ length: p0.count }, (_, i) => p0.getX(i));
  flag.add(cloth);
  flag.position.set(x, y, z);
  parent.add(flag);
  return (u) => {
    for (let i = 0; i < p0.count; i++) p0.setZ(i, Math.sin(x0[i] * 60 - u * 5) * 0.09 * (x0[i] + 0.05));
    p0.needsUpdate = true;
  };
}

/**
 * The main school: a central block with an entrance tower (clock, level sign, door, canopy,
 * steps, ALS flag), two wings angled towards the front, roofs and rooftop details.
 */
function school(o) {
  const { title, sub, wall, trim, roofC, roof = 'pitched', glass = false, columns = false, dome = false, stone = false } = o;
  const b = new THREE.Group();
  const roofM = std(roofC, 0.15, 0.55);
  const topM = std(roof === 'pitched' ? wall : '#d9dde6', 0.1, 0.8);
  const block = (w, h, d, door, floors) => {
    const m = texBox(w, h, d, texM(facadeTex(w, h, { wall, trim, floors, door, glass, stone }), 0.42, 0.7), texM(facadeTex(d, h, { wall, trim, floors, glass, stone }), 0.42, 0.7), topM);
    m.position.y = h / 2;
    const g = grp(m);
    if (roof === 'pitched') {
      const pr = prism(d + 0.05, d * 0.5, w + 0.05, roofM);
      pr.rotation.y = Math.PI / 2; pr.position.y = h;
      g.add(pr);
    } else {
      g.add(at(box(w + 0.025, 0.02, d + 0.025, roofM), 0, h + 0.01, 0));
    }
    return g;
  };
  // central block and wings
  const main = block(0.84, 0.32, 0.28, false, 2);
  b.add(main);
  for (const s of [-1, 1]) {
    const wing = block(0.36, 0.24, 0.24, false, 2);
    wing.position.set(s * 0.55, 0, 0.12);
    wing.rotation.y = -s * 0.42;
    b.add(wing);
    if (roof !== 'pitched') { // rooftop units and solar panels on the wings
      wing.add(at(box(0.08, 0.03, 0.06, std('#b8c0cc', 0.1, 0.5, 0.4)), 0.08, 0.265, -0.04));
      if (o.solar) for (let i = 0; i < 3; i++) { const p = box(0.07, 0.004, 0.05, std('#1d3a7a', 0.3, 0.2, 0.5)); p.position.set(-0.11 + i * 0.075, 0.27, 0.04); p.rotation.x = -0.35; wing.add(p); }
    }
  }
  if (roof !== 'pitched' && o.solar) for (let i = 0; i < 6; i++) { const p = box(0.09, 0.004, 0.06, std('#1d3a7a', 0.3, 0.2, 0.5)); p.position.set(-0.36 + i * 0.075 + (i > 2 ? 0.27 : 0), 0.345, -0.05); p.rotation.x = -0.35; main.add(p); }
  // the entrance tower
  const tw = 0.26, th = 0.44, td = 0.3;
  const tower = block(tw, th, td, true, 2);
  tower.position.z = 0.06;
  b.add(tower);
  if (roof === 'pitched') {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 4), roofM);
    cap.rotation.y = Math.PI / 4; cap.position.set(0, th + 0.08, 0.06);
    b.add(cap);
  }
  if (dome) {
    b.add(at(cyl(0.1, 0.11, 0.05, std(wall, 0.12, 0.7), 24), 0, th + 0.045, 0.06));
    b.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 12, 0, TAU, 0, Math.PI / 2), std('#c9d6e8', 0.2, 0.3, 0.7)), 0, th + 0.07, 0.06));
  }
  // the clock on the tower
  const em = new THREE.Mesh(new THREE.CircleGeometry(0.04, 32), texM(canvasTex(256, 256, (g) => {
    g.fillStyle = '#f6f0e0'; g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.fill();
    g.strokeStyle = '#c89a3a'; g.lineWidth = 14; g.stroke();
    g.strokeStyle = '#1b2b6a'; g.lineWidth = 10; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke(); }
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.moveTo(128, 128); g.lineTo(176, 140); g.stroke();
  }), 0.6));
  em.position.set(0, th - 0.06, 0.06 + td / 2 + 0.002);
  b.add(em);
  // the level sign over the entrance
  const sign = texBox(0.3, 0.117, 0.014, texM(signTex(title, sub), 0.9), std('#e8b54a', 0.35, 0.4), std('#e8b54a', 0.35, 0.4));
  sign.position.set(0, th * 0.62, 0.06 + td / 2 + (columns ? 0.075 : 0.012));
  b.add(sign);
  // canopy or portico, and steps
  const fz = 0.06 + td / 2;
  if (columns) {
    const cm = std('#f6ecd8', 0.15, 0.45);
    for (let i = 0; i < 4; i++) b.add(at(cyl(0.011, 0.013, th * 0.48, cm, 12), -0.105 + i * 0.07, th * 0.24, fz + 0.06));
    const ped = prism(0.3, 0.06, 0.09, cm); ped.position.set(0, th * 0.48 + 0.012, fz + 0.04); b.add(ped);
    b.add(at(box(0.3, 0.014, 0.09, cm), 0, th * 0.48 + 0.006, fz + 0.04));
  } else {
    b.add(at(box(0.2, 0.01, 0.07, std(trim, 0.2, 0.5)), 0, 0.15, fz + 0.035));
    for (const x of [-0.09, 0.09]) b.add(at(cyl(0.004, 0.004, 0.15, std('#e8e8e8', 0.1, 0.4, 0.5), 6), x, 0.075, fz + 0.065));
  }
  for (let s = 0; s < 3; s++) b.add(at(box(0.22 + s * 0.04, 0.01, 0.025, std('#e6dccb', 0.1, 0.7)), 0, 0.005 + (2 - s) * 0.01, fz + 0.012 + s * 0.022));
  const wave = flagOn(b, 0, th + (roof === 'pitched' ? 0.16 : dome ? 0.17 : 0.02), 0.06);
  b.userData.idle = (o2, u) => wave(u);
  return b;
}

/** The campus base shared by all four levels: building, door light, grounds, trees, lamps and benches. */
function campus(ctx, signOpts, { plaza, grand = false, art = null, trees = [] } = {}) {
  const group = new THREE.Group();
  const st = stage(group);
  const bld = school(signOpts);
  bld.position.set(0, 0, -0.5);
  st.add(bld, { at: 0, lift: 0.4, idle: bld.userData.idle, shadow: [1.5, 0.75, 0.5] });
  const door = glowSprite(ctx.glowTex, col('#ffd27a'), 0.5, 0.6);
  door.position.set(0, 0.12, -0.26);
  st.add(door, { at: 0.12, lift: 0 });
  for (const [x, z, s, tone, kind] of trees) {
    const t = tree(s, tone, kind);
    t.position.set(x, 0, z);
    t.rotation.y = rnd() * TAU;
    st.add(t, { at: 0.05 + rnd() * 0.2, lift: 0.15, shadow: [0.22 * s, 0.22 * s, 0.45] });
  }
  for (const s of [-1, 1]) {
    const h = hedge(0.18); h.position.set(s * 0.62, 0, -0.07); h.rotation.y = -s * 0.42;
    st.add(h, { at: 0.1, lift: 0.05 });
    for (const z of [0.18, 0.5]) { const l = lamp(); l.position.set(s * 0.11, 0, z); st.add(l, { at: 0.2, lift: 0.1 }); }
    const bn = bench(); bn.position.set(s * 0.2, 0, 0.06); bn.rotation.y = s * 0.3;
    st.add(bn, { at: 0.25, lift: 0.05 });
  }
  return { group, st, floorTex: lawnTex({ plaza, grand, art }) };
}

// ---------------------------------------------------------------- learning objects
function toyBlock(ch, bg, s = 0.1) {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 14; g.strokeRect(14, 14, 228, 228);
    g.font = FONT(900, 178); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.fillText(ch, 128, 140);
  });
  return new THREE.Mesh(new THREE.BoxGeometry(s, s, s), texM(t, 0.35, 0.5));
}
function board(w, h, draw, frameC = '#7a5a3a', res = 512) {
  const f = std(frameC, 0.15, 0.6);
  return texBox(w, h, 0.012, texM(canvasTex(res, Math.round(res * h / w), draw), 0.55), f, f);
}
function easel(bd, legH = 0.14) {
  const g = new THREE.Group();
  const m = std('#7a5a3a', 0.08, 0.8);
  for (const s of [-1, 1]) { const l = cyl(0.005, 0.005, legH + 0.12, m, 6); l.position.set(s * bd.geometry.parameters.width * 0.38, (legH + 0.12) / 2, -0.01); l.rotation.z = s * 0.05; g.add(l); }
  bd.position.y = legH + 0.05;
  g.add(bd);
  return g;
}
const mathBoard = (w = 0.26) => easel(board(w, w * 0.62, (g, W, H) => {
  g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f4a3a'; g.fillRect(14, 14, W - 28, H - 28);
  g.strokeStyle = '#f2f2e8'; g.lineWidth = 5; g.beginPath(); g.moveTo(130, 140); g.lineTo(380, 140); g.lineTo(380, 48); g.closePath(); g.stroke();
  g.fillStyle = '#f2f2e8'; g.font = FONT(700, 48); g.textAlign = 'center'; g.fillText('a² + b² = c²', W / 2, H - 52);
}));
function flask(liq, s = 1) {
  const f = new THREE.Group();
  const pts = [[0, 0], [0.034, 0.002], [0.036, 0.014], [0.012, 0.06], [0.011, 0.085]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  f.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), glassM('#e6f6ff', 0.32)));
  f.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.03 * s, 0.03 * s, 20), glow(liq, 1.3)), 0, 0.015 * s, 0));
  return f;
}
function labTable(n = 3) {
  const t = new THREE.Group();
  t.add(at(box(0.24, 0.012, 0.11, std('#eef2f8', 0.12, 0.3)), 0, 0.07, 0));
  for (const x of [-0.11, 0.11]) for (const z of [-0.045, 0.045]) t.add(at(box(0.008, 0.07, 0.008, std('#5a6478', 0.05, 0.4, 0.5)), x, 0.035, z));
  ['#3fa8ff', '#5ad8ff', '#c05aff', '#5fd38d'].slice(0, n).forEach((c, i) => t.add(at(flask(c, i === 1 ? 1.25 : 1), -0.08 + i * 0.055, 0.076, (i % 2) * 0.02)));
  return t;
}
function microscope() {
  const m = new THREE.Group();
  const w = std('#f0f2f6', 0.15, 0.4), k = std('#2a2e3a', 0.08, 0.5);
  m.add(at(box(0.07, 0.012, 0.05, w), 0, 0.006, 0));
  const arm = box(0.016, 0.09, 0.016, w); arm.position.set(-0.02, 0.05, -0.012); arm.rotation.z = 0.15; m.add(arm);
  const tube = cyl(0.009, 0.011, 0.07, k, 10); tube.position.set(0.004, 0.09, 0); tube.rotation.z = -0.5; m.add(tube);
  m.add(at(box(0.04, 0.005, 0.04, k), 0.01, 0.04, 0));
  m.scale.setScalar(1.4);
  return m;
}
function atomModel(ctx, s = 1) {
  const a = new THREE.Group();
  const core = ball(0.02 * s, glow('#5ab0ff', 1.8), 14);
  core.add(glowSprite(ctx.glowTex, C.cyan, 0.12 * s, 0.6));
  a.add(core);
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Group();
    o.rotation.set(deg(70), deg(i * 60), 0);
    o.add(new THREE.Mesh(new THREE.TorusGeometry(0.07 * s, 0.0035 * s, 6, 56), goldM()));
    const e = ball(0.008 * s, glow('#ffffff', 2), 8);
    o.add(e);
    a.add(o);
    orbits.push({ e, ph: i * 2.1 });
  }
  const g = new THREE.Group();
  const hgt = 0.24;
  a.position.y = hgt;
  g.add(a, at(cyl(0.005, 0.008, hgt - 0.07 * s, goldM(), 8), 0, (hgt - 0.07 * s) / 2, 0), at(cyl(0.03, 0.036, 0.012, std('#2a2e3a', 0.08, 0.4, 0.5), 20), 0, 0.006, 0));
  g.userData.spin = (u) => { a.rotation.y = u * 0.6; for (const o of orbits) { const t = u * 2 + o.ph; o.e.position.set(Math.cos(t) * 0.07 * s, Math.sin(t) * 0.07 * s, 0); } };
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
    const side = std(c, 0.15, 0.6);
    const b = texBox(w - i * 0.004, 0.026, 0.085, texM(t, 0.6), side, std('#f4efe2', 0.15, 0.7));
    b.position.set((rnd() - 0.5) * 0.008, 0.013 + i * 0.027, 0);
    b.rotation.y = (rnd() - 0.5) * 0.08;
    g.add(b);
  });
  return g;
}
function telescope() {
  const t = new THREE.Group();
  const m = std('#e6eaf2', 0.15, 0.35, 0.3), k = std('#2a2e3a', 0.08, 0.6);
  for (let i = 0; i < 3; i++) { const l = cyl(0.004, 0.004, 0.13, k, 6); const a = (i / 3) * TAU; l.position.set(Math.cos(a) * 0.03, 0.06, Math.sin(a) * 0.03); l.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); t.add(l); }
  const tube = new THREE.Group();
  tube.add(cyl(0.02, 0.016, 0.16, m, 16), at(cyl(0.023, 0.023, 0.02, k, 16), 0, 0.08, 0));
  tube.rotation.z = -0.9; tube.position.y = 0.14;
  t.add(tube);
  t.scale.setScalar(1.2);
  return t;
}
function deskGlobe() {
  const globe = new THREE.Group();
  const gl = ball(0.045, std('#2a7bd8', 0.25, 0.4), 20);
  gl.position.y = 0.1;
  globe.add(gl, at(cyl(0.004, 0.004, 0.06, goldM(), 6), 0, 0.03, 0), at(cyl(0.028, 0.034, 0.01, goldM(), 16), 0, 0.005, 0));
  const mer = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.003, 6, 32, Math.PI * 1.4), goldM());
  mer.position.y = 0.1; mer.rotation.z = 0.4;
  globe.add(mer);
  globe.userData.gl = gl;
  return globe;
}
function dnaHelix(n = 18, r = 0.032) {
  const dna = new THREE.Group();
  const nA = std('#ff9a3d', 0.35, 0.4), nB = std('#3fa8ff', 0.35, 0.4), rung = std('#f2f2f2', 0.2);
  for (let i = 0; i < n; i++) {
    const a = i * 0.55, y = 0.03 + i * 0.015;
    dna.add(at(ball(0.009, nA, 8), Math.cos(a) * r, y, Math.sin(a) * r), at(ball(0.009, nB, 8), -Math.cos(a) * r, y, -Math.sin(a) * r));
    const rg = cyl(0.0025, 0.0025, r * 2, rung, 4); rg.position.y = y; rg.rotation.set(0, -a, Math.PI / 2); dna.add(rg);
  }
  dna.add(at(cyl(0.035, 0.04, 0.02, std('#2a2e3a', 0.08, 0.4, 0.5), 20), 0, 0.01, 0));
  return dna;
}
/** A small labelled sign marking a learning zone. */
function zoneSign(label, c) {
  return easel(board(0.16, 0.06, (g, W, H) => {
    g.fillStyle = c; g.fillRect(0, 0, W, H);
    let px = 92; g.font = FONT(900, px); while (g.measureText(label).width > W - 40 && px > 40) { px -= 4; g.font = FONT(900, px); }
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, W / 2, H / 2 + 6);
  }, '#ffffff'), 0.03);
}
const tick = (st) => (u, dt, reduced, open) => st.update(u, dt, reduced, open);

// ---------------------------------------------------------------- Primary (Classes 1–5)
export function buildPrimary(ctx) {
  const art = (g) => {
    // ABC zone mat (left), 123 zone mat (right), a hopscotch and the playground sand
    [[-0.56, 0.34, '#ffcf3a'], [0.56, 0.32, '#4fb4ff']].forEach(([x, z, c]) => { g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(PX(x), PX(z), 120, 92, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); });
    const hc = ['#e5484d', '#ffb400', '#2fb36b', '#1f8bff', '#8f5cff', '#ff7ad1'];
    for (let i = 0; i < 6; i++) { g.fillStyle = hc[i]; const x = PX(-0.2 + (i % 2) * 0.07), y = PX(0.84 - Math.floor(i / 2) * 0.08); g.fillRect(x, y, 32, 36); g.fillStyle = '#fff'; g.font = FONT(900, 24); g.fillText(String(i + 1), x + 9, y + 27); }
    g.fillStyle = '#f0d9a2'; g.beginPath(); g.ellipse(PX(-0.66), PX(0.0), 100, 80, 0.4, 0, TAU); g.fill();
  };
  const { group, st, floorTex } = campus(ctx, { title: 'Primary', sub: 'Classes 1 – 5', wall: '#f7cf98', trim: '#2f6fd0', roof: 'pitched', roofC: '#d9443a' },
    { plaza: '#f0dcb0', art, trees: [[-0.42, -0.84, 1.2], [0.42, -0.85, 1.25], [-0.86, -0.36, 1.1], [0.88, -0.34, 1.1, '#46a84a', 'pine'], [-0.92, 0.24, 0.9], [0.93, 0.18, 0.95]] });
  // ABC zone: giant toy blocks
  const abc = grp(at(toyBlock('A', '#e5484d', 0.12), -0.065, 0.06, 0), at(toyBlock('B', '#2fb36b', 0.12), 0.065, 0.06, 0), at(toyBlock('C', '#f5b400', 0.12), 0, 0.18, 0.005), at(toyBlock('D', '#1f8bff', 0.09), 0.17, 0.045, 0.06));
  abc.position.set(-0.58, 0, 0.32); abc.rotation.y = 0.45;
  st.add(abc, { at: 0.35, lift: 0.3, shadow: [0.42, 0.28] });
  const za = zoneSign('ABC', '#e5484d'); za.position.set(-0.36, 0, 0.54); za.rotation.y = 0.4;
  st.add(za, { at: 0.5 });
  // 123 zone: number blocks and an abacus
  const n123 = grp(at(toyBlock('1', '#e5484d', 0.12), -0.065, 0.06, 0), at(toyBlock('2', '#1f8bff', 0.12), 0.065, 0.06, 0), at(toyBlock('3', '#f5b400', 0.12), 0, 0.18, 0));
  n123.position.set(0.5, 0, 0.28); n123.rotation.y = -0.45;
  st.add(n123, { at: 0.4, lift: 0.3, shadow: [0.34, 0.24] });
  const abacus = new THREE.Group();
  const fr = std('#a8683a', 0.08, 0.7);
  for (const x of [-0.08, 0.08]) abacus.add(at(box(0.008, 0.14, 0.008, fr), x, 0.07, 0));
  ['#e5484d', '#ffb400', '#2fb36b', '#1f8bff'].forEach((c, r) => {
    const y = 0.035 + r * 0.03;
    const rod = cyl(0.002, 0.002, 0.16, std('#d8dde6', 0.1, 0.3, 0.6), 4); rod.position.y = y; rod.rotation.z = Math.PI / 2; abacus.add(rod);
    for (let i = 0; i < 5; i++) abacus.add(at(ball(0.011, std(c, 0.25, 0.4), 10), -0.065 + i * 0.019 + (i > 2 - (r % 3) ? 0.03 : 0), y, 0));
  });
  abacus.position.set(0.74, 0, 0.4); abacus.rotation.y = -0.7;
  st.add(abacus, { at: 0.45, shadow: [0.2, 0.08] });
  const zn = zoneSign('123', '#1f8bff'); zn.position.set(0.34, 0, 0.54); zn.rotation.y = -0.4;
  st.add(zn, { at: 0.5 });
  // playground: tower with roof and slide, swings, seesaw
  const play = new THREE.Group();
  const post = std('#f2f2f2', 0.12, 0.5);
  for (const [x, z] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]]) play.add(at(cyl(0.007, 0.007, 0.24, post, 6), x, 0.12, z));
  play.add(at(box(0.14, 0.014, 0.14, std('#2f6fd0', 0.2)), 0, 0.12, 0));
  for (const z of [-0.07, 0.07]) play.add(at(box(0.14, 0.035, 0.006, std('#ffb400', 0.25)), 0, 0.145, z));
  const pr = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.08, 4), std('#e0453a', 0.22));
  pr.rotation.y = Math.PI / 4; pr.position.y = 0.28;
  play.add(pr);
  const slide = box(0.2, 0.006, 0.06, std('#ffc21a', 0.3, 0.35));
  slide.position.set(0.14, 0.064, 0); slide.rotation.z = -0.6;
  play.add(slide);
  for (let i = 0; i < 4; i++) play.add(at(box(0.05, 0.006, 0.012, std('#e5484d', 0.2)), -0.09, 0.02 + i * 0.03, 0));
  play.position.set(-0.72, 0, -0.02); play.rotation.y = 0.9;
  st.add(play, { at: 0.2, lift: 0.25, shadow: [0.36, 0.24] });
  const swing = new THREE.Group();
  const sm = std('#8f5cff', 0.2, 0.5);
  for (const x of [-0.08, 0.08]) swing.add(at(cyl(0.005, 0.005, 0.17, sm, 6), x, 0.085, 0));
  const bar = cyl(0.005, 0.005, 0.17, sm, 6); bar.position.y = 0.168; bar.rotation.z = Math.PI / 2; swing.add(bar);
  const seats = [];
  for (const x of [-0.035, 0.035]) {
    const p = new THREE.Group(); p.position.set(x, 0.165, 0);
    p.add(at(cyl(0.0012, 0.0012, 0.1, std('#d8dde6', 0.1), 4), 0, -0.05, 0), at(box(0.03, 0.005, 0.018, std('#ff6b8a', 0.25)), 0, -0.1, 0));
    swing.add(p); seats.push(p);
  }
  swing.position.set(-0.42, 0, 0.08); swing.rotation.y = 0.5;
  st.add(swing, { at: 0.3, shadow: [0.22, 0.12], idle: (o, u) => { seats[0].rotation.x = Math.sin(u * 2.2) * 0.45; seats[1].rotation.x = Math.sin(u * 2.2 + 1.5) * 0.45; } });
  const saw = new THREE.Group();
  saw.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.035, 3), std('#2fb36b', 0.2)), 0, 0.017, 0));
  const plank = box(0.18, 0.008, 0.025, std('#ffb400', 0.25)); plank.position.y = 0.036;
  saw.add(plank);
  saw.position.set(-0.84, 0, 0.32); saw.rotation.y = 0.9;
  st.add(saw, { at: 0.35, shadow: [0.2, 0.06], idle: (o, u) => { plank.rotation.z = Math.sin(u * 1.6) * 0.18; } });
  // picket fence round the front edge
  const fence = new THREE.Group();
  const fc = ['#e5484d', '#ffb400', '#2fb36b', '#1f8bff', '#8f5cff', '#ff7ad1'];
  for (let i = 0; i < 16; i++) {
    const a = deg(205 + i * 8.2);
    if (Math.abs(a - deg(270)) < deg(9)) continue; // the gap for the path
    const p = box(0.022, 0.08, 0.008, std(fc[i % 6], 0.2));
    p.position.set(Math.cos(a) * 0.95, 0.04, -Math.sin(a) * 0.95); p.rotation.y = a + Math.PI / 2;
    fence.add(p);
  }
  st.add(fence, { at: 0.3, lift: 0.1, float: true });
  // floating shapes and a star buddy
  [[new THREE.SphereGeometry(0.03, 16, 12), '#3fd8ff', 0.2, 0.66], [new THREE.ConeGeometry(0.032, 0.06, 3), '#ffb400', 0.3, 0.74], [new THREE.TorusGeometry(0.026, 0.01, 10, 24), '#ff6b6b', -0.3, 0.72]].forEach(([geo, c, x, z], i) => {
    const m = new THREE.Mesh(geo, std(c, 0.35, 0.3));
    m.position.set(x, 0.04, z);
    st.add(m, { at: 0.5 + i * 0.05, idle: (o, u) => { o.rotation.y = u + i; o.position.y += Math.abs(Math.sin(u * 2.4 + i)) * 0.03; } });
  });
  const star = buildSymbol('star', std('#ffd84a', 0.5, 0.3), glow(C.gold, 1.6));
  star.scale.setScalar(0.3);
  star.position.set(0.68, 0.42, -0.14);
  st.add(star, { at: 0.55, lift: 0.3, float: true, idle: (o, u) => { o.rotation.y = u; o.position.y += Math.sin(u * 1.6) * 0.02; } });
  return { group, floorTex, dome: DOME, update: tick(st) };
}

// ---------------------------------------------------------------- Middle (Classes 6–8)
export function buildMiddle(ctx) {
  const art = (g) => {
    // robotics arena (right front) and a maths courtyard grid (left front)
    g.fillStyle = '#2a3550'; rr(g, PX(0.36), PX(0.22), PX(0.8) - PX(0.36), PX(0.58) - PX(0.22), 18); g.fill();
    g.strokeStyle = '#3fd8ff'; g.lineWidth = 4; g.stroke();
    g.strokeStyle = 'rgba(63,216,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc((PX(0.36) + PX(0.8)) / 2, (PX(0.22) + PX(0.58)) / 2, 60, 0, TAU); g.stroke();
    g.fillStyle = '#d9e4ef'; rr(g, PX(-0.82), PX(0.28), PX(-0.4) - PX(-0.82), PX(0.62) - PX(0.28), 18); g.fill();
    g.strokeStyle = 'rgba(31,63,158,0.35)'; g.lineWidth = 2;
    for (let x = PX(-0.82); x < PX(-0.4); x += 22) { g.beginPath(); g.moveTo(x, PX(0.28)); g.lineTo(x, PX(0.62)); g.stroke(); }
    for (let y = PX(0.28); y < PX(0.62); y += 22) { g.beginPath(); g.moveTo(PX(-0.82), y); g.lineTo(PX(-0.4), y); g.stroke(); }
  };
  const { group, st, floorTex } = campus(ctx, { title: 'Middle School', sub: 'Classes 6 – 8', wall: '#f1d7ae', trim: '#2a4f9e', roof: 'flat', roofC: '#36598f', glass: true, solar: true },
    { plaza: '#e3e6ee', art, trees: [[-0.44, -0.86, 1.2], [0.44, -0.86, 1.2], [-0.88, -0.34, 1.05, '#3f9e45', 'pine'], [0.9, -0.3, 1.1], [-0.94, 0.08, 0.9], [0.94, 0.04, 0.9, '#3f9e45', 'pine']] });
  // observatory dome on the left wing
  const obs = grp(at(cyl(0.07, 0.07, 0.04, std('#e8ecf2', 0.1, 0.5), 24), 0, 0.02, 0), at(new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 10, 0, TAU, 0, Math.PI / 2), std('#c9d6e8', 0.15, 0.3, 0.6)), 0, 0.04, 0));
  obs.add(at(box(0.02, 0.06, 0.06, std('#0b1a2c', 0.05)), 0, 0.08, 0.04));
  obs.position.set(-0.53, 0.25 + ground(-0.53, -0.38), -0.38);
  st.add(obs, { at: 0.15, lift: 0.2, float: true });
  // science garden: lab table, microscope, telescope, desk globe
  const lab = labTable(4); lab.position.set(-0.42, 0, 0.08); lab.rotation.y = 0.35;
  st.add(lab, { at: 0.3, shadow: [0.3, 0.16] });
  const mic = microscope(); mic.position.set(-0.28, 0, 0.28); mic.rotation.y = 0.2;
  st.add(mic, { at: 0.38, shadow: [0.1, 0.08] });
  const tel = telescope(); tel.position.set(-0.8, 0, 0.0); tel.rotation.y = 0.6;
  st.add(tel, { at: 0.25, shadow: [0.14, 0.14] });
  const globe = deskGlobe(); globe.position.set(-0.22, 0, 0.62);
  st.add(globe, { at: 0.42, shadow: [0.1, 0.1], idle: (o, u) => { o.userData.gl.rotation.y = u * 0.8; } });
  // maths courtyard: geometry sculptures and the board
  const geoM = [std('#ff9a3d', 0.25, 0.35), std('#3fa8ff', 0.25, 0.35), std('#8f5cff', 0.25, 0.35)];
  [[new THREE.BoxGeometry(0.07, 0.07, 0.07), -0.74, 0.52], [new THREE.ConeGeometry(0.05, 0.09, 4), -0.62, 0.58], [new THREE.IcosahedronGeometry(0.04, 0), -0.5, 0.52]].forEach(([geo, x, z], i) => {
    const m = new THREE.Mesh(geo, geoM[i]);
    const ped = grp(at(cyl(0.03, 0.035, 0.05, std('#eef2f8', 0.1, 0.4), 16), 0, 0.025, 0), at(m, 0, 0.1, 0));
    ped.position.set(x, 0, z);
    st.add(ped, { at: 0.45 + i * 0.04, shadow: [0.09, 0.09], idle: () => { m.rotation.y += 0.01; } });
  });
  const bd = mathBoard(); bd.position.set(-0.64, 0, 0.32); bd.rotation.y = 0.5;
  st.add(bd, { at: 0.35, shadow: [0.24, 0.06] });
  // robotics arena with a robot, and a coding station
  const robot = new THREE.Group();
  const rm = std('#dfe6f2', 0.2, 0.35, 0.3);
  robot.add(at(box(0.06, 0.06, 0.042, rm), 0, 0.05, 0), at(box(0.05, 0.04, 0.04, rm), 0, 0.105, 0));
  for (const s of [-1, 1]) {
    const wheel = cyl(0.014, 0.014, 0.01, std('#2a2e3a', 0.05), 12); wheel.position.set(s * 0.034, 0.015, 0); wheel.rotation.z = Math.PI / 2;
    robot.add(wheel, at(ball(0.007, glow(C.cyan, 2.4), 8), s * 0.012, 0.11, 0.021), at(box(0.01, 0.04, 0.012, std('#2a7bd8', 0.2)), s * 0.04, 0.06, 0));
  }
  robot.add(at(cyl(0.002, 0.002, 0.03, rm, 4), 0, 0.14, 0), at(ball(0.007, glow('#ff6b6b', 2), 8), 0, 0.157, 0));
  robot.position.set(0.58, 0, 0.4);
  st.add(robot, { at: 0.5, shadow: [0.09, 0.07], idle: (o, u) => { const a = u * 0.7; o.position.x = o.userData.base.x + Math.cos(a) * 0.08; o.position.z = o.userData.base.z + Math.sin(a) * 0.06; o.rotation.y = -a; } });
  const code = easel(board(0.18, 0.12, (g, W, H) => {
    g.fillStyle = '#0d1630'; g.fillRect(0, 0, W, H);
    g.font = FONT(800, 46); g.fillStyle = '#3fd8ff'; g.fillText('</>', 24, 62);
    ['#ffb400', '#5fd38d', '#c58aff', '#3fd8ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(40 + (i % 2) * 30, 100 + i * 46, 160 + ((i * 70) % 160), 14); });
  }, '#2a2e3a'), 0.06);
  code.position.set(0.82, 0, 0.16); code.rotation.y = -0.8;
  st.add(code, { at: 0.55, shadow: [0.16, 0.05] });
  const atom = atomModel(ctx, 1.3); atom.position.set(0.66, 0, -0.02);
  st.add(atom, { at: 0.3, shadow: [0.1, 0.1], idle: (o, u) => o.userData.spin(u) });
  const books = bookStack([[null, '#2f6fd0'], [null, '#f59a23'], [null, '#2fb36b'], [null, '#e5484d']]);
  books.position.set(0.26, 0, 0.66); books.rotation.y = -0.3;
  st.add(books, { at: 0.5, shadow: [0.16, 0.12] });
  return { group, floorTex, dome: DOME, update: tick(st) };
}

// ---------------------------------------------------------------- High School (Classes 9–10)
export function buildHigh(ctx) {
  const art = (g) => {
    // four subject courtyards in coloured stone
    [[-0.62, 0.12, '#cfe0ff'], [-0.46, 0.56, '#ffe0cf'], [0.5, 0.56, '#d6f5d6'], [0.62, 0.12, '#eadcff']].forEach(([x, z, c]) => { g.fillStyle = c; g.beginPath(); g.arc(PX(x), PX(z), 92, 0, TAU); g.fill(); g.strokeStyle = 'rgba(31,63,142,0.35)'; g.lineWidth = 4; g.stroke(); });
  };
  const { group, st, floorTex } = campus(ctx, { title: 'High School', sub: 'Classes 9 – 10', wall: '#ecd3ad', trim: '#2a3f8e', roof: 'flat', roofC: '#2d4a8a', columns: true, dome: true, stone: true },
    { plaza: '#e8dcc6', art, trees: [[-0.44, -0.86, 1.25], [0.44, -0.86, 1.25], [-0.9, -0.32, 1.1, '#3f9e45', 'pine'], [0.9, -0.32, 1.1, '#3f9e45', 'pine'], [-0.94, 0.32, 0.85], [0.94, 0.32, 0.85]] });
  // physics: Newton's cradle and an atom
  const cradle = new THREE.Group();
  const fm = goldM();
  for (const x of [-0.08, 0.08]) for (const z of [-0.03, 0.03]) cradle.add(at(cyl(0.003, 0.003, 0.16, fm, 6), x, 0.08, z));
  for (const z of [-0.03, 0.03]) cradle.add(at(box(0.17, 0.004, 0.004, fm), 0, 0.16, z));
  cradle.add(at(box(0.19, 0.01, 0.08, std('#5a3a20', 0.08)), 0, 0.005, 0));
  const swings = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    p.position.set(-0.048 + i * 0.024, 0.16, 0);
    p.add(at(cyl(0.0012, 0.0012, 0.1, std('#cccccc', 0.2), 4), 0, -0.05, 0), at(ball(0.012, std('#d8dde6', 0.2, 0.15, 0.9), 12), 0, -0.105, 0));
    cradle.add(p); swings.push(p);
  }
  cradle.position.set(-0.6, 0, 0.12); cradle.rotation.y = 0.5;
  st.add(cradle, { at: 0.25, shadow: [0.22, 0.1], idle: (o, u) => { const s = Math.sin(u * 3.2); swings[0].rotation.z = Math.min(0, s) * 0.6; swings[4].rotation.z = Math.max(0, s) * 0.6; } });
  const atom = atomModel(ctx, 1.4); atom.position.set(-0.8, 0, 0.2);
  st.add(atom, { at: 0.3, shadow: [0.1, 0.1], idle: (o, u) => o.userData.spin(u) });
  const zp = zoneSign('Physics', '#2a5ad0'); zp.position.set(-0.4, 0, 0.22); zp.rotation.y = 0.5;
  st.add(zp, { at: 0.5 });
  // chemistry: lab table and a molecule model
  const lab = labTable(4); lab.position.set(-0.5, 0, 0.54); lab.rotation.y = 0.4;
  st.add(lab, { at: 0.3, shadow: [0.3, 0.16] });
  const mol = new THREE.Group();
  const cM = std('#2a2e3a', 0.1, 0.4), hM = std('#f2f2f2', 0.2, 0.4), oM = std('#e5484d', 0.25, 0.4);
  const molTop = new THREE.Group(); molTop.position.y = 0.2;
  molTop.add(ball(0.022, cM, 14));
  const v = new THREE.Vector3();
  [[0.05, 0.03, 0, oM], [-0.05, 0.03, 0, hM], [0, -0.04, 0.04, hM], [0, 0.0, -0.05, oM]].forEach(([x, y, z, m]) => {
    molTop.add(at(ball(0.016, m, 12), x, y, z));
    const b = cyl(0.003, 0.003, Math.hypot(x, y, z), std('#d8dde6', 0.1), 5);
    b.position.set(x / 2, y / 2, z / 2);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.set(x, y, z).normalize());
    molTop.add(b);
  });
  mol.add(molTop, at(cyl(0.004, 0.006, 0.17, goldM(), 6), 0, 0.085, 0), at(cyl(0.03, 0.035, 0.012, std('#2a2e3a', 0.08, 0.4, 0.5), 20), 0, 0.006, 0));
  mol.position.set(-0.24, 0, 0.7);
  st.add(mol, { at: 0.4, shadow: [0.1, 0.1], idle: (o, u) => { molTop.rotation.y = u * 0.6; } });
  const zc = zoneSign('Chemistry', '#d33a3a'); zc.position.set(-0.7, 0, 0.72); zc.rotation.y = 0.6;
  st.add(zc, { at: 0.55 });
  // biology: DNA helix, microscope and a small greenhouse
  const dna = dnaHelix(20); dna.position.set(0.42, 0, 0.62);
  st.add(dna, { at: 0.4, shadow: [0.1, 0.1], idle: (o, u) => { o.rotation.y = u * 0.7; } });
  const mic = microscope(); mic.position.set(0.6, 0, 0.52); mic.rotation.y = -0.6;
  st.add(mic, { at: 0.45, shadow: [0.1, 0.08] });
  const gh = grp(at(box(0.16, 0.09, 0.1, glassM('#c8f0d8', 0.35)), 0, 0.045, 0));
  const ghRoof = prism(0.1, 0.04, 0.16, glassM('#c8f0d8', 0.35)); ghRoof.rotation.y = Math.PI / 2; ghRoof.position.y = 0.09; gh.add(ghRoof);
  for (let i = 0; i < 6; i++) gh.add(at(ball(0.014, std('#3fa84a', 0.2, 0.8), 8), -0.06 + i * 0.024, 0.02, (i % 2) * 0.03 - 0.015));
  gh.position.set(0.78, 0, 0.3); gh.rotation.y = -0.9;
  st.add(gh, { at: 0.35, shadow: [0.2, 0.14] });
  const zb = zoneSign('Biology', '#2f9e4a'); zb.position.set(0.68, 0, 0.72); zb.rotation.y = -0.6;
  st.add(zb, { at: 0.55 });
  // mathematics: board and the subject books
  const bd = mathBoard(0.28); bd.position.set(0.6, 0, 0.04); bd.rotation.y = -0.6;
  st.add(bd, { at: 0.3, shadow: [0.26, 0.06] });
  const books = bookStack([['Mathematics', '#1f3f9e'], ['Biology', '#2f9e4a'], ['Chemistry', '#d33a3a'], ['Physics', '#2a5ad0']], 0.19);
  books.position.set(0.26, 0, 0.34); books.rotation.y = -0.25;
  st.add(books, { at: 0.35, shadow: [0.22, 0.12] });
  const zm = zoneSign('Maths', '#1f3f9e'); zm.position.set(0.84, 0, -0.06); zm.rotation.y = -0.9;
  st.add(zm, { at: 0.55 });
  // board-exam preparation stand
  const prep = easel(board(0.18, 0.13, (g, W, H) => {
    g.fillStyle = '#f6f2e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f3f9e'; g.font = FONT(800, 44); g.fillText('Board exam prep', 22, 60);
    ['Practice tests', 'Revision plan', 'Progress'].forEach((t, i) => {
      g.strokeStyle = '#2f9e4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, 126 + i * 66); g.lineTo(44, 142 + i * 66); g.lineTo(70, 110 + i * 66); g.stroke();
      g.fillStyle = '#2a2e3a'; g.font = FONT(600, 36); g.fillText(t, 90, 140 + i * 66);
    });
  }, '#2a3f8e'), 0.06);
  prep.position.set(-0.24, 0, 0.4); prep.rotation.y = 0.25;
  st.add(prep, { at: 0.5, shadow: [0.18, 0.06] });
  return { group, floorTex, dome: DOME, update: tick(st) };
}

// ---------------------------------------------------------------- Higher Secondary (Classes 11–12)
export function buildHigher(ctx) {
  const art = (g) => {
    // three stream zones: Science (left), Commerce (front), Humanities (right)
    [[-0.6, 0.34, '#2f3fb8'], [0, 0.7, '#e0862a'], [0.6, 0.34, '#7a3ab8']].forEach(([x, z, c]) => { g.fillStyle = c; g.globalAlpha = 0.35; g.beginPath(); g.arc(PX(x), PX(z), 110, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 5; g.stroke(); });
  };
  const { group, st, floorTex } = campus(ctx, { title: 'Higher Secondary', sub: 'Classes 11 – 12', wall: '#f1dcb8', trim: '#1f3a8e', roof: 'flat', roofC: '#1f3a7a', columns: true, glass: true, stone: true },
    { plaza: '#efe2c6', grand: true, art, trees: [[-0.46, -0.86, 1.2, '#3f9e45', 'pine'], [0.46, -0.86, 1.2, '#3f9e45', 'pine'], [-0.94, -0.1, 1.0], [0.94, -0.1, 1.0]] });
  // the cap emblem over the entrance, and glass wing extensions
  const cap = buildSymbol('cap', std('#1b2b6a', 0.25, 0.4), glow(C.gold, 1.6));
  cap.scale.setScalar(0.24);
  cap.position.set(0, 0.62, -0.44);
  st.add(cap, { at: 0.6, lift: 0.2, float: true, idle: (o, u) => { o.rotation.y = u * 0.7; o.position.y += Math.sin(u * 1.4) * 0.01; } });
  for (const s of [-1, 1]) {
    const wing = grp(at(box(0.2, 0.18, 0.18, glassM('#9fd6ff', 0.5)), 0, 0.09, 0), at(box(0.21, 0.012, 0.19, std('#1f3a7a', 0.15)), 0, 0.186, 0));
    for (let i = 0; i < 3; i++) wing.add(at(box(0.004, 0.18, 0.004, std('#d8dde6', 0.15)), -0.09 + i * 0.09, 0.09, 0.091));
    wing.position.set(s * 0.84, 0, -0.32); wing.rotation.y = -s * 0.9;
    st.add(wing, { at: 0.08, lift: 0.25, shadow: [0.3, 0.26] });
  }
  // Science zone: glass lab with a DNA hologram, flasks and a microscope
  const lab = new THREE.Group();
  lab.add(at(box(0.26, 0.16, 0.16, glassM('#bfe9ff', 0.26)), 0, 0.08, 0), at(box(0.27, 0.01, 0.17, std('#d8dde6', 0.2, 0.3, 0.5)), 0, 0.165, 0));
  const holo = new THREE.Group();
  holo.add(at(cyl(0.038, 0.038, 0.22, glassM('#7fdcff', 0.2), 24), 0, 0.11, 0));
  const sa = std('#5ad8ff', 0.9, 0.3), sb = std('#ff7ad1', 0.9, 0.3);
  for (let i = 0; i < 13; i++) { const a = i * 0.6, y = 0.02 + i * 0.015; holo.add(at(ball(0.006, sa, 6), Math.cos(a) * 0.022, y, Math.sin(a) * 0.022), at(ball(0.006, sb, 6), -Math.cos(a) * 0.022, y, -Math.sin(a) * 0.022)); }
  holo.add(at(glowSprite(ctx.glowTex, C.cyan, 0.24, 0.4), 0, 0.11, 0));
  holo.position.x = -0.05;
  lab.add(holo, at(flask('#3fa8ff', 1.1), 0.06, 0, 0.03), at(flask('#ff5fd1', 1.1), 0.1, 0, -0.03));
  const mic = microscope(); mic.position.set(-0.17, 0, 0.11);
  lab.add(mic);
  lab.position.set(-0.62, 0, 0.26); lab.rotation.y = 0.55;
  st.add(lab, { at: 0.2, shadow: [0.34, 0.24], idle: () => { holo.rotation.y += 0.01; } });
  // the three stream panels
  const zone = (label, c1, c2, icon) => {
    const t = canvasTex(512, 220, (g, W, H) => {
      const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
      g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, 2, 2, W - 4, H - 4, 34); g.fill();
      g.fillStyle = lg; rr(g, 10, 10, W - 20, H - 20, 28); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.font = FONT(800, 64); g.fillText(label, W / 2, H * 0.68);
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; icon(g, W / 2, H * 0.3);
    });
    const side = std(c2, 0.3, 0.3);
    return grp(at(texBox(0.22, 0.095, 0.014, texM(t, 0.85), side, side), 0, 0.1, 0), at(box(0.012, 0.05, 0.012, std('#d8dde6', 0.2, 0.3, 0.5)), 0, 0.026, 0), at(box(0.07, 0.008, 0.04, std('#d8dde6', 0.2, 0.3, 0.5)), 0, 0.004, 0));
  };
  [
    ['Science', '#3a4ac8', '#262e8a', (g, x, y) => { g.beginPath(); g.ellipse(x, y, 34, 12, 0.6, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(x, y, 34, 12, -0.6, 0, TAU); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }, -0.4, 0.56],
    ['Commerce', '#e0862a', '#a8541a', (g, x, y) => { g.fillStyle = '#ffffff'; [[-24, 14], [-6, 24], [12, 34]].forEach(([dx, h]) => g.fillRect(x + dx, y + 18 - h, 12, h)); }, 0.0, 0.8],
    ['Humanities', '#7a3ab8', '#4e1f86', (g, x, y) => { g.beginPath(); g.moveTo(x, y - 14); g.quadraticCurveTo(x - 20, y - 22, x - 34, y - 16); g.lineTo(x - 34, y + 18); g.quadraticCurveTo(x - 20, y + 12, x, y + 20); g.quadraticCurveTo(x + 20, y + 12, x + 34, y + 18); g.lineTo(x + 34, y - 16); g.quadraticCurveTo(x + 20, y - 22, x, y - 14); g.lineTo(x, y + 20); g.stroke(); }, 0.4, 0.56],
  ].forEach(([label, c1, c2, icon, x, z], i) => {
    const zn = zone(label, c1, c2, icon);
    zn.position.set(x, 0, z); zn.rotation.y = -x * 0.6;
    st.add(zn, { at: 0.45 + i * 0.06, lift: 0.2, shadow: [0.2, 0.08] });
  });
  // Commerce zone: business-simulation hologram and a bar-chart sculpture
  const simM = hologramMaterial(canvasTex(512, 320, (g, W, H) => {
    g.strokeStyle = 'rgba(160,230,255,0.95)'; g.fillStyle = 'rgba(200,240,255,0.95)'; g.lineWidth = 5;
    g.font = FONT(800, 38); g.fillText('Business simulation', 24, 52);
    g.beginPath(); g.moveTo(40, H - 40); g.lineTo(W - 30, H - 40); g.moveTo(40, H - 40); g.lineTo(40, 90); g.stroke();
    g.strokeStyle = '#ffd36a'; g.lineWidth = 7; g.beginPath();
    [[60, 250], [140, 220], [220, 236], [300, 170], [380, 186], [470, 110]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = 'rgba(63,216,255,0.45)'; [[80, 50], [180, 80], [280, 110], [380, 150]].forEach(([x, h]) => g.fillRect(x, H - 40 - h, 40, h));
  }), C.cyan);
  const sim = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.16), simM);
  sim.position.set(0.26, 0.3, 0.3); sim.rotation.y = -0.3;
  st.add(sim, { at: 0.35, lift: 0.2, float: true, idle: (o, u) => { o.position.y += Math.sin(u * 1.1) * 0.01; } });
  const bars = new THREE.Group();
  ['#e0862a', '#ffb400', '#5fd38d', '#3fa8ff'].forEach((c, i) => bars.add(at(box(0.026, 0.04 + i * 0.03, 0.026, std(c, 0.3, 0.35)), -0.045 + i * 0.03, (0.04 + i * 0.03) / 2, 0)));
  bars.position.set(-0.2, 0, 0.7); bars.rotation.y = 0.3;
  st.add(bars, { at: 0.5, shadow: [0.16, 0.06] });
  // Humanities zone: books, a world globe and a column with a bust-like statue
  const hb = bookStack([[null, '#7a3ab8'], [null, '#c0392b'], [null, '#e8b54a'], [null, '#2a5ad0']], 0.12);
  hb.position.set(0.64, 0, 0.44); hb.rotation.y = -0.4;
  st.add(hb, { at: 0.5, shadow: [0.14, 0.1] });
  const globe = deskGlobe(); globe.position.set(0.8, 0, 0.22);
  st.add(globe, { at: 0.5, shadow: [0.1, 0.1], idle: (o, u) => { o.userData.gl.rotation.y = u * 0.6; } });
  const bust = grp(at(cyl(0.022, 0.026, 0.16, std('#f6ecd8', 0.15, 0.45), 16), 0, 0.08, 0), at(box(0.06, 0.014, 0.06, std('#f6ecd8', 0.15, 0.45)), 0, 0.167, 0), at(ball(0.026, std('#e8e2d6', 0.15, 0.4), 14), 0, 0.2, 0));
  bust.position.set(0.5, 0, 0.7);
  st.add(bust, { at: 0.45, shadow: [0.08, 0.08] });
  // research desk with an exam-preparation laptop, and a telescope
  const desk = new THREE.Group();
  desk.add(at(box(0.22, 0.01, 0.11, std('#8a5a32', 0.1, 0.6)), 0, 0.07, 0));
  for (const x of [-0.1, 0.1]) desk.add(at(box(0.008, 0.07, 0.09, std('#6a4426', 0.08)), x, 0.035, 0));
  const lap = board(0.11, 0.07, (g, W, H) => {
    g.fillStyle = '#f4f7ff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f3f9e'; g.font = FONT(800, 50); g.textAlign = 'center'; g.fillText('Exam', W / 2, 90); g.fillText('Preparation', W / 2, 150);
    g.strokeStyle = '#2f9e4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(140, 230); g.lineTo(162, 252); g.lineTo(200, 210); g.stroke();
    g.fillStyle = '#9aa6c8'; g.fillRect(220, 220, 170, 12); g.fillRect(220, 250, 130, 12);
  }, '#2a2e3a');
  lap.position.set(0.03, 0.112, -0.02); lap.rotation.x = -0.25;
  desk.add(lap, at(box(0.11, 0.005, 0.065, std('#3a3e4a', 0.1)), 0.03, 0.078, 0.01));
  const bs = bookStack([[null, '#c0392b'], [null, '#2a5ad0']], 0.07);
  bs.position.set(-0.065, 0.075, 0);
  desk.add(bs);
  desk.position.set(-0.4, 0, -0.02); desk.rotation.y = 0.3;
  st.add(desk, { at: 0.4, shadow: [0.26, 0.14] });
  const tel = telescope(); tel.position.set(0.38, 0, -0.04); tel.rotation.y = Math.PI;
  st.add(tel, { at: 0.3, shadow: [0.14, 0.14] });
  return { group, floorTex, dome: DOME, update: (u, dt, reduced, open) => { st.update(u, dt, reduced, open); simM.uniforms.uTime.value = u; } };
}

// Primary uses the premium world (primary-world.js); buildPrimary is kept as the earlier design
export const WORLD_BUILDERS = [buildPrimaryWorld, buildMiddle, buildHigh, buildHigher];
