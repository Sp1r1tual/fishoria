"""Eyes, lids, ears, the nose, the hat and the vest."""
from model import *
from model import _on_face

def math_node(t, op, a, b=None, clamp=False):
    n = t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: t.links.new(x, n.inputs[i])
    return n.outputs[0]
def ramp(t, fac, stops):
    n = t.nodes.new('ShaderNodeValToRGB'); e = n.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for el, (pos, c) in zip(e, stops): el.position = pos; el.color = (*c, 1)
    t.links.new(fac, n.inputs[0]); return n.outputs[0]

def eye_material(side):
    """A white oval with a small iris, which the shader moves; units of the head."""
    m = bpy.data.materials.new('Eye'); m.use_nodes = True; t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; M = lambda *a, **k: math_node(t, *a, **k)
    co = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); L.new(co.outputs['Object'], s.inputs[0]); V = {}
    for n, v in (('LookX', -0.055 * side), ('LookZ', -0.115), ('IrisX', 0.13), ('IrisZ', 0.13), ('PupilX', 0.09), ('PupilZ', 0.09)): k = t.nodes.new('ShaderNodeValue'); k.name = n; k.outputs[0].default_value = v; V[n] = k.outputs[0]
    dx = M('SUBTRACT', M('MULTIPLY', s.outputs[0], float(EYE_S[0])), V['LookX']); dz = M('SUBTRACT', M('MULTIPLY', s.outputs[2], float(EYE_S[2])), V['LookZ'])
    def oval(w, h, ox=0.0, oz=0.0): a = M('SUBTRACT', M('DIVIDE', dx, w), ox); c = M('SUBTRACT', M('DIVIDE', dz, h), oz); return M('SQRT', M('ADD', M('MULTIPLY', a, a), M('MULTIPLY', c, c)))
    r = oval(V['IrisX'], V['IrisZ']); ang = M('ARCTAN2', dz, dx); v = t.nodes.new('ShaderNodeCombineXYZ'); L.new(M('MULTIPLY', ang, 6.0), v.inputs[0]); L.new(M('MULTIPLY', r, 1.2), v.inputs[1]); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.5; L.new(v.outputs[0], nz.inputs['Vector'])
    iris = ramp(t, M('ADD', r, M('MULTIPLY', M('SUBTRACT', nz.outputs[0], 0.5), 0.45)), [(0.30, srgb('#7c7a34')), (0.72, srgb('#62632a')), (0.88, srgb('#3c3e1a')), (0.98, srgb('#15140a'))])
    def over(under, col, mask):
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(mask, x.inputs['Factor'])
        for i, c in ((6, under), (7, col)):
            if isinstance(c, tuple): x.inputs[i].default_value = (*c, 1)
            else: L.new(c, x.inputs[i])
        return x.outputs[2]
    disc = lambda e, k=26.0: M('MULTIPLY', M('SUBTRACT', 1.0, e), k, clamp=True)
    c = over((0.86, 0.85, 0.82), iris, disc(r)); c = over(c, (0.002, 0.0015, 0.001), disc(oval(V['PupilX'], V['PupilZ']), 20.0))
    w = M('MULTIPLY', V['IrisX'], 0.24); glint = M('MINIMUM', disc(oval(w, w, -1.6, 2.1), 6.0), disc(r)); c = over(c, (1.0, 1.0, 1.0), glint); L.new(c, b.inputs['Base Color']); b.inputs['Emission Color'].default_value = (1, 1, 1, 1); L.new(M('MULTIPLY', glint, 0.9), b.inputs['Emission Strength'])
    b.inputs['Roughness'].default_value = 0.3; b.inputs['Coat Weight'].default_value = 0.05; b.inputs['Coat Roughness'].default_value = 0.12; b.inputs['Specular IOR Level'].default_value = 0.10; b.inputs['Subsurface Weight'].default_value = 0.05
    return m

def sphere(name, r, m, seg=64):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(m); return o

LID_R = 1.045; LID_OPEN, LID_SHUT = 0.985, -0.62
def lid_points(z0, nu=96, nv=44):
    """Rings from the top of the ball down to the plane z0, close together at the edge."""
    t = np.linspace(0.0, 1, nv + 1) ** 0.8; th = 0.004 + (math.acos(z0) - 0.004) * t; a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    return np.stack([np.outer(np.sin(th), np.cos(a)), np.outer(np.sin(th), np.sin(a)), np.outer(np.cos(th), np.ones(nu))], -1).reshape(-1, 3) * LID_R, t.repeat(nu)
