/**
 * The learning realm behind the Student gateway: four learning planets visited by the
 * Student Portal journey (lazy-loaded, like the campus).
 *
 * It is built in the same language as the rest of the ALS universe (midnight space,
 * electric blue and cyan light, violet atmosphere, metallic gold) and uses the same
 * shaders: procedural planets, atmospheres, rings, nebula clouds, holograms and stars.
 *
 *   gateway    the realm side of the Student gateway (the same gateway design)
 *   Primary    deep blue and cyan ocean world with warm golden clouds; books, pencils and
 *              golden stars orbit it on a golden ring
 *   Middle     electric blue world; holographic atom, maths and science panels, floating geometry
 *   High       deep navy and violet giant with elegant rings; exam and technology symbols
 *   Higher     royal blue and gold giant; golden energy rings, a crown of gold spires and
 *              stream symbols (science, commerce, humanities)
 *   light path a glowing route joining the gateway and the four planets
 *
 * Every planet is an opening rig: when the journey pauses at it, it glows, its seam lights up
 * and its upper half swings back on a hinge like the cover of a book, revealing a learning
 * world built on the floor inside (see worlds.js), with an illustrated page on the inside of
 * the lid. It closes again before the journey moves on.
 *
 * Returns { group, gate, prMats, update(u, dt, reduced, focus[4], open[4]) }.
 */
import * as THREE from 'three';
import { C, TAU, deg, mulberry32, planetMaterial, ringMaterial, atmosphereMaterial, cloudMaterial, starMaterial, hologramMaterial, glowSprite, additive, pulseMat } from './fx.js';
import { buildStudentGateway, buildSymbol } from './gateways.js';
import { SUN_DIR } from './cosmos.js';
import { REALM, OPEN_TILT, OPEN_ANGLE } from './journey-timeline.js';
import { WORLD_BUILDERS } from './worlds.js';

const rnd = mulberry32(5151);
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const col = (h) => new THREE.Color(h);
const gold = (color = '#f2c46a') => new THREE.MeshPhysicalMaterial({ color, metalness: 0.7, roughness: 0.3, emissive: '#a8741c', emissiveIntensity: 0.4, clearcoat: 0.5, envMapIntensity: 1.5 });
const glowMat = (color, i = 1.6) => new THREE.MeshStandardMaterial({ color: '#0b1a2c', emissive: color, emissiveIntensity: i, roughness: 0.4, metalness: 0.2 });
const glass = (color, emissive, ei = 0.5) => new THREE.MeshPhysicalMaterial({ color, emissive, emissiveIntensity: ei, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.88, envMapIntensity: 1.6, clearcoat: 1 });
const edgeLines = (geo, color, op = 0.9) => new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));

function holoTex(draw) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Screen axes around a planet as seen from its pause shot (for placing things beside it). */
function viewFrame(def) {
  const toCam = new THREE.Vector3(...def.view).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), toCam).normalize();
  const up = new THREE.Vector3().crossVectors(toCam, right).normalize();
  return { toCam, right, up, basis: new THREE.Matrix4().makeBasis(right, up, toCam) };
}
const place = (f, a, b, c) => new THREE.Vector3().addScaledVector(f.right, a).addScaledVector(f.up, b).addScaledVector(f.toCam, c);
const facing = (obj, f) => { obj.quaternion.setFromRotationMatrix(f.basis); return obj; };

