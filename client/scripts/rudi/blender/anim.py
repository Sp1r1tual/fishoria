"""The motions of Rudi, written into the model as actions, one key a frame:
blender --background rudi.blend --python anim.py -- <where to save the model>
blender --background rudi_walk.blend --python anim.py -- <where to save the model>
Each model gets the motions of its own stance: the sitting one sits, the one on four paws walks.
Every motion is a loop and stays in its place: who shows it moves the cat himself.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
if 'Walk' in bpy.data.objects['Skeleton'].data.name: os.environ['STANCE'] = 'four'
from rig import FOUR, pose
from four import ROWS

FPS = 24
sk = bpy.data.objects['Skeleton']; P = sk.pose.bones; H = P['Head']
wave = lambda u, shift=0.0: math.sin(2 * math.pi * (u + shift))
def ease(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def bump(u, at, wide): return ease(at - wide, at, u) * (1 - ease(at, at + wide, u))
def turn(bone, x=0, y=0, z=0): P[bone].rotation_euler = [math.radians(v) for v in (x, y, z)]
def put(bone, at, tilt=0):
    """A control at a point of the world; a positive tilt points the toes down."""
    m = (Euler((math.radians(tilt), 0, 0)).to_matrix() @ P[bone].bone.matrix_local.to_3x3()).to_4x4(); m.translation = Vector(at); P[bone].matrix = m

def spin(bone, x=0, y=0, z=0):
    """Turns a bone about the axes of the world: x nods, y rolls, z looks aside."""
    m = P[bone].bone.matrix_local.to_3x3(); P[bone].rotation_euler = (m.inverted() @ Euler([math.radians(v) for v in (x, y, z)]).to_matrix() @ m).to_euler()
def move(bone, x=0, y=0, z=0): P[bone].location = P[bone].bone.matrix_local.to_3x3().inverted() @ Vector((x, y, z))

STEP, STAND = 0.27, 0.64   # half a stride, and the share of the cycle a paw spends on the ground
def step(u):
    """How far a paw is in its stride, its lift, how far it has pushed off, how far it reaches for the ground, and how free of it the paw is."""
    u %= 1
    if u < STAND: return STEP * (2 * u / STAND - 1), 0, ease(0.55, 1.05, u / STAND), 1 - ease(0, 0.22, u / STAND), 0
    q = (u - STAND) / (1 - STAND); return STEP * (1 - 2 * ease(-0.08, 1.0, q)) if q > 0.02 else STEP, math.sin(math.pi * q ** 0.85) ** 1.2, 1 - ease(0.10, 0.70, q), ease(0.55, 1, q), ease(-0.08, 0.42, q) * (1 - ease(0.80, 1, q))
if FOUR:
    BALL, ANKLE, TOE, WRIST = (Vector(P[k].bone.head_local) for k in ('Heel.L', 'FootIK.L', 'Toes.L', 'PawIK.L'))
def hind(n, x, u):
    """The heel stays high behind the toes, lifts at the end of the step, and the paw hangs from it while it flies."""
    y, up, push, reach, air = step(u); tilt = 26 * push * air + 10 * up * (1 - reach); t = Euler((math.radians(tilt), 0, 0)).to_matrix()
    put(f'FootIK.{n}', Vector((0.31 * x, 0.43 + y, BALL.z + 0.12 * up + 0.10 * air * math.sin(math.radians(max(0, tilt))))) + t @ Vector((0, ANKLE.y - BALL.y, ANKLE.z - BALL.z)), tilt); turn(f'Heel.{n}', 24 * push * (1 - 0.7 * air) - 7 * reach)
def fore(n, x, u):
    """The wrist folds back as soon as the paw is up and opens again before the ground."""
    y, up, push, reach, air = step(u); tilt = 26 * push * (1 - air) + 52 * air * (1 - reach) * (0.35 + 0.65 * push) - 6 * reach * air; t = Euler((math.radians(tilt), 0, 0)).to_matrix()
    put(f'PawIK.{n}', Vector((0.29 * x, -0.83 + y, TOE.z + 0.13 * up + 0.24 * air * math.sin(math.radians(max(0, tilt))))) + t @ Vector((0, WRIST.y - TOE.y, WRIST.z - TOE.z)), tilt); P[f'PawIK.{n}']['curl'] = -tilt * (1 - air) / 63 + 0.25 * air * (1 - reach)
    spin(f'Shoulder.{n}', 9 * y / STEP)
def walk(u):
    """As cats go: a hind paw, then the front one of the same side. The hips and the shoulders turn against each other, the head stays level."""
    sway, bob = wave(u, 0.18), wave(2 * u, 0.10)
    move('Torso', 0.030 * sway, 0, 0.018 * bob - 0.03); spin('Torso', 1.0 * wave(2 * u, 0.3)); spin('Hips', 0, -3.0 * sway, 4.0 * wave(u, 0.02 + 0.25)); spin('Chest', 0, 2.5 * sway, -4.0 * wave(u, 0.02 + 0.25)); H['steady'] = 1.0
    spin('Neck', 1.5 * wave(2 * u, 0.35)); spin('Head', 1.6 * wave(2 * u, 0.42), 2.2 * wave(u, 0.30), 1.8 * wave(u, 0.35))
    turn('TailAll', 1.2 * bob, 0, 3.0 * wave(u, 0.05)); turn('TailTip', 4 * wave(2 * u, -0.2), 0, 10 * wave(u, -0.16))
    for n, x, shift in (('L', 1, 0.0), ('R', -1, 0.5)): hind(n, x, u + shift); fore(n, x, u + shift - 0.22); turn(f'Ear.{n}', 2.5 * wave(2 * u, 0.4))
def sit(u):
    """He breathes, blinks, moves his tail, twitches an ear and glances at the water."""
    b = 0.5 - 0.5 * math.cos(4 * math.pi * u); P['Chest'].scale = (1 + 0.022 * b, 1, 1 + 0.030 * b); P['Torso'].location = (0, 0.012 * b, 0); turn('Chest', -0.8 * b); turn('Head', 0.9 * wave(2 * u, -0.15), 0, 1.3 * wave(u))
    glance = ease(0.42, 0.46, u) * (1 - ease(0.72, 0.76, u)); H['look'] = -0.55 * glance; P['Head'].rotation_euler[1] -= math.radians(5 * glance); H['blink'] = 0.687 + 0.313 * max(bump(u, 0.16, 0.025), bump(u, 0.44, 0.025), bump(u, 0.90, 0.025))
    turn('TailAll', 3 * wave(u, 0.2), 0, 7 * wave(u)); turn('TailTip', 6 * wave(2 * u, 0.1), 0, 15 * wave(u, -0.18)); turn('EarTip.L', 16 * max(bump(u, 0.60, 0.018), bump(u, 0.65, 0.018)))

MOTIONS = {'Walk': (walk, 26, 'merry')} if FOUR else {'Sit': (sit, 120, 'calm')}
FACE = ('steady', 'look', 'look_up', 'blink', 'smile', 'pupil')
def bake():
    sc = bpy.context.scene; sc.render.fps = FPS; data = sk.animation_data or sk.animation_data_create()
    bones = [b for b in P if b.name in sk.data.collections['Controls'].bones]
    for name, (motion, n, mood) in MOTIONS.items():
        if old := bpy.data.actions.get(name): bpy.data.actions.remove(old)
        data.action = None; act = bpy.data.actions.new(name); act.use_fake_user = True; data.action = act
        for i in range(n + 1):
            pose(sk, mood); motion(i / n); bpy.context.view_layer.update()
            for b in bones:
                for path in ('location', 'rotation_euler', 'scale'): b.keyframe_insert(path, frame=i + 1)
            for n_ in 'LR': P[f'PawIK.{n_}'].keyframe_insert('["curl"]', frame=i + 1)
            for k in FACE: H.keyframe_insert(f'["{k}"]', frame=i + 1)
        print('MOTION', name, n, 'frames')
    data.action = None; pose(sk, 'calm')

def points(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); c = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', c); e.to_mesh_clear(); return c.reshape(-1, 3)
def drape(name, laps=8):
    """The jacket is cloth: it hangs from the collar and the back, the body pushes it from inside. It is run for a few strides, until each is like the one before,
    and the last one stays in the model as shapes, one a frame. The number `cloth` of the bone Torso goes through them; at 0 the jacket is as it was cut."""
    sc = bpy.context.scene; V, body = bpy.data.objects['Vest'], bpy.data.objects['Body']; act = bpy.data.actions[name]; n = int(act.frame_range[1]) - 1; hidden = [(o, o.hide_viewport) for o in bpy.data.objects if o.type == 'CURVES' or o.type == 'MESH' and o not in (V, body)]
    for o, _ in hidden: o.hide_viewport = True
    data = sk.animation_data; data.action = act; curves = [f for l in act.layers for st in l.strips for b in st.channelbags for f in b.fcurves]; loops = [(f, f.modifiers.new('CYCLES')) for f in curves]
    if V.data.shape_keys: V.shape_key_clear()
    o = V.copy(); o.data = V.data.copy(); o.name = 'Drape'; sc.collection.objects.link(o)
    for m in list(o.modifiers):
        if m.type != 'ARMATURE': o.modifiers.remove(m)
    o.shape_key_add(name='Basis'); co = np.array([v.co for v in o.data.vertices]); back = np.linspace(0, 1, ROWS).repeat(len(co) // ROWS); side = np.abs(np.tile(np.linspace(-1, 1, len(co) // ROWS), ROWS))
    pin = np.maximum(1 - np.clip((back - 0.05) / 0.12, 0, 1), 0.55 * np.clip((0.34 - side) / 0.26, 0, 1)); g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > 0.002: g.add([i], float(w), 'REPLACE')
    hit = body.modifiers.new('hit', 'COLLISION'); body.collision.thickness_outer = 0.030; body.collision.cloth_friction = 6; body.collision.damping = 0.6
    m = o.modifiers.new('cloth', 'CLOTH'); k = m.settings; k.quality = 14; k.mass = 0.35; k.air_damping = 1.2; k.tension_stiffness = k.compression_stiffness = 60; k.shear_stiffness = 22; k.bending_stiffness = 2.2; k.tension_damping = k.compression_damping = k.shear_damping = 8; k.bending_damping = 0.8
    k.vertex_group_mass = 'pin'; k.pin_stiffness = 1.0; k.rest_shape_key = o.data.shape_keys.key_blocks['Basis']; k.effector_weights.gravity = 2.4; c = m.collision_settings; c.collision_quality = 5; c.distance_min = 0.020; c.use_self_collision = False; m.point_cache.frame_start, m.point_cache.frame_end = 1, n * laps + 1
    W = np.zeros((len(co), len(o.vertex_groups)))
    for v in o.data.vertices:
        for e in v.groups: W[v.index, e.group] = e.weight
    bones = [(i, P[x.name]) for i, x in enumerate(o.vertex_groups) if x.name in P]; W = W[:, [i for i, _ in bones]]; W /= W.sum(1, keepdims=True); seen, skins = [], []
    for f in range(1, n * laps + 1):
        sc.frame_set(f); seen.append(points(o))
        if f <= n: skins.append(np.einsum('vb,bij->vij', W, np.array([b.matrix @ b.bone.matrix_local.inverted() for _, b in bones])))
    seen = np.array(seen); last, prev = seen[-n:], seen[-2 * n:-n]; print('CLOTH', name, 'a stride differs from the one before by', np.round(np.linalg.norm(last - prev, axis=2).max(), 4), 'swing', np.round(np.linalg.norm(last.max(0) - last.min(0), axis=1).max(), 3))
    fade = np.linspace(0, 1, n, endpoint=False)[:, None, None]; loop = last * (1 - fade) + prev * fade   # its end meets its beginning exactly
    for f, x in loops: f.modifiers.remove(x)
    body.modifiers.remove(hit); mesh = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(mesh); V.shape_key_add(name='Basis')
    for i in range(n):
        p = np.linalg.solve(skins[i], np.c_[loop[i], np.ones(len(co))][:, :, None])[:, :3, 0]; key = V.shape_key_add(name=f'{name}.{i + 1:02d}', from_mix=False); key.data.foreach_set('co', p.astype('f').ravel())
        d = key.driver_add('value').driver; d.type = 'SCRIPTED'; v = d.variables.new(); v.name = 'c'; v.targets[0].id = sk; v.targets[0].data_path = 'pose.bones["Torso"]["cloth"]'; d.expression = f'max(0, 1 - abs(c - {i + 1}))' + (f' + max(0, 1 - abs(c - {n + 1}))' if i == 0 else '')
    for i in range(n + 1): P['Torso']['cloth'] = float(i + 1); P['Torso'].keyframe_insert('["cloth"]', frame=i + 1)
    P['Torso']['cloth'] = 0.0; data.action = None; pose(sk, 'calm')
    for o, h in hidden: o.hide_viewport = h

if __name__ == '__main__':
    bake()
    if FOUR: P['Torso']['cloth'] = 0.0; P['Torso'].id_properties_ui('cloth').update(min=0.0, description='Which shape of the jacket is on, written by the motions; 0 is the jacket at rest'); drape('Walk')
    bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[sys.argv.index('--') + 1]), compress=True)
