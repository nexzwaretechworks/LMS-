"""
Build the 3D superhero ALS hedgehog in Blender: model, rig, skin, animate, export GLB.

Run (Blender 4.2+ / 5.x, free):
    blender -b --factory-startup --python tools/hero3d/build_hero.py -- <out.glb> [render_dir]

Everything is procedural (no hand sculpting), so it is reproducible and editable:
  * MODEL  - chubby suit body (skin-modifier mesh, subdivided) with real arms, legs,
             hands, boots; 3D head with muzzle, cheeks, nose, eyes (sclera/iris/pupil/
             highlight), eyebrows, open smile, ears; ~250 instanced 3D spikes with a
             brown-to-tan gradient; golden belt + star buckle, collar, cuffs, knee pads;
             orange cape with blue hem; the official ALS logo as a chest emblem.
  * RIG    - root, hips, spine, chest, neck, head, shoulders, upper arms, forearms, hands,
             thighs, shins, feet, and 3 x 4 cape bones (left / middle / right chains).
  * SKIN   - body: automatic (bone heat) weights; rigid parts: 100% to their bone;
             cape: smooth weights along each chain.
  * CLIPS  - Hover, Takeoff, Flight, FastFlight, BankLeft, BankRight, Climb, Dive, Land.
  * EXPORT - GLB with Draco mesh compression, WebP textures, skins and all clips.

Character conventions in Blender: faces -Y, up +Z, height ~1.0, its left side is +X.
(glTF / three.js: faces +Z, up +Y.)
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix, Euler, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0]) if argv else os.path.abspath('hero.glb')
RENDER_DIR = os.path.abspath(argv[1]) if len(argv) > 1 else None
HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
coll = scene.collection


# ------------------------------------------------------------------ materials
# Every colour below was sampled from the original artwork (tools/mascot-hero-reference.jpg).
def principled(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, vcol=False, double=False, tex=None,
               sheen=0.0, sheen_tint=(1, 1, 1), coat=0.0, sss=0.0, spec=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    def setin(key, val):
        if key in b.inputs:
            b.inputs[key].default_value = val
    if spec is not None:
        setin('Specular IOR Level', spec)
    if sheen:
        setin('Sheen Weight', sheen); setin('Sheen Tint', (*sheen_tint, 1)); setin('Sheen Roughness', 0.45)
    if coat:
        setin('Coat Weight', coat); setin('Coat Roughness', 0.08)
    if sss:
        setin('Subsurface Weight', sss); setin('Subsurface Radius', (0.6, 0.35, 0.25)); setin('Subsurface Scale', 0.02)
    if emit:
        key = 'Emission Color' if 'Emission Color' in b.inputs else 'Emission'
        b.inputs[key].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if vcol:
        a = nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(tex)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = not double
    return m


def srgb(r, g, b):
    """sRGB 0-255 -> linear 0-1 (Blender colour inputs are linear)"""
    f = lambda c: (c / 255) / 12.92 if c / 255 <= 0.04045 else (((c / 255) + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b))


def vc(r, g, b):
    """vertex colour from sRGB 0-255 (colour attributes are set in linear space)"""
    return Vector((*srgb(r, g, b), 1))


M = {
    'face': principled('FurFace', (1, 1, 1), 0.78, vcol=True, sheen=0.55, sss=0.12),           # cream face fur, blush, hairline
    'fur': principled('Fur', srgb(250, 210, 170), 0.78, sheen=0.55, sss=0.12),                  # hands
    'tufts': principled('FurTufts', (1, 1, 1), 0.85, vcol=True, sheen=0.4),
    'earout': principled('EarOuter', srgb(214, 152, 100), 0.75, sheen=0.5),
    'ear': principled('EarInner', srgb(240, 172, 136), 0.7, sss=0.2),
    'nose': principled('Nose', srgb(92, 52, 40), 0.2, coat=0.6),
    'sclera': principled('EyeWhite', srgb(252, 250, 248), 0.12, coat=0.8),
    'iris': principled('Iris', (1, 1, 1), 0.1, coat=1.0, tex=os.path.join(HERE, 'iris.png')),
    'glint': principled('EyeGlint', (1, 1, 1), 0.1, emit=(1, 1, 1), emit_strength=2.5),
    'lash': principled('LashLine', srgb(58, 32, 22), 0.6),
    'brow': principled('Brow', srgb(110, 64, 36), 0.8),
    'freckle': principled('Freckle', srgb(176, 118, 90), 0.8),
    'mouth': principled('Mouth', srgb(120, 26, 18), 0.55),
    'tongue': principled('Tongue', srgb(232, 104, 88), 0.35, coat=0.3),
    'suit': principled('Suit', (1, 1, 1), 0.42, vcol=True, sheen=0.3, sheen_tint=srgb(120, 170, 255)),
    'boot': principled('BootShaft', srgb(32, 44, 110), 0.4, sheen=0.2),
    'shoe': principled('Shoe', srgb(30, 100, 222), 0.3, coat=0.4),
    'gold': principled('Gold', srgb(255, 182, 24), 0.3, metal=0.75),
    'orange': principled('OrangeTrim', srgb(251, 150, 8), 0.32, coat=0.35),
    'darkorange': principled('OrangeDark', srgb(226, 104, 6), 0.4),
    'sole': principled('Sole', srgb(252, 178, 12), 0.38, coat=0.2),
    'spikes': principled('Spikes', (1, 1, 1), 0.82, vcol=True, spec=0.2),
    'furdeep': principled('SpikeUnder', srgb(60, 34, 18), 0.8),
    'cape': principled('Cape', (1, 1, 1), 0.3, vcol=True, double=True, sheen=0.45, sheen_tint=srgb(255, 220, 160)),
    'capecollar': principled('CapeCollar', srgb(252, 132, 8), 0.3, sheen=0.45),
    'emblem': principled('Emblem', (1, 1, 1), 0.3, coat=0.5, tex=os.path.join(HERE, 'emblem.png')),
    'star': principled('Star', srgb(118, 126, 138), 0.3, metal=0.6),
    'watch': principled('Watch', srgb(46, 58, 82), 0.3, metal=0.5),
    'strap': principled('WatchStrap', srgb(24, 26, 34), 0.5),
    'screen': principled('WatchScreen', srgb(30, 86, 190), 0.15, emit=srgb(40, 110, 220), emit_strength=0.5, coat=1.0),
}


# ------------------------------------------------------------------ mesh helpers
def obj_from_bm(name, bm, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def sphere(name, mat, center, radii, rot=(0, 0, 0), seg=None, rings=None, q=None):
    big = max(radii)
    if seg is None:
        seg, rings = (28, 16) if big > 0.06 else (20, 12) if big > 0.025 else (12, 8)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    R = q.to_matrix().to_4x4() if q is not None else Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    mtx = Matrix.Translation(center) @ R @ Matrix.Diagonal((*radii, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def torus(name, mat, center, R, r, rot=(0, 0, 0), scale=(1, 1, 1), seg=36, ring=10, rz=None, q=None):
    """ring around local Z; rz makes the cross-section taller than wide (a band)"""
    rz = r if rz is None else rz
    bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            p = Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), rz * math.sin(b)))
            row.append(bm.verts.new(p))
        verts.append(row)
    for i in range(seg):
        for j in range(ring):
            a, b2 = verts[i][j], verts[(i + 1) % seg][j]
            c, d = verts[(i + 1) % seg][(j + 1) % ring], verts[i][(j + 1) % ring]
            bm.faces.new((a, b2, c, d))
    Rm = q.to_matrix().to_4x4() if q is not None else Euler([math.radians(x) for x in rot], 'XYZ').to_matrix().to_4x4()
    mtx = Matrix.Translation(center) @ Rm @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mat)


def capsule(name, mat, a, b, r, seg=10):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=8, radius=1.0)
    mtx = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((r, r, d.length / 2 + r, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def tube(name, mat, pts, r, seg=8):
    """a smooth tube through a list of points (piping, lash lines, brows)"""
    pts = [Vector(p) for p in pts]
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = t.cross(Vector((0, 0, 1)))
        if n.length < 1e-3:
            n = t.cross(Vector((1, 0, 0)))
        n.normalize(); bnx = t.cross(n)
        rr = r * (0.55 + 0.45 * math.sin(math.pi * (i / (len(pts) - 1)) * 1.0 + 0.0)) if len(pts) > 2 and name.startswith(('Lash', 'Brow')) else r
        rings.append([bm.verts.new(p + (n * math.cos(2 * math.pi * k / seg) + bnx * math.sin(2 * math.pi * k / seg)) * rr) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    for ring in (rings[0], rings[-1]):
        bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mat)


def rounded_box(name, mat, half, bevel, center, rot=(0, 0, 0), q=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(half[0] * 2, half[1] * 2, half[2] * 2), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES', profile=0.5)
    Rm = q.to_matrix().to_4x4() if q is not None else Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ Rm, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def half_band(name, mat, center, R, r, tilt=0.0, seg=20, ring=8, squash=0.62):
    """a strap arching over the top of a shoe"""
    bm = bmesh.new()
    rows = []
    for i in range(seg + 1):
        a = math.pi * i / seg
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            rr = R + r * math.cos(b)
            row.append(bm.verts.new((rr * math.cos(a), r * math.sin(b) * 2.2, rr * math.sin(a) * squash)))
        rows.append(row)
    for i in range(seg):
        for j in range(ring):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % ring], rows[i][(j + 1) % ring]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mtx = Matrix.Translation(center) @ Euler((math.radians(tilt), 0, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def star(name, mat, center, R, r, depth, q):
    bm = bmesh.new()
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = R if i % 2 == 0 else r
        pts.append(bm.verts.new((rr * math.cos(a), 0, rr * math.sin(a))))
    f = bm.faces.new(pts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, -depth, 0))
    bmesh.ops.scale(bm, vec=(0.82, 1, 0.82), verts=top)   # bevelled, raised star
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ q.to_matrix().to_4x4(), verts=bm.verts)
    return obj_from_bm(name, bm, mat, smooth=False)


def frame_from_normal(n):
    """orthonormal frame (right, up, fwd) with fwd = surface normal (pointing out of the face)"""
    fwd = Vector(n).normalized()
    up = (Vector((0, 0, 1)) - fwd * fwd.z).normalized()
    right = up.cross(fwd).normalized()
    return right, up, fwd


def frame_quat(n):
    """rotation taking local -Y (front) onto n, local Z to 'up'"""
    right, up, fwd = frame_from_normal(n)
    m = Matrix((right, -fwd, up)).transposed()   # columns: local X, Y, Z in world
    return m.to_quaternion()


def surface(ob, x, z, y0=-1.0):
    """point and normal where a ray from the front (-Y) hits ob at (x, z)"""
    for k in range(30):
        hit, loc, nrm, _ = ob.ray_cast(Vector((x * 0.97 ** k, y0, z)), Vector((0, 1, 0)))
        if hit:
            return loc, nrm
    raise RuntimeError(f'no surface at {x:.3f}, {z:.3f} on {ob.name}')


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


# ------------------------------------------------------------------ body (skin modifier): stocky, as in the artwork
def build_body():
    V, E = [], []
    def v(co, rad):
        V.append((Vector(co), rad)); return len(V) - 1
    hips = v((0, 0.005, 0.300), (0.168, 0.146))
    belly = v((0, -0.012, 0.385), (0.182, 0.164))
    chest = v((0, 0.0, 0.475), (0.172, 0.146))
    neck = v((0, 0.012, 0.570), (0.098, 0.092))
    E += [(hips, belly), (belly, chest), (chest, neck)]
    for s in (1, -1):
        sh = v((0.142 * s, 0.0, 0.530), (0.080, 0.080))
        el = v((0.255 * s, 0.0, 0.440), (0.063, 0.063))
        wr = v((0.335 * s, 0.0, 0.370), (0.050, 0.050))
        E += [(chest, sh), (sh, el), (el, wr)]
        hp = v((0.084 * s, 0.0, 0.255), (0.098, 0.098))
        kn = v((0.092 * s, -0.005, 0.158), (0.082, 0.082))
        an = v((0.092 * s, 0.0, 0.092), (0.070, 0.070))
        E += [(hips, hp), (hp, kn), (kn, an)]
    me = bpy.data.meshes.new('BodySkin')
    me.from_pydata([c for c, _ in V], E, [])
    ob = bpy.data.objects.new('Body', me)
    coll.objects.link(ob)
    sk = ob.modifiers.new('Skin', 'SKIN')
    sk.use_smooth_shade = True
    for i, (_, rad) in enumerate(V):
        me.skin_vertices[0].data[i].radius = rad
    me.skin_vertices[0].data[hips].use_root = True
    ss = ob.modifiers.new('Subsurf', 'SUBSURF')
    ss.levels = 3
    apply_mods(ob)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    ob.data.materials.clear()
    ob.data.materials.append(M['suit'])
    # royal-blue suit with the artwork's darker navy panelling (soft mottled patches)
    from mathutils import noise
    ca = ob.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    base, dark, light = vc(18, 96, 222), vc(22, 44, 140), vc(40, 120, 235)
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            co = ob.data.vertices[ob.data.loops[li].vertex_index].co
            n1 = noise.noise(co * 9.0 + Vector((3.1, 1.7, 0.4)))
            n2 = noise.noise(co * 22.0)
            k = max(0.0, min(1.0, 0.5 + 0.9 * n1 + 0.25 * n2))
            c = base.lerp(dark, max(0.0, (k - 0.55) * 1.8)) if k > 0.55 else base.lerp(light, (0.55 - k) * 0.6)
            ca.data[li].color = c
    return ob


body = build_body()
for zz in (0.30, 0.385, 0.475, 0.53):
    xs = [v.co.x for v in body.data.vertices if abs(v.co.z - zz) < 0.006 and abs(v.co.x) < 0.25]
    ys = [v.co.y for v in body.data.vertices if abs(v.co.z - zz) < 0.006 and abs(v.co.x) < 0.25]
    print(f'body at z={zz}: half-width {max(xs):.3f}, front {min(ys):.3f}, back {max(ys):.3f}')

# ------------------------------------------------------------------ rig
arm_data = bpy.data.armatures.new('HeroRig')
rig = bpy.data.objects.new('HeroRig', arm_data)
coll.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
EB = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False, deform=True):
    b = EB.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    b.roll = 0
    if parent:
        b.parent = EB[parent]
        b.use_connect = connect
    b.use_deform = deform
    return b


bone('root', (0, 0, 0), (0, -0.12, 0), deform=False)
bone('hips', (0, 0, 0.27), (0, 0, 0.385), 'root')
bone('spine', (0, 0, 0.385), (0, 0, 0.475), 'hips', True)
bone('chest', (0, 0, 0.475), (0, 0, 0.565), 'spine', True)
bone('neck', (0, 0.012, 0.565), (0, 0.012, 0.62), 'chest', True)
bone('head', (0, 0.012, 0.62), (0, 0.012, 0.97), 'neck', True)
HAND = {}
for s, side in ((1, 'L'), (-1, 'R')):
    bone(f'shoulder.{side}', (0.03 * s, 0, 0.54), (0.142 * s, 0, 0.530), 'chest')
    bone(f'upper_arm.{side}', (0.142 * s, 0, 0.530), (0.255 * s, 0, 0.440), f'shoulder.{side}', True)
    bone(f'forearm.{side}', (0.255 * s, 0, 0.440), (0.335 * s, 0, 0.370), f'upper_arm.{side}', True)
    bone(f'hand.{side}', (0.335 * s, 0, 0.370), (0.400 * s, 0, 0.312), f'forearm.{side}', True)
    hd = (Vector((0.400 * s, 0, 0.312)) - Vector((0.335 * s, 0, 0.370))).normalized()
    kn = Vector((0.335 * s, 0, 0.370)) + hd * 0.050
    HAND[side] = (hd, kn)
    bone(f'fingers.{side}', kn, kn + hd * 0.055, f'hand.{side}')     # new: curls the fingers into a fist
    bone(f'thigh.{side}', (0.082 * s, 0, 0.255), (0.090 * s, -0.005, 0.158), 'hips')
    bone(f'shin.{side}', (0.090 * s, -0.005, 0.158), (0.090 * s, 0, 0.092), f'thigh.{side}', True)
    bone(f'foot.{side}', (0.090 * s, 0, 0.092), (0.090 * s, -0.11, 0.030), f'shin.{side}', True)

# cape: 3 chains x 4 bones; long, full and deeply folded like the artwork's satin cape
CAPE_TOP, CAPE_BOT = 0.565, 0.030
CAPE_FOLDS = 5.0
def cape_halfw(t):
    return 0.18 + t * 0.46


def cape_point(u, t):
    halfw = cape_halfw(t)
    z = CAPE_TOP - t * (CAPE_TOP - CAPE_BOT)
    hem = max(0.0, (t - 0.78) / 0.22)
    z += 0.028 * hem * math.sin(u * math.pi * CAPE_FOLDS + 2.2)          # scalloped hem
    y = 0.150 + t * 0.12 + 0.060 * (1 - u * u) * (0.4 + 0.6 * t) + 0.07 * t * t
    y += 0.046 * t * math.sin(u * math.pi * CAPE_FOLDS + 0.6)             # deep vertical folds
    return Vector((u * halfw, y, z))


CHAINS = {'L': 0.62, 'M': 0.0, 'R': -0.62}
for cname, u in CHAINS.items():
    prev = 'chest'
    for i in range(4):
        h, t = cape_point(u, i / 4), cape_point(u, (i + 1) / 4)
        bone(f'cape.{cname}{i + 1}', h, t, prev, connect=i > 0)
        prev = f'cape.{cname}{i + 1}'

bpy.ops.object.mode_set(mode='OBJECT')
REST = {b.name: b.matrix_local.copy() for b in arm_data.bones}
HEAD_POS = {b.name: b.head_local.copy() for b in arm_data.bones}
TAIL_POS = {b.name: b.tail_local.copy() for b in arm_data.bones}

# ------------------------------------------------------------------ skin body with automatic weights
NODEFORM = lambda n: n.startswith('cape') or n.startswith('fingers') or n in ('root', 'shoulder.L', 'shoulder.R')
for b in arm_data.bones:
    if NODEFORM(b.name):
        b.use_deform = False
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm_data.bones:
    if b.name != 'root':
        b.use_deform = True

# ------------------------------------------------------------------ rigid parts
rigid = []
def part(ob, bone_name):
    rigid.append((ob, bone_name)); return ob


# ---------------- head: wide round skull, big soft lower cheeks, short pointed muzzle (the artwork's face)
HC = Vector((0, 0.0, 0.775))
def muzzle():
    """short, soft, slightly upturned muzzle that tapers to the nose"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1.0)
    c = Vector((0, -0.150, 0.722))
    for v in bm.verts:
        p = Vector((v.co.x * 0.088, v.co.y * 0.100, v.co.z * 0.072))
        t = max(0.0, min(1.0, (-p.y + 0.01) / 0.11))
        k = 1 - 0.50 * t ** 1.3
        v.co = c + Vector((p.x * k, p.y, p.z * k + 0.012 * t * t))
    return obj_from_bm('Muzzle', bm, M['face'])


