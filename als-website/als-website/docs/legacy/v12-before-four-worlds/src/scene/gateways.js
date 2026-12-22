/**
 * The three public portal gateways: Student, Teacher and Parent.
 *
 * Each has its own architecture, but all share the ALS language: polished metal frames
 * that reflect the nebula, a living energy surface, a floating dais and an ALS-orange
 * keystone at the top.
 *
 *   Student  blue and cyan: a circular gateway with counter-rotating rings, floating
 *            learning symbols (book, pencil, atom, bulb, cap) and particles spiralling in.
 *   Teacher  royal blue and violet: an arched gateway between pillars, a holographic
 *            lesson board, a wireframe hologram and a flock of slowly opening books.
 *   Parent   blue and gold: a home-shaped gateway, a family constellation of three lights,
 *            an open book on the dais and warm embers rising.
 *
 * Each builder returns { group, update(u, dt, st), prMats } where st = { reveal, hi, active, reduced }.
 * +Z of the group faces the visitor (the camera side).
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, portalMaterial, hologramMaterial, flowMaterial, flowGeometry, glowSprite, additive } from './fx.js';

const metal = (color, rough = 0.22) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.35 });
const glowMat = (color, i = 1.6) => new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: color, emissiveIntensity: i, roughness: 0.4, metalness: 0.2 });
const glass = (color, emissive, ei = 0.5) => new THREE.MeshPhysicalMaterial({ color, emissive, emissiveIntensity: ei, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.88, envMapIntensity: 1.6, clearcoat: 1 });

// ---------------------------------------------------------------- learning symbols (also used by the campus)
export function buildSymbol(kind, mat, accent) {
  const g = new THREE.Group();
  if (kind === 'book') {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), mat);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.29), new THREE.MeshStandardMaterial({ color: '#f4efe2', emissive: '#fff4dc', emissiveIntensity: 0.25, roughness: 0.6 }));
    pages.position.set(0.012, 0.035, 0);
    g.add(cover, pages);
  } else if (kind === 'pencil') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 6), mat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 6), accent);
    tip.position.y = -0.31;
    g.add(body, tip);
    g.rotation.z = deg(35);
  } else if (kind === 'atom') {
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), accent);
    g.add(nuc);
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 6, 48), mat);
      o.rotation.set(deg(70), deg(i * 60), 0);
      o.scale.set(1, 0.45, 1);
      g.add(o);
    }
  } else if (kind === 'bulb') {
    const glassB = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), mat);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), accent);
    base.position.y = -0.17;
    g.add(glassB, base);
  } else if (kind === 'cap') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.42), mat);
    board.rotation.y = deg(45);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 12), mat);
    crown.position.y = -0.07;
    const tassel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), accent);
    tassel.position.set(0.2, -0.05, 0);
    g.add(board, crown, tassel);
  } else if (kind === 'star') {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.09 : 0.22, a = (i / 10) * TAU + Math.PI / 2;
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), accent);
    m.position.z = -0.025;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- shared parts
function dais(shape, radius, trimColor, glowTex) {
  const g = new THREE.Group();
  const sides = shape === 'hex' ? 6 : shape === 'square' ? 4 : 48;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.86, 0.2, sides), metal('#c9d6e6', 0.3));
  if (sides === 4) top.rotation.y = deg(45);
  g.add(top);
  const under = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius * 0.25, 0.55, sides), new THREE.MeshStandardMaterial({ color: '#1a2f4a', metalness: 0.6, roughness: 0.35 }));
  under.position.y = -0.37;
  if (sides === 4) under.rotation.y = deg(45);
  g.add(under);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.01, 0.022, 8, sides === 48 ? 96 : sides), additive(trimColor, 0.95));
  trim.rotation.x = Math.PI / 2;
  if (sides !== 48) trim.rotation.z = sides === 4 ? deg(45) : deg(30);
  trim.position.y = 0.1;
  g.add(trim);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.35, 0.012, 6, 128), additive(trimColor, 0.6));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.3;
  g.add(halo);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat(trimColor, 2.2));
  crystal.scale.y = 2.2;
  crystal.position.y = -1.0;
  crystal.add(glowSprite(glowTex, trimColor, 1.8, 0.6));
  g.add(crystal);
  return { group: g, trim, halo, crystal };
}

function keystone(glowTex) {
  const k = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(C.orange, 2.4));
  k.scale.set(1, 1.4, 0.6);
  k.add(glowSprite(glowTex, C.orange, 0.9, 0.7));
  return k;
}

function flow(mode, n, opts) {
  const mat = flowMaterial({ mode, ...opts });
  const pts = new THREE.Points(flowGeometry(n), mat);
  pts.frustumCulled = false;
  return { pts, mat };
}

function holoTexture(draw) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Common animation: rise + spin + materialise as the visitor reaches the portal. */
function applyReveal(group, base, st, extraSpin = 0) {
  const r = st.reveal;
  group.userData.revealY = (1 - r) * -1.6;
  group.userData.revealSpin = (1 - r) * 0.9 + extraSpin;
}

