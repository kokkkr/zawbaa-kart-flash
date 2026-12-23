# Sculpts the nine original racers as smooth blended volumes, paints them, bakes ambient occlusion and writes public/js/racers.js
# Run: blender -b --factory-startup -P tools/characters.py
import bpy, numpy as np, json, base64, math, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rgb = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], float) / 255
def rot(e):
    x, y, z = [math.radians(a) for a in e]; cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def sd_ell(p, c, r, e):
    q = (p - np.array(c)) @ rot(e); r = np.array(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
def sd_cap(p, a, b, r0, r1):
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * t), t

class Skin:
    """Blended volume: e = ellipsoid, c = tapered capsule, chain = curved limb, cut = carve, dab = paint only."""
    def __init__(s, tris=2400, res=0.024): s.v = []; s.cuts = []; s.dabs = []; s.tris = int(tris * .72); s.res = res
    def e(s, col, c, r, rt=(0, 0, 0), k=0.09): s.v.append(('e', col, c, r, rt, k)); return s
    def c(s, col, a, b, r0, r1=None, k=0.07, tip=None): s.v.append(('c', col, a, b, (r0, r0 if r1 is None else r1), k, tip)); return s
    def chain(s, col, pts, r0, r1, k=0.05, tip=None):
        n = len(pts) - 1
        for i in range(n): s.c(col, pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, k, tip if i == n - 1 else None)
        return s
    def cut(s, col, c, r, rt=(0, 0, 0), k=0.03): s.cuts.append((col, c, r, rt, k)); return s
    def smile(s, col, w, y, z, up=.07, back=.09):
        for q in (-1, 1): s.cut(col, (q * w, y + up, z - back), (.075, .04, .12), (0, 0, q * 38), .025)
        return s
    def dab(s, col, c, r, rt=(0, 0, 0), soft=0.25): s.dabs.append((col, c, r, rt, soft)); return s
    def field(s, p, color=False):
        D = None; ds = []; cs = []
        for v in s.v:
            if v[0] == 'e': d = sd_ell(p, v[2], v[3], v[4]); k = v[5]; col = np.tile(rgb(v[1]), (len(p), 1)) if color else None
            else:
                d, t = sd_cap(p, v[2], v[3], *v[4]); k = v[5]
                if color: col = np.tile(rgb(v[1]), (len(p), 1)); 
                if color and v[6] is not None: w = np.clip((t - 0.45) / 0.3, 0, 1)[:, None]; col = col * (1 - w) + rgb(v[6]) * w
            if D is None: D = d
            else: h = np.clip(0.5 + 0.5 * (D - d) / k, 0, 1); D = D * (1 - h) + d * h - k * h * (1 - h)
            if color: ds.append(d); cs.append(col)
        C = None
        if color:
            ds = np.array(ds); w = np.exp(-(ds - ds.min(0)) / 0.012); w /= w.sum(0); C = np.einsum('ij,ijk->jk', w, np.array(cs))
        for col, c, r, rt, k in s.cuts:
            d = -sd_ell(p, c, r, rt); h = np.clip(0.5 - 0.5 * (D - d) / k, 0, 1); D = D * (1 - h) + d * h + k * h * (1 - h)
            if color: w = (np.linalg.norm(((p - np.array(c)) @ rot(rt)) / np.array(r), axis=1) < 1.06)[:, None]; C = np.where(w, rgb(col), C)
        if color:
            for col, c, r, rt, soft in s.dabs:
                q = np.linalg.norm(((p - np.array(c)) @ rot(rt)) / np.array(r), axis=1); w = np.clip((1 + soft / 2 - q) / soft, 0, 1)[:, None]; C = C * (1 - w) + rgb(col) * w
        return (D, C) if color else D
    def mesh(s):
        lo, hi = np.full(3, 9.), np.full(3, -9.)
        for v in s.v:
            P = [np.array(v[2]) - max(v[3]), np.array(v[2]) + max(v[3])] if v[0] == 'e' else [np.minimum(v[2], v[3]) - max(v[4]), np.maximum(v[2], v[3]) + max(v[4])]
            lo = np.minimum(lo, P[0]); hi = np.maximum(hi, P[1])
        h = s.res; lo -= h * 3; n = np.ceil((hi + h * 3 - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); F = np.concatenate([s.field(G[i:i + 60000]) for i in range(0, len(G), 60000)]).reshape(n)
        # naive surface nets
        S = F < 0; m = tuple(x - 1 for x in n); cnt = np.zeros(m, int); acc = np.zeros(m + (3,)); cs = lambda A, o: A[o[0]:o[0] + m[0], o[1]:o[1] + m[1], o[2]:o[2] + m[2]]
        for d in range(3):
            for a in (0, 1):
                for b in (0, 1):
                    o = [a, b]; o.insert(d, 0); o2 = list(o); o2[d] = 1; f0, f1 = cs(F, o), cs(F, o2); x = (f0 < 0) != (f1 < 0); t = np.where(x, f0 / np.where(x, f0 - f1, 1), 0); q = np.zeros(m + (3,)); q[...] = o; q[..., d] = t; acc += q * x[..., None]; cnt += x
        act = cnt > 0; idx = np.full(m, -1); idx[act] = np.arange(act.sum()); I = np.argwhere(act); V = lo + h * (I + acc[act] / cnt[act][:, None]); faces = []
        for d in range(3):
            u, w = (d + 1) % 3, (d + 2) % 3; A = np.moveaxis(S, d, 0); x = np.moveaxis(A[:-1] != A[1:], 0, d); ins = np.moveaxis(A[:-1], 0, d)
            for g in np.argwhere(x):
                if g[u] == 0 or g[w] == 0 or g[u] >= m[u] or g[w] >= m[w]: continue
                a = g.copy(); b = g.copy(); b[u] -= 1; c = b.copy(); c[w] -= 1; e = g.copy(); e[w] -= 1; f = [idx[tuple(q)] for q in (a, b, c, e)]; faces.append(f if ins[tuple(g)] else f[::-1])
        me = bpy.data.meshes.new('s'); me.from_pydata(V.tolist(), [], faces); ob = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(ob); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, s.tris / (len(faces) * 2)); md.use_collapse_triangulate = True
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); V = np.array([v.co[:] for v in ev.vertices]); T = np.array([t.vertices[:] for t in ev.loop_triangles]); bpy.data.objects.remove(ob)
        grad = lambda P: np.stack([s.field(P + e) - s.field(P - e) for e in np.eye(3) * 0.006], 1)
        for _ in range(2): g = grad(V) / 0.012; V = V - np.clip(s.field(V), -.01, .01)[:, None] * g / np.maximum((g * g).sum(1), .3)[:, None]
        N = grad(V); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; return V, N, s.field(V, True)[1], T

