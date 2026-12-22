// Copies (never moves) every asset the Primary portal uses from the original demo, resized to 2x its
// largest measured display size and converted to WebP with kebab-case names.
// Writes scripts/asset-map.json: { "assets/old path.png": "folder/new-name.webp" }.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ORIGINAL = process.argv[2];
const OUT = path.resolve('apps/web/src/modules/student/primary/assets');
const inv = JSON.parse(fs.readFileSync('docs/asset-inventory.json', 'utf8'));
const sizes = JSON.parse(fs.readFileSync('docs/asset-display-sizes.json', 'utf8'));
const wanted = new Set([...inv.used.map((u) => u[0]), ...Object.keys(sizes)]);

const FOLDER_RENAMES = { assignement: 'assignment', 'menu-bar-icons': 'menu-bar-icons' };
const kebab = (s) =>
  s.replace(/\.[a-z0-9]+$/i, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '').toLowerCase();

const map = {};
let before = 0, after = 0;
fs.rmSync(OUT, { recursive: true, force: true });
for (const rel of [...wanted].sort()) {
  const src = path.join(ORIGINAL, rel);
  if (!fs.existsSync(src)) { console.warn('missing', rel); continue; }
  const parts = rel.replace(/^assets\//, '').split('/');
  const file = parts.pop();
  const folder = parts.map((p) => FOLDER_RENAMES[kebab(p)] ?? kebab(p)).join('/') || 'misc';
  const isSvg = file.endsWith('.svg');
  const outRel = `${folder}/${kebab(file)}.${isSvg ? 'svg' : 'webp'}`;
  const dest = path.join(OUT, outRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  before += fs.statSync(src).size;
  if (isSvg) {
    fs.copyFileSync(src, dest);
  } else {
    const meta = await sharp(src).metadata();
    const [dw, dh] = sizes[rel] ?? [256, 256];
    // 2x for high-density screens, never upscale.
    const box = { width: Math.min(meta.width, Math.ceil(dw * 2)), height: Math.min(meta.height, Math.ceil(dh * 2)) };
    await sharp(src).resize({ ...box, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(dest);
  }
  after += fs.statSync(dest).size;
  map[rel] = outRel;
}
fs.writeFileSync('scripts/asset-map.json', JSON.stringify(map, null, 1));
const mb = (b) => (b / 1048576).toFixed(2) + ' MB';
console.log(`${Object.keys(map).length} assets: ${mb(before)} -> ${mb(after)}`);
