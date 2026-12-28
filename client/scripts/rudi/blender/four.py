"""The body of Rudi on four paws. The sitting one cannot simply lean over: its thighs are cushions and its shins are folded away.
Here everything is modelled standing, by the joints of a cat, and used when STANCE=four."""
from fur import *

# ---------- the joints, right side; the elbow and the heel look back, the knee looks ahead
TRUNK = [(0, 0.56, 1.34), (0, 0.12, 1.38), (0, -0.34, 1.38), (0, -0.74, 1.46), (0, -1.00, 1.70)]
SCAPULA, SHOULDER, ELBOW, WRIST, TOE, TIP = (0.17, -0.46, 1.62), (0.30, -0.80, 1.17), (0.35, -0.50, 0.80), (0.33, -0.66, 0.29), (0.33, -0.76, 0.14), (0.33, -0.98, 0.11)
HIP, KNEE, ANKLE, BALL, CLAW = (0.26, 0.48, 1.24), (0.38, 0.14, 0.82), (0.35, 0.64, 0.50), (0.35, 0.46, 0.14), (0.35, 0.22, 0.11)

def paw4(q, c):
    c = np.asarray(c, float); d = ell(q, c + (0, -0.035, 0), (0.200, 0.200, 0.150))   # no heel behind the wrist: it would stick out as a lump when the paw is folded
    for x in (-0.115, 0.0, 0.115): d = smin(d, ell(q, c + (x, -0.165 + abs(x) * 0.35, -0.012), (0.080, 0.125, 0.128)), 0.016)
    return d
def trunk4(p):
    d = smin(ell(p, (0, -0.50, 1.30), (0.47, 0.54, 0.49)), ell(p, (0, 0.04, 1.31), (0.45, 0.66, 0.42)), 0.20); d = smin(d, ell(p, (0, 0.48, 1.32), (0.44, 0.47, 0.44)), 0.20)
    return smin(d, cap(p, (0, -0.72, 1.44), (0, -1.10, 1.86), 0.37, 0.36), 0.18)
def fore4(q):
    d = smin(ell(q, (0.27, -0.62, 1.34), (0.20, 0.27, 0.33)), cap(q, SHOULDER, ELBOW, 0.215, 0.170), 0.14); d = smin(d, cap(q, ELBOW, WRIST, 0.165, 0.128), 0.09)
    return smin(d, paw4(q, (0.33, -0.76, 0.150)), 0.09)
def hind4(q):
    d = smin(ell(q, (0.25, 0.42, 1.12), (0.29, 0.37, 0.42)), cap(q, HIP, KNEE, 0.300, 0.205), 0.14); d = smin(d, cap(q, KNEE, ANKLE, 0.195, 0.108), 0.10); d = smin(d, cap(q, ANKLE, BALL, 0.106, 0.118), 0.05)
    return smin(d, paw4(q, (0.35, 0.44, 0.150)), 0.08)
def body4(p):
    q = mir(p); d = smin(trunk4(p), fore4(q), 0.13); return np.maximum(smin(d, hind4(q), 0.15), -p[..., 2])

def col4(p):
    """Rings on the legs, bands over the back, white below: the chest, the belly and the socks."""
    q = mir(p); n = noise(p + 3, 5) - 0.5; m2 = noise(p * (1, 1, 0.5) + 8, 7) - 0.5; c = ORANGE * np.ones_like(p); leg = step(0.98, 0.86, p[:, 2]) * step(0.10, 0.18, q[:, 0])
    band = step(0.25, 0.60, np.sin(p[:, 1] * 11 + p[:, 2] * 2.5 + n * 3.2)) * step(0.95, 1.15, p[:, 2]) * step(-0.75, -0.45, p[:, 1]); ring = step(0.40, 0.80, np.sin(p[:, 2] * 19 + 0.4 + n * 2.4)) * leg * step(0.36, 0.44, p[:, 2]); c = blend(c, DARK, 0.88 * np.maximum(band, ring))
    chest = step(-0.72, -0.86, p[:, 1] + 0.10 * n) * step(0.36, 0.24, q[:, 0] + 0.10 * n); belly = step(1.02, 0.92, p[:, 2] + 0.06 * n) * step(0.24, 0.13, q[:, 0] + 0.06 * n); c = blend(c, WHITE, np.maximum(chest, belly))
    c = blend(c, srgb('#ead8cd'), step(0.375, 0.315, p[:, 2] + n * 0.07))
    for cy in (-0.76, 0.44):
        x = q[:, 0] - (0.33 if cy < 0 else 0.35); y = p[:, 1] - cy; pad = np.linalg.norm(np.stack([x, (y - 0.03) * 1.3], 1), axis=1) - 0.092
        for k in (-0.105, 0.0, 0.105): pad = np.minimum(pad, np.linalg.norm(np.stack([x - k, (y + 0.215 - abs(k) * 0.35) * 0.8], 1), axis=1) - 0.040)
        c = blend(c, srgb('#d98f86'), step(0.012, -0.012, pad) * step(0.045, 0.030, p[:, 2])); g = np.min([np.abs(x - k) for k in (-0.0575, 0.0575)], 0); c = blend(c, srgb('#8f7468'), 0.32 * step(0.015, 0.003, g) * step(cy - 0.14, cy - 0.20, p[:, 1]) * step(cy - 0.45, cy - 0.40, p[:, 1]) * (p[:, 2] < 0.28))
    return c
