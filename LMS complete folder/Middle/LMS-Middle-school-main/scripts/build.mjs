// ALS Middle School LMS – build script
// Bundles the TypeScript sources (src/app.ts and everything it imports) into one classic
// IIFE script, dist/bundle.js, so index.html keeps working from file:/// with no CORS issues.
//
//   node scripts/build.mjs            one-off build
//   node scripts/build.mjs --watch    rebuild on change
//   node scripts/build.mjs --minify   minified production build
//
// Type checking is done separately by `tsc` (npm run typecheck); esbuild only strips types.
import * as esbuild from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const watch = process.argv.includes("--watch");
const minify = process.argv.includes("--minify");

/** @type {import('esbuild').BuildOptions} */
const options = {
  absWorkingDir: root,
  entryPoints: ["src/app.ts"],
  outfile: "dist/bundle.js",
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  charset: "utf8",
  sourcemap: "linked",
  minify,
  legalComments: "none",
  banner: { js: "// ALS Middle School LMS - Unified Offline Bundle (compiled from TypeScript – edit src/, not this file)" },
  logLevel: "info"
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log("Watching src/ for changes…");
} else {
  await esbuild.build(options);
}