class Model:
    def __init__(s): s.P = []
    def put(s, V, N, C, T): s.P.append((np.array(V, float), np.array(N, float), np.array(C, float), np.array(T, int))); return s
    def skin(s, k): return s.put(*k.mesh())
    def ball(s, col, c, r, rt=(0, 0, 0), n=1.0, U=9, W=6):
        """Superquadric: n=1 is a ball, small n is a rounded block."""
        r = np.array([r] * 3 if np.isscalar(r) else r, float); f = lambda x: np.sign(x) * np.abs(x) ** n; V = []; T = []
        for j in range(W + 1):
            a = math.pi * j / W
            for i in range(U): b = 2 * math.pi * i / U; V.append([f(math.sin(a)) * f(math.cos(b)), f(math.cos(a)), f(math.sin(a)) * f(math.sin(b))])
        for j in range(W):
            for i in range(U):
                a, b, c2, d = j * U + i, j * U + (i + 1) % U, (j + 1) * U + i, (j + 1) * U + (i + 1) % U
                if j: T.append([a, b, c2])
                if j < W - 1: T.append([b, d, c2])
        V = np.array(V); e = 2 / n; N = np.sign(V) * np.abs(V) ** min(e - 1, 5) / r; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; R = rot(rt); return s.put((V * r) @ R.T + np.array(c), N @ R.T, np.tile(rgb(col), (len(V), 1)), T)
    def tube(s, col, pts, r0, r1=None, seg=14, U=5, closed=False):
        seg = max(3, round(seg * .7))
        pts = np.array(pts, float); n = len(pts); r1 = r0 if r1 is None else r1; P = []
        for i in range(seg + (0 if closed else 1)):
            t = i / seg * (n if closed else n - 1); k = min(int(t), n - 1 if closed else n - 2); f = t - k; g = (lambda j: pts[j % n]) if closed else (lambda j: pts[min(max(j, 0), n - 1)]); a, b, c, d = g(k - 1), g(k), g(k + 1), g(k + 2); P.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
        P = np.array(P); m = len(P); V = []; N = []; T = []; nrm = None
        for i in range(m):
            t = P[(i + 1) % m] - P[i - 1] if closed else P[min(i + 1, m - 1)] - P[max(i - 1, 0)]; t = t / np.linalg.norm(t); nrm = np.cross(t, [0.31, 0.9, 0.2]) if nrm is None else nrm; nrm = nrm - t * (nrm @ t); nrm /= np.linalg.norm(nrm); b = np.cross(t, nrm); r = r0 + (r1 - r0) * i / max(1, m - 1)
            for j in range(U): a = 2 * math.pi * j / U; q = nrm * math.cos(a) + b * math.sin(a); V.append(P[i] + q * r); N.append(q)
        for i in range(m if closed else m - 1):
            for j in range(U): a, b, c, d = i * U + j, i * U + (j + 1) % U, ((i + 1) % m) * U + j, ((i + 1) % m) * U + (j + 1) % U; T += [[a, b, c], [b, d, c]]
        s.put(V, N, np.tile(rgb(col), (len(V), 1)), T)
        if not closed: s.ball(col, P[0], r0 * 1.0, U=5, W=3); s.ball(col, P[-1], max(r1, .004), U=5, W=3)
        return s
    def out(s, floor=None):
        V, N, C, T, o = [], [], [], [], 0
        for v, n, c, t in s.P: V.append(v); N.append(n); C.append(c); T.append(t + o); o += len(v)
        V, N, C, T = map(np.concatenate, (V, N, C, T)); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); f = np.einsum('ij,ij->i', fn, N[T].sum(1)) < 0; T[f] = T[f][:, ::-1]
        bvh = BVHTree.FromPolygons([Vector(v) for v in V], T.tolist()); rs = np.random.RandomState(4); D = rs.normal(size=(26, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; ao = np.zeros(len(V))
        for i in range(len(V)):
            hit = tot = 0; p = Vector(V[i] + N[i] * 0.012)
            for d in D:
                q = d if d @ N[i] > 0 else -d; tot += 1; h = bvh.ray_cast(p, Vector(q), 0.4)
                if h[0] is not None: hit += 1 - h[3] / 0.4 * 0.7
            ao[i] = 1 - 0.72 * hit / tot
        k = ao * (0.86 + 0.16 * N[:, 1]); C = np.clip(C ** 2.2 * np.stack([k ** 0.9, k, k ** 0.93], 1), 0, 1) ** (1 / 2.2)
        b = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); return dict(p=b(np.round(V * 8000), '<i2'), n=b(np.round(N * 127), 'i1'), c=b(np.round(C * 255), 'u1'), i=b(T.ravel(), '<u2'), t=len(T))

INK, WHITE, TEETH = 0x17121c, 0xfdfdf8, 0xfff8df
def eyes(m, x, y, z, r, iris, look=(0, -.02), yaw=14, tall=1.12, pr=.5):
    for s in (-1, 1):
        c = np.array([s * x, y, z]); m.ball(WHITE, c, (r, r * tall, r * .86), U=12, W=8); R = rot((0, s * yaw - s * 5, 0)); at = lambda u, v, d: c + R @ np.array([u, v, 0]) + R @ np.array([0, 0, math.sqrt(max(.05, 1 - (u / r) ** 2 - (v / r / tall) ** 2)) * r * .86 + d]); u, v = look[0] - s * r * .12, look[1]
        m.ball(iris, at(u, v, -.012), (r * .58, r * .62, .03), (0, s * yaw * .6, 0), U=10, W=4); m.ball(INK, at(u, v, .006), (r * .33, r * .38, .025), (0, s * yaw * .6, 0), U=8, W=4); m.ball(WHITE, at(u + r * .2, v + r * .26, .02), (r * .15, r * .17, .02), U=6, W=3)
def brows(m, col, x, y, z, w, tilt, r=.045, back=.09):
    for s in (-1, 1): m.tube(col, [[s * (x - w), y - tilt * w, z + .02], [s * x, y + .04, z + .02], [s * (x + w), y + tilt * w, z - back]], r, r * .55, 9)
def teeth(m, xs, y, z, w, h, bend=.8, col=TEETH, rt=0):
    for x in xs: m.ball(col, (x, y, z - bend * x * x), (w, h, .035), (rt, math.degrees(math.atan(2 * bend * x)), 0), .45, 8, 5)

def shoky():   # hedgehog: swept quills, fat snout, two proud front teeth
    q, f, l = 0x5a3b2e, 0xe9b27c, 0xf8dcae; k = Skin(2600); k.e(q, (0, .52, -.12), (.47, .47, .42)).e(f, (0, .46, .12), (.43, .38, .33)).e(l, (0, .34, .42), (.23, .17, .26), k=.13).e(l, (0, .15, .26), (.24, .11, .22), k=.1)
    for s in (-1, 1): k.e(l, (s * .25, .28, .3), (.17, .14, .15), k=.1).e(f, (s * .44, .72, .1), (.15, .16, .07), (0, s * 30, s * -20), .04).dab(0xc97a5a, (s * .45, .72, .16), (.09, .1, .08)).dab(0xf28d6e, (s * .33, .3, .38), (.1, .07, .12), soft=.8).e(f, (s * .17, .8, .26), (.17, .075, .13), (0, 0, s * 14), .05)
    k.cut(0x641a26, (0, .2, .5), (.19, .06, .2), (-6, 0, 0)).smile(0x641a26, .2, .2, .5); m = Model().skin(k); h = Skin(1500, .03)
    for row, (el, n, L) in enumerate(((78, 3, .5), (52, 6, .55), (24, 7, .55), (-6, 6, .5), (-30, 5, .4))):
        for i in range(n):
            a = math.radians(180 + (i - (n - 1) / 2) * (190 / n)); e = math.radians(el); d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]); o = np.array([0, .52, -.1]) + d * .36; t = o + (d + np.array([0, .22, -.45])) * L; h.c(q, o, t, .125, .02, .03, 0xe8c48a)
    m.skin(h); m.ball(INK, (0, .45, .69), (.105, .08, .075)).ball(WHITE, (-.03, .485, .745), (.03, .015, .012), U=7, W=4); eyes(m, .165, .6, .33, .165, 0x2c9c57); brows(m, 0x3a231b, .19, .85, .4, .12, .35, .05); teeth(m, (-.052, .052), .19, .6, .05, .07); return m, dict(suit=0x2167c4, trim=0xffc93c, glove=0xfff3d8, hat=(.98, -.05, 1))