def fuse(objs, name, voxel=0.0085):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = objs[0]
    ob.name = name
    rm = ob.modifiers.new('Remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel
    sm = ob.modifiers.new('Smooth', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 12
    dc = ob.modifiers.new('Decimate', 'DECIMATE'); dc.ratio = 0.45
    sm2 = ob.modifiers.new('Smooth2', 'SMOOTH'); sm2.factor = 0.35; sm2.iterations = 3
    apply_mods(ob)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    ob.data.materials.clear(); ob.data.materials.append(M['face'])
    return ob


head_parts = [sphere('Skull', M['face'], HC + Vector((0, 0.01, 0.015)), (0.212, 0.196, 0.202), seg=40, rings=28), muzzle()]
for s in (1, -1):
    # the artwork's face is widest at the cheeks, low on the head (pear shape)
    head_parts.append(sphere(f'Cheek{s}', M['face'], (0.118 * s, -0.068, 0.684), (0.128, 0.112, 0.106), seg=32, rings=20))
    head_parts.append(sphere(f'Jowl{s}', M['face'], (0.060 * s, -0.122, 0.650), (0.080, 0.070, 0.060), seg=28, rings=16))
head_parts.append(sphere('Chin', M['face'], (0, -0.112, 0.622), (0.080, 0.070, 0.050), seg=28, rings=16))
head = fuse(head_parts, 'HeadFur')

# open smile: cut a wide D-shaped mouth into the face (boolean); the cut faces become the mouth interior
mloc, mn = surface(head, 0.0, 0.655)
cut = sphere('MouthCut', M['mouth'], mloc + Vector((0, 0.010, -0.004)), (0.070, 0.052, 0.042), rot=(-12, 0, 0), seg=40, rings=24)
# flatten the top of the cutter into the upper-lip line (gently curving up at the corners)
for vtx in cut.data.vertices:
    rel = vtx.co - (mloc + Vector((0, 0.010, 0)))
    top = 0.010 + 0.022 * (rel.x / 0.070) ** 2
    if rel.z > top:
        vtx.co.z = mloc.z + top
bo = head.modifiers.new('Mouth', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cut
if hasattr(bo, 'solver'):
    bo.solver = 'EXACT'
if hasattr(bo, 'material_mode'):
    bo.material_mode = 'TRANSFER'
apply_mods(head)
bpy.data.objects.remove(cut)
part(head, 'head')
part(sphere('Tongue', M['tongue'], mloc + Vector((0, 0.030, -0.022)), (0.036, 0.032, 0.016), rot=(-10, 0, 0)), 'head')
part(sphere('MouthBack', M['mouth'], mloc + Vector((0, 0.045, -0.004)), (0.052, 0.012, 0.03)), 'head')

# face colours: cream, pink blush on the cheeks, warmer tan at the hairline and round the muzzle
ca = head.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
cream, blush, tan, muzz = vc(248, 210, 172), vc(246, 182, 152), vc(190, 124, 78), vc(246, 212, 178)
from mathutils import noise as _noise
for poly in head.data.polygons:
    for li in poly.loop_indices:
        co = head.data.vertices[head.data.loops[li].vertex_index].co
        c = cream.copy()
        for s in (1, -1):
            d = (co - Vector((0.125 * s, -0.150, 0.690))).length
            c = c.lerp(blush, max(0.0, 1 - d / 0.075) * 0.75)
        c = c.lerp(muzz, max(0.0, 1 - (co - Vector((0, -0.215, 0.722))).length / 0.06) * 0.6)
        hair = max(0.0, min(1.0, (co.z - 0.905) / 0.04)) * (1.0 if co.y < 0.05 else 0.6)
        c = c.lerp(tan, hair * 0.85)
        c = c.lerp(vc(52, 30, 16), max(0.0, min(1.0, (co.y - 0.02) / 0.07)))   # dark brown under the spikes
        g = 1 + 0.05 * _noise.noise(co * 160.0) + 0.03 * _noise.noise(co * 40.0)
        ca.data[li].color = Vector((min(1, c.x * g), min(1, c.y * g), min(1, c.z * g), 1))

# nose: small, glossy, rounded-triangular, on the tip of the muzzle
nloc, nn = surface(head, 0.0, 0.736)
part(sphere('Nose', M['nose'], nloc + Vector((0, 0.004, 0.003)), (0.031, 0.022, 0.023), seg=24, rings=14), 'head')
part(sphere('NoseTop', M['nose'], nloc + Vector((0, 0.002, 0.011)), (0.026, 0.017, 0.013), seg=20, rings=12), 'head')
part(sphere('NoseGlint', M['glint'], nloc + Vector((0.009, -0.020, 0.018)), (0.008, 0.003, 0.005), seg=10, rings=6), 'head')
# freckles on the muzzle sides
for s in (1, -1):
    for (fx, fz) in ((0.048, 0.708), (0.060, 0.718), (0.054, 0.700)):
        p, n = surface(head, fx * s, fz)
        part(sphere('Freckle', M['freckle'], p - n * 0.001, (0.0035, 0.0035, 0.0035), seg=8, rings=6), 'head')

# smile corners curling up into the cheeks
for s in (1, -1):
    pts = []
    for k in range(5):
        t = k / 4
        x = (0.058 + 0.016 * t) * s
        z = mloc.z + 0.010 + 0.016 * t * t
        p, n = surface(head, x, z)
        pts.append(p - n * 0.0015)
    part(tube(f'SmileLine{s}', M['brow'], pts, 0.0032), 'head')

# eyes: big, set INTO the face (not bulging): white, textured amber-brown iris with a big pupil,
# two highlights, a thick dark upper lash line and thin arched brows (as in the artwork)
EYE_X, EYE_Z = 0.090, 0.795
for s in (1, -1):
    p, n = surface(head, EYE_X * s, EYE_Z)
    right, up, fwd = frame_from_normal(n)
    fwd = (fwd + Vector((0, -0.35, 0))).normalized()                 # eyes look forward, not sideways
    right, up, fwd = frame_from_normal(fwd)
    q = frame_quat(fwd)
    RX, RZ, RY = 0.047, 0.053, 0.029
    cen = p - fwd * 0.013
    part(sphere(f'Eye{s}', M['sclera'], cen, (RX, RY, RZ), q=q, seg=32, rings=20), 'head')
    # iris + pupil: a textured cap lying on the eye surface
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    IR, NR, NS = 0.034, 8, 32
    rows = []
    for i in range(NR + 1):
        r = i / NR
        row = []
        for j in range(NS if i else 1):
            th = 2 * math.pi * j / NS
            a, b = IR * r * math.cos(th), IR * 1.06 * r * math.sin(th)
            a2, b2 = a / RX, b / RZ
            c = RY * math.sqrt(max(0.0, 1 - a2 * a2 - b2 * b2)) * 1.012 + 0.0015 * (1 - r * r)
            row.append((bm.verts.new(cen + right * a + up * b + fwd * c), 0.5 + 0.5 * r * math.cos(th), 0.5 + 0.5 * r * math.sin(th)))
        rows.append(row)
    for j in range(NS):
        f = bm.faces.new((rows[0][0][0], rows[1][j][0], rows[1][(j + 1) % NS][0]))
        for l, (_, u, v) in zip(f.loops, (rows[0][0], rows[1][j], rows[1][(j + 1) % NS])):
            l[uvl].uv = (u, v)
    for i in range(1, NR):
        for j in range(NS):
            quad = (rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % NS], rows[i][(j + 1) % NS])
            f = bm.faces.new([x[0] for x in quad])
            for l, (_, u, v) in zip(f.loops, quad):
                l[uvl].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.dot(fwd) < 0:
            f.normal_flip()
    part(obj_from_bm(f'Iris{s}', bm, M['iris']), 'head')
    top = cen + fwd * (RY + 0.004)
    part(sphere(f'Glint{s}', M['glint'], top + right * 0.012 + up * 0.016, (0.010, 0.004, 0.012), q=q, seg=12, rings=8), 'head')
    part(sphere(f'Glint2{s}', M['glint'], top - right * 0.012 - up * 0.014, (0.005, 0.003, 0.005), q=q, seg=8, rings=6), 'head')
    # upper lash line hugging the top of the eye, flicking out at the outer corner
    lash = []
    for k in range(11):
        th = math.radians(12 + 160 * k / 10)
        a, b = RX * 1.03 * math.cos(th), RZ * 1.03 * math.sin(th)
        a2, b2 = a / (RX * 1.08), b / (RZ * 1.08)
        c = RY * math.sqrt(max(0.0, 1 - a2 * a2 - b2 * b2)) + 0.003
        lash.append(cen + right * a + up * b + fwd * c)
    part(tube(f'Lash{s}', M['lash'], lash, 0.0065), 'head')
    # thin arched brow well above the eye
    brow = []
    for k in range(7):
        t = k / 6
        x = (0.058 + 0.058 * t) * s
        z = 0.868 + 0.020 * math.sin(math.pi * (0.25 + 0.75 * t)) - 0.010 * t
        bp, bn = surface(head, x, z)
        brow.append(bp + bn * 0.002)
    part(tube(f'Brow{s}', M['brow'], brow, 0.0042), 'head')

# ears: round, at the top sides of the head, tan outside with a salmon-pink inside
for s in (1, -1):
    ec = Vector((0.172 * s, -0.020, 0.918))
    qe = Euler((math.radians(-8), math.radians(-32 * s), math.radians(-14 * s)), 'XYZ').to_quaternion()
    part(sphere(f'Ear{s}', M['earout'], ec, (0.064, 0.034, 0.066), q=qe), 'head')
    part(sphere(f'EarIn{s}', M['ear'], ec + qe @ Vector((0, -0.016, -0.004)), (0.044, 0.020, 0.046), q=qe), 'head')

# soft fur fluff on the cheek and jaw silhouette (the artwork's fuzzy face edge)
def build_tufts():
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    base, tip = vc(246, 206, 168), vc(255, 236, 214)
    me = head.data
    n = 0
    for v in me.vertices:
        co, nr = v.co, v.normal
        side = abs(nr.x) > 0.80 and 0.61 < co.z < 0.74 and -0.09 < co.y < 0.03
        if not side or random.random() > 0.22:
            continue
        d = (nr + Vector((0, 0.35, -0.55))).normalized()
        length = random.uniform(0.016, 0.026)
        res = bmesh.ops.create_cone(bm, cap_ends=False, cap_tris=False, segments=6, radius1=random.uniform(0.012, 0.016), radius2=0.0, depth=length)
        q = Vector((0, 0, 1)).rotation_difference(d)
        bmesh.ops.transform(bm, verts=res['verts'], matrix=Matrix.Translation(co + d * (length / 2 - 0.006)) @ q.to_matrix().to_4x4())
        for f in {f for vv in res['verts'] for f in vv.link_faces}:
            for l in f.loops:
                h = max(0.0, min(1.0, (l.vert.co - co).dot(d) / length))
                l[col] = base.lerp(tip, h)
        n += 1
    print('tufts:', n)
    return obj_from_bm('Tufts', bm, M['tufts'])


# (cheek tufts tried and dropped: at website size they read as extra spikes, not fluff)


# spikes (from the Meshy 360 frames): one big, nearly round "urchin" mass over the head AND the upper back,
# down to chest height behind; thousands of short, radiating quills, brown with pale cream tips.
EARS = [Vector((0.172 * s, -0.020, 0.918)) for s in (1, -1)]
HEAD_MASS = (Vector((0, 0.045, 0.785)), Vector((0.224, 0.218, 0.212)))
BACK_MASS = (Vector((0, 0.115, 0.585)), Vector((0.205, 0.140, 0.165)))
def build_spikes(mass, N, lmin, lmax, keep, name, seed):
    rnd = random.Random(seed)
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    root, body_c, tipc = vc(38, 20, 9), vc(92, 52, 22), vc(236, 206, 160)
    C, R = mass
    golden = math.pi * (3 - math.sqrt(5))
    n = 0
    for i in range(N):
        zf = 1 - 2 * (i + 0.5) / N
        r = math.sqrt(1 - zf * zf)
        th = golden * i
        d = Vector((math.cos(th) * r, math.sin(th) * r, zf))
        p = C + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * 0.97
        nrm = Vector((d.x / R.x, d.y / R.y, d.z / R.z)).normalized()
        if not keep(p, nrm) or any((p - e).length < 0.062 for e in EARS):
            continue
        dirv = (nrm + Vector((0, 0.22, 0.12))).normalized()
        length = rnd.uniform(lmin, lmax)
        rad = rnd.uniform(0.0125, 0.0165)
        tip = p + dirv * length
        if tip.y < -0.10 and tip.z < 0.97:             # no quill may reach over the face
            continue
        n += 1
        q = Vector((0, 0, 1)).rotation_difference(dirv)
        res = bmesh.ops.create_cone(bm, cap_ends=False, cap_tris=False, segments=5, radius1=rad, radius2=0.0, depth=length)
        vs = res['verts']
        bmesh.ops.transform(bm, verts=vs, matrix=Matrix.Translation(p + dirv * (length / 2 - 0.012)) @ q.to_matrix().to_4x4())
        jit = rnd.uniform(0.86, 1.12)
        for f in {f for v in vs for f in v.link_faces}:
            for l in f.loops:
                h = max(0.0, min(1.0, (l.vert.co - p).dot(dirv) / length))
                if h < 0.30:
                    c = root.lerp(body_c, h / 0.30)
                elif h < 0.68:
                    c = body_c
                elif h < 0.86:
                    c = body_c.lerp(tipc, (h - 0.68) / 0.18)
                else:
                    c = tipc
                l[col] = Vector((min(1, c.x * jit), min(1, c.y * jit), min(1, c.z * jit), 1))
    print(name, 'quills:', n)
    return obj_from_bm(name, bm, M['spikes'], smooth=True)


def keep_head(p, n):
    if p.y < 0.02 and p.z < 0.935 and abs(p.x) < 0.19:   # the face (spikes frame it at the sides and top)
        return False
    if p.y < -0.06 and p.z < 0.95:
        return False
    if p.z < 0.62 and p.y < 0.06:                          # nothing under the chin
        return False
    return True


part(build_spikes(HEAD_MASS, 1900, 0.075, 0.118, keep_head, 'SpikesHead', 11), 'head')
part(build_spikes(BACK_MASS, 1000, 0.070, 0.105, lambda p, n: p.y > 0.05 and p.z > 0.44, 'SpikesBack', 12), 'chest')
# dark under-layer of the back mass, so gaps between quills read dark (as on the Meshy model)
_ub = sphere('SpikeUnder', M['furdeep'], BACK_MASS[0], BACK_MASS[1] * 0.97, seg=28, rings=16)
part(_ub, 'chest')

# ---------------- hands: chubby cream hands with fingers on their own bone (fists for flight)
for s, side in ((1, 'L'), (-1, 'R')):
    w = HEAD_POS[f'hand.{side}']
    d, kn = HAND[side]
    c = w + d * 0.034
    qh = Vector((0, 0, 1)).rotation_difference(d)
    part(sphere(f'Palm{side}', M['fur'], c, (0.046, 0.032, 0.040), q=qh @ Euler((0, 0, 0), 'XYZ').to_quaternion()), f'hand.{side}')
    side_ax = Vector((-d.z, 0, d.x)).normalized() * s
    for k, fan in enumerate((-0.28, -0.09, 0.10, 0.29)):
        fd = (d * math.cos(fan) + side_ax * math.sin(fan)).normalized()
        a = kn + side_ax * (fan * 0.085)
        part(capsule(f'Finger{side}{k}', M['fur'], a, a + fd * (0.046 if abs(fan) < 0.2 else 0.038), 0.0165), f'fingers.{side}')
    part(capsule(f'Thumb{side}', M['fur'], c - side_ax * 0.034, c - side_ax * 0.060 + d * 0.022 + Vector((0, -0.016, 0)), 0.0165), f'hand.{side}')
    # orange wrist cuff (wide band), as in the artwork
    qc = Vector((0, 0, 1)).rotation_difference(d)
    part(torus(f'Cuff{side}', M['orange'], w - d * 0.022, 0.051, 0.009, rz=0.018, q=qc), f'forearm.{side}')
    if side == 'R':
        # smartwatch: dark strap, rounded slate case, blue screen with a white graduation cap
        wc = w - d * 0.060
        part(torus('WatchBand', M['strap'], wc, 0.050, 0.007, rz=0.015, q=qc), 'forearm.R')
        qf = frame_quat(Vector((0.25, -1, 0.15)).normalized())
        cpos = wc + Vector((0.0, -0.056, 0.0))
        part(rounded_box('WatchCase', M['watch'], (0.034, 0.012, 0.038), 0.010, cpos, q=qf), 'forearm.R')
        sp = cpos + qf @ Vector((0, -0.011, 0))
        part(rounded_box('WatchScreen', M['screen'], (0.027, 0.003, 0.030), 0.007, sp, q=qf), 'forearm.R')
        part(rounded_box('WatchCap', M['glint'], (0.013, 0.0015, 0.004), 0.0012, sp + qf @ Vector((0, -0.003, 0.004)), q=qf), 'forearm.R')
        part(rounded_box('WatchCap2', M['glint'], (0.0065, 0.0015, 0.006), 0.0012, sp + qf @ Vector((0, -0.003, -0.003)), q=qf), 'forearm.R')

# ---------------- legs: orange knee pads, navy boot shafts, chunky royal-blue boots with golden soles and straps
for s, side in ((1, 'L'), (-1, 'R')):
    kp, kn_ = surface(body, 0.090 * s, 0.165)
    qk = frame_quat(kn_)
    part(rounded_box(f'Knee{side}', M['orange'], (0.046, 0.010, 0.040), 0.011, kp - kn_ * 0.001, q=qk), 'shin.' + side)
    part(torus(f'KneeRim{side}', M['darkorange'], kp + kn_ * 0.004, 0.044, 0.006, q=qk @ Euler((math.radians(90), 0, 0), 'XYZ').to_quaternion(), scale=(1.05, 0.92, 1)), 'shin.' + side)
    a = HEAD_POS[f'foot.{side}']
    part(capsule(f'BootShaft{side}', M['boot'], (a.x, a.y + 0.004, 0.085), (a.x, a.y + 0.002, 0.120), 0.070), f'shin.{side}')
    part(torus(f'BootRim{side}', M['orange'], (a.x, a.y + 0.003, 0.138), 0.068, 0.008, rz=0.010), f'shin.{side}')
    part(sphere(f'Boot{side}', M['shoe'], (a.x, a.y - 0.048, 0.064), (0.088, 0.132, 0.068)), f'foot.{side}')
    part(sphere(f'Toe{side}', M['shoe'], (a.x, a.y - 0.122, 0.052), (0.072, 0.066, 0.050)), f'foot.{side}')
    part(sphere(f'Sole{side}', M['sole'], (a.x, a.y - 0.048, 0.020), (0.095, 0.144, 0.030)), f'foot.{side}')
    part(torus(f'SoleRim{side}', M['sole'], (a.x, a.y - 0.048, 0.034), 1.0, 0.013, rz=0.016, scale=(0.091, 0.139, 1)), f'foot.{side}')
    for k, sy in enumerate((-0.040, -0.088)):
        part(half_band(f'Strap{side}{k}', M['sole'], (a.x, a.y + sy, 0.044), 0.084 - k * 0.006, 0.0095, tilt=-14 - k * 10), f'foot.{side}')
    part(sphere(f'Heel{side}', M['orange'], (a.x, a.y + 0.062, 0.052), (0.054, 0.022, 0.036)), f'foot.{side}')

# ---------------- suit details
def on_body(x, z, lift=0.004):
    p, n = surface(body, x, z)
    return p + n * lift, n


# orange piping: from the shoulder down the side of the chest to the belt
for sd in (1, -1):
    pts = []
    for k in range(10):
        t = k / 9
        x = (0.105 + 0.055 * math.sin(t * math.pi * 0.8)) * sd
        z = 0.548 - t * 0.205
        pts.append(on_body(x, z, 0.003)[0])
    part(tube('Piping', M['orange'], pts, 0.0065), 'chest')

for s_, side in ((1, 'L'), (-1, 'R')):
    for bname in (f'upper_arm.{side}', f'forearm.{side}'):
        h0, t0 = HEAD_POS[bname], TAIL_POS[bname]
        dd = (t0 - h0).normalized()
        out = (Vector((0, 0, 1)) - dd * dd.z).normalized()               # top / outer face of the sleeve
        pts = []
        for k in range(7):
            P = h0.lerp(t0, 0.06 + 0.88 * k / 6)
            hit, loc, nrm, _ = body.ray_cast(P + out * 0.3, -out)
            if hit and (loc - P).length < 0.11:              # only this sleeve, never the hips below
                pts.append(loc + nrm * 0.003)
        if len(pts) > 2:
            part(tube(f'SleeveStripe{side}', M['orange'], pts, 0.0095), bname)

# shoulder pieces where the cape is fastened (golden-orange), and the cape's rolled collar
for s in (1, -1):
    part(sphere(f'Shoulder{s}', M['orange'], (0.120 * s, 0.010, 0.560), (0.075, 0.080, 0.032), rot=(0, -24 * s, 0)), 'chest')
part(torus('CapeCollar', M['capecollar'], (0, 0.024, 0.574), 0.112, 0.030, scale=(1.10, 1.0, 1.0), rz=0.024), 'chest')
part(torus('CollarTrim', M['gold'], (0, 0.012, 0.552), 0.118, 0.007, scale=(1.08, 1.0, 1.0)), 'chest')

# chest emblem: a large white disc with the official ALS logo, shaped to the chest, with a gold rim
EC, ER = Vector((0.0, 0, 0.455)), 0.108
def build_emblem():
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    NR, NS = 10, 48
    rows = []
    for i in range(NR + 1):
        r = i / NR
        row = []
        for j in range(NS if i else 1):
            th = 2 * math.pi * j / NS
            x, z = EC.x + ER * r * math.cos(th), EC.z + ER * 0.92 * r * math.sin(th)
            p, _ = on_body(x, z, 0.006 + 0.006 * (1 - r * r))
            row.append((bm.verts.new(p), 0.5 + 0.5 * r * math.cos(th), 0.5 + 0.5 * r * math.sin(th)))
        rows.append(row)
    for j in range(NS):
        tri = (rows[0][0], rows[1][j], rows[1][(j + 1) % NS])
        f = bm.faces.new([x[0] for x in tri])
        for l, (_, u, v) in zip(f.loops, tri):
            l[uvl].uv = (u, v)
    for i in range(1, NR):
        for j in range(NS):
            quad = (rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % NS], rows[i][(j + 1) % NS])
            f = bm.faces.new([x[0] for x in quad])
            for l, (_, u, v) in zip(f.loops, quad):
                l[uvl].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    rim = [rows[NR][j][0].co.copy() for j in range(NS)] + [rows[NR][0][0].co.copy()]
    return obj_from_bm('Emblem', bm, M['emblem']), rim


em, rim = build_emblem()
part(em, 'chest')
part(tube('EmblemRim', M['gold'], rim, 0.0085, seg=10), 'chest')

# belt: a wide golden-orange band with a lighter top edge; round orange buckle, gold rim, steel star
BZ = 0.335
def ring_at(z, lift):
    pts = []
    for k in range(65):
        th = 2 * math.pi * k / 64
        hit, loc, nrm, _ = body.ray_cast(Vector((0, 0, z)), Vector((math.cos(th), math.sin(th), 0)))   # from inside: never hits the arms
        pts.append(Vector((loc.x, loc.y, z)) + Vector((nrm.x, nrm.y, 0)).normalized() * lift)
    return pts
# the belt follows the body's real outline: three stacked rounded bands make one wide strap
for dz in (-0.017, 0.0, 0.017):
    part(tube('Belt', M['orange'], ring_at(BZ + dz, 0.010), 0.0125, seg=8), 'hips')
part(tube('BeltTop', M['gold'], ring_at(BZ + 0.029, 0.012), 0.0055, seg=8), 'hips')
bp, bn = on_body(0.0, BZ, 0.02)
qb = frame_quat(Vector((0, -1, 0)))
part(sphere('Buckle', M['orange'], bp, (0.046, 0.012, 0.046), q=qb, seg=32, rings=12), 'hips')
part(torus('BuckleRim', M['gold'], bp + Vector((0, -0.006, 0)), 0.046, 0.0075, rot=(90, 0, 0)), 'hips')
part(star('BuckleStar', M['star'], bp + Vector((0, -0.008, -0.002)), 0.029, 0.012, 0.007, qb), 'hips')


# ------------------------------------------------------------------ cape
def build_cape():
    us = [-1, -0.97, -0.935, -0.9, -0.87] + [-0.83 + 1.66 * k / 29 for k in range(30)] + [0.87, 0.9, 0.935, 0.97, 1]
    ts = [0, 0.03, 0.06] + [0.09 + 0.85 * k / 19 for k in range(20)] + [0.95, 0.965, 0.98, 1]
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    grid = [[bm.verts.new(cape_point(u, t)) for u in us] for t in ts]
    for i in range(len(ts) - 1):
        for j in range(len(us) - 1):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    orange, light, deep, lining, blue = vc(255, 150, 16), vc(255, 196, 60), vc(236, 108, 6), vc(255, 180, 44), vc(24, 86, 214)
    bm.verts.index_update()
    uv_of = {grid[i][j].index: (u, t) for i, t in enumerate(ts) for j, u in enumerate(us)}
    for f in bm.faces:
        for l in f.loops:
            u, t = uv_of[l.vert.index]
            if abs(u) >= 0.90 - 1e-6 or t >= 0.95 - 1e-6:
                c = blue
            else:
                fold = math.sin(u * math.pi * CAPE_FOLDS + 0.6)
                c = orange.lerp(light, max(0.0, fold) * 0.65 * min(1, t * 2.5)) if fold > 0 else orange.lerp(deep, -fold * 0.55 * min(1, t * 2.5))
                c = c.lerp(lining, max(0.0, 1 - t / 0.1) * 0.6)
            l[col] = c
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = obj_from_bm('Cape', bm, M['cape'])
    for cname in CHAINS:
        for i in range(4):
            ob.vertex_groups.new(name=f'cape.{cname}{i + 1}')
    ob.vertex_groups.new(name='chest')
    for vi in range(len(ob.data.vertices)):
        u, t = uv_of[vi]
        wm = 1 - abs(u)
        chain_w = {'L': max(0.0, u), 'M': wm, 'R': max(0.0, -u)}
        s_ = t * 4
        i = min(3, int(s_))
        fr = s_ - i
        for cname, cw in chain_w.items():
            if cw <= 0: continue
            if fr < 0.35 and i > 0:
                k = 0.5 * (1 - fr / 0.35)
                ob.vertex_groups[f'cape.{cname}{i}'].add([vi], cw * k, 'ADD')
                ob.vertex_groups[f'cape.{cname}{i + 1}'].add([vi], cw * (1 - k), 'ADD')
            else:
                ob.vertex_groups[f'cape.{cname}{i + 1}'].add([vi], cw, 'ADD')
        if t < 0.1:
            ob.vertex_groups['chest'].add([vi], 1 - t / 0.1, 'REPLACE')
    return ob


cape = build_cape()

_tc = sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons), o.name) for o, _ in rigid), reverse=True)
print('heaviest parts:', _tc[:8], 'body skin:', sum(len(p.vertices) - 2 for p in body.data.polygons), 'rigid total:', sum(t for t, _ in _tc))
for ob, bname in rigid:
    vg = ob.vertex_groups.new(name=bname)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
