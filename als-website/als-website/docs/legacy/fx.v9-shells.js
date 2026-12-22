/**
 * Shared building blocks for the ALS Education Universe: palette, seeded random,
 * GLSL noise and the custom materials used by the scene modules.
 *
 * Every shader ends with Three's tone-mapping and colour-space chunks, so custom
 * materials sit in the same light as the PBR ones, with or without the bloom pass.
 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const deg = (d) => (d * Math.PI) / 180;

export const C = {
  navy: new THREE.Color('#17324D'),
  royal: new THREE.Color('#1265B5'),
  orange: new THREE.Color('#F59A23'),
  white: new THREE.Color('#FFFFFF'),
  light: new THREE.Color('#EAF4FF'),
  sky: new THREE.Color('#5AB0FF'),
  gold: new THREE.Color('#FFC266'),
  cyan: new THREE.Color('#3FD8FF'),
  violet: new THREE.Color('#7B5CFF'),
  deepViolet: new THREE.Color('#3B2A8C'),
  amber: new THREE.Color('#FFB547'),
  midnight: new THREE.Color('#040A16'),
};

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = mulberry32(20261214);

// ---------------------------------------------------------------- GLSL
/** 3D simplex noise (Ashima Arts / Ian McEwan, MIT licence) and fbm. */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*snoise(p); p*=2.03; a*=0.5; } return s; }
float fbm2o(vec3 p){ return 0.66*snoise(p) + 0.34*snoise(p*2.07); }
float hash13(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
`;

/** Appended to every fragment shader: tone mapping + output colour space, like built-in materials. */
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// ---------------------------------------------------------------- textures
export function glowTexture(size = 128, mid = 0.45) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const h = size / 2;
  const grd = g.createRadialGradient(h, h, 0, h, h, h);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.22, `rgba(255,255,255,${mid})`);
  grd.addColorStop(0.55, `rgba(255,255,255,${mid * 0.18})`);
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Glass-tower window grid: mostly dim panes with warm and cool lit windows. */
export function windowTexture(r = rand) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0d2238';
  g.fillRect(0, 0, 128, 256);
  for (let y = 4; y < 252; y += 10) {
    for (let x = 4; x < 124; x += 9) {
      const v = r();
      g.fillStyle = v > 0.72 ? '#ffd79a' : v > 0.45 ? '#8fdcff' : v > 0.3 ? '#2f6aa3' : '#16385a';
      g.fillRect(x, y, 6, 6);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- materials
export const additive = (color, opacity = 1, extra = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, ...extra });

export const glowSprite = (tex, color, scale, opacity = 0.8) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(scale);
  return s;
};

/** A light pulse travelling along a tube (uv.x = 0..1 along the curve). */
export const pulseMat = (color, speed = 0.25, offset = 0, base = 0.1, tail = 14) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uSpeed: { value: speed }, uOffset: { value: offset }, uBase: { value: base }, uBoost: { value: 1 }, uTail: { value: tail }, uNear: { value: new THREE.Vector2(1.5, 6) } },
    vertexShader: /* glsl */ `varying float vT; varying float vZ; void main(){ vT = uv.x; vec4 mv = modelViewMatrix * vec4(position,1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uSpeed,uOffset,uBase,uBoost,uTail; uniform vec2 uNear; uniform vec3 uColor; varying float vT; varying float vZ;
      void main(){
        float head = fract(uTime*uSpeed + uOffset);
        float d = vT - head; if (d > 0.0) d -= 1.0;
        float p = exp(d * uTail);
        float a = (uBase + 0.9 * p) * uBoost * smoothstep(uNear.x, uNear.y, vZ); // fade out near the lens
        gl_FragColor = vec4(mix(uColor, vec3(1.0), p*0.35) * (1.0 + p * 0.2), a * 0.75);
        ${OUT}
      }`,
  });

/** Round soft points with optional twinkle. Attributes: aSeed, aBright. */
export function pointsMaterial({ size, color, twinkle = 0, opacity = 1 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: size }, uColor: { value: color.clone() }, uTw: { value: twinkle }, uOp: { value: opacity }, uPR: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed; attribute float aBright;
      uniform float uTime,uSize,uTw,uPR; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        float tw = 1.0 - uTw + uTw * (0.5 + 0.5*sin(uTime*1.7 + aSeed*40.0));
        vA = aBright * tw;
        gl_PointSize = uSize * uPR * (0.6 + aBright*0.6) * (10.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOp; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(mix(uColor, vec3(1.0), a*0.5), a * vA * uOp);
        ${OUT} }`,
  });
}