def coat4(v, f, m, n, cover, cloth):
    """The hair lies back along the body and down the legs, short on the paws and over the joints."""
    p = scatter(v, f, n, lambda p: (p[:, 2] > 0.03) * (cover(p) < 0.26) * (np.linalg.norm(p - HEAD, axis=1) > 0.62)); nr = grad(body4, p); q = mir(p); leg = step(1.0, 0.80, p[:, 2]); paw = step(0.32, 0.25, p[:, 2])
    fl = blend(np.tile((0, 1.0, -0.35), (len(p), 1)), np.array([0, 0.10, -1.0]), leg); fl = blend(fl, np.array([0, -1.0, -0.25]), paw); front = step(-0.50, -0.95, p[:, 1]) * (1 - leg); long_ = front * step(0.86, 1.30, p[:, 2]); fl = blend(fl, np.array([0, 0.25, -1.0]), front)
    turn = step(-0.05, -0.62, nr[:, 2]) * (p[:, 1] < -0.45) * step(0.62, 0.80, p[:, 2]); L = (0.095 + 0.07 * long_ * (0.55 + 0.9 * noise(p + 21, 9))) * (1 - 0.42 * turn); L = L * (1 - 0.35 * leg) * (1 - paw) + 0.011 * paw; L = L * (0.30 + 0.70 * step(0.10, -0.06, cover(p)))
    return hairs('BodyFur', p, nr, fl, L, col4(p), m, lift=0.40, droop=0.06, cell=0.070, clump=0.45, wild=0.30, width=0.0054, n=4, trim=cloth)
def under(*sheets):
    """Hairs that meet one of these sheets end before it."""
    from mathutils.bvhtree import BVHTree
    V, F = [], []
    for G in sheets: r, c = G.shape[:2]; k = len(V); V += [Vector(x) for x in G.reshape(-1, 3)]; F += [(k + i * c + j, k + i * c + j + 1, k + (i + 1) * c + j + 1, k + (i + 1) * c + j) for i in range(r - 1) for j in range(c - 1)]
    tree = BVHTree.FromPolygons(V, F)
    def trim(root, out):
        q = np.ones(len(root)); n = out.shape[1] - 1; near = np.flatnonzero(root[:, 2] > 0.65)
        for i in near:
            a = Vector(out[i, 0])
            for j in range(n):
                b = Vector(out[i, j + 1]); d = b - a; L = d.length
                if L > 1e-6 and (h := tree.ray_cast(a, d / L, L + 0.03))[0] is not None: q[i] = max(0.0, (j + h[3] / L) / n - 0.28); break
                a = b
        return q
    return trim

