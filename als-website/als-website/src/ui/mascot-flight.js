/**
 * Superman-style flight of the superhero ALS hedgehog.
 *
 * The character is a layered 2D rig (see hero-rig.js) built from the approved
 * superhero artwork. This module decides WHERE it flies and HOW it holds itself:
 *
 *  Path (scroll-driven): GSAP ScrollTrigger gives a continuous section value. The 3D
 *  scene projects a point beside the current subject (globe or portal gateway) and
 *  interpolates it along an arc between sections. Without WebGL, layout anchors
 *  beside each panel are used. The target then steers clear of text, navbar and
 *  login menu.
 *
 *  Motion: a damped spring with an acceleration limit, so it speeds up and slows
 *  down smoothly, overshoots slightly and settles. On arrival it HOVERS beside
 *  the active portal (upright, cape drifting, waving); when the visitor scrolls on
 *  it tips forward into horizontal FLIGHT again.
 *
 *  Pose from velocity:
 *   - flight blend f: 0 = hover pose, 1 = full horizontal flight pose,
 *   - pitch: nose follows the climb/dive angle (rises head-up, dives head-down),
 *   - facing: flips through edge-on when the horizontal direction changes (a turn),
 *     with a 3D bank (rotateX/rotateY) driven by the turn rate,
 *   - depth: shrinks slightly mid-transition as if flying into the scene, and back,
 *   - cape: flutter amplitude and frequency grow with speed,
 *   - trail: a soft blue glow with a golden core behind the body (desktop).
 *
 *  Reduced motion: no flight. The hero simply appears, hovering still, beside each section.
 *
 *  3D: when WebGL works, the rigged 3D model (scene/hero3d.js) replaces the 2D rig in
 *  the same element and follows the same path; it turns, banks, pitches and blends its
 *  9 animation clips from the flight state above. If WebGL or the model fails (or the
 *  context is lost later), the 2D rig is used instead, so the hero is always there.
 */
import { createHeroRig, POSES } from './hero-rig.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const R2D = 180 / Math.PI;
const GLOBE_CLEAR = 0.5;    // how much of the hero's half-height stays clear of the planet's rim