for ob in [body] + [o for o, _ in rigid]:
    if not ob.data.uv_layers:
        ob.data.uv_layers.new(name='UVMap')
bpy.ops.object.select_all(action='DESELECT')
for ob, _ in rigid:
    ob.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = 'Hedgehog'
body.data.name = 'Hedgehog'

cape.parent = rig
mod = cape.modifiers.new('Armature', 'ARMATURE')
mod.object = rig
print('tris body:', sum(len(p.vertices) - 2 for p in body.data.polygons), 'cape:', sum(len(p.vertices) - 2 for p in cape.data.polygons))

# ------------------------------------------------------------------ poses and clips
PB = rig.pose.bones
for pb in PB:
    pb.rotation_mode = 'QUATERNION'


def arm_rot(bname, deg):
    """rotation given as XYZ euler in ARMATURE (rest) axes -> bone-local quaternion"""
    R = Euler([math.radians(a) for a in deg], 'XYZ').to_quaternion()
    B = REST[bname].to_quaternion()
    return B.inverted() @ R @ B


def apply(pose):
    for pb in PB:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    for bname, val in pose.items():
        if bname.endswith('@loc'):
            PB[bname[:-4]].location = val
        elif bname.endswith('@curl'):
            # fingers fold towards the palm (front) about the knuckle axis: a fist at ~95 degrees
            side = bname[-6]
            dd = HAND[side][0]
            axis = dd.cross(Vector((0, -1, 0))).normalized()
            B = REST[f'fingers.{side}'].to_quaternion()
            PB[f'fingers.{side}'].rotation_quaternion = B.inverted() @ Quaternion(axis, math.radians(val)) @ B
        else:
            PB[bname].rotation_quaternion = arm_rot(bname, val)