/**
 * Star field layer. Attributes: aColor (vec3), aSize, aSeed.
 * attenuate = false: stars at "infinity" keep a fixed pixel size (far layers).
 */
/**
 * A flowing ribbon of golden light: an additive material whose texture (warm amber with bright
 * gold pulses along it, soft at both edges) is scrolled along the ribbon to make it flow.
 * Scroll it with mat.map.offset.x; fade it with mat.opacity.
 */
let ribbonTex = null;
export function ribbonMaterial({ color = new THREE.Color('#ffffff'), repeat = 3 } = {}) {
  if (!ribbonTex) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 64;
    const g = c.getContext('2d');
    const img = g.createImageData(512, 64);
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 2), 3);
      const fine = 0.8 + 0.2 * Math.sin(u * Math.PI * 2 * 24);
      for (let y = 0; y < 64; y++) {
        const v = Math.abs(y / 63 * 2 - 1);
        const edge = Math.pow(1 - v, 0.7), core = Math.exp(-v * v * 6) * (0.5 + 0.5 * pulse);
        const i = (y * 512 + x) * 4;
        // warm amber body, a bright pale-gold core where the pulses travel
        img.data[i] = 255;
        img.data[i + 1] = 150 + 95 * core;
        img.data[i + 2] = 30 + 150 * core * core;
        img.data[i + 3] = 255 * Math.min(1, edge * (0.85 + 0.6 * pulse) * fine);
      }
    }
    g.putImageData(img, 0, 0);
    ribbonTex = new THREE.CanvasTexture(c);
    ribbonTex.colorSpace = THREE.SRGBColorSpace;
    ribbonTex.wrapS = THREE.RepeatWrapping;
  }
  const map = ribbonTex.clone();
  map.needsUpdate = true;
  map.repeat.set(repeat, 1);
  return new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
}

export function starMaterial({ size = 2, attenuate = false, twinkle = 0.5, opacity = 1 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: size }, uPR: { value: 1 }, uTw: { value: twinkle }, uOp: { value: opacity } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize; attribute float aSeed;
      uniform float uTime,uSize,uPR,uTw; varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        float tw = 1.0 - uTw + uTw * (0.55 + 0.45*sin(uTime*(0.8+aSeed*2.2) + aSeed*60.0));
        vC = aColor; vA = tw;
        gl_PointSize = max(1.0, uSize * aSize * uPR ${attenuate ? '* (24.0 / -mv.z)' : ''});
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOp; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float core = exp(-r*r*40.0); float halo = smoothstep(0.5, 0.0, r) * 0.35;
        gl_FragColor = vec4(vC * (core*1.6 + halo), (core + halo) * vA * uOp);
        ${OUT} }`,
  });
}

/**
 * Atmosphere shell: render on a sphere `ratio` times the planet radius, BackSide.
 * Glows brightest at the planet's limb and fades to nothing at the shell's edge,
 * using the true per-pixel view direction (correct for planets anywhere in frame).
 */
export function atmosphereMaterial(color, power = 3.2, strength = 1.0, ratio = 1.1) {
  const edge = Math.sqrt(1 - 1 / (ratio * ratio)); // -dot(N,V) at the planet's silhouette
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: color.clone() }, uPow: { value: power }, uStr: { value: strength }, uEdge: { value: edge } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uPow,uStr,uEdge; varying vec3 vN; varying vec3 vV;
      void main(){
        float x = clamp(-dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float i = pow(clamp(x / uEdge, 0.0, 1.0), uPow * 0.6) * uStr;
        gl_FragColor = vec4(uColor * i, i); ${OUT} }`,
  });
}

/**
 * Procedural planet surface lit by the distant sun.
 * type 0: banded gas giant, 1: rocky / cratered, 2: ocean-ice world with clouds.
 */