def barrad():  # camel: heavy eyelids, long droopy muzzle, tasselled bridle
    a, l, d = 0xd99a52, 0xf2c98c, 0x7d4a28; k = Skin(2800); k.c(a, (0, -.1, -.16), (0, .55, -.12), .24, .2).e(a, (0, .68, -.02), (.33, .32, .35)).e(a, (0, .56, .28), (.24, .22, .36), (14, 0, 0), .12).e(l, (0, .46, .62), (.27, .18, .2), k=.12).e(l, (0, .22, .5), (.2, .1, .26), (-8, 0, 0), .07)
    for s in (-1, 1): k.e(l, (s * .15, .42, .68), (.14, .15, .13), k=.06).e(a, (s * .36, .93, -.14), (.075, .17, .06), (0, 0, s * -38), .04).dab(0xb5673f, (s * .37, .94, -.09), (.04, .11, .05), (0, 0, s * -38)).e(a, (s * .19, .86, .2), (.185, .13, .16), (0, 0, s * -10), .04).cut(0x5b2c1c, (s * .11, .55, .8), (.05, .028, .06), (0, 0, s * 35), .02)
    for x, y, z, r in ((0, 1.03, .02, .15), (.12, 1.0, -.12, .15), (-.13, 1.0, -.1, .14), (0, .98, -.28, .17), (.02, 1.13, -.05, .09)): k.e(d, (x, y, z), (r, r, r), k=.04)
    k.cut(0x541822, (0, .3, .66), (.23, .04, .22), (-4, 0, 0)); m = Model().skin(k); eyes(m, .185, .77, .22, .155, 0x8a5426, (0, -.05)); brows(m, d, .21, 1.0, .33, .1, -.12, .035)
    for s in (-1, 1):
        for i in range(3): m.tube(INK, [[s * (.23 + .04 * i), .8, .36 - .02 * i], [s * (.29 + .05 * i), .84, .41 - .03 * i]], .014, .004, 4, 5)
        m.tube(0xd7263d, [[s * .27, .5, .42], [s * .34, .62, .2], [s * .33, .74, -.06]], .028, seg=9); m.ball(0xffc93c, (s * .35, .58, .14), .065); [m.tube(c, [[s * .36, .54, .14 + o], [s * .39, .4, .15 + o * 1.8]], .022, .03, 4, 5) for c, o in ((0xd7263d, -.03), (0x18a7b5, .0), (0xffc93c, .03))]
    m.tube(0xd7263d, [[.27, .5, .42], [.17, .68, .44], [-.17, .68, .44], [-.27, .5, .42]], .028, seg=12); teeth(m, (-.09, 0, .09), .3, .72, .045, .05, 1.2); return m, dict(suit=0x18a7b5, trim=0xfff0d0, glove=0xf2c98c, hat=(1.03, -.1, .85))
