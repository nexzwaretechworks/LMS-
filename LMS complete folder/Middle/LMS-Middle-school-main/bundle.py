"""ALS Middle School LMS - bundler entry point (TypeScript edition).

The application source now lives in src/ as TypeScript ES modules. This script keeps the
familiar `python bundle.py` workflow and simply drives the Node toolchain:

  1. Type-check the whole project (tsc, strict mode)        -> skipped with --no-check
  2. Bundle src/app.ts into dist/bundle.js (esbuild, IIFE)   -> loaded by index.html

Requirements: Node.js 18+ and `npm install` run once in the project root.

Usage:
  python bundle.py              type-check + build
  python bundle.py --no-check   build only
  python bundle.py --minify     type-check + minified build
"""
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))


def run(args):
    print("> " + " ".join(args))
    # shell=True lets Windows resolve npx.cmd / node.exe from PATH
    result = subprocess.run(" ".join(args), cwd=ROOT, shell=True)
    if result.returncode != 0:
        sys.exit(result.returncode)


def main():
    flags = set(sys.argv[1:])
    if not shutil.which("node"):
        sys.exit("Node.js was not found on PATH. Install Node.js 18+ and run `npm install`.")
    if not os.path.isdir(os.path.join(ROOT, "node_modules")):
        run(["npm", "install"])

    if "--no-check" not in flags:
        run(["npx", "tsc", "-p", "."])

    build = ["node", "scripts/build.mjs"]
    if "--minify" in flags:
        build.append("--minify")
    run(build)

    out = os.path.join(ROOT, "dist", "bundle.js")
    print("Bundle created successfully! Size:", os.path.getsize(out), "bytes")


if __name__ == "__main__":
    main()
