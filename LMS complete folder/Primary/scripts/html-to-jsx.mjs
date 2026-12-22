// One-off scaffolding tool: converts sections of the original index.html into TSX components so the
// markup (and therefore the look) is carried over exactly. Output is hand-edited afterwards, so this
// script never overwrites an existing file unless --force is passed.
// Usage: node scripts/html-to-jsx.mjs <original-dir> [--force]
import fs from 'node:fs';
import path from 'node:path';
import { parseDocument } from 'htmlparser2';

const ORIGINAL = process.argv[2];
const FORCE = process.argv.includes('--force');
const MOD = path.resolve('apps/web/src/modules/student/primary');
const assetMap = JSON.parse(fs.readFileSync('scripts/asset-map.json', 'utf8'));
const doc = parseDocument(fs.readFileSync(path.join(ORIGINAL, 'index.html'), 'utf8'), { decodeEntities: true });

const VOID = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source', 'area', 'col', 'wbr']);
const INLINE = new Set(['span', 'a', 'img', 'button', 'strong', 'em', 'b', 'i', 'input', 'label', 'small', 'svg', 'select', 'textarea', 'sup', 'sub', 'br', 'code', 'mark']);
const ATTR = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', colspan: 'colSpan', rowspan: 'rowSpan', autocomplete: 'autoComplete', autofocus: 'autoFocus', viewbox: 'viewBox', 'xlink:href': 'xlinkHref', 'xmlns:xlink': 'xmlnsXlink', 'xml:space': 'xmlSpace', enterkeyhint: 'enterKeyHint', inputmode: 'inputMode', spellcheck: 'spellCheck', srcset: 'srcSet', crossorigin: 'crossOrigin', allowfullscreen: 'allowFullScreen' };
const BOOL = new Set(['disabled', 'hidden', 'checked', 'readonly', 'autofocus', 'required', 'selected', 'multiple', 'allowfullscreen']);
const NAV_ATTRS = { 'data-qz-go': 'nav', 'data-asg-nav': 'nav', 'data-live-nav': 'nav', 'data-prog-nav': 'nav', 'data-ach-nav': 'nav', 'data-ai-nav': 'nav' };
const SCREEN_ATTRS = ['data-qz-screen', 'data-asg-screen', 'data-live-screen', 'data-prog-screen', 'data-ach-screen', 'data-ai-screen'];
const ACTIVE_CLASSES = ['is-active', 'active-screen'];

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const jsStr = (s) => JSON.stringify(s);
const resolveAsset = (src) => {
  const key = decodeURIComponent(src).replace(/^\.\.\//, '');
  return assetMap[key] ?? null;
};

function styleToObject(css) {
  const parts = css.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const i = d.indexOf(':');
    const prop = d.slice(0, i).trim();
    const val = d.slice(i + 1).trim();
    const key = prop.startsWith('--') ? jsStr(prop) : camel(prop.replace(/^-ms-/, 'ms-'));
    return `${key}: ${jsStr(val)}`;
  });
  return `{{ ${parts.join(', ')} }}`;
}