def goora():   # scarab: glossy shell, curled horn, smug face
    v, t, g = 0x6f2fb8, 0x35c9a6, 0xf0b91f; k = Skin(2400); k.e(v, (0, .58, -.18), (.55, .54, .46)).e(t, (0, .42, .14), (.42, .38, .34), k=.03).e(0x7fe8c8, (0, .24, .34), (.27, .16, .17), k=.1)
    for s in (-1, 1): k.e(t, (s * .19, .71, .32), (.19, .1, .13), (0, 0, s * 22), .05).e(0x9a5be0, (s * .27, .88, -.2), (.13, .1, .2), k=.05).dab(0xff9fb8, (s * .3, .3, .42), (.09, .07, .1), soft=.8).c(0x1f8f78, (s * .28, .14, .32), (s * .13, .07, .5), .07, .025, .03)
    k.dab(0x4a1c85, (0, .9, -.3), (.025, .5, .6)).cut(0x4c1230, (0, .23, .52), (.18, .07, .16), (0, 0, -7)).smile(0x4c1230, .19, .23, .5); m = Model().skin(k); m.tube(g, [[-.4, .5, .22], [-.36, .78, .18], [0, .92, .22], [.36, .78, .18], [.4, .5, .22]], .045, seg=18); m.tube(g, [[0, .84, .28], [0, 1.02, .48], [0, 1.22, .5], [0, 1.34, .38]], .095, .015, 12, 8)
    for s in (-1, 1): m.tube(0x4a1c85, [[s * .22, 1.0, .05], [s * .4, 1.28, .12], [s * .66, 1.3, .28]], .03, .02, 9); m.ball(0xffe27a, (s * .68, 1.3, .3), .075)
    eyes(m, .18, .56, .34, .16, 0xe2452f, (0, -.02)); brows(m, 0x15705c, .2, .79, .45, .13, .5, .04); teeth(m, (-.1, -.033, .033, .1), .265, .52, .034, .04, 1.5); return m, dict(suit=0x4a1c85, trim=0xf0b91f, glove=0xe9fff6, hat=(1.02, -.12, 1.05))
def eshta():   # hippo diva: huge muzzle, violet eyelids, pearls
    p, l, d = 0xd9628f, 0xf394b4, 0x9c2f5e; k = Skin(2700); k.e(p, (0, .62, -.08), (.45, .43, .4)).e(l, (0, .42, .34), (.42, .27, .33), k=.12).e(l, (0, .14, .3), (.33, .12, .28), k=.07)
    for s in (-1, 1): k.e(l, (s * .22, .45, .54), (.24, .2, .18), k=.07).e(p, (s * .37, 1.0, -.12), (.13, .15, .08), (0, 0, s * -22), .04).dab(0xffc4d6, (s * .37, 1.01, -.05), (.075, .09, .08)).e(0x8a55d6, (s * .19, .9, .24), (.18, .1, .13), (0, 0, s * -8), .03).cut(0x7a2048, (s * .15, .6, .67), (.055, .035, .06), (0, 0, s * 25), .025).dab(0xff6f91, (s * .38, .4, .4), (.13, .1, .16), soft=.9)
    k.cut(0x5f1430, (0, .22, .56), (.32, .055, .24)).smile(0x5f1430, .34, .22, .5); m = Model().skin(k); eyes(m, .185, .8, .25, .155, 0x3a8f6d, (0, 0)); brows(m, d, .2, 1.04, .33, .1, -.25, .03)
    for s in (-1, 1):
        for i in range(3): m.tube(INK, [[s * (.25 + .035 * i), .88 - .02 * i, .36 - .02 * i], [s * (.33 + .055 * i), .97 - .05 * i, .4 - .02 * i]], .016, .004, 4, 5)
        m.ball(TEETH, (s * .2, .2, .7), (.055, .085, .05), n=.7); m.ball(0xffc93c, (.2 + s * .13, 1.13, .02), (.14, .11, .07), (0, 0, s * 25)); m.ball(TEETH, (s * .42, .82, -.02), .045)
    m.ball(0xd7263d, (.2, 1.13, .07), .06); teeth(m, (-.06, .06), .25, .74, .04, .04)
    for i in range(11): a = (i - 5) * .32; m.ball(0xfff6ea, (math.sin(a) * .34, -.02 - .05 * math.cos(a), math.cos(a) * .27 + .02), .05, U=8, W=6)
    return m, dict(suit=0x6b3fc4, trim=0xc9f2ff, glove=0xfff6ea, hat=(1.02, -.05, .95))
def tamnya():  # octopus: one fused body with curling arms, manic grin
    o, l = 0xf0662f, 0xffa877; k = Skin(3000); k.e(o, (0, .84, -.1), (.5, .52, .48), (-14, 0, 0)).e(o, (0, .42, .06), (.42, .34, .38), k=.12).e(l, (0, .33, .3), (.3, .19, .18), k=.1)
    for s in (-1, 1): k.e(o, (s * .2, .83, .3), (.2, .1, .13), (0, 0, s * -14), .05)
    for i in range(8):
        a = i * math.pi / 4 + .39; x, z = math.sin(a), math.cos(a); y = .04 * (i % 2); k.chain(o, [(x * .28, .2, z * .28), (x * .5, .02 + y, z * .46), (x * .7, .02 + y, z * .62), (x * .82, .16 + y, z * .72), (x * .76, .29 + y, z * .67), (x * .65, .26 + y, z * .58)], .12, .045, .05, l)
    for c, r in (((.3, 1.14, .24), .1), ((-.2, 1.26, .16), .08), ((.06, 1.33, .02), .07), ((-.44, .95, .12), .09), ((.47, .86, .04), .08), ((-.34, 1.16, -.2), .11), ((.2, 1.2, -.35), .12)): k.dab(0xc9401a, c, (r, r, r), soft=.35)
    k.cut(0x5a1020, (0, .34, .5), (.24, .11, .2), (0, 0, 5), .04).smile(0x5a1020, .25, .36, .47); m = Model().skin(k); eyes(m, .2, .67, .33, .195, 0x14a39a, (0, 0), tall=1.18, pr=.4); brows(m, 0x9c2f10, .23, 1.0, .42, .13, -.45, .042); teeth(m, (-.15, -.075, 0, .075, .15), .405, .5, .037, .043, 1.4); m.ball(0xf27a8a, (.02, .27, .44), (.12, .045, .1)); return m, dict(suit=0x1d7f96, trim=0x25d0c8, glove=l, hat=(1.24, -.2, .85))