// ---------------------------------------------------------------- Student
export function buildStudentGateway({ glowTex, q }) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const blue = new THREE.Color('#2a7bff'), cyan = C.cyan;

  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.1, 24, 128), metal('#d7e6f5', 0.18));
  inner.add(frame);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.025, 8, 128), additive(cyan, 0.95));
  inner.add(lip);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.08, 96), portalMaterial(blue, cyan, [0.5, 0.5, 0.5]));
  inner.add(disc);

  // counter-rotating segmented rings
  const ringA = new THREE.Group(), ringB = new THREE.Group();
  const segMat = glowMat(cyan, 1.8), segMat2 = glowMat(blue, 1.4);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.03, 8, 24, deg(42)), segMat);
    s.rotation.z = (i / 6) * TAU;
    ringA.add(s);
  }
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.018, 6, 32, deg(80)), segMat2);
    s.rotation.z = (i / 3) * TAU + 0.4;
    ringB.add(s);
  }
  inner.add(ringA, ringB);
  // frame nodes, the top one in ALS orange
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 2;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.28), metal('#9fb4cc', 0.3));
    n.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0);
    n.rotation.z = a;
    inner.add(n);
  }
  const key = keystone(glowTex);
  key.position.set(0, 1.32, 0.05);
  inner.add(key);

  // floating learning symbols orbiting the ring
  const symMat = glass('#9fe9ff', cyan, 0.7);
  const accent = glowMat(C.gold, 1.4);
  const kinds = ['book', 'pencil', 'atom', 'bulb', 'cap', 'star'];
  const symbols = kinds.map((k, i) => {
    const s = buildSymbol(k, symMat, accent);
    s.add(glowSprite(glowTex, cyan, 0.9, 0.35));
    inner.add(s);
    return { s, a: (i / kinds.length) * TAU, r: 1.95 + (i % 2) * 0.25, z: 0.35 + (i % 3) * 0.12, ph: i * 1.3 };
  });

  const spiral = flow('spiral', q.tier === 'low' ? 60 : 140, { color: cyan, color2: C.white, size: 1.1, speed: 0.12, radius: 2.3 });
  inner.add(spiral.pts);

  const base = dais('hex', 0.95, cyan, glowTex);
  base.group.position.y = -1.95;
  g.add(base.group);
  const glow = glowSprite(glowTex, blue, 4.6, 0.35);
  inner.add(glow);

  return {
    group: g,
    prMats: [spiral.mat],
    update(u, dt, st) {
      const { reveal: r, hi, reduced } = st;
      applyReveal(g, null, st);
      inner.position.y = g.userData.revealY * 0.4;
      inner.rotation.y = g.userData.revealSpin;
      disc.material.uniforms.uTime.value = u;
      disc.material.uniforms.uI.value = 0.2 + 0.4 * r + hi * 0.2;
      spiral.mat.uniforms.uTime.value = u;
      spiral.mat.uniforms.uOp.value = 0.2 + 0.8 * r;
      segMat.emissiveIntensity = 0.6 + 1.2 * r + hi * 1.4;
      glow.material.opacity = 0.12 + 0.25 * r + hi * 0.35;
      if (!reduced) {
        ringA.rotation.z += dt * (0.25 + hi * 0.8);
        ringB.rotation.z -= dt * (0.15 + hi * 0.5);
        base.halo.rotation.z += dt * 0.3;
        base.crystal.rotation.y += dt * 0.8;
      }
      for (const o of symbols) {
        const a = o.a + (reduced ? 0 : u * 0.18);
        const rr = o.r * (0.75 + 0.25 * r);
        o.s.position.set(Math.cos(a) * rr, Math.sin(a) * rr * 0.92, o.z + Math.sin(u * 0.9 + o.ph) * 0.08);
        if (!reduced) { o.s.rotation.y += dt * 0.6; o.s.rotation.x = Math.sin(u * 0.5 + o.ph) * 0.4; }
        o.s.scale.setScalar(0.85 * r + 0.15 + hi * 0.12);
      }
    },
  };
}

