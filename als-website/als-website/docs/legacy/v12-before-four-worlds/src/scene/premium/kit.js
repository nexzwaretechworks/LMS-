/**
 * Premium learning-world kit: procedural textures (with normal maps), PBR materials and an
 * architecture builder (bevelled masonry blocks with modelled windows, cornices, quoins,
 * hip roofs with tiles, ridge caps, gutters, dormers and chimneys).
 *
 * All sizes are in planet radii (the world is built for R = 1 and scaled by the planet).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rnd = rng(7311);

// ---------------------------------------------------------------- noise (2D value noise, fbm)
const PERM = new Uint8Array(512);
{ const r = rng(99); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
export function vnoise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const h = (i, j) => PERM[(PERM[(X + i) & 255] + Y + j) & 255] / 255;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h(0, 0), h(1, 0), u), lerp(h(0, 1), h(1, 1), u), v);
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += vnoise(x * f + i * 13.1, y * f - i * 7.7) * a; n += a; a *= 0.5; f *= 2.02; } return s / n; }

// ---------------------------------------------------------------- textures
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(c, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
/** A tangent-space normal map from a height canvas (brighter = higher). */
export function normalTex(hc, strength = 2, repeat = null) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h, () => {});
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const k = (y * w + x) * 4;
    img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return tex(out, { srgb: false, repeat });
}
export function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export const FONT = (wt, px) => `${wt} ${px}px "Lexend", "Fredoka", "Segoe UI", Arial, sans-serif`;

// ---------------------------------------------------------------- materials (cached)
const cache = new Map();
const once = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };

/** Rendered plaster: fine trowel variation and grain, with a matching normal map. */
export const plaster = (color) => once(`pl${color}`, () => {
  const S = 256;
  const hc = canvas(S, S, (g) => { const img = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; const v = 0.5 + (fbm(x / 22, y / 22, 3) - 0.5) * 0.5 + (Math.random() - 0.5) * 0.18; img.data.set([v * 255, v * 255, v * 255, 255], i * 4); } g.putImageData(img, 0, 0); });
  const c = new THREE.Color(color);
  const mc = canvas(S, S, (g) => { g.drawImage(hc, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.55; g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, 0, S, S); });
  return new THREE.MeshStandardMaterial({ map: tex(mc, { repeat: [6, 6] }), normalMap: normalTex(hc, 1.2, [6, 6]), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.88 });
});
export const matte = (color, roughness = 0.6, metalness = 0) => once(`m${color}${roughness}${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
export const gloss = (color) => once(`gl${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }));
export const metal = (color, roughness = 0.3) => once(`mt${color}${roughness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, envMapIntensity: 1.2 }));
export const gold = () => metal('#e2b04a', 0.22);
export const glass = () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: '#9cc7e6', roughness: 0.04, metalness: 0.1, envMapIntensity: 1.8, clearcoat: 1, emissive: '#ffcf8a', emissiveIntensity: 0.16 }));
export const glow = (color, i = 2) => once(`gw${color}${i}`, () => new THREE.MeshStandardMaterial({ color: '#111111', emissive: color, emissiveIntensity: i }));

/** Clay roof tiles: overlapping barrel rows with colour variation and a normal map. */
export const tiles = (color) => once(`tl${color}`, () => {
  const S = 256, rows = 8, cols = 8;
  const hc = canvas(S, S, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const x = c * (S / cols) + (r % 2) * (S / cols / 2), y = r * (S / rows);
      const gr = g.createLinearGradient(x, 0, x + S / cols, 0);
      gr.addColorStop(0, '#333'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#333');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + S / cols - 1, y); g.lineTo(x + S / cols - 1, y + S / rows * 0.86); g.quadraticCurveTo(x + S / cols / 2, y + S / rows * 1.12, x + 1, y + S / rows * 0.86); g.closePath(); g.fill();
    }
  });
  const base = new THREE.Color(color);
  const mc = canvas(S, S, (g) => {
    g.fillStyle = `#${base.clone().multiplyScalar(0.45).getHexString()}`; g.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const x = c * (S / cols) + (r % 2) * (S / cols / 2), y = r * (S / rows);
      const v = 0.82 + Math.random() * 0.3;
      const gr = g.createLinearGradient(x, y, x, y + S / rows);
      gr.addColorStop(0, `#${base.clone().multiplyScalar(v * 1.1).getHexString()}`); gr.addColorStop(1, `#${base.clone().multiplyScalar(v * 0.72).getHexString()}`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + S / cols - 1, y); g.lineTo(x + S / cols - 1, y + S / rows * 0.86); g.quadraticCurveTo(x + S / cols / 2, y + S / rows * 1.12, x + 1, y + S / rows * 0.86); g.closePath(); g.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex(mc, { repeat: [1, 1] }), normalMap: normalTex(hc, 3), roughness: 0.62, side: THREE.DoubleSide });
});

