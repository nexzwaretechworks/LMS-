// Minimal QR Code generator (QR Model 2, byte mode, error-correction level M, versions 1–10).
// Dependency-free so the LMS keeps working offline. Used for certificate verification QR codes.
// Algorithm follows the ISO/IEC 18004 structure (finder/timing/alignment patterns, BCH format &
// version info, Reed–Solomon over GF(256) with polynomial 0x11D, block interleaving, masking).

/** [blockCount, dataCodewordsPerBlock] */
type QrBlockGroup = [number, number];
/** [ecCodewordsPerBlock, groups] */
type QrEcSpec = [number, QrBlockGroup[]];

export interface QrSymbol {
  size: number;
  modules: boolean[][];
  version: number;
  mask: number;
}

export interface QrSvgOptions {
  size?: number;
  margin?: number;
  dark?: string;
  light?: string;
  title?: string;
}

const ALS_QR_EC_M: Record<number, QrEcSpec> = {
  // version: [ecCodewordsPerBlock, [[blockCount, dataCodewordsPerBlock], ...]]
  1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]],
  6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]]
};
const ALS_QR_ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

function alsQrGfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xFF;
}

function alsQrRsDivisor(degree: number): number[] {
  const result: number[] = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = alsQrGfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = alsQrGfMul(root, 0x02);
  }
  return result;
}

function alsQrRsRemainder(data: number[], divisor: number[]): number[] {
  const result: number[] = new Array(divisor.length).fill(0);
  data.forEach(b => {
    const factor = b ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= alsQrGfMul(coef, factor); });
  });
  return result;
}

function alsQrUtf8(text: unknown): number[] {
  const out: number[] = [];
  const s = unescape(encodeURIComponent(String(text)));
  for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  return out;
}

function alsQrEncode(text: unknown): QrSymbol {
  const bytes = alsQrUtf8(text);
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const [, groups] = ALS_QR_EC_M[v];
    const dataCw = groups.reduce((a, [n, d]) => a + n * d, 0);
    const need = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
    if (need <= dataCw * 8) { version = v; break; }
  }
  if (!version) throw new Error("QR payload too long");
  const [ecLen, groups] = ALS_QR_EC_M[version];
  const dataCw = groups.reduce((a, [n, d]) => a + n * d, 0);

  // Data bit stream
  const bits: number[] = [];
  const put = (val: number, len: number): void => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(0x4, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xEC; data.length < dataCw; pad ^= 0xEC ^ 0x11) data.push(pad);

  // Blocks + ECC + interleave
  const divisor = alsQrRsDivisor(ecLen);
  const blocks: { dat: number[]; ecc: number[] }[] = [];
  let k = 0;
  groups.forEach(([n, d]) => {
    for (let i = 0; i < n; i++) {
      const dat = data.slice(k, k + d);
      k += d;
      blocks.push({ dat, ecc: alsQrRsRemainder(dat, divisor) });
    }
  });
  const maxData = Math.max(...blocks.map(b => b.dat.length));
  const codewords: number[] = [];
  for (let i = 0; i < maxData; i++) blocks.forEach(b => { if (i < b.dat.length) codewords.push(b.dat[i]); });
  for (let i = 0; i < ecLen; i++) blocks.forEach(b => codewords.push(b.ecc[i]));

  // Matrix
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFn: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFn = (x: number, y: number, dark: boolean): void => { modules[y][x] = dark; isFn[y][x] = true; };

  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  const finder = (cx: number, cy: number): void => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFn(x, y, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const align = ALS_QR_ALIGN[version];
  for (let i = 0; i < align.length; i++) for (let j = 0; j < align.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(align[i] + dx, align[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }

  const drawFormat = (mask: number): void => {
    const dataBits = (0 << 3) | mask; // EC level M = 00
    let rem = dataBits;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fbits = ((dataBits << 10) | rem) ^ 0x5412;
    const bit = (i: number): boolean => ((fbits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(i));
    setFn(8, 7, bit(6)); setFn(8, 8, bit(7)); setFn(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i));
    setFn(8, size - 8, true);
  };
  drawFormat(0);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const vbits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const b = ((vbits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3), c = Math.floor(i / 3);
      setFn(a, c, b); setFn(c, a, b);
    }
  }

  // Place codewords (zig-zag)
  let bi = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const upward = ((right + 1) & 2) === 0;
      const y = upward ? size - 1 - vert : vert;
      if (!isFn[y][x] && bi < totalBits) {
        modules[y][x] = ((codewords[bi >>> 3] >>> (7 - (bi & 7))) & 1) === 1;
        bi++;
      }
    }
  }

  const maskFn: ((x: number, y: number) => boolean)[] = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
  ];
  const applyMask = (m: number): void => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!isFn[y][x] && maskFn[m](x, y)) modules[y][x] = !modules[y][x];
  };
  // Simplified penalty (runs, 2x2 blocks, dark balance) to choose a mask
  const penalty = (): number => {
    let p = 0;
    for (let y = 0; y < size; y++) {
      let run = 1;
      for (let x = 1; x < size; x++) { if (modules[y][x] === modules[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
    }
    for (let x = 0; x < size; x++) {
      let run = 1;
      for (let y = 1; y < size; y++) { if (modules[y][x] === modules[y - 1][x]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
    }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x];
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) p += 3;
    }
    let dark = 0;
    modules.forEach(r => r.forEach(v => { if (v) dark++; }));
    p += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    return p;
  };
  let best = 0, bestP = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m); drawFormat(m);
    const p = penalty();
    if (p < bestP) { bestP = p; best = m; }
    applyMask(m);
  }
  applyMask(best); drawFormat(best);
  return { size, modules, version, mask: best };
}

export const ALS_QR = {
  encode: alsQrEncode,
  toSvg(text: unknown, { size = 132, margin = 4, dark = "#17324D", light = "#FFFFFF", title = "QR code" }: QrSvgOptions = {}): string {
    const qr = alsQrEncode(text);
    const n = qr.size + margin * 2;
    let path = "";
    qr.modules.forEach((row, y) => row.forEach((on, x) => { if (on) path += `M${x + margin},${y + margin}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="${title}"><title>${title}</title><rect width="${n}" height="${n}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`;
  }
};
