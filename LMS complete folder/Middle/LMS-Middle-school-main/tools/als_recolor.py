"""
ALS design-system recolour (one-off, reproducible, idempotent).

The original UI used a violet palette (#7C3AED family). The ALS design system uses:
  Deep Navy #17324D, Royal Blue #1265B5, Golden Orange #F59A23, White #FFFFFF, Light Blue #EAF4FF.

This script remaps violet/indigo UI colours to the ALS blue scale in UI chrome only:
  css/*.css, src/app.ts, src/screens/*.ts, src/components/icons.ts
It deliberately does NOT touch:
  - src/components/graphics.ts and confetti.ts (illustration artwork / animations)
  - src/data/*.ts (content identities, e.g. subject colours)
  - any line that mentions "tamil" (the Tamil subject keeps its violet identity)

Key brand colours are mapped exactly; other violet tints are hue-shifted to the ALS blue hue while keeping
their lightness, so contrast relationships stay the same.

Run from the project root:  python tools/als_recolor.py   (then rebuild: npm run build)
"""
import colorsys
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

FILES = sorted(glob.glob("css/*.css")) + ["src/app.ts", "src/components/icons.ts"] + sorted(glob.glob("src/screens/*.ts"))

EXACT = {
    "7C3AED": "1265B5", "6D28D9": "0F559B", "5B21B6": "0D4A87", "4C1D95": "17324D",
    "1E1B4B": "17324D", "9333EA": "1D74C9", "8B5CF6": "2F80D1", "A855F7": "4C95DE",
    "EDE9FE": "EAF4FF", "F1EBFF": "EAF4FF", "F5F3FF": "F3F8FE", "F5F2FF": "F3F8FE",
    "312E81": "17324D", "6B21A8": "0F559B", "581C87": "17324D", "4338CA": "1265B5",
    "4F46E5": "1265B5", "6366F1": "2F80D1",
}
EXACT_RGB = {
    (124, 58, 237): (18, 101, 181), (109, 40, 217): (15, 85, 155), (30, 27, 75): (23, 50, 77),
    (76, 29, 149): (23, 50, 77), (79, 70, 229): (18, 101, 181), (99, 102, 241): (47, 128, 209),
}
ALS_HUE = 209.5 / 360.0


def is_violet(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return 0.66 <= h <= 0.86 and s > 0.18


def shift(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    s = min(s, 0.78)
    nr, ng, nb = colorsys.hls_to_rgb(ALS_HUE, l, s)
    return round(nr * 255), round(ng * 255), round(nb * 255)


def map_hex(m):
    hx = m.group(1).upper()
    if hx in EXACT:
        return "#" + EXACT[hx]
    r, g, b = int(hx[0:2], 16), int(hx[2:4], 16), int(hx[4:6], 16)
    if not is_violet(r, g, b):
        return m.group(0)
    return "#%02X%02X%02X" % shift(r, g, b)


def map_rgb(m):
    r, g, b = int(m.group(2)), int(m.group(3)), int(m.group(4))
    if (r, g, b) in EXACT_RGB:
        nr, ng, nb = EXACT_RGB[(r, g, b)]
    elif is_violet(r, g, b):
        nr, ng, nb = shift(r, g, b)
    else:
        return m.group(0)
    return "%s(%d, %d, %d" % (m.group(1), nr, ng, nb)


HEX_RE = re.compile(r"#([0-9A-Fa-f]{6})\b")
RGB_RE = re.compile(r"(rgba?)\(\s*(\d+),\s*(\d+),\s*(\d+)")

total = 0
for path in FILES:
    with open(path, encoding="utf-8") as f:
        lines = f.read().split("\n")
    changed = 0
    out = []
    for line in lines:
        if "tamil" in line.lower():
            out.append(line)
            continue
        new = HEX_RE.sub(map_hex, line)
        new = RGB_RE.sub(map_rgb, new)
        if new != line:
            changed += 1
        out.append(new)
    if changed:
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write("\n".join(out))
        print(f"{path}: {changed} lines recoloured")
        total += changed
print("total lines:", total)