/** The glowing inside wall of an opened planet: latitude and longitude lines over a deep gradient. */
function interiorTex(deep, mid, line) {
  return holoTexSized(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, mid); grd.addColorStop(1, deep);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = line; g.globalAlpha = 0.55; g.lineWidth = 3;
    for (let y = 24; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.globalAlpha = 0.3; g.lineWidth = 2;
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
}
function holoTexSized(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A learning planet that can open. Its frame faces the pause shot: +Z towards the viewer,
 * +Y up, tilted towards the viewer by OPEN_TILT so the floor inside is easy to see. The lid
 * (upper hemisphere) is hinged at the back edge and swings back by OPEN_ANGLE.
 */
function basePlanet(def, surface, rim, { glowTex, atmo2 }, index, inner) {
  const R = def.R;
  const g = new THREE.Group();
  g.position.fromArray(def.pos);
  const toCam = new THREE.Vector3(def.view[0], 0, def.view[2]).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, toCam).normalize();
  const rig = new THREE.Group();
  rig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, toCam));
  rig.rotateX(deg(OPEN_TILT));
  g.add(rig);

  const mat = planetMaterial({ ...surface, rim, sun: SUN_DIR });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 18, 0, TAU, Math.PI / 2, Math.PI / 2), mat);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0, -R);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 18, 0, TAU, 0, Math.PI / 2), mat);
  lid.position.set(0, 0, R);
  lidPivot.add(lid);
  rig.add(bowl, lidPivot);

  // the inside: shells, a glowing crust at the cut, the floor with its world, the lid page
  const inside = new THREE.Group();
  const lidInside = new THREE.Group();
  lidInside.position.set(0, 0, R);
  lidPivot.add(lidInside);
  const shellR = R * 0.94;
  const wallTex = interiorTex(inner.deep, inner.mid, inner.line);
  const wallM = new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide });
  inside.add(new THREE.Mesh(new THREE.SphereGeometry(shellR, 48, 12, 0, TAU, Math.PI / 2, Math.PI / 2), wallM));
  lidInside.add(new THREE.Mesh(new THREE.SphereGeometry(shellR, 48, 12, 0, TAU, 0, Math.PI / 2), wallM));
  const crustM = new THREE.MeshBasicMaterial({ color: rim.clone().lerp(new THREE.Color('#ffffff'), 0.25), side: THREE.DoubleSide });
  const crust = new THREE.Mesh(new THREE.RingGeometry(shellR, R * 1.001, 96, 1), crustM);
  crust.rotation.x = -Math.PI / 2;
  inside.add(crust);
  const crust2 = crust.clone();
  lidInside.add(crust2);

  const world = WORLD_BUILDERS[index]({ glowTex });
  const floorY = -R * 0.22, floorR = Math.sqrt(shellR * shellR - floorY * floorY);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(floorR, 96), new THREE.MeshStandardMaterial({ map: world.floorTex, emissive: '#ffffff', emissiveMap: world.floorTex, emissiveIntensity: 0.75, roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  inside.add(floor);
  world.group.position.y = floorY;
  world.group.scale.setScalar(floorR * 0.98);
  inside.add(world.group);
  const pageY = R * 0.12, pageR = Math.sqrt(shellR * shellR - pageY * pageY);
  const pageM = new THREE.MeshBasicMaterial({ map: world.pageTex, transparent: true, opacity: 0 });
  const page = new THREE.Mesh(new THREE.CircleGeometry(pageR, 96), pageM);
  page.rotation.x = Math.PI / 2; // faces down while closed, towards the viewer once open
  page.position.y = pageY;
  lidInside.add(page);
  const spill = glowSprite(glowTex, rim, R * 2.6, 0);
  spill.position.y = R * 0.15;
  inside.add(spill);
  rig.add(inside);

  // the seam: lights up as the planet activates
  const seamM = additive(rim.clone().lerp(new THREE.Color('#ffffff'), 0.35), 0);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(R * 1.004, R * 0.012, 8, 160), seamM);
  seam.rotation.x = Math.PI / 2;
  rig.add(seam);

  const atmo = atmosphereMaterial(rim, 2.6, 0.95, 1.07);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 24), atmo));
  const atmoB = atmo2 ? atmosphereMaterial(atmo2, 4.5, 0.5, 1.025) : null;
  if (atmoB) g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.025, 48, 24), atmoB));
  const halo = glowSprite(glowTex, rim, R * 3.3, 0.18);
  g.add(halo);

  let spin = rnd() * TAU;
  return {
    g, rig, atmo, halo,
    /** shared per-frame work: spin, activation glow, the opening and the world inside */
    update(u, dt, reduced, focus, open, spinSpeed = 0.04) {
      if (!reduced) spin += dt * spinSpeed;
      mat.uniforms.uSpin.value = spin;
      mat.uniforms.uTime.value = u;
      const lift = sstep(0, 0.35, open);
      mat.uniforms.uGlow.value = focus * 0.35 * (1 - lift) + lift * 0.12 + (reduced ? 0 : Math.sin(u * 3) * 0.04 * focus * (1 - lift));
      lidPivot.rotation.x = -deg(OPEN_ANGLE) * ease(open);
      lidPivot.position.y = R * 0.04 * lift;
      const showInside = open > 0.002;
      inside.visible = lidInside.visible = showInside;
      if (showInside) {
        pageM.opacity = sstep(0.2, 0.6, open);
        spill.material.opacity = 0.55 * sstep(0, 0.5, open);
        world.update(u, dt, reduced, open);
      }
      seamM.opacity = Math.min(1, focus * 0.9 + lift * 0.4) * (1 - sstep(0.7, 1, open) * 0.5);
      atmo.uniforms.uStr.value = (0.85 + focus * 0.3) * (1 - 0.75 * lift);
      if (atmoB) atmoB.uniforms.uStr.value = 0.5 * (1 - 0.8 * lift);
      halo.material.opacity = (0.14 + focus * 0.1) * (1 - 0.4 * lift);
    },
  };
}

