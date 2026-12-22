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
def principled(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, vcol=False, double=False, tex=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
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


M = {
    'fur': principled('Fur', srgb(250, 226, 196), 0.85),
    'furdark': principled('FurShade', srgb(232, 196, 160), 0.85),
    'ear': principled('EarInner', srgb(240, 178, 140), 0.8),
    'nose': principled('Nose', srgb(70, 38, 28), 0.25),
    'sclera': principled('EyeWhite', srgb(250, 250, 250), 0.15),
    'iris': principled('Iris', srgb(150, 78, 24), 0.2),
    'pupil': principled('Pupil', srgb(18, 10, 8), 0.1),
    'glint': principled('EyeGlint', (1, 1, 1), 0.1, emit=(1, 1, 1), emit_strength=2.0),
    'brow': principled('Brow', srgb(120, 72, 40), 0.8),
    'mouth': principled('Mouth', srgb(110, 30, 34), 0.6),
    'tongue': principled('Tongue', srgb(240, 120, 120), 0.5),
    'suit': principled('Suit', srgb(28, 74, 196), 0.42),
    'suitdark': principled('SuitDark', srgb(20, 52, 150), 0.45),
    'gold': principled('Gold', srgb(255, 176, 30), 0.32, metal=0.55),
    'orange': principled('OrangeTrim', srgb(255, 128, 20), 0.4),
    'sole': principled('Sole', srgb(255, 196, 40), 0.45),
    'spikes': principled('Spikes', (1, 1, 1), 0.65, vcol=True),
    'cape': principled('Cape', (1, 1, 1), 0.55, vcol=True, double=True),
    'emblem': principled('Emblem', (1, 1, 1), 0.35, tex=os.path.join(HERE, 'emblem.png')),
    'star': principled('Star', srgb(80, 110, 160), 0.3, metal=0.4),
    'watch': principled('Watch', srgb(22, 36, 70), 0.35),
    'screen': principled('WatchScreen', srgb(70, 150, 230), 0.2, emit=srgb(70, 150, 230), emit_strength=0.6),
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


def sphere(name, mat, center, radii, rot=(0, 0, 0), seg=None, rings=None):
    # detail follows size: small parts need few polygons at website size
    big = max(radii)
    if seg is None:
        seg, rings = (24, 14) if big > 0.06 else (18, 11) if big > 0.025 else (10, 6)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    mtx = Matrix.Translation(center) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*radii, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def torus(name, mat, center, R, r, rot=(0, 0, 0), scale=(1, 1, 1), seg=32, ring=10):
    bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            p = Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
            row.append(bm.verts.new(p))
        verts.append(row)
    for i in range(seg):
        for j in range(ring):
            a, b2 = verts[i][j], verts[(i + 1) % seg][j]
            c, d = verts[(i + 1) % seg][(j + 1) % ring], verts[i][(j + 1) % ring]
            bm.faces.new((a, b2, c, d))
    mtx = Matrix.Translation(center) @ Euler([math.radians(x) for x in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def disc(name, mat, center, radius, depth, rot=(0, 0, 0), seg=40, uv=False):
    """a thin cylinder (flat face towards local -Y after rot) with planar UVs on the front"""
    bm = bmesh.new()
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=radius, radius2=radius, depth=depth)
    # cone axis is Z; turn it so the caps face +-Y
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'X'))
    if uv:
        layer = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            for l in f.loops:
                co = l.vert.co
                l[layer].uv = (0.5 + co.x / (2 * radius), 0.5 + co.z / (2 * radius))
    mtx = Matrix.Translation(center) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat, smooth=False)


