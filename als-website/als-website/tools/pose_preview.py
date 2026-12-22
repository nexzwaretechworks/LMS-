"""Quick static preview of the rig poses (for tuning angles; not used by the site)."""
import os, json, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', 'public', 'brand', 'hero')
rig = json.load(open(os.path.join(HERE, '..', 'src', 'config', 'hero-rig.json')))
L = {n: Image.open(os.path.join(D, f'{n}.png')).convert('RGBA') for n in ('cape', 'body', 'arm')}
CW, CH = 820, 820
OX, OY = 410 - rig['bodyPivot'][0], 410 - rig['bodyPivot'][1]
sh = lambda p: (p[0] + OX, p[1] + OY)


def layer_canvas(name):
    c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    g = rig['layers'][name]
    c.paste(L[name], (round(g['x'] + OX), round(g['y'] + OY)), L[name])
    return c


def pose(body_deg, arm_deg, cape_deg):
    bp = rig['bodyPivot']
    out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    cape = layer_canvas('cape').rotate(-cape_deg, resample=Image.BICUBIC, center=sh(rig['capeAnchor']))
    arm = layer_canvas('arm').rotate(-arm_deg, resample=Image.BICUBIC, center=sh(rig['armPivot']))
    out.alpha_composite(cape); out.alpha_composite(layer_canvas('body')); out.alpha_composite(arm)
    out = out.rotate(-body_deg, resample=Image.BICUBIC, center=sh(bp))
    return out


args = [tuple(map(float, a.split(','))) for a in sys.argv[1:]] or [(0, 0, 0), (80, -45, -20)]
sheet = Image.new('RGBA', (CW * len(args) // 2, CH // 2), (11, 29, 48, 255))
for i, (b, a, c) in enumerate(args):
    p = pose(b, a, c).resize((CW // 2, CH // 2), Image.LANCZOS)
    sheet.alpha_composite(p, (i * CW // 2, 0))
sheet.convert('RGB').save(os.path.join(HERE, 'build', 'poses.jpg'), quality=88)