/** Objects carried round a planet on a (tilted) orbit. */
function orbiter(items, { radius, tilt = [0, 0], speed = 0.1, yJitter = 0 }) {
  const pivot = new THREE.Group();
  pivot.rotation.set(deg(tilt[0]), 0, deg(tilt[1]));
  const list = items.map((obj, i) => {
    pivot.add(obj);
    return { obj, a: (i / items.length) * TAU, r: radius * (1 + (i % 2) * 0.07), y: (rnd() - 0.5) * yJitter, spin: 0.4 + rnd() * 0.6, ph: rnd() * TAU };
  });
  return {
    pivot,
    update(u, dt, reduced, open = 0) {
      const k = 1 - 0.6 * sstep(0, 0.5, open);
      for (const o of list) {
        if (o.s0 === undefined) o.s0 = o.obj.scale.x;
        o.obj.scale.setScalar(o.s0 * k);
        const a = o.a + (reduced ? 0 : u * speed);
        o.obj.position.set(Math.cos(a) * o.r, o.y + Math.sin(u * 0.8 + o.ph) * 0.12, Math.sin(a) * o.r);
        if (!reduced) { o.obj.rotation.y += dt * o.spin; o.obj.rotation.x = Math.sin(u * 0.5 + o.ph) * 0.35; }
      }
    },
  };
}
const orbitLine = (r, color, op = 0.35, w = 0.012) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 180), additive(color, op));
  m.rotation.x = Math.PI / 2;
  return m;
};