def booma():   # owl pilot: ruffled cheeks, leather cap, permanent scowl
    b, l, d = 0x8a5733, 0xf5d79a, 0x4e2d1a; k = Skin(2700); k.e(b, (0, .54, -.04), (.49, .48, .44)).e(b, (0, .22, .1), (.38, .2, .3), k=.12)
    for s in (-1, 1):
        k.e(l, (s * .2, .55, .24), (.28, .3, .19), k=.03).e(b, (s * .23, .8, .32), (.25, .09, .15), (0, 0, s * 24), .03)
        for i, (y, L) in enumerate(((.66, .2), (.5, .24), (.34, .22), (.2, .16))): k.c(l, (s * .36, y, .16), (s * (.44 + L * .7), y - .08, -.02), .1, .02, .03, 0xc98f4e)
        k.chain(d, [(s * .3, .88, .06), (s * .42, 1.1, -.04), (s * .56, 1.32, -.16)], .12, .015, .03)
    for y, n in ((.17, 5), (.07, 4)):
        for i in range(n): k.e(l if (i + n) % 2 else 0xd9a860, ((i - (n - 1) / 2) * .13, y, .36 - abs(i - (n - 1) / 2) * .03), (.075, .09, .05), k=.02)
    c = Skin(900, .03); c.e(0x3f2415, (0, .64, -.1), (.51, .47, .47)).cut(0x3f2415, (0, .36, .32), (.62, .42, .42), k=.03); m = Model().skin(k).skin(c); k2 = Skin(320, .024); k2.chain(0xffa21f, [(0, .56, .42), (0, .5, .6), (0, .36, .64)], .1, .015, .03, 0xc96a10); m.skin(k2); eyes(m, .2, .6, .38, .175, 0xffa21f, (0, -.03)); brows(m, d, .23, .83, .5, .17, .55, .055)
    m.tube(0x23160e, [[-.5, .82, -.05], [-.3, 1.0, .3], [.3, 1.0, .3], [.5, .82, -.05]], .05, seg=14)
    for s in (-1, 1): m.tube(0xd8b04a, [[s * .18 + .16 * math.cos(t), 1.02 + .14 * math.sin(t), .37 - .07 * math.sin(t)] for t in np.linspace(0, 2 * math.pi, 9)[:-1]], .035, seg=16, closed=True); m.ball(0x59c8f0, (s * .18, 1.02, .355), (.145, .125, .05), (-25, 0, 0)); m.ball(WHITE, (s * .18 - .05, 1.07, .39), (.04, .025, .02), U=7, W=4)
    return m, dict(suit=0x5a3520, trim=0xf5d79a, glove=d, scarf=0xd7263d, hat=(1.1, -.18, .9))
def sakhr():   # buffalo bruiser: sweeping horns, nose ring, underbite
    b, l, h = 0x4d4660, 0x8f86a3, 0xf2e2bb; k = Skin(2700); k.e(b, (0, .58, -.06), (.47, .42, .42)).e(b, (0, .42, .28), (.34, .26, .3), k=.12).e(l, (0, .34, .5), (.34, .2, .19), k=.08).e(b, (0, .1, .26), (.36, .14, .28), k=.08).e(l, (0, .08, .46), (.24, .09, .13), k=.05).e(b, (0, -.02, -.1), (.42, .2, .34), k=.12)
    for s in (-1, 1): k.e(b, (s * .22, .77, .3), (.24, .1, .15), (0, 0, s * 20), .04).e(b, (s * .55, .56, -.1), (.2, .1, .06), (0, s * 20, s * -18), .04).dab(0xc98aa0, (s * .57, .56, -.05), (.12, .05, .06), (0, 0, s * -18)).cut(0x1d1722, (s * .15, .4, .67), (.065, .045, .06), (0, 0, s * -20), .025)
    for x, y, z, r in ((0, .99, .08, .15), (.1, 1.0, -.08, .16), (-.12, .98, -.06, .15), (.02, .9, .24, .13), (-.02, .95, -.26, .18)): k.e(0x211a2a, (x, y, z), (r, r * .9, r), k=.04)
    k.cut(0x3d0f1c, (0, .2, .54), (.27, .035, .2)); m = Model().skin(k); q = Skin(1100, .028)
    for s in (-1, 1): q.chain(h, [(s * .3, .84, -.08), (s * .6, .86, -.12), (s * .84, 1.0, -.1), (s * .92, 1.24, -.02), (s * .8, 1.44, .04)], .15, .025, .04, 0x3b3040); q.e(0x9a8a6a, (s * .33, .84, -.08), (.06, .165, .165), k=.02)
    m.skin(q); eyes(m, .2, .64, .32, .135, 0xe8541e, (0, 0)); brows(m, 0x211a2a, .22, .84, .44, .16, .6, .06); m.tube(0xffc93c, [[.1 * math.cos(t), .27 + .1 * math.sin(t), .72] for t in np.linspace(0, 2 * math.pi, 9)[:-1]], .026, seg=14, closed=True); teeth(m, (-.17, .17), .23, .62, .045, .085, .5); teeth(m, (-.06, .06), .19, .62, .045, .04); return m, dict(suit=0xc22a2f, trim=0xe9e2d2, glove=0x2b2535, big=1.2, hat=(1.0, -.05, .85))
def lamba():   # grandma racer: huge glasses, headscarf, one tooth left
    f, sc = 0xe8a77a, 0xd22f55; k = Skin(2500); k.e(f, (0, .5, .02), (.38, .43, .37)).e(f, (0, .2, .18), (.25, .15, .22), k=.1).e(0xe8895f, (0, .44, .46), (.12, .11, .14), k=.06)
    for s in (-1, 1): k.e(f, (s * .22, .34, .26), (.17, .14, .14), k=.08).dab(0xf0705a, (s * .24, .35, .4), (.12, .09, .12), soft=.9).e(f, (s * .18, .71, .3), (.15, .06, .08), (0, 0, s * -10), .04).dab(0xb9744f, (s * .3, .52, .3), (.09, .015, .1), (0, 0, s * 25), .6)
    k.cut(0x5a1420, (0, .22, .42), (.17, .075, .16), (0, 0, 4)).smile(0x5a1420, .18, .22, .42, .06, .05); m = Model().skin(k); c = Skin(1900, .028); c.e(sc, (0, .58, -.08), (.51, .54, .49)).e(sc, (0, .1, .04), (.38, .2, .3), k=.12).e(sc, (0, -.03, .32), (.1, .09, .08), k=.03).c(sc, (.02, -.04, .34), (.2, -.24, .4), .07, .11, .03).c(sc, (-.02, -.04, .34), (-.18, -.26, .4), .07, .1, .03).cut(sc, (0, .47, .46), (.37, .42, .5), k=.05)
    r = np.random.RandomState(3)
    for i in range(34): a, e = r.uniform(0, 6.28), r.uniform(-.2, 1.4); d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]); c.dab(0xffd23f, (d[0] * .51, .58 + d[1] * .54, -.08 + d[2] * .49), (.055, .055, .055), soft=.3)
    m.skin(c); m.tube(0xd9d6e0, [[-.3, .82, .28], [-.1, .9, .38], [.12, .88, .39], [.3, .8, .28]], .06, .03, 10); eyes(m, .165, .56, .3, .125, 0x4a7a3a, (0, 0)); brows(m, 0xcfcbd8, .19, .8, .42, .1, .2, .032)
    for s in (-1, 1): m.tube(0x18a7b5, [[s * .19 + .175 * math.cos(t), .56 + .165 * math.sin(t), .45 - .05 * abs(math.cos(t) * s + .5)] for t in np.linspace(0, 2 * math.pi, 11)[:-1]], .032, seg=20, closed=True); m.tube(0x18a7b5, [[s * .36, .58, .4], [s * .42, .6, .1]], .025, seg=4)
    m.tube(0x18a7b5, [[-.03, .6, .47], [0, .62, .5], [.03, .6, .47]], .026, seg=5); teeth(m, (.055,), .262, .5, .05, .05); return m, dict(suit=0x2f9e6e, trim=0x7df0b4, glove=0xfff6ea, hat=(1.1, -.12, .95))

