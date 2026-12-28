"""The skeleton, the face and the moods."""
import re
from four import *

# ---------- the bones: name, head, tail, parent
R = math.radians
if not FOUR:
    from model import HIP, KNEE, ANKLE
    TRUNK = [(0, 0.40, 0.30), (0, 0.32, 0.90), (0, 0.12, 1.45), (0, 0.05, 1.82), (0, 0.02, 2.05)]
    SCAPULA, SHOULDER, ELBOW, WRIST, TOE, TIP = (0.08, 0.02, 1.62), (0.33, -0.16, 1.40), (0.346, -0.255, 0.79), (0.300, -0.50, 0.20), (0.285, -0.74, 0.13), (0.280, -0.98, 0.11)   # the elbow looks back, so that the paw bends as a cat's
    BALL, CLAW = (0.730, -0.38, 0.13), (0.735, -0.62, 0.11)
def bend(a, m, b, far=0.9):
    """Where the pole stands: from the joint, to the side it bends to."""
    a, m, b = map(np.array, (a, m, b)); u = (b - a) / np.linalg.norm(b - a); v = m - a - u * ((m - a) @ u); return tuple(m + v / np.linalg.norm(v) * far)
BONES = {
    'Root': ((0, 0.9, 0), (0, 0.2, 0), None), 'Torso': (TRUNK[1 if FOUR else 0], tuple(np.add(TRUNK[1 if FOUR else 0], (0, 0, 0.5))), 'Root'),
    'Hips': (TRUNK[0], TRUNK[1], 'Torso'), 'Spine': (TRUNK[1], TRUNK[2], 'Hips'), 'Chest': (TRUNK[2], TRUNK[3], 'Spine'), 'Neck': (TRUNK[3], TRUNK[4], 'Chest'),
    'Level': (TRUNK[4], tuple(np.add(TRUNK[4], (0, 0, 0.4))), 'Root'), 'HeadBase': (TRUNK[4], tuple(np.add(TRUNK[4], (0, 0, 0.4))), 'Neck'), 'Head': (TRUNK[4], tuple(HEAD + (0, 0, 0.64)), 'HeadBase'), 'Jaw': (tuple(HEAD + (0, -0.05, -0.42)), tuple(HEAD + (0, -0.62, -0.74)), 'Head'), 'Hat': (tuple(HEAD + (0, 0.07, HAT_Z)), tuple(HEAD + (0, 0.07, HAT_Z + 0.5)), 'Head'), 'Look': (tuple(HEAD + (0, -1.9, -0.015)), tuple(HEAD + (0, -2.1, -0.015)), 'Head')}
for s, n in ((1, 'L'), (-1, 'R')):
    def put(name, a, b, p, s=s): BONES[name] = ((a[0] * s, a[1], a[2]), (b[0] * s, b[1], b[2]), p)
    toe, tip, foot, claw = TOE, TIP, BALL, CLAW; e, k = bend(SHOULDER, ELBOW, WRIST), bend(HIP, KNEE, ANKLE)
    put(f'Shoulder.{n}', SCAPULA, SHOULDER, 'Chest'); put(f'Arm.{n}', SHOULDER, ELBOW, f'Shoulder.{n}'); put(f'Forearm.{n}', ELBOW, WRIST, f'Arm.{n}'); put(f'Paw.{n}', WRIST, toe, f'Forearm.{n}'); put(f'Toes.{n}', toe, tip, f'Paw.{n}')
    put(f'Thigh.{n}', HIP, KNEE, 'Hips'); put(f'Shin.{n}', KNEE, ANKLE, f'Thigh.{n}'); put(f'Foot.{n}', ANKLE, foot, f'Shin.{n}'); put(f'FootToes.{n}', foot, claw, f'Foot.{n}')
    put(f'PawIK.{n}', WRIST, toe, 'Root'); put(f'Elbow.{n}', e, (e[0], e[1] + 0.2, e[2]), 'Root'); put(f'FootIK.{n}', ANKLE, foot, 'Root'); put(f'Heel.{n}', foot, (foot[0], foot[1] + 0.30, foot[2]), f'FootIK.{n}'); put(f'Ankle.{n}', ANKLE, foot, f'Heel.{n}'); put(f'Flat.{n}', foot, claw, f'FootIK.{n}'); put(f'Flap.{n}', (0.46, -0.20, 1.45), (0.50, -0.42, 0.80), 'Chest'); put(f'Knee.{n}', k, (k[0], k[1] - 0.2, k[2]), 'Root')
    b = HEAD + EAR_BASE; put(f'Ear.{n}', tuple(b), tuple(b + EAR_UP * 0.32), 'Head'); put(f'EarTip.{n}', tuple(b + EAR_UP * 0.32), tuple(b + EAR_UP * 0.8), f'Ear.{n}')
