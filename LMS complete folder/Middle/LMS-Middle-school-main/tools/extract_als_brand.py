"""
ALS brand asset extraction (reproducible).

Source: assets/brand/als-mascot-original.jpg  (the client-supplied ALS hedgehog mascot, unmodified)

Produces:
  assets/brand/als-logo.png         exact T-shirt logo, transparent background (resampled only, not redrawn)
  assets/brand/als-logo-3d.png      same artwork with a presentation-only 3D treatment
                                    (extrusion, soft top-left light, bevel edge, contact shadow)
  assets/brand/als-favicon-64.png   simplified favicon (logo on a rounded light tile)
  assets/brand/als-favicon-180.png  touch icon
  assets/brand/als-mascot.png       mascot cut out from the plain white background (character pixels unchanged)

Method for the logo:
  The logo is printed on a near-white shirt. Each pixel C is treated as logo colour F composited over the
  local shirt colour B:  C = a*F + (1-a)*B.  Alpha is the smallest value that keeps F inside [0,255],
  then F is recovered exactly ("un-matting"). Nothing is repainted; colours, letters and proportions come
  from the original pixels. The crop is upscaled with Lanczos resampling before un-matting so edges stay
  smooth. A soft elliptical mask removes the jacket edge that sits next to the logo on the shirt.

Run from the project root:  python tools/extract_als_brand.py
Requires Pillow and numpy.
"""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "brand", "als-mascot-original.jpg")
OUT = os.path.join(ROOT, "assets", "brand")

# Logo bounding box on the T-shirt (source pixel coordinates, 1600x901 image)
CROP = (781, 455, 884, 545)
CENTER = (829.0, 500.0)   # centre of the logo ring
RADII = (52.0, 45.5)      # ellipse that contains the whole logo; the jacket edge is cut by JACKET_LINE
SCALE = 4
# The orange jacket edge runs diagonally to the right of the logo: keep pixels left of this line
JACKET_LINE = ((870.0, 450.0), (887.0, 520.0))


def extract_logo():
    src = Image.open(SRC).convert("RGB")
    crop = src.crop(CROP)
    w, h = crop.size
    big = crop.resize((w * SCALE, h * SCALE), Image.LANCZOS)
    c = np.asarray(big).astype(np.float32)

    # Local shirt colour: heavy blur of the light pixels only (handles fabric shading)
    light = (c.min(axis=2) > 205).astype(np.float32)
    bg_sum = np.stack([np.asarray(Image.fromarray((c[..., i] * light).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))).astype(np.float32) for i in range(3)], axis=2)
    wgt = np.asarray(Image.fromarray((light * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))).astype(np.float32) / 255.0
    bg = bg_sum / np.maximum(wgt[..., None], 1e-3)
    bg = np.clip(bg, 215, 255)

    # Minimum alpha so the recovered foreground stays >= 0 per channel
    a_raw = np.clip(np.max((bg - c) / np.maximum(bg, 1.0), axis=2), 0.0, 1.0)

    # Recover foreground colour with the RAW alpha (avoids a light fringe)
    a3 = np.maximum(a_raw[..., None], 0.04)
    f = np.clip((c - (1.0 - a3) * bg) / a3, 0, 255)
    # Edge colour clean-up: low-alpha edge pixels take the colour of their opaque neighbours
    w = (a_raw ** 2).astype(np.float32)
    def blur(x, r=3):
        k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
        k /= k.sum()
        x = np.apply_along_axis(lambda v: np.convolve(v, k, mode="same"), 0, x)
        return np.apply_along_axis(lambda v: np.convolve(v, k, mode="same"), 1, x)
    den = blur(w) + 1e-4
    f_edge = np.stack([blur(f[..., i] * w) / den for i in range(3)], axis=2)
    t = np.clip(a_raw / 0.5, 0, 1)[..., None]
    f = t * f + (1 - t) * f_edge

    # Output transparency: suppress fabric noise / JPEG ringing, then rescale
    lo, hi = 0.09, 0.50
    a = np.clip((a_raw - lo) / (hi - lo), 0.0, 1.0)

    # Mask: ellipse around the ring, and cut the jacket edge on the right
    yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    cx = (CENTER[0] - CROP[0]) * SCALE
    cy = (CENTER[1] - CROP[1]) * SCALE
    d = ((xx - cx) / (RADII[0] * SCALE)) ** 2 + ((yy - cy) / (RADII[1] * SCALE)) ** 2
    ell = np.clip((1.06 - d) / 0.06, 0.0, 1.0)
    (x1, y1), (x2, y2) = JACKET_LINE
    ox = xx / SCALE + CROP[0]
    oy = yy / SCALE + CROP[1]
    line_x = x1 + (oy - y1) * (x2 - x1) / (y2 - y1)
    jacket = np.clip((line_x - 2.0 - ox) / 1.5, 0.0, 1.0)
    a = a * ell * jacket

    rgba = np.dstack([f, a * 255.0]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    img = img.crop(bbox)
    pad = 16
    canvas = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(img, (pad, pad))
    return canvas


def render_3d(logo, depth=6):
    """Presentation-only 3D: the face artwork stays the extracted logo; depth/light/shadow are added around it."""
    W, H = logo.size
    margin = 30
    out = Image.new("RGBA", (W + margin * 2, H + margin * 2 + depth), (0, 0, 0, 0))
    alpha = logo.getchannel("A")

    # Contact shadow (deep navy #17324D)
    sh = Image.new("RGBA", out.size, (23, 50, 77, 0))
    sh_a = Image.new("L", out.size, 0)
    sh_a.paste(alpha, (margin, margin + depth + 6))
    sh_a = sh_a.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * 0.34))
    sh.putalpha(sh_a)
    out = Image.alpha_composite(out, sh)

    # Extrusion: darker copies of the artwork stepped downwards
    side = logo.copy()
    arr = np.asarray(side).astype(np.float32)
    for i in range(depth, 0, -1):
        k = 0.50 + 0.18 * (1 - i / depth)
        layer = arr.copy()
        layer[..., :3] = layer[..., :3] * k + np.array([23, 50, 77]) * (1 - k) * 0.35
        lay = Image.fromarray(np.clip(layer, 0, 255).astype(np.uint8), "RGBA")
        tmp = Image.new("RGBA", out.size, (0, 0, 0, 0))
        tmp.paste(lay, (margin, margin + i), lay)
        out = Image.alpha_composite(out, tmp)

    # Face: original artwork
    face = Image.new("RGBA", out.size, (0, 0, 0, 0))
    face.paste(logo, (margin, margin), logo)

    # Soft light from the top-left + bevel highlight on upper edges (kept subtle)
    fa = np.asarray(face).astype(np.float32)
    A = fa[..., 3] / 255.0
    yy, xx = np.mgrid[0:out.size[1], 0:out.size[0]]
    grad = np.clip(1.0 - (yy - margin) / (H * 0.55), 0, 1) * 0.10
    blurred = np.asarray(face.getchannel("A").filter(ImageFilter.GaussianBlur(3.0))).astype(np.float32) / 255.0
    dy = np.zeros_like(blurred)
    dy[1:, :] = blurred[1:, :] - blurred[:-1, :]
    dx = np.zeros_like(blurred)
    dx[:, 1:] = blurred[:, 1:] - blurred[:, :-1]
    bevel = np.clip((dy + dx) * 2.0, -0.08, 0.22)
    light = np.clip(grad + bevel, -0.18, 0.32)[..., None]
    rgb = fa[..., :3]
    lit = np.where(light > 0, rgb + (255 - rgb) * light, rgb * (1 + light))
    fa[..., :3] = np.clip(lit, 0, 255)
    fa[..., 3] = A * 255
    face = Image.fromarray(fa.astype(np.uint8), "RGBA")
    out = Image.alpha_composite(out, face)
    return out.crop(out.getchannel("A").point(lambda v: 255 if v > 4 else 0).getbbox())


