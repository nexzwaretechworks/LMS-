/**
 * The Primary learning world (Classes 1–5): a miniature campus that fills the opened planet.
 *
 * It is built on a sculpted terrain island (a gentle central plateau rising to wooded hills at the
 * back and sides) and contains:
 *   - the main school: a three-storey central block with modelled windows, cornices and a tiled
 *     hip roof, two two-storey wings, a clock tower with a spire and ALS flag, a portico with the
 *     level sign, a glowing entrance and steps
 *   - two colourful classroom pavilions
 *   - a large playground: twin play towers with a bridge, a spiral tube slide and a straight slide,
 *     swings, a roundabout and a seesaw on a soft rubber surface
 *   - an ABC learning area and a 123 learning area with large 3D letters and numbers and an abacus
 *   - landscaped grounds: paved plaza and paths, flowerbeds, hedges and bushes, organic trees,
 *     a pond, lamps, benches, rocks on the hills and a picket fence
 * Repeated details (windows, trees, bushes, flowers, pickets, rocks, lamps) are instanced.
 *
 * Unit coordinates: the island has radius RT (about 1), +Z faces the viewer, y is up.
 * buildPrimaryWorld(ctx) returns { group, ownGround: true, update(u, dt, reduced, open) }.
 * An independently designed illustration: no real school, lesson or student data.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, mulberry32 } from './fx.js';

const rnd = mulberry32(4242);
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
const FONT = (w, px) => `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`;

// ---------------------------------------------------------------- terrain
export const RT = 1.015;
const wav = (x, z) => 0.5 * Math.sin(x * 7.1 + 1.3) * Math.sin(z * 6.3 - 0.7) + 0.3 * Math.sin(x * 13.7 - 2) * Math.sin(z * 11.9 + 1) + 0.2 * Math.sin((x + z) * 23);
/** Height of the island at (x, z): a low dome, with hills rising at the back and sides. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  if (r >= RT) return 0;
  const dome = 0.045 * (1 - (r * r) / (RT * RT));
  const back = clamp((0.3 - z / (r || 1e-6)) / 1.1, 0, 1);
  const ring = sstep(0.62, 0.88, r) * (1 - sstep(0.955, 1.0, r));
  return dome + ring * back * (0.3 + 0.08 * wav(x, z));
}

// ---------------------------------------------------------------- helpers
function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const cache = new Map();
const once = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };
const matte = (color, rough = 0.8, ei = 0.06) => once(`m${color}${rough}${ei}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: color, emissiveIntensity: ei }));
const plastic = (color) => once(`p${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: color, emissiveIntensity: 0.08 }));
const metal = (color, rough = 0.35) => once(`x${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.8 }));
const glowM = (color, i = 2) => once(`g${color}${i}`, () => new THREE.MeshStandardMaterial({ color: '#111a26', emissive: color, emissiveIntensity: i }));
/** Lightly textured plaster for walls (fine speckle so walls are not flat colour). */
const plaster = (color) => once(`w${color}`, () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.025 + rnd() * 0.035})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  }, true);
  t.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, emissive: color, emissiveIntensity: 0.05 });
});
/** Clay roof tiles in rows. */
const tiles = (color) => once(`t${color}`, () => {
  const t = canvasTex(256, 256, (g) => {
    const c = new THREE.Color(color);
    g.fillStyle = `#${c.clone().multiplyScalar(0.55).getHexString()}`; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) for (let i = -1; i < 9; i++) {
      const x = i * 32 + (row % 2) * 16, y = row * 32;
      const gr = g.createLinearGradient(0, y, 0, y + 32);
      gr.addColorStop(0, `#${c.clone().multiplyScalar(1.12).getHexString()}`); gr.addColorStop(1, `#${c.clone().multiplyScalar(0.75).getHexString()}`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y); g.lineTo(x + 30, y + 22); g.quadraticCurveTo(x + 15, y + 34, x, y + 22); g.closePath(); g.fill();
    }
  }, true);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: color, emissiveIntensity: 0.05 });
});
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const grp = (...k) => { const g = new THREE.Group(); k.forEach((o) => g.add(o)); return g; };