def egg_mod(o):
    """Pulls the upper half of the ball up, the same for all that lies on it."""
    g = bpy.data.node_groups.get('Egg')
    if not g:
        g = bpy.data.node_groups.new('Egg', 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = g.nodes.new; L = g.links.new
        a, b, s, p, x, y, m, c = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeSetPosition'), N('GeometryNodeInputPosition'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeMath'), N('ShaderNodeMath'), N('ShaderNodeCombineXYZ')
        y.operation = 'MULTIPLY'; y.inputs[1].default_value = EGG; m.operation = 'MAXIMUM'; L(p.outputs[0], x.inputs[0]); L(x.outputs[2], y.inputs[0]); L(x.outputs[2], m.inputs[0]); L(y.outputs[0], m.inputs[1]); L(x.outputs[0], c.inputs[0]); L(x.outputs[1], c.inputs[1]); L(m.outputs[0], c.inputs[2]); L(a.outputs[0], s.inputs[0]); L(c.outputs[0], s.inputs['Position']); L(s.outputs[0], b.inputs[0])
    o.modifiers.new('egg', 'NODES').node_group = g; return o
def lid(m, nu=96, nv=44):
    v, t = lid_points(LID_OPEN); w, _ = lid_points(LID_SHUT); fs = [(i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j) for i in range(nv) for j in range(nu)]
    fs = [f[::-1] for f in fs]; o = add_mesh('Lid', v, fs, m, col=blend(blend(ORANGE, LIGHT, 0.12) * 0.92 * np.ones_like(v), srgb('#140a07'), step(0.952, 0.962, t)))
    o.shape_key_add(name='Basis'); k = o.shape_key_add(name='Shut'); k.data.foreach_set('co', w.ravel()); c = o.shape_key_add(name='Curve'); u = v.copy(); side = w[:, 1] / np.maximum(1e-6, np.linalg.norm(w[:, :2], axis=1)); u[:, 2] += (0.10 + 0.10 * np.minimum(side, 0)) * t ** 4; c.data.foreach_set('co', u.ravel()); c = o.modifiers.new('ball', 'CAST'); c.cast_type = 'SPHERE'; c.factor = 1; c.radius = LID_R; c.use_radius_as_size = True; egg_mod(o); return o
def low_lid(m, nu=96, nv=24):
    """What is under the line of a shut eye."""
    v, _ = lid_points(0.42, nu, nv); v = v * (1, -1, -1) * 0.982; fs = [(i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j)[::-1] for i in range(nv) for j in range(nu)]; return add_mesh('LowLid', v, fs, m, col=blend(ORANGE * np.ones_like(v), LIGHT, step(-0.45, -0.95, v[:, 2])))
def eye_line(m):
    """A dark rim round the ball of the eye, where it meets the face."""
    vs, fs = [], []; n = 96
    for j, y in enumerate((-0.16, 0.0, 0.2, 0.4)):
        r = math.sqrt(1 - y * y) * 1.028
        for i in range(n): a = 2 * math.pi * i / n; vs.append((math.cos(a) * r, y * 1.028, math.sin(a) * r))
    for j in range(3):
        for i in range(n): fs.append((j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n))
    return add_mesh('EyeLine', vs, fs, m)
def felt():
    """The lid has a coat so short that it is drawn: fine strokes down the lid."""
    m = mat('Lid', attr='Col', rough=0.9, Sheen_Weight=0.12, Sheen_Roughness=0.5); t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (46, 20, 6); L.new(co.outputs['Object'], mp.inputs[0]); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.0; n.inputs['Detail'].default_value = 3; L.new(mp.outputs[0], n.inputs['Vector'])
    k = t.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs['Factor'].default_value = 1.0; col = b.inputs['Base Color'].links[0].from_socket; L.new(col, k.inputs[6]); L.new(ramp(t, n.outputs[0], [(0.30, (0.80, 0.74, 0.68)), (0.70, (1.12, 1.10, 1.06))]), k.inputs[7]); L.new(k.outputs[2], b.inputs['Base Color'])
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.02; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m