def make_favicon(logo, size):
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    r = int(size * 0.22)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=r * 4, fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    bg = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    tile.paste(bg, (0, 0), mask)
    inner = int(size * 0.92)
    lg = logo.copy()
    lg.thumbnail((inner, inner), Image.LANCZOS)
    tile.alpha_composite(lg, ((size - lg.width) // 2, (size - lg.height) // 2))
    return tile


def cut_mascot():
    """Remove only the plain white background connected to the image border (flood fill)."""
    src = Image.open(SRC).convert("RGB")
    arr = np.asarray(src).astype(np.int16)
    h, w, _ = arr.shape
    near_white = (arr.min(axis=2) >= 238) & ((arr.max(axis=2) - arr.min(axis=2)) <= 14)
    bg = np.zeros((h, w), dtype=bool)
    stack = [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]
    while stack:
        y, x = stack.pop()
        if y < 0 or y >= h or x < 0 or x >= w or bg[y, x] or not near_white[y, x]:
            continue
        bg[y, x] = True
        stack.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8))
    # soften the cut edge by 1px (anti-alias) without eating into the character
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.8))
    alpha = ImageChops.lighter(alpha, Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)))
    out = src.convert("RGBA")
    out.putalpha(alpha)
    return out.crop(alpha.point(lambda v: 255 if v > 10 else 0).getbbox())


if __name__ == "__main__":
    logo = extract_logo()
    logo.save(os.path.join(OUT, "als-logo.png"), optimize=True)
    l3d = render_3d(logo)
    l3d.save(os.path.join(OUT, "als-logo-3d.png"), optimize=True)
    make_favicon(logo, 64).save(os.path.join(OUT, "als-favicon-64.png"), optimize=True)
    make_favicon(logo, 180).save(os.path.join(OUT, "als-favicon-180.png"), optimize=True)
    m = cut_mascot()
    m.save(os.path.join(OUT, "als-mascot.png"), optimize=True)
    print("logo", logo.size, "3d", l3d.size, "mascot", m.size)