def capsule(name, mat, a, b, r, seg=10):
    """a stretched sphere between points a and b"""
    a, b = Vector(a), Vector(b)
    d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=8, radius=1.0)
    mtx = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((r, r, d.length / 2 + r, 1))
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def rounded_box(name, mat, half, bevel, center, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(half[0] * 2, half[1] * 2, half[2] * 2), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES', profile=0.5)
    mtx = Matrix.Translation(center) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def half_band(name, mat, center, R, r, tilt=0.0, seg=20, ring=8):
    """a strap arching over the top of a shoe (upper half of a torus in the XZ plane)"""
    bm = bmesh.new()
    rows = []
    for i in range(seg + 1):
        a = math.pi * i / seg
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            rr = R + r * math.cos(b)
            row.append(bm.verts.new((rr * math.cos(a), r * math.sin(b) * 1.8, rr * math.sin(a) * 0.62)))
        rows.append(row)
    for i in range(seg):
        for j in range(ring):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % ring], rows[i][(j + 1) % ring]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mtx = Matrix.Translation(center) @ Euler((math.radians(tilt), 0, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat)


def star(name, mat, center, R, r, depth, rot=(0, 0, 0)):
    bm = bmesh.new()
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = R if i % 2 == 0 else r
        pts.append(bm.verts.new((rr * math.cos(a), 0, rr * math.sin(a))))
    f = bm.faces.new(pts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mtx = Matrix.Translation(center) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    return obj_from_bm(name, bm, mat, smooth=False)


# ------------------------------------------------------------------ body (skin modifier)
def build_body():
    V = []  # (co, (rx, ry))
    E = []
    def v(co, rad):
        V.append((Vector(co), rad)); return len(V) - 1
    hips = v((0, 0.0, 0.30), (0.150, 0.130))
    belly = v((0, -0.005, 0.38), (0.165, 0.150))
    chest = v((0, 0.0, 0.47), (0.150, 0.128))
    neck = v((0, 0.01, 0.575), (0.085, 0.082))
    E += [(hips, belly), (belly, chest), (chest, neck)]
    for s in (1, -1):
        sh = v((0.125 * s, 0.0, 0.515), (0.062, 0.062))
        el = v((0.245 * s, 0.0, 0.425), (0.050, 0.050))
        wr = v((0.330 * s, 0.0, 0.350), (0.042, 0.042))
        E += [(chest, sh), (sh, el), (el, wr)]
        hp = v((0.075 * s, 0.0, 0.250), (0.080, 0.080))
        kn = v((0.085 * s, -0.005, 0.150), (0.066, 0.066))
        an = v((0.088 * s, 0.0, 0.080), (0.056, 0.056))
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
    ss.levels = 2
    dg = bpy.context.evaluated_depsgraph_get()
    newme = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = newme
    newme.polygons.foreach_set('use_smooth', [True] * len(newme.polygons))
    newme.materials.clear()
    newme.materials.append(M['suit'])
    return ob


body = build_body()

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
bone('hips', (0, 0, 0.27), (0, 0, 0.38), 'root')
bone('spine', (0, 0, 0.38), (0, 0, 0.47), 'hips', True)
bone('chest', (0, 0, 0.47), (0, 0, 0.56), 'spine', True)
bone('neck', (0, 0.01, 0.56), (0, 0.01, 0.62), 'chest', True)
bone('head', (0, 0.01, 0.62), (0, 0.01, 0.95), 'neck', True)
for s, side in ((1, 'L'), (-1, 'R')):
    bone(f'shoulder.{side}', (0.03 * s, 0, 0.53), (0.125 * s, 0, 0.515), 'chest')
    bone(f'upper_arm.{side}', (0.125 * s, 0, 0.515), (0.245 * s, 0, 0.425), f'shoulder.{side}', True)
    bone(f'forearm.{side}', (0.245 * s, 0, 0.425), (0.330 * s, 0, 0.350), f'upper_arm.{side}', True)
    bone(f'hand.{side}', (0.330 * s, 0, 0.350), (0.395 * s, 0, 0.292), f'forearm.{side}', True)
    bone(f'thigh.{side}', (0.075 * s, 0, 0.255), (0.085 * s, -0.005, 0.150), 'hips')
    bone(f'shin.{side}', (0.085 * s, -0.005, 0.150), (0.088 * s, 0, 0.080), f'thigh.{side}', True)
    bone(f'foot.{side}', (0.088 * s, 0, 0.080), (0.088 * s, -0.10, 0.025), f'shin.{side}', True)

# cape: 3 chains x 4 bones, hanging behind the back
CAPE_TOP, CAPE_BOT = 0.565, 0.05
def cape_point(u, t):
    """cape rest surface: u in [-1,1] across, t in [0,1] down"""
    halfw = 0.13 + t * 0.17
    z = CAPE_TOP - t * (CAPE_TOP - CAPE_BOT)
    y = 0.135 + t * 0.10 + 0.05 * (1 - u * u) * (0.4 + 0.6 * t)  # wraps round the back
    y += 0.016 * t * math.sin(u * math.pi * 3.5 + 0.6)          # soft vertical folds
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
for b in arm_data.bones:
    if b.name.startswith('cape') or b.name in ('root', 'shoulder.L', 'shoulder.R'):
        b.use_deform = False
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm_data.bones:
    if b.name.startswith('cape') or b.name.startswith('shoulder'):
        b.use_deform = True
print('body vertex groups:', [g.name for g in body.vertex_groups])

# ------------------------------------------------------------------ rigid parts
rigid = []  # (object, bone)
def part(ob, bone_name):
    rigid.append((ob, bone_name)); return ob

# head
HC = Vector((0, 0.02, 0.765))
def snout():
    """a tapered, slightly upturned snout (the hedgehog's pointed muzzle)"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1.0)
    c = Vector((0, -0.125, 0.708))
    for v in bm.verts:
        p = Vector((v.co.x * 0.092, v.co.y * 0.135, v.co.z * 0.074))
        t = max(0.0, min(1.0, (-p.y + 0.02) / 0.155))      # 0 at the base, 1 at the tip
        k = 1 - 0.62 * t ** 1.15
        v.co = c + Vector((p.x * k, p.y, p.z * k + 0.018 * t * t))
    return obj_from_bm('Snout', bm, M['fur'])


def fuse(objs, name, voxel=0.0095):
    """join overlapping fur shapes into one smooth surface (voxel remesh + smoothing): no creases"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = objs[0]
    ob.name = name
    rm = ob.modifiers.new('Remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel
    sm = ob.modifiers.new('Smooth', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 10
    dc = ob.modifiers.new('Decimate', 'DECIMATE'); dc.ratio = 0.5
    sm2 = ob.modifiers.new('Smooth2', 'SMOOTH'); sm2.factor = 0.35; sm2.iterations = 3
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.clear(); me.materials.append(M['fur'])
    return ob


head_parts = [sphere('Head', M['fur'], HC, (0.205, 0.19, 0.195), seg=40, rings=28), snout()]
for s in (1, -1):
    head_parts.append(sphere(f'Cheek{s}', M['fur'], (0.088 * s, -0.088, 0.688), (0.098, 0.082, 0.080), seg=28, rings=18))
    head_parts.append(sphere(f'Jowl{s}', M['fur'], (0.05 * s, -0.13, 0.665), (0.065, 0.06, 0.05), seg=24, rings=14))
part(fuse(head_parts, 'HeadFur'), 'head')
part(sphere('Nose', M['nose'], (0, -0.262, 0.742), (0.036, 0.027, 0.028), seg=20, rings=12), 'head')
part(sphere('NoseGlint', M['glint'], (0.010, -0.283, 0.752), (0.008, 0.004, 0.006), seg=10, rings=6), 'head')
# wide, happy D-shaped smile: the snout's underside trims the top edge flat
part(sphere('Mouth', M['mouth'], (0, -0.176, 0.655), (0.074, 0.040, 0.036), rot=(-34, 0, 0)), 'head')
part(sphere('Tongue', M['tongue'], (0, -0.196, 0.640), (0.044, 0.020, 0.020), rot=(-34, 0, 0)), 'head')
for s in (1, -1):  # upturned smile corners
    part(capsule(f'Smile{s}', M['brow'], (0.068 * s, -0.163, 0.668), (0.084 * s, -0.146, 0.688), 0.0045, seg=8), 'head')
for s in (1, -1):
    ex, ez = 0.068 * s, 0.792
    part(sphere(f'Eye{s}', M['sclera'], (ex, -0.150, ez), (0.064, 0.045, 0.076), rot=(0, 0, -10 * s)), 'head')
    part(sphere(f'Iris{s}', M['iris'], (ex - 0.006 * s, -0.183, ez - 0.006), (0.051, 0.020, 0.060), rot=(0, 0, -10 * s)), 'head')
    part(sphere(f'Pupil{s}', M['pupil'], (ex - 0.006 * s, -0.197, ez - 0.006), (0.030, 0.013, 0.036), rot=(0, 0, -10 * s)), 'head')
    part(sphere(f'Glint{s}', M['glint'], (ex + 0.012 * s, -0.209, ez + 0.024), (0.014, 0.006, 0.016), seg=10, rings=6), 'head')
    part(sphere(f'Glint2{s}', M['glint'], (ex - 0.018 * s, -0.206, ez - 0.026), (0.006, 0.003, 0.007), seg=8, rings=6), 'head')
    part(capsule(f'Brow{s}', M['brow'], (0.032 * s, -0.176, 0.876), (0.070 * s, -0.170, 0.888), 0.0075), 'head')
    part(capsule(f'BrowB{s}', M['brow'], (0.070 * s, -0.170, 0.888), (0.106 * s, -0.150, 0.878), 0.0068), 'head')
    part(sphere(f'Ear{s}', M['furdark'], (0.150 * s, -0.005, 0.915), (0.068, 0.035, 0.075), rot=(0, 28 * s, 0)), 'head')
    part(sphere(f'EarIn{s}', M['ear'], (0.146 * s, -0.030, 0.912), (0.047, 0.018, 0.054), rot=(0, 28 * s, 0)), 'head')


# spikes: instanced cones over the back and top of the head, sweeping backwards
def build_spikes():
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    dark, mid, tip = Vector((0.17, 0.08, 0.035, 1)), Vector((0.33, 0.18, 0.08, 1)), Vector((0.88, 0.62, 0.30, 1))
    C = HC + Vector((0, 0.035, 0.0))
    golden = math.pi * (3 - math.sqrt(5))
    n = 0
    for layer, (N, shell, lmin, lmax, rmin, rmax) in enumerate(((420, 0.16, 0.10, 0.14, 0.050, 0.064), (620, 0.185, 0.13, 0.18, 0.054, 0.072))):
        for i in range(N):
            zf = 1 - 2 * (i + 0.5) / N
            r = math.sqrt(1 - zf * zf)
            th = golden * i + layer * 1.3
            d = Vector((math.cos(th) * r, math.sin(th) * r, zf))
            back, up = d.y, d.z
            # spikes cover the back, the sides behind the ears and the crown; the face stays fur
            if up < -0.78: continue
            if back < -0.22 and not (up > 0.62 and back > -0.5): continue
            if random.random() < 0.15: continue
            n += 1
            base = C + d * shell
            sweep = (d + Vector((0, 0.75, 0.22))).normalized()
            length = random.uniform(lmin, lmax) * (1.12 if back > 0.3 else 1.0)
            rad = random.uniform(rmin, rmax)
            q = Vector((0, 0, 1)).rotation_difference(sweep)
            res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=7, radius1=rad, radius2=0.0, depth=length)
            vs = res['verts']
            bmesh.ops.transform(bm, verts=vs, matrix=Matrix.Translation(base + sweep * (length / 2 - 0.025)) @ q.to_matrix().to_4x4())
            for f in {f for v in vs for f in v.link_faces}:
                for l in f.loops:
                    h = max(0.0, (l.vert.co - base).dot(sweep) / length + 0.15)
                    c = dark.lerp(mid, min(1, h / 0.6)) if h < 0.6 else mid.lerp(tip, min(1, (h - 0.6) / 0.5))
                    l[col] = c
    print('spikes:', n)
    return obj_from_bm('Spikes', bm, M['spikes'], smooth=False)


part(build_spikes(), 'head')

# hands (mittens with fingers) and cuffs
for s, side in ((1, 'L'), (-1, 'R')):
    w = HEAD_POS[f'hand.{side}']
    d = (TAIL_POS[f'hand.{side}'] - w).normalized()
    c = w + d * 0.04
    part(sphere(f'Palm{side}', M['fur'], c, (0.040, 0.026, 0.044), rot=(0, math.degrees(math.atan2(d.x, -d.z)) * -1, 0)), f'hand.{side}')
    side_ax = Vector((-d.z, 0, d.x)).normalized() * s  # across the palm (palm faces forward)
    for k, fan in enumerate((-0.30, -0.10, 0.10, 0.30)):
        fd = (d * math.cos(fan) + side_ax * math.sin(fan)).normalized()
        a = c + d * 0.022 + side_ax * (fan * 0.07)
        part(capsule(f'Finger{side}{k}', M['fur'], a, a + fd * (0.056 if abs(fan) < 0.2 else 0.046), 0.0135), f'hand.{side}')
    part(capsule(f'Thumb{side}', M['fur'], c - side_ax * 0.03 - d * 0.005, c - side_ax * 0.058 + d * 0.022 + Vector((0, -0.01, 0)), 0.0135), f'hand.{side}')
    part(torus(f'Cuff{side}', M['gold'], w - d * 0.012, 0.036, 0.010,
               rot=(0, math.degrees(math.atan2(d.x, d.z)), 0)), f'forearm.{side}')
    if side == 'R':
        # smartwatch, as in the artwork: navy band, rounded case, light-blue screen with a graduation cap
        wc = w - d * 0.038
        ang = math.degrees(math.atan2(d.x, d.z))
        part(torus('WatchBand', M['watch'], wc, 0.040, 0.010, rot=(0, ang, 0), scale=(1, 1, 1.6)), f'forearm.{side}')
        case = rounded_box('WatchCase', M['watch'], (0.032, 0.014, 0.036), 0.009, wc + Vector((0, -0.046, 0)), (0, ang, 0))
        part(case, f'forearm.{side}')
        part(rounded_box('WatchScreen', M['screen'], (0.024, 0.004, 0.027), 0.006, wc + Vector((0, -0.060, 0)), (0, ang, 0)), f'forearm.{side}')
        part(rounded_box('WatchCap', M['glint'], (0.012, 0.002, 0.004), 0.0015, wc + Vector((0, -0.0635, 0.004)), (0, ang, 0)), f'forearm.{side}')
        part(rounded_box('WatchCap2', M['glint'], (0.006, 0.002, 0.005), 0.0015, wc + Vector((0, -0.0635, -0.002)), (0, ang, 0)), f'forearm.{side}')
    # shoulder trims and an orange band on the upper arm
    part(torus(f'ArmBand{side}', M['orange'], (0.19 * s, 0, 0.468), 0.054, 0.009, rot=(0, math.degrees(math.atan2(0.12 * s, -0.09)), 0)), f'upper_arm.{side}')
    part(sphere(f'Shoulder{side}', M['orange'], (0.125 * s, 0.0, 0.535), (0.06, 0.07, 0.04), rot=(0, -25 * s, 0)), f'upper_arm.{side}')
    # knee pads
    part(sphere(f'Knee{side}', M['gold'], (0.088 * s, -0.062, 0.152), (0.045, 0.02, 0.04)), f'shin.{side}')
    # boots
    a = HEAD_POS[f'foot.{side}']
    # shoes: rounded blue upper, chunky yellow sole with a rim, two yellow straps over the top, orange heel
    part(sphere(f'Boot{side}', M['suitdark'], (a.x, a.y - 0.04, 0.056), (0.072, 0.108, 0.058)), f'foot.{side}')
    part(sphere(f'BootTop{side}', M['suitdark'], (a.x, a.y + 0.005, 0.088), (0.062, 0.062, 0.04)), f'foot.{side}')
    part(sphere(f'Sole{side}', M['sole'], (a.x, a.y - 0.04, 0.018), (0.078, 0.116, 0.024)), f'foot.{side}')
    part(torus(f'SoleRim{side}', M['sole'], (a.x, a.y - 0.04, 0.026), 1.0, 0.011, scale=(0.074, 0.111, 1)), f'foot.{side}')
    for k, sy in enumerate((-0.035, -0.082)):
        part(half_band(f'Strap{side}{k}', M['sole'], (a.x, a.y + sy, 0.040), 0.064 - k * 0.006, 0.0105, tilt=-12 - k * 10), f'foot.{side}')
    part(sphere(f'Heel{side}', M['orange'], (a.x, a.y + 0.055, 0.05), (0.05, 0.02, 0.032)), f'foot.{side}')
    part(torus(f'BootRim{side}', M['orange'], (a.x, a.y, 0.108), 0.049, 0.009), f'shin.{side}')

# orange piping down the front of the suit, from the shoulders to the belt (snapped onto the body surface)
def piping(side):
    pts = []
    for k in range(9):
        t = k / 8
        x = (0.095 + 0.035 * math.sin(t * math.pi * 0.9)) * side
        z = 0.535 - t * 0.20
        hit, loc, nrm, _ = body.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)))
        if hit:
            pts.append(loc + nrm * 0.004)
    for a, b in zip(pts, pts[1:]):
        part(capsule('Piping', M['orange'], a, b, 0.0065, seg=8), 'chest' if a.z > 0.43 else 'spine')


