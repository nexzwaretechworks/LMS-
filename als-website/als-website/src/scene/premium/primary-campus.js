/**
 * The Primary learning world (premium design): a complete miniature school universe on a domed
 * landscape that rises out of the lower half of the planet.
 *
 *   school     a large three-storey main block with a four-storey clock tower (belfry, copper dome,
 *              gold finial, ALS flag), a classical entrance portico with the ALS crest and sign,
 *              two classroom wings joined by colonnades, hip roofs with dormers and chimneys
 *   plaza      patterned paving, a tiered fountain, flowerbeds, benches, lamps, a flagpole
 *   playground play towers with roofs, a bridge, a spiral tube slide and a wave slide, a climbing
 *              net, swings, a roundabout, spring riders and a sandpit on a soft rubber surface
 *   learning   an ABC garden (giant letters in flowerbeds), a 1-2-3 stepping-stone trail, a shapes
 *   zones      garden, a glass Nature Lab greenhouse and a Story Corner gazebo by the pond
 *   landscape  sculpted hills, a forest of leaf-canopy trees, hedges, grass, rocks, a pond with a
 *              bridge, and a welcome gate where the main path meets the rim
 *
 * Units: planet radii; +z faces the viewer. Returns { group, height, update(u, dt, reduced, open) }.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, smooth, rng, fbm, canvas, tex, normalTex, rr, FONT, matte, gloss, metal, gold, glass, glow, tiles, stone, wood, signFace, box, rbox, cyl, at, grp, column, block, signTex } from './kit.js';
import { EDGE, makeTerrain, terrainMesh, forest, hedge, grassTufts, flowers, rocks, water } from './nature.js';

const Y0 = 0.29; // the campus level (top of the dome)

// ---------------------------------------------------------------- glyphs for the learning garden
function glyphShape(ch) {
  const s = new THREE.Shape();
  const poly = (path, pts) => { path.moveTo(...pts[0]); for (const p of pts.slice(1)) path.lineTo(...p); path.closePath(); };
  const spline = (path, pts) => { path.moveTo(...pts[0]); path.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); path.closePath(); };
  if (ch === 'A') { poly(s, [[0, 0], [0.22, 0], [0.29, 0.22], [0.51, 0.22], [0.58, 0], [0.8, 0], [0.5, 1], [0.3, 1]]); const h = new THREE.Path(); poly(h, [[0.34, 0.38], [0.46, 0.38], [0.4, 0.62]]); s.holes.push(h); }
  if (ch === 'B') {
    s.moveTo(0, 0); s.lineTo(0.42, 0); s.quadraticCurveTo(0.74, 0.02, 0.72, 0.28); s.quadraticCurveTo(0.7, 0.46, 0.54, 0.52); s.quadraticCurveTo(0.68, 0.6, 0.66, 0.78); s.quadraticCurveTo(0.62, 1, 0.38, 1); s.lineTo(0, 1); s.closePath();
    const h1 = new THREE.Path(); h1.moveTo(0.2, 0.15); h1.lineTo(0.4, 0.15); h1.quadraticCurveTo(0.52, 0.17, 0.52, 0.29); h1.quadraticCurveTo(0.5, 0.42, 0.4, 0.43); h1.lineTo(0.2, 0.43); h1.closePath();
    const h2 = new THREE.Path(); h2.moveTo(0.2, 0.6); h2.lineTo(0.36, 0.6); h2.quadraticCurveTo(0.47, 0.62, 0.47, 0.73); h2.quadraticCurveTo(0.45, 0.85, 0.36, 0.85); h2.lineTo(0.2, 0.85); h2.closePath();
    s.holes.push(h1, h2);
  }
  if (ch === 'C') { s.absarc(0.5, 0.5, 0.5, 0.75, TAU - 0.75, false); s.absarc(0.5, 0.5, 0.29, TAU - 0.75, 0.75, true); s.closePath(); }
  if (ch === '1') poly(s, [[0.2, 0], [0.66, 0], [0.66, 0.16], [0.53, 0.16], [0.53, 1], [0.39, 1], [0.16, 0.82], [0.25, 0.7], [0.36, 0.79], [0.36, 0.16], [0.2, 0.16]]);
  if (ch === '2') spline(s, [[0.08, 0], [0.74, 0], [0.74, 0.17], [0.4, 0.17], [0.62, 0.4], [0.71, 0.62], [0.64, 0.86], [0.42, 1], [0.18, 0.93], [0.07, 0.74], [0.25, 0.69], [0.36, 0.82], [0.5, 0.78], [0.52, 0.6], [0.36, 0.4], [0.08, 0.13]]);
  if (ch === '3') spline(s, [[0.08, 0.14], [0.32, 0], [0.56, 0.02], [0.73, 0.18], [0.72, 0.4], [0.58, 0.52], [0.7, 0.66], [0.68, 0.86], [0.5, 1], [0.24, 0.98], [0.08, 0.84], [0.22, 0.74], [0.38, 0.84], [0.52, 0.76], [0.48, 0.62], [0.32, 0.58], [0.32, 0.44], [0.5, 0.4], [0.56, 0.24], [0.42, 0.15], [0.22, 0.22]]);
  return s;
}
function glyphMesh(ch, color, size = 0.075) {
  const g = new THREE.ExtrudeGeometry(glyphShape(ch), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 3, curveSegments: 18 });
  g.translate(-0.4, 0, -0.11);
  g.scale(size, size, size);
  return new THREE.Mesh(g, gloss(color));
}

// ---------------------------------------------------------------- the ground painting
function paintGround(S, T, layout, paper = null) {
  const X = (x) => (x / EDGE + 1) / 2 * S, Z = (z) => (z / EDGE + 1) / 2 * S, L = (v) => v / EDGE / 2 * S;
  const k = S / 2048;
  const draw = (g, heightMode) => {
    const H = (v) => `rgb(${v},${v},${v})`;
    // lawn
    if (heightMode) { g.fillStyle = H(128); g.fillRect(0, 0, S, S); }
    else {
      const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      grd.addColorStop(0, '#6dbb48'); grd.addColorStop(0.7, '#5aa83e'); grd.addColorStop(1, '#3f8a33');
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      // large-scale colour variation from a small fbm canvas, smoothly upscaled
      const n = canvas(128, 128, (c) => { const img = c.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) { const x = i % 128, y = (i / 128) | 0; const v = fbm(x / 14, y / 14, 4); img.data.set([40 + v * 60, 90 + v * 90, 30 + v * 30, 110], i * 4); } c.putImageData(img, 0, 0); });
      g.imageSmoothingEnabled = true; g.globalAlpha = 0.55; g.drawImage(n, 0, 0, S, S); g.globalAlpha = 1;
      for (let i = 0; i < 26000 * k * k + 6000; i++) { g.fillStyle = `rgba(${40 + Math.random() * 90},${110 + Math.random() * 100},${30 + Math.random() * 40},0.32)`; g.fillRect(Math.random() * S, Math.random() * S, 1.5 * k + 0.5, (3 + Math.random() * 5) * k); }
      // mown stripes on the front lawns
      g.save(); g.beginPath(); g.arc(S / 2, S / 2, L(0.9), 0, TAU); g.clip(); g.globalAlpha = 0.06; g.fillStyle = '#ffffff';
      for (let x = 0; x < S; x += 64 * k) g.fillRect(x, Z(0.1), 32 * k, S); g.restore();
      // forest floor towards the back and rim
      const ff = g.createRadialGradient(S / 2, S / 2, L(0.6), S / 2, S / 2, L(0.99)); ff.addColorStop(0, 'rgba(30,60,20,0)'); ff.addColorStop(1, 'rgba(30,55,22,0.55)');
      g.fillStyle = ff; g.fillRect(0, 0, S, S);
    }
    // paving helper: fill + joints
    const paved = (path, base, joint = 13, radial = null) => {
      g.save(); path(); g.clip();
      g.fillStyle = heightMode ? H(150) : base; g.fillRect(0, 0, S, S);
      if (!heightMode) for (let i = 0; i < 3000 * k; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(Math.random() * S, Math.random() * S, 4 * k, 4 * k); }
      g.strokeStyle = heightMode ? H(60) : 'rgba(90,70,50,0.35)'; g.lineWidth = 1.6 * k;
      if (radial) {
        const [cx, cy] = radial;
        for (let r = joint * k; r < S * 0.25; r += joint * k) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); const n = Math.max(6, Math.round(TAU * r / (joint * 1.6 * k))); for (let i = 0; i < n; i++) { const a = (i + (Math.round(r / joint) % 2) * 0.5) / n * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r + joint * k), cy + Math.sin(a) * (r + joint * k)); g.stroke(); } }
      } else {
        const st = joint * k;
        for (let y = 0; y < S; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = ((y / st) % 2) * st; x < S; x += st * 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + st); g.stroke(); } }
      }
      g.restore();
      g.save(); path(); g.strokeStyle = heightMode ? H(200) : '#8f826d'; g.lineWidth = 5 * k; g.stroke(); g.restore();
    };
    // plaza (radial around the fountain) and the forecourt
    paved(() => { rr(g, X(-0.44), Z(-0.17), L(0.88), L(0.33), 30 * k); }, '#d8c7a5', 16, [X(0), Z(0.02)]);
    // main path to the gate, side paths to the playground, the learning garden and the wings
    paved(() => { g.beginPath(); g.moveTo(X(-0.055), Z(0.15)); g.lineTo(X(0.055), Z(0.15)); g.lineTo(X(0.07), Z(0.97)); g.lineTo(X(-0.07), Z(0.97)); g.closePath(); }, '#d2bf9c', 14);
    // simple curved side paths drawn as stroked bands (paving texture via pattern)
    const stroked = (pts, w2) => {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const pth = () => { g.beginPath(); g.moveTo(X(pts[0][0]), Z(pts[0][1])); for (let i = 1; i < pts.length - 1; i += 2) g.quadraticCurveTo(X(pts[i][0]), Z(pts[i][1]), X(pts[i + 1][0]), Z(pts[i + 1][1])); };
      pth(); g.lineWidth = L(w2) + 6 * k; g.strokeStyle = heightMode ? H(200) : '#8f826d'; g.stroke();
      pth(); g.lineWidth = L(w2); g.strokeStyle = heightMode ? H(150) : '#d6c4a1'; g.stroke();
      g.restore();
    };
    stroked([[-0.06, 0.3], [-0.25, 0.3], [-0.33, 0.3]], 0.045);
    stroked([[0.06, 0.3], [0.25, 0.3], [0.33, 0.3]], 0.045);
    stroked([[-0.06, 0.62], [-0.16, 0.64], [-0.2, 0.66]], 0.035);
    stroked([[0.06, 0.66], [0.17, 0.68], [0.22, 0.7]], 0.035);
    stroked([[-0.44, -0.02], [-0.58, -0.2], [-0.6, -0.34]], 0.035);
    stroked([[0.44, -0.02], [0.6, -0.22], [0.62, -0.36]], 0.035);
    // playground: soft rubber with markings and a sandpit
    const pg = layout.playground;
    g.save(); g.beginPath(); g.ellipse(X(pg.x), Z(pg.z), L(0.21), L(0.165), 0, 0, TAU);
    g.fillStyle = heightMode ? H(135) : '#2f7fd0'; g.fill();
    g.lineWidth = 10 * k; g.strokeStyle = heightMode ? H(170) : '#ffcf3a'; g.stroke(); g.clip();
    if (!heightMode) {
      g.fillStyle = '#e9453f'; g.beginPath(); g.arc(X(pg.x + 0.1), Z(pg.z + 0.08), L(0.05), 0, TAU); g.fill();
      g.fillStyle = '#3fbf6a'; g.beginPath(); g.arc(X(pg.x - 0.12), Z(pg.z + 0.07), L(0.045), 0, TAU); g.fill();
      // hopscotch
      const cols = ['#ffd84a', '#ff8a3d', '#ff5d8f', '#9b6bff', '#4fc3f7'];
      for (let i = 0; i < 5; i++) { g.fillStyle = cols[i]; g.fillRect(X(pg.x - 0.03 + i * 0.026) , Z(pg.z + 0.12), L(0.022), L(0.022)); }
    }
    g.restore();
    g.fillStyle = heightMode ? H(140) : '#ead6a6'; g.beginPath(); g.ellipse(X(pg.x + 0.13), Z(pg.z - 0.07), L(0.06), L(0.045), 0.3, 0, TAU); g.fill();
    // learning garden: a gravel court with flowerbeds
    const lz = layout.learning;
    paved(() => { rr(g, X(lz.x - 0.2), Z(lz.z - 0.14), L(0.4), L(0.28), 40 * k); }, '#e3d3b0', 10);
    // flowerbeds (soil) along the school front and around the plaza
    const bed = (x, z, w, d) => { g.fillStyle = heightMode ? H(110) : '#6b4a2e'; rr(g, X(x - w / 2), Z(z - d / 2), L(w), L(d), 10 * k); g.fill(); };
    for (const s of [-1, 1]) { bed(s * 0.25, -0.155, 0.22, 0.03); bed(s * 0.36, 0.11, 0.1, 0.035); }
    for (const [x, z] of layout.letterBeds) bed(x, z, 0.075, 0.05);
    // pond shore
    const pd = layout.pond;
    g.fillStyle = heightMode ? H(120) : '#c9b48a'; g.beginPath(); g.ellipse(X(pd.x), Z(pd.z), L(pd.rx * 1.18), L(pd.rz * 1.25), 0, 0, TAU); g.fill();
    // on a book page: the painted land fades softly into the paper at its rim, like an illustration coming to life
    if (paper && !heightMode) {
      const pf = g.createRadialGradient(S / 2, S / 2, L(0.8), S / 2, S / 2, L(0.975));
      pf.addColorStop(0, 'rgba(0,0,0,0)'); pf.addColorStop(0.55, paper + '99'); pf.addColorStop(1, paper);
      g.fillStyle = pf; g.fillRect(0, 0, S, S);
    }
  };
  const colour = canvas(S, S, (g) => draw(g, false));
  const height = canvas(S / 2, S / 2, (g) => { g.scale(0.5, 0.5); draw(g, true); });
  return { map: tex(colour, { aniso: 8 }), normalMap: normalTex(height, 3) };
}

// ---------------------------------------------------------------- the world
export function buildPrimaryCampus({ q = { tier: 'high' }, paper = null } = {}) {
  const lowTier = q.tier === 'low';
  const r = rng(2024);
  const group = new THREE.Group();
  const items = []; // revealed in order as the planet opens
  const reveal = (obj, when, lift = 0.06) => { obj.userData.base = obj.position.clone(); obj.userData.scale0 = obj.scale.clone(); items.push({ obj, when, lift }); group.add(obj); return obj; };
  const idle = [];

  const layout = {
    playground: { x: -0.5, z: 0.36 },
    learning: { x: 0.5, z: 0.36 },
    pond: { x: -0.27, z: 0.67, rx: 0.1, rz: 0.06 },
    letterBeds: [[0.4, 0.3], [0.5, 0.3], [0.6, 0.3]],
  };
  const T = makeTerrain({
    crown: 0.3,
    pads: [
      { x: 0, z: -0.12, w: 0.6, d: 0.27, y: Y0, soft: 0.09 },
      { x: layout.playground.x, z: layout.playground.z, w: 0.2, d: 0.15, soft: 0.07 },
      { x: layout.learning.x, z: layout.learning.z, w: 0.2, d: 0.15, soft: 0.07 },
      { x: layout.pond.x, z: layout.pond.z, w: 0.12, d: 0.08, soft: 0.05 },
      { x: 0.3, z: 0.7, w: 0.08, d: 0.05, soft: 0.04 },
      { x: -0.62, z: -0.36, w: 0.07, d: 0.07, soft: 0.05 },
    ],
    hollows: [{ x: layout.pond.x, z: layout.pond.z, rx: layout.pond.rx, rz: layout.pond.rz, depth: 0.02 }],
    hills: 0.09,
  });
  const hgt = T.height;
  const place = (obj, x, z, ry = 0, dy = 0) => { obj.position.set(x, hgt(x, z) + dy, z); obj.rotation.y = ry; return obj; };

  // footprints for baked ambient occlusion: [cx, cz, halfW, halfD, rot]
  const feet = [];
  const treeSpots = [];

  // ---------------- the school
  const school = new THREE.Group();
  const main = block({ w: 0.64, d: 0.18, floors: 3, wall: '#f3e3c3', headC: '#2f6fd0', frameC: '#ffffff', skipFront: 0.085, roof: { color: '#c8473a', h: 0.085, dormers: [-0.24, -0.16, 0.16, 0.24], chimneys: [[-0.2, -0.03], [0.2, -0.03]] } });
  main.position.set(0, 0, -0.27);
  school.add(main);
  feet.push([0, -0.27, 0.33, 0.1, 0]);
  // wings (classrooms), angled to embrace the plaza, with colourful window heads
  for (const s of [-1, 1]) {
    const wing = block({ w: 0.34, d: 0.15, floors: 2, wall: s < 0 ? '#f6d9c4' : '#f8e7b5', headC: s < 0 ? '#e8503a' : '#2e9e5b', frameC: '#ffffff', roof: { color: '#3d6fc4', h: 0.07, chimneys: [[s * 0.1, 0]] } });
    wing.position.set(s * 0.5, 0, -0.11);
    wing.rotation.y = -s * 0.55;
    school.add(wing);
    feet.push([s * 0.5, -0.11, 0.18, 0.085, -s * 0.55]);
    // a colonnade joining wing and main block
    const col = new THREE.Group();
    const colM = matte('#efe6d6', 0.45);
    for (let i = 0; i < 4; i++) col.add(at(column(0.075, 0.0055, colM), -0.05 + i * 0.033, 0, 0.03));
    col.add(at(rbox(0.13, 0.012, 0.07, matte('#efe6d6', 0.45), 0.002), 0, 0.081, 0.0));
    col.add(at(box(0.13, 0.004, 0.07, tiles('#3d6fc4')), 0, 0.089, 0));
    col.position.set(s * 0.33, 0, -0.17); col.rotation.y = -s * 0.25;
    school.add(col);
  }
  // clock tower: four storeys, belfry, copper dome, gold finial, ALS flag
  const tower = block({ w: 0.14, d: 0.14, floors: 4, wall: '#f6ead2', headC: '#2f6fd0', faces: [0, 1, 1, 1] });
  tower.position.set(0, 0, -0.2);
  school.add(tower);
  const tH = tower.userData.h;
  const towerTop = new THREE.Group();
  towerTop.position.set(0, tH + 0.012, -0.2);
  const trimM = matte('#efe6d6', 0.45);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) towerTop.add(at(rbox(0.026, 0.07, 0.026, trimM, 0.003), sx * 0.052, 0.035, sz * 0.052));
  for (let i = 0; i < 4; i++) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.006, 8, 24, Math.PI), trimM);
    arch.position.set(Math.sin(i * Math.PI / 2) * 0.064, 0.07, Math.cos(i * Math.PI / 2) * 0.064);
    arch.rotation.y = i * Math.PI / 2;
    towerTop.add(arch);
  }
  towerTop.add(at(rbox(0.15, 0.014, 0.15, trimM, 0.003), 0, 0.112, 0));
  towerTop.add(at(cyl(0.04, 0.045, 0.02, gold(), 24), 0, 0.03, 0)); // the bell
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.068, 40, 20, 0, TAU, 0, Math.PI / 2), metal('#4fa596', 0.38));
  dome.position.y = 0.118; dome.scale.y = 1.15;
  towerTop.add(dome);
  towerTop.add(at(cyl(0.016, 0.018, 0.03, trimM, 16), 0, 0.2, 0));
  towerTop.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 14), gold()), 0, 0.225, 0));
  towerTop.add(at(cyl(0.0016, 0.0025, 0.08, gold(), 8), 0, 0.27, 0));
  const flagT = tex(canvas(256, 160, (g) => { const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#1d4bb8'); gr.addColorStop(1, '#2f6fe0'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160); g.fillStyle = '#ffd35a'; g.font = FONT(900, 84); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', 128, 84); }));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.038, 12, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.7 }));
  flag.position.set(0.031, 0.29, 0);
  towerTop.add(flag);
  const fx0 = Float32Array.from({ length: flag.geometry.attributes.position.count }, (_, i) => flag.geometry.attributes.position.getX(i));
  idle.push((u) => { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(fx0[i] * 110 - u * 5) * 0.16 * (fx0[i] + 0.03)); p.needsUpdate = true; });
  school.add(towerTop);
  // tower front: tall feature window, crest and clock
  const tf = new THREE.Group();
  tf.position.set(0, 0, -0.2 + 0.07 + 0.003);
  const featureW = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.11), glass());
  featureW.position.set(0, 0.024 + 0.072 * 1.5 + 0.02, 0);
  tf.add(featureW);
  const grid = [];
  for (let i = 0; i <= 3; i++) grid.push(new THREE.BoxGeometry(0.004, 0.11, 0.004).translate(-0.03 + i * 0.02, featureW.position.y, 0.001));
  for (let i = 0; i <= 5; i++) grid.push(new THREE.BoxGeometry(0.064, 0.004, 0.004).translate(0, featureW.position.y - 0.055 + i * 0.022, 0.001));
  tf.add(new THREE.Mesh(mergeGeometries(grid), matte('#ffffff', 0.4)));
  const clockT = tex(canvas(256, 256, (g) => {
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.fill();
    g.fillStyle = '#1b2b6a'; g.font = FONT(700, 30); g.textAlign = 'center'; g.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * TAU - Math.PI / 2; g.fillText(n, 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); });
    g.strokeStyle = '#1b2b6a'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(176, 150); g.stroke();
    g.fillStyle = '#c99a2e'; g.beginPath(); g.arc(128, 128, 9, 0, TAU); g.fill();
  }));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.036, 48), signFace(clockT, 0.25));
  clock.position.set(0, 0.024 + 0.072 * 3.5, 0.002);
  tf.add(clock, at(new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0045, 10, 48), gold()), 0, clock.position.y, 0.002));
  school.add(tf);
  // the entrance portico: columns, entablature, pediment with the ALS crest, sign, doors, steps
  const por = new THREE.Group();
  por.position.set(0, 0, -0.13);
  for (const x of [-0.06, -0.022, 0.022, 0.06]) por.add(at(column(0.1, 0.0065, trimM), x, 0.024, 0.045));
  por.add(at(rbox(0.16, 0.016, 0.06, trimM, 0.002), 0, 0.132, 0.03));
  const ped = new THREE.Shape(); ped.moveTo(-0.085, 0); ped.lineTo(0.085, 0); ped.lineTo(0, 0.045); ped.closePath();
  const pedG = new THREE.ExtrudeGeometry(ped, { depth: 0.058, bevelEnabled: false }); pedG.translate(0, 0, -0.029);
  por.add(at(new THREE.Mesh(pedG, trimM), 0, 0.14, 0.03));
  const pedRoof = at(new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.064, bevelEnabled: false }).translate(0, 0, -0.032), tiles('#c8473a')), 0, 0.146, 0.03);
  pedRoof.scale.set(1.08, 1.08, 1);
  por.add(pedRoof);
  const crestT = tex(canvas(256, 256, (g) => {
    g.fillStyle = '#e8b54a'; g.beginPath(); g.moveTo(128, 8); g.lineTo(236, 52); g.lineTo(218, 168); g.quadraticCurveTo(128, 250, 38, 168); g.lineTo(20, 52); g.closePath(); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2149b8'); gr.addColorStop(1, '#0c2470');
    g.fillStyle = gr; g.beginPath(); g.moveTo(128, 24); g.lineTo(220, 62); g.lineTo(204, 162); g.quadraticCurveTo(128, 232, 52, 162); g.lineTo(36, 62); g.closePath(); g.fill();
    g.fillStyle = '#ffd35a'; g.font = FONT(900, 78); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALS', 128, 124);
  }));
  por.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), signFace(crestT, 0.3)), 0, 0.158, 0.06));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.032), signFace(signTex([['ALS PRIMARY SCHOOL', 92, 800, '#ffd35a', 0.4], ['Classes 1 – 5', 64, 700, '#ffffff', 0.76]]), 0.3));
  sign.position.set(0, 0.105, 0.022);
  por.add(sign);
  const doorT = tex(canvas(256, 256, (g) => { g.fillStyle = '#5b3a22'; g.fillRect(0, 0, 256, 256); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffe7b0'); gr.addColorStop(1, '#f0a850'); g.fillStyle = gr; g.fillRect(16, 16, 108, 240); g.fillRect(132, 16, 108, 240); g.fillStyle = 'rgba(91,58,34,0.9)'; for (let y = 60; y < 256; y += 64) { g.fillRect(16, y, 108, 6); g.fillRect(132, y, 108, 6); } }));
  por.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.075), new THREE.MeshStandardMaterial({ map: doorT, emissive: '#ffb860', emissiveMap: doorT, emissiveIntensity: 0.35, roughness: 0.3 })), 0, 0.024 + 0.0375, 0.002));
  for (let i = 0; i < 3; i++) por.add(at(rbox(0.17 + i * 0.02, 0.008, 0.02, stone('#d9cdb5', 2), 0.0015), 0, 0.02 - i * 0.008, 0.06 + i * 0.016));
  for (const x of [-0.075, 0.075]) { por.add(at(cyl(0.004, 0.004, 0.02, metal('#2a2d36'), 8), x, 0.06, 0.07)); por.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 14, 10), glow('#ffd9a0', 2.2)), x, 0.075, 0.07)); }
  school.add(por);
  feet.push([0, -0.13, 0.09, 0.06, 0]);
  place(school, 0, 0); school.position.y = Y0;
  reveal(school, 0.15, 0.12);

  // ---------------- plaza: fountain, beds, benches, flagpole
  const fountain = new THREE.Group();
  const lp = (pts, m, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m);
  const fStone = stone('#e6dcc8', 2);
  fountain.add(lp([[0, 0], [0.07, 0], [0.072, 0.012], [0.066, 0.016], [0.064, 0.006], [0, 0.006]], fStone));
  fountain.add(lp([[0.004, 0.006], [0.012, 0.03], [0.006, 0.05], [0.03, 0.054], [0.03, 0.06], [0.02, 0.06], [0.006, 0.058], [0.004, 0.09], [0, 0.09]], fStone, 28));
  const fw = water(new THREE.Shape().absarc(0, 0, 0.064, 0, TAU), 0.012);
  fountain.add(fw);
  const fw2 = water(new THREE.Shape().absarc(0, 0, 0.027, 0, TAU), 0.059);
  fountain.add(fw2);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.004, 0.03, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.55, emissive: '#bfe8ff', emissiveIntensity: 0.4 }));
  jet.position.y = 0.105; fountain.add(jet);
  place(fountain, 0, 0.02); fountain.position.y = Y0;
  reveal(fountain, 0.3);
  feet.push([0, 0.02, 0.07, 0.07, 0]);
  // flagpole
  const fp = grp(at(cyl(0.0018, 0.0025, 0.16, metal('#d6dbe4', 0.25), 10), 0, 0.08, 0), at(new THREE.Mesh(new THREE.SphereGeometry(0.004, 12, 8), gold()), 0, 0.162, 0));
  const fpFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.03, 10, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.7 }));
  fpFlag.position.set(0.026, 0.14, 0); fp.add(fpFlag);
  const fx1 = Float32Array.from({ length: fpFlag.geometry.attributes.position.count }, (_, i) => fpFlag.geometry.attributes.position.getX(i));
  idle.push((u) => { const p = fpFlag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(fx1[i] * 120 - u * 5.5 + 1) * 0.15 * (fx1[i] + 0.025)); p.needsUpdate = true; });
  place(fp, 0.3, 0.06); fp.position.y = Y0;
  reveal(fp, 0.35);
  // benches
  const bench = () => { const b = new THREE.Group(); const wM = wood('#a8683a'); for (let i = 0; i < 3; i++) b.add(at(box(0.05, 0.003, 0.006, wM), 0, 0.016, -0.007 + i * 0.007)); for (let i = 0; i < 2; i++) b.add(at(box(0.05, 0.006, 0.003, wM), 0, 0.024 + i * 0.008, -0.011)); for (const x of [-0.02, 0.02]) b.add(at(box(0.003, 0.016, 0.022, metal('#2b2f3a')), x, 0.008, -0.002)); return b; };
  [[-0.17, 0.1, 0.3], [0.17, 0.1, -0.3], [-0.17, -0.06, 0], [0.17, -0.06, 0]].forEach(([x, z, ry]) => { const b = place(bench(), x, z, ry); b.position.y = Y0; reveal(b, 0.4, 0.03); });

  // ---------------- lamps along the paths and the plaza
  const lampSpots = [[-0.09, 0.2], [0.09, 0.2], [-0.09, 0.42], [0.09, 0.42], [-0.1, 0.64], [0.1, 0.64], [-0.1, 0.84], [0.1, 0.84], [-0.4, 0.02], [0.4, 0.02], [-0.25, -0.12], [0.25, -0.12]];
  const postG = new THREE.LatheGeometry([[0, 0], [0.006, 0], [0.006, 0.004], [0.0025, 0.008], [0.002, 0.07], [0.0035, 0.072], [0, 0.074]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const posts = new THREE.InstancedMesh(postG, metal('#2b2f3a', 0.4), lampSpots.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0075, 14, 10), glow('#ffe1a6', 2.6), lampSpots.length);
  const caps = new THREE.InstancedMesh(new THREE.ConeGeometry(0.009, 0.008, 10), metal('#2b2f3a', 0.4), lampSpots.length);
  const dmy = new THREE.Object3D();
  lampSpots.forEach(([x, z], i) => { const y = hgt(x, z); dmy.position.set(x, y, z); dmy.updateMatrix(); posts.setMatrixAt(i, dmy.matrix); dmy.position.y = y + 0.08; dmy.updateMatrix(); heads.setMatrixAt(i, dmy.matrix); dmy.position.y = y + 0.089; dmy.updateMatrix(); caps.setMatrixAt(i, dmy.matrix); });
  posts.castShadow = caps.castShadow = true;
  reveal(grp(posts, heads, caps), 0.45, 0.03);

  // ---------------- playground
  const P = layout.playground;
  const pg = new THREE.Group();
  const post = (x, z, h, c = '#2f6fd0') => at(cyl(0.0035, 0.0035, h, gloss(c), 10), x, h / 2, z);
  const towerAt = (x, z, roofC) => {
    const t = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(post(sx * 0.024, sz * 0.024, 0.085));
    t.add(at(rbox(0.056, 0.006, 0.056, wood('#d9a066'), 0.002), 0, 0.045, 0));
    const rf = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.035, 4), gloss(roofC)); rf.rotation.y = Math.PI / 4; rf.position.y = 0.102; t.add(rf);
    for (const s of [-1, 1]) t.add(at(box(0.05, 0.016, 0.003, gloss('#ffcf3a')), 0, 0.058, s * 0.026));
    t.position.set(x, 0, z);
    return t;
  };
  pg.add(towerAt(-0.06, -0.02, '#e8453c'), towerAt(0.06, -0.02, '#ffb020'));
  // bridge with rails
  pg.add(at(box(0.064, 0.004, 0.022, wood('#c98c52')), 0, 0.045, -0.02));
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) pg.add(at(cyl(0.0012, 0.0012, 0.018, metal('#e8e8ee', 0.3), 6), -0.03 + i * 0.01, 0.054, -0.02 + s * 0.01));
  for (const s of [-1, 1]) pg.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.064, 8).rotateZ(Math.PI / 2), gloss('#2e9e5b')), 0, 0.063, -0.02 + s * 0.01));
  // spiral tube slide from the left tower
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * TAU * 1.25; return new THREE.Vector3(-0.06 - 0.035 * Math.sin(a) - 0.035, 0.048 * (1 - t) + 0.004, -0.02 + 0.035 * Math.cos(a) - 0.0); }));
  pg.add(new THREE.Mesh(new THREE.TubeGeometry(helix, 160, 0.0085, 14, false), new THREE.MeshPhysicalMaterial({ color: '#ffcf3a', roughness: 0.25, clearcoat: 1, transmission: 0, side: THREE.DoubleSide })));
  // wave slide from the right tower
  const wave = new THREE.Shape(); wave.moveTo(0, 0); wave.lineTo(0.028, 0); wave.lineTo(0.028, 0.004); wave.lineTo(0, 0.004); wave.closePath();
  const wPath = new THREE.CatmullRomCurve3([new THREE.Vector3(0.088, 0.046, -0.02), new THREE.Vector3(0.11, 0.034, 0.0), new THREE.Vector3(0.125, 0.026, 0.02), new THREE.Vector3(0.14, 0.012, 0.045), new THREE.Vector3(0.152, 0.006, 0.065)]);
  const slideG = new THREE.TubeGeometry(wPath, 60, 0.014, 12, false);
  pg.add(new THREE.Mesh(slideG, new THREE.MeshPhysicalMaterial({ color: '#3fbf6a', roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide })));
  // climbing net
  const net = [];
  for (let i = 0; i <= 5; i++) net.push(new THREE.CylinderGeometry(0.0008, 0.0008, 0.06, 5).rotateX(0.75).translate(-0.03 + i * 0.012, 0.022, 0.02));
  for (let j = 0; j <= 4; j++) net.push(new THREE.CylinderGeometry(0.0008, 0.0008, 0.062, 5).rotateZ(Math.PI / 2).translate(0, 0.006 + j * 0.0105, 0.035 - j * 0.0085));
  pg.add(new THREE.Mesh(mergeGeometries(net), matte('#d84b3c', 0.6)));
  // swings
  const sw = new THREE.Group();
  for (const s of [-1, 1]) { const legA = cyl(0.0025, 0.0025, 0.09, gloss('#9b6bff'), 8); legA.position.set(s * 0.055, 0.04, 0.016); legA.rotation.x = 0.35; const legB = legA.clone(); legB.position.z = -0.016; legB.rotation.x = -0.35; sw.add(legA, legB); }
  const bar = cyl(0.003, 0.003, 0.12, gloss('#9b6bff'), 8); bar.rotation.z = Math.PI / 2; bar.position.y = 0.083; sw.add(bar);
  const seats = [];
  for (const x of [-0.025, 0.025]) {
    const hang = new THREE.Group(); hang.position.set(x, 0.083, 0);
    for (const s of [-1, 1]) hang.add(at(cyl(0.0006, 0.0006, 0.06, metal('#c9ced8', 0.3), 4), s * 0.008, -0.03, 0));
    hang.add(at(rbox(0.022, 0.003, 0.01, gloss(x < 0 ? '#ff5d8f' : '#4fc3f7'), 0.001), 0, -0.06, 0));
    sw.add(hang); seats.push(hang);
  }
  sw.position.set(-0.04, 0, 0.09); sw.rotation.y = 0.2;
  pg.add(sw);
  idle.push((u) => seats.forEach((h, i) => { h.rotation.x = Math.sin(u * 1.8 + i * 1.7) * 0.42; }));
  // roundabout
  const rb = new THREE.Group();
  rb.add(at(cyl(0.035, 0.035, 0.006, gloss('#e8453c'), 36), 0, 0.008, 0));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; rb.add(at(cyl(0.0015, 0.0015, 0.022, metal('#e8e8ee', 0.3), 6), Math.cos(a) * 0.024, 0.02, Math.sin(a) * 0.024)); }
  rb.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0015, 6, 36).rotateX(Math.PI / 2), metal('#e8e8ee', 0.3)), 0, 0.031, 0));
  rb.position.set(0.1, 0, 0.08);
  pg.add(rb);
  idle.push((u) => { rb.rotation.y = u * 0.7; });
  // spring riders
  for (const [x, z, c] of [[-0.12, 0.06, '#ffd84a'], [-0.14, -0.04, '#3fbf6a']]) {
    const sr = new THREE.Group();
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => { const t = i / 29; return new THREE.Vector3(Math.cos(t * TAU * 4) * 0.005, t * 0.02, Math.sin(t * TAU * 4) * 0.005); }));
    sr.add(new THREE.Mesh(new THREE.TubeGeometry(coil, 90, 0.0012, 5), metal('#c9ced8', 0.3)));
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.02, 6, 12), gloss(c)); body.rotation.z = Math.PI / 2; body.position.y = 0.028; sr.add(body);
    sr.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 14, 10), gloss(c)), 0.017, 0.038, 0));
    sr.position.set(x, 0, z); pg.add(sr);
    idle.push((u) => { sr.rotation.z = Math.sin(u * 2.3 + x * 40) * 0.12; });
  }
  // sandpit border
  const sp = new THREE.Group();
  sp.add(at(box(0.11, 0.008, 0.006, wood('#c98c52')), 0, 0.004, 0.04), at(box(0.11, 0.008, 0.006, wood('#c98c52')), 0, 0.004, -0.04), at(box(0.006, 0.008, 0.08, wood('#c98c52')), 0.055, 0.004, 0), at(box(0.006, 0.008, 0.08, wood('#c98c52')), -0.055, 0.004, 0));
  sp.position.set(0.13, 0, -0.07); sp.rotation.y = 0.3; pg.add(sp);
  place(pg, P.x, P.z);
  pg.position.y = hgt(P.x, P.z);
  reveal(pg, 0.5, 0.05);
  feet.push([P.x, P.z, 0.12, 0.06, 0]);

  // ---------------- learning garden: ABC letters, 1-2-3 trail, shapes, abacus
  const LZ = layout.learning;
  const lg = new THREE.Group();
  const letters = [['A', '#e8453c'], ['B', '#ffb020'], ['C', '#2f6fd0']];
  letters.forEach(([ch, c], i) => { const m = glyphMesh(ch, c, 0.072); m.position.set(-0.1 + i * 0.1, 0.004, -0.06); m.rotation.y = (i - 1) * -0.12; lg.add(m); });
  // a 1-2-3 trail of stepping stones with the next numbers standing beside it
  const numT = (n, c) => tex(canvas(128, 128, (g) => { g.fillStyle = c; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.font = FONT(900, 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70); }));
  const stoneCols = ['#e8453c', '#ffb020', '#3fbf6a', '#2f6fd0', '#9b6bff'];
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45, x = Math.cos(a) * 0.12, z = 0.04 + Math.sin(a) * 0.05 + i * 0.012;
    const st = cyl(0.016, 0.018, 0.008, [matte('#d9d2c4', 0.7), signFace(numT(i + 1, stoneCols[i]), 0.15), matte('#d9d2c4', 0.7)], 28);
    st.position.set(x - 0.02, 0.004, z + 0.02);
    lg.add(st);
  }
  ['1', '2', '3'].forEach((ch, i) => { const m = glyphMesh(ch, ['#9b6bff', '#ff5d8f', '#3fbf6a'][i], 0.06); m.position.set(0.1 + i * 0.05, 0.004, 0.09); m.rotation.y = -0.4; lg.add(m); });
  // shapes garden: a cube, a sphere, a pyramid and a cylinder on small plinths
  const shapes = [[new THREE.BoxGeometry(0.022, 0.022, 0.022), '#ff8a3d'], [new THREE.SphereGeometry(0.013, 28, 20), '#4fc3f7'], [new THREE.ConeGeometry(0.016, 0.026, 4), '#ffd84a'], [new THREE.CylinderGeometry(0.011, 0.011, 0.024, 24), '#ff5d8f']];
  shapes.forEach(([geo, c], i) => { const pl = rbox(0.03, 0.012, 0.03, stone('#e4dccb', 1), 0.002); pl.position.set(-0.16 + i * 0.035, 0.006, 0.08); lg.add(pl); const m = new THREE.Mesh(geo, gloss(c)); m.position.set(-0.16 + i * 0.035, 0.026, 0.08); lg.add(m); });
  // an abacus
  const ab = new THREE.Group();
  for (const s of [-1, 1]) ab.add(at(box(0.004, 0.06, 0.004, wood('#8b5a2b')), s * 0.04, 0.03, 0));
  ab.add(at(box(0.084, 0.004, 0.006, wood('#8b5a2b')), 0, 0.058, 0), at(box(0.084, 0.004, 0.006, wood('#8b5a2b')), 0, 0.004, 0));
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 12, 8), gloss('#ffffff'), 25);
  const bc = new THREE.Color();
  for (let row = 0; row < 5; row++) { ab.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.08, 4).rotateZ(Math.PI / 2), metal('#c9ced8')), 0, 0.012 + row * 0.0105, 0)); for (let b = 0; b < 5; b++) { dmy.position.set(-0.03 + b * 0.009 + (b > 2 ? 0.02 : 0), 0.012 + row * 0.0105, 0); dmy.scale.set(1, 0.85, 1); dmy.updateMatrix(); beads.setMatrixAt(row * 5 + b, dmy.matrix); beads.setColorAt(row * 5 + b, bc.set(stoneCols[row])); } }
  ab.add(beads); ab.position.set(0.16, 0, -0.07); ab.rotation.y = -0.5; lg.add(ab);
  place(lg, LZ.x, LZ.z); lg.position.y = hgt(LZ.x, LZ.z);
  reveal(lg, 0.55, 0.05);
  feet.push([LZ.x, LZ.z, 0.13, 0.08, 0]);

  // ---------------- Nature Lab greenhouse (front right) and Story Corner gazebo (back left)
  const gh = new THREE.Group();
  const ghFrame = matte('#ffffff', 0.35);
  const ghGlass = new THREE.MeshPhysicalMaterial({ color: '#cfeefa', roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.35, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false });
  gh.add(at(rbox(0.12, 0.012, 0.075, stone('#d9cdb5', 2), 0.002), 0, 0.006, 0));
  const gab = new THREE.Shape(); gab.moveTo(-0.0375, 0); gab.lineTo(0.0375, 0); gab.lineTo(0.0375, 0.045); gab.lineTo(0, 0.07); gab.lineTo(-0.0375, 0.045); gab.closePath();
  const shell = new THREE.ExtrudeGeometry(gab, { depth: 0.11, bevelEnabled: false }); shell.translate(0, 0, -0.055); shell.rotateY(Math.PI / 2);
  const shellM = new THREE.Mesh(shell, ghGlass); shellM.position.y = 0.012; shellM.userData.noShadow = true; gh.add(shellM);
  const fr = [];
  for (let i = 0; i <= 5; i++) { const x = -0.055 + i * 0.022; fr.push(new THREE.BoxGeometry(0.003, 0.045, 0.003).translate(x, 0.0345, 0.0375), new THREE.BoxGeometry(0.003, 0.045, 0.003).translate(x, 0.0345, -0.0375)); const rafter = new THREE.BoxGeometry(0.003, 0.003, 0.046).rotateX(0.6).translate(x, 0.069, 0.019); fr.push(rafter, new THREE.BoxGeometry(0.003, 0.003, 0.046).rotateX(-0.6).translate(x, 0.069, -0.019)); }
  fr.push(new THREE.BoxGeometry(0.114, 0.003, 0.003).translate(0, 0.082, 0), new THREE.BoxGeometry(0.114, 0.003, 0.003).translate(0, 0.057, 0.0375), new THREE.BoxGeometry(0.114, 0.003, 0.003).translate(0, 0.057, -0.0375));
  gh.add(new THREE.Mesh(mergeGeometries(fr), ghFrame));
  for (let i = 0; i < 8; i++) gh.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.009, 1), matte(['#3e9b3a', '#5cb848', '#e8453c', '#ffd84a'][i % 4], 0.7)), -0.045 + i * 0.013, 0.022, (i % 2 ? 1 : -1) * 0.02));
  const labSign = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.016), signFace(signTex([['Nature Lab', 120, 800, '#ffffff', 0.55]], { bg: '#2e9e5b' }), 0.3));
  labSign.position.set(0, 0.088, 0.04); labSign.rotation.x = -0.2; gh.add(labSign);
  place(gh, 0.3, 0.7, -0.25);
  reveal(gh, 0.6, 0.04);
  feet.push([0.3, 0.7, 0.065, 0.045, -0.25]);
  // gazebo
  const gz = new THREE.Group();
  gz.add(at(cyl(0.055, 0.058, 0.01, stone('#d9cdb5', 2), 6), 0, 0.005, 0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; gz.add(at(column(0.06, 0.0035, trimM), Math.cos(a) * 0.046, 0.01, Math.sin(a) * 0.046)); }
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.04, 6), tiles('#2e9e5b')); gzRoof.position.y = 0.09; gz.add(gzRoof);
  gz.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), gold()), 0, 0.113, 0));
  gz.add(at(cyl(0.03, 0.03, 0.012, wood('#a8683a'), 6), 0, 0.016, 0));
  place(gz, -0.62, -0.36);
  reveal(gz, 0.5, 0.04);
  feet.push([-0.62, -0.36, 0.06, 0.06, 0]);

  // ---------------- the pond, with a little bridge
  const PD = layout.pond;
  const pondY = hgt(PD.x, PD.z) + 0.012;
  const pshape = new THREE.Shape(); pshape.absellipse(0, 0, PD.rx * 1.02, PD.rz * 1.05, 0, TAU);
  const pond = water(pshape, 0);
  const pondG = new THREE.Group(); pondG.add(pond);
  pond.position.set(PD.x, pondY, PD.z);
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.009, 16, 0.3, TAU - 0.6), matte('#3f9b45', 0.6), 7);
  for (let i = 0; i < 7; i++) { dmy.position.set(PD.x + (r() - 0.5) * PD.rx * 1.3, pondY + 0.0008, PD.z + (r() - 0.5) * PD.rz * 1.2); dmy.rotation.set(-Math.PI / 2, 0, r() * TAU); dmy.scale.setScalar(0.7 + r() * 0.6); dmy.updateMatrix(); pads.setMatrixAt(i, dmy.matrix); }
  pondG.add(pads);
  const arcPath = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.03, 0, 0), new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(0.03, 0, 0));
  const br = new THREE.Group();
  const deckPts = arcPath.getPoints(10);
  deckPts.forEach((p, i) => { if (i === deckPts.length - 1) return; const q2 = deckPts[i + 1]; const plank = box(Math.hypot(q2.x - p.x, q2.y - p.y) + 0.001, 0.003, 0.022, wood('#b47a45')); plank.position.set((p.x + q2.x) / 2, (p.y + q2.y) / 2, 0); plank.rotation.z = Math.atan2(q2.y - p.y, q2.x - p.x); br.add(plank); });
  for (const s of [-1, 1]) br.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.03, 0.012, s * 0.011), new THREE.Vector3(0, 0.042, s * 0.011), new THREE.Vector3(0.03, 0.012, s * 0.011)), 20, 0.0012, 5), wood('#8b5a2b')));
  br.position.set(PD.x + 0.02, pondY - 0.004, PD.z); br.rotation.y = 0.5;
  pondG.add(br);
  reveal(pondG, 0.45, 0.02);
  idle.push((u) => { pond.userData.ripple.offset.set(u * 0.01, u * 0.006); });

  // ---------------- welcome gate where the main path meets the rim
  const gate = new THREE.Group();
  for (const s of [-1, 1]) { gate.add(at(rbox(0.022, 0.09, 0.022, stone('#e4d8bf', 1), 0.003), s * 0.07, 0.045, 0)); gate.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), gold()), s * 0.07, 0.1, 0)); }
  const archC = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 10, 40, Math.PI), gloss('#2f6fd0')); archC.position.y = 0.085; gate.add(archC);
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.026), signFace(signTex([['Welcome to ALS Primary', 82, 800, '#ffd35a', 0.52]]), 0.35));
  gateSign.position.set(0, 0.125, 0.004); gate.add(gateSign);
  place(gate, 0, 0.86);
  reveal(gate, 0.25, 0.04);

  // ---------------- planting: forest on the hills, specimen trees, hedges, beds, grass, rocks
  const free = (x, z, pad = 0.03) => {
    if (Math.abs(x) < 0.12 && z > -0.05) return false; // main path & plaza
    for (const [cx, cz, hw, hd, rot] of feet) { const c = Math.cos(rot), s = Math.sin(rot); const lx = (x - cx) * c - (z - cz) * s, lz = (x - cx) * s + (z - cz) * c; if (Math.abs(lx) < hw + pad && Math.abs(lz) < hd + pad) return false; }
    if (Math.hypot((x - PD.x) / (PD.rx + 0.04), (z - PD.z) / (PD.rz + 0.04)) < 1) return false;
    if (Math.abs(x) < 0.62 && z > -0.45 && z < 0.12) return false; // the school pad
    return true;
  };
  for (let i = 0; i < 1600 && treeSpots.length < (lowTier ? 60 : 110); i++) {
    const a = r() * TAU, rad = 0.62 + Math.sqrt(r()) * 0.33;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    if (z > 0.55 && Math.abs(x) < 0.5) continue; // keep the front open
    if (!free(x, z, 0.04)) continue;
    if (treeSpots.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.06)) continue;
    const back = z < -0.2;
    const kind = back ? (r() < 0.35 ? 1 : 0) : (r() < 0.25 ? 4 : r() < 0.5 ? 0 : r() < 0.7 ? 2 : 3);
    treeSpots.push([x, z, 0.85 + r() * 0.45, kind]);
  }
  // specimen trees framing the plaza and lawns
  treeSpots.push([-0.25, 0.18, 0.9, 2], [0.25, 0.18, 0.9, 2], [-0.2, 0.5, 0.8, 3], [0.2, 0.52, 0.85, 4], [-0.42, 0.62, 0.9, 0], [0.45, 0.6, 0.9, 3]);
  const trees = forest(treeSpots, hgt, { lowTier });
  reveal(trees, 0.05, 0.08);
  // hedges lining the lawns and the main path
  const hedges = new THREE.Group();
  hedges.add(hedge([[-0.075, 0.16], [-0.08, 0.6]], hgt), hedge([[0.075, 0.16], [0.08, 0.6]], hgt));
  hedges.add(hedge([[-0.085, 0.7], [-0.09, 0.82]], hgt), hedge([[0.085, 0.7], [0.09, 0.82]], hgt));
  hedges.add(hedge([[-0.43, 0.13], [-0.2, 0.13]], hgt), hedge([[0.2, 0.13], [0.43, 0.13]], hgt));
  // a garden border along the rim at the front
  const rimPts = []; for (let a = 0.35; a <= Math.PI - 0.35; a += 0.06) { const x = Math.cos(a) * 0.93, z = Math.sin(a) * 0.93; rimPts.push([x, z]); }
  const left = rimPts.filter(([x]) => x < -0.1), right = rimPts.filter(([x]) => x > 0.1);
  if (!paper) hedges.add(hedge(left, hgt, { h: 0.018 }), hedge(right, hgt, { h: 0.018 })); // (on a book page the land fades into the paper instead)
  reveal(hedges, 0.2, 0.03);
  // flowers in the beds, around the plaza and the letters
  const fl = [];
  const fcols = ['#ff5d8f', '#ffd84a', '#ffffff', '#b98aff', '#ff8a3d', '#ff4d4d'];
  const bedFill = (x, z, w, d, n) => { for (let i = 0; i < n; i++) fl.push([x + (r() - 0.5) * w, z + (r() - 0.5) * d, fcols[Math.floor(r() * fcols.length)]]); };
  for (const s of [-1, 1]) { bedFill(s * 0.25, -0.155, 0.2, 0.024, 40); bedFill(s * 0.36, 0.11, 0.09, 0.03, 18); }
  for (const [x, z] of layout.letterBeds) bedFill(x, z, 0.065, 0.04, 14);
  for (let i = 0; i < (lowTier ? 140 : 320); i++) { const a = r() * TAU, rad = 0.3 + r() * 0.6, x = Math.cos(a) * rad, z = Math.sin(a) * rad; if (free(x, z, 0.02) && z > -0.3) fl.push([x, z, fcols[i % fcols.length]]); }
  reveal(flowers(fl, hgt), 0.4, 0.02);
  // grass tufts on the slopes and along the hedges
  reveal(grassTufts(lowTier ? 500 : 1600, hgt, (x, z) => free(x, z, 0.02) && Math.hypot(x, z) > 0.35), 0.1, 0.02);
  // rocks on the hills and by the pond
  const rk = [];
  for (let i = 0; i < 22; i++) { const a = Math.PI + (r() - 0.5) * 2.6, rad = 0.72 + r() * 0.22; rk.push([Math.sin(a) * rad, Math.cos(a) * rad, 0.01 + r() * 0.018]); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; rk.push([PD.x + Math.cos(a) * PD.rx * 1.12, PD.z + Math.sin(a) * PD.rz * 1.18, 0.007 + r() * 0.005]); }
  reveal(rocks(rk, hgt), 0.1, 0.02);

  // ---------------- the ground (painted, with baked ambient occlusion)
  const ao = (x, z) => {
    let o = 0;
    for (const [cx, cz, hw, hd, rot] of feet) { const c = Math.cos(rot), s = Math.sin(rot); const lx = (x - cx) * c - (z - cz) * s, lz = (x - cx) * s + (z - cz) * c; const d = Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hd)); o = Math.max(o, 0.5 * (1 - smooth(0, 0.035, d))); }
    for (const [tx, tz, s] of treeSpots) { const d = Math.hypot(x - tx, z - tz); if (d < 0.07 * s) o = Math.max(o, 0.35 * (1 - d / (0.07 * s))); }
    return o;
  };
  const gp = paintGround(lowTier ? 1024 : 2048, T, layout, paper);
  const ground = terrainMesh(T, { rings: lowTier ? 80 : 130, segs: lowTier ? 220 : 360, ao, map: gp.map, normalMap: gp.normalMap });
  group.add(ground);

  // shadows: everything solid casts and receives
  group.traverse((o) => { if (o.isMesh && o !== ground) { if (o.castShadow !== true) o.castShadow = !o.userData.noShadow && !(o.material && o.material.transparent); o.receiveShadow = true; } });

  return {
    group, height: hgt, Y0,
    update(u, dt, reduced, open) {
      // the world rises out of the lower shell and the campus builds itself as the planet opens
      for (const it of items) {
        const k = reduced ? (open > 0.5 ? 1 : 0) : smooth(0.15 + it.when * 0.55, 0.15 + it.when * 0.55 + 0.28, open);
        const o = it.obj;
        o.visible = k > 0.01;
        if (!o.visible) continue;
        o.position.copy(o.userData.base); o.position.y -= (1 - k) * it.lift;
        const back = 1 + 0.12 * Math.sin(Math.PI * k) * (1 - k); // a slight overshoot as it settles
        o.scale.set(o.userData.scale0.x, o.userData.scale0.y * Math.max(0.02, k) * back, o.userData.scale0.z);
      }
      if (!reduced) for (const f of idle) f(u);
    },
  };
}