TB = [TAIL[i] for i in np.linspace(0, len(TAIL) - 1, 9).astype(int)]
for i in range(8): BONES[f'Tail.{i + 1}'] = (tuple(TB[i]), tuple(TB[i + 1]), 'Hips' if i == 0 else f'Tail.{i}')
BONES['TailAll'] = (tuple(TB[0]), tuple(TB[1]), 'Hips'); BONES['TailTip'] = (tuple(TB[4]), tuple(TB[5]), 'Tail.4')
MID, EXTRA, LEFT, RIGHT = (1.0, 0.75, 0.10), (0.25, 1.0, 0.45), (0.20, 0.62, 1.0), (1.0, 0.25, 0.22)
CONTROLS = {   # shape, its size, where it stands: along the bone, or a point of the world for what lies on the ground; colour
    'Root': ('disc', (1.75, 1.75, 1), (0, 0.15, 0.01), MID), 'Torso': ('box', (0.95, 1.0, 0.03), (0, 0.32, 0.55), MID), 'Spine': ('ring', (0.95, 1, 0.95), 0.2, MID), 'Chest': ('ring', (0.80, 1, 0.80), 0.15, MID), 'Neck': ('ring', (0.62, 1, 0.62), 0.1, MID),
    'Head': ('ring', (1.10, 1, 1.10), 1.72, MID), 'Hat': ('ring', (1.62, 1, 1.62), -0.02, EXTRA), 'Look': ('ball', (0.16, 0.16, 0.16), 0, EXTRA), 'TailAll': ('ring', (0.36, 1, 0.36), 0.16, EXTRA), 'TailTip': ('ring', (0.42, 1, 0.42), 0.10, EXTRA), 'Jaw': ('ring', (0.17, 1, 0.17), 0.80, EXTRA),
    **{f'{k}.{n}': (*v, c) for n, c in (('L', LEFT), ('R', RIGHT)) for k, v in {'Shoulder': ('ring', (0.30, 1, 0.30), 0.38), 'PawIK': ('box', (0.29, 0.42, 0.20), (TOE[0], TOE[1] + 0.10, 0.19)), 'Elbow': ('ball', (0.09, 0.09, 0.09), 0), 'FootIK': ('box', (0.29, 0.42, 0.20), (BALL[0], BALL[1] + 0.04, 0.19)), 'Knee': ('ball', (0.09, 0.09, 0.09), 0), 'Heel': ('ball', (0.07, 0.07, 0.07), 0.62), 'Flap': ('ball', (0.07, 0.07, 0.07), 0.72), 'Ear': ('ring', (0.30, 1, 0.30), 0.16), 'EarTip': ('ring', (0.17, 1, 0.17), 0.40)}.items()}}
FACE = (('blink', 0.687, 0.0, 1.0, 'Lids: 0 wide open, 0.69 bored, 1 shut'), ('pupil', 0.5, 0.0, 1.0, 'Pupils: 0 a slit, 0.5 usual, 1 wide open'), ('iris', 1.0, 0.5, 1.8, 'Size of the iris: small in fright, big in tenderness'), ('tall', 0.0, 0.0, 1.0, 'The iris becomes a tall oval'), ('cross', 0.0, 0.0, 1.0, 'Eyes to the nose'), ('smile', 0.0, -1.0, 1.0, 'Corners of the mouth'), ('look', 0.0, -1.0, 1.0, 'Eyes to the side'), ('look_up', 0.0, -1.0, 1.0, 'Eyes up and down'), ('gasp', 0.0, 0.0, 1.0, 'The mouth is a little open'), ('yawn', 0.0, 0.0, 1.0, 'The mouth is wide open'), ('fish', 0.0, 0.0, 1.0, 'A perch in the teeth'), ('blink_l', 0.0, 0.0, 1.0, 'Shuts the left eye alone'), ('blink_r', 0.0, 0.0, 1.0, 'Shuts the right eye alone'), ('steady', 0.0, 0.0, 1.0, '1: the head stays level when the body leans'), ('fur', 1.0, 0.0, 1.0, 'Fur in the viewport: 0 hides it and he moves quickly. A render always has it'))

def widget(kind):
    """The wires one takes the bones by."""
    o = bpy.data.objects.get('W_' + kind)
    if o: return o
    t = np.linspace(0, 2 * np.pi, 48, endpoint=False); c, s, z = np.cos(t), np.sin(t), t * 0; loop = lambda b: [(b + i, b + (i + 1) % 48) for i in range(48)]
    if kind == 'ring': v, e = np.stack([c, z, s], 1), loop(0)
    elif kind == 'disc': v, e = np.stack([c, s, z], 1), loop(0)
    elif kind == 'ball': v, e = np.vstack([np.stack(q, 1) for q in ((c, z, s), (c, s, z), (z, c, s))]), loop(0) + loop(48) + loop(96)
    else: v = np.array([(x, y, w) for x in (-1, 1) for y in (-1, 1) for w in (-1, 1)], float); e = [(i, j) for i in range(8) for j in range(i + 1, 8) if bin(i ^ j).count('1') == 1]
    me = bpy.data.meshes.new('W_' + kind); me.from_pydata([tuple(p) for p in v], e, []); o = bpy.data.objects.new('W_' + kind, me); col = bpy.data.collections.get('Widgets')
    if not col: col = bpy.data.collections.new('Widgets'); bpy.context.scene.collection.children.link(col); col.hide_render = True; bpy.context.view_layer.layer_collection.children['Widgets'].exclude = True
    col.objects.link(o); return o