/** Cut stone (plinths, steps, edging). */
export const stone = (color = '#cbbfa8', scale = 6) => once(`st${color}${scale}`, () => {
  const S = 256;
  const hc = canvas(S, S, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#000'; g.lineWidth = 3;
    for (let y = 0; y <= S; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = ((y / 32) % 2) * 32; x <= S; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  });
  const c = new THREE.Color(color);
  const mc = canvas(S, S, (g) => { g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, 0, S, S); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(Math.random() * S, Math.random() * S, 3, 3); } g.globalAlpha = 0.35; g.drawImage(hc, 0, 0); });
  return new THREE.MeshStandardMaterial({ map: tex(mc, { repeat: [scale, scale] }), normalMap: normalTex(hc, 2, [scale, scale]), roughness: 0.8 });
});

/** Painted timber. */
export const wood = (color = '#9a6236') => once(`wd${color}`, () => {
  const S = 128;
  const c = new THREE.Color(color);
  const mc = canvas(S, S, (g) => { g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 2) { g.fillStyle = `rgba(0,0,0,${0.04 + 0.08 * fbm(0, y / 9, 2)})`; g.fillRect(0, y, S, 1); } });
  return new THREE.MeshStandardMaterial({ map: tex(mc, { repeat: [1, 1] }), roughness: 0.7 });
});

/** A texture face for signs: map + gentle self-light so it reads in shade. */
export const signFace = (t, ei = 0.35) => new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: ei, roughness: 0.45 });

// ---------------------------------------------------------------- geometry helpers
export const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export const rbox = (w, h, d, m, r = 0.003) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);
export const cyl = (rt, rb, h, m, seg = 20) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
export const grp = (...k) => { const g = new THREE.Group(); k.forEach((o) => g.add(o)); return g; };

/** A classical column: base, slightly tapered shaft with fluting-like facets, capital. */
export function column(h, r, m) {
  const p = [];
  const pts = [[0, 0], [r * 1.45, 0], [r * 1.45, h * 0.03], [r * 1.25, h * 0.05], [r * 1.1, h * 0.07], [r, h * 0.09], [r * 0.88, h * 0.88], [r * 1.0, h * 0.9], [r * 1.2, h * 0.94], [r * 1.5, h * 0.96], [r * 1.5, h], [0, h]];
  for (const [x, y] of pts) p.push(new THREE.Vector2(x, y));
  return new THREE.Mesh(new THREE.LatheGeometry(p, 24), m);
}