function attrs(el, ctx) {
  const out = [];
  const a = { ...el.attribs };
  let screenNum = null;
  for (const s of SCREEN_ATTRS) if (a[s]) screenNum = Number(a[s]);
  if (screenNum !== null && a.class) {
    a.class = a.class.split(/\s+/).filter((c) => !ACTIVE_CLASSES.includes(c)).join(' ');
    ctx.screenClass = SCREEN_ATTRS.some((s) => s === 'data-qz-screen' && a[s]) ? 'is-active' : 'active-screen';
    a.class += ' ' + ctx.screenClass;
  }
  let onClick = null;
  for (const [k, v] of Object.entries(a)) {
    if (k === 'onclick') { onClick = 'closeModal'; continue; }
    if (NAV_ATTRS[k]) { onClick = `() => nav(${Number(v)})`; ctx.usesNav = true; out.push(`${k}=${jsStr(v)}`); continue; }
    if (k === 'data-route') { onClick = `() => go(${jsStr(v)})`; ctx.usesGo = true; out.push(`${k}=${jsStr(v)}`); continue; }
    if (k === 'data-learn-subject') { onClick = `() => go('chapter-list')`; ctx.usesGo = true; out.push(`${k}=${jsStr(v)}`); continue; }
    if (k === 'style') { out.push(`style=${styleToObject(v)}`); continue; }
    if ((k === 'src' || k === 'href') && /assets\//.test(v)) {
      const mapped = resolveAsset(v);
      if (mapped) { out.push(`${k}={img(${jsStr(mapped)})}`); ctx.usesImg = true; continue; }
      console.warn('unmapped asset', v);
    }
    let name = ATTR[k] ?? k;
    if (!k.startsWith('data-') && !k.startsWith('aria-') && name.includes('-')) name = camel(name);
    if (el.name === 'input' && k === 'value') name = 'defaultValue';
    if (el.name === 'input' && k === 'checked') name = 'defaultChecked';
    if (BOOL.has(k) && (v === '' || v === k)) { out.push(name); continue; }
    out.push(`${name}=${jsStr(v)}`);
  }
  if (onClick) out.push(`onClick={${onClick}}`);
  return { str: out.length ? ' ' + out.join(' ') : '', screenNum };
}

function textToJsx(raw, prev, next) {
  const collapsed = raw.replace(/\s+/g, ' ');
  const isInline = (n) => n && n.type === 'tag' && INLINE.has(n.name);
  if (collapsed.trim() === '') return isInline(prev) && isInline(next) ? "{' '}" : collapsed.includes('\n') || raw.includes('\n') ? '' : (isInline(prev) || isInline(next) ? "{' '}" : '');
  let t = collapsed;
  if (!prev) t = t.replace(/^ /, '');
  if (!next) t = t.replace(/ $/, '');
  const needsLiteral = /[{}<>&]/.test(t) || t.startsWith(' ') || t.endsWith(' ');
  return needsLiteral ? `{${jsStr(t)}}` : t;
}