// ---------------------------------------------------------------- Planet 1: Primary (Classes 1–5)
function primary(def, ctx) {
  const P = basePlanet(def, { type: 2, a: col('#0a3a86'), b: col('#1784c4'), c: col('#d9b066'), seed: 6, haze: 0.06, hazeColor: col('#0c2a5a') }, C.cyan, { ...ctx, atmo2: C.gold }, 0, { deep: '#0b2c6e', mid: '#1f8fd8', line: '#ffe3a0' });
  const glassM = glass('#a9ecff', C.cyan, 0.6), goldM = gold('#ffcf7a'), goldGlow = glowMat(C.gold, 1.6);
  const items = ['book', 'star', 'pencil', 'book', 'star', 'bulb', 'star', 'book'].map((k) => {
    const s = buildSymbol(k, k === 'star' ? goldM : glassM, goldGlow);
    s.scale.setScalar(k === 'star' ? 2.4 : 2.0);
    s.add(glowSprite(ctx.glowTex, k === 'star' ? C.gold : C.cyan, 0.9, 0.35));
    return s;
  });
  const orb = orbiter(items, { radius: def.R * 1.75, tilt: [16, -12], speed: 0.12, yJitter: 0.6 });
  orb.pivot.add(orbitLine(def.R * 1.75, C.gold, 0.32));
  P.g.add(orb.pivot);
  // twinkling golden stars close to the planet
  const twinkles = [];
  for (let i = 0; i < 16; i++) {
    const s = glowSprite(ctx.glowTex, i % 3 ? C.gold : C.white, 0.3 + rnd() * 0.45, 0.6);
    const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(def.R * (1.35 + rnd() * 1.2));
    s.position.copy(d);
    P.g.add(s);
    twinkles.push({ s, ph: rnd() * TAU, sp: 1 + rnd() * 2 });
  }
  return {
    group: P.g,
    update(u, dt, reduced, focus, open) {
      P.update(u, dt, reduced, focus, open, 0.04);
      orb.update(u, dt, reduced, open);
      for (const t of twinkles) t.s.material.opacity = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(u * t.sp + t.ph));
    },
  };
}

// ---------------------------------------------------------------- Planet 2: Middle (Classes 6–8)
function middle(def, ctx) {
  const R = def.R;
  const P = basePlanet(def, { type: 0, a: col('#0a2f7a'), b: col('#1b74d8'), c: col('#8af0ff'), seed: 11, bands: 13 }, C.cyan, ctx, 1, { deep: '#05173f', mid: '#1466c8', line: '#8af0ff' });
  const extras = []; // decorations round the outside: they step back while the planet is open
  const f = viewFrame(def);
  // holographic atom
  const atom = new THREE.Group();
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), glowMat(C.cyan, 2.2));
  nucleus.add(glowSprite(ctx.glowTex, C.cyan, 2.2, 0.5));
  atom.add(nucleus);
  const electrons = [];
  for (let i = 0; i < 3; i++) {
    const orbit = new THREE.Group();
    orbit.rotation.set(deg(70), deg(i * 60), 0);
    orbit.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.016, 6, 96), additive(C.cyan, 0.75)));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glowMat(C.white, 2.5));
    e.add(glowSprite(ctx.glowTex, C.sky, 0.6, 0.7));
    orbit.add(e);
    atom.add(orbit);
    electrons.push({ e, ph: i * 2.1 });
  }
  atom.position.copy(place(f, -R * 1.35, R * 1.0, R * 0.5));
  P.g.add(atom);
  extras.push(atom);
  // floating geometry: wireframe solids with a faint glass core
  const solids = [
    [new THREE.IcosahedronGeometry(0.75, 0), place(f, R * 1.3, R * 1.1, R * 0.5)],
    [new THREE.OctahedronGeometry(0.62, 0), place(f, R * 1.4, -R * 0.95, R * 0.6)],
    [new THREE.BoxGeometry(0.85, 0.85, 0.85), place(f, -R * 1.25, -R * 1.05, R * 0.7)],
  ].map(([geo, pos], i) => {
    const g = new THREE.Group();
    g.add(edgeLines(geo, i === 1 ? C.sky : C.cyan));
    const core = new THREE.Mesh(geo, glass('#7fdcff', C.cyan, 0.35));
    core.material.opacity = 0.22;
    core.scale.setScalar(0.96);
    g.add(core);
    g.position.copy(pos);
    P.g.add(g);
    extras.push(g);
    return { g, sp: 0.3 + i * 0.15 };
  });
  // maths and science hologram panels (illustrative)
  const panel = (draw, pos) => {
    const m = hologramMaterial(holoTex(draw), C.cyan);
    const mesh = facing(new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.44), m), f);
    mesh.position.copy(pos);
    P.g.add(mesh);
    extras.push(mesh);
    return m;
  };
  const ink = (g) => { g.strokeStyle = 'rgba(160,240,255,0.95)'; g.fillStyle = 'rgba(200,248,255,0.95)'; g.lineWidth = 5; };
  const holos = [
    panel((g, w, h) => {
      ink(g);
      g.font = '600 54px Inter, sans-serif'; g.fillText('y = mx + c', 34, 78);
      g.beginPath(); g.moveTo(40, h - 40); g.lineTo(w - 40, h - 40); g.moveTo(60, h - 20); g.lineTo(60, 110); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.moveTo(70, h - 60); g.lineTo(w - 70, 130); g.stroke();
    }, place(f, R * 1.75, R * 0.1, R * 0.15)),
    panel((g, w, h) => {
      ink(g);
      g.font = '600 54px Inter, sans-serif'; g.fillText('H₂O', 40, 80); g.fillText('πr²', 330, 80);
      const at = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
      at(150, 210, 42); at(80, 270, 24); at(220, 270, 24);
      g.beginPath(); g.moveTo(120, 240); g.lineTo(96, 258); g.moveTo(180, 240); g.lineTo(204, 258); g.stroke();
      at(390, 210, 70); g.beginPath(); g.moveTo(390, 210); g.lineTo(460, 210); g.stroke();
    }, place(f, -R * 1.7, -R * 0.1, R * 0.25)),
  ];
  return {
    group: P.g,
    update(u, dt, reduced, focus, open) {
      P.update(u, dt, reduced, focus, open, 0.03);
      const away = sstep(0, 0.5, open);
      for (const e of extras) { e.visible = away < 0.98; e.scale.setScalar(1 - 0.85 * away); }
      if (!reduced) {
        atom.rotation.y += dt * 0.35;
        for (const s of solids) { s.g.rotation.x += dt * s.sp; s.g.rotation.y += dt * s.sp * 0.7; }
      }
      electrons.forEach((o) => { const a = u * 1.6 + o.ph; o.e.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0); });
      for (const m of holos) { m.uniforms.uTime.value = u; m.uniforms.uI.value = (0.55 + focus * 0.4) * (1 - away); }
    },
  };
}