/** Hip roof with tile UVs laid along each slope (eaves at y = 0). */
export function hipRoofGeo(w, d, h, ov = 0.018, tileSize = 0.028) {
  const W = w / 2 + ov, D = d / 2 + ov;
  const swap = D > W; // ridge along the longer side
  const A = swap ? D : W, B = swap ? W : D, rl = Math.max(0, A - B);
  const pos = [], uv = [];
  const slopeF = Math.hypot(B, h), slopeS = Math.hypot(B, h); // both hips use the same pitch
  const push = (p, u, v) => { pos.push(...(swap ? [p[2], p[1], p[0]] : p)); uv.push(u / tileSize, v / tileSize); };
  // long faces (quads as two triangles), eave along x
  for (const s of [1, -1]) {
    const e0 = [-A, 0, s * B], e1 = [A, 0, s * B], r1 = [rl, h, 0], r0 = [-rl, h, 0];
    const tri = (a, b, c) => { for (const p of s > 0 ? [a, b, c] : [a, c, b]) push(p, p[0], (B - Math.abs(p[2])) / B * slopeF); };
    tri(e0, e1, r1); tri(e0, r1, r0);
  }
  // hip ends, eave along z
  for (const s of [1, -1]) {
    const e0 = [s * A, 0, -B], e1 = [s * A, 0, B], r = [s * rl, h, 0];
    for (const p of s > 0 ? [e0, r, e1] : [e0, e1, r]) push(p, p[2], (A - Math.abs(p[0])) / B * slopeS);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return { geo: g, ridge: rl, swap, A, B };
}

/** Window parts (unit size, scaled per instance): frame with mullion and transom, glass, sill, head. */
const WIN = (() => {
  const d = 0.006, t = 0.11;
  const parts = [
    new THREE.BoxGeometry(1, t, d).translate(0, 0.5 - t / 2, 0), new THREE.BoxGeometry(1, t, d).translate(0, -0.5 + t / 2, 0),
    new THREE.BoxGeometry(t, 1, d).translate(-0.5 + t / 2, 0, 0), new THREE.BoxGeometry(t, 1, d).translate(0.5 - t / 2, 0, 0),
    new THREE.BoxGeometry(0.07, 1, d * 0.7).translate(0, 0, 0), new THREE.BoxGeometry(1, 0.06, d * 0.7).translate(0, 0.2, 0),
  ];
  return {
    frame: mergeGeometries(parts),
    glass: new THREE.PlaneGeometry(0.92, 0.92),
    sill: new THREE.BoxGeometry(1.2, 0.09, 1).translate(0, -0.55, 0.5),
    head: new THREE.BoxGeometry(1.16, 0.14, 1).translate(0, 0.6, 0.5),
  };
})();

/**
 * A storeyed block with modelled detail. Returns a Group (origin at the centre of its footprint,
 * on the ground) with userData.h = eave height. Windows are instanced per block.
 *   front: +z. skipFront: half-width of a gap left in the front windows (for an entrance).
 */
export function block({ w, d, floors, fh = 0.072, wall = '#f2e4c8', trim = '#fbf7ef', frameC = '#ffffff', headC = null, bay = 0.075, skipFront = 0, plinthC = '#bfae92', roof = null, faces = [1, 1, 1, 1] }) {
  const g = new THREE.Group();
  const pl = 0.024, H = pl + floors * fh;
  g.add(at(rbox(w + 0.012, pl, d + 0.012, stone(plinthC, 3), 0.002), 0, pl / 2, 0));
  g.add(at(rbox(w, floors * fh, d, plaster(wall), 0.003), 0, pl + floors * fh / 2, 0));
  const trimM = matte(trim, 0.5);
  // string courses between floors and a crowning cornice
  if (floors > 1) g.add(new THREE.Mesh(mergeGeometries(Array.from({ length: floors - 1 }, (_, i) => new THREE.BoxGeometry(w + 0.008, 0.006, d + 0.008).translate(0, pl + (i + 1) * fh, 0))), trimM));
  g.add(at(rbox(w + 0.022, 0.012, d + 0.022, trimM, 0.003), 0, H + 0.004, 0));
  g.add(at(box(w + 0.012, 0.005, d + 0.012, trimM), 0, H - 0.006, 0));
  // quoins on the corners
  const qs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < floors * 3; i++) {
    const long = i % 2 === 0, y = pl + (i + 0.5) * fh / 3;
    qs.push(new THREE.BoxGeometry(long ? 0.026 : 0.016, fh / 3 - 0.003, 0.006).translate(sx * (w / 2 - (long ? 0.013 : 0.008)), y, sz * (d / 2 + 0.002)));
    qs.push(new THREE.BoxGeometry(0.006, fh / 3 - 0.003, long ? 0.016 : 0.026).translate(sx * (w / 2 + 0.002), y, sz * (d / 2 - (long ? 0.008 : 0.013))));
  }
  g.add(new THREE.Mesh(mergeGeometries(qs), matte(trim, 0.55)));
  // windows
  const mats = [];
  const faceDefs = [[0, 1, w], [Math.PI, -1, w], [-Math.PI / 2, -1, d], [Math.PI / 2, 1, d]]; // front, back, left, right
  const dummy = new THREE.Object3D();
  faceDefs.forEach(([ry, s, L], fi) => {
    if (!faces[fi]) return;
    const n = Math.max(1, Math.floor((L - 0.05) / bay));
    for (let f = 0; f < floors; f++) for (let b = 0; b < n; b++) {
      const off = (b - (n - 1) / 2) * ((L - 0.05) / n);
      if (fi === 0 && Math.abs(off) < skipFront) continue;
      const ww = Math.min(bay * 0.56, (L - 0.05) / n * 0.6), wh = fh * (f === 0 ? 0.6 : 0.56);
      const y = pl + f * fh + fh * 0.5;
      dummy.rotation.set(0, ry, 0);
      const nrm = new THREE.Vector3(0, 0, 1).applyEuler(dummy.rotation);
      const tang = new THREE.Vector3(1, 0, 0).applyEuler(dummy.rotation);
      const half = fi < 2 ? d / 2 : w / 2;
      dummy.position.copy(nrm).multiplyScalar(half + 0.002).addScaledVector(tang, off).setY(y);
      dummy.scale.set(ww, wh, 1);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
  });
  if (mats.length) {
    const mk = (geo, m, sz = 1) => {
      const im = new THREE.InstancedMesh(geo, m, mats.length);
      mats.forEach((mm, i) => {
        if (sz !== 1) { const t = mm.clone(); const e = new THREE.Matrix4().makeScale(1, 1, sz); t.multiply(e); im.setMatrixAt(i, t); } else im.setMatrixAt(i, mm);
      });
      return im;
    };
    const glassI = mk(WIN.glass, glass());
    glassI.position.z = 0; glassI.userData.noShadow = true;
    const frameI = mk(WIN.frame, matte(frameC, 0.45));
    const sillI = mk(WIN.sill, trimM, 0.014);
    g.add(glassI, frameI, sillI);
    if (headC) g.add(mk(WIN.head, gloss(headC), 0.012));
  }
  g.userData.h = H;
  if (roof) {
    const r = hipRoofGeo(w, d, roof.h ?? Math.min(w, d) * 0.42, roof.ov ?? 0.02);
    const rm = new THREE.Mesh(r.geo, tiles(roof.color));
    rm.position.y = H + 0.008;
    g.add(rm);
    // ridge cap and gutters
    if (r.ridge > 0) {
      const cap = cyl(0.007, 0.007, r.ridge * 2 + 0.01, tiles(roof.color), 10);
      cap.rotation.z = Math.PI / 2; if (r.swap) cap.rotation.set(Math.PI / 2, 0, 0);
      cap.position.y = H + 0.008 + (roof.h ?? Math.min(w, d) * 0.42) + 0.002;
      g.add(cap);
    }
    const gM = matte('#e9e4da', 0.4, 0.2);
    const W2 = w / 2 + (roof.ov ?? 0.02), D2 = d / 2 + (roof.ov ?? 0.02);
    g.add(at(box(W2 * 2, 0.008, 0.008, gM), 0, H + 0.006, D2), at(box(W2 * 2, 0.008, 0.008, gM), 0, H + 0.006, -D2));
    g.add(at(box(0.008, 0.008, D2 * 2, gM), W2, H + 0.006, 0), at(box(0.008, 0.008, D2 * 2, gM), -W2, H + 0.006, 0));
    // dormers on the front slope
    const rh = roof.h ?? Math.min(w, d) * 0.42;
    for (const x of roof.dormers || []) {
      const dm = new THREE.Group();
      dm.add(at(box(0.05, 0.04, 0.05, plaster(wall)), 0, 0.02, 0));
      const dr = hipRoofGeo(0.05, 0.05, 0.026, 0.006);
      dm.add(at(new THREE.Mesh(dr.geo, tiles(roof.color)), 0, 0.04, 0));
      const gl = new THREE.Mesh(WIN.glass, glass()); gl.scale.set(0.028, 0.026, 1); gl.position.set(0, 0.02, 0.0262); dm.add(gl);
      const fr = new THREE.Mesh(WIN.frame, matte(frameC, 0.45)); fr.scale.set(0.03, 0.028, 1); fr.position.set(0, 0.02, 0.0265); dm.add(fr);
      dm.position.set(x, H + 0.008 + rh * 0.3, D2 - (D2) * 0.42);
      g.add(dm);
    }
    for (const [x, z] of roof.chimneys || []) {
      g.add(at(rbox(0.026, 0.07, 0.026, stone('#b9876a', 1), 0.002), x, H + rh * 0.7, z));
      g.add(at(box(0.032, 0.008, 0.032, trimM), x, H + rh * 0.7 + 0.038, z));
    }
  }
  return g;
}

/** A canvas-painted sign texture: lines = [[text, px, weight, colour, y], ...]. */
export function signTex(lines, { w = 1024, h = 256, bg = '#173a8f', border = '#f2c14e', radius = 40 } = {}) {
  return tex(canvas(w, h, (g) => {
    g.fillStyle = border; rr(g, 0, 0, w, h, radius); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg); gr.addColorStop(1, '#0d2360');
    g.fillStyle = gr; rr(g, 10, 10, w - 20, h - 20, radius - 8); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, px, wt, c, y] of lines) { g.fillStyle = c; g.font = FONT(wt, px); g.fillText(t, w / 2, h * y); }
  }));
}
