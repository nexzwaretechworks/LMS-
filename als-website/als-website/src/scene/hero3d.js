/**
 * The 3D superhero ALS mascot: public/models/als-hero.glb is the supplied Golden Quill
 * Superhero model, rigged and animated by tools/hero3d/rig_quill.py (34 bones, 9 clips;
 * its mesh, material and textures are the supplied ones). public/models/als-hero.v4.glb,
 * the previous hedgehog from tools/hero3d/build_hero.py, is kept as the first fallback.
 *
 * It renders into its own small transparent canvas inside the #flyer element, so it
 * keeps the exact layering of the 2D mascot (behind the page text and navigation).
 * mascot-flight.js still decides WHERE it flies; this module turns the flight state
 * into a real 3D body attitude and a blend of the animation clips:
 *
 *   Hover ......... idle hover (wave, cape drift)       weight 1 - f
 *   Flight ........ Superman pose, cape streaming       weight f (normal speed)
 *   FastFlight .... arm fully extended, faster flutter  weight f (high speed)
 *   Climb / Dive .. from the climb angle
 *   BankLeft/Right  from the turn rate and while reversing direction
 *   Takeoff / Land  one-shots when it leaves / reaches a hover point
 *
 * Attitude: q = Ry(turn) * Rz(-tilt) * Ry(spin)
 *   tilt  0 (upright hover) .. ~90 (horizontal flight), minus the climb angle
 *   spin  roll about the body axis: shows the face three-quarter while hovering and
 *         the belly-down side view in flight, plus banking
 *   turn  0 facing right .. 180 facing left; a reversal swings it round through a
 *         pass toward the viewer (a genuine 3D turn, not a mirror flip).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const HERO_CLIPS = ['Hover', 'Takeoff', 'Flight', 'FastFlight', 'BankLeft', 'BankRight', 'Climb', 'Dive', 'Land'];
const ONE_SHOT = new Set(['Takeoff', 'Land']);

// The Golden Quill hero first; if it cannot load (or lacks a clip) the previous 3D hedgehog,
// and if that fails too the caller falls back to the 2D mascot.
export const HERO_MODELS = ['/models/als-hero.glb?v=5', '/models/als-hero.v4.glb'];

export async function createHero3D(canvas, { mobile = false, url = HERO_MODELS, onLost } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const maxPR = mobile ? 1.5 : 2;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  // same palette as the universe scene, so the hero sits in its light
  scene.add(new THREE.HemisphereLight('#EAF4FF', '#17324D', 1.0));
  const key = new THREE.DirectionalLight('#ffd9a8', 2.3);
  key.position.set(3, 5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#5AB0FF', 1.8);
  rim.position.set(-4, 2, -5);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const HALF = 0.8; // half the frame height, in units of the character's height
  camera.position.set(0, 0, HALF / Math.tan(14 * D2R));
  camera.lookAt(0, 0, 0);

  // ---------------------------------------------------------------- load
  const draco = new DRACOLoader().setDecoderPath('/draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  let gltf = null;
  let lastError = null;
  for (const u of [].concat(url)) {
    try {
      const g = await loader.loadAsync(u);
      const names = new Set(g.animations.map((c) => c.name));
      const missing = HERO_CLIPS.filter((n) => !names.has(n));
      if (missing.length) throw new Error(`${u} is missing clips: ${missing.join(', ')}`);
      gltf = g;
      break;
    } catch (e) {
      lastError = e;
      console.warn('[ALS] 3D mascot model unavailable, trying the next one:', u, e && e.message);
    }
  }
  draco.dispose();
  if (!gltf) throw lastError || new Error('no 3D mascot model could be loaded');

  const model = gltf.scene;
  model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const unit = 1 / size.y; // the character is one unit tall
  model.scale.setScalar(unit);
  model.position.copy(centre).multiplyScalar(-unit);
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip);
    if (ONE_SHOT.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.enabled = true;
    a.setEffectiveWeight(0);
    a.play();
    actions[clip.name] = a;
  }
  const missing = HERO_CLIPS.filter((n) => !actions[n]);
  if (missing.length) throw new Error('als-hero.glb is missing clips: ' + missing.join(', '));
  ['Takeoff', 'Land'].forEach((n) => { actions[n].paused = true; });

  // ---------------------------------------------------------------- state
  let px = 0;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; onLost?.(); }, { once: true });

  const weights = Object.fromEntries(HERO_CLIPS.map((n) => [n, 0]));
  let shot = null;          // { name, t } a running one-shot (take-off / landing)
  let wasHover = null;      // hysteresis for the take-off / landing triggers (set from the first frame)
  let forced = null;        // test hook: play one clip on its own
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const AX = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);

  function resize(cssPx) {
    const pr = Math.min(window.devicePixelRatio || 1, maxPR);
    const n = Math.max(64, Math.round(cssPx * pr));
    if (n === px) return;
    px = n;
    renderer.setPixelRatio(1);
    renderer.setSize(n, n, false);
  }

  function attitude({ facing, body, bankX, f }) {
    const side = (1 - facing) / 2;                           // 0 facing right .. 1 facing left
    const turn = -side * Math.PI;                            // swing round through the viewer
    const sR = lerp(28, 58, clamp(f, 0, 1));
    const spin = (lerp(sR, 180 - sR, side) + bankX * 0.9) * D2R;
    qa.setFromAxisAngle(AX, turn);
    qb.setFromAxisAngle(AZ, -body * D2R);
    qc.setFromAxisAngle(AX, spin);
    pivot.quaternion.copy(qa).multiply(qb).multiply(qc);
  }

  function blend(s, dt) {
    for (const n of HERO_CLIPS) weights[n] = 0;
    if (forced) {
      weights[forced] = 1;
      return;
    }
    const f = clamp(s.f, 0, 1);
    if (wasHover === null) wasHover = f < 0.4; // arriving already in flight is not a take-off
    // take-off / landing one-shots on leaving or reaching a hover point
    if (wasHover && f > 0.4) { wasHover = false; shot = { name: 'Takeoff', t: 0 }; }
    else if (!wasHover && f < 0.22) { wasHover = true; shot = { name: 'Land', t: 0 }; }

    const fast = smooth(650, 1300, s.speed);
    const climb = smooth(14, 42, s.pitch) * f;
    const dive = smooth(14, 42, -s.pitch) * f;
    const turnBank = s.turning ? 1 - Math.abs(s.facing) : 0;
    const bank = clamp(Math.max(Math.abs(s.headingRate) / 70, turnBank), 0, 1) * f * 0.85;
    const cruise = Math.max(0, f - climb - dive);
    weights.Hover = 1 - f;
    weights.Flight = cruise * (1 - fast);
    weights.FastFlight = cruise * fast;
    weights.Climb = climb;
    weights.Dive = dive;
    // bank toward the inside of the turn
    const dir = Math.sign(s.headingRate * s.facing) || 1;
    const bankName = dir > 0 ? 'BankRight' : 'BankLeft';
    for (const n of ['Flight', 'FastFlight', 'Climb', 'Dive']) weights[n] *= 1 - bank;
    weights[bankName] = bank;

    if (shot) {
      const a = actions[shot.name];
      const dur = a.getClip().duration;
      shot.t += dt;
      const k = shot.t / dur;
      const w = smooth(0, 0.12, k) * (1 - smooth(0.8, 1, k));
      for (const n of HERO_CLIPS) weights[n] *= 1 - w;
      weights[shot.name] = w;
      a.time = Math.min(shot.t, dur);
      if (k >= 1) shot = null;
    }
  }

  /**
   * s: { f, facing, body, bankX, speed, pitch, headingRate, turning, dt, still }
   * still = reduced motion: a single hover pose, no animation.
   */
  function draw(s) {
    if (lost) return false;
    if (s.still) {
      for (const n of HERO_CLIPS) weights[n] = n === 'Hover' ? 1 : 0;
      for (const n of HERO_CLIPS) actions[n].setEffectiveWeight(weights[n]);
      actions.Hover.time = 0;
      mixer.update(0);
      attitude({ facing: s.facing, body: 6, bankX: 0, f: 0 });
      renderer.render(scene, camera);
      return true;
    }
    const dt = clamp(s.dt || 0.016, 0, 0.05);
    blend(s, dt);
    let sum = 0;
    for (const n of HERO_CLIPS) sum += weights[n];
    for (const n of HERO_CLIPS) actions[n].setEffectiveWeight(sum > 0 ? weights[n] / sum : (n === 'Hover' ? 1 : 0));
    // the cape and body loops speed up with flight speed
    const pace = 0.85 + clamp(s.speed / 1600, 0, 0.6);
    for (const n of ['Flight', 'FastFlight', 'Climb', 'Dive', 'BankLeft', 'BankRight']) actions[n].timeScale = pace;
    mixer.update(dt);
    attitude(s);
    renderer.render(scene, camera);
    return true;
  }

  return {
    draw,
    resize,
    clips: HERO_CLIPS.slice(),
    get weights() { return { ...weights }; },
    get triangles() { return renderer.info.render.triangles; },
    force(name) { forced = name && actions[name] ? name : null; if (forced && ONE_SHOT.has(forced)) { actions[forced].paused = false; actions[forced].reset().play(); actions[forced].setLoop(THREE.LoopRepeat, Infinity); } else ['Takeoff', 'Land'].forEach((n) => { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].paused = true; }); },
    dispose() { mixer.stopAllAction(); renderer.dispose(); },
  };
}
