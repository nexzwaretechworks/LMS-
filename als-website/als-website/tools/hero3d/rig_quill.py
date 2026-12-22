"""
Rig and animate the supplied Golden Quill Superhero GLB for the website.

The supplied model (source/golden-quill-superhero.original.glb) is one static, textured mesh in a T-pose.
The website needs a skinned model with 9 named clips, so this script ADDS a skeleton and the same 9
animations the v4 hero uses. It does not remodel, recolour or retexture anything: the mesh is only moved
so its feet stand at height 0, and the original material and texture images are exported unchanged.

    blender -b --factory-startup --python rig_quill.py -- <in.glb> <out.glb> [render_dir]

The motion comes from the same pose functions as build_hero.py (read from that file), so the clips match
the animations the website was built around. The T-pose arms get a fixed correction so that those poses,
written for arms resting ~38 degrees below horizontal, read the same on this model.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Euler, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
RENDER = os.path.abspath(argv[2]) if len(argv) > 2 else None
HERE = os.path.dirname(os.path.abspath(__file__))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=SRC)
mesh = [o for o in scene.objects if o.type == 'MESH'][0]
assert mesh.parent is None and not mesh.data.shape_keys
print('IMPORTED', mesh.name, len(mesh.data.vertices), 'verts', [m.name for m in mesh.data.materials])

# ------------------------------------------------------------------ stand it on the ground (translation only)
zmin = min((mesh.matrix_world @ v.co).z for v in mesh.data.vertices)
mesh.location.z -= zmin
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
bpy.context.view_layer.objects.active = mesh
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
V = [v.co.copy() for v in mesh.data.vertices]
H = max(v.z for v in V)
print('height', round(H, 4))

# ------------------------------------------------------------------ cape vertices (hang well behind / beside the legs)
CTOP, CBOT = 0.44, 0.035
def is_cape(p):
    if p.z >= CTOP + 0.06:
        return False
    if p.z < CTOP and p.y > 0.09:
        return True
    return CBOT < p.z < CTOP and abs(p.x) > 0.215 and p.y > -0.25
CAPE = [i for i, p in enumerate(V) if is_cape(p) and (p.z < CTOP or p.y > 0.12)]
CAPE_SET = set(CAPE)
print('cape verts', len(CAPE))


def mean(vs):
    vs = list(vs)
    return sum(vs, Vector()) / len(vs) if vs else None


def centre(cond, fallback):
    c = mean(p for i, p in enumerate(V) if i not in CAPE_SET and cond(p))
    return c if c is not None else Vector(fallback)


# ------------------------------------------------------------------ landmarks measured from the mesh
ARM_Z = centre(lambda p: 0.40 < abs(p.x) < 0.44 and p.z > 0.40, (0.42, 0, 0.525))
ARM_Y, ARM_ZC = ARM_Z.y, ARM_Z.z
def arm_pt(x):
    c = centre(lambda p: abs(abs(p.x) - x) < 0.02 and abs(p.z - ARM_ZC) < 0.09, (x, ARM_Y, ARM_ZC))
    return Vector((x, c.y, c.z))
LEG = {z: centre(lambda p, z=z: p.x > 0.02 and abs(p.z - z) < 0.02 and p.z < 0.30, (0.1, -0.02, z)) for z in (0.06, 0.15, 0.26)}
NECK = centre(lambda p: abs(p.x) < 0.10 and 0.57 < p.z < 0.62, (0, 0, 0.6))
print('arm y/z', round(ARM_Y, 3), round(ARM_ZC, 3), 'legs', {k: tuple(round(c, 3) for c in v) for k, v in LEG.items()}, 'neck', tuple(round(c, 3) for c in NECK))

# ------------------------------------------------------------------ rig (same bone names as the v4 hero)
arm_data = bpy.data.armatures.new('HeroRig')
rig = bpy.data.objects.new('HeroRig', arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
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


ny = NECK.y
bone('root', (0, 0, 0), (0, -0.12, 0), deform=False)
bone('hips', (0, ny, 0.25), (0, ny, 0.37), 'root')
bone('spine', (0, ny, 0.37), (0, ny, 0.45), 'hips', True)
bone('chest', (0, ny, 0.45), (0, ny, 0.56), 'spine', True)
bone('neck', (0, ny, 0.56), (0, ny, 0.62), 'chest', True)
bone('head', (0, ny, 0.62), (0, ny, 0.98), 'neck', True)
for s, side in ((1, 'L'), (-1, 'R')):
    a0, a1, a2, a3 = (arm_pt(x) for x in (0.15, 0.285, 0.395, 0.47))
    sx = lambda p: Vector((p.x * s, p.y, p.z))
    tip = Vector((0.497 * s, a3.y, a3.z))
    bone(f'shoulder.{side}', (0.04 * s, ARM_Y, ARM_ZC + 0.005), sx(a0), 'chest')
    bone(f'upper_arm.{side}', sx(a0), sx(a1), f'shoulder.{side}', True)
    bone(f'forearm.{side}', sx(a1), sx(a2), f'upper_arm.{side}', True)
    bone(f'hand.{side}', sx(a2), tip, f'forearm.{side}', True)
    bone(f'fingers.{side}', tip, tip + Vector((0.03 * s, 0, 0)), f'hand.{side}', deform=False)   # kept for clip compatibility
    l3, l2, l1 = (Vector((LEG[z].x * s, LEG[z].y, z)) for z in (0.26, 0.15, 0.06))
    bone(f'thigh.{side}', l3, l2, 'hips')
    bone(f'shin.{side}', l2, l1, f'thigh.{side}', True)
    bone(f'foot.{side}', l1, Vector((l1.x, l1.y - 0.12, 0.02)), f'shin.{side}', True)

# cape chains follow the actual cloth: 3 chains (L/M/R) x 4 bones, top hidden under the back quills
def cape_hw(z):
    xs = [abs(V[i].x) for i in CAPE if abs(V[i].z - z) < 0.025]
    return max(xs) if xs else 0.2


def cape_y(x, z):
    ys = sorted(V[i].y for i in CAPE if abs(V[i].x - x) < 0.05 and abs(V[i].z - z) < 0.035)
    return ys[len(ys) // 2] if ys else 0.12 + (CTOP - z) * 0.5


CHAINS = {'L': 0.62, 'M': 0.0, 'R': -0.62}
CAPE_PTS = {}
for cname, u in CHAINS.items():
    pts = []
    for k in range(5):
        z = CTOP - k / 4 * (CTOP - CBOT)
        x = u * cape_hw(z)
        pts.append(Vector((x, cape_y(x, z), z)))
    CAPE_PTS[cname] = pts
    prev = 'chest'
    for i in range(4):
        bone(f'cape.{cname}{i + 1}', pts[i], pts[i + 1], prev, connect=i > 0)
        prev = f'cape.{cname}{i + 1}'

bpy.ops.object.mode_set(mode='OBJECT')
REST = {b.name: b.matrix_local.copy() for b in arm_data.bones}

# ------------------------------------------------------------------ skin: automatic weights for the body
NODEFORM = lambda n: n.startswith('cape') or n.startswith('fingers') or n in ('root', 'shoulder.L', 'shoulder.R')
for b in arm_data.bones:
    if NODEFORM(b.name):
        b.use_deform = False
# The supplied mesh is not watertight, so Blender's heat weighting cannot solve on it directly.
# Weight a watertight voxel copy instead, copy those weights onto the original vertices, delete the copy.
proxy = mesh.copy()
proxy.data = mesh.data.copy()
proxy.name = 'WeightProxy'
scene.collection.objects.link(proxy)
rm = proxy.modifiers.new('Remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.009
bpy.ops.object.select_all(action='DESELECT')
proxy.select_set(True); bpy.context.view_layer.objects.active = proxy
bpy.ops.object.modifier_apply(modifier='Remesh')
print('proxy verts', len(proxy.data.vertices))
bpy.ops.object.select_all(action='DESELECT')
proxy.select_set(True); rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm_data.bones:
    if b.name not in ('root',) and not b.name.startswith('fingers'):
        b.use_deform = True

for g in proxy.vertex_groups:
    mesh.vertex_groups.new(name=g.name)
dt = mesh.modifiers.new('Weights', 'DATA_TRANSFER')
dt.object = proxy
dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'
dt.layers_vgroup_select_dst = 'NAME'
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
bpy.ops.object.modifier_apply(modifier='Weights')
bpy.data.objects.remove(proxy, do_unlink=True)
mesh.parent = rig
am = mesh.modifiers.new('Armature', 'ARMATURE'); am.object = rig

VG = mesh.vertex_groups
def groups_of(i):
    return {VG[g.group].name: g.weight for g in mesh.data.vertices[i].groups if g.weight > 1e-4}


# bodies that heat weighting could not reach: nearest deform bone segment
def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length

BODY_BONES = [b for b in arm_data.bones if b.use_deform and not b.name.startswith('cape')]
for b in BODY_BONES:
    if VG.get(b.name) is None:
        VG.new(name=b.name)
print('groups with no heat weights:', [b.name for b in BODY_BONES if not any(VG[b.name].index in [g.group for g in v.groups] for v in mesh.data.vertices)])
fixed = 0
for i, p in enumerate(V):
    if i in CAPE_SET:
        continue
    if sum(groups_of(i).values()) < 1e-3:
        nb = min(BODY_BONES, key=lambda b: seg_dist(p, b.head_local, b.tail_local))
        VG.get(nb.name).add([i], 1.0, 'REPLACE')
        fixed += 1
print('unweighted body verts fixed by nearest bone:', fixed)

# arm bones may only move the arm itself: strip them from anything (cape corners, quills) away from the arm tube
ARM_BONES = [n for n in VG.keys() if n.split('.')[0] in ('upper_arm', 'forearm', 'hand')]
stripped = 0
for i, p in enumerate(V):
    gs = groups_of(i)
    if not any(n in gs for n in ARM_BONES):
        continue
    d = math.hypot(p.y - ARM_Y, p.z - ARM_ZC)
    ax = abs(p.x)
    if ax < 0.13:
        off = True                                    # torso / head / quills
    elif ax < 0.24:
        off = d > 0.085 or p.y > ARM_Y + 0.07         # armpit: cape corners and back quills sit behind the arm
    else:
        off = d > 0.14                                # forearm and hand, watch included
    if off:
        for n in ARM_BONES:
            if n in gs:
                VG[n].remove([i])
        if sum(groups_of(i).values()) < 1e-3:
            VG['chest'].add([i], 1.0, 'REPLACE')
        stripped += 1
print('verts with arm weights removed (not part of the arm):', stripped)

# chunky sculpted boots: rigid on the foot bone, blending into the shin above the cuff
for i, p in enumerate(V):
    if i in CAPE_SET or p.z >= 0.14:
        continue
    side = 'L' if p.x > 0 else 'R'
    k = 1.0 if p.z < 0.10 else 1.0 - (p.z - 0.10) / 0.04
    for g in list(groups_of(i)):
        VG[g].remove([i])
    VG[f'foot.{side}'].add([i], k, 'REPLACE')
    if k < 1.0:
        VG[f'shin.{side}'].add([i], 1.0 - k, 'REPLACE')

# cape: weights by position on the cloth (across the 3 chains, down the 4 bones; top rows stay on the chest)
for g in list(VG):
    if g.name.startswith('cape'):
        VG.remove(g)
for cname in CHAINS:
    for i in range(4):
        VG.new(name=f'cape.{cname}{i + 1}')
cape_idx = list(CAPE)
for g in VG:
    g.remove(cape_idx)


def chain_weights(u):
    ks = [('R', -0.62), ('M', 0.0), ('L', 0.62)]
    if u <= -0.62:
        return {'R': 1.0}
    if u >= 0.62:
        return {'L': 1.0}
    for (n0, u0), (n1, u1) in zip(ks, ks[1:]):
        if u0 <= u <= u1:
            k = (u - u0) / (u1 - u0)
            return {n0: 1 - k, n1: k}


def seg_weights(t):
    """t 0 (top) .. 1 (hem) -> {bone index 1..4: w}, blended across the joints"""
    t = max(0.0, min(1.0, t))
    f = t * 4
    i = min(3, int(f))
    out = {i + 1: 1.0}
    frac = f - i
    if i > 0 and frac < 0.35:                      # just below a joint: share with the bone above
        k = 0.5 + 0.5 * frac / 0.35
        out = {i + 1: k, i: 1 - k}
    return out


for i in cape_idx:
    p = V[i]
    t = (CTOP - p.z) / (CTOP - CBOT)
    u = p.x / max(0.05, cape_hw(p.z))
    w_body = max(0.0, 1.0 - t / 0.10) if t < 0.10 else 0.0      # the top edge is held by the chest
    for cn, wc in chain_weights(u).items():
        for bi, ws in seg_weights(t).items():
            w = wc * ws * (1 - w_body)
            if w > 1e-4:
                VG[f'cape.{cn}{bi}'].add([i], w, 'ADD')
    if w_body > 0:
        VG['chest'].add([i], w_body, 'ADD')

# limit to 4 influences, normalise
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
zero = sum(1 for i in range(len(V)) if sum(groups_of(i).values()) < 0.99)
print('verts without full weight:', zero)

# ------------------------------------------------------------------ poses: the v4 pose functions, read from build_hero.py
src = open(os.path.join(HERE, 'build_hero.py'), encoding='utf-8').read()
a, b = src.index('def cape_wave('), src.index('def refpose(')
exec(src[a:b], globals())          # cape_wave, merge, hover, flight, bank, climb, dive, blend, crouch, spread

def ease(x):
    return x * x * (3 - 2 * x)


PB = rig.pose.bones
for pb in PB:
    pb.rotation_mode = 'QUATERNION'
# the v4 rest arm hangs ~38.5 deg below horizontal; this model's rest arm is horizontal (T-pose)
ARM_DROP = math.radians(38.5)
CORR = {'upper_arm.L': Quaternion((0, 1, 0), ARM_DROP), 'upper_arm.R': Quaternion((0, 1, 0), -ARM_DROP)}


def arm_rot(bname, deg):
    R = Euler([math.radians(x) for x in deg], 'XYZ').to_quaternion()
    if bname in CORR:
        R = R @ CORR[bname]
    B = REST[bname].to_quaternion()
    return B.inverted() @ R @ B


CAPE_LIFT, CAPE_SIDE = 0.85, 0.25


def apply(pose):
    for pb in PB:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    for bn in CORR:                                   # arms down even when a pose does not mention them
        PB[bn].rotation_quaternion = arm_rot(bn, (0, 0, 0))
    for bname, val in pose.items():
        if bname.endswith('@curl'):
            continue                                  # the supplied hands are sculpted open; no finger bones to curl
        if os.environ.get('HERO_NOCAPE') and bname.startswith('cape'):
            continue
        if bname.endswith('@loc'):
            PB[bname[:-4]].location = val
        elif bname.startswith('cape'):
            # this cape is shorter and fused to the body: keep the lift/flutter, damp the sideways sweep
            PB[bname].rotation_quaternion = arm_rot(bname, (val[0] * CAPE_LIFT, val[1] * CAPE_SIDE, val[2] * CAPE_SIDE))
        elif bname in PB:
            PB[bname].rotation_quaternion = arm_rot(bname, val)


CLIPS = {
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
    for f in list(range(0, frames, 2)) + [frames]:
        t = f / frames
        apply(fn(t % 1.0) if loop else fn(t))
        for pb in PB:
            q = pb.rotation_quaternion.copy()
            if pb.name in prevq and prevq[pb.name].dot(q) < 0:
                q.negate(); pb.rotation_quaternion = q
            prevq[pb.name] = q
            pb.keyframe_insert('rotation_quaternion', frame=f + 1)
            if pb.name == 'hips':
                pb.keyframe_insert('location', frame=f + 1)
    print('clip', name, frames)
rig.animation_data.action = bpy.data.actions['Hover']

# ------------------------------------------------------------------ optional preview renders (Cycles; Eevee cannot compile on this GPU)
if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = int(os.environ.get('HERO_SAMPLES', '32'))
    scene.cycles.use_denoising = True
    res = int(os.environ.get('HERO_RES', '640'))
    scene.render.resolution_x = scene.render.resolution_y = res
    w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True
    bgc = [float(c) for c in os.environ.get('HERO_BG', '0.035,0.037,0.042').split(',')]
    w.node_tree.nodes['Background'].inputs[0].default_value = (*bgc, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    for loc, e in (((3, -4, 5), 3.2), ((-4, 2, 3), 1.4), ((0, 5, 2), 2.0), ((0, -5, -1), 0.6)):
        L = bpy.data.lights.new('L', 'SUN'); L.energy = e; L.angle = 0.3
        o = bpy.data.objects.new('L', L); scene.collection.objects.link(o)
        o.rotation_euler = (Vector(loc) * -1).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scene.collection.objects.link(cam)
    scene.camera = cam; cam.data.lens = 60
    shots = [('rest_front', None, 0, 0, 5), ('hover_front', 'Hover', 12, 0, 6), ('hover_34', 'Hover', 12, -32, 8),
             ('hover_side', 'Hover', 12, -90, 5), ('hover_back', 'Hover', 12, 180, 10),
             ('flight_side', 'Flight', 12, -90, 8), ('flight_34', 'Flight', 12, -40, 22), ('flight_top', 'Flight', 12, -20, 65),
             ('fast_34', 'FastFlight', 30, -40, 18), ('bankL', 'BankLeft', 12, -30, 15), ('climb', 'Climb', 12, -60, 10), ('dive', 'Dive', 12, -50, 20)]
    shots += [(f'seq_Takeoff_{k}', 'Takeoff', 1 + k * 6, -35, 8) for k in range(6)]
    shots += [(f'seq_Land_{k}', 'Land', 1 + k * 7, -35, 8) for k in range(6)]
    only = os.environ.get('HERO_SHOTS')
    for name, clip, frame, az, el in shots:
        if only and name not in only.split(',') and not (only == 'seq' and name.startswith('seq')):
            continue
        flat = clip not in (None, 'Hover') and not name.startswith('seq')
        if clip is None:
            rig.animation_data.action = None
            for pb in PB:
                pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        else:
            rig.animation_data.action = bpy.data.actions[clip]
        # flight clips are posed for a body the website lays horizontal: do the same here
        rig.rotation_euler = (math.radians(90), 0, 0) if flat else (0, 0, 0)
        rig.location = (0, 0, 0.5) if flat else (0, 0, 0)
        scene.frame_set(frame)
        target = Vector((0, -0.5, 0.5)) if flat else Vector((0, 0, 0.5))
        R = float(os.environ.get('HERO_DIST', '2.9'))
        A, E = math.radians(az), math.radians(el)
        cam.location = target + Vector((math.sin(A) * math.cos(E) * R, -math.cos(A) * math.cos(E) * R, math.sin(E) * R))
        cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(RENDER, name + '.png')
        bpy.ops.render.render(write_still=True)
    rig.rotation_euler = (0, 0, 0); rig.location = (0, 0, 0)
    rig.animation_data.action = bpy.data.actions['Hover']
    scene.frame_set(1)

# ------------------------------------------------------------------ export: original material and textures, no mesh compression
for pb in PB:
    pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True); mesh.select_set(True)
kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False,
          export_animations=True, export_skins=True, export_def_bones=False,
          export_draco_mesh_compression_enable=False, export_image_format='AUTO', export_yup=True,
          export_animation_mode='ACTIONS', export_morph=False)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props})
print('EXPORTED', OUT, os.path.getsize(OUT), 'bytes')