export function planetMaterial({ type = 0, a, b, c, rim, seed = 1, bands = 9, haze = 0, hazeColor = C.navy, sun }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uType: { value: type }, uA: { value: a.clone() }, uB: { value: b.clone() }, uC: { value: c.clone() }, uRim: { value: rim.clone() },
      uSeed: { value: seed }, uBands: { value: bands }, uSun: { value: sun }, uTime: { value: 0 },
      uHaze: { value: haze }, uHazeC: { value: hazeColor.clone() },
      uSpin: { value: 0 }, uGlow: { value: 0 }, // optional: surface spin (radians) and an activation glow
      uWave: { value: 0 }, uWaveP: { value: 0 }, uSeam: { value: 0 }, // optional: travelling energy wave and the glowing split line (equator)
      uGrid: { value: 0 }, uCoast: { value: 0 }, uCloud: { value: 1 }, // optional: latitude/longitude grid, glowing coastlines, cloud amount
    },
    vertexShader: /* glsl */ `
      varying vec3 vObj; varying vec3 vN; varying vec3 vW;
      void main(){
        vObj = position;
        vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uType,uSeed,uBands,uTime,uHaze,uSpin,uGlow,uWave,uWaveP,uSeam,uGrid,uCoast,uCloud; uniform vec3 uA,uB,uC,uRim,uSun,uHazeC;
      varying vec3 vObj; varying vec3 vN; varying vec3 vW;
      ${NOISE}
      void main(){
        vec3 p = normalize(vObj);
        vec3 p0 = p; // unspun: the energy wave and the split line stay with the planet's frame
        float cs = cos(uSpin), sn = sin(uSpin); p = vec3(cs*p.x + sn*p.z, p.y, -sn*p.x + cs*p.z);
        vec3 col; float spec = 0.0; float coast = 0.0;
        if (uType < 0.5) {
          float turb = fbm2o(p*vec3(3.0,10.0,3.0) + uSeed);
          float lat = p.y + turb*0.045;
          float b1 = sin(lat*uBands + uSeed)*0.5+0.5;
          float b2 = sin(lat*uBands*2.63 + uSeed*3.1)*0.5+0.5;
          col = mix(uA, uB, smoothstep(0.15, 0.85, b1));
          col = mix(col, uC, smoothstep(0.55, 1.0, b2) * 0.3);
          vec3 sp = p - normalize(vec3(0.6, -0.25, 0.75));
          float storm = exp(-dot(sp*vec3(1.0,2.6,1.0), sp*vec3(1.0,2.6,1.0))*22.0);
          col = mix(col, uC*1.25, storm*0.8);
        } else if (uType < 1.5) {
          float h = fbm3(p*2.6 + uSeed);
          col = mix(uA, uB, smoothstep(-0.35, 0.45, h));
          float ridge = pow(clamp(1.0 - abs(snoise(p*7.0 + uSeed)), 0.0, 1.0), 5.0);
          col = mix(col, uC, ridge*0.45);
          float cr = smoothstep(0.62, 0.7, snoise(p*11.0 + uSeed*2.0)*0.5+0.5);
          col *= 1.0 - cr*0.35;
        } else {
          float h = fbm3(p*1.9 + uSeed);
          float land = smoothstep(0.08, 0.2, h);
          coast = exp(-pow((h - 0.12) * 22.0, 2.0));
          col = mix(uA, uB, land);
          spec = 1.0 - land;
          float ice = smoothstep(0.72, 0.9, abs(p.y));
          col = mix(col, vec3(0.92,0.97,1.0), ice);
          float cl = smoothstep(0.05, 0.55, fbm2o(p*vec3(3.0,6.5,3.0) + uSeed*2.0 + vec3(uTime*0.006,0.0,0.0)));
          col = mix(col, uC, cl*0.75*uCloud);
          spec *= 1.0 - cl*uCloud;
        }
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSun);
        float ndl = dot(N, L);
        float wrap = smoothstep(-0.18, 0.75, ndl);
        vec3 lit = col * (0.035 + 1.25*wrap);
        float fres = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 2.6);
        lit += uRim * fres * (0.18 + 1.1*smoothstep(-0.35, 0.5, ndl));
        lit += vec3(1.0,0.93,0.8) * pow(max(dot(reflect(-L, N), V), 0.0), 36.0) * spec * 0.6 * wrap;
        lit = mix(lit, uHazeC, uHaze);
        lit += uRim * uGlow * (0.22 + 1.4*fres);
        if (uGrid > 0.001) { // a fine glowing latitude/longitude grid
          float la = asin(clamp(p.y, -1.0, 1.0)) * 18.0 / 3.14159, lo = atan(p.z, p.x) * 36.0 / 6.28318;
          float gx = exp(-pow((fract(la) - 0.5) * 40.0, 2.0)) + exp(-pow((fract(lo) - 0.5) * 40.0, 2.0));
          lit += vec3(0.35, 0.8, 1.0) * gx * uGrid * (0.35 + 0.65 * wrap);
        }
        lit += mix(vec3(0.3, 1.0, 0.85), vec3(1.0, 0.85, 0.4), 0.45) * coast * uCoast * (0.4 + 0.8 * wrap);
        if (uWave > 0.001 || uSeam > 0.001) {
          // a smooth energy wave flowing round the surface: a soft band sweeping round the
          // vertical axis, gently undulating, electric blue to cyan with violet below and gold sparks
          float az = atan(p0.z, p0.x);
          float und = sin(p0.y * 5.0 + uWaveP * 1.7) * 0.35 + sin(az * 3.0 - uWaveP * 0.8) * 0.12;
          float d1 = sin((az - uWaveP + und) * 0.5);
          float band = exp(-d1 * d1 * 38.0);
          float d2 = sin((az + uWaveP * 0.62 + 2.1 - und) * 0.5);
          band += 0.55 * exp(-d2 * d2 * 60.0);
          float lat = exp(-pow((p0.y - sin(uWaveP * 0.45) * 0.55) * 3.2, 2.0)) * 0.35;
          vec3 wc = mix(vec3(0.16, 0.48, 1.0), vec3(0.25, 0.85, 1.0), smoothstep(-0.4, 0.6, p0.y));
          wc = mix(wc, vec3(0.48, 0.36, 1.0), smoothstep(0.1, -0.8, p0.y) * 0.55);
          float spark = smoothstep(0.82, 1.0, sin(az * 9.0 + p0.y * 13.0 - uWaveP * 2.3)) * band;
          wc = mix(wc, vec3(1.0, 0.78, 0.4), spark * 0.7);
          lit += wc * (band + lat) * uWave * (0.75 + 0.9 * fres);
          // the split line: a thin bright seam where the two halves part
          float seam = exp(-p0.y * p0.y * 1800.0);
          lit += mix(vec3(1.0, 0.78, 0.35), vec3(1.0), 0.3) * seam * uSeam * 2.0;
        }
        gl_FragColor = vec4(lit, 1.0);
        ${OUT}
      }`,
  });
}