/** A hip roof over a w x d block: four sloped faces, ridge along x. */
function hipRoof(w, d, h, ov, mat) {
  const W = w / 2 + ov, D = d / 2 + ov, rl = Math.max(0, W - D);
  const V = [[-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D], [-rl, h, 0], [rl, h, 0]];
  const tris = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5]];
  const pos = [], uv = [];
  for (const t of tris) for (const i of t) { const [x, y, z] = V[i]; pos.push(x, y, z); uv.push((x + z * 0.3) * 7, (y * 2.2 + Math.abs(z) + Math.abs(x) * 0.15) * 7); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
/** A gable roof: a prism along x with eaves. */
function gableRoof(w, d, h, ov, mat) {
  const s = new THREE.Shape();
  s.moveTo(-d / 2 - ov, 0); s.lineTo(d / 2 + ov, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w + ov * 2, bevelEnabled: false });
  geo.translate(0, 0, -(w + ov * 2) / 2);
  geo.rotateY(Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}

/**
 * A building block with modelled windows: plaster body, plinth, cornice at every floor, eaves,
 * and instanced window frames, glass panes and sills on all four facades.
 */
function block({ w, d, floors, fh = 0.115, wall, trim = '#ffffff', skipFront = 0, glassC = '#ffe6a8' }) {
  const g = new THREE.Group();
  const h = floors * fh + 0.02;
  g.add(at(box(w, h, d, plaster(wall)), 0, h / 2, 0));
  g.add(at(box(w + 0.012, 0.024, d + 0.012, matte('#b9a48a', 0.9)), 0, 0.012, 0)); // plinth
  const trimM = matte(trim, 0.6, 0.08);
  for (let f = 1; f <= floors; f++) g.add(at(box(w + 0.01, 0.008, d + 0.01, trimM), 0, f * fh + 0.012, 0));
  g.add(at(box(w + 0.02, 0.012, d + 0.02, trimM), 0, h + 0.006, 0)); // eaves
  // windows
  const frames = [], panes = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const facades = [[0, d / 2, w, 0], [Math.PI, d / 2, w, 0], [Math.PI / 2, w / 2, d, 1], [-Math.PI / 2, w / 2, d, 1]];
  for (const [ry, off, len, side] of facades) {
    const n = Math.max(1, Math.floor(len / 0.075));
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const lx = (i - (n - 1) / 2) * (len / n);
      if (!side && ry === 0 && skipFront && Math.abs(lx) < skipFront && f < floors) continue;
      const y = 0.024 + f * fh + fh * 0.52;
      e.set(0, ry, 0); q.setFromEuler(e);
      p.set(lx, y, off).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      frames.push(m.compose(p, q, s1).clone());
      panes.push(m.compose(p.clone().add(new THREE.Vector3(0, 0, 0.0035).applyQuaternion(q)), q, s1).clone());
    }
  }
  const fr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.044, 0.062, 0.006), trimM, frames.length);
  const pn = new THREE.InstancedMesh(new THREE.BoxGeometry(0.034, 0.05, 0.004), once(`glass${glassC}`, () => new THREE.MeshPhysicalMaterial({ color: '#2b4a6a', emissive: glassC, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.2, clearcoat: 1 })), panes.length);
  frames.forEach((mm, i) => fr.setMatrixAt(i, mm));
  panes.forEach((mm, i) => pn.setMatrixAt(i, mm));
  // glazing bars over the panes
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.003, 0.05, 0.003), trimM, panes.length);
  panes.forEach((mm, i) => bars.setMatrixAt(i, mm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.003))));
  g.add(fr, pn, bars);
  g.userData.h = h;
  return g;
}
const roofed = (opts, roofM) => {
  const b = block(opts);
  const r = hipRoof(opts.w, opts.d, opts.roofH ?? 0.11, 0.025, roofM);
  r.position.y = b.userData.h + 0.012;
  b.add(r);
  return b;
};

function signTex(lines, { bg = '#13308a', gold = '#ffd35a', w = 768, h = 260 } = {}) {
  return canvasTex(w, h, (g, W, H) => {
    g.fillStyle = '#e8b54a'; rr(g, 4, 4, W - 8, H - 8, 24); g.fill();
    const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, bg); lg.addColorStop(1, '#0b1f62');
    g.fillStyle = lg; rr(g, 14, 14, W - 28, H - 28, 18); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([txt, px, wt, col, y]) => {
      let s = px; g.font = FONT(wt, s); while (g.measureText(txt).width > W - 70 && s > 20) { s -= 3; g.font = FONT(wt, s); }
      g.fillStyle = col || gold; g.fillText(txt, W / 2, H * y);
    });
  });
}
const texFace = (tex, ei = 0.85) => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: ei, roughness: 0.5 });

// ---------------------------------------------------------------- 3D letters and numbers
function glyph(ch) {
  const S = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const H = (pts) => { const p = new THREE.Path(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  if (ch === 'A') { const s = S([[0, 0], [0.28, 0], [0.36, 0.3], [0.64, 0.3], [0.72, 0], [1, 0], [0.64, 1.4], [0.36, 1.4]]); s.holes.push(H([[0.42, 0.52], [0.58, 0.52], [0.5, 0.95]])); return [s]; }
  if (ch === 'B') {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.56, 0); s.absarc(0.56, 0.36, 0.36, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0.52, 0.72); s.absarc(0.52, 1.06, 0.34, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0, 1.4); s.closePath();
    const h1 = new THREE.Path(); h1.moveTo(0.26, 0.2); h1.lineTo(0.56, 0.2); h1.absarc(0.56, 0.36, 0.16, -Math.PI / 2, Math.PI / 2, false); h1.lineTo(0.26, 0.52); h1.closePath();
    const h2 = new THREE.Path(); h2.moveTo(0.26, 0.9); h2.lineTo(0.52, 0.9); h2.absarc(0.52, 1.06, 0.16, -Math.PI / 2, Math.PI / 2, false); h2.lineTo(0.26, 1.22); h2.closePath();
    s.holes.push(h1, h2); return [s];
  }
  const arcShape = (cx, cy, ro, ri, a0, a1) => { const s = new THREE.Shape(); s.absarc(cx, cy, ro, a0, a1, false); s.absarc(cx, cy, ri, a1, a0, true); s.closePath(); return s; };
  if (ch === 'C') return [arcShape(0.7, 0.7, 0.7, 0.44, 0.7, TAU - 0.7)];
  if (ch === '1') return [S([[0.3, 0], [0.92, 0], [0.92, 0.24], [0.74, 0.24], [0.74, 1.4], [0.52, 1.4], [0.2, 1.14], [0.32, 0.98], [0.5, 1.1], [0.5, 0.24], [0.3, 0.24]])];
  if (ch === '2') {
    const s = new THREE.Shape(); s.moveTo(0.05, 0); s.lineTo(0.95, 0); s.lineTo(0.95, 0.24); s.lineTo(0.46, 0.24); s.lineTo(0.8, 0.66);
    s.absarc(0.5, 1.0, 0.4, -0.85, Math.PI, false); s.lineTo(0.34, 1.0); s.absarc(0.5, 1.0, 0.16, Math.PI, -0.85, true); s.lineTo(0.05, 0.22); s.closePath();
    return [s];
  }
  if (ch === '3') return [arcShape(0.45, 0.4, 0.42, 0.2, -2.3, 1.6), arcShape(0.45, 1.02, 0.38, 0.18, -1.6, 2.3)];
  return [];
}
function glyphMesh(ch, color, size = 0.1) {
  const geo = new THREE.ExtrudeGeometry(glyph(ch), { depth: 0.32, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 16 });
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2);
  const m = new THREE.Mesh(geo, plastic(color));
  m.scale.setScalar(size / 1.4);
  return m;
}

