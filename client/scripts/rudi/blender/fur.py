"""Hair, one by one: a root on the skin, a direction along the form, a clump."""
from parts import *
rngf = np.random.default_rng(9)

def scatter(v, f, n, keep):
    t = np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    k = rngf.choice(len(t), n, p=ar / ar.sum()); r1, r2 = np.sqrt(rngf.random(n)), rngf.random(n)
    p = a[k] * (1 - r1)[:, None] + b[k] * (r1 * (1 - r2))[:, None] + c[k] * (r1 * r2)[:, None]; d = keep(p); ok = rngf.random(n) < d; global ROOT_UV; ROOT_UV = root_uv(k, r1, r2, len(f), len(t) // 2)[ok]; return p[ok]

def cell_uv(i, total):
    """Every face has a square of its own on the map."""
    g = int(np.ceil(np.sqrt(total))); return np.stack([i % g, i // g], 1) / g, 1 / g
CORNER = np.array([(0.1, 0.1), (0.9, 0.1), (0.9, 0.9), (0.1, 0.9)])
def root_uv(k, r1, r2, total, half):
    o, s = cell_uv(k % half, total); c = np.where((k < half)[:, None], 1, 2); second = k >= half
    a = CORNER[0]; b = np.where(second[:, None], CORNER[2], CORNER[1]); e = np.where(second[:, None], CORNER[3], CORNER[2]); at = a * (1 - r1)[:, None] + b * (r1 * (1 - r2))[:, None] + e * (r1 * r2)[:, None]
    return o + s * (at * 0.96 + (a + b + e) / 3 * 0.04)   # a root on the very edge of a face would lose it and hang in the air
def give_uv(o):
    n = len(o.data.polygons); c, s = cell_uv(np.arange(n), n); k = np.empty(n, int); o.data.polygons.foreach_get('loop_total', k); at = np.concatenate([np.arange(i) for i in k]); u = o.data.uv_layers.new(name='Roots'); u.data.foreach_set('uv', (np.repeat(c, k, 0) + s * CORNER[at]).astype('f').ravel()); o.add_rest_position_attribute = True
def group(name, make):
    g = bpy.data.node_groups.get(name)
    if g: return g
    g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    for way in ('INPUT', 'OUTPUT'): g.interface.new_socket('Geometry', in_out=way, socket_type='NodeSocketGeometry')
    make(g.nodes.new, g.links.new); return g
def thicker(N, K):
    """In the window there are few hairs, so they are thicker."""
    a, b, view, sw, rad, mul, fat = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeIsViewport'), N('GeometryNodeSwitch'), N('GeometryNodeInputRadius'), N('ShaderNodeMath'), N('GeometryNodeSetCurveRadius')
    mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 2.2; sw.input_type = 'FLOAT'; K(rad.outputs[0], mul.inputs[0]); K(view.outputs[0], sw.inputs['Switch']); K(rad.outputs[0], sw.inputs['False']); K(mul.outputs[0], sw.inputs['True']); K(a.outputs[0], fat.inputs[0]); K(sw.outputs[0], fat.inputs['Radius']); K(fat.outputs[0], b.inputs[0])
def on_skin(N, K): a, b, c = N('NodeGroupInput'), N('GeometryNodeDeformCurvesOnSurface'), N('NodeGroupOutput'); K(a.outputs[0], b.inputs[0]); K(b.outputs[0], c.inputs[0])

def divide(hair, keep, name):
    """The hairs out of `keep` go to an object of their own, with the same modifiers."""
    cu = hair.data; N = len(cu.curves); n = len(cu.points) // N; get = {}
    for a in cu.attributes:
        k = {'position': ('vector', 3), 'surface_uv_coordinate': ('vector', 2), 'Col': ('color', 4), 'radius': ('value', 1)}.get(a.name)
        if k: x = np.empty(len(a.data) * k[1], 'f'); a.data.foreach_get(k[0], x); get[a.name] = (a.data_type, a.domain, k[0], x.reshape(N, -1))
    out = []
    for pick in (keep, ~keep):
        c = bpy.data.hair_curves.new(cu.name); c.add_curves([n] * int(pick.sum()))
        for key, (kind, dom, field, x) in get.items(): t = c.attributes.get(key) or c.attributes.new(key, kind, dom); t.data.foreach_set(field, x[pick].ravel())
        c.surface = cu.surface; c.surface_uv_map = cu.surface_uv_map; c.materials.append(cu.materials[0]); out.append(c)
    hair.data = out[0]; o = bpy.data.objects.new(name, out[1]); bpy.context.collection.objects.link(o)
    for m in hair.modifiers: o.modifiers.new(m.name, 'NODES').node_group = m.node_group
    bpy.data.hair_curves.remove(cu); return o
def spare(hair, share=0.18):
    """A few of the hairs stay, only the render sees the others: the window need not count them at each move."""
    N = len(hair.data.curves); few = np.zeros(N, bool); few[rngf.choice(N, int(N * share), replace=False)] = True; o = divide(hair, few, hair.name + 'More'); o['rest'] = True; hair.modifiers.new('window', 'NODES').node_group = group('WindowFur', thicker); return o
def roots(hair): x = np.empty(len(hair.data.points) * 3, 'f'); hair.data.attributes['position'].data.foreach_get('vector', x); return x.reshape(len(hair.data.curves), -1, 3)[:, 0]
def follow(hair, skin, uv):
    """The hair goes with the skin when the skeleton bends it."""
    cu = hair.data; cu.surface = skin; cu.surface_uv_map = 'Roots'; a = cu.attributes.new('surface_uv_coordinate', 'FLOAT2', 'CURVE'); a.data.foreach_set('vector', coarse(uv, 16)); hair.modifiers.new('follow', 'NODES').node_group = group('FollowSkin', on_skin); return spare(hair)

def unit(x): return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)

def hair_material():
    m = bpy.data.materials.new('Fur'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); L = t.links
    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; h = t.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'COLOR'; o = t.nodes.new('ShaderNodeOutputMaterial')
    L.new(a.outputs['Color'], h.inputs['Color']); L.new(h.outputs[0], o.inputs[0])
    for k, v in (('Roughness', 0.42), ('Radial Roughness', 0.55), ('Coat', 0.05), ('Random Roughness', 0.2)):
        if k in h.inputs: h.inputs[k].default_value = v
    return m

def coarse(x, bits=11):
    """Numbers no finer than 1/2048, a thirtieth of a pixel on the screen: the eye sees no difference, and the file packs far better."""
    return (np.round(np.asarray(x) * (1 << bits)) / (1 << bits)).astype('f').ravel()

def hairs(name, root, nrm, flow, length, col, m, lift=0.35, width=0.0052, clump=0.45, cell=0.10, wild=0.16, n=6, droop=0.0, bend=0.5, trim=None):
    """`trim` gets the roots and the points of the hairs and says which share of each may stay, so that they do not grow through the clothes."""
    N = len(root); d = unit(flow - (flow * nrm).sum(1, keepdims=True) * nrm)
    sway = np.stack([noise(root + 11 * i, 3.2) - 0.5 for i in range(1, 4)], 1) * wild * 3.2 + rngf.normal(size=(N, 3)) * wild * 0.55
    d = unit(d + sway - ((sway * nrm).sum(1, keepdims=True)) * nrm * 0.7)
    L = length * (0.72 + 0.5 * rngf.random(N)); s = np.linspace(0, 1, n)[None, :, None]
    out = root[:, None] + L[:, None, None] * (d[:, None] * (s * (1 - lift * 0.4)) + nrm[:, None] * lift * (s - bend * s * s)); out[..., 2] -= droop * L[:, None] * (s[..., 0] ** 2)
    # The ends of a lock come together.
    from mathutils.kdtree import KDTree
    area = max(1, len(np.unique(np.floor(root / cell).astype(int), axis=0))); sd = root[rngf.choice(N, min(N, int(area * 0.9)), replace=False)]; kd = KDTree(len(sd))
    for i, x in enumerate(sd): kd.insert(x, i)
    kd.balance(); inv = np.array([kd.find(x)[1] for x in root + rngf.normal(size=(N, 3)) * cell * 0.10]); cnt = np.maximum(1, np.bincount(inv, minlength=len(sd)))
    cen = np.stack([np.stack([np.bincount(inv, out[:, j, k], minlength=len(sd)) for k in range(3)], 1) / cnt[:, None] for j in range(n)], 1)
    k = clump * (s ** 1.5) * (0.5 + rngf.random((N, 1, 1))); out = out * (1 - k) + cen[inv] * k
    if trim: q = trim(root, out); ok = q > 0.25; out = (root[:, None] + (out - root[:, None]) * q[:, None, None])[ok]; col = col[ok]; N = len(col)
    cu = bpy.data.hair_curves.new(name); cu.add_curves([n] * N); cu.attributes['position'].data.foreach_set('vector', coarse(out))
    r = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); w = width * (0.6 + 0.8 * rngf.random((N, 1))) * (1 - 0.86 * np.linspace(0, 1, n)[None] ** 1.3); r.data.foreach_set('value', coarse(w, 13))
    warm = step(0.12, 0.35, col[:, 0] - col[:, 2])[:, None]; col = col * (1 - warm * (1 - np.array([1.0, 0.57, 0.46])))   # hairs scatter light and turn yellow
    col = col * (1 - (1 - warm) * (1 - np.array([1.06, 0.97, 0.91])))
    c = col * np.exp(rngf.normal(size=(N, 1)) * 0.17); c = np.clip(blend(c, LIGHT * 1.15, (rngf.random(N) < 0.10) * 0.35), 0, 0.93)
    at = cu.attributes.new('Col', 'BYTE_COLOR', 'CURVE'); at.data.foreach_set('color', np.hstack([c, np.ones((N, 1))]).astype('f').ravel())
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o

def head_fur(v, f, m, n, yawn=False):
    sdf = lambda x: head_sdf(x, yawn)
    ring = lambda q, k: np.linalg.norm((egg(q) - EYE) / (EYE_S * k), axis=1)
    ny = v[np.argmin(np.linalg.norm(v[:, [0, 2]] - (0, -0.305), axis=1) + 9 * (v[:, 1] > 0)), 1]
    def keep(p):
        q = mir(p); no = np.linalg.norm((q - (0, ny, -0.295)) / (0.105, 0.10, 0.06), axis=1); mo = (cavity(q) > 0.045) | ((ell(q, *PAD_Y) < 0.012) & (head_sdf(p, True, False) > -0.03)) if yawn else mouth_dist(q) > 0.011
        return ((ring(q, 1.06) > 1) & (no > 1) & mo & (over_brim(p)[0] < 0.015)) * (0.4 + 0.6 * step(0.9, -0.1, p[:, 1]))
    p = scatter(v, f, n, keep); nr = grad(sdf, p); q = mir(p)
    fl = p - np.array([0, -0.95, -0.29]); fl[:, 2] -= 0.3 * step(0.0, 0.7, p[:, 1]) + 0.2 * step(-0.40, -0.6, p[:, 2]); r = np.linalg.norm(p - (0, -1.0, -0.25), axis=1)
    L = 0.024 + 0.070 * step(0.25, 0.9, r) + 0.045 * step(0.8, 1.3, r) + 0.11 * step(0.72, 1.0, q[:, 0]) * step(0.45, 0.1, p[:, 2]) + 0.085 * step(-0.58, -0.72, p[:, 2]) * (0.0 if yawn else 1.0); L *= 0.30 + 0.70 * step(1.03, 1.55, ring(q, 1)); L *= (0.16 + 0.84 * step(0.04, 0.24, cavity(q))) if yawn else (0.42 + 0.58 * step(0.02, 0.10, mouth_dist(q)))
    global HEAD_UV; HEAD_UV = ROOT_UV
    return hairs('HeadFur', p, nr, fl, L, head_col(p, yawn), m, lift=0.50, droop=0.05, cell=0.060, clump=0.42, wild=0.30, width=0.0050, n=4)

def body_fur(v, f, m, n, name='Body', sdf=bulk_sdf, bare=0.4):
    """`bare`: above it there is no hair under the jacket."""
    limb = name != 'Body'
    def keep(p):
        covered = (vest_cut(p) < -0.12) & (p[:, 2] > bare); neck = (p[:, 2] > 2.30); return (~covered) * (~neck) * (0.45 + 0.55 * (p[:, 1] < 0.3)) * (p[:, 2] > 0.035)
    p = scatter(v, f, n, keep); nr = grad(sdf, p); q = mir(p); paw = step(0.38, 0.28, p[:, 2]) * (p[:, 1] < 0.0)
    fl = np.stack([p[:, 0] * 0.15, 0.25 * np.ones(len(p)) * (p[:, 1] > 0), -np.ones(len(p))], 1); fl = blend(fl, np.array([0, -1.0, -0.25]), paw)
    chest = step(0.6, 0.3, q[:, 0]) * (p[:, 1] < 0) * step(0.7, 1.3, p[:, 2]); L = 0.120 + 0.10 * chest; L = L * (1 - paw) + 0.011 * paw; L = L * (0.45 + 0.55 * step(-0.12, 0.0, vest_cut(p))) if limb else L
    return hairs(name + 'Fur', p, nr, fl, L, body_col(p, name == 'Arms'), m, lift=0.42, droop=0.10, cell=0.070, clump=0.45, wild=0.32, width=0.0054, n=4)

def tail_fur(v, f, m, n):
    p = scatter(v, f, n, lambda p: np.ones(len(p))); nr = grad(tail_sdf, p); _, t = tail_near(p); i = np.clip((t * (len(TAIL) - 1)).astype(int), 0, len(TAIL) - 2); fl = unit(TAIL[i + 1] - TAIL[i])
    return hairs('TailFur', p, nr, fl, 0.15 + 0.03 * t, tail_col(p), m, lift=0.60, cell=0.075, clump=0.42, wild=0.32, width=0.0056, n=4)

def ear_fur(m, n):
    """Short outside, bare within, long light hairs from the inner edge."""
    def frame(u, v): e = 0.01; P = ear_surface(u, v); a = ear_surface(np.clip(u + e, -1, 1), v) - ear_surface(np.clip(u - e, -1, 1), v); b = ear_surface(u, np.clip(v + e, 0, 1)) - ear_surface(u, np.clip(v - e, 0, 1)); return P, unit(np.cross(a, b))
    u, v = rngf.uniform(-1, 1, n), np.sqrt(1 - rngf.random(n) * 0.999) * -1 + 1; v = np.clip(rngf.random(n) ** 1.15, 0.02, 0.985); P, N = frame(u, v); s = np.sign((N * EAR_FWD).sum(1, keepdims=True)); back = -N * s
    c = blend(ORANGE * np.ones_like(P), DARK, 0.7 * step(0.75, 0.98, v)); out = [hairs('EarBack', P + back * 0.036, back, np.tile(EAR_UP, (n, 1)), 0.12 * np.ones(n), c, m, lift=0.42, cell=0.06, clump=0.42, wild=0.28, width=0.0052, n=4)]
    k = n // 3; u = np.sign(rngf.random(k) - 0.5) * (1 - rngf.random(k) ** 1.7 * 0.24); v = np.clip(rngf.random(k) ** 1.1, 0.02, 0.985); P, N = frame(u, v); s = np.sign((N * EAR_FWD).sum(1, keepdims=True)); fr = N * s
    out.append(hairs('EarRim', P + fr * 0.036, fr, EAR_UP + EAR_SIDE * (np.sign(u) * 0.8)[:, None], 0.11 * np.ones(k), blend(ORANGE * np.ones_like(P), DARK, 0.8 * step(0.95, 0.85, np.abs(u)) * step(0.35, 0.7, v)), m, lift=0.3))
    # The edge itself.
    u = np.sign(rngf.random(k) - 0.5) * (1 - rngf.random(k) * 0.03); v = np.clip(rngf.random(k) ** 0.8, 0.02, 0.995); P, N = frame(u, v); o_ = unit(EAR_SIDE * (np.sign(u) * (1.05 - v))[:, None] + EAR_UP * (v ** 2)[:, None]); j = rngf.uniform(-0.034, 0.034, k)[:, None]
    out.append(hairs('EarEdge', P + N * j + o_ * 0.004, o_, EAR_UP + o_ * 0.4, 0.115 * np.ones(k), blend(ORANGE * np.ones_like(P), DARK, 0.45 * step(0.7, 1.0, v)), m, lift=0.7, clump=0.6, wild=0.3, width=0.0066, n=4))
    # Which edge is nearer to the middle of the head?
    e = np.sign((ear_surface(np.array([1.0]), np.array([0.3])) - ear_surface(np.array([-1.0]), np.array([0.3])))[0, 0]); k = 140; u = -e * (1 - rngf.random(k) * 0.35); v = 0.05 + rngf.random(k) * 0.55; P, N = frame(u, v); fr = N * np.sign((N * EAR_FWD).sum(1, keepdims=True))
    out.append(hairs('EarTuft', P + fr * 0.03, fr, EAR_SIDE * (e * np.sign(EAR_SIDE[0]) * np.sign(EAR_SIDE[0]))[None] + EAR_UP * 0.9, 0.24 * np.ones(k), LIGHT * np.ones_like(P), m, lift=0.5, cell=0.09, clump=0.6, width=0.005))
    return out

def whiskers(m):
    pts, rs = [], []
    for sx in (1, -1):
        for i, w in enumerate(WHISKER_ROOTS):
            up = (0.10, -0.02, -0.20)[i]; L = (0.88, 0.98, 0.80)[i]; d = unit(np.array([[sx, -0.12, up]]))[0]; a = w * (sx, 1, 1) + (0, 0.04, 0)
            for s in np.linspace(0, 1, 12): pts.append(a + d * L * s + np.array([0, 0.22, -0.24]) * L * s * s)
            rs += list(0.0044 * (1 - 0.90 * np.linspace(0, 1, 12)))
    return strands_var('Whiskers', np.array(pts), rs, 12, m)
def strands_var(name, pts, rad, n, m):
    cu = bpy.data.hair_curves.new(name); cu.add_curves([n] * (len(pts) // n)); cu.attributes['position'].data.foreach_set('vector', np.asarray(pts, 'f').ravel()); r = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); r.data.foreach_set('value', np.asarray(rad, 'f')); o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o

def strands(name, lines, rad, m):
    n = len(lines[0]); cu = bpy.data.hair_curves.new(name); cu.add_curves([n] * len(lines)); cu.attributes['position'].data.foreach_set('vector', np.array(lines, 'f').ravel()); r = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); r.data.foreach_set('value', np.repeat(np.broadcast_to(np.asarray(rad, 'f'), len(lines)), n)); o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o

def loose_straw():
    """The brim is not hemmed: it ends in a thick fringe, and stems stick out."""
    m = mat('LooseStraw', srgb('#d6ac6c'), 0.7); L = []; top = lambda r, a, up=0.0: np.array([math.cos(a) * r, math.sin(a) * r * float(deep(r)), float(hat_height(min(r, 1.36), a)) + up])
    for _ in range(5600):
        a = rngf.random() * 2 * math.pi; r = 1.27 + rngf.random() * 0.10; b = a + rngf.normal() * 0.45; o = np.array([math.cos(b), math.sin(b), rngf.normal() * 0.22 - 0.12]); l = 0.06 + rngf.random() ** 1.9 * 0.14; p = top(r, a, rngf.random() * 0.045); L.append([p + o * l * s + np.array([0, 0, -0.35 * l * s * s]) for s in np.linspace(0, 1, 4)])
    prof = [(HAT_R * k, HAT_Z + z * 0.60) for k, z in ((0.18, 0.99), (0.36, 0.955), (0.53, 0.89), (0.68, 0.79), (0.80, 0.65), (0.88, 0.48), (0.94, 0.33))]; ks = np.linspace(0, 1, len(prof)); R_, Z_ = np.array(prof).T
    for _ in range(420):   # the same on the crown
        k = 0.55 + 0.45 * rngf.random(); r, z = np.interp(k, ks, R_), np.interp(k, ks, Z_); a = rngf.random() * 2 * math.pi; w = (0.06 + rngf.random() * 0.10) / max(r, 0.15) * (1 if rngf.random() < 0.5 else -1); dz = rngf.normal() * 0.012; e = 0.034 + rngf.random() * 0.006; L.append([np.array([math.cos(a + w * s) * (r + e), math.sin(a + w * s) * (r + e) * HAT_DEEP, z + dz * s + 0.015 + 0.006 * math.sin(s * 3)]) for s in np.linspace(0, 1, 4)])
    for _ in range(700):   # stems along the rows
        a = rngf.random() * 2 * math.pi; r = HAT_R + 0.03 + rngf.random() * 0.64; p = top(r, a, 0.043)
        if ((abs(p[0]) - SLIT[0]) / (SLIT[2] * 1.3)) ** 2 + ((p[1] - SLIT[1]) / (SLIT[3] * 0.85)) ** 2 < 1: continue
        w = (0.05 + rngf.random() * 0.08) / r * (1 if rngf.random() < 0.5 else -1); dr = rngf.normal() * 0.018; L.append([top(r + dr * s, a + w * s, 0.043 + 0.012 * math.sin(s * 3.1)) for s in np.linspace(0, 1, 4)])
    return strands('LooseStraw', L, 0.0030 + rngf.random(len(L)) * 0.0022, m)

def leaves():
    """Three dry leaves and berries in the band."""
    a = math.radians(-50); r = HAT_R * 1.0; c = np.array([math.cos(a) * r, math.sin(a) * r * HAT_DEEP, HAT_Z + 0.14]); out = np.array([math.cos(a), math.sin(a), 0.15]); side = np.array([-math.sin(a), math.cos(a), 0]); up = np.array([0, 0, 1.0]); m = mat('Leaf', srgb('#4b3d2c'), 0.6); parts = []
    for ang, l in ((84, 0.32), (36, 0.29), (134, 0.29), (-40, 0.14), (205, 0.14)):
        d = side * math.cos(math.radians(ang)) + up * math.sin(math.radians(ang)); w = np.cross(out, d); vs, fs = [], []
        for i in range(13):
            s = i / 12; k = 0.27 * l * math.sin(math.pi * s ** 0.8) ** 0.8 * (1 + 0.12 * math.sin(s * 24))
            for j in range(7): u = j / 3 - 1; vs.append(c + out * (0.055 + 0.10 * s * l / 0.3 - 0.10 * s * s + 0.045 * u * u + 0.006 * math.cos(s * 26 + abs(u) * 5)) + d * l * s + w * k * u)
        for i in range(12):
            for j in range(6): q = i * 7 + j; fs.append((q, q + 1, q + 8, q + 7))
        o = add_mesh('Leaf', vs, fs, m); s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = 0.008; o.modifiers.new('sub', 'SUBSURF').render_levels = 2; parts.append(o)
    berry = mat('Berry', srgb('#4a2a20'), 0.35)
    for x, z in ((0.02, 0.0), (-0.04, -0.03), (0.01, -0.06)): b = sphere('Berry', 0.032, berry, 24); b.location = c + out * 0.10 + side * x + up * z; parts.append(b)
    return parts