/** Planetary ring with bands, gaps and the planet's shadow. uv.x runs inner -> outer. */
export function ringMaterial({ a, b, sun, planetPos, planetR, seed = 2 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uA: { value: a.clone() }, uB: { value: b.clone() }, uSun: { value: sun }, uP: { value: planetPos }, uR: { value: planetR }, uSeed: { value: seed }, uOp: { value: 1 } },
    vertexShader: /* glsl */ `varying float vR; varying vec3 vW;
      void main(){ vR = uv.x; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uA,uB,uSun,uP; uniform float uR,uSeed,uOp; varying float vR; varying vec3 vW;
      float h1(float x){ return fract(sin(x*127.1+uSeed)*43758.5453); }
      float n1(float x){ float i=floor(x), f=fract(x); return mix(h1(i),h1(i+1.0),f*f*(3.0-2.0*f)); }
      void main(){
        float r = vR;
        float bands = n1(r*38.0)*0.6 + n1(r*110.0)*0.4;
        float gaps = smoothstep(0.0, 0.03, abs(r-0.55)) * smoothstep(0.0, 0.015, abs(r-0.78));
        float edge = smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.86, r);
        float a = (0.25 + 0.75*bands) * gaps * edge;
        vec3 col = mix(uA, uB, bands);
        // planet shadow: is the point behind the planet as seen from the sun?
        vec3 L = normalize(uSun); vec3 d = vW - uP;
        float t = dot(d, L); vec3 perp = d - L*t;
        float sh = (t < 0.0) ? smoothstep(uR*0.92, uR*1.05, length(perp)) : 1.0;
        gl_FragColor = vec4(col * (0.25 + 0.95*sh), a * 0.85 * uOp);
        ${OUT}
      }`,
  });
}