def bunduq():  # barred bandicoot: long whiskered snout, tall ears with a nick, dark bars, teal headband
    f, l, d = 0xb99a74, 0xf4e6c6, 0x5a4433; k = Skin(2700); k.e(f, (0, .54, -.06), (.41, .4, .39)).c(f, (0, .44, .2), (0, .33, .66), .27, .1, .1).c(l, (0, .32, .18), (0, .26, .6), .2, .075, .06).e(l, (0, .17, .2), (.24, .12, .2), k=.08)
    for s in (-1, 1):
        k.e(l, (s * .2, .36, .22), (.16, .15, .16), k=.08).e(f, (s * .18, .8, .24), (.17, .07, .12), (0, 0, s * 16), .05).e(f, (s * .24, 1.08, -.1), (.125, .32, .06), (-8, s * 18, s * -14), .05).dab(0xe59a8c, (s * .245, 1.08, -.03), (.075, .23, .06), (-8, s * 18, s * -14)).dab(0xf0a48a, (s * .27, .32, .3), (.1, .07, .1), soft=.9)
        for i in range(3): k.dab(d, (s * (.33 + .02 * i), .74 - .17 * i, -.08), (.16, .035, .2), (0, 0, s * (28 - 14 * i)), .35)
    k.cut(l, (.34, 1.24, -.1), (.06, .05, .1)).dab(d, (0, .86, .12), (.05, .2, .14), soft=.4).cut(0x641a26, (0, .2, .4), (.15, .055, .2), (-10, 0, 0)).smile(0x641a26, .16, .2, .4); m = Model().skin(k)
    m.ball(0xd9607c, (0, .36, .765), (.085, .07, .06)); m.ball(WHITE, (-.025, .39, .81), (.02, .014, .01), U=6, W=3); eyes(m, .165, .62, .24, .15, 0x7a4a1e, (0, 0), tall=1.2, pr=.42); brows(m, d, .19, .86, .36, .11, .34, .04); teeth(m, (-.038, .038), .215, .57, .036, .055, .3)
    for s in (-1, 1):
        for i in range(3): m.tube(INK, [[s * .09, .34 - .03 * i, .62], [s * .32, .4 - .08 * i, .62], [s * .48, .4 - .12 * i, .54]], .011, .004, 5, 4)
    m.tube(0x12a594, [[.43 * math.sin(a), .8 + .07 * math.cos(a), -.05 + .41 * math.cos(a)] for a in np.linspace(0, 6.283, 13)[:-1]], .055, seg=22, U=6, closed=True)
    for q in (((0, .74, -.45), (.12, .7, -.68), (.1, .56, -.9)), ((0, .74, -.45), (-.1, .66, -.62), (-.16, .46, -.76))): m.tube(0x12a594, [list(p) for p in q], .055, .075, 7)
    return m, dict(suit=0x6b7f2a, trim=0xffe14d, glove=f, scarf=0x12a594, hat=(.98, -.05, .85))

