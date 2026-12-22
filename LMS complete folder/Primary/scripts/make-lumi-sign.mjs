// Builds signs/ask-lumi-sign.webp from the demo's "AI Study Buddy" sign: the old words are covered with
// stretched wood from a text-free strip of the same sign, then "Ask Lumi" is drawn in Fredoka Bold.
// Run from the repo root: node scripts/make-lumi-sign.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const assets = resolve('apps/web/src/modules/student/primary/assets/signs');
const src = readFileSync(resolve(assets, 'ai-buddy-sign.webp')).toString('base64');
const font = readFileSync(resolve('node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff2')).toString('base64');

const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(
  async ({ src, font }) => {
    const face = new FontFace('SignFont', `url(data:font/woff2;base64,${font})`, { weight: '700' });
    await face.load();
    document.fonts.add(face);
    const im = new Image();
    im.src = `data:image/webp;base64,${src}`;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    // One stretched strip keeps the grain smooth; the right end (rope and leaves) is the left end mirrored,
    // because the old word runs over the right-hand rope.
    const top = 36, h = im.height - 66, end = 104;
    g.drawImage(im, 198, top, 3, h, 192, top, im.width - end - 188, h);
    g.save();
    g.translate(im.width, 0);
    g.scale(-1, 1);
    g.clearRect(0, 0, end, im.height);
    g.drawImage(im, 0, 0, end, im.height, 0, 0, end, im.height);
    g.restore();
    g.font = '700 92px SignFont';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const cx = 488, cy = im.height / 2 + 6;
    g.lineWidth = 18;
    g.strokeStyle = '#3b1d0b';
    g.strokeText('Ask Lumi', cx, cy);
    g.fillStyle = '#ffffff';
    g.fillText('Ask Lumi', cx, cy);
    return c.toDataURL('image/webp', 0.9);
  },
  { src, font },
);
writeFileSync(resolve(assets, 'ask-lumi-sign.webp'), Buffer.from(out.split(',')[1], 'base64'));
await browser.close();
console.log('wrote signs/ask-lumi-sign.webp');