// ---------------------------------------------------------------- Planet 3: High School (Classes 9–10)
function high(def, ctx, worldPos) {
  const R = def.R;
  const P = basePlanet(def, { type: 0, a: col('#11164a'), b: col('#33289a'), c: col('#7f9cff'), seed: 17, bands: 15, haze: 0.1, hazeColor: col('#0b1030') }, col('#8f7bff'), ctx, 2, { deep: '#0a0b30', mid: '#3a2a9c', line: '#c3cbff' });
  // elegant rings
  const inner = 1.38, outer = 2.25;
  const geo = new THREE.RingGeometry(R * inner, R * outer, 180, 1);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - R * inner) / (R * (outer - inner)), 0);
  const ring = new THREE.Mesh(geo, ringMaterial({ a: col('#4a5cc8'), b: col('#c3cbff'), sun: SUN_DIR, planetPos: worldPos, planetR: R }));
  ring.rotation.set(deg(74), 0, deg(-16));
  P.g.add(ring);
  const fine = new THREE.Group();
  fine.rotation.set(deg(74), 0, deg(-16));
  const l1 = orbitLine(R * 2.55, C.cyan, 0.4, 0.01); l1.rotation.x = 0;
  const l2 = orbitLine(R * 2.75, col('#8f7bff'), 0.3, 0.008); l2.rotation.x = 0;
  fine.add(l1, l2);
  P.g.add(fine);
  // exam and technology symbols
  const navyM = new THREE.MeshPhysicalMaterial({ color: '#3a4c9a', metalness: 0.6, roughness: 0.32, emissive: '#1a2a6a', emissiveIntensity: 0.5, clearcoat: 0.6 }), goldM = gold('#ffcf7a'), silverM = new THREE.MeshPhysicalMaterial({ color: '#d7e6f5', metalness: 0.65, roughness: 0.25, emissive: '#3a5a8a', emissiveIntensity: 0.35, clearcoat: 0.6 });
  const cap = buildSymbol('cap', navyM, glowMat(C.gold, 1.6));
  const medal = new THREE.Group();
  medal.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 40), goldM));
  medal.add(new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), glowMat(C.gold, 1.2)));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.02), glowMat(col('#8f7bff'), 1.4));
  tab.position.set(-0.1, 0.36, 0); tab.rotation.z = 0.35;
  const tab2 = tab.clone(); tab2.position.x = 0.1; tab2.rotation.z = -0.35;
  medal.add(tab, tab2);
  const chip = new THREE.Group();
  chip.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), navyM));
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), glowMat(C.cyan, 2));
  chip.add(core);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.14), goldM);
    pin.position.set(-0.21 + i * 0.14, 0, s * 0.36);
    chip.add(pin);
    const pin2 = pin.clone(); pin2.rotation.y = Math.PI / 2; pin2.position.set(s * 0.36, 0, -0.21 + i * 0.14);
    chip.add(pin2);
  }
  const watch = new THREE.Group();
  watch.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 40), silverM));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), glowMat(col('#2a7bff'), 0.9));
  watch.add(face);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), glowMat(C.white, 2));
  hand.position.set(0, 0.08, 0.01);
  watch.add(hand);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), silverM);
  knob.position.y = 0.36;
  watch.add(knob);
  const book = buildSymbol('book', glass('#9fb0ff', col('#7b5cff'), 0.6), glowMat(C.gold, 1.4));
  const items = [cap, medal, chip, watch, book];
  items.forEach((s, i) => { s.scale.setScalar(i === 0 ? 2.4 : 2.0); s.add(glowSprite(ctx.glowTex, i % 2 ? C.gold : col('#8f7bff'), 0.9, 0.3)); });
  const orb = orbiter(items, { radius: R * 1.95, tilt: [-14, 10], speed: 0.09, yJitter: 0.6 });
  P.g.add(orb.pivot);
  return {
    group: P.g,
    update(u, dt, reduced, focus, open) {
      P.update(u, dt, reduced, focus, open, 0.025);
      if (!reduced) fine.rotation.y += dt * 0.05;
      const away = sstep(0, 0.5, open);
      ring.material.uniforms.uOp.value = 1 - 0.85 * away;
      ring.scale.setScalar(1 + 0.25 * away);
      fine.scale.setScalar(1 + 0.25 * away);
      fine.visible = away < 0.95;
      hand.rotation.z = -u * 1.4; hand.position.set(Math.sin(u * 1.4) * 0.08, Math.cos(u * 1.4) * 0.08, 0.01);
      orb.update(u, dt, reduced, open);
    },
  };
}