def pole_angle(first, last, pole):
    """So that a paw at rest stays where it was drawn."""
    line = last.tail_local - first.head_local; n = line.cross(pole - first.head_local); p = n.cross(first.tail_local - first.head_local); y = first.tail_local - first.head_local; x = first.matrix_local.to_3x3() @ Vector((1, 0, 0)); a = x.angle(p); return -a if x.cross(p).dot(y) > 0 else a

def skeleton():
    a = bpy.data.armatures.new('RudiWalk' if FOUR else 'Rudi'); o = bpy.data.objects.new('Skeleton', a); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for k, (h, t, p) in BONES.items():
        b = a.edit_bones.new(k); b.head, b.tail = h, t; b.use_deform = k not in CONTROLS or k in ('Spine', 'Chest', 'Neck') or k.startswith('Shoulder')
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); o.show_in_front = True; a.display_type = 'WIRE'; P = o.pose.bones
    ctl, det = a.collections.new('Controls'), a.collections.new('Bones'); det.is_visible = False
    for b in P:
        b.rotation_mode = 'XYZ'; (ctl if b.name in CONTROLS else det).assign(b)
        if b.name not in CONTROLS: continue
        kind, size, at, colour = CONTROLS[b.name]; b.custom_shape = widget(kind); b.use_custom_shape_bone_size = False; b.custom_shape_scale_xyz = size; b.custom_shape_wire_width = 2.5
        if isinstance(at, tuple): m = b.bone.matrix_local.inverted(); b.custom_shape_translation = m @ Vector((at[0] * (-1 if b.name.endswith('.R') else 1), at[1], at[2])); b.custom_shape_rotation_euler = m.to_euler()
        else: b.custom_shape_translation = (0, at, 0)
        b.color.palette = 'CUSTOM'; k = b.color.custom; k.normal, k.select, k.active = colour, [0.5 + 0.5 * x for x in colour], (1, 1, 1)
    for n in ('Neck', 'Shoulder.L', 'Shoulder.R'): a.bones[n].inherit_scale = 'NONE'   # the chest may breathe: its scale stays in it
    def con(b, kind, **kw):
        c = P[b].constraints.new(kind); c.target = o
        for k, v in kw.items(): setattr(c, k, v)
        return c
    for n in 'LR':
        for c, first, last, end, pole in ((f'PawIK.{n}', f'Arm.{n}', f'Forearm.{n}', f'Paw.{n}', f'Elbow.{n}'), (f'FootIK.{n}', f'Thigh.{n}', f'Shin.{n}', f'Foot.{n}', f'Knee.{n}')):
            goal = c.replace('FootIK', 'Ankle')
            P[c]['ik'] = 1.0; P[c].id_properties_ui('ik').update(min=0.0, max=1.0, soft_min=0.0, soft_max=1.0, description='1: the paw stays where this box is. 0: turn the bones by hand')
            for q in (first, last): P[q].ik_stretch = 0.12   # a little spare length, so that the paws hold the ground when he leans
            k = con(last, 'IK', subtarget=goal, chain_count=2); k.pole_target = o; k.pole_subtarget = pole; k.pole_angle = pole_angle(a.bones[first], a.bones[last], Vector(BONES[pole][0]))
            for q in (k, con(end, 'COPY_ROTATION', subtarget=goal), *([con(f'FootToes.{n}', 'COPY_ROTATION', subtarget=f'Flat.{n}')] if 'Foot' in c else [])): f = q.driver_add('influence').driver; f.type = 'SCRIPTED'; v = f.variables.new(); v.name = 'ik'; v.targets[0].id = o; v.targets[0].data_path = f'pose.bones["{c}"]["ik"]'; f.expression = 'ik'
        P[f'PawIK.{n}']['curl'] = 0.0; P[f'PawIK.{n}'].id_properties_ui('curl').update(min=-0.5, max=1.0, soft_min=-0.5, soft_max=1.0, description='Fingers: 1 bent, -0.5 spread')
        f = P[f'Toes.{n}'].driver_add('rotation_euler', 0).driver; f.type = 'SCRIPTED'; v = f.variables.new(); v.name = 'curl'; v.targets[0].id = o; v.targets[0].data_path = f'pose.bones["PawIK.{n}"]["curl"]'; f.expression = f'curl * {math.copysign(1.1, a.bones[f"Toes.{n}"].matrix_local.col[0].x)}'   # a bone along -Y may lie on either side
        con(f'Flap.{n}', 'COPY_ROTATION', subtarget=f'Arm.{n}', mix_mode='ADD', target_space='LOCAL_OWNER_ORIENT', owner_space='LOCAL', influence=0.24)
    level = con('HeadBase', 'COPY_ROTATION', subtarget='Level')
    for i in range(4, 8): con(f'Tail.{i + 1}', 'COPY_ROTATION', subtarget='TailTip', mix_mode='ADD', target_space='LOCAL', owner_space='LOCAL', influence=0.6)
    for i in range(8): con(f'Tail.{i + 1}', 'COPY_ROTATION', subtarget='TailAll', mix_mode='ADD', target_space='LOCAL', owner_space='LOCAL', influence=0.35 + 0.05 * i)
    h = P['Head']
    for k, v, lo, hi, tip in FACE: h[k] = v; h.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi, description=tip)
    drive(level, 'influence', 'steady', o, use=['steady']); drive(P['HeadBase'], 'location', 'yawn * 0.17', o, 1, use=['yawn'])   # a wide open jaw needs room over the collar
    return o