// ---------------------------------------------------------------- Teacher
function archShape(w, h, r) {
  // flat-bottomed gateway with a rounded (semicircular) head
  const s = new THREE.Shape();
  s.moveTo(-w, -h);
  s.lineTo(-w, h - r);
  s.absarc(0, h - r, w, Math.PI, 0, true);
  s.lineTo(w, -h);
  s.lineTo(-w, -h);
  return s;
}

export function buildTeacherGateway({ glowTex, q }) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const royal = new THREE.Color('#2856ff'), violet = C.violet;

  const outer = archShape(1.12, 1.45, 1.12);
  outer.holes.push(archShape(0.94, 1.32, 0.94));
  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.2, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3, curveSegments: 48 });
  frameGeo.translate(0, 0, -0.1);
  const frame = new THREE.Mesh(frameGeo, metal('#c8cff5', 0.2));
  inner.add(frame);
  // violet light lines inset in the frame
  const lineShape = archShape(1.03, 1.39, 1.03);
  const pts = lineShape.getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0.13));
  const lineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.016, 5, true);
  const line = new THREE.Mesh(lineGeo, additive(violet, 0.95));
  inner.add(line);

  const surfGeo = new THREE.ShapeGeometry(archShape(0.94, 1.32, 0.94), 48);
  // remap uv to 0..1 across the shape's bounding box
  surfGeo.computeBoundingBox();
  const bb = surfGeo.boundingBox, uv = surfGeo.attributes.uv, pp = surfGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pp.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pp.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  const disc = new THREE.Mesh(surfGeo, portalMaterial(royal, violet, [0.5, 0.56, 0.62]));
  inner.add(disc);

  // pillars with glowing flutes
  const pillarMat = metal('#aab6e6', 0.28);
  const fluteMat = glowMat(violet, 1.6);
  [-1.42, 1.42].forEach((x) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.7, 16), pillarMat);
    p.position.set(x, -0.15, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), fluteMat);
    cap.position.set(x, 1.3, 0);
    cap.add(glowSprite(glowTex, violet, 1.2, 0.5));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.2, 0.03), fluteMat);
    fl.position.set(x, -0.15, 0.13);
    inner.add(p, cap, fl);
  });
  const key = keystone(glowTex);
  key.position.set(0, 1.62, 0.12);
  inner.add(key);

  // holographic lesson board
  const boardTex = holoTexture((c, w, h) => {
    c.strokeStyle = 'rgba(160,180,255,0.35)'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 4;
    c.beginPath(); for (let x = 30; x < 250; x += 4) { const t = (x - 140) / 70; const y = 250 - (60 + 120 * Math.exp(-t * t)); x === 30 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    c.strokeStyle = 'rgba(255,194,102,0.95)';
    c.beginPath(); c.moveTo(310, 250); c.lineTo(470, 250); c.lineTo(310, 120); c.closePath(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.95)'; c.font = '600 34px Lexend Variable, sans-serif';
    c.fillText('a² + b² = c²', 290, 60);
    c.font = '600 28px Lexend Variable, sans-serif';
    c.fillText('π ≈ 3.14', 40, 60);
    c.fillStyle = 'rgba(255,194,102,0.95)'; c.fillText('H₂O', 40, 300);
  });
  const boardMat = hologramMaterial(boardTex, new THREE.Color('#7f8dff'));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), boardMat);
  board.position.set(2.35, 0.55, 0.3);
  board.rotation.y = deg(-22);
  inner.add(board);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 4, 1, true), additive(violet, 0.12, { side: THREE.DoubleSide }));
  beam.position.set(2.35, -0.25, 0.3);
  beam.rotation.y = deg(45);
  inner.add(beam);
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 16), fluteMat);
  emitter.position.set(2.35, -0.82, 0.3);
  inner.add(emitter);

  // wireframe hologram above the arch
  const ico = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.32, 1)), new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  ico.position.set(0, 2.15, 0.1);
  ico.add(glowSprite(glowTex, C.cyan, 1.3, 0.35));
  inner.add(ico);

  // a flock of books, opening and closing as they circle
  const r = mulberry32(611);
  const coverMats = [metal('#3346c9', 0.35), metal('#6a4fd8', 0.35), metal('#c9973e', 0.3)];
  const pageMat = new THREE.MeshStandardMaterial({ color: '#f6f1e4', emissive: '#e9e4ff', emissiveIntensity: 0.35, roughness: 0.7 });
  const books = [];
  const nBooks = q.tier === 'low' ? 5 : 8;
  for (let i = 0; i < nBooks; i++) {
    const b = new THREE.Group();
    const halves = [-1, 1].map((sgn) => {
      const h = new THREE.Group();
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.28), coverMats[i % 3]);
      cover.position.x = 0.1 * sgn;
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.02, 0.26), pageMat);
      pages.position.set(0.095 * sgn, 0.016, 0);
      h.add(cover, pages);
      b.add(h);
      return h;
    });
    b.add(glowSprite(glowTex, i % 2 ? violet : C.sky, 0.7, 0.3));
    inner.add(b);
    books.push({ b, halves, a: (i / nBooks) * TAU, r: 1.9 + r() * 0.5, y: -0.4 + r() * 1.8, ph: r() * TAU, sp: 0.12 + r() * 0.08 });
  }

  const rise = flow('rise', q.tier === 'low' ? 60 : 130, { color: violet, color2: C.sky, size: 1.0, speed: 0.07, height: 3.6, radius: 1.3 });
  rise.pts.position.y = -1.7;
  inner.add(rise.pts);

  const base = dais('square', 1.05, violet, glowTex);
  base.group.position.y = -1.95;
  g.add(base.group);
  const glow = glowSprite(glowTex, royal, 4.8, 0.3);
  inner.add(glow);

  return {
    group: g,
    prMats: [rise.mat],
    update(u, dt, st) {
      const { reveal: rv, hi, reduced } = st;
      applyReveal(g, null, st);
      inner.position.y = g.userData.revealY * 0.4;
      inner.rotation.y = g.userData.revealSpin;
      disc.material.uniforms.uTime.value = u;
      disc.material.uniforms.uI.value = 0.2 + 0.4 * rv + hi * 0.2;
      boardMat.uniforms.uTime.value = u;
      boardMat.uniforms.uI.value = 0.15 + 0.85 * rv * (0.6 + hi * 0.6);
      rise.mat.uniforms.uTime.value = u;
      rise.mat.uniforms.uOp.value = (0.2 + 0.8 * rv) * 0.6;
      fluteMat.emissiveIntensity = 0.6 + rv * 1.1 + hi * 1.2;
      glow.material.opacity = 0.1 + 0.22 * rv + hi * 0.35;
      if (!reduced) { ico.rotation.y += dt * 0.5; ico.rotation.x += dt * 0.2; base.halo.rotation.z -= dt * 0.25; base.crystal.rotation.y += dt * 0.7; }
      for (const o of books) {
        const a = o.a + (reduced ? 0 : u * o.sp);
        const rr = o.r * (0.7 + 0.3 * rv);
        o.b.position.set(Math.cos(a) * rr, o.y + Math.sin(u * 0.7 + o.ph) * 0.15, Math.sin(a) * rr * 0.45 + 0.2);
        o.b.rotation.set(deg(-60) + Math.sin(u + o.ph) * 0.2, -a + Math.PI / 2, Math.sin(u * 0.8 + o.ph) * 0.15);
        const open = reduced ? 0.6 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(u * 1.6 + o.ph));
        o.halves[0].rotation.z = open;
        o.halves[1].rotation.z = -open;
        o.b.scale.setScalar(0.2 + 0.8 * rv);
      }
    },
  };
}

