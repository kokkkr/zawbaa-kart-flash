# Sculpts the pick-ups and weapons with the same tools as the racers and writes public/js/items.js
# Run: blender -b --factory-startup -P tools/items.py
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from characters import *
GOLD, CREAM = 0xffc02e, 0xfff3cf
def prism(m, col, pts, c, d, rt=(0, 0, 0)):
    """Flat shape with thickness, front face towards +z before rotation."""
    R = rot(rt); n = len(pts); f = np.array([[x, y, d] for x, y in pts]); V, N, T = [[0, 0, d]] + f.tolist(), [[0, 0, 1]] * (n + 1), [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    for i in range(n):
        a, b = f[i], f[(i + 1) % n]; q = np.array([b[1] - a[1], a[0] - b[0], 0]); q = q / np.linalg.norm(q); k = len(V); V += [a, b, [a[0], a[1], -d], [b[0], b[1], -d]]; N += [q] * 4; T += [[k, k + 2, k + 1], [k + 1, k + 2, k + 3]]
    return m.put(np.array(V, float) @ R.T + np.array(c), np.array(N, float) @ R.T, np.tile(rgb(col), (len(V), 1)), T)
star = lambda r, k=.76, n=8: [((r if i % 2 == 0 else r * k) * math.cos(i * math.pi / n), (r if i % 2 == 0 else r * k) * math.sin(i * math.pi / n)) for i in range(n * 2)]

def box():      # mystery chest: violet lacquer, brass corners, eight-point star with an Arabic question mark
    m = Model(); m.ball(0x5a2fd0, (0, 0, 0), .72, n=.3, U=12, W=8)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1): m.ball(GOLD, (x * .6, y * .6, z * .6), .2, n=.6, U=6, W=4)
    for a in range(4):
        R = rot((0, a * 90, 0)); at = lambda x, y, z: R @ np.array([x, y, z]); prism(m, GOLD, star(.5), at(0, 0, .7), .05, (0, a * 90, 0)); prism(m, 0xe23a5f, star(.38), at(0, 0, .73), .05, (0, a * 90, 0))
        m.tube(0xffffff, [at(.13, .14, .8), at(.05, .24, .8), at(-.1, .2, .8), at(-.12, .06, .8), at(.02, -.02, .8), at(.02, -.1, .8)], .042, seg=9, U=4); m.ball(0xffffff, at(.02, -.22, .8), .055, U=6, W=4)
    for s in (-1, 1): prism(m, GOLD, star(.46), (0, s * .7, 0), .05, (-90 * s, 0, 0))
    return m
def date():     # glossy ripe date with a brass-coloured cap
    k = Skin(260, .045); k.e(0x8a3412, (0, -.03, 0), (.3, .5, .3)).dab(0xd9762c, (.12, .15, .22), (.17, .32, .15), soft=.9).dab(0x5e1f0c, (0, -.5, 0), (.25, .2, .25), soft=.9); m = Model().skin(k)
    m.ball(0xf2b53a, (0, .45, 0), (.19, .08, .19), U=8, W=4); m.tube(0x7fb23c, [[0, .48, 0], [.03, .6, 0], [.1, .7, 0]], .05, .03, 5)
    for i in range(3): a = i * 2.1; prism(m, 0x4fae3e, [(0, 0), (.1, .13), (0, .34), (-.1, .13)], (math.sin(a) * .08, .5, math.cos(a) * .08), .012, (50, math.degrees(a), 0))
    return m
def chili():    # bent hot pepper with a cheeky grin
    k = Skin(1100, .03); k.chain(0xe3201b, [(-.42, .3, 0), (-.2, .32, 0), (.1, .16, 0), (.36, -.14, 0), (.5, -.5, 0)], .33, .05, .1, 0xff8a1a).dab(0xff6a4a, (-.2, .52, .2), (.3, .1, .2), (0, 0, -15), .9).cut(0x5a0b10, (-.02, .06, .32), (.15, .06, .12), (0, 0, -30)); m = Model().skin(k)
    for x, y in ((-.24, .34), (.02, .24)): m.ball(WHITE, (x, y, .27), (.105, .125, .07)); m.ball(INK, (x + .03, y - .02, .335), (.05, .065, .02))
    m.tube(0x7a0d10, [[-.38, .5, .24], [-.18, .47, .32]], .035, seg=4); m.tube(0x7a0d10, [[-.04, .4, .32], [.12, .42, .24]], .035, seg=4)
    c = Skin(300, .03); c.e(0x43a53a, (-.6, .34, 0), (.16, .25, .25)).chain(0x43a53a, [(-.62, .36, 0), (-.8, .5, 0), (-.82, .7, 0)], .08, .05, .05); return m.skin(c)
