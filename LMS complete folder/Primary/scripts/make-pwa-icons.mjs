// Builds the PWA icons from scripts/brand/als-badge-512.png (the round ALS badge): node scripts/make-pwa-icons.mjs
import sharp from 'sharp';
const dir = 'apps/web/public/icons';
const src = 'scripts/brand/als-badge-512.png';
const bg = { r: 255, g: 255, b: 255, alpha: 1 };
async function icon(size, pad, out, background = bg) {
  const inner = Math.round(size * (1 - pad * 2));
  const logo = await sharp(src).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(`${dir}/${out}`);
  console.log(out);
}
await icon(192, 0.08, 'icon-192.png');
await icon(512, 0.08, 'icon-512.png');
await icon(512, 0.2, 'icon-maskable-512.png'); // safe zone: logo inside the middle 60%
await icon(180, 0.1, 'apple-touch-icon.png');