function render(node, depth, ctx, siblings, idx) {
  const pad = '  '.repeat(depth);
  if (node.type === 'text') {
    const t = textToJsx(node.data, siblings[idx - 1], siblings[idx + 1]);
    return t ? pad + t : '';
  }
  if (node.type === 'comment') {
    const c = node.data.replace(/\*\//g, '* /').replace(/={4,}/g, '').replace(/\s+/g, ' ').trim();
    return c ? `${pad}{/* ${c} */}` : '';
  }
  if (node.type === 'script' || node.type === 'directive') return '';
  if (node.type !== 'tag') return '';
  const { str, screenNum } = attrs(node, ctx);
  const kids = node.children ?? [];
  let inner;
  if (VOID.has(node.name)) inner = null;
  else inner = kids.map((k, i) => render(k, depth + 1, ctx, kids, i)).filter(Boolean);
  let el;
  if (inner === null) el = `${pad}<${node.name}${str} />`;
  else if (inner.length === 0) el = `${pad}<${node.name}${str}></${node.name}>`;
  else if (inner.length === 1 && !inner[0].trim().startsWith('<') && !inner[0].trim().startsWith('{/*') && inner[0].trim().length < 70)
    el = `${pad}<${node.name}${str}>${inner[0].trim()}</${node.name}>`;
  else el = `${pad}<${node.name}${str}>\n${inner.join('\n')}\n${pad}</${node.name}>`;
  if (screenNum !== null) {
    ctx.screens.push(screenNum);
    return `${pad}{screen === ${screenNum} && (\n${el.split('\n').map((l) => '  ' + l).join('\n')}\n${pad})}`;
  }
  return el;
}

function find(node, pred) {
  if (pred(node)) return node;
  for (const c of node.children ?? []) { const f = find(c, pred); if (f) return f; }
  return null;
}
const byId = (id) => find(doc, (n) => n.attribs?.id === id);
const byClass = (cls) => find(doc, (n) => n.attribs?.class?.split(/\s+/).includes(cls));

const JOBS = [
  ['layout/MobileHeader.tsx', 'MobileHeader', byId('mobileTopHeader')],
  ['layout/Sidebar.tsx', 'Sidebar', byId('mainSidebarPanel')],
  ['layout/RightStatsPanel.tsx', 'RightStatsPanel', byClass('right-stats-panel')],
  ['layout/AppModal.tsx', 'AppModal', byId('lms-modal')],
  ['layout/SvgDefs.tsx', 'SvgDefs', find(doc, (n) => n.name === 'svg' && n.attribs?.['aria-hidden'] === 'true' && n.attribs?.style?.includes('width: 0'))],
  ['pages/home/HomeView.tsx', 'HomeView', byId('view-home')],
  ['pages/learning/SubjectsView.tsx', 'SubjectsView', byId('view-learning-subjects')],
  ['pages/learning/ChapterListView.tsx', 'ChapterListView', byId('view-chapter-list')],
  ['pages/learning/JourneyView.tsx', 'JourneyView', byId('view-chapter-journey')],
  ['pages/lesson/TheoryView.tsx', 'TheoryView', byId('view-theory-lesson')],
  ['pages/lesson/VideoView.tsx', 'VideoView', byId('view-video-lesson')],
  ['pages/lesson/GameView.tsx', 'GameView', byId('view-game-practice')],
  ['pages/lesson/ChallengeView.tsx', 'ChallengeView', byId('view-class-challenge')],
  ['pages/quizzes/QuizzesView.tsx', 'QuizzesView', byId('view-quiz')],
  ['pages/assignments/AssignmentsView.tsx', 'AssignmentsView', byId('view-assignments')],
  ['pages/live/LiveView.tsx', 'LiveView', byId('view-live-classes')],
  ['pages/progress/ProgressView.tsx', 'ProgressView', byId('view-progress')],
  ['pages/achievements/AchievementsView.tsx', 'AchievementsView', byId('view-achievements')],
  ['pages/ask-lumi/AskLumiView.tsx', 'AskLumiView', byId('view-ai-buddy')],
];

for (const [rel, name, node] of JOBS) {
  if (!node) { console.error('NOT FOUND', rel); continue; }
  const file = path.join(MOD, rel);
  if (fs.existsSync(file) && !FORCE) { console.log('skip (exists)', rel); continue; }
  const ctx = { screens: [], usesNav: false, usesGo: false, usesImg: false };
  // app-view sections: always rendered active (routing decides which one mounts)
  if (node.attribs?.class?.split(/\s+/).includes('app-view')) {
    node.attribs.class = node.attribs.class.split(/\s+/).filter((c) => c !== 'active').concat('active').join(' ');
  }
  const body = render(node, 2, ctx, [node], 0);
  const depth = rel.split('/').length - 1;
  const up = depth ? '../'.repeat(depth) : './';
  const imports = [];
  if (ctx.usesImg) imports.push(`import { img } from '${up}assets';`);
  const props = [];
  if (ctx.screens.length) props.push('screen');
  if (ctx.usesNav) props.push('nav');
  if (ctx.usesGo) props.push('go');
  if (body.includes('closeModal')) props.push('closeModal');
  const types = [];
  if (props.includes('screen')) types.push('screen: number');
  if (props.includes('nav')) types.push('nav: (screen: number) => void');
  if (props.includes('go')) types.push('go: (view: string) => void');
  if (props.includes('closeModal')) types.push('closeModal: () => void');
  const sig = props.length ? `{ ${props.join(', ')} }: { ${types.join('; ')} }` : '';
  const src = `${imports.join('\n')}${imports.length ? '\n\n' : ''}// Markup ported from the original demo (index.html) by scripts/html-to-jsx.mjs.\nexport function ${name}(${sig}) {\n  return (\n${body}\n  );\n}\n`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, src);
  console.log('wrote', rel, ctx.screens.length ? `(${ctx.screens.length} screens)` : '');
}
