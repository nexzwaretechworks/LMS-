// Builds labelled contact-sheet PNGs of screenshots: node scripts/contact-sheet.mjs <dir> <out> <prefix...>
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const [dir, out, ...prefixes] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png') && prefixes.some((p) => f.startsWith(p)))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const W = 480, H = 300, cols = 3;
const rows = Math.ceil(files.length / cols);
const tiles = await Promise.all(files.map(async (f, i) => {
  const img = await sharp(path.join(dir, f)).resize(W, H, { fit: 'cover', position: 'top' }).png().toBuffer();
  const label = Buffer.from(`<svg width="${W}" height="28"><rect width="100%" height="100%" fill="#111"/><text x="8" y="20" font-size="18" fill="#fff" font-family="Arial">${f}</text></svg>`);
  return [{ input: img, left: (i % cols) * W, top: Math.floor(i / cols) * (H + 28) + 28 }, { input: label, left: (i % cols) * W, top: Math.floor(i / cols) * (H + 28) }];
}));
await sharp({ create: { width: W * cols, height: rows * (H + 28), channels: 3, background: '#fff' } }).composite(tiles.flat()).png().toFile(out);
console.log(out, files.length);