// ---------------------------------------------------------------- organic trees and bushes
// a soft organic lump (tree crowns, bushes): smooth-shaded, with leafy bumps and a vertex shading
// that is darker underneath and in the hollows (a cheap ambient occlusion)
function blobGeometry(detail = 2, amt = 0.18, seed = 0) {
  let g = new THREE.IcosahedronGeometry(1, detail + 1);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 4.3 - seed) + 0.5 * Math.sin(v.x * 9 + v.z * 7 + seed);
    const leaf = 0.5 * Math.sin(v.x * 23 + seed) * Math.sin(v.y * 21 - seed) * Math.sin(v.z * 25 + seed * 3);
    const k = 1 + n * amt + leaf * 0.05;
    const up = (v.y + 1) / 2;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y * 0.9, v.z);
    const sh = 0.55 + 0.5 * up + leaf * 0.25 + (n * amt) * 0.6;
    cols.set([sh * 0.96, sh, sh * 0.9], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
const leafM = (c) => once(`leaf${c}`, () => new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: 0.8, emissive: c, emissiveIntensity: 0.04 }));

// ---------------------------------------------------------------- the ground texture
function groundTexture(S) {
  const P = (v) => S / 2 + v * (S / 2) / RT;
  const L = (v) => v * (S / 2) / RT;
  return canvasTex(S, S, (g) => {
    const grd = g.createRadialGradient(S / 2, S * 0.48, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, '#6cc650'); grd.addColorStop(0.6, '#4fae3e'); grd.addColorStop(1, '#3a8f35');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    const k = S / 1024;
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${30 + rnd() * 70},${100 + rnd() * 100},${25 + rnd() * 45},0.28)`; g.fillRect(rnd() * S, rnd() * S, 1.6 * k, (3 + rnd() * 4) * k); }
    g.globalAlpha = 0.07; g.fillStyle = '#ffffff';
    for (let x = 0; x < S; x += 56 * k) g.fillRect(x, 0, 28 * k, S); // mown stripes
    g.globalAlpha = 1;
    // pavers helper
    const pave = (draw, base = '#bba483') => {
      g.save(); draw(); g.clip();
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      g.strokeStyle = 'rgba(120,96,64,0.35)'; g.lineWidth = 1.4 * k;
      const st = 14 * k;
      for (let y = 0; y < S; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = ((y / st) % 2) * st; x < S; x += st * 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + st); g.stroke(); } }
      g.restore();
      g.save(); draw(); g.strokeStyle = 'rgba(150,130,100,0.9)'; g.lineWidth = 4 * k; g.stroke(); g.restore();
    };
    // the plaza, the main path and side paths
    pave(() => rr(g, P(-0.36), P(-0.31), L(0.72), L(0.34), 24 * k));
    pave(() => { g.beginPath(); g.moveTo(P(-0.07), P(0.03)); g.lineTo(P(0.07), P(0.03)); g.lineTo(P(0.085), P(1.0)); g.lineTo(P(-0.085), P(1.0)); g.closePath(); });
    // side paths drawn as bands
    const band = (pts, wd) => {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const stroke = (w2, col) => { g.beginPath(); g.moveTo(P(pts[0][0]), P(pts[0][1])); for (let i = 1; i < pts.length - 1; i += 2) g.quadraticCurveTo(P(pts[i][0]), P(pts[i][1]), P(pts[i + 1][0]), P(pts[i + 1][1])); g.lineWidth = L(w2); g.strokeStyle = col; g.stroke(); };
      stroke(wd + 0.012, 'rgba(150,130,100,0.9)'); stroke(wd, '#d2bd99');
      g.restore();
    };
    band([[-0.2, 0.0], [-0.34, 0.12], [-0.44, 0.18]], 0.05);
    band([[0.2, 0.0], [0.36, 0.14], [0.48, 0.24]], 0.05);
    band([[0.0, 0.55], [-0.15, 0.6], [-0.22, 0.62]], 0.045);
    band([[0.0, 0.55], [0.15, 0.6], [0.22, 0.62]], 0.045);
    // playground: soft rubber surface with markings, and a sandpit
    g.fillStyle = '#2f7fd8'; g.beginPath(); g.ellipse(P(-0.53), P(0.32), L(0.29), L(0.24), 0.3, 0, TAU); g.fill();
    g.strokeStyle = '#7fd36b'; g.lineWidth = 10 * k; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4 * k; g.beginPath(); g.arc(P(-0.42), P(0.44), L(0.07), 0, TAU); g.stroke();
    g.fillStyle = '#f0d9a2'; g.beginPath(); g.ellipse(P(-0.74), P(0.42), L(0.07), L(0.05), 0.4, 0, TAU); g.fill();
    // ABC mat and 123 mat (soft foam tiles)
    const mat = (cx, cz, cols) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = cols[(i + j) % cols.length]; rr(g, P(cx - 0.16 + i * 0.08) + 1, P(cz - 0.08 + j * 0.08) + 1, L(0.08) - 2, L(0.08) - 2, 5 * k); g.fill(); } };
    mat(-0.3, 0.7, ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c']);
    mat(0.3, 0.7, ['#9775fa', '#ffa94d', '#38d9a9', '#f783ac']);
    // the pond's shore
    g.fillStyle = '#b8a27a'; g.beginPath(); g.ellipse(P(0.6), P(0.36), L(0.17), L(0.12), -0.3, 0, TAU); g.fill();
    // flowerbeds (soil) along the school front
    g.fillStyle = '#6b4a2a';
    for (const s of [-1, 1]) { rr(g, P(s * 0.27) - L(0.09), P(-0.335) - L(0.02), L(0.18), L(0.04), 8 * k); g.fill(); }
    // darker, richer grass on the hills
    const hg = g.createRadialGradient(S / 2, S / 2, L(0.6), S / 2, S / 2, L(0.98));
    hg.addColorStop(0, 'rgba(20,70,20,0)'); hg.addColorStop(1, 'rgba(20,70,20,0.28)');
    g.fillStyle = hg; g.fillRect(0, 0, S, S);
    // wild flowers
    for (let i = 0; i < 900; i++) {
      const x = (rnd() * 2 - 1) * RT, z = (rnd() * 2 - 1) * RT;
      if (Math.hypot(x, z) > 0.97 || (Math.abs(x) < 0.4 && z > -0.35 && z < 0.05) || (Math.abs(x) < 0.12 && z > 0)) continue;
      g.fillStyle = ['#ff6b8a', '#ffd84a', '#ffffff', '#c58aff', '#ff9a3d'][i % 5]; g.globalAlpha = 0.8;
      g.beginPath(); g.arc(P(x), P(z), (1.5 + rnd() * 2) * k, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------- the world
export function buildPrimaryWorld(ctx) {
  const q = ctx.q || { tier: 'high' };
  const lowTier = q.tier === 'low';
  const group = new THREE.Group();
  const items = [];
  const add = (obj, { at: when = 0, lift = 0.25, idle = null, ground = true } = {}) => {
    if (ground) obj.position.y += heightAt(obj.position.x, obj.position.z);
    obj.userData.base = obj.position.clone();
    obj.userData.scale = obj.scale.clone();
    group.add(obj);
    items.push({ obj, at: when, lift, idle });
    return obj;
  };

  // terrain island
  const tg = new THREE.RingGeometry(0.0001, RT, 160, 56);
  const tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = -tp.getY(i); tp.setXYZ(i, x, heightAt(x, z), z); }
  tg.computeVertexNormals();
  const cols = new Float32Array(tp.count * 3), nrm = tg.attributes.normal;
  for (let i = 0; i < tp.count; i++) { const slope = 1 - nrm.getY(i); const k = clamp(1 - slope * 1.6, 0.62, 1); cols.set([k, k, k * 0.96], i * 3); }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: groundTexture(lowTier ? 1024 : 2048), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
  ground.receiveShadow = true;
  ground.userData.noCast = true;
  group.add(ground);

  // ---------------- the main school
  const school = new THREE.Group();
  const mainRoof = tiles('#d6493b'), wingRoof = tiles('#3f74d6');
  const central = roofed({ w: 0.8, d: 0.26, floors: 3, wall: '#f6e3c4', skipFront: 0.13, roofH: 0.12 }, mainRoof);
  school.add(central);
  for (const s of [-1, 1]) {
    const wing = roofed({ w: 0.34, d: 0.24, floors: 2, wall: s < 0 ? '#f5c4b0' : '#f7dc96', roofH: 0.1 }, wingRoof);
    wing.position.set(s * 0.56, 0, 0.12); wing.rotation.y = -s * 0.5;
    school.add(wing);
  }
  // clock tower with spire
  const tower = roofed({ w: 0.2, d: 0.2, floors: 4, fh: 0.115, wall: '#f1dfc2', skipFront: 0.2, roofH: 0.16 }, mainRoof);
  tower.position.z = 0.12;
  school.add(tower);
  const th = tower.userData.h;
  const clockT = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(128, 128, 118, 0, TAU); g.fill();
    g.strokeStyle = '#c89a3a'; g.lineWidth = 16; g.stroke();
    g.strokeStyle = '#1b2b6a'; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.lineWidth = i % 3 ? 6 : 12; g.beginPath(); g.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86); g.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); g.stroke(); }
    g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 60); g.moveTo(128, 128); g.lineTo(180, 146); g.stroke();
  });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.045, 40), texFace(clockT, 0.55));
  clock.position.set(0, th - 0.07, 0.12 + 0.1 + 0.004);
  school.add(clock, at(new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.005, 8, 40), metal('#d9a441', 0.3)), 0, th - 0.07, 0.12 + 0.1 + 0.004));
  // ALS crest on the tower
  const crestT = canvasTex(256, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#1d3fa8'); gr.addColorStop(1, '#0c2470');
    g.fillStyle = '#e8b54a'; g.beginPath(); g.moveTo(128, 6); g.lineTo(240, 50); g.lineTo(220, 170); g.quadraticCurveTo(128, 250, 36, 170); g.lineTo(16, 50); g.closePath(); g.fill();
    g.fillStyle = gr; g.beginPath(); g.moveTo(128, 22); g.lineTo(224, 60); g.lineTo(206, 164); g.quadraticCurveTo(128, 232, 50, 164); g.lineTo(32, 60); g.closePath(); g.fill();
    g.fillStyle = '#ffd35a'; g.font = FONT(900, 84); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', 128, 122);
  });
  school.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), texFace(crestT, 0.7)), 0, th - 0.2, 0.12 + 0.1 + 0.004));
  // ALS flag on the spire
  const pole = cyl(0.0025, 0.0025, 0.12, metal('#d8dde6', 0.3), 6);
  pole.position.set(0, th + 0.16 + 0.06, 0.12);
  school.add(pole);
  const flagT = canvasTex(256, 160, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#1b3fa8'; g.font = FONT(900, 92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', 128, 84); });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.044, 10, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.7, emissive: '#ffffff', emissiveMap: flagT, emissiveIntensity: 0.3 }));
  cloth.position.set(0.036, th + 0.16 + 0.1, 0.12);
  school.add(cloth);
  const fx0 = Float32Array.from({ length: cloth.geometry.attributes.position.count }, (_, i) => cloth.geometry.attributes.position.getX(i));
  // portico: columns, canopy with the level sign, a glowing entrance, steps
  const fz = 0.12 + 0.1;
  const colM = matte('#efe6d4', 0.55, 0.03);
  for (const x of [-0.085, 0.085]) school.add(at(cyl(0.009, 0.011, 0.14, colM, 14), x, 0.07, fz + 0.06));
  school.add(at(box(0.22, 0.016, 0.09, colM), 0, 0.148, fz + 0.04));
  const levelSign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.008), [colM, colM, colM, colM, texFace(signTex([['ALS Primary School', 78, 800, '#ffd35a', 0.38], ['Classes 1 – 5', 62, 700, '#ffe9a8', 0.74]]), 0.5), colM]);
  levelSign.position.set(0, 0.186, fz + 0.075);
  school.add(levelSign);
  const doorT = canvasTex(128, 160, (g) => {
    const gr = g.createRadialGradient(64, 120, 6, 64, 100, 120); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#ffe3a0'); gr.addColorStop(1, '#ff9e3a');
    g.fillStyle = '#5a3a20'; rr(g, 0, 0, 128, 160, 60); g.fill(); g.fillStyle = gr; rr(g, 10, 10, 108, 150, 52); g.fill();
    g.strokeStyle = 'rgba(90,58,32,0.8)'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 14); g.lineTo(64, 160); g.stroke();
  });
  school.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.1), texFace(doorT, 0.45)), 0, 0.074, fz + 0.002));
  for (let s = 0; s < 3; s++) school.add(at(box(0.2 + s * 0.04, 0.012, 0.024, matte('#e4d8c4', 0.85)), 0, 0.006 + (2 - s) * 0.012, fz + 0.012 + s * 0.022));
  // warm light spilling from the entrance
  school.position.set(0, 0, -0.46);
  add(school, { at: 0, lift: 0.45, idle: (o, u) => { const p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(fx0[i] * 90 - u * 5) * 0.12 * (fx0[i] + 0.035)); p.needsUpdate = true; } });

  // ---------------- colourful classroom pavilions
  const pavilion = (wall, roofC, label) => {
    const b = block({ w: 0.2, d: 0.15, floors: 1, fh: 0.12, wall, skipFront: 0.04 });
    const r = gableRoof(0.2, 0.15, 0.09, 0.02, tiles(roofC)); r.position.y = b.userData.h + 0.01; b.add(r);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.075), texFace(doorT, 0.9)); door.position.set(0, 0.05, 0.0762); b.add(door);
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.035), texFace(signTex([[label, 96, 800, '#ffffff', 0.52]], { bg: '#1d3fa8', w: 512, h: 150 }), 0.85));
    st.position.set(0, b.userData.h + 0.02, 0.0805); st.rotation.x = -0.1; b.add(st);
    return b;
  };
  const pl = pavilion('#62cfc0', '#ffae2e', 'Art Room'); pl.position.set(-0.74, 0, -0.08); pl.rotation.y = 0.75;
  add(pl, { at: 0.12 });
  const pr = pavilion('#ffa3b6', '#5a7be0', 'Story Room'); pr.position.set(0.74, 0, -0.08); pr.rotation.y = -0.75;
  add(pr, { at: 0.15 });

  // ---------------- the playground
  const play = new THREE.Group();
  const postM = plastic('#ffffff'), red = plastic('#ef4b4b'), yel = plastic('#ffc21a'), blu = plastic('#2f6fd0'), grn = plastic('#38c172');
  const towerAt = (x, z, roofM) => {
    const t = new THREE.Group();
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.add(at(cyl(0.005, 0.005, 0.2, postM, 8), a * 0.04, 0.1, b * 0.04));
    t.add(at(box(0.094, 0.01, 0.094, blu), 0, 0.1, 0));
    for (const s of [-1, 1]) t.add(at(box(0.094, 0.03, 0.004, yel), 0, 0.12, s * 0.045));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 4), roofM); roof.rotation.y = Math.PI / 4; roof.position.y = 0.23; t.add(roof);
    t.position.set(x, 0, z);
    return t;
  };
  play.add(towerAt(-0.09, 0, red), towerAt(0.09, 0.0, yel));
  const bridge = at(box(0.1, 0.008, 0.05, grn), 0, 0.1, 0);
  play.add(bridge);
  for (const s of [-1, 1]) play.add(at(box(0.1, 0.003, 0.003, postM), 0, 0.13, s * 0.025));
  // spiral tube slide
  const spts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * TAU * 0.9; spts.push(new THREE.Vector3(0.09 + Math.cos(a) * 0.06 + 0.06, 0.1 - t * 0.09, Math.sin(a) * 0.06)); }
  play.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spts), 60, 0.016, 12, false), plastic('#ff8f1f')));
  // straight slide and ladder
  const slide = box(0.16, 0.006, 0.045, plastic('#8b5cf6')); slide.position.set(-0.09, 0.052, 0.1); slide.rotation.set(0.62, 0, 0); play.add(slide);
  for (let i = 0; i < 5; i++) play.add(at(box(0.05, 0.005, 0.006, red), -0.09, 0.02 + i * 0.02, -0.06));
  play.position.set(-0.56, 0, 0.24); play.rotation.y = 0.4;
  add(play, { at: 0.25, lift: 0.3 });
  // swings
  const swing = new THREE.Group();
  const frameM = metal('#4a6fd0', 0.4);
  for (const x of [-0.09, 0.09]) for (const s of [-1, 1]) { const l = cyl(0.0035, 0.0035, 0.18, frameM, 6); l.position.set(x, 0.085, s * 0.03); l.rotation.x = s * 0.35; swing.add(l); }
  const bar = cyl(0.004, 0.004, 0.19, frameM, 8); bar.rotation.z = Math.PI / 2; bar.position.y = 0.168; swing.add(bar);
  const seats = [];
  for (const x of [-0.04, 0.04]) { const p = new THREE.Group(); p.position.set(x, 0.168, 0); p.add(at(cyl(0.001, 0.001, 0.11, metal('#cccccc'), 4), 0, -0.055, 0), at(box(0.035, 0.005, 0.018, x < 0 ? red : yel), 0, -0.112, 0)); swing.add(p); seats.push(p); }
  swing.position.set(-0.68, 0, 0.44); swing.rotation.y = 0.9;
  add(swing, { at: 0.3, idle: (o, u) => { seats[0].rotation.x = Math.sin(u * 2.1) * 0.5; seats[1].rotation.x = Math.sin(u * 2.1 + 1.7) * 0.5; } });
  // roundabout
  const round = new THREE.Group();
  const rdT = canvasTex(256, 256, (g) => { ['#ef4b4b', '#ffc21a', '#38c172', '#2f6fd0', '#8b5cf6', '#ff8f1f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 128, (i / 6) * TAU, ((i + 1) / 6) * TAU); g.closePath(); g.fill(); }); });
  const disc = cyl(0.05, 0.05, 0.01, [plastic('#2f6fd0'), new THREE.MeshPhysicalMaterial({ map: rdT, roughness: 0.4, clearcoat: 0.6 }), plastic('#2f6fd0')], 32);
  disc.position.y = 0.012; round.add(disc);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; const h = at(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0025, 6, 16, Math.PI), metal('#d8dde6')), Math.cos(a) * 0.028, 0.02, Math.sin(a) * 0.028); h.rotation.y = -a; disc.add(h); }
  round.position.set(-0.4, 0, 0.45);
  add(round, { at: 0.32, idle: (o, u) => { disc.rotation.y = u * 0.8; } });
  // seesaw
  const saw = new THREE.Group();
  saw.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.035, 3), grn), 0, 0.017, 0));
  const plank = box(0.18, 0.007, 0.022, plastic('#ff8f1f')); plank.position.y = 0.036; saw.add(plank);
  saw.position.set(-0.78, 0, 0.26); saw.rotation.y = 0.9;
  add(saw, { at: 0.35, idle: (o, u) => { plank.rotation.z = Math.sin(u * 1.5) * 0.2; } });

  // ---------------- ABC and 123 learning areas
  const abc = new THREE.Group();
  [['A', '#ef4b4b'], ['B', '#2f9e44'], ['C', '#2f6fd0']].forEach(([ch, c], i) => { const m = glyphMesh(ch, c, 0.11); m.position.set((i - 1) * 0.085, 0, 0); m.rotation.y = (1 - i) * 0.18; abc.add(m); });
  abc.position.set(-0.3, 0, 0.68); abc.rotation.y = 0.25;
  add(abc, { at: 0.4, lift: 0.3 });
  const n123 = new THREE.Group();
  [['1', '#8b5cf6'], ['2', '#ff8f1f'], ['3', '#12b886']].forEach(([ch, c], i) => { const m = glyphMesh(ch, c, 0.11); m.position.set((i - 1) * 0.085, 0, 0); m.rotation.y = (1 - i) * 0.18; n123.add(m); });
  n123.position.set(0.3, 0, 0.68); n123.rotation.y = -0.25;
  add(n123, { at: 0.45, lift: 0.3 });
  // abacus beside the numbers
  const abacus = new THREE.Group();
  const wood = matte('#a8683a', 0.7);
  for (const x of [-0.06, 0.06]) abacus.add(at(box(0.008, 0.11, 0.012, wood), x, 0.055, 0));
  abacus.add(at(box(0.13, 0.008, 0.02, wood), 0, 0.004, 0));
  ['#ef4b4b', '#ffc21a', '#38c172', '#2f6fd0'].forEach((c, r) => {
    const y = 0.03 + r * 0.022;
    const rod = cyl(0.0015, 0.0015, 0.12, metal('#d8dde6'), 4); rod.rotation.z = Math.PI / 2; rod.position.y = y; abacus.add(rod);
    for (let i = 0; i < 5; i++) abacus.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), plastic(c)), -0.045 + i * 0.013 + (i >= 3 - (r % 3) ? 0.025 : 0), y, 0));
  });
  abacus.position.set(0.5, 0, 0.6); abacus.rotation.y = -0.6;
  add(abacus, { at: 0.5 });

  // ---------------- pond
  const pond = new THREE.Mesh(new THREE.CircleGeometry(0.13, 48), new THREE.MeshPhysicalMaterial({ color: '#2a9fd0', roughness: 0.06, metalness: 0.1, clearcoat: 1, emissive: '#0d4f7a', emissiveIntensity: 0.25 }));
  pond.rotation.x = -Math.PI / 2; pond.scale.set(1.15, 0.78, 1); pond.rotation.z = 0.3;
  pond.position.set(0.6, 0.006, 0.36); pond.receiveShadow = true; pond.userData.noCast = true;
  add(pond, { at: 0.2, lift: 0.02 });
  for (let i = 0; i < 4; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16, 0.3, TAU - 0.6), matte('#3fa34a', 0.7)); pad.rotation.x = -Math.PI / 2; pad.position.set(0.56 + (rnd() - 0.5) * 0.14, 0.009, 0.36 + (rnd() - 0.5) * 0.08); pad.userData.noCast = true; add(pad, { at: 0.3, lift: 0.01 }); }

  // ---------------- instanced landscape: trees, bushes, flowers, rocks, fence, lamps
  const dummy = new THREE.Object3D();
  // trees on the hills and around the grounds
  const treeSpots = [];
  for (let i = 0; i < 400 && treeSpots.length < (lowTier ? 30 : 64); i++) {
    const a = (rnd() * 1.7 - 0.85) * Math.PI + Math.PI, r = 0.7 + rnd() * 0.26;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (z > 0.3) continue;
    if (Math.abs(x) < 0.42 && z > -0.78 && z < -0.25) continue; // behind the school is fine only further back
    if (Math.hypot(x + 0.74, z + 0.08) < 0.16 || Math.hypot(x - 0.74, z + 0.08) < 0.16) continue;
    if (treeSpots.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.075)) continue;
    treeSpots.push([x, z, 0.85 + rnd() * 0.5]);
  }
  treeSpots.push([-0.86, 0.36, 0.9], [0.84, 0.42, 1.0], [0.42, 0.5, 0.7], [-0.14, -0.84, 1.2], [0.16, -0.86, 1.15]);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.013, 1, 7), matte('#6e4424', 0.9), treeSpots.length);
  const crownGeo = [blobGeometry(2, 0.16, 1), blobGeometry(2, 0.2, 3), blobGeometry(2, 0.14, 5)];
  const crownCols = ['#3f9e45', '#5cb848', '#2f8a3e'];
  const crowns = crownGeo.map((g2, k) => new THREE.InstancedMesh(g2, leafM(crownCols[k]), treeSpots.length * 2));
  const crownN = [0, 0, 0];
  treeSpots.forEach(([x, z, s], i) => {
    const y = heightAt(x, z), th2 = 0.09 * s;
    dummy.position.set(x, y + th2 / 2, z); dummy.scale.set(s, th2, s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    for (let c = 0; c < 2; c++) {
      const k = (i + c) % 3, rr2 = (0.05 + rnd() * 0.02) * s * (c ? 0.75 : 1);
      dummy.position.set(x + (c ? (rnd() - 0.5) * 0.04 * s : 0), y + th2 + rr2 * (c ? 1.3 : 0.6), z + (c ? (rnd() - 0.5) * 0.04 * s : 0));
      dummy.scale.set(rr2, rr2 * 1.05, rr2); dummy.rotation.set(rnd(), rnd() * TAU, rnd()); dummy.updateMatrix();
      crowns[k].setMatrixAt(crownN[k]++, dummy.matrix);
    }
  });
  crowns.forEach((c, k) => { c.count = crownN[k]; });
  const trees = grp(trunks, ...crowns);
  add(trees, { at: 0.08, lift: 0.15, ground: false });
  // bushes: along the school front, the paths and the pond
  const bushSpots = [];
  for (let i = 0; i < 9; i++) bushSpots.push([-0.42 + i * 0.105 + (Math.abs(-0.42 + i * 0.105) < 0.12 ? 0.25 : 0), -0.3]);
  for (let i = 0; i < 6; i++) { bushSpots.push([-0.11, 0.12 + i * 0.13]); bushSpots.push([0.11, 0.12 + i * 0.13]); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bushSpots.push([0.6 + Math.cos(a) * 0.17, 0.36 + Math.sin(a) * 0.12]); }
  const bushes = new THREE.InstancedMesh(blobGeometry(1, 0.2, 7), leafM('#3b9a48'), bushSpots.length);
  bushSpots.forEach(([x, z], i) => { const s = 0.018 + rnd() * 0.01; dummy.position.set(x, heightAt(x, z) + s * 0.6, z); dummy.scale.set(s * 1.3, s, s * 1.3); dummy.rotation.set(0, rnd() * TAU, 0); dummy.updateMatrix(); bushes.setMatrixAt(i, dummy.matrix); });
  add(grp(bushes), { at: 0.15, lift: 0.08, ground: false });
  // flowers in the beds and by the bushes
  const nF = lowTier ? 120 : 280;
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ roughness: 0.6 }), nF);
  const fc = ['#ff6b8a', '#ffd84a', '#ffffff', '#c58aff', '#ff9a3d'].map((c) => new THREE.Color(c));
  for (let i = 0; i < nF; i++) {
    let x, z;
    if (i % 3 === 0) { x = (rnd() < 0.5 ? -1 : 1) * (0.19 + rnd() * 0.16); z = -0.335 + (rnd() - 0.5) * 0.035; } else { const b = bushSpots[i % bushSpots.length]; x = b[0] + (rnd() - 0.5) * 0.07; z = b[1] + (rnd() - 0.5) * 0.07; }
    const s = 0.005 + rnd() * 0.003;
    dummy.position.set(x, heightAt(x, z) + 0.006, z); dummy.scale.setScalar(s); dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix); flowers.setColorAt(i, fc[i % fc.length]);
  }
  add(grp(flowers), { at: 0.2, lift: 0.04, ground: false });
  // rocks on the hills
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), matte('#8d8f96', 0.95), 16);
  for (let i = 0; i < 16; i++) { const a = Math.PI + (rnd() * 1.6 - 0.8) * Math.PI, r = 0.8 + rnd() * 0.14; const x = Math.sin(a) * r, z = Math.cos(a) * r; const s = 0.012 + rnd() * 0.02; dummy.position.set(x, heightAt(x, z) + s * 0.3, z); dummy.scale.set(s, s * 0.7, s); dummy.rotation.set(rnd(), rnd() * TAU, rnd()); dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix); }
  add(grp(rocks), { at: 0.1, lift: 0.05, ground: false });
  // picket fence along the front edge (with a gap for the path)
  const pick = [];
  for (let a = -1.25; a <= 1.25; a += 0.045) { const x = Math.sin(a) * 0.96, z = Math.cos(a) * 0.96; if (Math.abs(x) < 0.1) continue; pick.push([x, z, a]); }
  // (a low rounded hedge, not a fence, so the edge reads as a garden border rather than a plate rim)
  const fence = new THREE.InstancedMesh(blobGeometry(1, 0.18, 11), leafM('#4a9f3c'), pick.length);
  pick.forEach(([x, z, a], i) => { const s = 0.022 + rnd() * 0.008; dummy.position.set(x, heightAt(x, z) + s * 0.5, z); dummy.scale.set(s * 1.4, s * 0.9, s * 1.1); dummy.rotation.set(0, a + rnd(), 0); dummy.updateMatrix(); fence.setMatrixAt(i, dummy.matrix); });
  add(grp(fence), { at: 0.3, lift: 0.06, ground: false });
  // lamps along the main path and the plaza
  const lampSpots = [[-0.12, 0.2], [0.12, 0.2], [-0.12, 0.48], [0.12, 0.48], [-0.12, 0.78], [0.12, 0.78], [-0.38, -0.12], [0.38, -0.12]];
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.004, 1, 6), metal('#2a2e3a', 0.4), lampSpots.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 10, 8), glowM('#ffe2a0', 2.4), lampSpots.length);
  lampSpots.forEach(([x, z], i) => { const y = heightAt(x, z); dummy.position.set(x, y + 0.05, z); dummy.scale.set(1, 0.1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix); dummy.position.set(x, y + 0.104, z); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix); });
  heads.userData.noCast = true;
  add(grp(posts, heads), { at: 0.35, lift: 0.08, ground: false });
  // benches
  const bench = () => { const b = new THREE.Group(); const w2 = matte('#a8683a', 0.75); b.add(at(box(0.07, 0.005, 0.022, w2), 0, 0.022, 0), at(box(0.07, 0.018, 0.004, w2), 0, 0.036, -0.011)); for (const x of [-0.03, 0.03]) b.add(at(box(0.004, 0.022, 0.02, metal('#2a2e3a')), x, 0.011, 0)); return b; };
  [[-0.24, -0.06, 0.25], [0.24, -0.06, -0.25], [0.44, 0.52, -0.9], [-0.18, 0.4, 0.3]].forEach(([x, z, r], i) => { const b = bench(); b.position.set(x, 0, z); b.rotation.y = r; add(b, { at: 0.4 + i * 0.03, lift: 0.05 }); });

  // shadows: everything solid casts and receives
  group.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noCast && o !== ground; o.receiveShadow = true; } });

  return {
    group,
    ownGround: true,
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
