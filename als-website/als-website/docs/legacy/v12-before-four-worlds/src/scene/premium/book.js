/**
 * The Primary School storybook: one large hardcover book that opens from the centre.
 *
 * Closed: a royal-blue cloth-and-leather hardcover standing on its spine, gold-foil cover art,
 * gilded page edges, wrapped by flowing golden energy waves.
 *
 * Opening: the book parts at the spine - the upper half rises and tips back, the lower half opens
 * downwards towards the viewer. Loose pages peel away from the upper block and bend as they fall
 * across. Golden light pours out of the spine, then the miniature Primary School world rises out
 * of the lower page (the painted land fades into the paper at its edge), with alphabet and
 * number blocks on the page margins. The upper page carries the world's illustrated sky.
 *
 * Built in the planet's rig space (units of R; +Z towards the camera, +Y up), so it uses the same
 * framing and mascot flight as the premium planet. Returns the same interface:
 * { group, prMats, mascot, update(u, dt, reduced, focus, open), updateMascot(dt, m3) }.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { deg, glowSprite } from '../fx.js';
import { OPEN_TILT } from '../journey-timeline.js';
import { createSceneMascot } from './scene-mascot.js';
import { canvas, tex, normalTex, rr, TAU, rng } from './kit.js';

const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, v) => ease(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
const lerp = THREE.MathUtils.lerp;

export const PAPER = '#dccfb0'; // warm parchment (kept below the bloom threshold when lit)
const SERIF = (wt, px) => `${wt} ${px}px "Georgia", "Times New Roman", serif`;
const ROUND = (wt, px) => `${wt} ${px}px "Fredoka", "Lexend", "Segoe UI", Arial, sans-serif`;

// ---------------------------------------------------------------- textures
function grain(g, w, h, amt, seed = 1) {
  const r = rng(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}
/** Cover art in three passes: colour, foil mask (for roughness/metalness) and foil height. */
function coverArt(mode) {
  const W = 1280, H = 1000;
  return canvas(W, H, (g) => {
    if (mode === 'color') {
      const bg = g.createRadialGradient(W * 0.45, H * 0.4, 60, W / 2, H / 2, W * 0.75);
      bg.addColorStop(0, '#2353bf'); bg.addColorStop(0.6, '#173f9c'); bg.addColorStop(1, '#0c2766');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      grain(g, W, H, 22, 3);
    } else if (mode === 'mask') { g.fillStyle = 'rgb(0,150,0)'; g.fillRect(0, 0, W, H); }
    else { g.fillStyle = mode === 'height' ? 'rgb(110,110,110)' : '#000'; g.fillRect(0, 0, W, H); if (mode === 'height') grain(g, W, H, 40, 5); }
    let ink;
    if (mode === 'color') { ink = g.createLinearGradient(0, 0, W, H); ink.addColorStop(0, '#fbe6a2'); ink.addColorStop(0.35, '#d9a640'); ink.addColorStop(0.6, '#f6d784'); ink.addColorStop(1, '#b9822a'); }
    else ink = mode === 'mask' ? 'rgb(0,60,255)' : '#fff';
    g.fillStyle = ink; g.strokeStyle = ink;
    // double frame with corner flourishes
    g.lineWidth = 7; rr(g, 46, 46, W - 92, H - 92, 26); g.stroke();
    g.lineWidth = 3; rr(g, 70, 70, W - 140, H - 140, 18); g.stroke();
    for (const [cx, cy, sx, sy] of [[70, 70, 1, 1], [W - 70, 70, -1, 1], [70, H - 70, 1, -1], [W - 70, H - 70, -1, -1]]) {
      g.save(); g.translate(cx, cy); g.scale(sx, sy);
      g.lineWidth = 4;
      g.beginPath(); g.arc(34, 34, 22, Math.PI, Math.PI * 2.4); g.stroke();
      g.beginPath(); g.moveTo(10, 70); g.quadraticCurveTo(10, 10, 70, 10); g.stroke();
      g.beginPath(); g.arc(34, 34, 7, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(90, 18); g.quadraticCurveTo(130, 24, 150, 10); g.stroke();
      g.beginPath(); g.moveTo(18, 90); g.quadraticCurveTo(24, 130, 10, 150); g.stroke();
      g.restore();
    }
    // the ALS crest
    const cx = W / 2, cy = 330;
    g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, 128, 0, TAU); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 108, 0, TAU); g.stroke();
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.arc(cx + Math.cos(a) * 146, cy + Math.sin(a) * 146, i % 2 ? 3 : 5, 0, TAU); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = SERIF('bold', 112); g.fillText('ALS', cx, cy + 6);
    // star above the crest
    const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill(); };
    star(cx, cy - 175, 18); star(cx - 60, cy - 160, 9); star(cx + 60, cy - 160, 9);
    // title
    g.font = SERIF('bold', 150);
    if ('letterSpacing' in g) g.letterSpacing = '14px';
    g.fillText('PRIMARY', cx, 600);
    if ('letterSpacing' in g) g.letterSpacing = '8px';
    g.font = SERIF('normal', 54); g.fillText('Classes 1 – 5', cx, 712);
    g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 230, 712); g.lineTo(cx + s * 420, 712); g.stroke(); g.beginPath(); g.arc(cx + s * 430, 712, 6, 0, TAU); g.fill(); }
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.font = SERIF('normal', 34); g.fillText('ATHENA LEARNING SOLUTIONS', cx, 870);
  });
}
function backArt() {
  const W = 1280, H = 1000;
  return canvas(W, H, (g) => {
    const bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.75);
    bg.addColorStop(0, '#1d4aaf'); bg.addColorStop(1, '#0c2766');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    grain(g, W, H, 22, 9);
    g.strokeStyle = '#c99a3c'; g.lineWidth = 5; rr(g, 46, 46, W - 92, H - 92, 26); g.stroke();
  });
}
/** The upper page: the illustrated sky of the world. Canvas top = far from the spine. */
function skyPage() {
  const W = 1100, H = 840;
  const c = canvas(W, H, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5fb2ec'); sky.addColorStop(0.55, '#a9dcf7'); sky.addColorStop(0.85, '#e8f6fb'); sky.addColorStop(1, '#fff1d2');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const r = rng(41);
    // watercolour blooms
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H * 0.8, rad = 40 + r() * 140; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(70,140,220,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    // sun
    const sx = W * 0.8, sy = H * 0.24;
    const sg = g.createRadialGradient(sx, sy, 10, sx, sy, 190); sg.addColorStop(0, 'rgba(255,236,150,1)'); sg.addColorStop(0.35, 'rgba(255,210,90,0.65)'); sg.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = sg; g.fillRect(sx - 200, sy - 200, 400, 400);
    g.strokeStyle = 'rgba(255,196,64,0.8)'; g.lineWidth = 6; g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.beginPath(); g.moveTo(sx + Math.cos(a) * 78, sy + Math.sin(a) * 78); g.lineTo(sx + Math.cos(a) * 108, sy + Math.sin(a) * 108); g.stroke(); }
    g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(sx, sy, 62, 0, TAU); g.fill();
    // rainbow rising from behind the land
    const cols = ['#ff5d5d', '#ff9f43', '#ffd84a', '#5ed36a', '#4fb3ff', '#8f7bff'];
    g.globalAlpha = 0.55; g.lineWidth = 24;
    cols.forEach((cl, i) => { g.strokeStyle = cl; g.beginPath(); g.arc(W * 0.38, H * 1.02, 430 - i * 24, Math.PI, TAU); g.stroke(); });
    g.globalAlpha = 1;
    // puffy clouds
    const cloud = (x, y, s) => {
      g.fillStyle = 'rgba(120,160,210,0.25)';
      for (const [dx, dy, rad] of [[-60, 12, 40], [-20, -10, 52], [30, -18, 58], [80, 6, 42], [20, 20, 46]]) { g.beginPath(); g.arc(x + dx * s + 6, y + dy * s + 8, rad * s, 0, TAU); g.fill(); }
      g.fillStyle = '#ffffff';
      for (const [dx, dy, rad] of [[-60, 12, 40], [-20, -10, 52], [30, -18, 58], [80, 6, 42], [20, 20, 46]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, rad * s, 0, TAU); g.fill(); }
    };
    cloud(W * 0.2, H * 0.3, 1.1); cloud(W * 0.52, H * 0.18, 0.8); cloud(W * 0.62, H * 0.5, 0.9); cloud(W * 0.14, H * 0.62, 0.7);
    // birds
    g.strokeStyle = '#2f4f7a'; g.lineWidth = 4;
    for (const [x, y, s] of [[0.42, 0.36, 1], [0.46, 0.33, 0.8], [0.5, 0.38, 0.7]]) { g.beginPath(); g.moveTo(W * x - 16 * s, H * y); g.quadraticCurveTo(W * x - 6 * s, H * y - 12 * s, W * x, H * y); g.quadraticCurveTo(W * x + 6 * s, H * y - 12 * s, W * x + 16 * s, H * y); g.stroke(); }
    // title ribbon
    g.fillStyle = '#1f4fb3'; rr(g, W / 2 - 300, 62, 600, 84, 42); g.fill();
    g.strokeStyle = '#e6b955'; g.lineWidth = 5; rr(g, W / 2 - 300, 62, 600, 84, 42); g.stroke();
    g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = ROUND('600', 44);
    g.fillText('Welcome to ALS Primary', W / 2, 106);
    // gold frame and the gutter's shade (the spine is at the bottom of this page)
    g.strokeStyle = '#d4a443'; g.lineWidth = 6; rr(g, 22, 22, W - 44, H - 44, 18); g.stroke();
    g.lineWidth = 2; rr(g, 36, 36, W - 72, H - 72, 12); g.stroke();
    const gut = g.createLinearGradient(0, H, 0, H - 110); gut.addColorStop(0, 'rgba(90,60,30,0.45)'); gut.addColorStop(1, 'rgba(90,60,30,0)');
    g.fillStyle = gut; g.fillRect(0, H - 110, W, 110);
    grain(g, W, H, 14, 13);
  });
  return tex(c);
}
/** The lower page: paper with a gold border; the world covers its middle. Canvas top = the spine. */
function groundPage() {
  const W = 1100, H = 840;
  const c = canvas(W, H, (g) => {
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    const r = rng(77);
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(150,120,80,${0.04 + r() * 0.05})`; g.lineWidth = 1; const x = r() * W, y = r() * H, a = r() * TAU, l = 4 + r() * 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = '#d4a443'; g.lineWidth = 6; rr(g, 22, 22, W - 44, H - 44, 18); g.stroke();
    g.lineWidth = 2; rr(g, 36, 36, W - 72, H - 72, 12); g.stroke();
    // tiny printed stars and a caption on the margin nearest the reader
    g.fillStyle = '#d9a640';
    for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; const x = W / 2 + side * (420 + r() * 90), y = 80 + r() * (H - 160); g.beginPath(); g.arc(x, y, 2 + r() * 3, 0, TAU); g.fill(); }
    g.fillStyle = '#7a5a2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = SERIF('italic', 30);
    g.fillText('Learning through play · Classes 1 – 5', W / 2, H - 64);
    const gut = g.createLinearGradient(0, 0, 0, 110); gut.addColorStop(0, 'rgba(90,60,30,0.45)'); gut.addColorStop(1, 'rgba(90,60,30,0)');
    g.fillStyle = gut; g.fillRect(0, 0, W, 110);
    grain(g, W, H, 10, 21);
  });
  return tex(c);
}
function paperNormal() {
  const c = canvas(256, 256, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); grain(g, 256, 256, 30, 8); });
  return normalTex(c, 1.2, [6, 6]);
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

// ---------------------------------------------------------------- golden energy waves
// A ribbon is a closed wave around the book: an ellipse whose height rolls in waves that travel
// round it, twisting as it flows. Its shape is computed on the GPU so it breathes with the opening.
const WAVE_GLSL = /* glsl */`
  uniform vec4 uA; // rx, rz, y0, tilt
  uniform vec4 uB; // amp, waves, phase, width
  uniform vec3 uC; // centre
  uniform float uT, uOpen;
  vec3 wavePos(float th, float side, out vec3 across) {
    float rx = uA.x * (1.0 + 0.08 * uOpen), rz = uA.y * (1.0 + 1.25 * uOpen);
    float y = uA.z + uA.w * (1.0 + 0.4 * uOpen) * cos(th) + uB.x * (0.7 + 0.5 * uOpen) * sin(uB.y * th + uB.z + uT * 0.45);
    vec3 p = uC + vec3(rx * sin(th), y, rz * cos(th));
    vec3 radial = normalize(vec3(sin(th), 0.0, cos(th)));
    float tw = 0.9 + 0.6 * sin(2.0 * th + uB.z + uT * 0.3);
    across = normalize(vec3(0.0, cos(tw), 0.0) + radial * sin(tw));
    return p + across * side * uB.w * 0.5 * (0.75 + 0.25 * sin(3.0 * th + uB.z));
  }
`;
function waveMaterial(halo) {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uOpen: { value: 0 }, uOp: { value: 0 }, uI: { value: 1 }, uSurge: { value: 0 }, uHalo: { value: halo ? 1 : 0 } },
    vertexShader: WAVE_GLSL + /* glsl */`
      attribute vec2 aUV;
      varying vec2 vUV;
      void main() {
        vUV = aUV;
        vec3 ac;
        vec3 p = wavePos(aUV.x * 6.2831853, aUV.y, ac);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp, uI, uSurge, uHalo;
      varying vec2 vUV;
      void main() {
        float s = vUV.x, v = vUV.y, av = abs(v);
        float sp = 1.0 + 2.5 * uSurge;
        float f1 = 0.5 + 0.5 * sin(s * 6.2832 * 7.0 - uT * 2.0 * sp + v * 1.5);
        float f2 = 0.5 + 0.5 * sin(s * 6.2832 * 19.0 - uT * 3.6 * sp);
        float f3 = 0.5 + 0.5 * sin(s * 6.2832 * 2.0 - uT * 0.8 * sp);
        float streak = pow(f1, 4.0) * 0.8 + pow(f2, 8.0) * 0.7 + f3 * 0.4;
        vec3 amber = vec3(1.0, 0.45, 0.07), gold = vec3(1.0, 0.72, 0.24), white = vec3(1.0, 0.88, 0.6);
        float a; vec3 c;
        if (uHalo > 0.5) { a = exp(-av * av * 3.0) * (0.3 + 0.45 * f3); c = mix(amber, gold, 0.45); }
        else {
          float core = exp(-pow(v * 3.4, 2.0));
          float body = smoothstep(1.0, 0.4, av);
          float fil = exp(-pow((av - 0.62) * 14.0, 2.0)) * (0.4 + 0.6 * pow(f2, 2.0));
          a = body * (0.3 + 0.5 * streak) + core * (0.7 + 0.6 * streak) + fil * 0.7;
          c = mix(amber, gold, body) * (0.75 + streak * 0.6) + white * core * (0.25 + 0.5 * streak);
        }
        // the band thins towards its far side so it reads as one flowing loop
        a *= uOp;
        gl_FragColor = vec4(c * uI * (1.0 + uSurge * 0.7) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
function waveGeometry(seg = 600) {
  const uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { uv.push(i / seg, -1, i / seg, 1); if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((seg + 1) * 6), 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function waveSparks(n, pr) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([Math.random(), (Math.random() - 0.5) * 2, Math.random(), 0.5 + Math.random()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uOpen: { value: 0 }, uOp: { value: 0 }, uSurge: { value: 0 }, uPR: { value: pr } },
    vertexShader: WAVE_GLSL + /* glsl */`
      uniform float uSurge, uPR;
      attribute vec4 aP;
      varying float vA;
      void main() {
        float s = fract(aP.x + uT * (0.015 + 0.035 * uSurge) * aP.w);
        vec3 ac;
        vec3 p = wavePos(s * 6.2831853, aP.y * 1.6, ac);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = 0.5 + 0.5 * sin(uT * 6.0 + aP.z * 40.0);
        gl_PointSize = (1.4 + 2.4 * aP.z) * uPR * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOp;
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = exp(-dot(c, c) * 18.0) * uOp * (0.4 + 0.6 * vA);
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.42) * 1.5 * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return { pts, m };
}

// ---------------------------------------------------------------- light from the spine
function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uT, uOp; varying vec2 vUv;
      void main() {
        float x = vUv.x, y = vUv.y;
        float rays = 0.55 + 0.45 * sin(x * 38.0 + sin(x * 11.0 + uT * 0.7) * 2.0 + uT * 0.4) * sin(x * 17.0 - uT * 0.5);
        float fall = pow(1.0 - y, 2.2);
        float ends = smoothstep(0.0, 0.18, x) * smoothstep(1.0, 0.82, x);
        float a = fall * ends * (0.35 + 0.65 * rays) * uOp;
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.32) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
function motes(n, pr) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([Math.random() - 0.5, Math.random(), Math.random(), (Math.random() - 0.5)], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 0 }, uW: { value: 1 }, uH: { value: 1 }, uPR: { value: pr } },
    vertexShader: /* glsl */`
      uniform float uT, uW, uH, uPR; attribute vec4 aP; varying float vA;
      void main() {
        float s = fract(aP.y + uT * (0.05 + 0.06 * aP.z));
        vec3 p = vec3(aP.x * uW, s * uH, aP.w * uH * 0.25 * s + sin(uT + aP.z * 20.0) * 0.04 * uH * s);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = sin(s * 3.14159);
        gl_PointSize = (1.2 + 2.2 * aP.z) * uPR * (14.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOp; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 16.0) * uOp * vA; gl_FragColor = vec4(vec3(1.0, 0.82, 0.45) * 1.4 * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return { pts, m };
}

// ---------------------------------------------------------------- the book
export function premiumBook(def, rim, { glowTex, q }, buildWorld) {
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

  // dimensions (R units): along the spine (x), page depth from the spine (leaf y), thicknesses (leaf z)
  const BW = 2.1 * R, PW = 1.62 * R, PT = 0.1 * R, CT = 0.035 * R, OV = 0.035 * R, G0 = 0.02 * R, G1 = 0.2 * R, GD = 0.045 * R;
  const RS = PT + CT; // spine radius
  const WS = 0.74 * R; // the world's scale (built for radius 1)
  const WY = 0.88 * R; // the world's centre on the lower page, from the spine
  const gutter = (y) => GD * Math.pow(1 - THREE.MathUtils.smoothstep(y, G0, G1), 2);

  // materials
  const hiTier = q.tier !== 'low';
  const leatherN = normalTex(canvas(512, 512, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512); grain(c, 512, 512, 70, 4); }), 1.6, [3, 3]);
  const leatherM = new THREE.MeshPhysicalMaterial({ color: '#173f9c', roughness: 0.55, metalness: 0, normalMap: leatherN, sheen: 0.4, sheenColor: new THREE.Color('#5b86ff'), clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const foilMask = coverArt('mask'), foilGlow = coverArt('foil');
  const frontM = new THREE.MeshPhysicalMaterial({
    map: tex(coverArt('color')), roughness: 1, metalness: 1, roughnessMap: tex(foilMask, { srgb: false }), metalnessMap: tex(foilMask, { srgb: false }),
    normalMap: normalTex(coverArt('height'), 2.2), emissive: '#ffc766', emissiveMap: tex(foilGlow), emissiveIntensity: 0.12, envMapIntensity: 1.3, clearcoat: 0.2, clearcoatRoughness: 0.4,
  });
  const backM = new THREE.MeshStandardMaterial({ map: tex(backArt()), roughness: 0.6, normalMap: leatherN });
  const giltM = new THREE.MeshPhysicalMaterial({ color: '#e7b24c', metalness: 1, roughness: 0.32, envMapIntensity: 1.4, emissive: '#3a2406', emissiveIntensity: 0.35 });
  const pageN = paperNormal();
  const paperEdgeM = new THREE.MeshStandardMaterial({ color: '#d8ccb0', roughness: 0.92, normalMap: pageN });
  const skyM = new THREE.MeshStandardMaterial({ map: skyPage(), color: '#d2d2d2', roughness: 0.85, normalMap: pageN });
  const groundM = new THREE.MeshStandardMaterial({ map: groundPage(), roughness: 0.88, normalMap: pageN });

  // one half of the book: s = +1 the lower half (its outside is +z, the front cover), -1 the upper
  const pageBlockGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(G0, gutter(G0));
    for (let i = 1; i <= 16; i++) { const y = G0 + (G1 - G0) * i / 16; sh.lineTo(y, gutter(y)); }
    sh.lineTo(PW, 0); sh.lineTo(PW, PT); sh.lineTo(G0, PT); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: BW, bevelEnabled: true, bevelThickness: 0.0015 * R, bevelSize: 0.0015 * R, bevelSegments: 2, curveSegments: 4 });
    // shape (x = leaf y, y = leaf z), extruded along z = leaf x
    geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -BW / 2, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    return geo;
  })();
  const printGeo = (s) => {
    const geo = new THREE.PlaneGeometry(BW * 0.992, PW - G0, 1, 40);
    geo.translate(0, G0 + (PW - G0) / 2, 0);
    if (s > 0) {
      geo.rotateY(Math.PI);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i));
    }
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, s * (gutter(p.getY(i)) - 0.004 * R));
    geo.computeVertexNormals();
    return geo;
  };
  const coverGeo = new RoundedBoxGeometry(BW + OV * 2, PW + OV, CT, 3, CT * 0.45);
  const half = (s) => {
    const leaf = new THREE.Group();
    const block = new THREE.Mesh(pageBlockGeo, [giltM, paperEdgeM]);
    block.scale.z = s;
    const print = new THREE.Mesh(printGeo(s), s > 0 ? groundM : skyM);
    const cover = new THREE.Mesh(coverGeo, leatherM);
    cover.position.set(0, (PW + OV) / 2, s * (PT + CT / 2));
    const art = new THREE.Mesh(new THREE.PlaneGeometry(BW + OV * 2 - CT * 0.9, PW + OV - CT * 0.9), s > 0 ? frontM : backM);
    art.position.set(0, (PW + OV) / 2, s * (PT + CT + 0.0008 * R));
    if (s < 0) art.rotation.y = Math.PI;
    leaf.add(block, print, cover, art);
    for (const m of [block, cover]) { m.castShadow = true; m.receiveShadow = true; }
    print.receiveShadow = true;
    return { leaf, print };
  };
  const LO = half(1), UP = half(-1);
  const book = new THREE.Group();
  book.add(LO.leaf, UP.leaf);
  rig.add(book);

  // the spine: a rounded back between the covers, rebuilt as the book opens
  const SPN = 48;
  const spineGeo = new THREE.BufferGeometry();
  spineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SPN + 1) * 2 * 3), 3));
  spineGeo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((SPN + 1) * 2 * 3), 3));
  const sIdx = []; for (let i = 0; i < SPN; i++) { const k = i * 2; sIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  spineGeo.setIndex(sIdx);
  const spine = new THREE.Mesh(spineGeo, leatherM);
  spine.frustumCulled = false;
  book.add(spine);
  const setSpine = (aA, aB) => {
    const t0 = -Math.PI - aA, t1 = -aB; // the outside arc between the two covers
    const p = spineGeo.attributes.position, n = spineGeo.attributes.normal;
    for (let i = 0; i <= SPN; i++) {
      const th = t0 + (t1 - t0) * i / SPN, y = Math.sin(th), z = Math.cos(th);
      for (let k = 0; k < 2; k++) { const v = i * 2 + k; p.setXYZ(v, (k ? 1 : -1) * (BW / 2 + OV), y * RS, z * RS); n.setXYZ(v, 0, y, z); }
    }
    p.needsUpdate = n.needsUpdate = true;
    spineGeo.computeBoundingSphere();
  };

  // loose pages that peel off the upper block and fall across as the book opens, bending in the air
  const SHEETS = hiTier ? 7 : 4;
  const sheets = [];
  const sheetGeo = new THREE.PlaneGeometry(BW * 0.97, PW * 0.97, 1, 28);
  sheetGeo.translate(0, G0 + PW * 0.485, 0);
  for (let i = 0; i < SHEETS; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#e2d6bb', roughness: 0.85, side: THREE.DoubleSide, normalMap: pageN, emissive: '#ffb860', emissiveIntensity: 0.22 }); // lit through by the spine's glow
    const bend = { value: 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uBend = bend;
      sh.vertexShader = 'uniform float uBend;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float bk = uBend / ${PW.toFixed(4)}; float bth = bk * position.y;
          if (abs(bk) > 1e-4) objectNormal = vec3(0.0, -sin(bth), cos(bth));`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          if (abs(bk) > 1e-4) { transformed.y = sin(bth) / bk; transformed.z = (1.0 - cos(bth)) / bk; }`);
    };
    const mesh = new THREE.Mesh(sheetGeo, m);
    mesh.castShadow = true;
    mesh.visible = false;
    book.add(mesh);
    sheets.push({ mesh, bend, f: 0 });
  }

  // golden light from the spine: a glowing seam, a fan of light, rising motes and a warm light
  const seamM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.78, 0.38), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const seam = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * R, 0.012 * R, BW * 0.98, 12).rotateZ(Math.PI / 2), seamM);
  const beamM = beamMaterial();
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.05, 1.7 * R).translate(0, 0.85 * R, 0), beamM);
  const beamX = new THREE.Mesh(beam.geometry, beamM); // a crossed second plane gives the light volume
  const lightFan = new THREE.Group();
  beam.rotation.x = 0.18; beamX.rotation.x = -0.18;
  lightFan.add(beam, beamX);
  const mo = motes(hiTier ? 160 : 70, 1);
  mo.m.uniforms.uW.value = BW * 0.95; mo.m.uniforms.uH.value = 1.5 * R;
  lightFan.add(mo.pts);
  const warm = new THREE.PointLight('#ffc46b', 0, R * 3.2, 2);
  book.add(seam, lightFan, warm);

  // the world on the lower page
  const world = buildWorld({ glowTex, q, paper: PAPER });
  const stage = new THREE.Group(); // y up from the page, z towards the reader
  stage.position.set(0, WY, -0.0015 * R);
  stage.rotation.x = -Math.PI / 2;
  world.group.scale.setScalar(WS);
  world.group.position.y = -0.08 * WS; // sunk a little into the page: the land emerges from the paper
  stage.add(world.group);
  LO.leaf.add(stage);
  // alphabet and number blocks on the page margins
  const blocks = new THREE.Group();
  const BS = 0.115 * R;
  const blockGeo = new RoundedBoxGeometry(BS, BS, BS, 3, BS * 0.12);
  const cubes = [];
  const addBlock = (ch, colr, x, y, z, ry) => {
    const t = blockFace(ch, colr);
    const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 });
    const b = new THREE.Mesh(blockGeo, m);
    b.position.set(x, y + BS / 2, z); b.rotation.y = ry;
    b.castShadow = b.receiveShadow = true;
    b.userData.base = b.position.clone();
    blocks.add(b); cubes.push(b);
  };
  const MX = 0.895 * R;
  addBlock('A', '#e94b4b', -MX - 0.06 * R, 0, 0.18 * R, 0.25);
  addBlock('B', '#2f8de4', -MX + 0.065 * R, 0, 0.26 * R, -0.15);
  addBlock('C', '#f5b021', -MX + 0.0, BS, 0.22 * R, 0.4);
  addBlock('1', '#3fbf6a', MX - 0.065 * R, 0, 0.26 * R, 0.2);
  addBlock('2', '#9b6bff', MX + 0.06 * R, 0, 0.18 * R, -0.3);
  addBlock('3', '#ff7a3d', MX + 0.0, BS, 0.22 * R, -0.45);
  stage.add(blocks);

  // light: a soft key for the book itself, and the world's shadow-casting sun while open
  const bookKey = new THREE.DirectionalLight('#fff3e2', 1.6);
  bookKey.position.set(-2.2 * R, 3.2 * R, 4.2 * R);
  rig.add(bookKey, bookKey.target);
  const key = new THREE.DirectionalLight('#fff1dc', 0);
  key.position.set(-1.4 * WS, 2.1 * WS, 0.9 * WS);
  key.castShadow = q.tier !== 'low';
  const sm = q.tier === 'high' ? 4096 : 2048;
  key.shadow.mapSize.set(sm, sm);
  Object.assign(key.shadow.camera, { left: -1.15 * R, right: 1.15 * R, top: 1.15 * R, bottom: -1.15 * R, near: R * 0.3, far: R * 5 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012 * R; key.shadow.radius = 2;
  key.visible = false;
  stage.add(key, key.target);
  const fill = new THREE.HemisphereLight('#cfe6ff', '#6a5a3a', 0);
  fill.visible = false;
  g.add(fill);

  // golden energy waves around the book
  const WAVES = [
    { a: [1.42, 0.62, 0.05, -0.32], b: [0.16, 2, 0.0, 0.1], i: 0.46 },
    { a: [1.5, 0.7, 0.12, -0.26], b: [0.13, 3, 2.1, 0.075], i: 0.42 },
    { a: [1.6, 0.78, 0.0, -0.36], b: [0.1, 4, 4.0, 0.026], i: 0.65 },
  ];
  const waveGroup = new THREE.Group();
  const waveMats = [];
  const wGeo = waveGeometry(q.tier === 'low' ? 300 : 600);
  WAVES.forEach((w, i) => {
    const mk = (halo) => {
      const m = waveMaterial(halo);
      m.uniforms.uA.value.set(w.a[0] * R, w.a[1] * R, w.a[2] * R, w.a[3] * R);
      m.uniforms.uB.value.set(w.b[0] * R, w.b[1], w.b[2], w.b[3] * R * (halo ? 2.4 : 1));
      m.uniforms.uI.value = halo ? 0.18 : w.i;
      const mesh = new THREE.Mesh(wGeo, m);
      mesh.frustumCulled = false; mesh.renderOrder = halo ? 5 : 6;
      waveGroup.add(mesh); waveMats.push(m);
    };
    mk(false);
    if (i < 2) mk(true);
  });
  const sparkSets = WAVES.slice(0, 2).map((w) => {
    const s = waveSparks(q.tier === 'low' ? 80 : 200, 1);
    s.m.uniforms.uA.value.set(w.a[0] * R, w.a[1] * R, w.a[2] * R, w.a[3] * R);
    s.m.uniforms.uB.value.set(w.b[0] * R, w.b[1], w.b[2], w.b[3] * R);
    waveGroup.add(s.pts);
    return s;
  });
  rig.add(waveGroup);

  // a soft warm glow behind the book (no globe, no gateway)
  const halo = glowSprite(glowTex, new THREE.Color('#ffb54a'), R * 3.6, 0);
  g.add(halo);

  const mascot = createSceneMascot();
  g.add(mascot.group);
  const mLocal = new THREE.Vector3(), inv = new THREE.Matrix4();
  const prMats = [...sparkSets.map((s) => s.m), mo.m];
  let lastOpen = 0, surge = 0, vSign = 1;
  const CLOSED = -deg(OPEN_TILT + 9); // standing on its spine, leaning back a little towards the camera's view
  const offClosed = new THREE.Vector3(0, -Math.cos(CLOSED) * (PW + OV) / 2, -Math.sin(CLOSED) * (PW + OV) / 2);
  const offOpen = new THREE.Vector3(0, -0.06 * R, -WY);
  const bis = new THREE.Vector3();
  setSpine(CLOSED, CLOSED);

  return {
    group: g, prMats, mascot,
    update(u, dt, reduced, focus, open) {
      // 1 the cover parts, 2 light pours from the spine, 3 the pages open wide, 4 the world rises
      const oB = ease(sstep(0.02, 0.62, open)), oA = ease(sstep(0.06, 0.58, open));
      const aB = lerp(CLOSED, deg(90), oB), aA = lerp(CLOSED, -deg(52), oA);
      LO.leaf.rotation.x = aB; UP.leaf.rotation.x = aA;
      setSpine(aA, aB);
      const e = ease(sstep(0.0, 0.7, open));
      book.position.lerpVectors(offClosed, offOpen, e);
      // a gentle idle sway while it waits closed
      book.rotation.y = reduced ? 0 : Math.sin(u * 0.45) * 0.05 * (1 - e);
      // loose pages
      const sp = dt > 0 ? (open - lastOpen) / dt : 0;
      if (Math.abs(sp) > 0.02) vSign += (Math.sign(sp) - vSign) * Math.min(1, dt * 6);
      sheets.forEach((s, i) => {
        const f = reduced ? (open > 0.5 ? 1 : 0) : sstep(0.05 + i * 0.045, 0.33 + i * 0.045, open);
        s.mesh.visible = f > 0.002 && f < 0.998;
        if (!s.mesh.visible) return;
        s.mesh.rotation.x = lerp(aA, aB, f);
        s.bend.value = -1.7 * Math.sin(Math.PI * f) * vSign * (0.7 + 0.3 * ((i * 37) % 7) / 7);
      });
      // light from the spine
      const am = (aA + aB) / 2;
      bis.set(0, Math.cos(am), Math.sin(am));
      seam.position.copy(bis).multiplyScalar(0.03 * R);
      lightFan.rotation.x = am;
      const burst = sstep(0.03, 0.22, open) * (1 - 0.65 * sstep(0.45, 0.8, open));
      const seamOn = sstep(0.0, 0.1, open);
      seamM.opacity = seamOn * (0.9 + 0.1 * Math.sin(u * 3));
      seam.visible = seamOn > 0.01;
      beamM.uniforms.uT.value = u; beamM.uniforms.uOp.value = burst * 0.28;
      mo.m.uniforms.uT.value = reduced ? 0 : u; mo.m.uniforms.uOp.value = burst * 0.8;
      lightFan.visible = burst > 0.005;
      warm.intensity = 2.2 * R * R * (burst * 0.35 + 0.12 * sstep(0.3, 0.7, open));
      warm.position.copy(bis).multiplyScalar(0.35 * R);
      // the world rises out of the lower page
      const show = open > 0.002;
      stage.visible = show;
      const wo = reduced ? (open > 0.5 ? 1 : 0) : THREE.MathUtils.clamp((open - 0.3) / 0.7, 0, 1);
      if (show) {
        world.update(u, dt, reduced, wo);
        const rise = reduced ? 1 : sstep(0.3, 0.75, open);
        world.group.scale.set(WS, WS * Math.max(0.02, rise), WS);
        cubes.forEach((b, i) => {
          const k = reduced ? 1 : sstep(0.55 + i * 0.04, 0.8 + i * 0.04, open);
          b.visible = k > 0.01;
          b.position.copy(b.userData.base); b.position.y -= (1 - k) * BS * 1.2;
          const s2 = Math.max(0.02, k) * (1 + 0.12 * Math.sin(Math.PI * k) * (1 - k));
          b.scale.set(s2, s2, s2);
        });
      }
      key.visible = fill.visible = show;
      key.intensity = 1.3 * sstep(0.2, 0.6, open);
      fill.intensity = 0.35 * sstep(0.2, 0.6, open);
      bookKey.intensity = 1.6 - 1.05 * sstep(0.3, 0.7, open);
      // golden waves: flow faster while the book is opening or closing
      lastOpen = open;
      surge += (Math.min(1, Math.abs(sp) * 2.2) - surge) * Math.min(1, dt * 4);
      const k = Math.max(sstep(0.05, 0.6, focus), open);
      waveGroup.visible = k > 0.01;
      const cz = -0.5 * R * e, cy = 0.15 * R * e;
      for (const m of waveMats) { m.uniforms.uT.value = reduced ? 0 : u; m.uniforms.uOp.value = k; m.uniforms.uOpen.value = e; m.uniforms.uSurge.value = reduced ? 0 : surge; m.uniforms.uC.value.set(0, cy, cz); }
      for (const s of sparkSets) { s.m.uniforms.uT.value = reduced ? 0 : u; s.m.uniforms.uOp.value = k; s.m.uniforms.uOpen.value = e; s.m.uniforms.uSurge.value = reduced ? 0 : surge; s.m.uniforms.uC.value.set(0, cy, cz); }
      halo.material.opacity = (0.04 + 0.05 * focus) * (1 - 0.5 * e) + 0.04 * burst;
    },
    /** m3: { show, pos (world), scale (planet radii), opacity, toCam (world) } */
    updateMascot(dt, m3) {
      if (!m3 || !m3.show) { mascot.update(dt, { show: false }); return; }
      g.updateWorldMatrix(true, false);
      mLocal.copy(m3.pos).applyMatrix4(inv.copy(g.matrixWorld).invert());
      mascot.update(dt, { show: true, pos: mLocal, scale: m3.scale * R, toCam: m3.toCam, opacity: m3.opacity });
    },
  };
}