for sd in (1, -1):
    piping(sd)

# belt, buckle, collar, emblem
part(torus('Belt', M['gold'], (0, -0.005, 0.315), 0.158, 0.024, scale=(1.0, 0.9, 1.0), seg=40), 'hips')
part(disc('Buckle', M['gold'], (0, -0.162, 0.315), 0.044, 0.02), 'hips')
part(torus('BuckleRing', M['orange'], (0, -0.172, 0.315), 0.044, 0.007, rot=(90, 0, 0)), 'hips')
part(star('BuckleStar', M['star'], (0, -0.174, 0.315), 0.026, 0.011, 0.006), 'hips')
part(torus('Collar', M['gold'], (0, 0.012, 0.575), 0.088, 0.017, scale=(1, 0.95, 1)), 'chest')
part(torus('EmblemRing', M['gold'], (0.0, -0.133, 0.462), 0.086, 0.008, rot=(82, 0, 0)), 'chest')
part(disc('Emblem', M['emblem'], (0.0, -0.134, 0.462), 0.084, 0.012, rot=(-8, 0, 0), uv=True), 'chest')

# ------------------------------------------------------------------ cape
def build_cape():
    us = [-1, -0.95, -0.9] + [-0.8 + 0.1 * k for k in range(17)] + [0.9, 0.95, 1]
    ts = [0, 0.05] + [0.1 + 0.06 * k for k in range(14)] + [0.94, 0.97, 1]
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    grid = [[bm.verts.new(cape_point(u, t)) for u in us] for t in ts]
    for i in range(len(ts) - 1):
        for j in range(len(us) - 1):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    orange, blue = Vector((1.0, 0.56, 0.04, 1)), Vector((0.08, 0.28, 0.85, 1))
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            # hem: outermost column / bottom row are blue
            tt = (CAPE_TOP - co.z) / (CAPE_TOP - CAPE_BOT)
            l[col] = blue if (abs(co.x) > (0.13 + tt * 0.17) * 0.94 - 1e-4 or tt > 0.97 - 1e-4) else orange
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = obj_from_bm('Cape', bm, M['cape'])
    # weights: blend across chains by u, along each chain by t
    for cname in CHAINS:
        for i in range(4):
            ob.vertex_groups.new(name=f'cape.{cname}{i + 1}')
    ob.vertex_groups.new(name='chest')
    for vi, t in enumerate([t for t in ts for _ in us]):
        u = us[vi % len(us)]
        wm = 1 - abs(u)
        chain_w = {'L': max(0.0, u), 'M': wm, 'R': max(0.0, -u)}  # +X side is the L chain
        s = t * 4
        i = min(3, int(s))
        fr = s - i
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
# join rigid parts into the body as 100%-weighted vertex groups
for ob, bname in rigid:
    vg = ob.vertex_groups.new(name=bname)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