def cape_wave(t, out, amp, freq, lift, sway=0.0, side=0.0):
    """cape bones: lift away from the back, travelling wave down each chain"""
    p = {}
    for ci, cname in enumerate(CHAINS):
        for i in range(4):
            ph = 2 * math.pi * freq * t - i * 0.95 - ci * 0.7
            rx = (lift if i == 0 else out) + amp * (0.5 + 0.5 * i / 3) * math.sin(ph)
            ry = side + sway * math.sin(ph * 0.5 + ci)
            p[f'cape.{cname}{i + 1}'] = (rx, ry, 0)
    return p


def merge(*dicts):
    out = {}
    for d in dicts:
        out.update(d)
    return out


def hover(t):
    w = math.sin(2 * math.pi * t)
    return merge({
        'hips@loc': (0, 0, 0),
        'spine': (4, 0, 0), 'chest': (2, 0, 0),
        'neck': (0, 0, 0), 'head': (-4, 0, 6 + 3 * math.sin(2 * math.pi * t)),
        'upper_arm.L': (-6, -70 + 4 * w, 0), 'forearm.L': (0, -35 + 10 * math.sin(4 * math.pi * t), 0), 'hand.L': (0, 25, 0),
        'upper_arm.R': (6, 30, 0), 'forearm.R': (0, -108, 0), 'hand.R': (0, -20, 0),
        'fingers.L@curl': 8, 'fingers.R@curl': 100,
        'thigh.L': (-14 - 3 * w, 0, 0), 'shin.L': (22 + 4 * w, 0, 0), 'foot.L': (22, 0, 0),
        'thigh.R': (-4 + 3 * w, 0, 0), 'shin.R': (30 - 4 * w, 0, 0), 'foot.R': (26, 0, 0),
    }, cape_wave(t, -3, 6, 1, 24, sway=4, side=7))


