"""Renders the pictures of RudiPortrait.tsx, one for each mood, without loss; pack.cjs then packs them into src/assets/rudi:
blender --background rudi.blend --python frames.py -- <folder for the pictures>
node pack.cjs <the same folder>
SPP=samples  MOOD=calm,alert,sad,happy
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
from rig import MOODS, pose

out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
SIZE = (318, 375)   # twice the 150 px of the screen and a little over; the styles keep the same proportions
ANGLE, UP, DISTANCE, SIDE, HEIGHT = 20, 3, 12.5, 0.25, 2.03

# He looks at the bubble on his right hand, so the head turns the other way than in the concept.
MOODS.update(
    calm=MOODS['merry'],
    alert=dict(face=MOODS['alert']['face'], bones={'Head': (-6, -4, -5)}),
    sad=dict(face={**MOODS['sad']['face'], 'look': -0.1}, bones={'Head': (4, 0, -5), 'Ear.L': (0, 8, -14), 'Ear.R': (0, -4, 14), 'EarTip.L': (24, 0, 0), 'EarTip.R': (24, 0, 0)}),
    happy=dict(face=MOODS['fed']['face'], bones={'Head': (-7, -4, -5)}))

sc = bpy.context.scene; sk = bpy.data.objects['Skeleton']; cam = bpy.data.objects['Camera']
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
sc.cycles.samples = int(os.environ.get('SPP', 300)); r = sc.render; r.film_transparent = True
r.resolution_x, r.resolution_y = SIZE; r.resolution_percentage = 100
s = r.image_settings; s.file_format = 'PNG'; s.color_mode = 'RGBA'
bpy.data.objects['Floor'].visible_camera = False   # he sits on the board of the HUD
a, e = math.radians(ANGLE), math.radians(UP); aim = Vector((math.cos(a) * SIDE, math.sin(a) * SIDE, HEIGHT))
cam.location = aim + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * DISTANCE
cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 100; bpy.data.objects['LightRig'].rotation_euler = (0, 0, a)

# On the screen the cat is small: a larger and darker perch does not melt into the white muzzle.
fish = bpy.data.objects['Perch']; fish.scale = (1.3, 1.1, 1.3); fish.location.y -= 0.05; t = fish.active_material.node_tree
g = t.nodes.new('ShaderNodeGamma'); g.inputs['Gamma'].default_value = 1.9; b = t.nodes['Principled BSDF'].inputs['Base Color']; t.links.new(b.links[0].from_socket, g.inputs[0]); t.links.new(g.outputs[0], b)

for mood in os.environ.get('MOOD', 'calm,alert,sad,happy').split(','):
    pose(sk, mood); r.filepath = os.path.join(out, f'{mood}.png'); bpy.ops.render.render(write_still=True)
