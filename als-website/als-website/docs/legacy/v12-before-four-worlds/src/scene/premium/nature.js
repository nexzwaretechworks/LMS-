/**
 * Landscape for the premium learning worlds: a sculpted terrain that domes up out of the lower
 * shell (it continues the planet's curve instead of sitting on a flat disc), its painted ground,
 * baked ambient occlusion, leaf-card trees, trimmed hedges, grass tufts, flowers, rocks and water.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp, smooth, lerp, rng, fbm, canvas, tex, normalTex } from './kit.js';

export const EDGE = 0.985; // the terrain meets the shell's rim here

/**
 * A terrain description: a dome (its crown height, how it falls to the rim), level pads for
 * buildings and zones, hollows (ponds) and a rolling back country.
 */
export function makeTerrain({ crown = 0.3, pads = [], hollows = [], hills = 0.07 }) {
  const dome = (r) => { const u = Math.min(1, r / EDGE); return crown * Math.pow(Math.max(0, 1 - u * u), 0.62); };
  const padMask = (p, x, z) => {
    const dx = Math.max(0, Math.abs(x - p.x) - p.w), dz = Math.max(0, Math.abs(z - p.z) - p.d);
    return 1 - smooth(0, p.soft ?? 0.06, Math.hypot(dx, dz));
  };
  // level of each pad: the dome's height at its centre unless given
  for (const p of pads) if (p.y === undefined) p.y = dome(Math.hypot(p.x, p.z));
  function height(x, z) {
    const r = Math.hypot(x, z);
    if (r >= EDGE) return 0;
    let h = dome(r);
    // rolling hills towards the back and sides
    const back = smooth(0.1, -0.6, z / (r || 1));
    h += hills * back * smooth(0.5, 0.78, r) * (1 - smooth(0.9, EDGE, r)) * (0.6 + 0.8 * fbm(x * 3 + 4, z * 3 - 2, 3));
    h += 0.006 * (fbm(x * 14, z * 14, 2) - 0.5); // gentle ground undulation
    for (const p of pads) { const m = padMask(p, x, z); h = lerp(h, p.y, m); }
    for (const o of hollows) { const d = Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz); h -= o.depth * (1 - smooth(0.55, 1.05, d)); }
    return h;
  }
  return { height, dome, pads, hollows };
}

/** The terrain mesh: a polar grid, planar UVs for the painted ground, vertex ambient occlusion. */
export function terrainMesh(T, { rings = 120, segs = 360, ao = () => 0, map, normalMap }) {
  const pos = [], uv = [], col = [], idx = [];
  const ring = (i) => EDGE * Math.pow(i / rings, 0.85);
  pos.push(0, T.height(0, 0), 0); uv.push(0.5, 0.5); col.push(1, 1, 1);
  for (let i = 1; i <= rings; i++) {
    const r = ring(i);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = i === rings ? 0 : T.height(x, z);
      pos.push(x, y, z);
      uv.push((x / EDGE + 1) / 2, 1 - (z / EDGE + 1) / 2);
      const k = clamp(1 - ao(x, z), 0.35, 1);
      col.push(k, k, k);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + ((j + 1) % segs), c = 1 + i * segs + j, d = 1 + i * segs + ((j + 1) % segs);
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // slope shading on top of the AO: banks are a little darker and browner
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const s = 1 - n.getY(i); c.setXYZ(i, c.getX(i) * (1 - s * 0.6), c.getY(i) * (1 - s * 0.5), c.getZ(i) * (1 - s * 0.7)); }
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.95 }));
  m.receiveShadow = true;
  return m;
}