/** Soft volumetric-looking nebula cloud on a camera-facing quad (billboarded in the vertex shader). */
export function cloudMaterial({ a, b, seed = 1, opacity = 0.5 }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: a.clone() }, uB: { value: b.clone() }, uSeed: { value: seed }, uOp: { value: opacity }, uTime: { value: 0 }, uMood: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 c = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
        float s = length(modelMatrix[0].xyz);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uA,uB; uniform float uSeed,uOp,uTime,uMood; varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 q = vUv*2.0-1.0;
        float r = length(q);
        vec3 p = vec3(q*1.4, uSeed + uTime*0.01);
        float n = fbm2o(p*1.3) * 0.5 + 0.5;
        float n2 = snoise(p*3.2 + 4.0) * 0.5 + 0.5;
        float m = smoothstep(1.0, 0.15, r + (n-0.5)*0.7);
        float dens = m * smoothstep(0.25, 0.85, n) ;
        vec3 col = mix(uA, uB, n2) * (0.6 + 0.8*n2);
        gl_FragColor = vec4(col * dens * uOp * uMood, dens * uOp);
        ${OUT}
      }`,
  });
}

/**
 * The energy surface of a portal: a swirling tunnel with depth.
 * Works on any flat shape: uv is remapped with uBox = (centre.x, centre.y, half-size).
 */
export function portalMaterial(colorA, colorB, box = [0.5, 0.5, 0.5]) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uA: { value: colorA.clone() }, uB: { value: colorB.clone() }, uI: { value: 0.75 }, uBox: { value: new THREE.Vector3(...box) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uI; uniform vec3 uA,uB,uBox; varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 q = (vUv - uBox.xy) / uBox.z;
        float r = length(q); float a = atan(q.y, q.x);
        float depth = 0.32/(r+0.07);
        float tw = a + depth*0.55 - uTime*0.35;
        vec3 sp = vec3(cos(tw)*1.3, sin(tw)*1.3, depth*0.55 - uTime*0.45);
        float n = snoise(sp*1.2)*0.5+0.5;
        float n2 = snoise(sp*2.7+7.0)*0.5+0.5;
        vec3 col = mix(uA, uB, n);
        col += uB * pow(clamp(n2, 0.0, 1.0), 3.0) * 1.4;
        float core = exp(-r*r*5.0);
        float rings = pow(0.5+0.5*sin(depth*9.0 - uTime*3.0), 6.0) * smoothstep(0.05, 0.6, r);
        col += mix(uB, vec3(1.0), 0.5) * core * 0.45 + uB * rings * 0.45;
        float edge = smoothstep(1.05, 0.7, r);
        float alpha = clamp((0.3 + 0.45*n + core*0.35 + rings*0.25) * edge, 0.0, 1.0) * uI;
        gl_FragColor = vec4(col * alpha, alpha);
        ${OUT}
      }`,
  });
}

/** Holographic panel: a canvas texture with scanlines, flicker and a glowing edge. */
export function hologramMaterial(map, color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uMap: { value: map }, uColor: { value: color.clone() }, uTime: { value: 0 }, uI: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor; uniform float uTime,uI; varying vec2 vUv;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float scan = 0.75 + 0.25*sin(vUv.y*260.0 - uTime*6.0);
        float sweep = exp(-pow((fract(vUv.y - uTime*0.18) - 0.5)*9.0, 2.0)) * 0.5;
        vec2 e = min(vUv, 1.0-vUv); float edge = smoothstep(0.035, 0.0, min(e.x, e.y));
        float flick = 0.92 + 0.08*sin(uTime*23.0)*sin(uTime*7.0);
        float body = 0.08 + t.a * 0.95;
        vec3 col = uColor * (body*scan + sweep*0.4 + edge*1.2) + t.rgb * t.a * 0.6;
        float a = clamp(body*scan*0.8 + edge + sweep*0.25, 0.0, 1.0) * uI * flick;
        gl_FragColor = vec4(col * a, a);
        ${OUT}
      }`,
  });
}

/** Particles animated entirely on the GPU. mode: 'spiral' (into a portal), 'rise', 'fall'. */
export function flowMaterial({ mode, color, color2 = color, size = 1.2, speed = 0.1, height = 3, radius = 2 }) {
  const motion = {
    spiral: `float t = fract(aSeed + uTime*uSpeed);
      float rr = mix(uRadius, 0.05, t*t);
      float an = aAng + t*7.0;
      vec3 p = vec3(cos(an)*rr, sin(an)*rr, (1.0-t)*0.5*aOff);
      float fade = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.8, t);`,
    rise: `float t = fract(aSeed + uTime*uSpeed);
      vec3 p = vec3(cos(aAng)*aOff*uRadius + sin(t*6.0+aAng)*0.08, t*uHeight, sin(aAng)*aOff*uRadius);
      float fade = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.6, t);`,
    fall: `float t = fract(aSeed + uTime*uSpeed);
      vec3 p = vec3(cos(aAng)*uRadius*(1.0+t*0.15), -t*t*uHeight, sin(aAng)*uRadius*(1.0+t*0.15));
      float fade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.45, t);`,
  }[mode];
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uSpeed: { value: speed }, uHeight: { value: height }, uRadius: { value: radius },
      uColor: { value: color.clone() }, uColor2: { value: color2.clone() }, uSize: { value: size }, uPR: { value: 1 }, uOp: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed; attribute float aAng; attribute float aOff;
      uniform float uTime,uSpeed,uHeight,uRadius,uSize,uPR; varying float vA; varying float vMix;
      void main(){
        ${motion}
        vA = fade; vMix = fract(aSeed*7.13);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * uPR * (10.0 / -mv.z) * (0.6 + 0.6*fade);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor,uColor2; uniform float uOp; varying float vA; varying float vMix;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = exp(-r*r*18.0);
        vec3 c = mix(uColor, uColor2, step(0.6, vMix));
        gl_FragColor = vec4(mix(c, vec3(1.0), a*0.4) * a * vA * uOp * 1.4, a * vA * uOp);
        ${OUT} }`,
  });
}