EAR_BASE = np.array([0.540, -0.08, 0.415]); EAR_UP = np.array([0.12, -0.20, 0.90]); EAR_UP = EAR_UP / np.linalg.norm(EAR_UP)
EAR_FWD = np.array([0.42, -0.90, 0.0]); EAR_FWD = EAR_FWD - (EAR_FWD @ EAR_UP) * EAR_UP; EAR_FWD /= np.linalg.norm(EAR_FWD); EAR_SIDE = np.cross(EAR_UP, EAR_FWD)
EAR_H = 0.80
def ear_surface(u, v):
    """u across from -1 to 1, v from the base to the tip; a cupped leaf."""
    w = 0.372 * np.power(np.clip(1 - v ** 1.75, 0, 1), 0.70) * (0.62 + 0.38 * step(0.0, 0.32, v)) + 0.012; cup = 0.31 * (1 - v * 0.75)
    lean = 0.07 * np.sin(v * 2.4)
    return EAR_BASE + EAR_UP * (v * EAR_H)[..., None] + EAR_SIDE * (u * w)[..., None] + EAR_FWD * ((u * u - 1) * cup + cup * 0.5 - lean + 0.02)[..., None]
def ear_grid(n=28, m=36):
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-0.05, 1, m)); return u, v, ear_surface(u, np.maximum(v, 0)) + EAR_UP * np.minimum(v, 0)[..., None] * EAR_H
def ear(m_out):
    u, v, P = ear_grid(); n = P.shape[1]; vs = P.reshape(-1, 3); fs = []
    for i in range(P.shape[0] - 1):
        for j in range(n - 1): a = i * n + j; fs.append((a, a + 1, a + n + 1, a + n))
    b = over_brim(vs)[0]; fs = [f for f in fs if max(b[i] for i in f) > 0.035]; vs[:, 2] += np.maximum(0, 0.035 - b)   # what is under the brim would be seen from below
    o = add_mesh('Ear', vs, fs, m_out); s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = 0.065; s.offset = 0; s.material_offset = 1; s.material_offset_rim = 1; o.modifiers.new('sub', 'SUBSURF').render_levels = 1; return o

def nose(m, dy=0.0):
    ys = np.linspace(-1.4, -0.6, 400); y0 = ys[int(np.argmax(head_sdf(np.stack([ys * 0, ys, ys * 0 - 0.305], 1)) < 0))]
    def f(p):
        q = mir(p); d = ell(q, (0, y0 + 0.005, -0.285), (0.112, 0.066, 0.058)); d = smin(d, ell(q, (0, y0 + 0.01, -0.332), (0.048, 0.055, 0.045)), 0.045); return ssub(d, ell(q, (0.056, y0 - 0.050, -0.300), (0.022, 0.034, 0.013)), 0.015)
    return add_mesh('Nose', *surface(f, (-0.18, y0 - 0.15, -0.44), (0.18, y0 + 0.12, -0.17), 0.007), m)

HAT_Z = 0.385; HAT_R = 0.70; HAT_DEEP = 1.06; BRIM_DEEP = 0.90
def deep(r): return HAT_DEEP + (BRIM_DEEP - HAT_DEEP) * step(HAT_R, 1.3, np.asarray(r, float))
def hat_height(r, a):
    """The brim hangs at the sides, as an old one does."""
    k = np.clip((r - HAT_R) / 0.82, 0, 1); return HAT_Z + 0.02 * np.sin(k * 3.1) - k ** 1.5 * (0.30 + 0.125 * np.sin(a) + 0.05 * np.cos(2 * a)) + 0.018 * np.sin(5 * a + 1) * k