/** The rim of the world: where the land meets the shell, a band of soil and rock just inside the gold lip. */
export function earthSkirt(T, { segs = 360 }) {
  // a short wall from the terrain edge down into the shell (seen only at grazing angles)
  const pos = [], idx = [];
  for (let j = 0; j <= segs; j++) {
    const a = (j / segs) * TAU, x = Math.cos(a), z = Math.sin(a);
    pos.push(x * EDGE, 0.0, z * EDGE, x * EDGE * 0.99, -0.06, z * EDGE * 0.99);
    if (j < segs) { const k = j * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#5a3f28', roughness: 1 }));
}

// ---------------------------------------------------------------- trees
/** A leaf-cluster card texture (alpha), drawn once per palette. */
function leafCard(colors, seed) {
  const r = rng(seed);
  const c = canvas(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      const a = r() * TAU, d = Math.pow(r(), 0.7) * 100;
      const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      const L = 18 + r() * 16;
      g.save(); g.translate(x, y); g.rotate(r() * TAU);
      const col = colors[Math.floor(r() * colors.length)];
      const gr = g.createLinearGradient(-L, 0, L, 0); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.48, L, 0); g.quadraticCurveTo(0, L * 0.48, -L, 0); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L * 0.9, 0); g.lineTo(L * 0.9, 0); g.stroke();
      g.restore();
    }
  });
  const t = tex(c);
  t.anisotropy = 4;
  return t;
}

/**
 * A tree template: tapered trunk with branches and a crown of leaf cards whose normals point out
 * from the crown (soft, volumetric lighting) and whose colours darken towards the inside (AO).
 */
function treeTemplate({ seed, height = 0.16, crownR = 0.075, crownH = 1, cards = 90, cardSize = 0.05, palette, trunkC = '#6b4628', lumps = 3 }) {
  const r = rng(seed);
  const trunkH = height * 0.48;
  const parts = [new THREE.CylinderGeometry(0.0045, 0.008, trunkH, 8).translate(0, trunkH / 2, 0)];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.CylinderGeometry(0.0018, 0.0035, height * 0.25, 6).translate(0, height * 0.125, 0);
    b.rotateZ(0.6 + r() * 0.3); b.rotateY(r() * TAU); b.translate(0, trunkH * (0.7 + r() * 0.3), 0);
    parts.push(b);
  }
  const trunk = mergeGeometries(parts);
  // crown lumps
  const centres = [];
  for (let i = 0; i < lumps; i++) centres.push(new THREE.Vector3((r() - 0.5) * crownR * 0.8, trunkH + crownR * crownH * (0.75 + r() * 0.5), (r() - 0.5) * crownR * 0.8));
  const cardGeos = [];
  const C = new THREE.Vector3(0, trunkH + crownR * crownH, 0);
  for (let i = 0; i < cards; i++) {
    const c0 = centres[i % lumps];
    const dir = new THREE.Vector3(r() - 0.5, (r() - 0.5) * crownH, r() - 0.5).normalize();
    const p = c0.clone().addScaledVector(dir, crownR * Math.pow(r(), 0.35) * 0.85);
    const s = cardSize * (0.7 + r() * 0.6);
    const q = new THREE.PlaneGeometry(s, s);
    q.rotateX(r() * TAU); q.rotateY(r() * TAU); q.rotateZ(r() * TAU);
    q.translate(p.x, p.y, p.z);
    // normals from the crown centre; colour darker deep inside and underneath
    const n = q.attributes.normal, pp = q.attributes.position;
    const cols = new Float32Array(pp.count * 3);
    for (let k = 0; k < pp.count; k++) {
      const v = new THREE.Vector3(pp.getX(k), pp.getY(k), pp.getZ(k));
      const o = v.clone().sub(C); o.y /= crownH;
      const d = o.length() / crownR;
      o.normalize(); n.setXYZ(k, o.x, o.y, o.z);
      const sh = clamp(0.45 + 0.55 * d + 0.25 * o.y, 0.35, 1.15);
      cols.set([sh, sh, sh], k * 3);
    }
    q.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    cardGeos.push(q);
  }
  const crown = mergeGeometries(cardGeos);
  const leafM = new THREE.MeshStandardMaterial({ map: leafCard(palette, seed + 3), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 });
  // foliage cards carry spherical crown normals: keep them on both faces (no back-face flip, which darkens leaves)
  leafM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal *= faceDirection;'); };
  return { trunk, crown, leafM, trunkM: new THREE.MeshStandardMaterial({ color: trunkC, roughness: 0.9 }) };
}