// ---------------------------------------------------------------- Planet 4: Higher Secondary (Classes 11–12)
function higher(def, ctx) {
  const R = def.R;
  const P = basePlanet(def, { type: 0, a: col('#0b2a6e'), b: col('#1f5fc8'), c: col('#f3c770'), seed: 23, bands: 11 }, C.gold, { ...ctx, atmo2: C.sky }, 3, { deep: '#071a4a', mid: '#1f5fc8', line: '#ffd88a' });
  // golden energy rings
  const rings = [[1.5, 0.035, 0.75, 80, 12], [1.78, 0.018, 0.55, 66, -20], [2.05, 0.012, 0.42, 88, 30]].map(([r, w, op, tx, tz], i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(deg(tx), 0, deg(tz));
    const m = new THREE.Mesh(new THREE.TorusGeometry(R * r, w, 8, 200), additive(i === 1 ? C.amber || C.gold : C.gold, op));
    pivot.add(m);
    P.g.add(pivot);
    return { pivot, m, op, sp: 0.12 + i * 0.07 };
  });
  // a crown of gold spires with glowing tips, floating round the planet
  const crown = new THREE.Group();
  crown.rotation.set(deg(12), 0, deg(-8));
  const goldM = gold();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const spire = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.14, 1.1, 4), goldM);
    spire.add(body);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), glowMat(C.gold, 2.4));
    tip.position.y = 0.66;
    tip.add(glowSprite(ctx.glowTex, C.gold, 0.9, 0.7));
    spire.add(tip);
    spire.position.set(Math.cos(a) * R * 1.32, 0, Math.sin(a) * R * 1.32);
    spire.lookAt(spire.position.clone().multiplyScalar(2));
    spire.rotateX(Math.PI / 2); // point outwards
    crown.add(spire);
  }
  P.g.add(crown);
  // stream symbols: science (flask), commerce (rising bars), humanities (globe), and a book
  const glassM = glass('#bfefff', C.cyan, 0.4);
  const flask = new THREE.Group();
  flask.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), glassM));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 12), glassM);
  neck.position.y = 0.36;
  flask.add(neck);
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), glowMat(C.cyan, 1.8));
  liquid.position.y = -0.05;
  flask.add(liquid);
  const bars = new THREE.Group();
  [0.25, 0.45, 0.7].forEach((h, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.14), i === 2 ? glowMat(C.gold, 1.6) : goldM);
    b.position.set(-0.2 + i * 0.2, h / 2 - 0.3, 0);
    bars.add(b);
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.2), gold('#e8eef8'));
  base.position.y = -0.32;
  bars.add(base);
  const globeS = new THREE.Group();
  globeS.add(edgeLines(new THREE.IcosahedronGeometry(0.3, 1), C.sky, 0.8));
  const gr = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 6, 48), goldM);
  gr.rotation.x = deg(70);
  globeS.add(gr);
  const book = buildSymbol('book', new THREE.MeshPhysicalMaterial({ color: '#3a68d0', metalness: 0.5, roughness: 0.3, emissive: '#16357a', emissiveIntensity: 0.5 }), glowMat(C.gold, 1.4));
  const items = [flask, bars, globeS, book];
  items.forEach((s) => { s.scale.setScalar(1.9); s.add(glowSprite(ctx.glowTex, C.gold, 0.9, 0.3)); });
  const orb = orbiter(items, { radius: R * 2.35, tilt: [10, 14], speed: 0.08, yJitter: 0.9 });
  P.g.add(orb.pivot);
  return {
    group: P.g,
    update(u, dt, reduced, focus, open) {
      P.update(u, dt, reduced, focus, open, 0.03);
      if (!reduced) {
        crown.rotation.y += dt * 0.08;
        for (const r of rings) r.m.rotation.z += dt * r.sp;
      }
      const away = sstep(0, 0.5, open);
      for (const r of rings) r.m.material.opacity = r.op * (0.75 + 0.25 * Math.sin(u * 1.3 + r.sp * 20)) * (0.8 + focus * 0.3) * (1 - 0.85 * away);
      crown.scale.setScalar(1 + 0.45 * away);
      orb.update(u, dt, reduced, open);
    },
  };
}