def meteor():   # cracked lava rock with a flame tail, flying towards +z
    k = Skin(900, .04); r = np.random.RandomState(5); k.e(0x4a3038, (0, 0, 0), (.6, .56, .62))
    for i in range(9): d = r.normal(size=3); d /= np.linalg.norm(d); k.e([0x4a3038, 0x5e3b40][i % 2], d * .42, (.26, .24, .26), k=.05)
    for i in range(8): d = r.normal(size=3); d /= np.linalg.norm(d); k.cut(0xffb01f, d * .74, (.2, .1, .16), tuple(r.uniform(0, 180, 3)), .06)
    m = Model().skin(k)
    for i, (a, L, c) in enumerate(((0, 2.1, 0xff5a14), (1.25, 1.5, 0xff8a1a), (2.5, 1.7, 0xff5a14), (3.8, 1.5, 0xffb01f), (5, 1.8, 0xff8a1a))): x, y = math.cos(a) * .3, math.sin(a) * .3; m.tube(c, [[x, y, -.2], [x * 1.3, y * 1.3, -.8], [x * .7, y * .7 + .1, -L]], .27, .02, 8, 6)
    return m.tube(0xffe07a, [[0, 0, -.3], [0, .03, -1], [0, .1, -1.7]], .32, .03, 7, 6)
def melon():    # striped watermelon with a slice missing
    k = Skin(1300, .03); k.e(0x6cc24a, (0, 0, 0), (.74, .74, .74))
    for i in range(9): a = i * 2 * math.pi / 9; [k.dab(0x176b33, (math.sin(a + .14 * math.sin(e * 5)) * .74 * math.cos(e), math.sin(e) * .74, math.cos(a + .14 * math.sin(e * 5)) * .74 * math.cos(e)), (.13 * math.cos(e) + .02, .17, .13 * math.cos(e) + .02), soft=.3) for e in np.linspace(-1.2, 1.2, 8)]
    k.cut(0xf0413f, (.5, .55, .35), (.46, .42, .5), (0, 40, 40), .02); m = Model().skin(k)
    for p in ((.25, .42, .3), (.42, .25, .28), (.3, .3, .45), (.2, .52, .12), (.46, .36, .08)): m.ball(INK, p, (.035, .055, .035), U=6, W=4)
    return m.tube(0x7a5a2c, [[-.1, .7, 0], [-.14, .86, 0], [-.04, .94, .05]], .05, .03, 5)
def honey():    # sticky puddle dropped on the road
    k = Skin(520, .05); k.e(0xf7a01a, (0, .02, 0), (1.35, .11, 1.25))
    for i in range(7): a = i * .9; k.e(0xf7a01a, (math.sin(a) * 1.25, .01, math.cos(a) * 1.15), (.5 + .14 * (i % 3), .09, .45), k=.1)
    for x, z, r in ((.3, .4, .3), (-.6, -.2, .22), (.5, -.7, .2)): k.e(0xffc445, (x, .1, z), (r, .1, r), k=.05)
    return Model().skin(k)
def jar():      # honey pot for the item box
    k = Skin(900, .035); k.e(0xd9622b, (0, -.1, 0), (.62, .52, .62)).e(0xd9622b, (0, .3, 0), (.5, .16, .5), k=.1).e(0xffb52a, (0, .44, 0), (.52, .13, .52), k=.03).chain(0xffb52a, [(.3, .44, .4), (.34, .2, .52), (.32, 0, .58)], .11, .09, .05).chain(0xffb52a, [(-.2, .44, .46), (-.24, .24, .58)], .1, .08, .05); m = Model().skin(k); prism(m, CREAM, star(.24), (-.08, -.16, .6), .03)
    return m.tube(0x9a6233, [[.1, .5, 0], [.4, 1, -.1]], .05, seg=4).ball(0xc98a4a, (.07, .46, 0), (.15, .18, .15), (0, 0, -30), U=8, W=6)
def barrel():   # powder keg
    m = Model(); k = Skin(700, .045); k.e(0x9c3b20, (0, .72, 0), (.7, 1.25, .7)).cut(0x6e2814, (0, 1.95, 0), (.75, .5, .75), k=.02).cut(0x6e2814, (0, -.5, 0), (.75, .5, .75), k=.02)
    for i in range(10): a = i * .628; k.dab(0x6b2412, (math.sin(a) * .68, .72, math.cos(a) * .68), (.035, 1.2, .1), (0, math.degrees(a), 0), .5)
    m.skin(k)
    for y, r in ((.28, .67), (1.16, .67)): m.tube(0xd9b04a, [[math.cos(a) * r, y, math.sin(a) * r] for a in np.linspace(0, 6.283, 9)[:-1]], .07, seg=16, U=5, closed=True)
    for s in (0, 180): R = rot((0, s, 0)); prism(m, CREAM, star(.34, .6, 6), R @ np.array([0, .72, .68]), .04, (0, s, 0)); prism(m, 0xe8321c, [(-.06, .22), (.06, .22), (.04, -.06), (-.04, -.06)][::-1], R @ np.array([0, .74, .72]), .03, (0, s, 0)); m.ball(0xe8321c, R @ np.array([0, .56, .73]), .055, U=6, W=4)
    m.tube(0xe8d9b0, [[0, 1.4, 0], [.1, 1.62, 0], [-.04, 1.8, .05]], .045, seg=6); return m.ball(0xffe36a, (-.05, 1.86, .06), (.15, .17, .15), n=1.6, U=8, W=6)