def flight(t, fast=False):
    w = math.sin(2 * math.pi * t)
    return merge({
        'spine': (-5, 0, 0), 'chest': (-8, 0, 0),
        'neck': (-12, 0, 0), 'head': (-38 if not fast else -46, 0, 0),
        'shoulder.L': (0, -18, 0), 'upper_arm.L': (-14, -80 if not fast else -86, 0), 'forearm.L': (0, -12, 0), 'hand.L': (0, -10, 0),
        'upper_arm.R': (20 if not fast else 28, -36 if not fast else -48, 0), 'forearm.R': (-35, 0, 0),
        'fingers.L@curl': 98, 'fingers.R@curl': 92,
        'thigh.L': (8 + 2 * w, 0, 0), 'shin.L': (6, 0, 0), 'foot.L': (58, 0, 0),
        'thigh.R': (-12 if not fast else 4, 0, 0) if True else None, 'shin.R': (38 if not fast else 12, 0, 0), 'foot.R': (52, 0, 0),
    }, cape_wave(t, -4 if not fast else -6, 9 if not fast else 12, 1 if not fast else 4, 30 if not fast else 38, sway=5))


def bank(t, sgn):
    p = flight(t)
    p.update({
        'spine': (-5, 0, 12 * sgn), 'chest': (-8, 0, 10 * sgn), 'head': (-38, 10 * sgn, 22 * sgn),
        'upper_arm.L': (-14, -80 - 12 * sgn, 0),
        'thigh.L': (8, -10 * sgn, 0), 'thigh.R': (-12, -10 * sgn, 0),
    })
    p.update(cape_wave(t, -4, 9, 1, 30, sway=5, side=18 * sgn))
    return p