export function createMascotFlight({ getScroll, getUniverse, sections, reduced, mobile, try3D = false }) {
  const el = document.getElementById('flyer');
  const bank = el.querySelector('.flyer-bank');
  const canvas = el.querySelector('canvas');
  const rig = createHeroRig(canvas, { strips: mobile ? 16 : 28 });
  const trailCanvas = document.getElementById('flyer-trail');
  const tctx = trailCanvas?.getContext('2d');
  let trailOn = !reduced && !mobile && !!tctx;
  let hero = null;          // the 3D hero once loaded; null = 2D rig
  let hero3DState = try3D ? 'loading' : 'off';
  let heroCanvas = null;
  let speed = 0, pitch = 0, turning = false, lastDt = 0.016;

  const vw = () => document.documentElement.clientWidth || innerWidth;
  const vh = () => document.documentElement.clientHeight || innerHeight;
  let W = vw(), H = vh(), S = 220;
  let drawnStatic = false; // reduced motion: the still pose has been drawn
  const measure = () => {
    W = vw(); H = vh();
    S = el.offsetWidth || 220;
    rig.resize(S);
    hero?.resize(S);
    drawnStatic = false; // resizing clears the canvas
    if (trailCanvas) { trailCanvas.width = W; trailCanvas.height = H; }
  };
  measure();
  addEventListener('resize', measure);

  // ------------------------------------------------------------ state
  const P = { x: reduced ? W * 0.75 : -S * 0.6, y: H * 0.42 }; // enters flying in from the left
  const V = { x: 0, y: 0 };
  let f = reduced ? 0 : 1;            // flight blend (0 hover .. 1 flight)
  let facing = 1, facingWant = 1;     // -1 left .. 1 right
  let body = reduced ? POSES.hover.body : POSES.flight.body;
  let heading = 0, headingRate = 0;   // screen heading (deg) and its rate (deg/s)
  let bankX = 0, yaw = 0, scale = 1, opacity = 0, time = 0;
  let lastT = performance.now();
  let lastTarget = null, lastPose = null, lastGlobe = null, lastJourneyXY = null;
  let scaleV = 0; // rate of change of the drawn scale (critically damped spring)
  const trail = [];
  let trailDirty = false;
  let slowFrames = 0, frames = 0;

  // ------------------------------------------------------------ where to fly
  function layoutAnchor(s) {
    // without a 3D scene: beside the panel, on its free side
    const anchorFor = (i) => {
      const side = sections[i]?.dataset.side || 'center';
      if (W < 761) return { x: W * 0.74, y: 64 + H * 0.17 };
      if (side === 'left') return { x: W * 0.76, y: H * 0.36 };
      if (side === 'right') return { x: W * 0.24, y: H * 0.36 };
      return { x: W * 0.86, y: H * 0.26 };
    };
    const max = sections.length - 1;
    const c = clamp(s, 0, max), i = Math.min(Math.floor(c), Math.max(max - 1, 0)), fr = c - i;
    const e = fr * fr * (3 - 2 * fr);
    const a = anchorFor(i), b = anchorFor(Math.min(i + 1, max));
    // fly an arc (up and over) between the two resting points
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(e * Math.PI) * H * 0.14, scale: 1 };
  }

  function obstacles() {
    const list = [];
    const push = (r, pad = 14) => {
      if (r && r.width && r.bottom > 0 && r.top < H) list.push({ l: r.left - pad, r: r.right + pad, t: r.top - pad, b: r.bottom + pad });
    };
    // (hidden overview cards of the Student journey are skipped; its progress bar counts while shown)
    document.querySelectorAll('main .panel:not(.sj-off), .footer-inner, .sj-hud.is-on').forEach((n) => push(n.getBoundingClientRect()));
    push(document.getElementById('nav')?.getBoundingClientRect(), 6);
    // the section dots on the right edge (not the whole rail: its hidden labels take up width)
    const dots = [...document.querySelectorAll('#rail .rail-dot')].map((d) => d.getBoundingClientRect()).filter((r) => r.width);
    if (dots.length) push({ left: Math.min(...dots.map((r) => r.left)), right: Math.max(...dots.map((r) => r.right)), top: dots[0].top, bottom: dots[dots.length - 1].bottom, width: 1 }, 10);
    // The login panel layers over the mascot; avoiding its animated bounds makes the flight target jump.
    return list;
  }

  // Use the largest pose bounds so flight/hover blending cannot flip the avoidance target.
  const footprint = (sc) => (hero
    ? { hw: S * sc * 0.36, hh: S * sc * 0.32 }
    : { hw: S * sc * 0.38, hh: S * sc * 0.34 });

  // Move the target out of any text panel; prefer the smallest move that lands in free space.
  function avoid(tx, ty, baseScale) {
    const obs = obstacles();
    const navB = document.getElementById('nav')?.getBoundingClientRect().bottom || 64;
    for (const shrink of [1, 0.82, 0.66]) {
      const sc = baseScale * shrink;
      const { hw, hh } = footprint(sc);
      const minX = hw + 6, maxX = W - hw - 6, minY = hh + Math.max(70, navB + 8), maxY = H - hh - 6;
      if (minX > maxX || minY > maxY) continue;
      const x = clamp(tx, minX, maxX), y = clamp(ty, minY, maxY);
      const hits = (cx, cy) => obs.some((o) => cx + hw > o.l && cx - hw < o.r && cy + hh > o.t && cy - hh < o.b);
      if (!hits(x, y)) return { x, y, scale: sc, ok: true };
      let best = null, bestD = Infinity;
      for (const o of obs) {
        for (const c of [{ x: o.l - hw, y }, { x: o.r + hw, y }, { x, y: o.t - hh }, { x, y: o.b + hh }]) {
          if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY || hits(c.x, c.y)) continue;
          const d = Math.hypot(c.x - x, c.y - y);
          if (d < bestD) { bestD = d; best = c; }
        }
      }
      if (best) return { ...best, scale: sc, ok: true };
    }
    return { x: clamp(tx, 40, W - 40), y: clamp(ty, 110, H - 40), scale: baseScale * 0.66, ok: false };
  }

  function target() {
    const s = getScroll();
    const u = getUniverse();
    let t = null, fade = 1, journey = false;
    if (u) {
      const m = u.mascot();
      journey = !!m.journey;
      if (m.visible) {
        t = { x: m.x, y: m.y, scale: m.scale };
        fade = m.fade ?? 1; // < 1 while it flies into (or out of) the Student gateway
        // keep the hero's body outside the planet's disc (only while the planet is seen whole)
        const g = m.globe;
        lastGlobe = g && { x: Math.round(g.x), y: Math.round(g.y), r: Math.round(g.r) };
        if (g && g.r > 0 && g.r < 0.45 * Math.max(W, H)) {
          const { hh } = footprint(t.scale);
          const dx = t.x - g.x, dy = t.y - g.y, d = Math.hypot(dx, dy) || 1;
          const want = g.r + hh * GLOBE_CLEAR;
          if (d < want) { t.x = g.x + dx / d * want; t.y = g.y + dy / d * want; }
        }
        lastJourneyXY = m.journey ? { x: t.x, y: t.y } : null;
      } else if (m.journey && lastJourneyXY) {
        // Student journey, passing through the gateway: the point is briefly behind the camera.
        // Keep the journey's own size and fade (not the outside layout's full size), so it does not pop.
        t = { x: lastJourneyXY.x, y: lastJourneyXY.y, scale: m.scale };
        fade = m.fade ?? 0;
      }
    }
    if (!t) t = layoutAnchor(reduced ? Math.round(s) : s);
    return { ...avoid(t.x, t.y, t.scale || 1), fade, journey };
  }

  // ------------------------------------------------------------ trail
  function drawTrail(now) {
    if (!trailOn) return;
    const life = 0.55;
    while (trail.length && now - trail[0].t > life * 1000) trail.shift();
    if (!trail.length) { if (trailDirty) { tctx.clearRect(0, 0, W, H); trailDirty = false; } return; }
    tctx.clearRect(0, 0, W, H);
    trailDirty = true;
    tctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i];
      const k = 1 - (now - b.t) / (life * 1000);
      if (k <= 0) continue;
      tctx.strokeStyle = `rgba(70,160,255,${0.13 * k * b.s})`;
      tctx.lineWidth = 26 * k * b.sc;
      tctx.beginPath(); tctx.moveTo(a.x, a.y); tctx.lineTo(b.x, b.y); tctx.stroke();
      tctx.strokeStyle = `rgba(255,190,70,${0.38 * k * b.s})`;
      tctx.lineWidth = 6 * k * b.sc;
      tctx.beginPath(); tctx.moveTo(a.x, a.y); tctx.lineTo(b.x, b.y); tctx.stroke();
    }
  }

  // ------------------------------------------------------------ frame
  function tick() {
    const now = performance.now();
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;

    const T = target();
    lastTarget = T;

    if (reduced) {
      // no flight: the hero simply hovers, still, beside each section
      P.x = T.x; P.y = T.y; V.x = V.y = 0;
      scale = T.scale; opacity = T.ok ? T.fade : 0;
      facingWant = P.x > W / 2 ? -1 : 1;
      if (facing !== facingWant || !drawnStatic) {
        facing = facingWant;
        drawnStatic = hero ? hero.draw({ still: true, facing }) : rig.draw({ ...POSES.hover, facing, t: 0, flutter: 0, wave: 0 });
      }
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(${(P.x - S / 2).toFixed(1)}px, ${(P.y - S / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      return;
    }

    time += dt;
    lastDt = dt;

    // --- spring towards the target, with an acceleration limit (smooth take-off and landing)
    // (stiffer while it flies into the gateway, so it goes through the exact centre of the portal)
    const k = T.fade < 0.999 ? 26 : 9, c = 2 * Math.sqrt(k) * 0.78;
    let ax = (T.x - P.x) * k - V.x * c, ay = (T.y - P.y) * k - V.y * c;
    const amax = Math.max(W, H) * 3.2;
    const am = Math.hypot(ax, ay);
    if (am > amax) { ax *= amax / am; ay *= amax / am; }
    V.x += ax * dt; V.y += ay * dt;
    const vmax = Math.max(W, H) * 1.6;
    const sp0 = Math.hypot(V.x, V.y);
    if (sp0 > vmax) { V.x *= vmax / sp0; V.y *= vmax / sp0; }
    P.x += V.x * dt; P.y += V.y * dt;
    speed = Math.hypot(V.x, V.y);
    const dist = Math.hypot(T.x - P.x, T.y - P.y);

    // --- flight blend: tip into horizontal flight when travelling, right up to hover on arrival
    const fWant = Math.max(smooth(45, 300, speed), smooth(30, 160, dist) * 0.9);
    f += (fWant - f) * Math.min(1, dt * (fWant > f ? 5 : 2.2));

    // --- facing: horizontal direction of travel; when hovering, face the scene centre (the subject)
    if (speed > 60 && Math.abs(V.x) > 35) facingWant = Math.sign(V.x);
    else if (f < 0.3) {
      const toCentre = W / 2 - P.x;
      if (Math.abs(toCentre) > W * 0.08) facingWant = Math.sign(toCentre);
    }
    const prevFacing = facing;
    facing += clamp(facingWant - facing, -dt * 4.2, dt * 4.2); // ~0.45 s turn through edge-on
    turning = Math.abs(facing - prevFacing) > 1e-4;

    // --- heading, pitch and banking
    if (speed > 25) {
      const h = Math.atan2(V.y, V.x) * R2D;
      const dh = angDiff(heading, h);
      heading += dh * Math.min(1, dt * 10);
      headingRate += ((dh / Math.max(dt, 1e-3)) * 0.1 - headingRate) * Math.min(1, dt * 6);
    } else headingRate *= Math.max(0, 1 - dt * 4);
    // climb angle (+ up) relative to the facing direction
    pitch = clamp(Math.atan2(-V.y, Math.abs(V.x) + 40) * R2D, -62, 62);
    const flightBody = POSES.flight.body - pitch * 0.85;
    const hoverBody = POSES.hover.body + Math.sin(time * 0.9) * 2.5;
    const bodyWant = lerp(hoverBody, flightBody, f);
    body += angDiff(body, bodyWant) * Math.min(1, dt * 6);

    // 3D bank: roll into turns (heading rate) and while flipping direction; yaw from sideways speed
    const flipBank = (1 - Math.abs(facing)) * 28 * (turning ? 1 : 0);
    const bankWant = clamp(headingRate * 0.12, -26, 26) * f + flipBank;
    bankX += (bankWant - bankX) * Math.min(1, dt * 5);
    yaw += (clamp(V.x / 45, -16, 16) - yaw) * Math.min(1, dt * 4);

    // --- depth: dips "into" the scene mid-transition, comes forward when it arrives
    const s = getScroll();
    const fr = s - Math.floor(s);
    const dip = Math.sin(fr * Math.PI) * f;
    const scaleWant = (T.scale || 1) * (1 - 0.14 * dip + 0.04 * f);
    const portal = T.fade < 0.999; // entering or leaving the gateway: follow the shrink and fade closely
    if (T.journey) {
      // Student journey: the wanted size already follows the paced journey smoothly, so track it closely
      // with a critically damped spring - it eases in and out of every size change (no sudden start), never
      // overshoots, stays in step with the camera and settles on exactly the wanted size, in both directions
      const sw = 14, n = dt > 0.03 ? 2 : 1, h = dt / n;
      for (let i = 0; i < n; i++) {
        scaleV += ((scaleWant - scale) * sw * sw - scaleV * 2 * sw) * h;
        scale += scaleV * h;
      }
      if (Math.abs(scaleWant - scale) < 1e-4 && Math.abs(scaleV) < 1e-3) { scale = scaleWant; scaleV = 0; }
    } else {
      scale += (scaleWant - scale) * Math.min(1, dt * (portal ? 6 : 3));
      scaleV = 0;
    }
    opacity += ((T.ok && (hero || rig.ready) ? T.fade : 0) - opacity) * Math.min(1, dt * (portal ? 7 : 3));

    // --- trail: in the 3D universe the world draws sparkles where the hero flies (depth, bloom);
    //     the flat canvas trail is only used without the 3D scene
    const uni = getUniverse();
    if (uni?.hasTrail) {
      uni.setMascotScreen(P.x, P.y + S * scale * 0.08, speed);
      if (trailOn) { trailOn = false; trail.length = 0; tctx?.clearRect(0, 0, W, H); }
    }
    if (trailOn && speed > 110) {
      const nx = V.x / speed, ny = V.y / speed;
      trail.push({ x: P.x - nx * S * scale * 0.3, y: P.y - ny * S * scale * 0.18, t: now, s: f, sc: scale });
    }
    drawTrail(now);
    frames++;
    if (dt > 0.03) slowFrames++;
    if (frames === 180 && slowFrames > 60) { trailOn = false; tctx?.clearRect(0, 0, W, H); }

    // --- hover life: a gentle figure-eight drift, only while hovering
    const hv = 1 - f;
    const hx = Math.sin(time * 0.8) * 5 * hv, hy = Math.sin(time * 1.6) * 4 * hv;

    // --- render
    lastPose = {
      body: body,
      arm: lerp(POSES.hover.arm, POSES.flight.arm, f),
      cape: lerp(POSES.hover.cape, POSES.flight.cape, f),
      facing, t: time, flutter: clamp(0.25 + f * 0.75 + speed / 2000, 0, 1.2), wave: hv * hv,
    };
    if (opacity > 0.01) {
      if (hero) hero.draw({ f, facing, body, bankX, speed, pitch, headingRate, turning, dt: lastDt });
      else rig.draw(lastPose);
    }
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(${(P.x - S / 2 + hx).toFixed(1)}px, ${(P.y - S / 2 + hy).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    // the 3D model banks and yaws itself; the CSS tilt is only for the flat 2D rig
    bank.style.transform = hero ? '' : `rotateX(${bankX.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
  }

  // ------------------------------------------------------------ 3D hero, with the 2D rig as the fallback
  const useRig2D = () => {
    hero = null;
    if (heroCanvas) heroCanvas.hidden = true;
    canvas.hidden = false;
    el.classList.remove('is-3d');   // the 2D rig keeps its own size
    measure();
  };
  let rig2DReady = false;
  const goLive = () => { el.classList.add('is-live'); measure(); drawnStatic = false; };
  rig.whenReady.then(() => { rig2DReady = true; if (hero3DState !== 'loading') goLive(); }).catch((e) => console.warn('[ALS] mascot', e));
  if (try3D) {
    heroCanvas = document.createElement('canvas');
    heroCanvas.className = 'flyer-canvas flyer-3d';
    heroCanvas.hidden = true;
    bank.appendChild(heroCanvas);
    const giveUp = (err) => {
      if (hero3DState !== 'loading' && hero3DState !== 'slow') return;
      hero3DState = 'failed';
      console.warn('[ALS] 3D mascot unavailable, using the 2D mascot.', err);
      heroCanvas.remove(); heroCanvas = null;
      useRig2D();
      if (rig2DReady) goLive();
    };
    // slow connection: show the 2D hero meanwhile; the 3D one takes over when it arrives
    const timer = setTimeout(() => {
      if (hero3DState !== 'loading') return;
      hero3DState = 'slow';
      if (rig2DReady) goLive();
    }, 12000);
    import('../scene/hero3d.js')
      .then(({ createHero3D }) => createHero3D(heroCanvas, {
        mobile,
        onLost: () => { console.warn('[ALS] 3D mascot lost its WebGL context; switched to the 2D mascot.'); hero3DState = 'lost'; useRig2D(); },
      }))
      .then((h) => {
        if (hero3DState !== 'loading' && hero3DState !== 'slow') { h.dispose(); return; }
        clearTimeout(timer);
        hero3DState = 'on';
        hero = h;
        canvas.hidden = true;
        heroCanvas.hidden = false;
        el.classList.add('is-3d');      // larger box for the 3D hero (sizes in main.css)
        goLive();
        h.resize(S);
      })
      .catch((err) => { clearTimeout(timer); giveUp(err); });
  }

  return {
    tick,
    get state() {
      return { x: P.x, y: P.y, vx: V.x, vy: V.y, f, facing, body, bankX, scale, opacity, trailOn, target: lastTarget, globe: lastGlobe, pose: lastPose, size: S,
        mode: hero ? '3d' : '2d', hero3D: hero3DState, speed, pitch, weights: hero?.weights ?? null };
    },
    // test hook: show one animation clip of the 3D hero on its own (null = automatic blending)
    forceClip(name) { hero?.force(name); return !!hero; },
    // test hook: render one pose of the rig to a PNG data URL (used by the automated checks)
    snapshot(pose, size = 600) {
      const c = document.createElement("canvas"), r = createHeroRig(c);
      return r.whenReady.then(() => { r.resize(size); r.draw({ facing: 1, t: 0, flutter: 0, wave: 0, ...pose }); return c.toDataURL("image/png"); });
    },
  };
}
