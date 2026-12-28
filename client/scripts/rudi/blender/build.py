"""Builds Rudi, saves rudi.blend and renders him:
blender --background --factory-startup --python build.py -- <folder for the results>
VIEWS=front,three,side,back,face,coach  MOOD=calm,doubt,alert,sad,happy,fed,yawn  SPP=samples  FUR=share of the hairs, 0..1
STANCE=four builds him on four paws and saves rudi_walk.blend
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
import fur as F
out = sys.argv[sys.argv.index('--') + 1]; here = os.path.dirname(os.path.abspath(__file__)); env = os.environ.get
bpy.ops.wm.read_factory_settings(use_empty=True)
Q = float(env('FUR', 1)); skin = mat('Skin', attr='Col', rough=0.8); hm = hair_material()

def face_detail(p):
    q = mir(p); r = np.linalg.norm((egg(q) - EYE) / EYE_S, axis=1); front = step(-0.25, -0.45, p[:, 1])
    return front * np.maximum(step(0.16, 0.06, mouth_dist(q)), np.maximum(step(0.30, 0.10, np.abs(r - 1.05)), step(0.12, 0.04, np.abs(cavity(q)))))
STILL = -0.10   # above it neither a smile nor an open jaw moves the head: one coat for both heads, and nothing to count
# the coat
v, f = surface(head_sdf, (-1.35, -1.5, -1.05), (1.35, 1.3, 1.1), 0.018); v, f = simplify(v, f, 0.36, face_detail); h = add_mesh('Head', v, f, skin, col=head_col(v) * 0.97); hf = head_fur(v, f, hm, int(230000 * Q)); give_uv(h); low = F.roots(hf)[:, 2] < STILL; uv = F.ROOT_UV[low]; top = divide(hf, low, 'HeadTop'); top2 = spare(top); hf2 = follow(hf, h, uv)
v, f = surface(lambda p: head_sdf(p, True), (-1.35, -1.5, -1.60), (1.35, 1.3, 1.1), 0.021); v, f = simplify(v, f, 0.42, face_detail); hy = add_mesh('HeadYawn', v, f, skin, col=head_col(v, True) * 0.8); hyf = head_fur(v, f, hm, int(170000 * Q), True); give_uv(hy); low = F.roots(hyf)[:, 2] < STILL; uv = F.ROOT_UV[low]; bpy.data.objects.remove(divide(hyf, low, 'Same')); hyf2 = follow(hyf, hy, uv); ml = mouth_line(); inside = mouth_inside(); gasp = gasp_mouth()
if FOUR:
    G4 = clear(jacket4(), ((body4, 0.062),)); C4 = clear(collar4(G4), ((head4, 0.045), (body4, 0.045)))
    v, f = simplify(*surface(body4, (-0.85, -1.6, -0.05), (0.85, 1.15, 2.4), 0.026), 0.55); b = add_mesh('Body', v, f, skin, col=col4(v) * 0.88); hair = coat4(v, f, hm, int(300000 * Q), cover4, under(G4, C4)); give_uv(b); follow(hair, b, F.ROOT_UV)
else:
    skins = {}
    for name, sdf, lo, hi, h_, n, bare, share in (('Body', bulk_sdf, (-1.0, -1.0, -0.05), (1.0, 1.4, 3.0), 0.034, 170000, 0.4, 0.30), ('Arms', arms_sdf, (-0.75, -1.4, -0.05), (0.75, 0.4, 1.8), 0.028, 130000, 1.12, 0.50), ('Thighs', thighs_sdf, (-1.0, -0.6, -0.05), (1.0, 1.1, 1.2), 0.032, 60000, 0.70, 0.30), ('Shins', shins_sdf, (-1.1, -0.9, -0.05), (1.1, 0.5, 0.9), 0.028, 56000, 9.0, 0.50)):
        v, f = simplify(*surface(sdf, lo, hi, h_), share, lambda p: step(1.20, 1.40, p[:, 2]) * (name == 'Body')); o = skins[name] = add_mesh(name, v, f, skin, col=body_col(v, name == 'Arms') * 0.88); hair = body_fur(v, f, hm, int(n * Q), name, sdf, bare); give_uv(o); follow(hair, o, F.ROOT_UV)
    b = skins['Body']
v, f = simplify(*surface(tail_sdf, (-0.5, 0.3, 0.9) if FOUR else (0.0, -0.2, -0.1), (0.5, 2.0, 2.9) if FOUR else (2.5, 2.05, 1.6), 0.034), 0.5); t = add_mesh('Tail', v, f, skin, col=tail_col(v) * 0.7); tf = tail_fur(v, f, hm, int(62000 * Q)); give_uv(t); follow(tf, t, F.ROOT_UV)

# the head and what is on it, in its own space
root = bpy.data.objects.new('HeadRoot', None); bpy.context.collection.objects.link(root); root.location = HEAD; root.empty_display_size = 0.2
parts = [ml, gasp, top, top2, h, hf, hf2, hy, hyf, hyf2, *inside, nose(mat('Nose', srgb('#cf6a62'), 0.5)), whiskers(mat('Whisker', (0.9, 0.88, 0.82), 0.3))]
lm = felt(); pink = mat('EarSkin', srgb('#dc9a86'), 0.6, Subsurface_Weight=0.4); back = mat('EarBack', srgb('#a85a20'), 0.8); eyes, lids, lows, ears = [], [], [], []
for sx in (1, -1):
    er = bpy.data.objects.new('EyeRoot', None); bpy.context.collection.objects.link(er); er.empty_display_size = 0.2; er.location = EYE * (sx, 1, 1); er.scale = EYE_S; er.rotation_euler = (0, 0, math.radians(8 * sx)); parts.append(er)
    e = sphere('Eye', 1.0, eye_material(sx)); e.parent = er; eyes.append((e, sx))
    l = lid(lm); l.parent = er; lids.append(l); egg_mod(e); ll = low_lid(lm); ll.parent = er; lows.append(ll); egg_mod(eye_line(bpy.data.materials.get('EyeLine') or mat('EyeLine', srgb('#1d0d07'), 0.8))).parent = er
    a = ear(pink); a.data.materials.append(back); coat = ear_fur(hm, int(20000 * Q)); g = [a, *coat, *(spare(o, 0.3) for o in coat if not o.name.startswith('EarTuft'))]; ears.append((g, 'Ear.L' if sx > 0 else 'Ear.R'))
    for o in g:
        if sx < 0: o.scale.x = -1
parts += [o for g, _ in ears for o in g]
hr = bpy.data.objects.new('HatRoot', None); bpy.context.collection.objects.link(hr); hr.empty_display_size = 0.2; parts.append(hr); hr.location = (0, 0.07, HAT_Z); hr.rotation_euler = (math.radians(-6), math.radians(-2), 0)
for o in (*hat(), loose_straw(), *leaves()): o.parent = hr; o.matrix_parent_inverse = Matrix.Translation((0, -0.05, -HAT_Z))
fish = perch(os.path.join(here, '..', '..', '..', 'src', 'assets', 'fish', 'perch.webp')); fish.location = (0.05, -0.98, -0.65); fish.rotation_euler = (math.radians(6), math.radians(4), 0); parts.append(fish)
for o in parts: o.parent = root
if FOUR: V, neck, ride = vest4(G4, C4)
else: V, vf = vest(); extras = pockets(vf); extras.append(collar(vf))
on_cloth()

# the skeleton
sk = skeleton(); bpy.context.view_layer.update()
weigh(t, sk, table=tail_shares)
if FOUR:
    weigh(b, sk, table=shares4, rounds=7); weigh(V, sk, table=shares4, rounds=30); like_row(neck, V, sk)
    for o in ride: bind(o, V)
else:
    swallow(b, sk)
    for name, rounds in (('Body', 6), ('Arms', 3), ('Thighs', 0), ('Shins', 3)): weigh(skins[name], sk, part=name, rounds=rounds)
    weigh(V, sk, melt=0.16, rounds=40)
    stitches = [o for o in extras if o.type == 'CURVE']; bpy.ops.object.select_all(action='DESELECT')
    for o in stitches: o.select_set(True)
    bpy.context.view_layer.objects.active = stitches[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); thread = bpy.context.object; thread.name = 'Stitches'; weigh(thread, sk, melt=0.14)
    for o in extras[:]:
        if o in stitches: continue
        if o.name.startswith('Button'): c = np.array(o.location)[None]; o.data.transform(o.matrix_basis); o.matrix_basis = Matrix(); weigh(o, sk, melt=0.14, rigid=c)
        else: weigh(o, sk, melt=0.14, rounds=2)
jaw_shapes(hy, inside, sk); to_bone(root, sk, 'Head'); bpy.context.view_layer.update(); to_bone(hr, sk, 'Hat')
for g, bone in ears:
    for o in g: to_bone(o, sk, bone); ear_bend(o, sk, bone.replace('Ear', 'EarTip'))
er_kids = [o for o in bpy.data.objects if o.parent and o.parent.name.startswith('EyeRoot')]; mouth_shapes(h); mouth_shapes(ml, True)
for o in (h, ml):
    for k, e in (('Smile', 'max(0, smile)'), ('Frown', 'max(0, -smile)')): drive(o.data.shape_keys.key_blocks[k], 'value', e, sk, use=['smile'])
for l, wink in zip(lids, ('blink_l', 'blink_r')):
    k = l.data.shape_keys.key_blocks; drive(k['Shut'], 'value', 'blink', sk, use=['blink'], wink=wink); drive(k['Curve'], 'value', 'max(0, blink - 0.9) * 10', sk, use=['blink'], wink=wink)
    for p in ('hide_render', 'hide_viewport'):
        drive(l, p, 'blink < 0.02', sk, use=['blink'], wink=wink)
for er in [o for o in bpy.data.objects if o.name.startswith('EyeRoot')]: drive(er, 'scale', f'{EYE_S[2]} * (1 + 0.10 * max(0, 0.2 - blink))', sk, 2, use=['blink']); drive(er, 'scale', f'{EYE_S[0]} * (1 - 0.15 * max(0, 0.2 - blink))', sk, 0, use=['blink'])
for e, sx in eyes:
    n = e.data.materials[0].node_tree.nodes; put = lambda k, ex, *u: drive(n[k].outputs[0], 'default_value', ex, sk, use=u, move={'go_x': 'location[0]', 'go_z': 'location[2]'} if k.startswith('Look') else {})
    put('LookX', f'{-0.055 * sx} + 0.04 + 0.15 * max(-1, min(1, look - go_x)) - {0.078 * sx} * cross - 0.04 * cross', 'look', 'cross'); put('LookZ', '-0.035 + 0.13 * max(-1, min(1, look_up + go_z)) + 0.05 * (1 - blink)', 'look_up', 'blink'); put('IrisX', '0.13 * iris', 'iris'); put('IrisZ', '0.13 * iris * (1 + 0.65 * tall)', 'iris', 'tall')
    put('PupilX', '0.13 * iris * min(0.14 + 1.12 * pupil, 0.50 + 0.40 * pupil)', 'iris', 'pupil'); put('PupilZ', '0.13 * iris * (1 + 0.65 * tall) * max(0.80 - 0.16 * pupil, 0.50 + 0.40 * pupil)', 'iris', 'tall', 'pupil')
for o, wink in zip(lows, ('blink_l', 'blink_r')):
    for p in ('hide_render', 'hide_viewport'): drive(o, p, 'blink < 0.97', sk, use=['blink'], wink=wink)
for p in ('hide_render', 'hide_viewport'): drive(gasp, p, 'gasp < 0.5', sk, use=['gasp'])
for o in (h, hf, hf2, ml):   # a switched off mesh is counted anew at each move of the body, one shrunk to a point is not
    for i in range(3): drive(o, 'scale', '0.0001 if yawn > 0.03 else 1', sk, i, use=['yawn'])
for o, e in ((x, 'yawn < 0.03') for x in (hy, hyf, hyf2, *inside)):
    for p in ('hide_render', 'hide_viewport')[:1 if o.get('rest') else 2]: drive(o, p, e, sk, use=['yawn'])
for p in ('hide_render', 'hide_viewport'): drive(fish, p, 'fish < 0.5', sk, use=['fish'])

# the slits of the hat are cut once and for all: cutting them anew at each move is slow
bpy.context.view_layer.update(); brim = bpy.data.objects['HatBrim']; me = bpy.data.meshes.new_from_object(brim.evaluated_get(bpy.context.evaluated_depsgraph_get())); brim.modifiers.clear(); brim.data = me
for o in [o for o in bpy.data.objects if o.name.startswith('cut')]: bpy.data.objects.remove(o)
for o in [o for o in bpy.data.objects if o.get('rest')]: o.hide_viewport = True   # only now: Blender does not count the place of a hidden thing, and it could not be bound to a bone
for o in [o for o in bpy.data.objects if o.type == 'CURVES' and o.name != 'Whiskers' and not o.get('rest')]:
    old = [d.driver for d in (o.animation_data.drivers if o.animation_data else ()) if d.data_path == 'hide_viewport']
    if old: v = old[0].variables.new(); v.name = 'fur'; v.targets[0].id = sk; v.targets[0].data_path = 'pose.bones["Head"]["fur"]'; old[0].expression = f'{old[0].expression} or fur < 0.5'
    else: drive(o, 'hide_viewport', 'fur < 0.5', sk, use=['fur'])

# light and camera
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = int(env('SPP', 32)); sc.cycles.preview_samples = 32; sc.cycles.use_preview_denoising = True; sc.cycles.max_bounces = 8; sc.cycles.use_denoising = True; sc.cycles.denoising_use_gpu = True; sc.cycles.adaptive_threshold = 0.02; sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.0
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.28, 0.285, 0.32, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
def area(name, loc, size, e, c):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = e; l.color = c; o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 2.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area('Key', (-4.5, -6, 5.4), 7, 900, (1, 0.95, 0.88)); area('Fill', (5, -5, 2.4), 6, 420, (0.98, 0.96, 1)); area('Rim', (3.5, 5, 6), 4, 110, (1, 0.92, 0.82))
bpy.ops.mesh.primitive_plane_add(size=40); fl = bpy.context.object; fl.name = 'Floor'; fl.is_shadow_catcher = True; sc.render.film_transparent = True; fl.data.materials.append(mat('Floor', (0.098, 0.115, 0.165), 0.95))
cam = bpy.data.cameras.new('Camera'); co = bpy.data.objects.new('Camera', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 100; sc.render.resolution_x, sc.render.resolution_y = 648, 900
VIEW = {'front': (0, 2, 12.5, 2.03), 'three': (27, 3, 12.5, 2.03), 'side': (86, 2, 12.5, 2.03), 'back': (176, 3, 12.5, 2.03), 'face': (0, 2, 8, 2.95), 'coach': (0, 4, 9, 2.45)}
lr = bpy.data.objects.new('LightRig', None); sc.collection.objects.link(lr)
for o in list(sc.objects):
    if o.type == 'LIGHT': o.parent = lr
def look(name):
    lr.rotation_euler = (0, 0, math.radians(VIEW[name][0]))   # the light goes with the camera
    ang, el, dist, tz = VIEW[name]; a, e = math.radians(ang), math.radians(el); co.location = (math.sin(a) * math.cos(e) * dist, -math.cos(a) * math.cos(e) * dist, tz + math.sin(e) * dist); co.rotation_euler = (Vector((0.1, 0, tz)) - co.location).to_track_quat('-Z', 'Y').to_euler()
# what is seen when the file is opened: the cat through the camera, with his fur
pose(sk, 'calm'); look('three'); bpy.ops.object.select_all(action='DESELECT')
for s in bpy.data.screens:
    for a in s.areas:
        if a.type == 'VIEW_3D':
            sp = a.spaces[0]; sp.shading.type = 'MATERIAL'; sp.region_3d.view_perspective = 'CAMERA'; sp.region_3d.view_camera_zoom = 22; sp.overlay.show_overlays = True; sp.overlay.show_extras = False; sp.overlay.show_relationship_lines = False; sp.overlay.show_floor = False; sp.overlay.show_axis_x = False; sp.overlay.show_axis_y = False
bpy.context.view_layer.objects.active = sk; sk.select_set(True); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'rudi_walk.blend' if FOUR else 'rudi.blend'), compress=True)
for m in env('MOOD', 'calm').split(','):
    pose(sk, m)
    for n in filter(None, env('VIEWS', 'front,three,back,face').split(',')): look(n); sc.render.filepath = os.path.join(out, f'{m}_{n}.png'); bpy.ops.render.render(write_still=True)
