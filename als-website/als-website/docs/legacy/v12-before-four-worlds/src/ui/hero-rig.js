/**
 * 2D layered rig of the superhero ALS hedgehog, drawn on a <canvas>.
 *
 * Layers (public/brand/hero/*, cut by tools/layers.py from the approved superhero
 * artwork, pixels unchanged): cape (behind), body, arm (front), logo (chest disc).
 *
 *  - body:  the whole figure rotates about its centre of mass. 0deg = standing,
 *           ~80deg = horizontal Superman flight (head forward, legs trailing).
 *  - arm:   rotates at the shoulder so it reaches forward past the head in flight.
 *  - cape:  rotates at the shoulders to stream back, and is drawn in thin strips
 *           with a travelling wave, so the cloth flutters (only the cape is warped,
 *           never the character).
 *  - facing: -1..1, a horizontal flip through 0 (edge-on) reads as a turn.
 *           When mirrored, the chest disc is drawn un-mirrored on top, so the ALS
 *           logo always reads correctly.
 */
import RIG from '../config/hero-rig.json';

const D2R = Math.PI / 180;
const LAYERS = ['cape', 'body', 'arm', 'logo'];

// Poses (degrees). Positive body = clockwise (head towards the flight direction).
export const POSES = {
  hover: { body: 12, arm: -4, cape: -14 },
  flight: { body: 80, arm: -42, cape: -55 },
};

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      // WebP unsupported or failed: fall back to the PNG once
      if (img.src.endsWith('.webp')) img.src = `/brand/hero/${name}.png`;
      else reject(new Error(`hero layer ${name} failed to load`));
    };
    img.src = `/brand/hero/${name}.webp`;
  });
}

export function createHeroRig(canvas, { strips = 28 } = {}) {
  const ctx = canvas.getContext('2d');
  const img = {};
  let ready = false;
  const whenReady = Promise.all(LAYERS.map((n) => loadImage(n).then((i) => { img[n] = i; })))
    .then(() => { ready = true; });

  // the view: a square of VIEW rig units centred on the body pivot fits every pose
  const VIEW = 680;
  const [px, py] = RIG.bodyPivot;
  const [ax, ay] = RIG.armPivot;
  const [cx, cy] = RIG.capeAnchor;
  const L = RIG.layers;
  const logoAxis = L.logo.x + L.logo.w / 2;

  let cssSize = 0, dpr = 1;
  function resize(size) {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssSize = size;
    const px2 = Math.round(size * dpr);
    if (canvas.width !== px2) { canvas.width = px2; canvas.height = px2; }
  }

  function drawCape(t, amp, freq, billow) {
    const c = L.cape, im = img.cape;
    const n = strips;
    const sw = c.w / n;
    const reach = cx - c.x; // anchor (right) to free end (left)
    for (let i = 0; i < n; i++) {
      const sx = i * sw;
      const wx = c.x + sx + sw / 2;
      const d = Math.min(1, Math.max(0, (cx - wx) / reach)); // 0 at the shoulders, 1 at the free end
      const w = Math.pow(d, 1.35);
      const phase = t * freq - d * 5.2;
      const dy = amp * w * Math.sin(phase) + amp * 0.35 * w * Math.sin(phase * 1.9 + 1.3);
      const sy = 1 + billow * w * Math.sin(phase + 0.8); // the hem billows in and out
      const sww = Math.min(sw + 0.75, c.w - sx); // slight overlap hides seams between strips
      ctx.drawImage(im, sx, 0, sww, c.h, c.x + sx - w * billow * 6, c.y + dy, sww, c.h * sy);
    }
  }

  /**
   * pose: { body, arm, cape, facing (-1..1), t (s), flutter (0..1 strength), wave (0..1 arm wave) }
   */
  function draw(p) {
    if (!ready || !cssSize) return false;
    const k = (canvas.width / VIEW);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const flip = Math.abs(p.facing) < 0.04 ? 0.04 * Math.sign(p.facing || 1) : p.facing;
    ctx.setTransform(k * flip, 0, 0, k, canvas.width / 2, canvas.height / 2);
    ctx.rotate(p.body * D2R);
    ctx.translate(-px, -py);

    // cape (behind): rotates at the shoulders, then flutters
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((p.cape + Math.sin(p.t * 1.7) * 2.5 * p.flutter) * D2R);
    ctx.translate(-cx, -cy);
    drawCape(p.t, 3 + 11 * p.flutter, 4 + 7 * p.flutter, 0.03 + 0.07 * p.flutter);
    ctx.restore();

    // body
    ctx.drawImage(img.body, L.body.x, L.body.y, L.body.w, L.body.h);
    // ALS chest logo always reads left-to-right
    if (flip < 0) {
      ctx.save();
      ctx.translate(logoAxis, 0); ctx.scale(-1, 1); ctx.translate(-logoAxis, 0);
      ctx.drawImage(img.logo, L.logo.x, L.logo.y, L.logo.w, L.logo.h);
      ctx.restore();
    }

    // arm (front): forward reach in flight, a friendly wave when hovering
    const armWave = Math.sin(p.t * 5.5) * 7 * p.wave + Math.sin(p.t * 3.1) * 1.5 * p.flutter;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate((p.arm + armWave) * D2R);
    ctx.translate(-ax, -ay);
    ctx.drawImage(img.arm, L.arm.x, L.arm.y, L.arm.w, L.arm.h);
    ctx.restore();
    return true;
  }

  return { canvas, draw, resize, whenReady, get ready() { return ready; } };
}
