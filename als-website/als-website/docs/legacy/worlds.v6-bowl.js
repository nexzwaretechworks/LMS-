/**
 * The learning worlds inside the four learning planets of the Student Portal journey.
 *
 * When a planet opens (its upper half swings back like the cover of a book), one of these
 * dioramas rises from its floor. They are independently designed, illustrative scenes: no real
 * lessons, textbook pages, question banks, accounts, marks or dashboards are shown.
 *
 *   primary  Classes 1–5   storybook world: toy alphabet and number blocks, shapes, a jigsaw,
 *                          a friendly owl and star buddy, a rainbow, stars and reward badges,
 *                          and a stepping-stone level path to a flag
 *   middle   Classes 6–8   discovery lab: atom, beaker and flask with bubbles, geometry on
 *                          pedestals, a puzzle cube, a quiz-challenge hologram, trophy and XP bar
 *   high     Classes 9–10  academic studio: pendulum, orbit model, live wave, benzene ring,
 *                          DNA helix, a surface plot, a practice-test hologram, progress ring, medal
 *   higher   Classes 11–12 three zones (Science, Commerce, Humanities) round a career hub:
 *                          rocket, integral, market chart, coins, globe, columns, scroll,
 *                          a career signpost, an entrance-prep target, a cap and goal steps
 *
 * Each world is built on a unit floor (radius 1, the cut face of the planet, +Z towards the
 * viewer) and scaled by the planet radius. build*(ctx) returns
 *   { group, floorTex, pageTex, update(u, dt, reduced, open) }
 * floorTex is drawn on the floor disc and pageTex on the inside of the opened lid.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, hologramMaterial, glowSprite, additive } from './fx.js';
import { buildSymbol } from './gateways.js';

const rnd = mulberry32(8080);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));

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
const FONT = (w, px) => `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`;
const toy = (color, ei = 0.32, rough = 0.42) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: rough, metalness: 0.05 });
const shiny = (color, ei = 0.35) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: 0.25, metalness: 0.35, clearcoat: 0.8 });
const goldM = () => new THREE.MeshPhysicalMaterial({ color: '#f2c46a', metalness: 0.75, roughness: 0.28, emissive: '#a8741c', emissiveIntensity: 0.55, clearcoat: 0.6 });
const glow = (color, i = 1.8) => new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: color, emissiveIntensity: i, roughness: 0.4 });
const glassM = (color, op = 0.35) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.05, metalness: 0, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 });
const lines = (geo, color, op = 0.9) => new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));

/** A camera-facing text label (canvas sprite); h = height in world units. */
function textSprite(text, { h = 0.12, color = '#ffffff', glowC = 'rgba(90,200,255,0.9)', weight = 800, px = 120, pad = 30, bg = null } = {}) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = FONT(weight, px);
  const w = Math.ceil(probe.measureText(text).width) + pad * 2, hh = px + pad * 2;
  const tex = canvasTex(w, hh, (g) => {
    if (bg) { g.fillStyle = bg; rr(g, 4, 4, w - 8, hh - 8, hh * 0.3); g.fill(); }
    g.font = FONT(weight, px); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = glowC; g.shadowBlur = 26; g.fillStyle = color;
    g.fillText(text, w / 2, hh / 2 + px * 0.04);
    g.shadowBlur = 0; g.fillText(text, w / 2, hh / 2 + px * 0.04);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(h * (w / hh), h, 1);
  return s;
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function starShape(ro, ri, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = Math.PI / 2 + (i / (n * 2)) * TAU, r = i % 2 ? ri : ro;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}
const extrude = (shape, depth, bevel = 0.012) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  g.center();
  return g;
};
/** A flat illustrative hologram panel. */
function holoPanel(draw, color, w = 0.62, h = 0.4, res = [640, 412]) {
  const m = hologramMaterial(canvasTex(res[0], res[1], draw), color);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), mat: m };
}
/** Radial "floor" texture base: a glowing disc with a soft rim. */
function floorBase(g, w, inner, outer, rimC) {
  const r = w / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, inner); grd.addColorStop(0.8, outer); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, w, w);
  g.strokeStyle = rimC; g.lineWidth = 10; g.beginPath(); g.arc(r, r, r - 8, 0, TAU); g.stroke();
}

/**
 * The rise-in choreography: items appear one after another as the planet opens, rising
 * from the floor and growing to full size, then keep a gentle idle motion.
 */
function stage() {
  const items = [];
  return {
    add(obj, { at = 0, lift = 0.28, idle = null } = {}) {
      obj.userData.base = obj.position.clone();
      obj.userData.scale = obj.scale.clone();
      items.push({ obj, at, lift, idle });
      return obj;
    },
    update(u, dt, reduced, open) {
      for (const it of items) {
        const k = reduced ? (open > 0.5 ? 1 : 0) : sstep(0.18 + it.at * 0.62, 0.18 + it.at * 0.62 + 0.3, open);
        const o = it.obj;
        o.visible = k > 0.01;
        if (!o.visible) continue;
        o.position.copy(o.userData.base);
        o.position.y -= (1 - k) * it.lift;
        o.scale.copy(o.userData.scale).multiplyScalar(Math.max(0.001, 0.2 + 0.8 * k));
        if (it.idle) it.idle(o, reduced ? 0 : u, k);
      }
    },
  };
}
const bob = (amp = 0.025, sp = 1.4, ph = rnd() * TAU) => (o, u) => { o.position.y += Math.sin(u * sp + ph) * amp; };
const spinY = (sp = 0.5) => (o, u) => { o.rotation.y = u * sp; };