/** Geometry for flowMaterial: n particles with random seed, angle and offset. */
export function flowGeometry(n, r = rand) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), seed = new Float32Array(n), ang = new Float32Array(n), off = new Float32Array(n);
  for (let i = 0; i < n; i++) { seed[i] = r(); ang[i] = r() * TAU; off[i] = 0.2 + r() * 0.8; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aAng', new THREE.BufferAttribute(ang, 1));
  g.setAttribute('aOff', new THREE.BufferAttribute(off, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
  return g;
}

/** Sky shader used once at start-up to bake the nebula backdrop into a cube map. */
export function skyBakeMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() } },
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; varying vec3 vD;
      ${NOISE}
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 d = normalize(vD);
        // base: deep navy to midnight
        vec3 col = mix(lin(vec3(0.010,0.024,0.055)), lin(vec3(0.035,0.075,0.15)), smoothstep(-0.6, 0.7, d.y));
        // galactic band
        vec3 bn = normalize(vec3(0.32, 1.0, -0.22));
        float bd = dot(d, bn);
        float band = exp(-bd*bd/0.045);
        float lanes = smoothstep(0.1, 0.6, fbm3(d*5.5 + 3.0)*0.5+0.5);
        float big = fbm3(d*1.6 + 11.0)*0.5+0.5;
        float fine = fbm3(d*4.2 + 2.0)*0.5+0.5;
        // nebula clouds: violet and royal blue, cyan filaments, gold glow near the sun
        float neb = smoothstep(0.42, 0.85, big) * (0.55 + 0.6*fine);
        vec3 violet = lin(vec3(0.33,0.2,0.66)); vec3 blue = lin(vec3(0.1,0.32,0.8)); vec3 cyan = lin(vec3(0.2,0.78,0.95));
        vec3 nc = mix(blue, violet, smoothstep(0.35, 0.75, fbm3(d*1.1 + 5.0)*0.5+0.5));
        col += nc * neb * 0.5;
        col += cyan * pow(clamp(fine, 0.0, 1.0), 5.0) * neb * 0.55;
        col += mix(blue, lin(vec3(0.75,0.82,1.0)), 0.35) * band * (0.25 + 0.5*fine) * (1.0 - lanes*0.75);
        float sd = max(dot(d, normalize(uSun)), 0.0);
        col += lin(vec3(1.0,0.72,0.35)) * (pow(sd, 24.0)*0.22 + pow(sd, 4.0)*0.06);
        // faint baked star dust (the bright twinkling stars are real points on top)
        vec3 q = d*620.0; vec3 id = floor(q); float h = hash13(id);
        float s = step(0.9965, h) * smoothstep(0.42, 0.0, length(fract(q)-0.5));
        col += vec3(0.75,0.85,1.0) * s * (0.25 + band*0.9) * (0.4 + h*0.6);
        // dither against banding
        col += (hash13(d*1931.0) - 0.5) / 255.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