SLIT = (0.620, -0.14, 0.29, 0.44)   # x, y and the half axes
def straw():
    m = bpy.data.materials.new('Straw'); m.use_nodes = True; t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; M = lambda *a, **k: math_node(t, *a, **k)
    uv = t.nodes.new('ShaderNodeUVMap'); s = t.nodes.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0], s.inputs[0]); a, d = s.outputs[0], s.outputs[1]
    # Plaits in rows: slanted stems, the slant alternates from row to row.
    row = M('FLOOR', M('MULTIPLY', d, 30.0)); f = M('FRACT', M('MULTIPLY', d, 30.0)); sign = M('SUBTRACT', M('MULTIPLY', M('MODULO', row, 2.0), 2.0), 1.0)
    st = M('FRACT', M('ADD', M('MULTIPLY', a, 190.0), M('MULTIPLY', M('MULTIPLY', f, sign), 1.1))); hump = M('SINE', M('MULTIPLY', st, 3.1416)); rh = M('SINE', M('MULTIPLY', f, 3.1416)); h = M('MULTIPLY', M('POWER', hump, 0.6), M('POWER', rh, 0.45))
    c = t.nodes.new('ShaderNodeCombineXYZ'); L.new(M('FLOOR', M('ADD', M('MULTIPLY', a, 190.0), M('MULTIPLY', M('MULTIPLY', f, sign), 1.1))), c.inputs[0]); L.new(row, c.inputs[1]); wn = t.nodes.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '2D'; L.new(c.outputs[0], wn.inputs['Vector'])
    base = ramp(t, wn.outputs[0], [(0, srgb('#95683a')), (0.35, srgb('#c0935a')), (0.75, srgb('#d8b078')), (1, srgb('#e8c890'))])
    dk = t.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; dk.inputs['Factor'].default_value = 1; L.new(base, dk.inputs[6]); L.new(ramp(t, h, [(0, (0.30, 0.21, 0.12)), (0.4, (0.82, 0.76, 0.64)), (1, (1, 1, 1))]), dk.inputs[7]); L.new(dk.outputs[2], b.inputs['Base Color'])
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.9; bp.inputs['Distance'].default_value = 0.02; L.new(h, bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = 0.55; return m

def lathe(name, prof, m, seg=160, height=None):
    vs, fs, uv = [], [], []; n = len(prof); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array([(r, z or 0) for r, z in prof]), axis=0), axis=1))])
    for i, (r, z) in enumerate(prof):
        for j in range(seg):
            a = 2 * math.pi * j / seg; vs.append((math.cos(a) * r * 1.0, math.sin(a) * r * float(deep(r)), z if height is None else height(r, a) if z is None else z + (height(HAT_R, a) - HAT_Z)))
    for i in range(n - 1):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j)); uv.append([(j / seg, L[i]), ((j + 1) / seg, L[i]), ((j + 1) / seg, L[i + 1]), (j / seg, L[i + 1])])
    o = add_mesh(name, vs, fs, m); u = o.data.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(uv, 'f').ravel()); return o