if not body.data.uv_layers:
    body.data.uv_layers.new(name='UVMap')
for ob, _ in rigid:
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

# cape: armature modifier + parent
cape.parent = rig
mod = cape.modifiers.new('Armature', 'ARMATURE')
mod.object = rig
print('tris head fur:', sum(len(p.vertices) - 2 for p in bpy.data.objects['HeadFur'].data.polygons) if 'HeadFur' in bpy.data.objects else '-')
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
        'upper_arm.R': (10, 7, 0), 'forearm.R': (0, -92, 0),
        'thigh.L': (-14 - 3 * w, 0, 0), 'shin.L': (22 + 4 * w, 0, 0), 'foot.L': (22, 0, 0),
        'thigh.R': (-4 + 3 * w, 0, 0), 'shin.R': (30 - 4 * w, 0, 0), 'foot.R': (26, 0, 0),
    }, cape_wave(t, -5, 5, 1, 18, sway=4))


def flight(t, fast=False):
    w = math.sin(2 * math.pi * t)
    return merge({
        'spine': (-5, 0, 0), 'chest': (-8, 0, 0),
        'neck': (-12, 0, 0), 'head': (-38 if not fast else -46, 0, 0),
        'shoulder.L': (0, -18, 0), 'upper_arm.L': (-14, -80 if not fast else -86, 0), 'forearm.L': (0, -12, 0), 'hand.L': (0, -10, 0),
        'upper_arm.R': (20 if not fast else 28, -36 if not fast else -48, 0), 'forearm.R': (-35, 0, 0),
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
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.012, 0.03, 0.06, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    for ldir, energy, color in (((0.6, -0.8, 0.9), 3.5, (1, 0.92, 0.82)), ((-0.8, 0.7, 0.3), 2.5, (0.45, 0.68, 1)), ((0, -1, 0.2), 1.2, (1, 1, 1))):
        L = bpy.data.lights.new('L', 'SUN'); L.energy = energy; L.color = color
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
    scene.render.resolution_x = scene.render.resolution_y = 520
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'Standard'
    shots = [('ref34', -28, 8, 'Hover'), ('front', 0, 8, 'Hover'), ('diag', 40, 12, 'Hover'), ('side', 90, 5, 'Hover'), ('back', 180, 10, 'Hover'),
             ('flight_side', 90, 10, 'Flight'), ('flight_diag', 35, 25, 'Flight'), ('flight_top', 60, 55, 'Flight'),
             ('dive', 70, 15, 'Dive'), ('bankL', 20, 20, 'BankLeft'), ('climb', 70, 10, 'Climb')]
    only = os.environ.get('HERO_SHOTS')
    if only:
        shots = [s for s in shots if s[0] in only.split(',')]
    for name, az, el, clip in shots:
        rig.animation_data.action = bpy.data.actions[clip]
        scene.frame_set(13)
        # flight shots: lay the whole rig horizontal, head forward (+X), belly down
        if clip in ('Hover',):
            rig.rotation_euler = (0, 0, 0)
        else:
            # lay the rig horizontal: head towards -Y, belly facing down
            rig.rotation_euler = (math.radians(90), 0, 0)
        bpy.context.view_layer.update()
        target = Vector((0, 0, 0.5)) if clip == 'Hover' else Vector((0, -0.5, 0.0))
        a, e = math.radians(az), math.radians(el)
        dist = 2.6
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
