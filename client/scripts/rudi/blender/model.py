"""Rudi the cat, built from code. Units: the head is about 2.2 wide; the cat
looks along -Y, Z is up."""
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix

FOUR = os.environ.get('STANCE') == 'four'   # he stands on four paws, see four.py
HEAD = np.array([0, -1.16, 2.36] if FOUR else [0, 0.0, 2.86])
EYE = np.array([0.345, -0.655, -0.060])   # from the head, right one; the left is mirrored
EYE_S = np.array([0.322, 0.150, 0.244]); EGG = 1.62   # the half axes of the eye; it is an egg, its upper half is EGG times taller
def egg(p):
    """Presses the upper half of the eye back to an ellipsoid."""
    w = p.copy(); z = p[..., 2] - EYE[2]; w[..., 2] = EYE[2] + np.where(z > 0, z / EGG, z); return w

# ---------- distance fields
def ell(p, c, r):
    q = p - np.asarray(c, float); r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(p, a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def ssub(a, b, k): return -smin(-a, b, k)
def mir(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def jaw_back(z): t = np.maximum(0.0, -0.45 - z); return 0.298 * step(0.0, 0.331, t) + 0.097 * t   # under the pads an open jaw goes straight back
YAWN = (-0.911, 0.411, 0.247, 0.344)   # the widest place, how far it goes up and down from there, half the width
def mouth_edge(x, z, grow=0.0):
    """An egg with a flat bottom: below nought inside of the open mouth."""
    m, up, dn, w = YAWN; t = z - m; n = np.where(t > 0, 2.64, 2.55); h = np.where(t > 0, up, dn) + grow
    return ((np.abs(x / (w + grow)) ** n + np.abs(t / h) ** n) ** (1 / n) - 1) * 0.28
def cavity(q):
    a = -mouth_edge(q[..., 0], q[..., 2]); c = -(q[..., 1] - jaw_back(q[..., 2]) + 0.14); return -smin(a, c, 0.10)

def eye_hole(q):
    """Open to the front, so that the muzzle does not hide the corners of the eye."""
    w = egg(q); w[..., 1] = np.maximum(w[..., 1], EYE[1]); return ell(w, EYE, EYE_S * 0.99)
def over_brim(p):
    """Positive above the brim of the hat, which sits a little back."""
    x, y = p[..., 0], (p[..., 1] - 0.07) / 0.98; r = np.hypot(x, y); a = np.arctan2(y, x); k = np.clip((r - 0.70) / 0.82, 0, 1); return p[..., 2] - (0.385 - 0.105 * (p[..., 1] - 0.07) - k ** 1.5 * (0.30 + 0.125 * np.sin(a) + 0.05 * np.cos(2 * a))) + 0.025, r
PAD = ((0.122, -0.80, -0.408), (0.182, 0.165, 0.112)); PAD_Y = ((0.128, -0.80, -0.424), (0.196, 0.170, 0.116))   # the two plump lobes under the nose, shut and open
def stretch(p):
    """The cheeks and the jaw go down together when the mouth opens."""
    w = p.copy(); z = w[..., 2].copy(); f = 0.55 + 0.45 * step(0.40, -0.10, w[..., 1]); w[..., 1] = w[..., 1] - jaw_back(z) * f; w[..., 2] = np.where(z < -0.15, -0.15 + (z + 0.15) / (1 + 0.55 * f * step(-0.15, -0.45, z)), z); return w
def head_sdf(p, yawn=False, hollow=True):
    q = mir(p); o = stretch(q) if yawn else q
    d = ell(o, (0, 0.02, 0.06), (0.90, 0.71, 0.72))
    d = smin(d, ell(o, (0.455, -0.14, -0.29), (0.522, 0.50, 0.455)), 0.26)
    d = smin(d, ell(o, (0, -0.25, -0.385), (0.76, 0.54, 0.435)), 0.24)
    d = smin(d, ell(q, (0.36, -0.35, 0.02), (0.47, 0.35, 0.47)), 0.14)   # the brow and the sockets: the lids lie almost flush with them
    b, r = over_brim(p); d = np.maximum(d, np.minimum(b, r - 0.62))   # nothing comes through the hat
    d = smin(d, cap(q, (0, -0.50, 0.36), (0, -0.72, -0.18), 0.11, 0.10), 0.12)
    d = smin(d, ell(o, (0, -0.58, -0.40), (0.52, 0.33, 0.24)), 0.24)
    if yawn:
        s = q.copy(); s[..., 1] = s[..., 1] - jaw_back(s[..., 2]); d = smin(d, ell(s, (0, -0.48, -1.185), (0.39, 0.34, 0.130)), 0.24)
        if hollow: d = ssub(d, cavity(q), 0.10)
        d = smin(d, ell(q, *PAD_Y), 0.055)   # the pads hang over the mouth
    else: d = smin(smin(d, ell(q, (0, -0.68, -0.625), (0.24, 0.19, 0.105)), 0.12), ell(q, *PAD), 0.05)
    return ssub(d, eye_hole(q), 0.03)

LEG = [((0.33, -0.16, 1.40), (0.355, -0.38, 0.78), 0.25, 0.205), ((0.355, -0.38, 0.78), (0.300, -0.50, 0.20), 0.205, 0.185)]
def torso_sdf(p):
    q = mir(p)
    d = ell(q, (0, 0.32, 0.80), (0.67, 0.72, 0.82))
    d = smin(d, ell(q, (0, 0.06, 1.42), (0.44, 0.50, 0.74)), 0.40)
    return smin(d, cap(q, (0, 0.02, 1.8), (0, 0.04, 2.22), 0.42, 0.42), 0.25)

def paw_sdf(q, c, s=1.0):
    c = np.asarray(c, float); d = ell(q, c + (0, -0.06, 0), np.array((0.25, 0.33, 0.17)) * s)
    for i, x in enumerate((-0.128, 0.0, 0.128)):
        d = smin(d, ell(q, c + np.array((x, -0.325 + abs(x) * 0.45, -0.015)) * s, np.array((0.086, 0.175, 0.150)) * s), 0.014)
    return d
def haunch_sdf(q): return ell(q, (0.43, 0.30, 0.53), (0.41, 0.66, 0.53))

HIP, KNEE, ANKLE = (0.34, 0.55, 0.50), (0.62, -0.16, 0.52), (0.71, 0.12, 0.17)
# The trunk and the pieces of the legs are bodies of their own, or a raised paw would drag the belly after it.
def bulk_sdf(p): return np.maximum(torso_sdf(p), -p[..., 2])
def thighs_sdf(p): return np.maximum(haunch_sdf(mir(p)), -p[..., 2])
def shins_sdf(p): q = mir(p); return np.maximum(smin(cap(q, KNEE, ANKLE, 0.20, 0.120), paw_sdf(q, (0.735, -0.30, 0.18), 1.0), 0.12), -p[..., 2])
def arms_sdf(p):
    q = mir(p); g = smin(cap(q, *LEG[0][:2], *LEG[0][2:]), cap(q, *LEG[1][:2], *LEG[1][2:]), 0.03); return np.maximum(smin(g, paw_sdf(q, (0.285, -0.60, 0.18), 1.0), 0.08), -p[..., 2])

def tail_points(n=60):
    P = np.array([(0.05, 0.80, 0.30), (0.42, 1.10, 0.10), (0.78, 1.28, 0.24), (1.00, 1.40, 0.46)]); Q = np.array([(1.00, 1.40, 0.46), (1.10, 1.455, 0.56), (1.20, 1.51, 0.66), (1.29, 1.55, 0.76)])
    if FOUR: P = np.array([(0, 0.82, 1.50), (0, 1.16, 1.50), (0, 1.36, 1.62), (0, 1.42, 1.92)]); Q = np.array([(0, 1.42, 1.92), (0, 1.455, 2.10), (0, 1.45, 2.26), (0, 1.38, 2.42)])   # a calm walking cat holds it up
    f = lambda t, B: ((1 - t) ** 3)[:, None] * B[0] + (3 * (1 - t) ** 2 * t)[:, None] * B[1] + (3 * (1 - t) * t * t)[:, None] * B[2] + (t ** 3)[:, None] * B[3]
    return np.vstack([f(np.linspace(0, 1, n), P), f(np.linspace(0, 1, n // 3)[1:], Q)])

TAIL = tail_points()
def tail_near(p):
    best = np.full(len(p), 9e9); idx = np.zeros(len(p), int)
    for i, c in enumerate(TAIL):
        d = np.linalg.norm(p - c, axis=1); m = d < best; best[m] = d[m]; idx[m] = i
    return best, idx / (len(TAIL) - 1)
def tail_sdf(p):
    s = p.shape; d, t = tail_near(p.reshape(-1, 3)); return (d - (0.215 + 0.060 * step(0.05, 0.45, t))).reshape(s[:-1])

# ---------- a surface out of a field
def surface(f, lo, hi, h):
    lo = np.asarray(lo, float); n = np.ceil((np.asarray(hi, float) - lo) / h).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    v = np.empty(n)
    for i in range(0, n[0], 16):
        g = np.stack(np.meshgrid(ax[0][i:i + 16], ax[1], ax[2], indexing='ij'), -1); v[i:i + 16] = f(g)
    c = n - 1; acc = np.zeros((*c, 3)); cnt = np.zeros(c)
    base = np.stack(np.meshgrid(*[np.arange(k) for k in c], indexing='ij'), -1).astype(float)
    C = [np.array(o) for o in np.ndindex(2, 2, 2)]
    val = lambda o: v[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    for a in C:
        for d in range(3):
            if a[d]: continue
            b = a.copy(); b[d] = 1; va, vb = val(a), val(b); m = (va < 0) != (vb < 0)
            t = np.where(m, va / np.where(m, va - vb, 1), 0)
            acc += np.where(m[..., None], a + t[..., None] * (b - a), 0); cnt += m
    act = cnt > 0; idx = -np.ones(c, int); idx[act] = np.arange(act.sum())
    verts = lo + (base[act] + acc[act] / cnt[act][:, None]) * h
    faces = []
    for d in range(3):
        u, w = (d + 1) % 3, (d + 2) % 3; sl = [slice(None)] * 3; sl[d] = slice(0, -1); s2 = list(sl); s2[d] = slice(1, None)
        va, vb = v[tuple(sl)], v[tuple(s2)]; m = (va < 0) != (vb < 0)
        ij = np.argwhere(m); ij = ij[(ij[:, u] > 0) & (ij[:, w] > 0) & (ij[:, u] < c[u]) & (ij[:, w] < c[w])]
        def cell(du, dw): k = ij.copy(); k[:, u] += du; k[:, w] += dw; return idx[k[:, 0], k[:, 1], k[:, 2]]
        q = np.stack([cell(-1, -1), cell(0, -1), cell(0, 0), cell(-1, 0)], 1); neg = va[tuple(ij.T)] < 0
        q[~neg] = q[~neg][:, ::-1]; faces.append(q)
    return verts, np.vstack(faces)

def simplify(v, f, share, keep=None):
    """Fewer faces where the form is plain. `keep` is 1 where every one of them matters. A triangle comes back as a square with its last corner twice."""
    o = add_mesh('Draft', v, f); m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = share
    if keep is not None:
        g = o.vertex_groups.new(name='loose'); w = np.round((1 - keep(v)) * 20) / 20
        for x in np.unique(w[w > 0]): g.add(np.flatnonzero(w == x).tolist(), float(x), 'REPLACE')
        m.vertex_group = 'loose'; m.vertex_group_factor = 10
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', n); f = np.array([(*p.vertices, p.vertices[-1])[:4] for p in me.polygons]); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return n.reshape(-1, 3), f

def add_mesh(name, verts, faces, mat=None, smooth=True, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in (f[:3] if len(f) == 4 and f[3] == f[2] else f)) for f in faces]); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if mat: me.materials.append(mat)
    if col is not None:
        a = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([col, np.ones((len(col), 1))]).astype('f').ravel())
    return o

def grad(f, p, e=0.006):
    g = np.stack([f(p + np.eye(3)[i] * e) - f(p - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

# ---------- colours of the coat, linear
def srgb(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
ORANGE, LIGHT, DARK, WHITE = srgb('#cf6a1c'), srgb('#e3a066'), srgb('#3c1809'), srgb('#f0dacd')
rng = np.random.default_rng(4)
_g = rng.random((32, 32, 32))
def noise(p, s):
    q = p * s; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for o in np.ndindex(2, 2, 2):
        w = np.prod(np.where(np.array(o), f, 1 - f), -1); out = out + w * _g[tuple(((i + o) % 32).T)]
    return out
def blend(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def line(p, pts, w, soft=0.03):
    d = np.min([cap(p, pts[i], pts[i + 1], 0) for i in range(len(pts) - 1)], 0); return 1 - step(w - soft, w + soft, d)
def _on_face(x, z): ys = np.linspace(-1.5, 0.3, 1800); return np.array([x, float(ys[int(np.argmax(head_sdf(np.stack([ys * 0 + x, ys, ys * 0 + z], 1)) < 0))]), z])
DOWN = [(0, -0.36), (0, -0.41), (0, -0.452)]
# The same line in three moods, laid on the face; the points answer to each other.
MOUTHS = {k: [_on_face(*p) for p in DOWN + v] for k, v in {
    'calm': [(0.050, -0.474), (0.105, -0.502), (0.160, -0.533), (0.212, -0.562)],
    'smile': [(0.060, -0.496), (0.150, -0.522), (0.265, -0.490), (0.365, -0.405)],
    'frown': [(0.050, -0.487), (0.095, -0.528), (0.135, -0.572), (0.165, -0.615)]}.items()}
MOUTH = MOUTHS['calm']
_z = np.linspace(-1.38, -0.45, 76); _y = np.linspace(-1.5, 0.3, 1500)
_lip = np.array([_y[int(np.argmax(head_sdf(np.stack([_y * 0, _y, _y * 0 + z], 1), True, False) < 0))] for z in _z])
def lip_y(z): return np.interp(z, _z, _lip)   # the front of the open mouth: it slopes back to the chin
WHISKER_ROOTS = [_on_face(*w) for w in ((0.60, -0.36), (0.55, -0.44), (0.62, -0.53))]
def line_dist(q, k): m = MOUTHS[k]; return np.min([cap(q, m[i], m[i + 1], 0) for i in range(len(m) - 1)], 0)
def mouth_dist(q): return np.min([cap(q, m[i], m[i + 1], 0) for m in MOUTHS.values() for i in range(len(m) - 1)], 0)
CREAM = srgb('#eccbb8')   # the muzzle is warmer than the chest
def head_col(p, yawn=False):
    WHITE = CREAM
    skin = p; p = stretch(p) if yawn else p; q = mir(p); n = noise(p + 7, 7) - 0.5; m2 = noise(p * (1, 0.35, 1) + 3, 9) - 0.5; c = ORANGE * np.ones_like(p)
    s = 0; back = 0.48 + 0.52 * step(-0.50, 0.10, p[:, 1])
    for z0, tilt, w in ((0.30, 0.05, 0.060), (0.11, 0.07, 0.092), (-0.13, 0.09, 0.092), (-0.37, 0.10, 0.085)):
        d = np.abs(p[:, 2] - z0 - tilt * p[:, 1] + 0.05 * m2 + 0.03 * np.sin(p[:, 1] * 5 + z0 * 9)); s = np.maximum(s, step(0.030, -0.030, d - w * back - 0.030 * n) * step(-0.68, -0.52, p[:, 1] + 0.30 * m2) * step(0.56, 0.70, q[:, 0] + 0.45 * np.maximum(0, p[:, 1])))
    s = np.maximum(s, step(0.30, 0.06, np.abs(p[:, 2] - 0.04 + 0.10 * n)) * step(0.30, 0.52, p[:, 1])); c = blend(c, DARK, 0.94 * s)
    c = blend(c, LIGHT, 0.55 * step(0.085, 0.02, q[:, 0] + n * 0.02) * (p[:, 1] < -0.4) * (p[:, 2] > -0.12))
    u = q - (0.0, -0.85, -0.55); m = np.sqrt((u[:, 0] / 0.76) ** 2 + (u[:, 1] / 1.1) ** 2 + (u[:, 2] / np.where(u[:, 2] < 0, 0.56, 0.36)) ** 2) + n * 0.10; c = blend(c, LIGHT, 0.85 * step(1.18, 0.80, m)); w = 0.95 * step(1.0, 0.42, m)
    w = np.maximum(w, step(-0.50, -0.64, p[:, 2] + n * 0.05) * step(0.64, 0.38, q[:, 0]) * step(0.25, -0.1, p[:, 1])); c = blend(c, WHITE, w)
    if yawn:
        a = mir(skin); k = cavity(a); pad = ell(a, *PAD_Y); front = step(0.1, -0.25, skin[:, 1] - jaw_back(skin[:, 2])); c = blend(c, ORANGE * np.ones_like(p), step(-0.45, -0.60, skin[:, 2]) * step(0.0, 0.04, pad) * step(0.08, 0.18, k))
        c = blend(c, LIGHT, 0.85 * step(0.34, 0.12, k + n * 0.06) * front); c = blend(c, WHITE * np.ones_like(p), np.maximum(step(0.20, 0.08, k + n * 0.05), step(0.05, 0.0, pad)) * front); c = blend(c, srgb('#e2b096'), 0.55 * step(0.07, 0.01, k) * step(0.0, 0.03, pad) * front); c = blend(c, srgb('#5a2a24'), step(0.030, 0.058, -head_sdf(skin, True, False))); q = a   # the lip turns dark at the same depth all round
    # A thin dark line where the eye meets the face.
    r = np.linalg.norm((egg(q) - EYE) / EYE_S, axis=1); c = blend(c, srgb('#2a1208'), 0.9 * step(1.065, 1.02, r) * step(0.02, -0.06, p[:, 2])); c = blend(c, srgb('#8a4412'), 0.6 * step(1.10, 1.03, r) * step(-0.04, 0.04, p[:, 2]))
    return c

def body_col(p, arms=False):
    q = mir(p); n = noise(p + 3, 5) - 0.5; c = ORANGE * np.ones_like(p)
    s = step(0.05, 0.45, np.sin(p[:, 2] * 10 + np.abs(p[:, 1]) * 2.0 + n * 3.0)) * step(-0.05, 0.25, p[:, 1] + 0.3 * (q[:, 0] - 0.45)); leg = 0.85 * step(0.35, 0.85, np.sin(p[:, 2] * 17 + 1.2 + n * 2.6)) * arms; s = s * step(0.20, 0.34, np.linalg.norm(q - ANKLE, axis=1)); c = blend(c, DARK, 0.92 * np.maximum(s, leg * step(0.30, 0.42, p[:, 2])))   # a dark heel would look like a ball put under him
    if arms: c = blend(c, WHITE, step(0.29, 0.19, q[:, 0] + n * 0.08) * step(0.72, 0.88, p[:, 2] + n * 0.1) * step(-0.10, -0.25, p[:, 1]))
    if not arms: c = blend(c, WHITE, np.maximum(step(0.34, 0.24, q[:, 0] + n * 0.10) * step(1.02, 1.25, p[:, 2]), step(0.30, 0.18, q[:, 0] + n * 0.08)) * step(0.15, -0.05, p[:, 1]))
    c = blend(c, DARK, 0.75 * step(1.80, 2.0, p[:, 2] + n * 0.2) * step(0.05, 0.25, p[:, 1])); c = blend(c, srgb('#ead8cd'), step(0.42, 0.33, p[:, 2] + n * 0.08) * step(0.02, -0.12, p[:, 1]) * (1 if arms else step(0.22, 0.32, np.linalg.norm(q - KNEE, axis=1))))   # the knee is not white, it shows when he walks
    for cx, cy in ((0.285, -0.60), (0.735, -0.30)):   # the gaps between the toes are darker
        u = q[:, 0] - cx; g = np.min([np.abs(u - k) for k in (-0.064, 0.064)], 0); c = blend(c, srgb('#8f7468'), 0.32 * step(0.016, 0.003, g) * step(cy - 0.27, cy - 0.34, p[:, 1]) * (p[:, 2] < 0.30) * (np.abs(u) < 0.2))
    return c

def tail_col(p):
    _, t = tail_near(p); n = noise(p + 5, 6) - 0.5; s = step(0.25, 0.6, np.sin(t * 25 + 0.6 + n * 1.2)); c = blend(ORANGE * np.ones_like(p), DARK, 0.85 * s); return blend(c, DARK, step(0.76, 0.82, t + n * 0.05))

# ---------- materials
def mat(name, rgb=(0.8, 0.8, 0.8), rough=0.6, attr=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    if attr: a = m.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m
