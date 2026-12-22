// One-off: ports css/style.css from the original demo into the Primary theme.
//  - every selector scoped under .theme-primary (class set on <html> and <body> while the Primary portal is mounted)
//  - :root/html/body rules re-targeted to html.theme-primary / body.theme-primary
//  - [src*="name_x"] selectors rewritten to [data-art*="name-x"] (see components that set data-art)
//  - zoom-to-fit (html.fit-frame) rules removed; Google Fonts @import removed (fonts are self-hosted)
//  - asset url()s rewritten to the optimised WebP files
// Usage: node scripts/port-css.mjs <original-dir>
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const ORIGINAL = process.argv[2];
const OUT = path.resolve('apps/web/src/modules/student/primary/theme/primary.css');
const assetMap = JSON.parse(fs.readFileSync('scripts/asset-map.json', 'utf8'));
const css = fs.readFileSync(path.join(ORIGINAL, 'css/style.css'), 'utf8');
const S = '.theme-primary';

function scope(sel) {
  sel = sel.trim();
  if (sel === ':root') return `html${S}`;
  if (/^html\b/.test(sel)) {
    // "html", "html body", "html, body" handled per selector item
    return sel.replace(/^html/, `html${S}`).replace(/(^|\s)body\b/, `$1body${S}`);
  }
  if (/^body\b/.test(sel)) return sel.replace(/^body/, `body${S}`);
  if (sel === '*') return `html${S}, ${S} *`;
  if (/^\*(::?[a-z-]+)/.test(sel)) return `html${S}${sel.slice(1)}, ${S} ${sel}`;
  return `${S} ${sel}`;
}

let removed = 0;
const root = postcss.parse(css);
root.walkAtRules('import', (r) => { r.remove(); });
root.walkRules((rule) => {
  if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
  if (rule.selectors.some((s) => s.includes('fit-frame'))) { rule.remove(); removed++; return; }
  // Asset names are renamed (kebab-case) and hashed in builds, so selectors on img[src*="island_x"]
  // become selectors on a data-art attribute the components set from the art key ("island-x-active").
  rule.selectors = rule.selectors.map(scope).map((s) =>
    s.replace(/\[src\*="([a-z]+)_([a-z]*)"\]/g, (_m, a, b) => `[data-art*="${a}-${b}"]`),
  );
});
// drop now-empty at-rules
root.walkAtRules((r) => { if (r.nodes && r.nodes.length === 0) r.remove(); });
root.walkDecls((d) => {
  if (!d.value.includes('url(')) return;
  d.value = d.value.replace(/url\((['"]?)\.\.\/(assets\/[^'")]+)\1\)/g, (m, q, p) => {
    const mapped = assetMap[decodeURIComponent(p)];
    if (!mapped) { console.warn('unmapped', p); return m; }
    return `url('../assets/${mapped}')`;
  });
});

const header = `/* Primary (Classes 1–5) theme, ported from the approved demo's css/style.css by scripts/port-css.mjs.
   Every rule is scoped under .theme-primary so it cannot clash with the Middle, High and Higher Secondary themes.
   Fit-to-frame zoom rules were removed (${removed} rules). Fonts are self-hosted (see theme/fonts.css). */\n`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, header + root.toString());
console.log('wrote', OUT, 'removed fit-frame rules:', removed);
