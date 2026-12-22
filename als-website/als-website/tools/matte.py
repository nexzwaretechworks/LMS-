"""Step 1: cut the superhero mascot out of its white studio background.

Input : tools/mascot-hero-reference.jpg  (the approved superhero artwork, untouched)
Output: tools/build/hero-rgba.png        (same pixels, transparent background)

Background = low-saturation, bright pixels connected to the image border
(plus the grey floor shadow under the shoes). Edge pixels get a soft alpha and
are colour-decontaminated against the local background, so spikes and the cape
hem keep their colours on the dark site background.
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'mascot-hero-reference.jpg')
OUT = os.path.join(HERE, 'build')
os.makedirs(OUT, exist_ok=True)

img = Image.open(SRC).convert('RGB')
a = np.asarray(img).astype(np.float32)
H, W, _ = a.shape
mx, mn = a.max(2), a.min(2)
sat = mx - mn
lum = a.mean(2)

# background candidates
bgish = (sat < 18) & (lum > 185) & (lum < 250.5) & (a[..., 2] - a[..., 0] >= -4)
# floor shadow below the feet: greyish, darker, only in the bottom band
yy = np.arange(H)[:, None].repeat(W, 1)
shadow = (yy > 770) & (sat < 48) & (lum > 80) & (a[..., 2] >= a[..., 1] - 6)
cand = bgish | shadow

# flood fill from the border through candidate pixels
m = Image.fromarray(np.where(cand, 255, 0).astype(np.uint8)).copy()
seeds = [(x, 0) for x in range(0, W, 40)] + [(x, H - 1) for x in range(0, W, 40)] + \
        [(0, y) for y in range(0, H, 40)] + [(W - 1, y) for y in range(0, H, 40)]
for s in seeds:
    if m.getpixel(s) == 255:
        ImageDraw.floodfill(m, s, 128)
bg = np.asarray(m) == 128
print("bg px", int(bg.sum()), "cand", int(cand.sum()))

# local background colour: blur of the background pixels only (normalised)
bgimg = np.where(bg[..., None], a, 0)
w = bg.astype(np.float32)
def blur(x, r):
    """box blur of a float/uint8 2D array (separable, edge-padded)"""
    x = np.asarray(x, np.float64)
    for axis in (0, 1):
        p = np.pad(x, [(r + 1, r) if i == axis else (0, 0) for i in range(2)], mode='edge')
        c = np.cumsum(p, axis=axis)
        hi = np.take(c, np.arange(2 * r + 1, c.shape[axis]), axis=axis)
        lo = np.take(c, np.arange(0, c.shape[axis] - 2 * r - 1), axis=axis)
        x = (hi - lo) / (2 * r + 1)
    return x.astype(np.float32)
num = np.stack([blur(bgimg[..., c], 25) for c in range(3)], -1)
den = blur(w, 25)[..., None]
bgcol = np.where(den > 1e-3, num / np.maximum(den, 1e-3), np.array([238, 236, 241], np.float32))

# soft alpha in a thin band around the cut
fg = ~bg
# keep only the character itself: the connected region that contains the chest
fgm = Image.fromarray(np.where(fg, 255, 0).astype(np.uint8)).copy()
ImageDraw.floodfill(fgm, (870, 460), 128)
fg = np.asarray(fgm) == 128
bg = ~fg
alpha = fg.astype(np.float32)
band = (np.asarray(Image.fromarray((bg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) > 0) & fg
diff = np.abs(a - bgcol).max(2)
soft = np.clip((diff - 10) / 70, 0, 1)
alpha[band] = np.maximum(soft[band], 0.0)
# remove tiny isolated speckles of alpha in the background region
alpha[bg] = 0
# slight smoothing of the alpha edge only
al_s = blur((alpha * 255).astype(np.uint8), 1) / 255
alpha = np.where(band | (np.asarray(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) == 0), np.minimum(alpha, al_s * 1.15), alpha)
alpha = np.clip(alpha, 0, 1)

# decontaminate edge colours: I = a*F + (1-a)*B  ->  F = (I - (1-a)B)/a
A = alpha[..., None]
F = np.where(A > 0.02, (a - (1 - A) * bgcol) / np.maximum(A, 0.02), a)
F = np.where((A < 1) & (A > 0), np.clip(F, 0, 255), a)

rgba = np.dstack([F, alpha * 255]).round().clip(0, 255).astype(np.uint8)
out = Image.fromarray(rgba, 'RGBA')
bbox = out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
print('bbox', bbox)
out.save(os.path.join(OUT, 'hero-rgba.png'))

# preview on the site's navy background
prev = Image.new('RGBA', out.size, (11, 29, 48, 255))
prev.alpha_composite(out)
prev.convert('RGB').save(os.path.join(OUT, 'preview-matte.jpg'), quality=88)