# ---------- the jacket: a sheet over the back, open at the front, hanging free from the widest place of the sides
ROWS, SIDE = 46, 24
FROM, LONG = -0.95, 1.67   # where the collar is and how long the jacket
HEM = ((0, 0.08, 0.20, 0.42, 0.70, 0.86, 0.95, 1), (1.16, 0.96, 0.86, 0.81, 0.83, 0.90, 1.01, 1.16))
def lean4(s): return 0.62 * step(0.42, 0.0, s)
def jacket4():
    """Rows go from the collar to the tail, points from the left hem over the back to the right one."""
    s = np.linspace(0, 1, ROWS); y0 = FROM + LONG * s; lean = lean4(s); hem = np.interp(s, *HEM); zs = np.linspace(2.3, 0.72, 280); xs = np.linspace(0, 0.9, 150); half = []
    for i in range(ROWS):
        Z, X = np.meshgrid(zs, xs, indexing='ij'); f = body4(np.stack([X, y0[i] + lean[i] * (Z - 1.36), Z], -1)); w = np.where(f < 0.075, X, -1).max(1); w = np.maximum.accumulate(w)
        on = np.flatnonzero(w >= 0); k = on[0]; z, x = zs[k:], w[k:] + 0.05 * step(1.35, 0.95, zs[k:]); x = x * (1 - 0.46 * step(0.17, 0.0, s[i]) * step(1.62, 1.12, z)); keep = z > hem[i]; z, x = np.r_[z[0] + 0.004, z[keep]], np.r_[0, x[keep]]
        for _ in range(12): x[1:-1] = (x[:-2] + 2 * x[1:-1] + x[2:]) / 4
        d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]; t = np.linspace(0, d[-1], SIDE + 1); half.append(np.stack([np.interp(t, d, x), np.interp(t, d, z)], 1))
    h = np.array(half)
    for _ in range(6): h[1:-1] = (h[:-2] + 2 * h[1:-1] + h[2:]) / 4
    pt = lambda i, j, sx: (sx * h[i, j, 0], y0[i] + lean[i] * (h[i, j, 1] - 1.36), h[i, j, 1]); return np.array([[pt(i, j, -1) for j in range(SIDE, 0, -1)] + [pt(i, j, 1) for j in range(SIDE + 1)] for i in range(ROWS)])
def head4(p): return head_sdf(p - HEAD)
def clear(G, gaps, rounds=14):
    """Moves a sheet out of the body and the head, and smooths what was moved."""
    G = G.copy(); G0 = G.copy()
    for _ in range(rounds):
        for f, gap in gaps: p = G.reshape(-1, 3); d = np.clip(gap - f(p), 0, None); G = (p + grad(f, p) * d[:, None]).reshape(G.shape)
        a = np.pad(G - G0, ((1, 1), (1, 1), (0, 0)), 'edge'); m = (a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]) / 4; G = G0 + 0.5 * (G - G0) + 0.5 * m
    for f, gap in gaps: p = G.reshape(-1, 3); G = (p + grad(f, p) * np.clip(gap * 0.8 - f(p), 0, None)[:, None]).reshape(G.shape)
    return G
def collar4(G):
    """It lies on the shoulders: up from the edge of the jacket, over and down again."""
    c = G.shape[1]; E = G[0]; back = unit(G[4] - G[0]); along_ = unit(np.gradient(E, axis=0)); out = unit(np.cross(along_, back)); out *= np.sign((out * (E - (0, -0.70, 1.45))).sum(1, keepdims=True)); t = np.linspace(-1, 1, c); tip = np.exp(-((1 - np.abs(t)) / 0.16) ** 2)[:, None]
    prof = ((0.05, -0.015, 0), (-0.05, 0.01, 0), (-0.105, 0.035, 0), (-0.115, 0.075, 0), (-0.05, 0.110, 0), (0.05, 0.115, 0.4), (0.15, 0.095, 1.0)); return np.array([E + back * (b + 0.07 * k * tip) + out * o_ for b, o_, k in prof])[:, 1:-1]
def sheet(name, G, m, thick):
    r, c = G.shape[:2]; f = [(i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j) for i in range(r - 1) for j in range(c - 1)]; o = add_mesh(name, G.reshape(-1, 3), f, m)
    b = o.modifiers.new('sub', 'SUBSURF'); b.levels = b.render_levels = 1; b = o.modifiers.new('thick', 'SOLIDIFY'); b.thickness = thick; b.offset = 0; return o
def marks(o, cut, seam, run):
    for k, v in (('cut', cut), ('seam', seam), ('run', run)): a = o.data.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, 'f').ravel())
def run4(G):
    """How far a point is along both ways of a sheet: a line along either of them counts evenly."""
    r, c = G.shape[:2]; return np.r_[np.zeros((1, c)), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)] + np.c_[np.zeros(r), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)]