// ---------------------------------------------------------------- Parent
function homeShape(w, h, roof) {
  const s = new THREE.Shape();
  const rr = 0.12; // softened corners
  s.moveTo(-w + rr, -h);
  s.lineTo(w - rr, -h);
  s.quadraticCurveTo(w, -h, w, -h + rr);
  s.lineTo(w, h - roof);
  s.lineTo(rr * 0.8, h - rr * 0.4);
  s.quadraticCurveTo(0, h, -rr * 0.8, h - rr * 0.4);
  s.lineTo(-w, h - roof);
  s.lineTo(-w, -h + rr);
  s.quadraticCurveTo(-w, -h, -w + rr, -h);
  return s;
}

export function buildParentGateway({ glowTex, q }) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const gold = new THREE.Color('#ffbf5e'), blue = new THREE.Color('#2f7bff'), warm = new THREE.Color('#ffdca0');

  const outer = homeShape(1.12, 1.5, 0.92);
  outer.holes.push(homeShape(0.94, 1.34, 0.8));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.2, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3, curveSegments: 12 });
  fg.translate(0, 0, -0.1);
  const frame = new THREE.Mesh(fg, metal('#f2c879', 0.2));
  inner.add(frame);
  const ptsL = homeShape(1.03, 1.42, 0.86).getPoints(48).map((p) => new THREE.Vector3(p.x, p.y, 0.13));
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsL, true, 'catmullrom', 0.1), 240, 0.016, 5, true), additive(C.sky, 0.95));
  inner.add(line);

  const sg = new THREE.ShapeGeometry(homeShape(0.94, 1.34, 0.8), 24);
  sg.computeBoundingBox();
  const bb = sg.boundingBox, uv = sg.attributes.uv, pp = sg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pp.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pp.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  const disc = new THREE.Mesh(sg, portalMaterial(blue, gold, [0.5, 0.45, 0.62]));
  inner.add(disc);

  const key = keystone(glowTex);
  key.position.set(0, 1.68, 0.1);
  inner.add(key);

  // family constellation: two guiding lights and a smaller one, linked by light
  const famGroup = new THREE.Group();
  famGroup.position.set(0, 2.35, 0.2);
  const fam = [[0.17, warm], [0.15, gold], [0.1, C.cyan]].map(([rad, col]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 20, 14), glowMat(col, 2.2));
    m.add(glowSprite(glowTex, col, rad * 5, 0.4));
    famGroup.add(m);
    return m;
  });
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 2), 3));
  const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: warm, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  famGroup.add(links);
  inner.add(famGroup);

  // an open book on the dais, light rising from its pages
  const book = new THREE.Group();
  const coverMat = metal('#2b5fd1', 0.35);
  const pageMat = new THREE.MeshStandardMaterial({ color: '#fff6e2', emissive: '#ffd9a0', emissiveIntensity: 0.6, roughness: 0.6 });
  [-1, 1].forEach((sgn) => {
    const h = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.56), coverMat);
    c.position.x = 0.21 * sgn;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.53), pageMat);
    p.position.set(0.2 * sgn, 0.035, 0);
    h.add(c, p);
    h.rotation.z = -0.16 * sgn;
    book.add(h);
  });
  book.position.set(0, -1.72, 0.55);
  book.add(glowSprite(glowTex, warm, 1.6, 0.5));
  inner.add(book);
  const embers = flow('rise', q.tier === 'low' ? 50 : 110, { color: gold, color2: warm, size: 1.1, speed: 0.06, height: 3.2, radius: 0.9 });
  embers.pts.position.set(0, -1.7, 0.4);
  inner.add(embers.pts);

  // soft heart lantern beside the home
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.18);
  hs.bezierCurveTo(-0.32, 0.05, -0.16, 0.3, 0, 0.13);
  hs.bezierCurveTo(0.16, 0.3, 0.32, 0.05, 0, -0.18);
  const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 16 }), glass('#ffd7a0', gold, 0.9));
  heart.position.set(-1.75, 0.9, 0.3);
  heart.add(glowSprite(glowTex, gold, 1.1, 0.4));
  inner.add(heart);
  const homeIcon = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.2), glass('#bfe0ff', C.sky, 0.6));
  const hr = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 4), glowMat(gold, 1.4));
  hr.position.y = 0.18; hr.rotation.y = deg(45);
  homeIcon.add(hb, hr);
  homeIcon.position.set(1.8, 0.4, 0.25);
  homeIcon.add(glowSprite(glowTex, C.sky, 1.0, 0.35));
  inner.add(homeIcon);

  const base = dais('round', 1.05, gold, glowTex);
  base.group.position.y = -2.0;
  g.add(base.group);
  const glow = glowSprite(glowTex, gold, 4.8, 0.28);
  inner.add(glow);

  const lp = linkGeo.attributes.position;
  return {
    group: g,
    prMats: [embers.mat],
    update(u, dt, st) {
      const { reveal: rv, hi, reduced } = st;
      applyReveal(g, null, st);
      inner.position.y = g.userData.revealY * 0.4;
      inner.rotation.y = g.userData.revealSpin;
      disc.material.uniforms.uTime.value = u;
      disc.material.uniforms.uI.value = 0.2 + 0.4 * rv + hi * 0.2;
      embers.mat.uniforms.uTime.value = u;
      embers.mat.uniforms.uOp.value = 0.2 + 0.8 * rv;
      glow.material.opacity = 0.1 + 0.22 * rv + hi * 0.35;
      const t = reduced ? 0 : u * 0.45;
      fam[0].position.set(Math.cos(t) * 0.42, Math.sin(t * 2) * 0.05, Math.sin(t) * 0.25);
      fam[1].position.set(Math.cos(t + 2.1) * 0.42, Math.sin(t * 2 + 1) * 0.05, Math.sin(t + 2.1) * 0.25);
      fam[2].position.set(Math.cos(t + 4.2) * 0.3, -0.12 + Math.sin(t * 3) * 0.05, Math.sin(t + 4.2) * 0.2);
      const P = fam.map((m) => m.position);
      [[0, 1], [1, 2], [2, 0]].forEach(([a, b], i) => { lp.setXYZ(i * 2, P[a].x, P[a].y, P[a].z); lp.setXYZ(i * 2 + 1, P[b].x, P[b].y, P[b].z); });
      lp.needsUpdate = true;
      famGroup.scale.setScalar(0.3 + 0.7 * rv + hi * 0.1);
      if (!reduced) {
        heart.rotation.y = Math.sin(u * 0.6) * 0.5;
        heart.position.y = 0.9 + Math.sin(u * 0.9) * 0.08;
        homeIcon.rotation.y += dt * 0.4;
        homeIcon.position.y = 0.4 + Math.sin(u * 0.8 + 1) * 0.08;
        base.halo.rotation.z += dt * 0.25;
        base.crystal.rotation.y += dt * 0.7;
      }
    },
  };
}

export const GATEWAY_BUILDERS = { student: buildStudentGateway, teacher: buildTeacherGateway, parent: buildParentGateway };