def storm():    # spinning dust funnel with an angry face
    m = Model()
    for i in range(6): r = .32 + i * .23; y = .25 + i * .5; x, z = math.sin(i * 1.9) * .12, math.cos(i * 1.9) * .12; m.tube([0x7fc6ee, 0xcdeeff][i % 2], [[x + math.cos(a) * r, y + .05 * math.sin(a * 2 + i), z + math.sin(a) * r] for a in np.linspace(0, 6.283, 11)[:-1]], .24 + i * .012, seg=20, U=6, closed=True)
    for s in (-1, 1): m.ball(WHITE, (s * .4, 2.1, 1.42), (.26, .32, .14)); m.ball(INK, (s * .36, 2.04, 1.55), (.12, .16, .04)); m.tube(0x2b5f86, [[s * .14, 2.3, 1.56], [s * .7, 2.62, 1.36]], .08, seg=4)
    return m
def ghost():    # friendly spook for the vanish power
    k = Skin(1100, .035); k.e(0xeaf4ff, (0, .2, 0), (.52, .6, .45)).e(0xeaf4ff, (0, -.2, 0), (.5, .4, .42), k=.1)
    for i in range(6): a = i * 1.047; k.c(0xc3d9ff, (math.sin(a) * .34, -.3, math.cos(a) * .28), (math.sin(a) * .42, -.72, math.cos(a) * .34), .17, .07, .07)
    for s in (-1, 1): k.chain(0xeaf4ff, [(s * .42, .05, .1), (s * .66, .18, .2), (s * .74, .4, .24)], .13, .09, .06)
    k.cut(0x3b2a66, (0, -.04, .42), (.13, .17, .14)); m = Model().skin(k)
    for s in (-1, 1): m.ball(INK, (s * .18, .32, .41), (.085, .13, .05)); m.ball(WHITE, (s * .18 + .03, .38, .455), (.03, .04, .015), U=6, W=4); m.ball(0xff9fc0, (s * .3, .14, .37), (.07, .045, .04), U=7, W=4)
    return m
def sand():     # hourglass
    m = Model()
    for s in (-1, 1): m.ball(0x9a5a2c, (0, s * .74, 0), (.52, .1, .52), n=.5, U=14); m.ball(GOLD, (0, s * .86, 0), (.3, .07, .3)); k = Skin(330, .04); k.e([0xffdf9a, 0xbfeaf7][s > 0], (0, s * .36, 0), (.36, .33, .36)).e(0xffc65a, (0, s * .12, 0), (.1, .2, .1), k=.1); m.skin(k)
    for i in range(3): a = i * 2.094 + .5; m.tube(GOLD, [[math.sin(a) * .44, -.7, math.cos(a) * .44], [math.sin(a) * .47, 0, math.cos(a) * .47], [math.sin(a) * .44, .7, math.cos(a) * .44]], .055, seg=6)
    return m
def dome():     # shield: a brass-rimmed round shield with a star
    m = Model(); m.ball(0x1b9ed8, (0, 0, 0), (.74, .74, .24), U=18, W=10).tube(GOLD, [[.72 * math.cos(a), .72 * math.sin(a), .04] for a in np.linspace(0, 6.283, 13)[:-1]], .11, seg=24, U=6, closed=True); prism(m, CREAM, star(.42, .6), (0, 0, .22), .05); m.ball(0xe23a5f, (0, 0, .27), (.17, .17, .09))
    for i in range(8): a = i * .785 + .39; m.ball(CREAM, (.72 * math.cos(a), .72 * math.sin(a), .13), .055, U=6, W=4)
    return m
out = {}
for f in (box, date, chili, meteor, melon, honey, jar, barrel, storm, ghost, sand, dome): out[f.__name__] = f().out(); print('ITEM', f.__name__, out[f.__name__]['t'])
open(os.path.join(ROOT, 'public', 'js', 'items.js'), 'w').write('// Generated by tools/items.py\nexport default ' + json.dumps(out, separators=(',', ':')) + ';\n'); print('DONE')
