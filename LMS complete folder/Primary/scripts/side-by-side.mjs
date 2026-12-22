// Dev helper: node scripts/side-by-side.mjs <left.png> <right.png> <out.png> [width=700]
import sharp from 'sharp';
const [a, b, out, w = '700'] = process.argv.slice(2);
const W = +w;
const [ia, ib] = await Promise.all([a, b].map((p) => sharp(p).resize({ width: W }).png().toBuffer({ resolveWithObject: true })));
const H = Math.max(ia.info.height, ib.info.height);
await sharp({ create: { width: W * 2 + 10, height: H, channels: 3, background: '#000' } })
  .composite([{ input: ia.data, left: 0, top: 0 }, { input: ib.data, left: W + 10, top: 0 }])
  .png()
  .toFile(out);
