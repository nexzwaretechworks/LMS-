// Removes the compiler output (js/*.js, scorm-sw.js and their source maps). Only files generated
// from a TypeScript source in src/ are deleted.
import { readdirSync, rmSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const outputs = [
  ...readdirSync('src/app').filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts')).map((f) => join('js', basename(f, '.ts') + '.js')),
  ...readdirSync('src/sw').filter((f) => f.endsWith('.ts')).map((f) => basename(f, '.ts') + '.js'),
];
let removed = 0;
for (const js of outputs) {
  for (const f of [js, js + '.map']) if (existsSync(f)) { rmSync(f); removed++; }
}
console.log(`Removed ${removed} generated file(s)`);