# ---------- how the skin goes with them
def along(p, pts, names, soft):
    """Shares of the bones of a chain, melting into each other at the joints."""
    pts = [np.array(q, float) for q in pts]; s = [np.ones(len(p))]
    for i in range(1, len(pts) - 1): u, v = pts[i] - pts[i - 1], pts[i + 1] - pts[i]; n = u / np.linalg.norm(u) + v / np.linalg.norm(v); s.append(step(-soft[i - 1], soft[i - 1], (p - pts[i]) @ (n / np.linalg.norm(n))))
    s = np.minimum.accumulate(np.array(s)); s = np.vstack([s, np.zeros(len(p))]); return {k: s[i] - s[i + 1] for i, k in enumerate(names)}
def shares(p, melt=0.0, part=None):
    """Which part of the body a point belongs to, by the same fields the body is made of. `melt` is for the cloth."""
    W = {}; pt = lambda k: BONES[k]; q = mir(p); trunk = torso_sdf(p); hind = haunch_sdf(q); foot = paw_sdf(q, (0.735, -0.30, 0.18), 1.0); arm = np.minimum(smin(cap(q, *LEG[0][:2], *LEG[0][2:]), cap(q, *LEG[1][:2], *LEG[1][2:]), 0.03), paw_sdf(q, (0.285, -0.60, 0.18), 1.0)); left = p[:, 0] > 0
    def add(ws, m):
        for k, w in ws.items(): W[k] = W.get(k, 0) + w * m
    k = 0.035 + 0.16 * step(0.65, 1.2, p[:, 2]) + melt; mid = step(0.0, 0.10 + melt, q[:, 0]); a = step(k, -k, arm - np.minimum(np.minimum(trunk, hind), foot)) * mid if part is None else np.full(len(p), float(part == 'Arms')); f = np.full(len(p), float(part == 'Shins')); h = step(0.10 + melt, -0.10 - melt, hind - trunk) * (1 - a) * mid if part is None else np.full(len(p), float(part == 'Thighs'))
    add(along(p, [BONES['Hips'][0], BONES['Hips'][1], BONES['Spine'][1], BONES['Chest'][1], (0, 0.0, 2.3)], ['Hips', 'Spine', 'Chest', 'Neck'], [0.30, 0.28, 0.16]), 1 - a - f - h)
    for n, on in (('L', left), ('R', ~left)):
        g = lambda name: BONES[f'{name}.{n}']; ws = along(p, [(0, 0.02, 1.72), g('Shoulder')[0], g('Arm')[0], g('Forearm')[0], g('Paw')[0], g('Toes')[0], g('Toes')[1]], ['Chest', f'Shoulder.{n}', f'Arm.{n}', f'Forearm.{n}', f'Paw.{n}', f'Toes.{n}'], [0.10, 0.20 + melt, 0.16, 0.10, 0.07])
        if melt: ws = {'Chest': ws['Chest'], f'Shoulder.{n}': ws[f'Shoulder.{n}'], f'Flap.{n}': 1 - ws['Chest'] - ws[f'Shoulder.{n}']}   # the flap of the jacket has a bone of its own
        add(ws, a * on)
        add(along(p, [g('Shin')[0], g('Foot')[0], g('FootToes')[0], g('FootToes')[1]], [f'Shin.{n}', f'Foot.{n}', f'FootToes.{n}'], [0.16, 0.08]), f * on)
        t = 0.25 * step(0.75, 0.05, p[:, 1]) if part is None else 1.0; add({f'Thigh.{n}': t, 'Hips': 1 - t}, h * on)
    return W

def shares4(p):
    """The same for the body on four paws: one skin, the legs melt into the trunk."""
    W = {}; q = mir(p); trunk, fore, hind = trunk4(p), fore4(q), hind4(q); left = p[:, 0] > 0; mid = step(0.0, 0.12, q[:, 0]); a = step(0.13, -0.13, fore - trunk) * mid * (p[:, 1] < -0.05); h = step(0.15, -0.15, hind - trunk) * mid * (p[:, 1] > -0.05)
    low = step(1.02, 0.80, p[:, 2]); a = np.maximum(a, low * (p[:, 1] < -0.10) * step(0.06, 0.16, q[:, 0])); h = np.maximum(h, low * (p[:, 1] >= -0.10) * step(0.06, 0.16, q[:, 0]))
    def add(ws, m):
        for k, w in ws.items(): W[k] = W.get(k, 0) + w * m
    add(along(p, [*TRUNK, tuple(HEAD)], ['Hips', 'Spine', 'Chest', 'Neck', 'Neck '], [0.34, 0.32, 0.20, 0.1]), 1 - a - h); W['Neck'] = W['Neck'] + W.pop('Neck ')
    for n, on in (('L', left), ('R', ~left)):
        g = lambda name: BONES[f'{name}.{n}']
        add(along(p, [SCAPULA if n == 'L' else (-SCAPULA[0], *SCAPULA[1:]), g('Arm')[0], g('Forearm')[0], g('Paw')[0], g('Toes')[0], g('Toes')[1]], [f'Shoulder.{n}', f'Arm.{n}', f'Forearm.{n}', f'Paw.{n}', f'Toes.{n}'], [0.20, 0.15, 0.09, 0.05]), a * on)
        add(along(p, [g('Thigh')[0], g('Shin')[0], g('Foot')[0], g('FootToes')[0], g('FootToes')[1]], [f'Thigh.{n}', f'Shin.{n}', f'Foot.{n}', f'FootToes.{n}'], [0.17, 0.09, 0.06]), h * on)
    return W