// ---------------------------------------------------------------- the realm
export function buildRealm({ glowTex, q }) {
  const group = new THREE.Group();
  group.name = 'learning-realm';
  group.position.fromArray(REALM.origin);
  const origin = group.position.clone();
  const prMats = [];
  const centre = new THREE.Vector3(3, 0, -28);

  // the realm side of the Student gateway: same design, facing into the realm (-Z)
  const gate = buildStudentGateway({ glowTex, q });
  gate.group.rotation.y = Math.PI;
  group.add(gate.group);
  prMats.push(...gate.prMats);

  // stars and dust of the realm
  const stars = (n, rMin, rMax, size, attenuate, palette) => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), sz = new Float32Array(n), sd = new Float32Array(n);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(rnd() - 0.5, (rnd() - 0.5) * 0.8, rnd() - 0.5).normalize().multiplyScalar(rMin + rnd() * (rMax - rMin)).add(centre);
      pos.set([v.x, v.y, v.z], i * 3);
      const c = palette[Math.floor(rnd() * palette.length)];
      cl.set([c.r, c.g, c.b], i * 3);
      sz[i] = 0.5 + rnd() * rnd() * 1.6;
      sd[i] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(cl, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const m = starMaterial({ size, attenuate, twinkle: 0.5 });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    group.add(pts);
    prMats.push(m);
    return m;
  };
  const nStars = q.tier === 'low' ? 700 : q.tier === 'medium' ? 1300 : 2000;
  const white = col('#e6eeff'), cyan = col('#9fe9ff'), gold = col('#ffd89a'), violet = col('#b9a8ff');
  const starMats = [
    stars(nStars, 85, 170, 2.0, false, [white, white, white, cyan, gold, violet]),
    stars(Math.round(nStars * 0.22), 10, 48, 1.3, true, [cyan, gold, white]),
  ];

  // nebula clouds behind the planets
  const cloudDefs = [['#1b3a8a', '#3FD8FF', 0.32], ['#2a1f7a', '#7B5CFF', 0.34], ['#123a6a', '#5AB0FF', 0.3], ['#3a2a10', '#FFC266', 0.18], ['#1a1460', '#8f7bff', 0.3], ['#0f2f5a', '#3FD8FF', 0.24]];
  const clouds = cloudDefs.slice(0, q.tier === 'low' ? 4 : 6).map(([a, b, op], i) => {
    const m = cloudMaterial({ a: col(a), b: col(b), seed: 11 + i * 4.3, opacity: op });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    const ang = (i / cloudDefs.length) * TAU + 0.4;
    mesh.position.set(centre.x + Math.cos(ang) * 88, centre.y + (rnd() - 0.5) * 40, centre.z + Math.sin(ang) * 88);
    mesh.scale.setScalar(70 + rnd() * 30);
    mesh.frustumCulled = false;
    group.add(mesh);
    return m;
  });

  // the four learning planets
  const ctx = { glowTex };
  const builders = [primary, middle, high, higher];
  const planets = REALM.planets.map((def, i) => {
    const world = new THREE.Vector3(...def.pos).add(origin);
    const p = builders[i](def, ctx, world);
    group.add(p.group);
    return p;
  });

  // a glowing route: gateway -> four planets -> back to the gateway
  const loop = [new THREE.Vector3(0, -1.2, -2.5)];
  REALM.planets.forEach((def) => {
    const pp = new THREE.Vector3(...def.pos);
    const toC = centre.clone().sub(pp).setY(0).normalize();
    loop.push(pp.clone().addScaledVector(toC, def.R * 1.9).add(new THREE.Vector3(0, -def.R * 0.7, 0)));
  });
  const curve = new THREE.CatmullRomCurve3(loop, true, 'centripetal');
  const routeMats = [pulseMat(C.cyan, 0.045, 0, 0.12, 26), pulseMat(C.gold, 0.045, 0.5, 0.0, 30)];
  routeMats.forEach((m) => (m.uniforms.uNear.value.set(2, 9)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.03, 6, true), routeMats[0]));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 0.014, 5, true), routeMats[1]));
  // beacons along the route
  for (let i = 0; i < 24; i++) {
    const s = glowSprite(glowTex, i % 4 ? C.cyan : C.gold, 0.35, 0.5);
    s.position.copy(curve.getPoint(i / 24));
    group.add(s);
  }

  return {
    group,
    gate,
    prMats,
    update(u, dt, reduced, focus, open = [0, 0, 0, 0]) {
      gate.update(u, dt, { reveal: 1, hi: 0.45, active: 1, reduced });
      for (const m of starMats) m.uniforms.uTime.value = u;
      for (const m of clouds) m.uniforms.uTime.value = u;
      for (const m of routeMats) m.uniforms.uTime.value = u;
      planets.forEach((p, i) => p.update(u, dt, reduced, focus[i] || 0, open[i] || 0));
    },
  };
}
