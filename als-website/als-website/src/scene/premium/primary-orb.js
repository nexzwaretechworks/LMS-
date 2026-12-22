/**
 * World 1 - Primary (Classes 1-5): the Playful Planet.
 *
 * Built like the other three premium worlds (unit scale inside W, the shared energy waves, halo,
 * key light and framing), so it reads as another planet in the same universe.
 *
 * Closed: a glossy, colourful planet - royal blue and violet with soft candy-coloured bands and a
 *         fine gold lattice of letters and numbers - wrapped by two gold orbital rings with
 *         rainbow inlays, carrying floating ABC and 123 blocks, inside a soft atmosphere.
 * Opening: the planet stops turning and levels; a golden seam lights along its equator; the upper
 *         half lifts away and tips back to show the sky inside it, while the lower half sinks and
 *         grows; between them the golden waves flow, and the miniature primary school campus rises
 *         on the lower half's cut face. The rings level out and become a slow carousel of blocks
 *         circling the campus.
 *
 * update(u, dt, reduced, focus, open)
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowSprite } from '../fx.js';
import { TAU, canvas, tex, rr, metal, rng } from './kit.js';
import { worldRig, energyWaves, holoMaterial, glowMat, motes, openEase, ease, sstep, lerp, col } from './fxkit.js';
import { buildPrimaryCampus } from './primary-campus.js';

const ROUND = (wt, px) => `${wt} ${px}px "Fredoka", "Lexend", "Segoe UI", Arial, sans-serif`;
const PLAY = ['#ff7ab8', '#ffd24a', '#4fe0c8', '#6fb8ff', '#b48cff', '#ff9f5a'];

// partial spheres get whole-sphere UVs, so one equirectangular map wraps both halves seamlessly
function sphereUV(geo, r) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, 1 - Math.acos(THREE.MathUtils.clamp(p.getY(i) / r, -1, 1)) / Math.PI);
  return geo;
}

// ---------------------------------------------------------------- textures
function surfaceMaps(hi) {
  const W = hi ? 2048 : 1024, H = W / 2, k = W / 2048;
  const r = rng(77);
  const marks = []; // gold letters and numbers, shared by the colour and glow maps
  const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789';
  for (let i = 0; i < 150; i++) marks.push({ ch: GL[Math.floor(r() * GL.length)], x: r() * W, y: H * (0.16 + r() * 0.68), s: (16 + r() * 16) * k, a: r() * 0.6 - 0.3 });
  const drawMarks = (g, alpha) => {
    g.save();
    g.strokeStyle = `rgba(255,214,120,${alpha * 0.55})`; g.lineWidth = 2.2 * k; g.setLineDash([3 * k, 9 * k]);
    for (const lat of [0.5, 0.36, 0.64]) { g.beginPath(); g.moveTo(0, H * lat); g.lineTo(W, H * lat); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = `rgba(255,214,120,${alpha})`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const m of marks) { g.save(); g.translate(m.x, m.y); g.rotate(m.a); g.font = ROUND('700', m.s); g.fillText(m.ch, 0, 0); g.restore(); }
    // little stars
    for (let i = 0; i < 90; i++) { const x = (i * 211.7) % W, y = H * (0.12 + ((i * 0.377) % 0.76)); g.beginPath(); g.arc(x, y, (1.5 + (i % 3)) * k, 0, TAU); g.fill(); }
    g.restore();
  };
  const colour = canvas(W, H, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3b2c9e'); bg.addColorStop(0.3, '#2348c4'); bg.addColorStop(0.5, '#1f5ad8'); bg.addColorStop(0.7, '#2348c4'); bg.addColorStop(1, '#33278f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // soft candy bands that wave round the planet
    g.filter = `blur(${10 * k}px)`;
    for (let i = 0; i < 11; i++) {
      const y0 = H * (0.12 + i * 0.075), amp = H * (0.015 + r() * 0.03), th = H * (0.02 + r() * 0.035), ph = r() * TAU, n = 2 + Math.floor(r() * 3);
      g.fillStyle = PLAY[i % PLAY.length]; g.globalAlpha = 0.62 + r() * 0.25;
      g.beginPath();
      for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 + Math.sin((x / W) * TAU * n + ph) * amp);
      for (let x = W; x >= 0; x -= 16) g.lineTo(x, y0 + th + Math.sin((x / W) * TAU * n + ph + 0.6) * amp);
      g.closePath(); g.fill();
    }
    // a few soft swirls
    for (let i = 0; i < 7; i++) { g.fillStyle = PLAY[(i + 2) % PLAY.length]; g.globalAlpha = 0.28; g.beginPath(); g.ellipse(r() * W, H * (0.25 + r() * 0.5), (40 + r() * 70) * k, (14 + r() * 18) * k, 0, 0, TAU); g.fill(); }
    g.globalAlpha = 0.55; g.fillStyle = '#1d3fae'; // a darker veil keeps the bands rich rather than pastel
    g.globalCompositeOperation = 'multiply'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    g.filter = 'none'; g.globalAlpha = 1;
    drawMarks(g, 0.55);
  });
  const glowC = canvas(W / 2, H / 2, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W / 2, H / 2);
    g.scale(0.5, 0.5);
    drawMarks(g, 0.9);
  });
  return { map: tex(colour, { aniso: 8 }), emissiveMap: tex(glowC) };
}
function skyMap() {
  return tex(canvas(512, 512, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 512);
    // v runs from the pole (top) to the equator (bottom) on the upper half's inside
    s.addColorStop(0, '#244aa8'); s.addColorStop(0.4, '#3f74d0'); s.addColorStop(0.8, '#9db6e6'); s.addColorStop(1, '#e8b7c4');
    g.fillStyle = s; g.fillRect(0, 0, 512, 512);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 9; i++) { const x = (i * 157) % 512, y = 300 + (i % 3) * 50; g.fillStyle = '#ffffff'; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x + j * 16, y - (j % 2) * 8, 16, 0, TAU); g.fill(); } }
    g.globalAlpha = 0.85; g.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) { g.beginPath(); g.arc((i * 97.3) % 512, (i * 41.7) % 220, (i % 4) * 0.6 + 0.6, 0, TAU); g.fill(); }
  }));
}
function blockFace(ch, bg) {
  return tex(canvas(256, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,0.22)'; rr(g, 18, 18, 220, 220, 34); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 8; rr(g, 18, 18, 220, 220, 34); g.stroke();
    g.font = ROUND('700', 170); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeText(ch, 128, 140);
    g.fillStyle = '#ffffff'; g.fillText(ch, 128, 140);
  }));
}

// a gold orbital ring with a rainbow inlay
function playRing(r, tube) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 16, 220), metal('#e2b04a', 0.2));
  band.scale.z = 1.8;
  band.castShadow = true;
  const inlayTex = tex(canvas(512, 4, (c) => { const gr = c.createLinearGradient(0, 0, 512, 0); PLAY.concat(PLAY[0]).forEach((p, i) => gr.addColorStop(i / PLAY.length, p)); c.fillStyle = gr; c.fillRect(0, 0, 512, 4); }));
  const inlayM = new THREE.MeshBasicMaterial({ map: inlayTex, color: col('#ffffff').multiplyScalar(1.15), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (const s of [1, -1]) { const inl = new THREE.Mesh(new THREE.TorusGeometry(r, tube * 0.3, 8, 220), inlayM); inl.position.z = s * tube * 1.6; g.add(inl); }
  g.add(band);
  return { g, inlayM };
}

// ---------------------------------------------------------------- the world
export function primaryOrb(def, rim, { glowTex, q }) {
  const R = def.R;
  const { g, rig } = worldRig(def);
  const W = new THREE.Group();
  W.scale.setScalar(R * 0.85);
  rig.add(W);
  const hi = q.tier !== 'low';
  const S = 0.86, T = 0.9; // planet radius, inner radius fraction (the shell's thickness)

  // ---- the planet: two halves
  const orb = new THREE.Group(); // closed-state turning and tilt
  W.add(orb);
  const maps = surfaceMaps(q.tier === 'high');
  const surfM = new THREE.MeshPhysicalMaterial({ map: maps.map, emissiveMap: maps.emissiveMap, emissive: '#ffcf7a', emissiveIntensity: 0.55, roughness: 0.42, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.9 });
  const skyM = new THREE.MeshBasicMaterial({ map: skyMap(), color: col('#ffffff').multiplyScalar(0.72), side: THREE.BackSide });
  const crustM = new THREE.MeshStandardMaterial({ color: '#1d1640', roughness: 0.9, side: THREE.BackSide });
  const capM = metal('#e2b04a', 0.26);
  const seamM = glowMat('#ffd27a', 1.8, 0);
  const seg = hi ? [160, 48] : [96, 28];
  const makeHalf = (up) => {
    const th0 = up ? 0 : Math.PI / 2;
    const h = new THREE.Group();
    const outer = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(S, seg[0], seg[1], 0, TAU, th0, Math.PI / 2), S), surfM);
    const inner = new THREE.Mesh(sphereUV(new THREE.SphereGeometry(S * T, seg[0] / 2, seg[1] / 2, 0, TAU, th0, Math.PI / 2), S * T), up ? skyM : crustM);
    const cap = new THREE.Mesh(new THREE.RingGeometry(S * T, S, seg[0], 1), capM);
    cap.rotation.x = up ? Math.PI / 2 : -Math.PI / 2;
    const seam = new THREE.Mesh(new THREE.TorusGeometry(S * 1.002, 0.008, 8, 220), seamM);
    seam.rotation.x = Math.PI / 2;
    outer.castShadow = true; outer.receiveShadow = true;
    h.add(outer, inner, cap, seam);
    orb.add(h);
    return h;
  };
  const upper = makeHalf(true), lower = makeHalf(false);
  // atmosphere
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(S * 1.06, 64, 32), holoMaterial('#8fd0ff', { fill: 0.0, rim: 3.2, scan: 0 }));
  orb.add(atmo);
  // the warm light in the seam
  const seamLight = new THREE.PointLight('#ffcf7a', 0, 3 * R, 2);
  W.add(seamLight);

  // ---- the school world on the lower half's cut face
  const world = buildPrimaryCampus({ q });
  const campus = new THREE.Group();
  world.group.scale.setScalar(S * T * 1.0);
  campus.add(world.group);
  lower.add(campus);

  // ---- orbital rings carrying ABC and 123 blocks
  const ringsG = new THREE.Group();
  W.add(ringsG);
  const RINGS = [
    { r: 1.16, tube: 0.016, tilt: [1.2, 0.0, 0.32], sp: 0.16, open: { r: 1.36, y: -0.06 } },
    { r: 1.3, tube: 0.011, tilt: [1.9, 0.4, -0.22], sp: -0.11, open: { r: 1.46, y: 0.0 } },
  ];
  const ringPhase = rng(991);
  const rings = RINGS.map((d) => {
    const pr = playRing(d.r, d.tube);
    const piv = new THREE.Group(); // orientation
    const turn = new THREE.Group(); // spin about the ring's own axis
    turn.add(pr.g); piv.add(turn); ringsG.add(piv);
    const baseAng = ringPhase() * TAU;
    return { ...d, piv, turn, ring: pr.g, inlayM: pr.inlayM, ang: baseAng, baseAng };
  });
  const BS = 0.095;
  const blockGeo = new RoundedBoxGeometry(BS, BS, BS, 3, BS * 0.14);
  const BLOCKS = [['A', '#e94b4b'], ['1', '#3fbf6a'], ['B', '#2f8de4'], ['2', '#9b6bff'], ['C', '#f5b021'], ['3', '#ff7a3d']];
  const blocks = BLOCKS.map(([ch, c], i) => {
    const m = new THREE.Mesh(blockGeo, new THREE.MeshPhysicalMaterial({ map: blockFace(ch, c), roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: c, emissiveIntensity: 0.12 }));
    m.castShadow = true;
    m.userData.a = (i / BLOCKS.length) * TAU;
    ringsG.add(m);
    return m;
  });

  // floating motes (colourful), inside once open
  const air = motes(hi ? 140 : 60, 1.3, 1.4, '#ffd27a', 1.1);
  air.pts.position.y = -0.2;
  W.add(air.pts);

  // ---- light
  const key = new THREE.DirectionalLight('#fff3e2', 1.6);
  key.position.set(-1.4 * R, 2.8 * R, 2.2 * R);
  key.castShadow = q.tier !== 'low';
  key.shadow.mapSize.set(q.tier === 'high' ? 4096 : 2048, q.tier === 'high' ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -1.6 * R, right: 1.6 * R, top: 1.6 * R, bottom: -1.6 * R, near: 0.4 * R, far: 7 * R });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012 * R; key.shadow.radius = 2;
  rig.add(key, key.target);
  const fill = new THREE.HemisphereLight('#d6ecff', '#3a2a5a', 0);
  g.add(fill);
  const halo = glowSprite(glowTex, col('#ffc36a'), R * 3.5, 0);
  g.add(halo);

  // ---- energy waves (gold and rose, flowing between the halves as they part)
  const waves = energyWaves(1, q, [
    { a: [1.38, 0.98, 0.04, -0.28], b: [0.15, 2, 0.4, 0.085], i: 0.38, tint: 'gold' },
    { a: [1.48, 1.04, 0.1, -0.22], b: [0.12, 3, 2.3, 0.06], i: 0.3, tint: 'rose' },
    { a: [1.58, 1.1, 0.0, -0.32], b: [0.09, 4, 4.4, 0.022], i: 0.5, tint: 'gold' },
  ], { grow: [0.05, 0.42] });
  W.add(waves.group);

  const prMats = [...waves.prMats, air.m];
  const OPEN_YAW = 0.8;
  let lastOpen = 0, surge = 0, ang = OPEN_YAW;
  const ctr = new THREE.Vector3();
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eul = new THREE.Euler(), bp = new THREE.Vector3();

  return {
    group: g, prMats,
    update(u, dt, reduced, focus, open) {
      const e = openEase(open);
      const t = reduced ? 0 : u;
      // closed: the planet turns slowly on a tilted axis; it levels and slows as it starts to open
      const level = sstep(0, 0.12, open);
      if (!reduced) ang += dt * 0.14 * (1 - level);
      orb.rotation.set(lerp(0.28, 0, level), lerp(ang, OPEN_YAW, level), lerp(-0.2, 0, level));
      orb.position.y = reduced ? 0 : Math.sin(u * 0.7) * 0.025 * (1 - level);
      orb.scale.setScalar(lerp(1.12, 1, sstep(0.05, 0.45, open)));
      // the split: the seam lights, then the halves part slowly; the lower half grows into the stage
      const kSeam = sstep(0.04, 0.2, open) * (1 - sstep(0.7, 0.95, open) * 0.7);
      const kSplit = ease(sstep(0.12, 0.62, open)), kGrow = ease(sstep(0.22, 0.72, open));
      upper.position.set(0, kSplit * 0.92, -kSplit * 0.34);
      upper.rotation.set(-0.62 * kSplit, 0, 0);
      upper.scale.setScalar(lerp(1, 0.62, kGrow));
      lower.position.set(0, -kSplit * 0.24, kSplit * 0.04);
      lower.scale.setScalar(lerp(1, 1.34, kGrow));
      seamM.opacity = kSeam;
      atmo.material.uniforms.uOp.value = 0.5 * (1 - sstep(0.05, 0.3, open)) * (0.6 + 0.4 * focus);
      seamLight.position.set(0, lerp(0, 0.3, kSplit), 0);
      seamLight.intensity = R * R * 0.35 * kSeam * (1 - kGrow);
      // the campus builds itself as the halves part
      campus.visible = open > 0.06;
      if (campus.visible) world.update(u, dt, reduced, sstep(0.15, 1, open));
      // rings: gyroscopic while closed; they level out and widen into a carousel round the campus
      const kLay = ease(sstep(0.2, 0.7, open));
      rings.forEach((rg, i) => {
        const settle = sstep(0, 0.12, open);
        if (!reduced) rg.ang += dt * rg.sp * (1 - settle);
        eul.set(rg.tilt[0], rg.tilt[1] + (reduced ? 0 : t * 0.05 * (i ? -1 : 1)), rg.tilt[2]); qA.setFromEuler(eul);
        eul.set(Math.PI / 2, 0, 0); qB.setFromEuler(eul);
        rg.piv.quaternion.slerpQuaternions(qA, qB, kLay);
        rg.piv.position.y = lerp(0, rg.open.y, kLay);
        const sc = lerp(1, rg.open.r / rg.r, kLay);
        rg.piv.scale.set(sc, sc, 1);
        const angleDelta = Math.atan2(Math.sin(rg.baseAng - rg.ang), Math.cos(rg.baseAng - rg.ang));
        rg.turn.rotation.z = rg.ang + angleDelta * settle;
        rg.inlayM.opacity = 0.85 * (1 - 0.35 * kLay);
      });
      blocks.forEach((b, i) => {
        // ride ring 0: its own frame, then the pivot's scale, tilt and height
        const rg = rings[0], a = b.userData.a + rg.ang;
        bp.set(Math.cos(a) * rg.r, Math.sin(a) * rg.r, 0).multiply(rg.piv.scale).applyQuaternion(rg.piv.quaternion);
        b.position.copy(bp).add(rg.piv.position);
        b.position.y += BS * 0.62 * kLay + (reduced ? 0 : Math.sin(u * 1.2 + i) * 0.015); // sits on the ring once level
        b.rotation.set(0, (reduced ? 0 : Math.sin(u * 0.6 + i) * 0.35) + (1 - kLay) * a * 0.3, 0);
      });
      air.m.uniforms.uT.value = t; air.m.uniforms.uOp.value = sstep(0.45, 0.85, open);
      fill.intensity = 0.45 * sstep(0.3, 0.7, open);
      key.intensity = 1.6 - 0.2 * e;
      surfM.emissiveIntensity = 0.55 + 0.25 * kSeam;
      // waves: they flow a little faster while the planet moves
      const sp = dt > 0 ? Math.abs(open - lastOpen) / dt : 0;
      lastOpen = open;
      surge += (Math.min(1, sp * 2.2) - surge) * Math.min(1, dt * 4);
      ctr.set(0, lerp(0, 0.22, e), 0);
      waves.update(u, reduced, Math.max(sstep(0.05, 0.6, focus), open), e, surge, ctr);
      halo.material.opacity = (0.05 + 0.06 * focus) * (1 - 0.4 * e);
    },
  };
}