def weigh(o, sk, melt=0.0, rounds=0, rigid=None, table=None, part=None):
    """`rigid` gives one share to all the points of a piece, so that a button stays a button."""
    v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); W = table(v) if table else shares(v if rigid is None else rigid, melt, part); names = [k for k in W if np.max(W[k]) > 0.004]; w = np.stack([np.broadcast_to(W[k], len(v)) for k in names], 1).astype(float)
    e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); a, b = e.reshape(-1, 2).T; deg = np.maximum(1, np.bincount(np.r_[a, b], minlength=len(v)))[:, None]
    for _ in range(rounds): s = np.zeros_like(w); np.add.at(s, a, w[b]); np.add.at(s, b, w[a]); w = 0.5 * w + 0.5 * s / deg
    w[w < 0.006] = 0; w /= w.sum(1, keepdims=True)
    for i, n in enumerate(names):
        g = o.vertex_groups.new(name=n); q = np.round(w[:, i] * 200) / 200; order = np.argsort(q); u, at = np.unique(q[order], return_index=True)
        for x, idx in zip(u, np.split(order, at[1:])):
            if x > 0: g.add(idx.tolist(), float(x), 'REPLACE')
    m = o.modifiers.new('skeleton', 'ARMATURE'); m.object = sk; o.modifiers.move(len(o.modifiers) - 1, 0)
def tail_shares(p):
    d, t = tail_near(p); x = t * 8; W = {}; s = [np.ones(len(p))] + [step(i - 0.45, i + 0.45, x) for i in range(1, 8)] + [np.zeros(len(p))]
    for i in range(8): W[f'Tail.{i + 1}'] = s[i] - s[i + 1]
    return W