def climb(t):
    p = flight(t)
    p.update({'shoulder.R': (0, 18, 0), 'upper_arm.R': (-14, 80, 0), 'forearm.R': (0, 12, 0), 'head': (-50, 0, 0),
              'thigh.R': (6, 0, 0), 'shin.R': (10, 0, 0)})
    p.update(cape_wave(t, -4, 11, 2, 26, sway=5))
    return p


def dive(t):
    p = flight(t)
    p.update({'shoulder.R': (0, 18, 0), 'upper_arm.L': (-14, -82, 0), 'upper_arm.R': (-14, 82, 0), 'forearm.R': (0, 14, 0), 'forearm.L': (0, -14, 0),
              'head': (-30, 0, 0), 'thigh.R': (4, 0, 0), 'shin.R': (16, 0, 0), 'thigh.L': (4, 0, 0)})
    p.update(cape_wave(t, -6, 13, 3, 44, sway=6))
    return p


def blend(a, b, k):
    """per-bone slerp/lerp between two poses (k 0..1)"""
    out = {}
    for key in set(a) | set(b):
        if key.endswith('@curl'):
            out[key] = a.get(key, 0) + (b.get(key, 0) - a.get(key, 0)) * k
            continue
        va, vb = a.get(key, (0, 0, 0)), b.get(key, (0, 0, 0))
        out[key] = tuple(x + (y - x) * k for x, y in zip(va, vb))
    return out