def lafloof():   # mummy: wrapped head, one glowing eye bigger than the other, striped royal headcloth
    w, d, b, g = 0xeee1c4, 0xb59c72, 0x1f56b8, 0xffc93c; k = Skin(2700); k.e(w, (0, .5, .04), (.37, .43, .37)).e(w, (0, .2, .16), (.27, .15, .24), k=.1).e(w, (0, .42, .4), (.09, .1, .09), k=.05)
    for s in (-1, 1): k.e(w, (s * .21, .32, .27), (.16, .13, .14), k=.08)
    for y, a, z in ((.86, 14, 0), (.75, -9, 0), (.35, 12, 4), (.24, -13, 0), (.14, 7, 0), (.45, -16, -3)): k.dab(d, (0, y, .05), (.7, .016, .7), (z, 0, a), .5)
    k.cut(0x24172e, (0, .585, .4), (.3, .125, .17), (0, 0, -4), .025).cut(0x3a1626, (.02, .2, .42), (.17, .055, .16), (0, 0, 7)).smile(0x3a1626, .17, .21, .41, .06, .05); m = Model().skin(k)
    for s, r in ((-1, .125), (1, .155)): m.ball(0x43f0c0, (s * .15, .59, .315), (r, r * 1.05, .1), U=12, W=8).ball(0xe9fff2, (s * .15, .59, .375), (r * .62, r * .66, .06), U=10, W=6).ball(INK, (s * .14, .58, .428), (.045, .055, .02), U=8, W=4)
    teeth(m, (-.05, .075), .235, .5, .038, .045)
    for y, t in ((.84, .07), (.755, -.05), (.44, .05), (.36, -.06)):   # overlapping turns of linen
        q = .372 * math.sqrt(1 - ((y - .5) / .43) ** 2)
        for a0, a1 in (((-1.5, 1.5),) if y > .7 else ((-1.6, -.62), (.62, 1.6))): m.tube(0xd8c69e, [[q * math.sin(a), y + t * a, .04 + q * math.cos(a)] for a in np.linspace(a0, a1, 7)], .02, seg=14, U=5)
    # pleated headcloth: every pleat is its own band, so the stripes stay perfectly crisp
    L = 13; top, bot = 1.1, .02
    for j in range(L):
        V, N, T = [], [], []; A = 22
        for u in range(4):
            y = top + (bot - top) * (j + u / 3) / L; up = max(0, (y - .6) / .5); fl = max(0, .6 - y); rx = .485 * math.sqrt(max(0, 1 - up * up)) + fl * .3 - max(0, fl - .36) * .7; rz = .45 * math.sqrt(max(0, 1 - up * up)) + fl * .06; o = min(1, max(0, (.95 - y) / .16)); o = o * o * (3 - 2 * o) * (.98 - fl * .25); bump = 1 + .035 * math.sin(math.pi * u / 3)
            for i in range(A + 1): a = o + (2 * math.pi - 2 * o) * i / A; V.append([rx * bump * math.sin(a), y, -.05 + rz * bump * math.cos(a)]); n = np.array([math.sin(a), up * 1.2 + .5 * math.cos(math.pi * u / 3), math.cos(a)]); N.append(n / np.linalg.norm(n))
        for u in range(3):
            for i in range(A): p = u * (A + 1) + i; T += [[p, p + 1, p + A + 1], [p + 1, p + A + 2, p + A + 1]]
        m.put(V, N, np.tile(rgb(g if j % 2 else b), (len(V), 1)), T)
    for s in (-1, 1):
        for i in range(5): m.ball(g if i % 2 else b, (s * (.37 - i * .012), .1 - i * .062, .24 + i * .03), (.115 - i * .008, .042, .07), n=.7, U=12, W=6)
    m.tube(g, [[-.4, .74, .2], [-.27, .87, .33], [0, .92, .385], [.27, .87, .33], [.4, .74, .2]], .05, seg=18); m.tube(g, [[0, .9, .38], [0, 1.03, .5], [0, 1.15, .43], [0, 1.21, .5]], .045, .03, 9, 6); m.ball(0xe23b3b, (0, 1.215, .53), (.05, .045, .06), U=7, W=5)
    for q, z in (((.1, .16, .36), .0), ((-.22, .1, .3), .1)): m.tube(w, [[q[0], q[1], q[2]], [q[0] * 1.6, q[1] - .1, q[2] + .1], [q[0] * 2.2 + z, q[1] - .24, q[2] + .04]], .035, .02, 7, 5)
    m.tube(w, [[.1, .3, -.42], [.02, .22, -.66], [.16, .3, -.88], [.05, .2, -1.08]], .055, .03, 10, 5); return m, dict(suit=w, trim=g, glove=0xeee1c4, hat=(1.08, -.1, 1.02))
def fanka():   # fennec: ears bigger than the rest of the head, tiny snout, headphones
    f, l, d = 0xf0c17e, 0xfff0d6, 0xa8683a; k = Skin(3000); k.e(f, (0, .5, -.02), (.4, .37, .37)).e(l, (0, .36, .2), (.3, .2, .24), k=.1).c(l, (0, .38, .3), (0, .33, .56), .13, .065, .08).e(l, (0, .17, .18), (.2, .1, .18), k=.08)
    for s in (-1, 1):
        k.e(l, (s * .28, .34, .12), (.19, .16, .18), (0, 0, s * 14), .08).c(l, (s * .38, .32, .06), (s * .58, .24, -.02), .09, .015, .06).e(f, (s * .18, .74, .24), (.16, .06, .1), (0, 0, s * 14), .05)
        k.e(f, (s * .43, 1.08, -.1), (.215, .5, .075), (-8, s * 14, s * -31), .07).dab(0xffb0a8, (s * .435, 1.07, -.02), (.135, .38, .07), (-8, s * 14, s * -31), .4).dab(d, (s * .67, 1.48, -.1), (.13, .14, .14), (0, 0, s * -31), .6).dab(0xff9a8a, (s * .28, .36, .3), (.1, .07, .1), soft=.9)
    k.dab(0xffdca6, (0, .82, .22), (.07, .17, .14), soft=.6).cut(0x641a26, (0, .21, .36), (.12, .045, .16), (-8, 0, 0)).smile(0x641a26, .13, .21, .37, .05, .06); m = Model().skin(k)
    m.ball(INK, (0, .375, .625), (.062, .048, .045), U=9, W=6); m.ball(WHITE, (-.018, .395, .66), (.016, .011, .01), U=6, W=3); eyes(m, .175, .575, .235, .15, 0x7b3fd1, (0, -.01), tall=1.22); brows(m, d, .19, .83, .33, .09, .15, .03); teeth(m, (-.028, .028), .238, .44, .026, .03, .3)
    for s in (-1, 1):
        for i in range(3): m.tube(INK, [[s * (.26 + .03 * i), .68 - .03 * i, .32 - .02 * i], [s * (.35 + .045 * i), .76 - .05 * i, .34 - .03 * i]], .016, .004, 4, 5)
        m.ball(0x2b2140, (s * .4, .52, .0), (.09, .19, .19), n=.8, U=14, W=8); m.ball(0xff5fa2, (s * .47, .52, .0), (.045, .14, .14), n=.8, U=14, W=8); m.ball(WHITE, (s * .5, .52, .0), (.03, .06, .06), U=9, W=5)
    m.tube(0xff5fa2, [[-.43, .62, .0], [-.33, .88, .02], [0, 1.0, .03], [.33, .88, .02], [.43, .62, .0]], .05, seg=20); m.tube(0x2b2140, [[.4, .4, .1], [.36, .22, .36], [.2, .17, .5]], .018, seg=8); m.ball(0x2b2140, (.18, .17, .515), .038, U=8, W=5); return m, dict(suit=0x7b3fd1, trim=0xff5fa2, glove=l, scarf=0x2ed8c3, hat=(1.0, -.02, .72))