def ear_bend(o, sk, bone):
    """The tip of the ear folds after its bone: skin and hairs alike, they have one shape."""
    g = bpy.data.node_groups.get('EarBend')
    if not g:
        g = bpy.data.node_groups.new('EarBend', 'GeometryNodeTree'); S = g.interface.new_socket; S('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); S('Fold', in_out='INPUT', socket_type='NodeSocketFloat'); S('Side', in_out='INPUT', socket_type='NodeSocketFloat'); S('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        N = g.nodes.new; L = g.links.new; i, end, put, pos = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeSetPosition'), N('GeometryNodeInputPosition'); base, up = Vector(EAR_BASE), Vector(EAR_UP)
        sub = N('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = base; dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = up; L(pos.outputs[0], sub.inputs[0]); L(sub.outputs[0], dot.inputs[0])
        ramp = N('ShaderNodeMapRange'); ramp.interpolation_type = 'SMOOTHSTEP'; ramp.inputs['From Min'].default_value = EAR_H * 0.22; ramp.inputs['From Max'].default_value = EAR_H * 0.80; L(dot.outputs['Value'], ramp.inputs['Value']); last = pos.outputs[0]
        for sock, axis in (('Fold', EAR_SIDE), ('Side', EAR_FWD)):
            m = N('ShaderNodeMath'); m.operation = 'MULTIPLY'; L(ramp.outputs['Result'], m.inputs[0]); L(i.outputs[sock], m.inputs[1]); r = N('ShaderNodeVectorRotate'); r.rotation_type = 'AXIS_ANGLE'; r.inputs['Center'].default_value = base + up * EAR_H * 0.45; r.inputs['Axis'].default_value = Vector(axis); L(last, r.inputs['Vector']); L(m.outputs[0], r.inputs['Angle']); last = r.outputs[0]
        L(i.outputs[0], put.inputs[0]); L(last, put.inputs['Position']); L(put.outputs[0], end.inputs[0])
    m = o.modifiers.new('bend', 'NODES'); m.node_group = g; o.modifiers.move(len(o.modifiers) - 1, 0); ids = [x.identifier for x in g.interface.items_tree if x.item_type == 'SOCKET' and x.in_out == 'INPUT' and x.name in ('Fold', 'Side')]
    for k, axis in zip(ids, ('rotation_euler[0]', 'rotation_euler[2]')):
        f = getattr(m.properties.inputs, k).driver_add('value').driver; f.type = 'SCRIPTED'; v = f.variables.new(); v.name = 'turn'; raw(v, sk, bone, axis); f.expression = 'turn'

def to_bone(o, sk, bone):
    w = o.matrix_world.copy(); o.parent = sk; o.parent_type = 'BONE'; o.parent_bone = bone; b = sk.data.bones[bone]; o.matrix_parent_inverse = (sk.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted(); o.matrix_basis = w

def raw(v, sk, bone, what):
    """The number of the bone itself: the turned bone would make all this wait for the whole pose at each move."""
    v.targets[0].id = sk; v.targets[0].data_path = f'pose.bones["{bone}"].{what}'

def drive(owner, path, expr, sk, idx=-1, **props):
    d = (owner.driver_add(path, idx) if idx >= 0 else owner.driver_add(path)).driver; d.type = 'SCRIPTED'
    for k in props.get('use', ()): v = d.variables.new(); v.name = k; v.targets[0].id = sk; v.targets[0].data_path = f'pose.bones["Head"]["{k}"]'
    for k, axis in props.get('move', {}).items(): v = d.variables.new(); v.name = k; raw(v, sk, 'Look', axis)
    if 'yawn' in props.get('use', ()): v = d.variables.new(); v.name = 'jaw'; raw(v, sk, 'Jaw', 'rotation_euler[0]'); expr = re.sub(r'\byawn\b', 'max(0, min(1, yawn - jaw * 1.9))', expr)
    if props.get('wink'): v = d.variables.new(); v.name = 'wink'; v.targets[0].id = sk; v.targets[0].data_path = f'pose.bones["Head"]["{props["wink"]}"]'; expr = re.sub(r'\bblink\b', 'max(blink, wink)', expr)
    d.expression = expr

def swell(v, mood):
    """How the skin moves: the pads and the cheeks go with the corners of the mouth."""
    q = mir(v); sx = np.sign(v[:, 0]); g = lambda c, r: np.exp(-(((q - c) / r) ** 2).sum(1)); w = v.copy()
    if mood == 'smile': pad, ch, lip = g((0.18, -0.92, -0.42), (0.15, 0.3, 0.085)), g((0.45, -0.70, -0.31), (0.17, 0.35, 0.12)), g((0.0, -0.85, -0.60), (0.24, 0.3, 0.07)); w[:, 1] -= 0.042 * pad + 0.055 * ch + 0.012 * lip; w[:, 0] += sx * (0.025 * pad + 0.030 * ch); w[:, 2] += 0.040 * ch - 0.012 * pad
    elif mood == 'frown': pad, ch = g((0.12, -0.88, -0.42), (0.14, 0.3, 0.10)), g((0.20, -0.82, -0.60), (0.12, 0.3, 0.09)); w[:, 2] -= 0.018 * pad + 0.02 * ch; w[:, 1] -= 0.012 * ch
    return w
def crease(v, k):
    """A fold along the mouth, soft at its ends."""
    q = mir(v); d = line_dist(q, k); e = MOUTHS[k][-1]; far = np.linalg.norm(q - e, axis=1); w = v.copy(); w[:, 1] += (0.030 * np.exp(-(d / 0.020) ** 2) + 0.012 * np.exp(-(d / 0.055) ** 2)) * step(0.0, 0.10, far + 0.02) * (v[:, 1] < -0.4); return w

def mouth_shapes(o, line=False):
    v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); b = o.shape_key_add(name='Basis')
    if not line: b.data.foreach_set('co', crease(v, 'calm').ravel()); o.data.vertices.foreach_set('co', crease(v, 'calm').ravel())
    for n, m in (('Smile', 'smile'), ('Frown', 'frown')): k = o.shape_key_add(name=n); k.data.foreach_set('co', (swell(mouth_tube(MOUTHS[m])[0] if line else crease(v, m), m) - (0, 0.007 * line, 0)).ravel()); k.value = 0

def mouth_inside():
    """A clean dark inside, a thick tongue, two little fangs above and two smaller ones below."""
    red = mat('Tongue', srgb('#d9655c'), 0.38, Subsurface_Weight=0.35, Subsurface_Scale=0.08); white = mat('Tooth', srgb('#e9dcc8'), 0.35); L = lambda z: float(lip_y(z))
    m0, up, dn, w0 = YAWN; T = np.linspace(0, 2 * np.pi, 96, endpoint=False); ys = np.linspace(-1.5, 0.3, 1500)
    def ring(grow):
        n = np.where(np.sin(T) > 0, 2.64, 2.55); h = np.where(np.sin(T) > 0, up, dn) + grow; r = (np.abs(np.cos(T) / (w0 + grow)) ** n + np.abs(np.sin(T) / h) ** n) ** (-1 / n); return np.cos(T) * r, m0 + np.sin(T) * r
    ox, oz = ring(0.0); low = np.minimum(oz, -0.60); lip = np.array([ys[int(np.argmax(head_sdf(np.stack([ys * 0 + x, ys, ys * 0 + z], 1), True, False) < 0))] for x, z in zip(ox, low)]); lip = sum(np.roll(lip, k) * w for k, w in zip(range(-6, 7), np.hanning(15)[1:-1] / np.hanning(15).sum())); vs, cs = [], []; A, B = srgb('#4d2520'), srgb('#2c1310')
    for i, (gr, dy) in enumerate(((0.050, 0.125), (0.010, 0.140), (-0.008, 0.160), (-0.014, 0.21), (-0.020, 0.27), (-0.030, 0.38), (-0.07, 0.46), (-0.13, 0.50), (-0.19, 0.515))): x, z = ring(gr); vs.append(np.stack([x, lip + dy, z], 1)); cs.append(blend(A * np.ones((96, 3)), B, np.full(96, min(1, dy / 0.42))))
    v = np.vstack(vs + [vs[-1].mean(0, keepdims=True)]); k = len(vs); f = [(i * 96 + j, i * 96 + (j + 1) % 96, (i + 1) * 96 + (j + 1) % 96, (i + 1) * 96 + j) for i in range(k - 1) for j in range(96)] + [((k - 1) * 96 + j, (k - 1) * 96 + (j + 1) % 96, k * 96) for j in range(96)]
    out = [add_mesh('MouthInside', v, f, mat('MouthInside', attr='Col', rough=1.0, Specular_IOR_Level=0.0, Emission_Color=(*srgb('#4a231d'), 1), Emission_Strength=0.30), col=np.vstack(cs + [B[None]]))]
    ty = L(-1.05) + 0.245
    def tongue(p): q = mir(p); d = ell(q, (0.105, ty, -1.050), (0.180, 0.205, 0.122)); d = smin(d, ell(q, (0, ty + 0.13, -1.02), (0.22, 0.20, 0.12)), 0.08); return ssub(d, cap(q, (0, ty - 0.24, -0.955), (0, ty + 0.16, -0.875), 0.008), 0.035)
    out.append(add_mesh('Tongue', *surface(tongue, (-0.38, ty - 0.3, -1.22), (0.38, ty + 0.45, -0.80), 0.018), red))
    def fang(a, m, b, r): return lambda p: smin(cap(p, a, m, r, r * 0.70), cap(p, m, b, r * 0.70, 0.005), 0.003)
    for sx in (1, -1):   # the long ones hang from under the pads, the small ones stand inside the lip
        y = L(-1.11) + 0.070
        for a, m, b, r in (((0.128, -0.852, -0.500), (0.127, -0.858, -0.555), (0.121, -0.852, -0.602), 0.026), ((0.196, y, -1.150), (0.195, y - 0.002, -1.115), (0.190, y + 0.003, -1.080), 0.018)):
            q = np.array((a, m, b)) * (sx, 1, 1); out.append(add_mesh('Fang', *surface(fang(*q, r), q.min(0) - 0.05, q.max(0) + 0.05, 0.0045), white))
    return out
def shut(p, inside=False):
    """Where a point of the open head goes when the mouth is shut: the hole shrinks to the line of the lips, the rest lies on the shut head."""
    q = mir(p); sx = np.where(p[:, 0] < 0, -1.0, 1.0); m = np.array(MOUTHS['calm'][2:]); lip = lambda x: np.interp(x, m[:, 0], m[:, 2]); ex = mouth_edge(q[:, 0], q[:, 2]); deep = np.maximum(0, -head_sdf(p, True, False)); pad = step(0.07, 0.0, ell(q, *PAD_Y))
    f = 0.55 + 0.45 * step(0.40, -0.10, q[:, 1]); z = q[:, 2]; far = q.copy(); far[:, 1] -= jaw_back(z) * f * (1 - pad); far[:, 2] = np.where(z < -0.15, -0.15 + (z + 0.15) / (1 + 0.55 * f * step(-0.15, -0.45, z)), z) * (1 - pad) + z * pad
    x = np.minimum(q[:, 0] * 0.62, 0.212); near = np.stack([x, np.full(len(p), -0.88), lip(x) - 0.004], 1); c = step(0.0, 0.20, ex); c = np.maximum(c, pad * step(-0.50, -0.44, z)); c = np.maximum(c, step(-0.12, 0.02, q[:, 1] - jaw_back(z)) * (not inside)); hid = 1.0 if inside else step(0.012, 0.05, deep) * step(0.05, 0.0, ex); w = far * np.asarray(c)[:, None] + near * (1 - np.asarray(c)[:, None])
    if inside: w = near.copy()
    for _ in range(5): s = head_sdf(w); w -= (np.clip(s, -0.12, 0.12) * step(-0.05, -0.30, z))[:, None] * grad(head_sdf, w)
    w[:, 1] += hid * (0.030 + 0.6 * np.minimum(deep, 0.5)); w[:, 0] *= sx; return w

def jaw_shapes(head, inside, sk):
    """`Shut` on all that moves with the jaw; the value goes from the slider and from the bone."""
    for o in (head, *inside):
        v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        if o is head: w = shut(v)
        elif o.name.startswith('Fang') and v[:, 2].mean() > -0.8: w = v + (0, 0.07, 0.10)
        else: w = shut(v, True)
        o.shape_key_add(name='Basis'); k = o.shape_key_add(name='Shut'); k.data.foreach_set('co', w.ravel()); k.value = 0; drive(k, 'value', '1 - yawn', sk, use=['yawn'])

def swallow(o, sk):
    """The neck sinks back and down, or it would be seen through the open mouth."""
    o.shape_key_add(name='Basis'); v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); k = o.shape_key_add(name='Swallow'); fr = step(0.30, -0.20, v[:, 1]); v[:, 1] += 0.52 * step(1.60, 1.90, v[:, 2]) * fr; v[:, 2] -= 0.72 * np.maximum(0, v[:, 2] - 1.70) * fr; k.data.foreach_set('co', v.ravel()); k.value = 0; drive(k, 'value', 'min(1, yawn * 1.5)', sk, use=['yawn'])

def perch(path):
    """The perch of the game with a round body; X along the fish."""
    img = bpy.data.images.load(path); W, H = img.size; A = np.array(img.pixels[:], 'f').reshape(H, W, 4)[..., 3]; nx, ny = 96, 46; L = 1.45; k = L / W; vs, fs, uv = [], [], []
    body = lambda x: 0.02 + 0.235 * np.sin(np.clip((x - 0.05) / 0.80, 0, 1) ** 0.75 * math.pi) ** 0.8 + 0.055 * step(0.3, 0.75, x) * step(0.95, 0.8, x); mid = lambda x: 0.475 - 0.02 * x
    for side in (1, -1):
        b0 = len(vs)
        for j in range(ny + 1):
            for i in range(nx + 1):
                x, y = i / nx, j / ny; t = max(0, 1 - ((y - mid(x)) / (body(x) * 1.05)) ** 2); th = 0.004 + 0.42 * body(x) * H * k * math.sqrt(t); vs.append(((x - 0.5) * L, -side * th, (y - 0.5) * H * k)); uv.append((x, y))
        for j in range(ny):
            for i in range(nx):
                if A[min(H - 1, int((j + 0.5) / ny * H)), min(W - 1, int((i + 0.5) / nx * W))] < 0.02 and A[max(0, int((j - 0.5) / ny * H)):int((j + 1.5) / ny * H) + 1, max(0, int((i - 0.5) / nx * W)):int((i + 1.5) / nx * W) + 1].max() < 0.02: continue
                a = b0 + j * (nx + 1) + i; q = (a, a + 1, a + nx + 2, a + nx + 1); fs.append(q if side > 0 else q[::-1])
    m = mat('Perch', rough=0.28); t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexImage'); n.image = img; t.links.new(n.outputs[0], b.inputs['Base Color']); t.links.new(n.outputs[1], b.inputs['Alpha']); b.inputs['Coat Weight'].default_value = 0.5; o = add_mesh('Perch', vs, fs, m); u = o.data.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array([uv[i] for q in o.data.polygons for i in q.vertices], 'f').ravel()); img.pack(); return o

MOODS = {
    'calm': dict(face=dict(), bones={}),
    'merry': dict(face=dict(blink=0.55, smile=0.45, pupil=0.60, iris=1.03, look_up=-0.11), bones={}),   # in good spirits, though he would never admit it
    'doubt': dict(face=dict(blink=0.72, look=0.30, iris=0.92, look_up=-0.08), bones={'Head': (-3, 13, 10), 'Ear.R': (0, 14, 0), 'EarTip.R': (40, 0, 0)}),
    'alert': dict(face=dict(blink=0.0, iris=0.56, tall=1.0, pupil=0.75, cross=1.0, look=0.05, look_up=-0.51, gasp=1.0), bones={'Head': (-5, 7, 7), 'Ear.R': (0, 22, 0)}),
    'happy': dict(face=dict(blink=1.0, smile=1.0), bones={'Head': (-7, 12, 5)}),
    'yawn': dict(face=dict(blink=0.83, iris=0.82, look=0.15, look_up=-0.16, yawn=1.0), bones={'Head': (-5, 12, 9)}),
    'sad': dict(face=dict(blink=0.74, look=-0.2, look_up=-0.35, smile=-1.0, pupil=0.7), bones={'Head': (4, 0, 5), 'Chest': (3, 0, 0), 'Ear.L': (0, 8, -14), 'Ear.R': (0, -4, 14), 'EarTip.L': (24, 0, 0), 'EarTip.R': (24, 0, 0)}),
    'tender': dict(face=dict(blink=0.12, iris=1.75, pupil=1.0, look_up=-0.10, smile=0.25), bones={'Head': (-5, 0, 8)}),
    'hunt': dict(face=dict(blink=0.50, pupil=0.05, iris=1.15, look_up=-0.20, smile=-0.3), bones={'Head': (3, 0, 0), 'Ear.L': (6, 0, 0), 'Ear.R': (6, 0, 0)}),
    'fed': dict(face=dict(blink=1.0, smile=0.8, fish=1.0), bones={'Head': (-7, 0, -5)}),
}
def pose(sk, name):
    """The mood from the rest: what was moved by hand goes back."""
    m = MOODS.get(name, {}); P = sk.pose.bones; H = P['Head']
    for b in P: b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
    for n in 'LR': P[f'PawIK.{n}']['ik'] = P[f'FootIK.{n}']['ik'] = 1.0; P[f'PawIK.{n}']['curl'] = 0.0
    for k, v in {**{k: v for k, v, *_ in FACE if k != 'fur'}, **m.get('face', {})}.items(): H[k] = float(v)
    for b, e in m.get('bones', {}).items(): P[b].rotation_euler = [R(x) for x in e]
    sk.update_tag(); bpy.context.view_layer.update()