def crouch(t):
    p = hover(t)
    p.update({'spine': (18, 0, 0), 'chest': (10, 0, 0), 'head': (-12, 0, 0),
              'thigh.L': (-50, 0, 0), 'shin.L': (75, 0, 0), 'thigh.R': (-46, 0, 0), 'shin.R': (72, 0, 0),
              'upper_arm.L': (-20, -40, 0), 'forearm.L': (0, -20, 0), 'upper_arm.R': (-20, 40, 0), 'forearm.R': (0, 20, 0),
              'hips@loc': (0, 0, -0.03)})
    return p


def spread(t):
    p = hover(t)
    p.update({'upper_arm.L': (0, -70, 0), 'forearm.L': (0, -10, 0), 'upper_arm.R': (0, 70, 0), 'forearm.R': (0, 10, 0),
              'thigh.L': (-38, 0, 0), 'shin.L': (18, 0, 0), 'thigh.R': (-30, 0, 0), 'shin.R': (24, 0, 0),
              'spine': (-6, 0, 0), 'head': (-10, 0, 0)})
    p.update(cape_wave(t, 2, 9, 2, 40, sway=6))
    return p


def refpose():
    p = hover(0.25)
    p.update({'thigh.L': (-2, -9, 0), 'shin.L': (2, 0, 0), 'foot.L': (0, 9, 0),
              'thigh.R': (-2, 9, 0), 'shin.R': (2, 0, 0), 'foot.R': (0, -9, 0),
              'spine': (2, 0, 0), 'head': (-2, 0, 8),
              'upper_arm.L': (-10, -62, 0), 'forearm.L': (0, -48, 0), 'hand.L': (0, 30, 0), 'fingers.L@curl': 4})
    # cape billowing out behind and to the right side (the artwork's sweep)
    for ci, cname in enumerate(CHAINS):
        for i in range(4):
            spread = {'L': 0.5, 'M': 1.0, 'R': 1.5}[cname]
            p[f'cape.{cname}{i + 1}'] = (16 if i == 0 else 5 + 5 * math.sin(i * 1.7 + ci), 6 * spread, (14 if i == 0 else 9) * spread)
    return p


