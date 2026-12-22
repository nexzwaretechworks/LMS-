// Lists every asset file in the original demo and whether index.html / style.css / app.js references it.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.argv[2];
const src = ['index.html', 'css/style.css', 'js/app.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
const decoded = src.replace(/%20/g, ' ');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(path.join(ROOT, 'assets')).map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
const used = [], unused = [];
let usedBytes = 0, unusedBytes = 0;
for (const f of files) {
  const size = fs.statSync(path.join(ROOT, f)).size;
  const rel = f; const relCss = '../' + f;
  if (decoded.includes(rel) || decoded.includes(relCss)) { used.push([f, size]); usedBytes += size; }
  else { unused.push([f, size]); unusedBytes += size; }
}
// references in source that point at files that don't exist
const refs = [...decoded.matchAll(/(?:\.\.\/)?(assets\/[^"'()\s`$]+\.(?:png|jpg|jpeg|svg|webp|gif))/g)].map((m) => m[1]);
const missing = [...new Set(refs)].filter((r) => !fs.existsSync(path.join(ROOT, r)));
const mb = (b) => (b / 1048576).toFixed(1) + ' MB';
console.log(JSON.stringify({ total: files.length, used: used.length, usedBytes: mb(usedBytes), unused: unused.length, unusedBytes: mb(unusedBytes), missing }, null, 1));
fs.writeFileSync('docs/asset-inventory.json', JSON.stringify({ used, unused, missing }, null, 1));
