/**
 * Builds the learning planets' surface textures off the main thread (so scrolling never stutters):
 * an equirectangular map of a stylised Earth-like world — deep blue oceans shading to turquoise
 * shallows, teal-green continents with highlands and forests, bright coastlines, a faint
 * latitude/longitude grid — plus its glow, relief/roughness and cloud layers.
 *
 * In:  { sizes: [[w, h], ...], seed }  (a quick small map first, then the full one)
 * Out: one message per size: { w, h, color, glow, relief, clouds } (RGBA Uint8Arrays; relief: R = height, G = roughness)
 */
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, v) => smooth(clamp01((v - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;

function makeNoise(seed) {
  const P = new Uint8Array(512);
  const p = new Uint8Array(256);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const h = (i, j, k) => P[P[P[i & 255] + (j & 255)] + (k & 255)] / 255;
  const noise = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const fx = smooth(x - X), fy = smooth(y - Y), fz = smooth(z - Z);
    const a = mix(mix(h(X, Y, Z), h(X + 1, Y, Z), fx), mix(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), fx), fy);
    const b = mix(mix(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), fx), mix(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), fx), fy);
    return mix(a, b, fz);
  };
  return (x, y, z, oct) => {
    let v = 0, amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { v += noise(x * f + o * 17.1, y * f - o * 9.3, z * f + o * 3.7) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
    return v / norm;
  };
}

self.onmessage = (e) => {
  const { sizes, seed = 9 } = e.data;
  for (const [w, h] of sizes) paint(w, h, seed);
};

function paint(w, h, seed) {
  const fbm = makeNoise(seed), fbm2 = makeNoise(seed * 7 + 3);
  const color = new Uint8Array(w * h * 4), glow = new Uint8Array(w * h * 4), relief = new Uint8Array(w * h * 4), clouds = new Uint8Array(w * h * 4);
  const SEA = 0.53;
  for (let j = 0; j < h; j++) {
    const v = j / (h - 1), theta = Math.PI * (1 - v);
    const y = Math.cos(theta), st = Math.sin(theta);
    const lat = 90 - (theta * 180) / Math.PI;
    for (let i = 0; i < w; i++) {
      const phi = (i / w) * Math.PI * 2;
      const x = -Math.cos(phi) * st, z = Math.sin(phi) * st;
      // continents: large shapes with detail, slightly fewer near the poles
      const warp = fbm(x * 1.3 + 5, y * 1.3, z * 1.3, 3) - 0.5;
      const c = fbm(x * 1.55 + warp, y * 1.55 + warp, z * 1.55 - warp, 6) * 0.82 + fbm(x * 6, y * 6, z * 6, 3) * 0.18 - Math.abs(y) * 0.05;
      const d = c - SEA; // >0 land
      const k = (j * w + i) * 4;
      let r, g, b, gr = 0, gg = 0, gb = 0, height = 0, rough;
      if (d < 0) {
        // ocean: deep navy to turquoise shallows near the coast
        const depth = clamp01(-d / 0.16);
        const sh = 1 - sstep(0, 1, depth);
        r = mix(6, 28, sh); g = mix(34, 150, sh); b = mix(98, 205, sh);
        const ripple = fbm(x * 24, y * 24, z * 24, 2) - 0.5;
        r += ripple * 6; g += ripple * 10; b += ripple * 14;
        rough = 95;
        gr = 2 * sh; gg = 40 * sh * sh; gb = 60 * sh * sh;
      } else {
        // land: teal-green lowlands, greener mid-lands, pale highlands, darker forests
        const e2 = clamp01(d / 0.2);
        const forest = sstep(0.55, 0.7, fbm2(x * 4, y * 4, z * 4, 4));
        const det = fbm(x * 18, y * 18, z * 18, 3) - 0.5;
        r = mix(22, 110, e2 * e2); g = mix(138, 190, e2); b = mix(128, 140, e2);
        r = mix(r, 22, forest * 0.6); g = mix(g, 128, forest * 0.6); b = mix(b, 100, forest * 0.6);
        r += det * 26; g += det * 30; b += det * 24;
        height = clamp01(e2 * 0.8 + det * 0.4 + forest * 0.1);
        rough = 210;
        gr = r * 0.1; gg = g * 0.16; gb = b * 0.16; // the continents glow softly
      }
      // bright coastlines
      const coast = Math.exp(-((d / 0.012) ** 2));
      r = mix(r, 190, coast * 0.75); g = mix(g, 255, coast * 0.75); b = mix(b, 240, coast * 0.75);
      gr += coast * 70; gg += coast * 170; gb += coast * 160;
      // a fine latitude / longitude grid
      const la = Math.abs(((lat / 15) % 1 + 1) % 1 - 0.5), lo = Math.abs(((phi * 180 / Math.PI / 15) % 1) - 0.5);
      const line = Math.max(Math.exp(-(((0.5 - la) * 15 * h / 180) ** 2) * 0.9), Math.exp(-(((0.5 - lo) * 15 * w / 360) ** 2) * 0.9 * Math.max(0.05, st)));
      gr += line * 14; gg += line * 40; gb += line * 60;
      r += line * 10; g += line * 22; b += line * 30;
      color[k] = clamp01(r / 255) * 255; color[k + 1] = clamp01(g / 255) * 255; color[k + 2] = clamp01(b / 255) * 255; color[k + 3] = 255;
      glow[k] = Math.min(255, gr); glow[k + 1] = Math.min(255, gg); glow[k + 2] = Math.min(255, gb); glow[k + 3] = 255;
      relief[k] = height * 255; relief[k + 1] = rough; relief[k + 2] = 0; relief[k + 3] = 255;
      // clouds: soft drifting bands
      const cl = sstep(0.56, 0.78, fbm2(x * 2.2 + 3, y * 3.6, z * 2.2, 5));
      clouds[k] = 255; clouds[k + 1] = 255; clouds[k + 2] = 255; clouds[k + 3] = cl * 170;
    }
  }
  self.postMessage({ w, h, color, glow, relief, clouds }, [color.buffer, glow.buffer, relief.buffer, clouds.buffer]);
}