def zambalk():   # wind-up tin robot: riveted box head, odd lamps for eyes, key on top
    c, p, g, st = 0x4aa3df, 0xfff1d6, 0xe0a030, 0xaeb8c8; m = Model()
    m.ball(c, (0, .54, -.03), (.45, .4, .39), n=.42, U=24, W=14); m.ball(p, (0, .5, .325), (.36, .3, .06), n=.4, U=20, W=10); m.ball(0x3a78b0, (0, .1, -.02), (.29, .07, .27), n=.6, U=16, W=6); m.ball(st, (0, .04, 0), (.2, .08, .2), n=.7, U=14, W=6)
    for i in range(3): m.tube(st, [[.21 * math.cos(a), -.02 + i * .035, .21 * math.sin(a)] for a in np.linspace(0, 6.283, 9)[:-1]], .018, seg=16, U=4, closed=True)
    for s, r, y in ((-1, .155, .6), (1, .12, .615)):
        m.ball(g, (s * .165, y, .37), (r, r, .05), n=.85, U=18, W=8); m.ball(0x1d2b3f, (s * .165, y, .4), (r * .82, r * .82, .045), U=16, W=8); m.ball(0x7dfcff, (s * .165, y, .43), (r * .58, r * .58, .035), U=14, W=8); m.ball(INK, (s * .155, y - .005, .455), (r * .27, r * .33, .02), U=9, W=5); m.ball(WHITE, (s * .165 + .035, y + .04, .465), (.022, .022, .012), U=6, W=3)
        m.ball(st, (s * .47, .55, -.03), (.06, .13, .13), n=.7, U=14, W=8); m.ball(0xff5a3c, (s * .54, .55, -.03), (.05, .075, .075), n=.8, U=10, W=6); m.ball(0xff9a8a, (s * .28, .4, .38), (.055, .035, .02), U=8, W=4)
        for x, yy in ((.31, .75), (.31, .27)): m.ball(g, (s * x, yy, .385), .024, U=7, W=5)
    brows(m, 0x2a5f8f, .17, .8, .4, .1, .3, .032, .02); m.ball(0x1d2b3f, (0, .335, .38), (.2, .062, .03), n=.5, U=16, W=8)
    for i in range(6): m.ball(p, ((i - 2.5) * .062, .335, .405), (.022, .046, .018), n=.5, U=8, W=5)
    m.tube(st, [[-.2, .9, -.02], [-.24, 1.08, -.04], [-.2, 1.2, -.02]], .02, seg=6); m.ball(0xff4a3c, (-.2, 1.25, -.02), .068, U=11, W=8); m.ball(WHITE, (-.225, 1.275, .03), .018, U=6, W=3)
    m.ball(g, (.12, .95, -.06), (.075, .05, .075), n=.7, U=12, W=6); m.tube(g, [[.12, .95, -.06], [.12, 1.12, -.06]], .032, seg=3)
    for s in (-1, 1): m.tube(g, [[.12 + s * (.115 + .1 * math.cos(a)), 1.2 + .1 * math.sin(a), -.06] for a in np.linspace(0, 6.283, 9)[:-1]], .036, seg=16, U=6, closed=True)
    return m, dict(suit=0xe4682e, trim=p, glove=st, hat=(1.0, -.05, 1.02))

def body(o):
    S, T, G, B = o['suit'], o['trim'], o['glove'], o.get('big', 1); t = Skin(800, .03); t.e(S, (0, .1, 0), (.31 * B, .27, .27)).e(S, (0, .3, -.01), (.3 * B, .17, .21), k=.08).dab(T, (0, .2, .26), (.07 * B, .5, .2), soft=.12).dab(INK, (0, -.03, 0), (.6, .045, .6), soft=.2)
    for s in (-1, 1): t.e(T, (s * .27 * B, .36, 0), (.13, .08, .13), k=.03)
    t.e(T, (0, .43, 0), (.2 * B, .07, .18), k=.03); m = Model().skin(t); m.ball(0xffc93c, (0, -.03, .28), (.07, .055, .03), n=.5)
    if 'scarf' in o: m.tube(o['scarf'], [[.2 * math.cos(a), .45, .2 * math.sin(a)] for a in np.linspace(0, 6.283, 9)[:-1]], .075, seg=14, closed=True); m.tube(o['scarf'], [[-.08, .45, -.2], [-.25, .5, -.45], [-.18, .42, -.72], [-.3, .5, -.95]], .07, .1, 10)
    a = Skin(1100, .022)
    for s in (-1, 1):
        a.chain(S, [(s * .26 * B, .02, 0), (s * .43 * B, -.1, .16), (s * .27, -.01, .36)], .115 * B, .09, .06).c(T, (s * .29, -.02, .33), (s * .25, 0, .39), .105, .105, .015).e(G, (s * .2, .03, .47), (.1, .085, .1), k=.03).c(G, (s * .15, .09, .42), (s * .08, .12, .4), .042, .036, .02)
        for i in range(3): a.c(G, (s * (.21 - i * .015), .09 - i * .05, .5), (s * (.12 - i * .01), .07 - i * .05, .53), .042, .038, .015)
    ch = Skin(1000, .024)   # both fists in the air: used for wins and for spinning out
    for s in (-1, 1):
        ch.chain(S, [(s * .24 * B, -.02, 0), (s * .5 * B, .02, .06), (s * .66, .34, .12)], .115 * B, .09, .06).c(T, (s * .665, .36, .12), (s * .68, .42, .125), .105, .105, .015).e(G, (s * .69, .53, .13), (.105, .115, .1), k=.03).c(G, (s * .6, .5, .2), (s * .66, .58, .22), .04, .036, .02)
        for i in range(3): ch.c(G, (s * (.65 + i * .045), .57, .2), (s * (.65 + i * .045), .5, .22), .038, .036, .012)
    return m, Model().skin(a), Model().skin(ch)

if __name__ == '__main__':
    out = {}
    for f in (shoky, barrad, goora, eshta, tamnya, booma, sakhr, lamba, bunduq, lafloof, fanka, zambalk):
        h, o = f(); t, a, c = body(o); r = out[f.__name__] = dict(head=h.out(), torso=t.out(), arms=a.out(), cheer=c.out(), trim=o['trim'], hat=o['hat']); print('MODEL', f.__name__, r['head']['t'], r['torso']['t'], r['arms']['t'])
    open(os.path.join(ROOT, 'public', 'js', 'racers.js'), 'w').write('// Generated by tools/characters.py\nexport default ' + json.dumps(out, separators=(',', ':')) + ';\n'); print('DONE')