def vest4(G, C):
    r, c = G.shape[:2]; m = canvas(True); o = sheet('Vest', G, m, 0.045); du = np.linalg.norm(np.diff(G, axis=1), axis=2); u = np.c_[np.zeros(r), np.cumsum(du, 1)]; dv = np.linalg.norm(np.diff(G, axis=0), axis=2); v = np.r_[np.zeros((1, c)), np.cumsum(dv, 0)]
    # the seams run along the lines of the sheet, or the stitches would break
    edge = np.minimum(np.minimum(u, u[:, -1:] - u), np.minimum(v + 0.03, v[-1:] - v)); mid = np.abs(u - u[:, -1:] / 2); yoke = np.abs(v - v[13:14]); side = np.where(v >= v[13:14], np.minimum(np.abs(u - u[:, 9:10]), np.abs(u - u[:, -10:-9])), 9); marks(o, -edge, np.minimum(np.where(v >= v[13:14], mid, 9), np.minimum(yoke, side)), run4(G))
    k = sheet('Collar', C, m, 0.040); marks(k, np.repeat([-0.3, -0.3, -0.3, -0.3, -0.3, -0.115, -0.03], c - 2), np.full(C.shape[:2], 9.0), run4(C))
    # flaps of the pockets and brass buttons, riding on the sheet
    N = unit(np.cross(np.gradient(G, axis=0).reshape(-1, 3), np.gradient(G, axis=1).reshape(-1, 3))).reshape(G.shape); N *= np.sign((N * (G - (0, 0, 1.2))).sum(2, keepdims=True)); brass = mat('Brass', srgb('#8f6f40'), 0.55, Metallic=1.0); ride = []
    for sx in (1, -1):
        J = [c - 1 - j if sx < 0 else j for j in range(4, 13)]; P = np.array([[G[i, j] + N[i, j] * (0.040 + 0.010 * a / 5) for j in J] for a, i in enumerate(range(13, 20))]); k = sheet('Pocket', P, m, 0.030); r_, c_ = P.shape[:2]; A, B = np.meshgrid(np.arange(r_), np.arange(c_), indexing='ij'); marks(k, -0.040 * np.minimum(np.minimum(A, r_ - 1 - A), np.minimum(B, c_ - 1 - B)) - 0.035, np.full((r_, c_), 9.0), run4(P)); ride.append(k)
        for i, j, rad, off in ((16, 6, 0.026, 0.075), (3, 1, 0.034, 0.040), (8, 1, 0.034, 0.040)):
            j = c - 1 - j if sx < 0 else j; k = sphere('Button', rad, brass, 20); z = Vector(N[i, j]); k.data.transform(Matrix.Diagonal((1, 1, 0.45, 1))); k.data.transform(z.to_track_quat('Z', 'Y').to_matrix().to_4x4()); k.data.transform(Matrix.Translation(G[i, j] + N[i, j] * off)); ride.append(k)
    return o, bpy.data.objects['Collar'], ride
def bind(o, to):
    m = o.modifiers.new('ride', 'SURFACE_DEFORM'); m.target = to; o.modifiers.move(len(o.modifiers) - 1, 0); bpy.context.view_layer.update()
    with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.surfacedeform_bind(modifier=m.name)
    assert m.is_bound, o.name
def cover4(p):
    """Above nought under the jacket: how deep from its edge."""
    s = (p[:, 1] - FROM) / LONG; s = np.clip((p[:, 1] - lean4(np.clip(s, 0, 1)) * (p[:, 2] - 1.36) - FROM) / LONG, -0.2, 1.2); return np.minimum(np.minimum(p[:, 2] - np.interp(s, *HEM), (s - 0.03) * LONG), (0.97 - s) * LONG)
def like_row(o, V, sk, row=0):
    """The collar goes with the edge of the jacket it is sewn to: each of its columns moves as the point below it."""
    c = 2 * SIDE + 1; names = [g.name for g in V.vertex_groups]; w = [[(names[e.group], e.weight) for e in V.data.vertices[row * c + j].groups] for j in range(1, c - 1)]; g = {n: o.vertex_groups.new(name=n) for n in names}
    for i in range(len(o.data.vertices)):
        for n, x in w[i % (c - 2)]: g[n].add([i], x, 'REPLACE')
    m = o.modifiers.new('skeleton', 'ARMATURE'); m.object = sk; o.modifiers.move(len(o.modifiers) - 1, 0)