def ease(x):
    return x * x * (3 - 2 * x)


CLIPS = {
    # name: (frames, loop, pose_fn(frame_t 0..1))
    'Hover': (48, True, hover),
    'Flight': (48, True, lambda t: flight(t)),
    'FastFlight': (48, True, lambda t: flight(t, fast=True)),
    'BankLeft': (48, True, lambda t: bank(t, 1)),
    'BankRight': (48, True, lambda t: bank(t, -1)),
    'Climb': (48, True, climb),
    'Dive': (48, True, dive),
    'Takeoff': (30, False, lambda t: blend(hover(t), crouch(t), ease(min(1, t / 0.3))) if t < 0.3 else blend(crouch(t), flight(t), ease((t - 0.3) / 0.7))),
    'RefPose': (2, True, lambda t: refpose()),   # the artwork's standing pose, for comparison renders only
    'Land': (36, False, lambda t: blend(flight(t), spread(t), ease(min(1, t / 0.5))) if t < 0.5 else blend(spread(t), hover(t), ease((t - 0.5) / 0.5))),
}

rig.animation_data_create()
prevq = {}
for name, (frames, loop, fn) in CLIPS.items():
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    prevq.clear()
    step = 2
    for f in list(range(0, frames, step)) + [frames]:
        t = f / frames
        apply(fn(0 if (loop and f == frames) else t) if not loop else fn(t % 1.0))
        for pb in PB:
            q = pb.rotation_quaternion.copy()
            if pb.name in prevq and prevq[pb.name].dot(q) < 0:
                q.negate(); pb.rotation_quaternion = q
            prevq[pb.name] = q
            pb.keyframe_insert('rotation_quaternion', frame=f + 1)
            if pb.name == 'hips':
                pb.keyframe_insert('location', frame=f + 1)
    print('clip', name, frames)

# rest pose for export bind + default action
rig.animation_data.action = bpy.data.actions['Hover']
apply(hover(0))

# ------------------------------------------------------------------ optional preview renders
if RENDER_DIR:
    os.makedirs(RENDER_DIR, exist_ok=True)
    world = bpy.data.worlds.new('W'); scene.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes; wl = world.node_tree.links
    bg = wn['Background']; bg.inputs['Color'].default_value = (0.78, 0.83, 0.92, 1); bg.inputs['Strength'].default_value = 0.42
    bg2 = wn.new('ShaderNodeBackground'); bg2.inputs['Color'].default_value = tuple(float(x) for x in os.environ.get('HERO_BG', '0.035,0.037,0.042').split(',')) + (1,); bg2.inputs['Strength'].default_value = 1.0
    lp = wn.new('ShaderNodeLightPath'); mx = wn.new('ShaderNodeMixShader')
    wl.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); wl.new(bg.outputs[0], mx.inputs[1]); wl.new(bg2.outputs[0], mx.inputs[2])
    wl.new(mx.outputs[0], wn['World Output'].inputs['Surface'])
    for ldir, energy, color in (((-0.5, -0.8, 0.8), 3.2, (1, 0.95, 0.88)), ((0.9, 0.5, 0.4), 2.2, (0.85, 0.9, 1)), ((0.2, -1, 0.1), 1.0, (1, 1, 1)), ((0, 0.6, 1), 1.2, (1, 0.97, 0.92))):
        L = bpy.data.lights.new('L', 'SUN'); L.energy = energy; L.color = color; L.angle = math.radians(12)
        lo = bpy.data.objects.new('L', L); coll.objects.link(lo)
        # a sun shines along its local -Z: point -Z from the light direction towards the model
        lo.rotation_euler = (-Vector(ldir)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('Cam'); cam.lens = 60
    co = bpy.data.objects.new('Cam', cam); coll.objects.link(co); scene.camera = co
    # Cycles on the CPU: works on any machine (no modern GPU / OpenGL 4.3 needed)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = int(os.environ.get('HERO_SAMPLES', '48'))
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = int(os.environ.get('HERO_RES', '720'))
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'Standard'
    shots = [('m_front34', -25, 6, 'RefPose'), ('m_front', 0, 4, 'RefPose'), ('m_left', -90, 4, 'RefPose'), ('m_right', 90, 4, 'RefPose'),
             ('m_back', 180, 8, 'RefPose'), ('m_back34', 145, 10, 'RefPose'), ('m_top', -15, 62, 'RefPose'), ('m_below', 15, -48, 'RefPose'),
             ('face', -22, 3, 'RefPose'), ('ref34', -28, 8, 'Hover'), ('front', 0, 8, 'Hover'), ('diag', 40, 12, 'Hover'), ('side', 90, 5, 'Hover'), ('back', 180, 10, 'Hover'),
             ('flight_side', 90, 10, 'Flight'), ('flight_diag', 35, 25, 'Flight'), ('flight_top', 60, 55, 'Flight'),
             ('dive', 70, 15, 'Dive'), ('bankL', 20, 20, 'BankLeft'), ('climb', 70, 10, 'Climb')]
    only = os.environ.get('HERO_SHOTS')
    if only:
        shots = [s for s in shots if s[0] in only.split(',')]
    for name, az, el, clip in shots:
        rig.animation_data.action = bpy.data.actions[clip]
        scene.frame_set(13)
        # flight shots: lay the whole rig horizontal, head forward (+X), belly down
        if clip in ('Hover', 'RefPose'):
            rig.rotation_euler = (0, 0, 0)
        else:
            # lay the rig horizontal: head towards -Y, belly facing down
            rig.rotation_euler = (math.radians(90), 0, 0)
        bpy.context.view_layer.update()
        target = Vector((0, 0, 0.5)) if clip in ('Hover', 'RefPose') else Vector((0, -0.5, 0.0))
        a, e = math.radians(az), math.radians(el)
        dist = 2.6
        if name == 'face':
            target, dist = Vector((0, -0.05, 0.76)), 1.05
        co.location = target + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
        co.rotation_euler = (target - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(RENDER_DIR, f'{name}.png')
        bpy.ops.render.render(write_still=True)
    if not only or 'seq' in only.split(','):
        scene.render.resolution_x = scene.render.resolution_y = 360
        rig.rotation_euler = (0, 0, 0)
        for clip, frames in (('Takeoff', (1, 7, 12, 18, 25, 31)), ('Land', (1, 9, 16, 22, 29, 37))):
            rig.animation_data.action = bpy.data.actions[clip]
            for k, fr in enumerate(frames):
                scene.frame_set(fr)
                target = Vector((0, 0, 0.5)); a, e = math.radians(60), math.radians(10)
                co.location = target + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * 3.0
                co.rotation_euler = (target - co.location).to_track_quat('-Z', 'Y').to_euler()
                scene.render.filepath = os.path.join(RENDER_DIR, f'seq_{clip}_{k}.png')
                bpy.ops.render.render(write_still=True)
    rig.rotation_euler = (0, 0, 0)
    rig.animation_data.action = bpy.data.actions['Hover']
    scene.frame_set(1)

# the comparison pose is not one of the website clips
bpy.data.actions.remove(bpy.data.actions['RefPose'])

# ------------------------------------------------------------------ export
bpy.ops.object.select_all(action='DESELECT')
for ob in (rig, body, cape):
    ob.select_set(True)
kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False,
          export_animations=True, export_skins=True, export_def_bones=False,
          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
          export_draco_position_quantization=14, export_draco_normal_quantization=10,
          export_draco_texcoord_quantization=12, export_draco_color_quantization=10,
          export_image_format='WEBP', export_yup=True)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_animation_mode' in props:
    kw['export_animation_mode'] = 'ACTIONS'
if 'export_vertex_color' in props:
    kw['export_vertex_color'] = 'MATERIAL'
if 'export_image_quality' in props:
    kw['export_image_quality'] = 88
kw = {k: v for k, v in kw.items() if k in props}
bpy.ops.export_scene.gltf(**kw)
print('EXPORTED', OUT, os.path.getsize(OUT), 'bytes')