// ---------------------------------------------------------------- Primary: storybook world
export function buildPrimary(ctx) {
  const group = new THREE.Group();
  const st = stage();
  const palette = ['#ff6b6b', '#ffb547', '#ffe066', '#5fd38d', '#3fd8ff', '#8f7bff', '#ff7ad1'];

  const floorTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#1d6fd1', '#0b2f7a', '#ffd36a');
    // meadow hills
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(${80 + i * 8},${200 - i * 6},${150 + i * 4},0.25)`;
      g.beginPath(); g.arc(150 + rnd() * 724, 150 + rnd() * 724, 70 + rnd() * 110, 0, TAU); g.fill();
    }
    // the dotted adventure path
    g.setLineDash([22, 18]); g.lineWidth = 12; g.strokeStyle = 'rgba(255,236,170,0.85)';
    g.beginPath(); g.moveTo(512, 930); g.bezierCurveTo(250, 800, 760, 640, 470, 520); g.bezierCurveTo(250, 420, 640, 300, 520, 140); g.stroke();
    g.setLineDash([]);
    // tiny flowers and stars
    for (let i = 0; i < 70; i++) {
      const x = 80 + rnd() * 864, y = 80 + rnd() * 864;
      if (Math.hypot(x - 512, y - 512) > 470) continue;
      g.fillStyle = palette[i % palette.length];
      g.beginPath(); g.arc(x, y, 5 + rnd() * 6, 0, TAU); g.fill();
    }
  });
  const pageTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#173a8c', '#0c1d52', '#ffd36a');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // rainbow
    ['#ff6b6b', '#ffb547', '#ffe066', '#5fd38d', '#3fd8ff', '#8f7bff'].forEach((c, i) => {
      g.strokeStyle = c; g.lineWidth = 22; g.globalAlpha = 0.85;
      g.beginPath(); g.arc(512, 640, 330 - i * 24, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    });
    g.globalAlpha = 1;
    g.shadowColor = 'rgba(255,220,120,0.9)'; g.shadowBlur = 24;
    g.font = FONT(900, 150); g.fillStyle = '#fff3c4'; g.fillText('A B C', 512, 470);
    g.font = FONT(900, 120); g.fillStyle = '#9ff0ff'; g.fillText('1 2 3', 512, 640);
    g.font = FONT(800, 66); g.fillStyle = '#ffd36a'; g.fillText('★  Let’s learn!  ★', 512, 790);
    g.shadowBlur = 0;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU, r = 380 + rnd() * 90;
      g.fillStyle = i % 2 ? '#ffd36a' : '#ffffff';
      g.font = FONT(900, 30 + rnd() * 26); g.fillText('★', 512 + Math.cos(a) * r, 512 + Math.sin(a) * r);
    }
  });

  // toy blocks: letters (left) and numbers (right)
  const blockTex = (ch, bgc) => canvasTex(256, 256, (g) => {
    g.fillStyle = bgc; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 14; g.strokeRect(14, 14, 228, 228);
    g.font = FONT(900, 170); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.fillText(ch, 128, 140);
  });
  const block = (ch, bgc, x, y, z, ry) => {
    const t = blockTex(ch, bgc);
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.5 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), m);
    b.position.set(x, y + 0.085, z); b.rotation.y = ry;
    group.add(b);
    return b;
  };
  [['A', '#e5484d', -0.62, 0, 0.02, 0.3], ['B', '#1f8bff', -0.44, 0, 0.1, -0.2], ['C', '#2fb36b', -0.53, 0.17, 0.06, 0.1]].forEach(([c, bg, x, y, z, r], i) => st.add(block(c, bg, x, y, z, r), { at: 0.05 + i * 0.06 }));
  [['1', '#f59a23', 0.46, 0, 0.12, -0.3], ['2', '#8f5cff', 0.64, 0, 0.04, 0.25], ['3', '#e0409a', 0.55, 0.17, 0.08, -0.05]].forEach(([c, bg, x, y, z, r], i) => st.add(block(c, bg, x, y, z, r), { at: 0.1 + i * 0.06 }));

  // floating glowing letters and numbers
  [['A', '#fff3a0', -0.35, 0.62, -0.25], ['b', '#9ff0ff', 0.32, 0.7, -0.3], ['7', '#ffb3e6', -0.72, 0.5, -0.1], ['+', '#b8ff9f', 0.72, 0.5, -0.12], ['c', '#ffd36a', 0.05, 0.86, -0.42], ['5', '#9fd0ff', -0.1, 0.55, 0.15]].forEach(([t, c, x, y, z], i) => {
    const s = textSprite(t, { h: 0.2, color: c, glowC: c });
    s.position.set(x, y, z);
    group.add(s);
    st.add(s, { at: 0.3 + i * 0.05, lift: 0.4, idle: bob(0.05, 1.1 + i * 0.13) });
  });

  // shapes: triangle prism, ball, ring, star
  const shapes = [
    [new THREE.CylinderGeometry(0.09, 0.09, 0.07, 3), '#ffb547', [-0.26, 0.05, 0.5]],
    [new THREE.SphereGeometry(0.075, 24, 16), '#3fd8ff', [-0.08, 0.075, 0.62]],
    [new THREE.TorusGeometry(0.06, 0.025, 12, 32), '#ff6b6b', [0.12, 0.1, 0.6]],
    [extrude(starShape(0.09, 0.04), 0.04), '#ffe066', [0.3, 0.1, 0.5]],
  ];
  shapes.forEach(([geo, c, p], i) => {
    const m = new THREE.Mesh(geo, shiny(c, 0.35));
    m.position.set(...p);
    if (i === 0) m.rotation.x = Math.PI / 2;
    group.add(m);
    st.add(m, { at: 0.2 + i * 0.05, idle: (o, u) => { o.rotation.y = u * 0.8 + i; o.position.y += Math.abs(Math.sin(u * 2.2 + i)) * 0.04; } });
  });

  // a jigsaw: two pieces sliding together
  const piece = (flip) => {
    const s = new THREE.Shape(), a = 0.08, t = 0.03;
    s.moveTo(-a, -a); s.lineTo(a, -a); s.lineTo(a, -t);
    if (!flip) s.absarc(a + t * 0.6, 0, t, -Math.PI / 2, Math.PI / 2, false); else s.absarc(a - t * 0.6, 0, t, -Math.PI / 2, Math.PI / 2, true);
    s.lineTo(a, a); s.lineTo(-a, a); s.lineTo(-a, -a);
    return extrude(s, 0.03, 0.008);
  };
  const jig = new THREE.Group();
  const pA = new THREE.Mesh(piece(false), toy('#5fd38d', 0.35)), pB = new THREE.Mesh(piece(true), toy('#8f7bff', 0.35));
  pA.rotation.x = pB.rotation.x = -Math.PI / 2;
  pB.rotation.z = Math.PI;
  jig.add(pA, pB);
  jig.position.set(0.5, 0.03, -0.3);
  jig.rotation.y = -0.4;
  group.add(jig);
  st.add(jig, { at: 0.42, idle: (o, u, k) => { const s = 0.06 * (0.5 + 0.5 * Math.cos(u * 0.9)) + (1 - k) * 0.2; pA.position.x = -0.09 - s; pB.position.x = 0.09 + s; } });

  // a friendly owl (built from simple shapes)
  const owl = new THREE.Group();
  const owlBody = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 20), toy('#7a5cff', 0.3));
  owlBody.scale.set(1, 1.15, 0.95);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), toy('#d9ccff', 0.25));
  belly.position.set(0, -0.03, 0.06); belly.scale.set(1, 1.1, 0.6);
  owl.add(owlBody, belly);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), toy('#ffffff', 0.5));
    eye.position.set(sx * 0.05, 0.06, 0.1);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), new THREE.MeshStandardMaterial({ color: '#10121c', roughness: 0.3 }));
    pupil.position.set(sx * 0.05, 0.06, 0.14);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 10), toy('#5a3fd6', 0.3));
    ear.position.set(sx * 0.08, 0.16, 0); ear.rotation.z = -sx * 0.35;
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), toy('#5a3fd6', 0.3));
    wing.position.set(sx * 0.125, -0.01, 0); wing.scale.set(0.45, 1, 0.8);
    wing.userData.sx = sx;
    owl.add(eye, pupil, ear, wing);
    owl.userData[sx < 0 ? 'wl' : 'wr'] = wing;
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 10), toy('#ffb547', 0.5));
  beak.position.set(0, 0.015, 0.13); beak.rotation.x = Math.PI / 2 + 0.4;
  const cap = buildSymbol('cap', shiny('#3a5ad8', 0.4), glow(C.gold, 1.4));
  cap.scale.setScalar(0.42); cap.position.y = 0.19;
  owl.add(beak, cap);
  owl.position.set(-0.32, 0.15, -0.05);
  owl.rotation.y = 0.35;
  group.add(owl);
  st.add(owl, { at: 0.12, idle: (o, u) => { o.position.y += Math.abs(Math.sin(u * 2.4)) * 0.03; o.rotation.z = Math.sin(u * 1.2) * 0.06; o.userData.wl.rotation.z = 0.3 + Math.sin(u * 6) * 0.25; o.userData.wr.rotation.z = -0.3 - Math.sin(u * 6) * 0.25; } });

  // a smiling star buddy
  const buddy = new THREE.Group();
  const bStar = new THREE.Mesh(extrude(starShape(0.15, 0.07), 0.05, 0.015), shiny('#ffd84a', 0.55));
  buddy.add(bStar);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: '#2a1a00' }));
    e.position.set(sx * 0.035, 0.02, 0.04);
    buddy.add(e);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 20, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a1a00' }));
  smile.position.set(0, -0.015, 0.042); smile.rotation.z = Math.PI;
  buddy.add(smile);
  buddy.add(glowSprite(ctx.glowTex, C.gold, 0.5, 0.55));
  buddy.position.set(0.22, 0.38, 0.05);
  group.add(buddy);
  st.add(buddy, { at: 0.22, lift: 0.4, idle: (o, u) => { o.position.y += Math.sin(u * 1.6) * 0.04; o.rotation.z = Math.sin(u * 1.1) * 0.25; o.rotation.y = Math.sin(u * 0.7) * 0.4; } });

  // rainbow arch at the back
  const rainbow = new THREE.Group();
  ['#ff6b6b', '#ffb547', '#ffe066', '#5fd38d', '#3fd8ff', '#8f7bff'].forEach((c, i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.42 - i * 0.035, 0.016, 8, 64, Math.PI), toy(c, 0.6));
    rainbow.add(r);
  });
  rainbow.position.set(0, 0, -0.62);
  group.add(rainbow);
  st.add(rainbow, { at: 0.0, lift: 0.5 });

  // stepping-stone level path with a flag, a hopping marker and reward badges
  const stones = [[0, 0.82], [-0.16, 0.66], [0.02, 0.44], [0.14, 0.22], [-0.02, 0.02], [0.1, -0.2], [0.02, -0.42]];
  const stoneM = stones.map((_, i) => toy(palette[i % palette.length], 0.45));
  const stoneMeshes = stones.map(([x, z], i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.03, 24), stoneM[i]);
    s.position.set(x, 0.015, z);
    group.add(s);
    st.add(s, { at: 0.02 + i * 0.04, lift: 0.1 });
    return s;
  });
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), goldM());
  pole.position.y = 0.15;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.09, 6, 2), new THREE.MeshStandardMaterial({ color: '#ff6b6b', emissive: '#ff6b6b', emissiveIntensity: 0.5, side: THREE.DoubleSide }));
  cloth.position.set(0.07, 0.25, 0);
  flag.add(pole, cloth);
  flag.position.set(0.02, 0.03, -0.42);
  group.add(flag);
  st.add(flag, { at: 0.36, idle: (o, u) => { cloth.rotation.y = Math.sin(u * 3) * 0.25; } });
  const hop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), glow(C.gold, 2.2));
  hop.add(glowSprite(ctx.glowTex, C.gold, 0.3, 0.8));
  group.add(hop);
  st.add(hop, {
    at: 0.5, lift: 0, idle: (o, u) => {
      const n = stones.length - 1, f = (((u * 0.7) % n) + n) % n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
      const [x0, z0] = stones[i], [x1, z1] = stones[i + 1];
      o.position.set(THREE.MathUtils.lerp(x0, x1, t), 0.06 + Math.sin(t * Math.PI) * 0.12, THREE.MathUtils.lerp(z0, z1, t));
      stoneMeshes.forEach((s, j) => (s.material.emissiveIntensity = j <= i ? 0.9 : 0.35));
    },
  });
  const badge = (x, y, z, c, at) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 32), goldM()));
    const face = new THREE.Mesh(extrude(starShape(0.05, 0.022), 0.012, 0.004), toy(c, 0.7));
    face.position.y = 0.016; face.rotation.x = -Math.PI / 2;
    b.add(face);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.002, 0.09), toy('#1f8bff', 0.4));
    rib.position.set(0, -0.012, 0.09);
    b.add(rib);
    b.rotation.x = Math.PI / 2.4;
    b.position.set(x, y, z);
    group.add(b);
    st.add(b, { at, lift: 0.35, idle: (o, u) => { o.position.y += Math.sin(u * 1.3 + x * 5) * 0.03; o.rotation.z = Math.sin(u * 0.9 + x) * 0.3; } });
  };
  badge(-0.78, 0.36, 0.22, '#ff6b6b', 0.55);
  badge(0.8, 0.32, 0.25, '#3fd8ff', 0.6);

  // a sky of little stars
  const twinkles = [];
  for (let i = 0; i < 18; i++) {
    const s = glowSprite(ctx.glowTex, i % 3 ? C.gold : C.white, 0.06 + rnd() * 0.08, 0.8);
    s.position.set((rnd() - 0.5) * 1.6, 0.3 + rnd() * 0.7, (rnd() - 0.7) * 1.2);
    group.add(s);
    st.add(s, { at: 0.6 + rnd() * 0.3, lift: 0.2 });
    twinkles.push({ s, ph: rnd() * TAU });
  }

  return {
    group, floorTex, pageTex,
    update(u, dt, reduced, open) {
      st.update(u, dt, reduced, open);
      for (const t of twinkles) t.s.material.opacity = 0.4 + 0.5 * Math.sin(u * 2.4 + t.ph) ** 2;
    },
  };
}

// ---------------------------------------------------------------- Middle: discovery lab
export function buildMiddle(ctx) {
  const group = new THREE.Group();
  const st = stage();
  const cyan = '#3fd8ff', sky = '#5ab0ff';

  const floorTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#0f4fa8', '#061c4a', '#3fd8ff');
    g.strokeStyle = 'rgba(120,220,255,0.28)'; g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    g.strokeStyle = 'rgba(160,240,255,0.7)'; g.lineWidth = 6;
    for (let i = 0; i < 8; i++) { // circuit traces
      const a = (i / 8) * TAU, r0 = 140, r1 = 420;
      g.beginPath(); g.moveTo(512 + Math.cos(a) * r0, 512 + Math.sin(a) * r0); g.lineTo(512 + Math.cos(a) * r1, 512 + Math.sin(a) * r1); g.lineTo(512 + Math.cos(a + 0.2) * r1, 512 + Math.sin(a + 0.2) * r1); g.stroke();
      g.fillStyle = '#bff4ff'; g.beginPath(); g.arc(512 + Math.cos(a + 0.2) * r1, 512 + Math.sin(a + 0.2) * r1, 10, 0, TAU); g.fill();
    }
    g.lineWidth = 8; g.beginPath(); g.arc(512, 512, 140, 0, TAU); g.stroke();
  });
  const pageTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#0d3a86', '#061a44', '#3fd8ff');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(63,216,255,0.95)'; g.shadowBlur = 22; g.fillStyle = '#c9f6ff';
    g.font = FONT(800, 92); g.fillText('a² + b² = c²', 512, 300);
    g.strokeStyle = '#9ff0ff'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(330, 620); g.lineTo(560, 620); g.lineTo(330, 430); g.closePath(); g.stroke();
    g.strokeRect(330, 590, 30, 30);
    g.font = FONT(700, 54); g.fillText('a', 300, 525); g.fillText('b', 445, 665); g.fillText('c', 470, 500);
    // element tiles
    [['H', 1], ['C', 6], ['O', 8], ['Na', 11]].forEach(([el, n], i) => {
      const x = 620 + (i % 2) * 120, y = 450 + Math.floor(i / 2) * 120;
      g.lineWidth = 5; g.strokeRect(x, y, 100, 100);
      g.font = FONT(800, 50); g.fillText(el, x + 50, y + 58); g.font = FONT(600, 22); g.fillText(String(n), x + 20, y + 20);
    });
    g.font = FONT(700, 58); g.fillStyle = '#ffd36a'; g.shadowColor = 'rgba(255,200,90,0.9)';
    g.fillText('Explore  ·  Experiment  ·  Discover', 512, 790);
  });

  // central atom
  const atom = new THREE.Group();
  const nuc = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), toy(i % 2 ? '#ff6b6b' : '#5ab0ff', 0.6));
    s.position.set((rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06);
    nuc.add(s);
  }
  nuc.add(glowSprite(ctx.glowTex, C.cyan, 0.4, 0.6));
  atom.add(nuc);
  const els = [];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Group();
    o.rotation.set(deg(70), deg(i * 60), 0);
    o.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.004, 6, 80), additive(C.cyan, 0.85)));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), glow(C.white, 2.4));
    e.add(glowSprite(ctx.glowTex, C.sky, 0.12, 0.8));
    o.add(e);
    atom.add(o);
    els.push({ e, ph: i * 2.1 });
  }
  atom.position.set(0, 0.55, -0.32);
  group.add(atom);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.06, 32), shiny('#16306e', 0.2));
  plinth.position.set(0, 0.03, -0.32);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.02, 0.45, 24, 1, true), additive(C.cyan, 0.16, { side: THREE.DoubleSide }));
  beam.position.set(0, 0.3, -0.32);
  group.add(plinth, beam);
  st.add(plinth, { at: 0.0, lift: 0.1 });
  st.add(beam, { at: 0.15, lift: 0 });
  st.add(atom, { at: 0.2, lift: 0.3, idle: (o, u) => { o.rotation.y = u * 0.5; o.position.y += Math.sin(u * 1.2) * 0.02; els.forEach((x) => { const a = u * 2.2 + x.ph; x.e.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0); }); } });

  // lab bench: beaker, flask, bubbles
  const bench = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.2), shiny('#1b3a7a', 0.25));
  top.position.y = 0.12;
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.16), shiny('#0f2350', 0.2)); leg.position.set(sx * 0.2, 0.06, 0); bench.add(leg); }
  bench.add(top);
  const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.14, 24, 1, true), glassM('#bff4ff', 0.3));
  beaker.position.set(-0.12, 0.205, 0);
  const liq1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.046, 0.08, 24), glow('#3fffb0', 1.3));
  liq1.position.set(-0.12, 0.175, 0);
  const flaskPts = [[0.0, 0], [0.085, 0.005], [0.09, 0.03], [0.03, 0.14], [0.025, 0.2], [0.03, 0.205]].map(([x, y]) => new THREE.Vector2(x, y));
  const flask = new THREE.Mesh(new THREE.LatheGeometry(flaskPts, 28), glassM('#e6d4ff', 0.3));
  flask.position.set(0.1, 0.135, 0);
  const liq2 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 28), glow('#ff5fd1', 1.3));
  liq2.position.set(0.1, 0.175, 0);
  bench.add(beaker, liq1, flask, liq2);
  const bubbles = [];
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.008 + rnd() * 0.01, 8, 6), glow(i % 2 ? '#bfffe6' : '#ffd0f4', 1.6));
    bench.add(b);
    bubbles.push({ b, x: i % 2 ? -0.12 : 0.1, ph: rnd(), sp: 0.4 + rnd() * 0.4, dx: (rnd() - 0.5) * 0.04 });
  }
  bench.position.set(-0.48, 0, 0.18);
  bench.rotation.y = 0.5;
  group.add(bench);
  st.add(bench, { at: 0.1, idle: (o, u) => { for (const b of bubbles) { const f = (u * b.sp + b.ph) % 1; b.b.position.set(b.x + b.dx * f, 0.2 + f * 0.25, Math.sin(f * 9) * 0.01); b.b.scale.setScalar(1 - f * 0.6); } } });

  // geometry on pedestals
  [[new THREE.TetrahedronGeometry(0.09), 0.42, 0.26], [new THREE.DodecahedronGeometry(0.08), 0.62, 0.0], [new THREE.BoxGeometry(0.12, 0.12, 0.12), 0.34, -0.12]].forEach(([geo, x, z], i) => {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 20), shiny('#173a7e', 0.25));
    ped.position.set(x, 0.06, z);
    group.add(ped);
    st.add(ped, { at: 0.25 + i * 0.05, lift: 0.12 });
    const g = new THREE.Group();
    g.add(lines(new THREE.EdgesGeometry(geo), i === 1 ? sky : cyan));
    const core = new THREE.Mesh(geo, glassM('#7fdcff', 0.22));
    g.add(core);
    g.position.set(x, 0.24, z);
    group.add(g);
    st.add(g, { at: 0.3 + i * 0.05, idle: (o, u) => { o.rotation.x = u * (0.4 + i * 0.1); o.rotation.y = u * 0.6; o.position.y += Math.sin(u * 1.5 + i) * 0.02; } });
  });

  // a 3×3 puzzle cube (instanced)
  const cubeM = new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.18, vertexColors: false });
  const puzzle = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), cubeM, 27);
  const cols = ['#ff5a5a', '#ffb547', '#ffe066', '#5fd38d', '#3fd8ff', '#8f7bff'].map((c) => new THREE.Color(c));
  let n = 0;
  const mtx = new THREE.Matrix4();
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    mtx.makeTranslation(x * 0.05, y * 0.05, z * 0.05);
    puzzle.setMatrixAt(n, mtx);
    puzzle.setColorAt(n, cols[(x + y * 2 + z * 3 + 9) % 6]);
    n++;
  }
  puzzle.position.set(-0.18, 0.09, 0.55);
  group.add(puzzle);
  st.add(puzzle, { at: 0.4, idle: (o, u) => { o.rotation.y = u * 0.7; o.rotation.x = Math.sin(u * 0.5) * 0.4; } });

  // quiz challenge hologram (illustrative: no real questions)
  const quiz = holoPanel((g, w, h) => {
    g.strokeStyle = 'rgba(150,235,255,0.95)'; g.fillStyle = 'rgba(200,248,255,0.95)'; g.lineWidth = 5;
    g.font = FONT(800, 50); g.fillText('Quiz challenge', 36, 70);
    g.font = FONT(600, 26); g.fillStyle = 'rgba(200,248,255,0.7)'; g.fillText('Sample illustration', 40, 112);
    ['A', 'B', 'C', 'D'].forEach((l, i) => {
      const y = 150 + i * 60;
      rr(g, 40, y, 420, 46, 14); g.stroke();
      g.fillStyle = i === 2 ? 'rgba(63,255,176,0.55)' : 'rgba(150,235,255,0.15)'; g.fill();
      g.fillStyle = '#e6fbff'; g.font = FONT(800, 30); g.fillText(l, 58, y + 34);
      g.fillStyle = 'rgba(200,248,255,0.55)'; g.fillRect(100, y + 18, 220 - i * 30, 10);
    });
    g.fillStyle = '#ffd36a'; g.font = FONT(900, 56); g.fillText('+50', 490, 230); g.font = FONT(800, 36); g.fillText('XP', 510, 280);
    g.strokeStyle = '#3fffb0'; g.lineWidth = 9; g.beginPath(); g.moveTo(480, 330); g.lineTo(515, 365); g.lineTo(585, 300); g.stroke();
  }, C.cyan, 0.62, 0.4);
  quiz.mesh.position.set(0.12, 0.5, -0.06);
  quiz.mesh.rotation.set(-0.2, -0.25, 0);
  group.add(quiz.mesh);
  st.add(quiz.mesh, { at: 0.5, lift: 0.3, idle: bob(0.02, 1.0) });

  // trophy and XP bar
  const trophy = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.06, 0.005], [0.07, 0.03], [0.02, 0.05], [0.018, 0.1], [0.075, 0.13], [0.08, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 28), goldM());
  trophy.add(cup);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 20, Math.PI), goldM()); h.position.set(sx * 0.08, 0.17, 0); h.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2; trophy.add(h); }
  trophy.add(glowSprite(ctx.glowTex, C.gold, 0.45, 0.4));
  trophy.position.set(0.62, 0.0, 0.42);
  group.add(trophy);
  st.add(trophy, { at: 0.55, idle: spinY(0.6) });
  const xp = new THREE.Group();
  const track = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.035), shiny('#0e2350', 0.2));
  const fill = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), glow('#ffc266', 1.8));
  xp.add(track, fill);
  const xpLabel = textSprite('LEVEL 7', { h: 0.06, color: '#ffe2a0', glowC: 'rgba(255,190,80,0.9)' });
  xpLabel.position.set(-0.3, 0.06, 0);
  xp.add(xpLabel);
  xp.position.set(0.05, 0.035, 0.78);
  group.add(xp);
  st.add(xp, { at: 0.62, lift: 0.1, idle: (o, u, k) => { const f = 0.15 + 0.85 * ((u * 0.12) % 1) * k; fill.scale.x = f; fill.position.x = -0.25 + 0.25 * f; } });

  // magnifier
  const mag = new THREE.Group();
  mag.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 10, 36), shiny('#c9d7ff', 0.3)));
  mag.add(new THREE.Mesh(new THREE.CircleGeometry(0.068, 32), glassM('#bff4ff', 0.25)));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.12, 10), toy('#ff8a3d', 0.4));
  handle.position.set(0.075, -0.075, 0); handle.rotation.z = Math.PI / 4;
  mag.add(handle);
  mag.position.set(-0.66, 0.36, -0.12);
  group.add(mag);
  st.add(mag, { at: 0.45, lift: 0.3, idle: (o, u) => { o.rotation.z = Math.sin(u * 0.8) * 0.3; o.rotation.y = Math.sin(u * 0.6) * 0.5; o.position.y += Math.sin(u * 1.3) * 0.03; } });

  return {
    group, floorTex, pageTex,
    update(u, dt, reduced, open) {
      st.update(u, dt, reduced, open);
      quiz.mat.uniforms.uTime.value = u;
    },
  };
}

// ---------------------------------------------------------------- High: academic studio
export function buildHigh(ctx) {
  const group = new THREE.Group();
  const st = stage();
  const vio = '#8f7bff', lav = '#c3cbff';

  const floorTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#2a2380', '#0b0f3a', '#8f7bff');
    g.strokeStyle = 'rgba(170,160,255,0.22)'; g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    g.strokeStyle = 'rgba(200,210,255,0.6)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(80, 512); g.lineTo(944, 512); g.moveTo(512, 80); g.lineTo(512, 944); g.stroke();
    g.strokeStyle = 'rgba(63,216,255,0.85)'; g.lineWidth = 7; g.beginPath();
    for (let x = 100; x <= 924; x += 4) { const y = 512 - Math.sin((x - 512) / 70) * 120; if (x === 100) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(255,194,102,0.8)'; g.beginPath();
    for (let x = 200; x <= 824; x += 4) { const t = (x - 512) / 160; const y = 512 - t * t * 60 + 120; if (x === 200) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  });
  const pageTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#26207a', '#0c0d3a', '#8f7bff');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(143,123,255,0.95)'; g.shadowBlur = 22; g.fillStyle = '#e4e0ff';
    g.font = FONT(800, 84); g.fillText('F = ma', 340, 300); g.fillText('E = mc²', 690, 300);
    g.font = FONT(700, 64); g.fillText('v = u + at', 330, 430); g.fillText('PV = nRT', 700, 430);
    g.font = FONT(700, 60); g.fillStyle = '#9ff0ff'; g.shadowColor = 'rgba(63,216,255,0.9)';
    g.fillText('sin²θ + cos²θ = 1', 512, 560);
    g.strokeStyle = '#9ff0ff'; g.lineWidth = 6; g.beginPath();
    for (let x = 220; x <= 804; x += 4) { const y = 690 - Math.sin((x - 220) / 46) * 50; if (x === 220) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    g.font = FONT(700, 50); g.fillStyle = '#ffd36a'; g.shadowColor = 'rgba(255,200,90,0.9)';
    g.fillText('Focus  ·  Practise  ·  Excel', 512, 820);
  });

  // pendulum
  const pend = new THREE.Group();
  const frameM = shiny('#3a4c9a', 0.25);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.02), frameM);
  bar.position.y = 0.5;
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), frameM); p.position.set(sx * 0.14, 0.25, 0); pend.add(p); }
  const arm = new THREE.Group();
  arm.position.y = 0.49;
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.34, 6), glow(C.white, 1.4));
  str.position.y = -0.17;
  const bobM = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14), goldM());
  bobM.position.y = -0.35;
  bobM.add(glowSprite(ctx.glowTex, C.gold, 0.18, 0.5));
  arm.add(str, bobM);
  pend.add(bar, arm);
  pend.position.set(-0.6, 0, -0.18);
  pend.rotation.y = 0.5;
  group.add(pend);
  st.add(pend, { at: 0.05, idle: (o, u) => { arm.rotation.z = Math.sin(u * 2.1) * 0.5; } });

  // orbit model
  const orbit = new THREE.Group();
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), glow('#ffc266', 2.2));
  sun.add(glowSprite(ctx.glowTex, C.gold, 0.35, 0.7));
  const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.003, 6, 80), additive(col(lav), 0.7));
  oRing.rotation.x = Math.PI / 2;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), toy('#5ab0ff', 0.6));
  orbit.add(sun, oRing, planet);
  orbit.position.set(0.58, 0.52, -0.28);
  orbit.rotation.x = 0.35;
  group.add(orbit);
  st.add(orbit, { at: 0.2, lift: 0.3, idle: (o, u) => { const a = u * 0.9; planet.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); } });

  // a live wave on a hologram frame
  const waveN = 90, wavePos = new Float32Array(waveN * 3);
  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
  const wave = new THREE.Line(waveGeo, new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  const waveFrame = new THREE.Group();
  const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.24), additive(col('#3b2a8c'), 0.35, { side: THREE.DoubleSide }));
  const wfEdge = lines(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.6, 0.24)), lav, 0.8);
  waveFrame.add(wf, wfEdge, wave);
  waveFrame.position.set(-0.05, 0.72, -0.5);
  group.add(waveFrame);
  st.add(waveFrame, { at: 0.3, lift: 0.3, idle: (o, u) => { for (let i = 0; i < waveN; i++) { const x = -0.28 + (i / (waveN - 1)) * 0.56; wavePos.set([x, Math.sin(x * 22 - u * 3) * 0.07 * Math.cos(x * 4), 0.002], i * 3); } waveGeo.attributes.position.needsUpdate = true; } });

  // benzene ring
  const benz = new THREE.Group();
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 6), shiny('#c3cbff', 0.4));
  benz.add(ringG);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.005, 6, 36), additive(C.cyan, 0.8));
  benz.add(inner);
  const cM = toy('#3a3f66', 0.25), hM = toy('#e8ecff', 0.4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.025, 14, 10), cM);
    c.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), hM);
    h.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), hM);
    b.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0); b.rotation.z = a - Math.PI / 2;
    benz.add(c, h, b);
  }
  benz.position.set(0.3, 0.3, 0.22);
  group.add(benz);
  st.add(benz, { at: 0.4, lift: 0.3, idle: (o, u) => { o.rotation.y = u * 0.6; o.rotation.x = 0.4 + Math.sin(u * 0.5) * 0.2; o.position.y += Math.sin(u * 1.1) * 0.02; } });

  // DNA helix (instanced)
  const dnaN = 22;
  const dnaS = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.35 }), dnaN * 2);
  const dnaR = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5), new THREE.MeshStandardMaterial({ color: '#c3cbff', emissive: '#8f7bff', emissiveIntensity: 0.8 }), dnaN);
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  for (let i = 0; i < dnaN; i++) {
    const a = i * 0.55, y = i * 0.024;
    for (const s of [0, 1]) {
      const aa = a + s * Math.PI;
      mtxSet(dnaS, i * 2 + s, pv.set(Math.cos(aa) * 0.06, y, Math.sin(aa) * 0.06), q.identity(), sc.set(1, 1, 1));
      dnaS.setColorAt(i * 2 + s, new THREE.Color(s ? '#ff7ad1' : '#3fd8ff'));
    }
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    mtxSet(dnaR, i, pv.set(0, y, 0), q, sc.set(1, 0.12, 1));
  }
  const dna = new THREE.Group();
  dna.add(dnaS, dnaR);
  dna.position.set(-0.3, 0.12, 0.3);
  group.add(dna);
  st.add(dna, { at: 0.35, idle: spinY(0.7) });

  // surface plot (wireframe)
  const surfG = new THREE.PlaneGeometry(0.36, 0.36, 14, 14);
  const sp = surfG.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i); sp.setZ(i, Math.sin(x * 14) * Math.cos(y * 14) * 0.05); }
  const surf = lines(new THREE.WireframeGeometry(surfG), vio, 0.75);
  surf.rotation.x = -Math.PI / 2;
  const surfW = new THREE.Group();
  surfW.add(surf);
  surfW.position.set(0.52, 0.1, 0.5);
  group.add(surfW);
  st.add(surfW, { at: 0.45, idle: (o, u) => { o.rotation.y = u * 0.25; } });

  // practice-test hologram (illustrative)
  const test = holoPanel((g, w, h) => {
    g.strokeStyle = 'rgba(200,190,255,0.95)'; g.fillStyle = 'rgba(232,228,255,0.95)'; g.lineWidth = 5;
    g.font = FONT(800, 48); g.fillText('Practice test', 36, 66);
    g.font = FONT(600, 26); g.fillStyle = 'rgba(232,228,255,0.7)'; g.fillText('Sample illustration', 40, 106);
    ['Section A', 'Section B', 'Section C'].forEach((s, i) => {
      const y = 150 + i * 62;
      g.fillStyle = 'rgba(232,228,255,0.9)'; g.font = FONT(700, 30); g.fillText(s, 40, y + 30);
      rr(g, 220, y + 8, 220, 26, 12); g.stroke();
      g.fillStyle = i < 2 ? 'rgba(63,216,255,0.7)' : 'rgba(143,123,255,0.5)'; rr(g, 222, y + 10, i < 2 ? 216 : 110, 22, 10); g.fill();
      if (i < 2) { g.strokeStyle = '#3fffb0'; g.lineWidth = 7; g.beginPath(); g.moveTo(462, y + 20); g.lineTo(478, y + 34); g.lineTo(504, y + 6); g.stroke(); g.strokeStyle = 'rgba(200,190,255,0.95)'; g.lineWidth = 5; }
    });
    g.lineWidth = 10; g.strokeStyle = 'rgba(143,123,255,0.4)'; g.beginPath(); g.arc(560, 260, 58, 0, TAU); g.stroke();
    g.strokeStyle = '#ffd36a'; g.beginPath(); g.arc(560, 260, 58, -Math.PI / 2, -Math.PI / 2 + TAU * 0.7); g.stroke();
    g.fillStyle = '#ffe9b0'; g.font = FONT(800, 30); g.textAlign = 'center'; g.fillText('Timer', 560, 270);
  }, col(vio), 0.62, 0.4);
  test.mesh.position.set(-0.08, 0.38, 0.02);
  test.mesh.rotation.set(-0.15, 0.2, 0);
  group.add(test.mesh);
  st.add(test.mesh, { at: 0.55, lift: 0.3, idle: bob(0.02, 0.9) });

  // progress ring and medal
  const prog = new THREE.Group();
  prog.add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 64), additive(col('#3b2a8c'), 0.7)));
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 64, TAU * 0.78), glow(C.cyan, 1.8));
  arc.rotation.z = Math.PI / 2;
  prog.add(arc);
  const pct = textSprite('78%', { h: 0.07, color: '#e6fbff' });
  prog.add(pct);
  prog.position.set(0.7, 0.32, 0.12);
  group.add(prog);
  st.add(prog, { at: 0.62, lift: 0.3, idle: (o, u, k) => { arc.scale.setScalar(1); arc.geometry.setDrawRange(0, Math.floor(arc.geometry.index.count * Math.min(1, k * (0.6 + 0.4 * Math.abs(Math.sin(u * 0.3)))) / 6) * 6); o.position.y += Math.sin(u * 1.2) * 0.02; } });
  const medal = new THREE.Group();
  medal.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.018, 32), goldM()));
  const mStar = new THREE.Mesh(extrude(starShape(0.045, 0.02), 0.01, 0.004), glow(C.gold, 1.6));
  mStar.rotation.x = -Math.PI / 2; mStar.position.y = 0.014;
  medal.add(mStar);
  for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.002, 0.11), toy(vio, 0.5)); r.position.set(sx * 0.02, 0, 0.1); r.rotation.y = sx * 0.3; medal.add(r); }
  medal.rotation.x = Math.PI / 2.3;
  medal.position.set(-0.7, 0.42, 0.28);
  group.add(medal);
  st.add(medal, { at: 0.68, lift: 0.3, idle: (o, u) => { o.rotation.z = Math.sin(u * 0.8) * 0.4; o.position.y += Math.sin(u * 1.4) * 0.025; } });

  // a neat stack of books
  const books = new THREE.Group();
  ['#3a4c9a', '#8f7bff', '#2a7bff'].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2 - i * 0.02, 0.04, 0.14), toy(c, 0.3));
    b.position.y = 0.02 + i * 0.042; b.rotation.y = (i - 1) * 0.15;
    books.add(b);
  });
  books.position.set(0.05, 0, 0.62);
  group.add(books);
  st.add(books, { at: 0.15, lift: 0.1 });

  return {
    group, floorTex, pageTex,
    update(u, dt, reduced, open) {
      st.update(u, dt, reduced, open);
      test.mat.uniforms.uTime.value = u;
    },
  };
}
function mtxSet(inst, i, p, q, s) { inst.setMatrixAt(i, new THREE.Matrix4().compose(p, q, s)); }
const col = (h) => new THREE.Color(h);

// ---------------------------------------------------------------- Higher: three stream zones
export function buildHigher(ctx) {
  const group = new THREE.Group();
  const st = stage();
  // zones (angles on the floor, seen from the viewer at +Z): Science left, Commerce right, Humanities back
  const zones = [
    { id: 'Science', c: '#3fd8ff', a: deg(210) },
    { id: 'Commerce', c: '#ffc266', a: deg(330) },
    { id: 'Humanities', c: '#b9a8ff', a: deg(90) },
  ];
  const zp = (z, r) => new THREE.Vector3(Math.cos(z.a) * r, 0, -Math.sin(z.a) * r);

  const floorTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#1b4fb0', '#0a1f5c', '#ffc266');
    // three wedges (canvas y is down = +Z towards the viewer)
    zones.forEach((z) => {
      const a0 = -z.a - Math.PI / 3 + 0.04, a1 = -z.a + Math.PI / 3 - 0.04;
      g.fillStyle = z.c; g.globalAlpha = 0.18;
      g.beginPath(); g.moveTo(512, 512); g.arc(512, 512, 480, a0, a1); g.closePath(); g.fill();
      g.globalAlpha = 0.9; g.strokeStyle = z.c; g.lineWidth = 6;
      g.beginPath(); g.arc(512, 512, 470, a0, a1); g.stroke();
      g.globalAlpha = 1;
      // zone name printed on the floor near the rim
      g.save(); g.translate(512 + Math.cos(-z.a) * 405, 512 + Math.sin(-z.a) * 405);
      g.font = FONT(800, 46); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      g.shadowColor = z.c; g.shadowBlur = 18; g.fillText(z.id.toUpperCase(), 0, 0); g.restore();
    });
    g.strokeStyle = 'rgba(255,210,120,0.9)'; g.lineWidth = 8; g.beginPath(); g.arc(512, 512, 120, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,194,102,0.22)'; g.fill();
  });
  const pageTex = canvasTex(1024, 1024, (g, w) => {
    floorBase(g, w, '#173f9a', '#0a1a50', '#ffc266');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,200,90,0.95)'; g.shadowBlur = 22; g.fillStyle = '#fff1cf';
    g.font = FONT(800, 92); g.fillText('∫ f(x) dx', 340, 300);
    g.font = FONT(800, 80); g.fillText('d/dx', 720, 300);
    g.font = FONT(700, 64); g.fillStyle = '#9ff0ff'; g.shadowColor = 'rgba(63,216,255,0.9)'; g.fillText('Σ  ·  λ  ·  Δ', 330, 430);
    // supply and demand curves
    g.strokeStyle = '#ffd36a'; g.lineWidth = 7; g.beginPath(); g.moveTo(600, 520); g.quadraticCurveTo(700, 420, 820, 380); g.stroke();
    g.strokeStyle = '#9ff0ff'; g.beginPath(); g.moveTo(600, 380); g.quadraticCurveTo(700, 440, 820, 520); g.stroke();
    g.font = FONT(700, 30); g.fillStyle = '#fff1cf'; g.fillText('GDP', 840, 560);
    g.font = FONT(700, 54); g.fillStyle = '#e4dcff'; g.shadowColor = 'rgba(185,168,255,0.9)'; g.fillText('Ideas  ·  Society  ·  History', 512, 640);
    g.font = FONT(800, 56); g.fillStyle = '#ffd36a'; g.shadowColor = 'rgba(255,200,90,0.95)'; g.fillText('Your stream · Your future', 512, 790);
  });

  // zone labels hovering above each zone
  zones.forEach((z, i) => {
    const s = textSprite(z.id, { h: 0.1, color: '#ffffff', glowC: z.c, bg: 'rgba(8,20,52,0.62)' });
    s.position.copy(zp(z, 0.62)).setY(z.id === 'Humanities' ? 0.82 : 0.6);
    group.add(s);
    st.add(s, { at: 0.55 + i * 0.05, lift: 0.3, idle: bob(0.015, 1.2) });
  });

  // ---- Science: rocket, integral hologram, atom ring
  const sci = zones[0];
  const rocket = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 20), shiny('#eef4ff', 0.25));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 20), toy('#ff6b6b', 0.4));
  nose.position.y = 0.145;
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), glow(C.cyan, 1.8));
  win.position.set(0, 0.04, 0.042);
  rocket.add(hull, nose, win);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, 0.05), toy('#3f8bff', 0.4));
    const a = (i / 3) * TAU;
    fin.position.set(Math.cos(a) * 0.05, -0.08, Math.sin(a) * 0.05); fin.rotation.y = -a;
    rocket.add(fin);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 16), additive(C.amber, 0.9));
  flame.position.y = -0.16; flame.rotation.x = Math.PI;
  rocket.add(flame, glowSprite(ctx.glowTex, C.amber, 0.22, 0.7));
  rocket.children[rocket.children.length - 1].position.y = -0.17;
  rocket.position.copy(zp(sci, 0.55)).setY(0.35);
  rocket.rotation.z = -0.25;
  group.add(rocket);
  st.add(rocket, { at: 0.1, lift: 0.4, idle: (o, u) => { o.position.y += Math.sin(u * 1.8) * 0.04; flame.scale.y = 0.8 + Math.sin(u * 20) * 0.2; } });
  const integral = textSprite('∫ x² dx', { h: 0.13, color: '#c9f6ff', glowC: 'rgba(63,216,255,0.95)' });
  integral.position.copy(zp(sci, 0.32)).setY(0.42);
  group.add(integral);
  st.add(integral, { at: 0.2, lift: 0.3, idle: bob(0.02, 1.1) });
  const flaskH = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.06, 0.004], [0.065, 0.025], [0.022, 0.1], [0.02, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 24), glassM('#bff4ff', 0.3));
  const flaskL = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.05, 24), glow(C.cyan, 1.4));
  flaskL.position.y = 0.025;
  const fl = new THREE.Group(); fl.add(flaskH, flaskL);
  fl.position.copy(zp(sci, 0.8)).add(new THREE.Vector3(0, 0, 0.12));
  group.add(fl);
  st.add(fl, { at: 0.15, lift: 0.1 });

  // ---- Commerce: market chart, rising bars, coins
  const com = zones[1];
  const bars = new THREE.Group();
  const barMs = [0.12, 0.2, 0.16, 0.28, 0.36].map((h, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1, 0.045), i === 4 ? glow(C.gold, 1.6) : goldM());
    b.userData.h = h;
    b.position.x = -0.1 + i * 0.05;
    bars.add(b);
    return b;
  });
  const trend = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.1, 0.16], [-0.05, 0.24], [0, 0.2], [0.05, 0.32], [0.1, 0.42]].map(([x, y]) => new THREE.Vector3(x, y, 0.04))), 40, 0.005, 5), glow(C.cyan, 2));
  bars.add(trend);
  bars.position.copy(zp(com, 0.55));
  bars.rotation.y = -0.6;
  group.add(bars);
  st.add(bars, { at: 0.1, lift: 0.05, idle: (o, u, k) => { barMs.forEach((b, i) => { const h = b.userData.h * (0.85 + 0.15 * Math.sin(u * 1.4 + i)) * k + 0.001; b.scale.y = h; b.position.y = h / 2; }); } });
  const coins = new THREE.Group();
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 24), goldM()); c.position.set((i % 2) * 0.004, 0.006 + i * 0.013, 0); coins.add(c); }
  const flip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 24), goldM());
  coins.add(flip);
  coins.position.copy(zp(com, 0.82)).add(new THREE.Vector3(0, 0, 0.1));
  group.add(coins);
  st.add(coins, { at: 0.2, lift: 0.1, idle: (o, u) => { const f = ((u * 0.5) % 1 + 1) % 1; flip.position.set(0, 0.09 + Math.sin(f * Math.PI) * 0.2, 0); flip.rotation.x = f * TAU * 2; } });
  const market = holoPanel((g, w, h) => {
    g.strokeStyle = 'rgba(255,214,140,0.95)'; g.fillStyle = 'rgba(255,240,205,0.95)'; g.lineWidth = 5;
    g.font = FONT(800, 46); g.fillText('Business & economics', 30, 64);
    g.beginPath(); g.moveTo(40, h - 40); g.lineTo(w - 30, h - 40); g.moveTo(40, h - 40); g.lineTo(40, 100); g.stroke();
    g.strokeStyle = '#3fd8ff'; g.lineWidth = 7; g.beginPath();
    [[60, 300], [140, 260], [220, 280], [300, 200], [380, 220], [460, 150], [560, 120]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    g.fillStyle = 'rgba(255,194,102,0.6)';
    [[80, 60], [180, 90], [280, 120], [380, 170], [480, 210]].forEach(([x, hh]) => g.fillRect(x, h - 40 - hh, 50, hh));
  }, C.gold, 0.56, 0.36);
  market.mesh.position.copy(zp(com, 0.42)).setY(0.6);
  market.mesh.rotation.y = -0.45;
  group.add(market.mesh);
  st.add(market.mesh, { at: 0.3, lift: 0.3, idle: bob(0.02, 0.9) });

  // ---- Humanities: globe, classical columns, scroll
  const hum = zones[2];
  const globe = new THREE.Group();
  globe.add(lines(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.1, 2)), '#b9a8ff', 0.6));
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), toy('#2a3f9a', 0.35)));
  const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.006, 6, 48), goldM());
  gRing.rotation.x = deg(70);
  globe.add(gRing);
  globe.position.copy(zp(hum, 0.42)).add(new THREE.Vector3(-0.3, 0.3, 0));
  group.add(globe);
  st.add(globe, { at: 0.2, lift: 0.3, idle: (o, u) => { o.rotation.y = u * 0.5; o.position.y += Math.sin(u * 1.2) * 0.02; } });
  const temple = new THREE.Group();
  const marble = shiny('#e8e4ff', 0.25);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.16), marble);
  base.position.y = 0.015;
  temple.add(base);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 12), marble); c.position.set(-0.13 + i * 0.087, 0.13, 0); temple.add(c); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.16), marble);
  lintel.position.y = 0.243;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.2, 0.07, 3, 1), marble);
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.scale.set(1, 0.8, 1); roof.position.y = 0.29;
  temple.add(lintel, roof, glowSprite(ctx.glowTex, col('#b9a8ff'), 0.6, 0.25));
  temple.position.copy(zp(hum, 0.66));
  group.add(temple);
  st.add(temple, { at: 0.05, lift: 0.2 });
  const scroll = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshStandardMaterial({ color: '#f6e7c4', emissive: '#f6e7c4', emissiveIntensity: 0.35, side: THREE.DoubleSide }));
  for (const sy of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.19, 12), goldM()); r.rotation.z = Math.PI / 2; r.position.y = sy * 0.1; scroll.add(r); }
  scroll.add(paper);
  scroll.position.copy(zp(hum, 0.42)).add(new THREE.Vector3(0.32, 0.32, 0));
  scroll.rotation.set(-0.2, -0.3, 0.1);
  group.add(scroll);
  st.add(scroll, { at: 0.25, lift: 0.3, idle: (o, u) => { o.rotation.z = 0.1 + Math.sin(u * 0.9) * 0.12; o.position.y += Math.sin(u * 1.3) * 0.02; } });

  // ---- the career hub in the centre: signpost, cap, entrance-prep target, goal steps
  const hub = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.46, 10), goldM());
  post.position.y = 0.23;
  hub.add(post);
  [['Careers', '#3fd8ff', 0.4, 0.4], ['Entrance prep', '#ffc266', 0.3, -0.5], ['Goals', '#b9a8ff', 0.2, 2.6]].forEach(([t, c, y, ry]) => {
    const arm = new THREE.Group();
    const s = textSprite(t, { h: 0.065, color: '#ffffff', glowC: c, bg: 'rgba(10,26,70,0.85)', px: 90 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.008), toy(c, 0.5));
    board.position.x = 0.1;
    arm.add(board);
    s.position.set(0.1, 0.055, 0.01);
    arm.add(s);
    arm.position.y = y; arm.rotation.y = ry;
    hub.add(arm);
  });
  const hubCap = buildSymbol('cap', shiny('#3a5ad8', 0.45), glow(C.gold, 1.6));
  hubCap.scale.setScalar(0.32);
  hubCap.position.y = 0.5;
  hub.add(hubCap);
  hub.position.set(0, 0, 0.05);
  group.add(hub);
  st.add(hub, { at: 0.0, lift: 0.3, idle: (o, u) => { hubCap.rotation.y = u * 0.8; hubCap.position.y = 0.5 + Math.sin(u * 1.5) * 0.02; } });
  const target = new THREE.Group();
  [['#ffc266', 0.09], ['#1b4fb0', 0.07], ['#ffc266', 0.05], ['#1b4fb0', 0.03], ['#ff6b6b', 0.014]].forEach(([c, r], i) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 32), toy(c, 0.45));
    d.position.y = i * 0.004; d.rotation.x = Math.PI / 2;
    target.add(d);
  });
  const dart = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), goldM());
  dart.rotation.x = Math.PI / 2; dart.position.z = 0.07;
  target.add(dart);
  target.position.set(-0.25, 0.32, 0.42);
  target.rotation.y = 0.4;
  group.add(target);
  st.add(target, { at: 0.4, lift: 0.3, idle: (o, u) => { const f = ((u * 0.4) % 1 + 1) % 1; dart.position.z = 0.07 + Math.max(0, 0.5 - f) * 0.6; o.position.y += Math.sin(u * 1.1) * 0.015; } });
  const steps = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035 * (i + 1), 0.08), i === 3 ? glow(C.gold, 1.5) : shiny('#2a5ad0', 0.3));
    s.position.set(i * 0.065, 0.0175 * (i + 1), 0);
    steps.add(s);
  }
  const goal = new THREE.Mesh(extrude(starShape(0.035, 0.016), 0.01, 0.003), glow(C.gold, 2));
  goal.position.set(0.195, 0.2, 0);
  goal.add(glowSprite(ctx.glowTex, C.gold, 0.2, 0.6));
  steps.add(goal);
  steps.position.set(0.14, 0, 0.5);
  steps.rotation.y = -0.35;
  group.add(steps);
  st.add(steps, { at: 0.45, lift: 0.1, idle: (o, u) => { goal.rotation.y = u * 1.4; goal.position.y = 0.2 + Math.sin(u * 2) * 0.015; } });

  return {
    group, floorTex, pageTex,
    update(u, dt, reduced, open) {
      st.update(u, dt, reduced, open);
      market.mat.uniforms.uTime.value = u;
    },
  };
}

export const WORLD_BUILDERS = [buildPrimary, buildMiddle, buildHigh, buildHigher];