def tube(name, pts, r, m, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = closed
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 4; o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o

def cloth(name, rgb):
    m = mat(name, rgb, 0.9, Sheen_Weight=0.08); t = m.node_tree; b = t.nodes['Principled BSDF']; uv = t.nodes.new('ShaderNodeTexCoord'); w = t.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 38; w.bands_direction = 'Z'; w.inputs['Distortion'].default_value = 1.5; t.links.new(uv.outputs['Object'], w.inputs['Vector']); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; bp.inputs['Distance'].default_value = 0.01; t.links.new(w.outputs[1], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); return m
def rope():
    m = bpy.data.materials.get('Rope')
    if m: return m
    m = mat('Rope', srgb('#c9a055'), 0.6); t = m.node_tree; b = t.nodes['Principled BSDF']; uv = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 26; n.inputs['Detail'].default_value = 4; t.links.new(uv.outputs['Object'], n.inputs['Vector']); t.links.new(ramp(t, n.outputs[0], [(0.3, srgb('#8a5f22')), (0.5, srgb('#cfa758')), (0.7, srgb('#eed391'))]), b.inputs['Base Color']); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = 0.025; t.links.new(n.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); return m

def hat():
    st = straw(); out = []
    crown = [(r * HAT_R, HAT_Z + z * 0.60) for r, z in ((0.001, 1.0), (0.18, 0.99), (0.36, 0.955), (0.53, 0.89), (0.68, 0.79), (0.80, 0.65), (0.88, 0.48), (0.94, 0.28), (0.97, 0.10), (1.0, 0.0))]
    c = lathe('HatCrown', crown, st, height=hat_height)
    br = lathe('HatBrim', [(r, None) for r in np.linspace(HAT_R - 0.01, 1.36, 26)], st, seg=220, height=hat_height)
    for o, th in ((c, 0.035), (br, 0.04)): s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = th; s.offset = 1
    import bmesh
    for sx in (1, -1):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=1, radius2=1, depth=1.2); me = bpy.data.meshes.new('cut'); bm.to_mesh(me); bm.free(); k = bpy.data.objects.new('cut', me); bpy.context.collection.objects.link(k)
        k.scale = (SLIT[2], SLIT[3] * 0.62, 1); k.location = (sx * SLIT[0], SLIT[1], HAT_Z); k.hide_render = True; k.display_type = 'WIRE'; bo = br.modifiers.new('slit', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = k; bo.solver = 'EXACT'; out.append(k)
        ring = []
        for i in range(72):
            a = 2 * math.pi * i / 72; x = sx * SLIT[0] + math.cos(a) * SLIT[2]; y = SLIT[1] + math.sin(a) * SLIT[3] * 0.62; ring.append((x, y, float(hat_height(math.hypot(x, y), math.atan2(y, x))) + 0.02))
        out.append(tube('SlitEdge', ring, 0.026, rope(), True))
    band = lathe('HatBand', [(HAT_R * k, HAT_Z + z) for k, z in ((1.014, 0.02), (1.008, 0.06), (0.996, 0.11), (0.975, 0.165), (0.950, 0.21))], cloth('Band', srgb('#a4484a')), height=hat_height); b = band.modifiers.new('thick', 'SOLIDIFY'); b.thickness = 0.02; b.offset = 1
    return [c, br, band, *out]

def vest_base(p):
    q = mir(p); d = torso_sdf(p); d = smin(d, haunch_sdf(q), 0.35); return smin(d, cap(q, LEG[0][0], LEG[0][1], 0.27, 0.24), 0.22)

def vest_out(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); flare = 0.05 * step(1.5, 0.5, z)
    fold = np.sin(z * 6 + x * 4 + 2 * np.sin(y * 3)) * step(0.3, 0.6, ax); wr = np.sin(z * 14 + 3.5 * np.sin(ax * 3.1 + y * 2)) * np.exp(-((z - 0.85) / 0.25) ** 2) * step(-0.2, 0.3, y) + np.sin(ax * 12 + z * 9) * np.exp(-((ax - 0.55) / 0.2) ** 2 - ((z - 1.7) / 0.3) ** 2)
    hem = 0.020 * np.exp(-((vest_cut(p) + 0.03) / 0.035) ** 2); return vest_base(p) - 0.10 - flare - 0.012 * fold - 0.011 * wr - 0.012 * (noise(p.reshape(-1, 3) + 9, 7).reshape(x.shape) - 0.5) - hem

SEAMS = [((-0.02, 1.86), (0.265, 1.27), (-0.455, 0.34)), ((0.265, 1.27), (0.60, 1.20), (1.2, 1.15))]   # seen from the side: down each flank, and from there to the seam of the back
def vest_cut(p):
    """Negative where the cloth is: the front, the arch over the legs, the neck, the hem."""
    q = mir(p); x, y, z = q[..., 0], p[..., 1], p[..., 2]
    front = np.minimum(0.125 + 0.15 * step(0.95, 1.8, z) + 0.09 * step(1.75, 2.1, z) - x, 0.05 - y)
    h = lambda a, b, k: -smin(-a, -b, k); arch = -h(h(x - 0.63, z - 0.97, 0.24), (y - 0.02) * 0.9, 0.35); top = z - 1.90 - 0.16 * np.clip(y, -0.6, 0.6); hem = 0.39 + 0.38 * step(0.45, 1.15, y) - z
    d = front
    for e, k in ((arch, 0.06), (top, 0.03), (hem, 0.10)): d = -smin(-d, -e, k)
    return d

def seams(M, X, Y, Z):
    """The distance to the nearest seam, counted by the shader: kept in the points of the mesh, it would tear the stitches between them."""
    ax = M('ABSOLUTE', X); far = lambda a, b: M('MULTIPLY', M('GREATER_THAN', a, b), 9.0)
    def part(a, b):
        dy, dz = b[0] - a[0], b[1] - a[1]; u, w = M('SUBTRACT', Y, a[0]), M('SUBTRACT', Z, a[1]); t = M('DIVIDE', M('ADD', M('MULTIPLY', u, dy), M('MULTIPLY', w, dz)), dy * dy + dz * dz, clamp=True)
        return M('SQRT', M('ADD', M('POWER', M('SUBTRACT', u, M('MULTIPLY', t, dy)), 2.0), M('POWER', M('SUBTRACT', w, M('MULTIPLY', t, dz)), 2.0)))
    flank, back = (M('MINIMUM', part(*l[:2]), part(*l[1:])) for l in SEAMS); flank = M('ADD', flank, far(0.42, ax)); mid = M('ADD', ax, far(0.3, Y)); yoke = M('ADD', M('ADD', M('ABSOLUTE', M('SUBTRACT', Z, 1.66)), far(Y, 0.077)), far(0.30, ax))
    return M('MINIMUM', M('MINIMUM', flank, back), M('MINIMUM', mid, yoke))
def on_cloth():
    """Every piece of canvas remembers where its points were cut, or the pattern would swim over it when he moves."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == 'Vest']:
        me = o.evaluated_get(dg).data; me = me if len(me.vertices) == len(o.data.vertices) else o.data; v = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v); o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v)

def canvas(run=False):
    """Olive canvas; the attributes `cut` and `seam` say how far the edge and the seams are, `run` counts the stitches. Without `run` the seams are those of the sitting jacket."""
    m = bpy.data.materials.new('Vest'); m.use_nodes = True; t = m.node_tree; L = t.links; b = t.nodes['Principled BSDF']; co = t.nodes.new('ShaderNodeAttribute'); co.attribute_name = 'rest'; n1 = t.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 16; n1.inputs['Detail'].default_value = 6; L.new(co.outputs['Vector'], n1.inputs['Vector'])
    L.new(ramp(t, n1.outputs[0], [(0.25, srgb('#46442f')), (0.75, srgb('#5b5840'))]), b.inputs['Base Color']); wv = t.nodes.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 110; L.new(co.outputs['Vector'], wv.inputs['Vector']); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.9; bp.inputs['Distance'].default_value = 0.010; L.new(wv.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = 0.85; b.inputs['Sheen Weight'].default_value = 0.12
    # the grain of the cloth: without it the jacket looks moulded
    gn = t.nodes.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 95; gn.inputs['Detail'].default_value = 5; gn.inputs['Roughness'].default_value = 0.75; L.new(co.outputs['Vector'], gn.inputs['Vector']); gx = t.nodes.new('ShaderNodeMix'); gx.data_type = 'RGBA'; gx.blend_type = 'MULTIPLY'; gx.inputs['Factor'].default_value = 1.0; L.new(b.inputs['Base Color'].links[0].from_socket, gx.inputs[6]); L.new(ramp(t, gn.outputs[0], [(0.32, (0.62, 0.62, 0.60)), (0.52, (1.0, 1.0, 1.0)), (0.72, (1.55, 1.52, 1.45))]), gx.inputs[7]); L.new(gx.outputs[2], b.inputs['Base Color'])
    M = lambda *a, **k: math_node(t, *a, **k); A = {}
    for k in ('cut', 'seam'): n = t.nodes.new('ShaderNodeAttribute'); n.attribute_name = k; A[k] = n.outputs['Fac']
    sp = t.nodes.new('ShaderNodeSeparateXYZ'); L.new(co.outputs['Vector'], sp.inputs[0]); X, Y, Z = sp.outputs
    along = M('FRACT', M('MULTIPLY', M('ADD', M('ADD', M('MULTIPLY', M('ABSOLUTE', X), 1.0), M('MULTIPLY', Y, 1.25)), M('MULTIPLY', Z, 1.6)), 15.0))
    if not run: A['seam'] = M('ADD', A['seam'], seams(M, X, Y, Z))
    if run: k = t.nodes.new('ShaderNodeAttribute'); k.attribute_name = 'run'; along = M('FRACT', M('MULTIPLY', k.outputs['Fac'], 18.0))
    dash = M('GREATER_THAN', along, 0.38)
    near = lambda x, w: M('SUBTRACT', 1.0, M('DIVIDE', x, w), clamp=True); d1 = M('ABSOLUTE', M('ADD', A['cut'], 0.075)); d2 = M('ABSOLUTE', A['seam'])
    line_ = M('MINIMUM', d1, d2); st = M('MULTIPLY', M('MULTIPLY', near(line_, 0.0042), 6.0, clamp=True), dash)
    old = b.inputs['Base Color'].links[0].from_socket; worn = t.nodes.new('ShaderNodeMix'); worn.data_type = 'RGBA'; L.new(M('MULTIPLY', M('SUBTRACT', M('MULTIPLY', M('ADD', A['cut'], 0.035), 28.0), 0.0, clamp=True), 0.45), worn.inputs['Factor']); L.new(old, worn.inputs[6]); worn.inputs[7].default_value = (*srgb('#8d907a'), 1)
    gr = t.nodes.new('ShaderNodeMix'); gr.data_type = 'RGBA'; L.new(M('MULTIPLY', near(A['seam'], 0.010), 0.15), gr.inputs['Factor']); L.new(worn.outputs[2], gr.inputs[6]); gr.inputs[7].default_value = (*srgb('#23260f'), 1)
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(st, mx.inputs['Factor']); L.new(gr.outputs[2], mx.inputs[6]); mx.inputs[7].default_value = (*srgb('#b5ad90'), 1); L.new(mx.outputs[2], b.inputs['Base Color'])
    b2 = t.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 1; b2.inputs['Distance'].default_value = 0.012; L.new(M('SUBTRACT', M('MULTIPLY', st, 0.8), M('ADD', near(line_, 0.03), near(A['seam'], 0.02))), b2.inputs['Height']); L.new(bp.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], b.inputs['Normal'])
    return m

def vest():
    f = vest_out; shell = lambda p: -smin(-(np.abs(f(p)) - 0.032), -vest_cut(p), 0.03)
    v, fa = surface(shell, (-1.5, -1.1, 0.2), (1.5, 1.7, 2.4), 0.027)
    v, fa = simplify(v, fa, 0.42, lambda p: step(0.13, 0.06, np.abs(vest_cut(p) + 0.05)))
    m = canvas(); cut, seam = vest_cut(v), np.zeros(len(v))
    o = add_mesh('Vest', v, fa, m)
    for k, val in (('cut', cut), ('seam', seam)): a = o.data.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', val.astype('f'))
    sm = o.modifiers.new('smooth', 'SMOOTH'); sm.iterations = 3
    return o, f

def around(f, a, z, off):
    """A point of the jacket at this angle from the front and this height."""
    r = np.linspace(0.05, 1.6, 500); c = np.array([math.sin(a), -math.cos(a)]); p = np.stack([c[0] * r, 0.08 + c[1] * r, np.full(500, z)], 1); i = int(np.argmax(f(p) > 0)); n = np.array([c[0], c[1], 0]); return p[i] + n * off
def collar(f):
    """A turned-down collar with two points in front."""
    m = bpy.data.materials['Vest']; A = np.linspace(-math.pi, math.pi, 90); a0 = 0.44; vs, fs, cut = [], [], []; prof = ((-0.03, -0.06, 0), (-0.09, 0.05, 0), (-0.09, 0.12, 0), (-0.03, 0.15, 0), (0.045, 0.105, 0.2), (0.090, 0.01, 0.55), (0.110, -0.09, 1.0))
    for t in np.linspace(a0, 2 * math.pi - a0, 90):
        tip = math.exp(-((min(t, 2 * math.pi - t) - a0) / 0.26) ** 2)
        for off, dz, k in prof: vs.append(around(f, t, 1.87 - 0.085 * math.cos(t), off + 0.01 + 0.03 * tip * k) + np.array([0, 0, dz - 0.10 * tip * k])); cut.append(-0.03 if k == 1.0 else -0.115 if k > 0.5 else -0.3)
    n = len(prof)
    for i in range(89):
        for j in range(n - 1): a = i * n + j; fs.append((a, a + n, a + n + 1, a + 1))
    o = add_mesh('Collar', vs, fs, m)
    for k, v in (('cut', np.array(cut)), ('seam', np.full(len(vs), 9.0))): x = o.data.attributes.new(k, 'FLOAT', 'POINT'); x.data.foreach_set('value', v.astype('f'))
    o.modifiers.new('sub', 'SUBSURF').render_levels = 2; s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = 0.045; s.offset = 0; b = o.modifiers.new('round', 'BEVEL'); b.width = 0.012; b.segments = 2; b.limit_method = 'ANGLE'; b.show_viewport = False; return o

def mouth_tube(M, k=7):
    M = [np.array(p) for p in M]; way = [p * (-1, 1, 1) for p in M[:2:-1]] + M[2:]; vs, fs = [], []
    for pts in (way, M[:3]):
        P = np.array(pts); n = 60 if pts is way else 14; t = np.linspace(0, len(P) - 1, n); C = P[np.clip([np.floor(t) - 1, np.floor(t), np.floor(t) + 1, np.floor(t) + 2], 0, len(P) - 1).astype(int)]; f = (t - np.floor(t))[:, None]
        Q = 0.5 * (2 * C[1] + (C[2] - C[0]) * f + (2 * C[0] - 5 * C[1] + 4 * C[2] - C[3]) * f ** 2 + (3 * C[1] - C[0] - 3 * C[2] + C[3]) * f ** 3); b = len(vs)
        for i, c in enumerate(Q):
            r = 0.0060 * min(1, 0.10 + 3.2 * min(i, n - 1 - i) / n) if pts is way else 0.0052; e = Q[min(i + 1, n - 1)] - Q[max(i - 1, 0)]; e /= max(1e-9, np.linalg.norm(e)); a = np.cross(e, (0, 1, 0)); a /= max(1e-9, np.linalg.norm(a)); g = np.cross(e, a); vs += [c + (0, -0.006, 0) + (a * math.cos(q) + g * math.sin(q)) * r for q in np.linspace(0, 2 * math.pi, k, endpoint=False)]
        fs += [(b + i * k + j, b + i * k + (j + 1) % k, b + (i + 1) * k + (j + 1) % k, b + (i + 1) * k + j) for i in range(n - 1) for j in range(k)]
    return np.array(vs), fs
def mouth_line():
    """A clean thin line: the fur would tear one drawn on the skin."""
    return add_mesh('MouthLine', *mouth_tube(MOUTHS['calm']), mat('MouthLine', srgb('#5c2a1c'), 0.9))
def gasp_mouth():
    """The lips part under the nose: a small dark triangle."""
    m = mat('Gasp', srgb('#5e1512'), 0.45); out = [(0, -0.446), (0.030, -0.462), (0.062, -0.486), (0.086, -0.504), (0.068, -0.516), (0.035, -0.521), (0, -0.522)]; ring = out + [(-x, z) for x, z in out[-2:0:-1]]; P = [_on_face(x, z) + (0, -0.013, 0) for x, z in ring]; c = _on_face(0, -0.50) + (0, -0.010, 0); return add_mesh('Gasp', [c, *P], [(0, 1 + (i + 1) % len(P), 1 + i) for i in range(len(P))], m)

def pockets(f):
    """Flaps, brass buttons and stitches thrown on the front of the jacket."""
    out = []; m = bpy.data.materials['Vest']; brass = mat('Brass', srgb('#8f6f40'), 0.55, Metallic=1.0); thread = mat('Thread', srgb('#b5ad90'), 0.8)
    def drop(x, z, off):
        ys = np.linspace(-1.2, 0.6, 500); p = np.stack([np.full(500, x), ys, np.full(500, z)], 1); i = int(np.argmax(f(p) < 0)); P = p[i]; return P + grad(f, P[None])[0] * off
    def patch(x0, x1, z0, z1, off, th, point):
        nx, nz = 16, 10; g = [[drop(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz - point * (1 - j / nz) * (1 - abs(2 * i / nx - 1)), off) for i in range(nx + 1)] for j in range(nz + 1)]; vs = [p for r in g for p in r]; fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
        if x1 < x0: fs = [q[::-1] for q in fs]
        o = add_mesh('Pocket', vs, fs, m)
        for k, v in (('cut', -0.3), ('seam', 9.0)): a = o.data.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(vs), v, 'f'))
        s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = th; s.offset = 0; b = o.modifiers.new('round', 'BEVEL'); b.width = 0.012; b.segments = 3; b.limit_method = 'ANGLE'; out.append(o)
    def sew(pts, off):
        for i in range(len(pts) - 1):
            a, b = np.array(pts[i]), np.array(pts[i + 1]); n = max(1, int(np.linalg.norm(b - a) / 0.042))
            for k in range(n): p, q = a + (b - a) * (k + 0.15) / n, a + (b - a) * (k + 0.75) / n; out.append(tube('Stitch', [drop(*p, off), drop(*q, off)], 0.0036, thread))
    for s in (1, -1):
        patch(s * 0.255, s * 0.545, 1.42, 1.60, 0.055, 0.035, 0.045)
        sew([(s * 0.265, 1.585), (s * 0.535, 1.585)], 0.080); sew([(s * 0.535, 1.57), (s * 0.535, 1.435), (s * 0.40, 1.392), (s * 0.268, 1.435), (s * 0.268, 1.57)], 0.080)
        for x, z, r, o in ((0.40, 1.50, 0.024, 0.090), (0.285, 1.625 if s < 0 else 1.64, 0.024, 0.062), (0.215, 1.13, 0.040, 0.050)): k = sphere('Button', r, brass, 24); k.location = drop(s * x, z, o); k.scale = (1, 0.38, 1); out.append(k)
    return out