export const PALETTES = {
  green: [['#2f7d32', '#4caf50'], ['#3b8f3a', '#6cc04a'], ['#256b2a', '#3f9a3c']],
  spring: [['#5aa838', '#8fd14f'], ['#3e8f34', '#74c043']],
  blossom: [['#f48fb1', '#fbc4d8'], ['#ec6f9e', '#f7a8c8'], ['#fff0f6', '#ffd3e6']],
  autumn: [['#e07b24', '#f6b23c'], ['#d4542a', '#f08a3a'], ['#c9a227', '#f2cf4a']],
  dark: [['#1f5e2b', '#2f7d32'], ['#24642e', '#3a8a3a']],
};

/**
 * Instanced trees. spots: [[x, z, scale, kind]], kind: index into kinds. Returns a Group.
 */
export function forest(spots, height, { lowTier = false } = {}) {
  const kinds = [
    treeTemplate({ seed: 11, palette: PALETTES.green, cards: lowTier ? 50 : 110 }),
    treeTemplate({ seed: 23, palette: PALETTES.dark, height: 0.2, crownR: 0.055, crownH: 1.9, cards: lowTier ? 46 : 100, lumps: 2 }),
    treeTemplate({ seed: 37, palette: PALETTES.blossom, cards: lowTier ? 50 : 105, crownR: 0.07 }),
    treeTemplate({ seed: 41, palette: PALETTES.autumn, cards: lowTier ? 50 : 105 }),
    treeTemplate({ seed: 53, palette: PALETTES.spring, cards: lowTier ? 50 : 110, crownR: 0.085 }),
  ];
  const g = new THREE.Group();
  const dummy = new THREE.Object3D();
  const r = rng(77);
  kinds.forEach((k, ki) => {
    const mine = spots.filter((s) => (s[3] ?? 0) === ki);
    if (!mine.length) return;
    const tI = new THREE.InstancedMesh(k.trunk, k.trunkM, mine.length);
    const cI = new THREE.InstancedMesh(k.crown, k.leafM, mine.length);
    mine.forEach(([x, z, s], i) => {
      dummy.position.set(x, height(x, z) - 0.004, z);
      dummy.rotation.set(0, r() * TAU, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      tI.setMatrixAt(i, dummy.matrix); cI.setMatrixAt(i, dummy.matrix);
    });
    tI.castShadow = cI.castShadow = true;
    cI.receiveShadow = true;
    g.add(tI, cI);
  });
  return g;
}

/** A trimmed hedge along a polyline (rounded, leafy texture). */
const hedgeMat = (() => {
  let m = null;
  return () => {
    if (m) return m;
    const S = 256;
    const hc = canvas(S, S, (g) => { const img = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; const v = fbm(x / 6, y / 6, 3); img.data.set([v * 255, v * 255, v * 255, 255], i * 4); } g.putImageData(img, 0, 0); });
    const mc = canvas(S, S, (g) => { g.fillStyle = '#2f7a30'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'overlay'; g.drawImage(hc, 0, 0); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${190 + Math.random() * 50},${60 + Math.random() * 40},0.35)`; g.fillRect(Math.random() * S, Math.random() * S, 3, 2); } });
    m = new THREE.MeshStandardMaterial({ map: tex(mc, { repeat: [3, 1] }), normalMap: normalTex(hc, 4, [3, 1]), roughness: 0.9 });
    return m;
  };
})();
export function hedge(points, height, { w = 0.022, h = 0.022 } = {}) {
  const geos = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i], [x1, z1] = points[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(L / 0.03));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const ax = lerp(x0, x1, t0), az = lerp(z0, z1, t0), bx = lerp(x0, x1, t1), bz = lerp(z0, z1, t1);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const seg = new THREE.CapsuleGeometry(h / 2, Math.hypot(bx - ax, bz - az), 3, 8);
      seg.rotateZ(Math.PI / 2); seg.scale(1, 1, w / h);
      seg.rotateY(-Math.atan2(bz - az, bx - ax));
      seg.translate(mx, height(mx, mz) + h * 0.45, mz);
      seg.deleteAttribute('uv');
      const p = seg.attributes.position, uv = new Float32Array(p.count * 2);
      for (let j = 0; j < p.count; j++) { uv[j * 2] = (p.getX(j) + p.getZ(j)) * 30; uv[j * 2 + 1] = p.getY(j) * 30; }
      seg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geos.push(seg);
    }
  }
  const m = new THREE.Mesh(mergeGeometries(geos), hedgeMat());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Grass tufts (crossed alpha cards), scattered by a density function. */
export function grassTufts(n, height, accept, seed = 5) {
  const c = canvas(128, 128, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = 14 + Math.random() * 100, h = 60 + Math.random() * 60, lean = (Math.random() - 0.5) * 30;
      const gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, '#2d6e24'); gr.addColorStop(1, '#9bd85a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - 3, 128); g.quadraticCurveTo(x + lean * 0.4, 128 - h * 0.6, x + lean, 128 - h); g.quadraticCurveTo(x + lean * 0.4 + 2, 128 - h * 0.6, x + 3, 128); g.fill();
    }
  });
  const q1 = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), q2 = q1.clone().rotateY(Math.PI / 2);
  const geo = mergeGeometries([q1, q2, q1.clone().rotateY(Math.PI), q2.clone().rotateY(Math.PI)]); // both faces as front faces (a DoubleSide back face flips the up-normal and renders black)
  const n0 = geo.attributes.normal; for (let i = 0; i < n0.count; i++) n0.setXYZ(i, 0, 1, 0); // lit like the ground
  const t = tex(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; // no mips: they blend blades into the black background
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.9 });
  const im = new THREE.InstancedMesh(geo, m, n);
  im.userData.noShadow = true; // thin blades cast speckled black shadows
  const r = rng(seed), d = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < n * 8 && k < n; i++) {
    const a = r() * TAU, rad = Math.sqrt(r()) * EDGE * 0.97, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (!accept(x, z)) continue;
    const s = 0.012 + r() * 0.012;
    d.position.set(x, height(x, z) - 0.001, z); d.rotation.set(0, r() * TAU, 0); d.scale.set(s * 1.4, s, s * 1.4); d.updateMatrix();
    im.setMatrixAt(k++, d.matrix);
  }
  im.count = k;
  return im;
}

/** Flowers: tiny instanced blooms with stems, in beds. */
export function flowers(spots, height) {
  const head = new THREE.IcosahedronGeometry(1, 1);
  const im = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.5 }), spots.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z, col], i) => { const s = 0.0045 + Math.random() * 0.002; d.position.set(x, height(x, z) + 0.008 + Math.random() * 0.006, z); d.scale.set(s, s * 0.7, s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set(col)); });
  im.castShadow = true;
  return im;
}

/** Smooth rounded rocks. */
export function rocks(spots, height, color = '#8f8c86') {
  let geo = new THREE.IcosahedronGeometry(1, 2);
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = mergeVertices(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(1 + (fbm(v.x * 2 + 3, v.z * 2 + v.y, 3) - 0.5) * 0.5); p.setXYZ(i, v.x, v.y * 0.7, v.z); }
  geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }), spots.length);
  const d = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => { d.position.set(x, height(x, z) + s * 0.15, z); d.rotation.set(0, Math.random() * TAU, 0); d.scale.setScalar(s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.castShadow = im.receiveShadow = true;
  return im;
}

/** Still water with soft ripples and reflections. */
export function water(shape, y) {
  const S = 256;
  const hc = canvas(S, S, (g) => { const img = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const x = i % S, yy = (i / S) | 0; const v = 0.5 + 0.5 * Math.sin((fbm(x / 18, yy / 18, 3)) * 14); img.data.set([v * 255, v * 255, v * 255, 255], i * 4); } g.putImageData(img, 0, 0); });
  const nm = normalTex(hc, 1.5, [3, 3]);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), new THREE.MeshPhysicalMaterial({ color: '#2a8fb0', roughness: 0.06, metalness: 0.1, normalMap: nm, normalScale: new THREE.Vector2(0.25, 0.25), clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 0.92 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  m.userData.ripple = nm;
  return m;
}
