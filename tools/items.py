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

WOOD = (0xc98645, 0xb5722f, 0xd89a57)
def ask(m, at, r=.085, col=GOLD, seg=8, U=5):   # a fat question mark; at(x, y) places it on a face
    m.tube(col, [at(-.23, .17), at(-.19, .34), at(0, .43), at(.2, .34), at(.22, .16), at(.08, .02), at(.0, -.1), at(0, -.18)], r, seg=seg, U=U); return m.ball(col, at(0, -.4), (r * 1.25,) * 3, U=U + 2, W=U)
def box():      # wooden crate: loose boards in a heavy frame, brass corners, a golden question mark on every side
    m = Model(); m.ball(0x3d2110, (0, 0, 0), .63, n=.15, U=8, W=4); B = 0x8a4f22
    for a in range(4):
        R = rot((0, a * 90, 0)); at = lambda x, y, z=.79: R @ np.array([x, y, z])
        for i, x in enumerate((-.4, 0, .4)): m.ball(WOOD[(i + a) % 3], at(x, 0, .64), (.185, .6, .05) if a % 2 == 0 else (.05, .6, .185), n=.2, U=8, W=4)
        for y in (-.62, .62): m.ball(B, at(0, y, .64), (.6, .11, .11) if a % 2 == 0 else (.11, .11, .6), n=.25, U=8, W=4)
        m.ball(B, at(.62, 0, .62), (.115, .62, .115), n=.25, U=8, W=4); ask(m, lambda x, y: at(x, y, .73), .125, 0x5a2c0c, 7, 4); ask(m, lambda x, y: at(x, y, .81))
    for i, x in enumerate((-.4, 0, .4)): m.ball(WOOD[i], (x, .64, 0), (.185, .05, .6), n=.2, U=8, W=4)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1): m.ball(GOLD, (x * .63, y * .63, z * .63), .155, n=.5, U=6, W=4)
    return m
def panel():    # one whole side of the crate, facing +z; it comes off in one piece, then snaps into boards
    m = Model(); B = 0x8a4f22; at = lambda z: lambda x, y: (x, y, z)
    for i, x in enumerate((-.4, 0, .4)): m.ball(WOOD[i], (x, 0, 0), (.185, .6, .05), n=.2, U=8, W=4)
    for y in (-.6, .6): m.ball(B, (0, y, 0), (.6, .1, .1), n=.25, U=8, W=4)
    ask(m, at(.09), .125, 0x5a2c0c, 7, 4); return ask(m, at(.17))
def corner():   # its brass corner
    return Model().ball(GOLD, (0, 0, 0), .165, n=.5, U=6, W=4)
def plank():    # a piece of a broken crate, snapped at one end
    m = Model(); m.ball(0xc98645, (0, -.06, 0), (.18, .42, .05), n=.2, U=8, W=4)
    for x, h in ((-.12, .2), (0, .3), (.11, .13)): prism(m, 0xe6b877, [(-.07, 0), (.07, 0), (.01, h)], (x, .3, 0), .045)
    return m.ball(GOLD, (0, -.34, .05), .04, U=6, W=4)
def qmark():    # the golden question mark that jumps out of it
    return ask(Model(), lambda x, y: (x, y, 0), .12, seg=12, U=6)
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
def rocket():   # stubby firework with a cheeky face, flying towards +z
    k = Skin(1000, .03); k.c(0xf6f0e2, (0, 0, -.55), (0, 0, .3), .3, .31).c(0xe4322b, (0, 0, .34), (0, 0, .82), .3, .07, .03).c(0x2f6fd6, (0, 0, -.5), (0, 0, -.38), .325, .325, .02).cut(0x5a1020, (0, -.17, .34), (.17, .05, .16), (20, 0, 0), .02); m = Model().skin(k)
    for i in range(4): a = i * 90 + 45; R = rot((0, 0, a)); m.tube(0xe4322b, [R @ np.array([.26, 0, -.2]), R @ np.array([.5, 0, -.6]), R @ np.array([.5, 0, -.9])], .1, .05, 5, 4)
    for s in (-1, 1): m.ball(WHITE, (s * .15, .2, .3), (.1, .12, .09)); m.ball(INK, (s * .14, .21, .385), (.05, .065, .025)); m.tube(INK, [[s * .05, .33, .36], [s * .25, .4, .26]], .03, seg=4)
    m.tube(GOLD, [[.24 * math.cos(a), .24 * math.sin(a), -.86] for a in np.linspace(0, 6.283, 11)[:-1]], .06, seg=14, U=5, closed=True); return m.ball(0x2a2230, (0, 0, -.8), (.22, .22, .08))
def tnt():      # hazard-yellow crate with three sticks strapped on top; sits on y = 0
    m = Model(); m.ball(0xf4ab16, (0, .56, 0), (.56, .54, .56), n=.22, U=12, W=8); D = 0x4a2b1c
    for y in (.1, 1.02): m.ball(D, (0, y, 0), (.62, .09, .62), n=.2, U=12, W=4)
    for x in (-1, 1):
        for z in (-1, 1): m.ball(D, (x * .54, .56, z * .54), (.085, .5, .085), n=.3, U=8, W=4)
    for a in range(4):
        R = rot((0, a * 90, 0)); at = lambda x, y: R @ np.array([x, y + .56, .6]); m.ball(0xfff3cf, R @ np.array([0, .56, .555]), (.4, .22, .04) if a % 2 == 0 else (.04, .22, .4), n=.3, U=8, W=4)
        for L in ([(-.32, .13), (-.14, .13)], [(-.23, .13), (-.23, -.13)], [(-.09, -.13), (-.09, .13), (.09, -.13), (.09, .13)], [(.14, .13), (.32, .13)], [(.23, .13), (.23, -.13)]): m.tube(0xc81f1f, [at(*q) for q in L], .036, seg=3 if len(L) == 2 else 8, U=4)
    for i, x in enumerate((-.24, 0, .24)): m.ball(0xd9261f, (x, 1.24, 0), (.125, .125, .44), n=.55, U=10, W=8); m.ball(0xffd9a0, (x, 1.24, .42), (.09, .09, .04), U=8, W=4); m.ball(0xffd9a0, (x, 1.24, -.42), (.09, .09, .04), U=8, W=4)
    m.ball(0x2f2a36, (0, 1.24, 0), (.4, .15, .07), n=.4, U=12, W=4); return m.tube(0xe8d9b0, [[0, 1.36, 0], [.08, 1.54, .05], [-.02, 1.66, .1], [.05, 1.78, .1]], .035, seg=7)
def elixir():   # round flask of swirling brew with a cork
    k = Skin(900, .03); k.e(0x8b35d6, (0, -.18, 0), (.52, .48, .52)).dab(0x35e0b0, (.3, .02, .3), (.34, .22, .34), (0, 0, 35), .9).dab(0x35e0b0, (-.3, -.35, .25), (.3, .14, .34), (0, 0, 20), .9).dab(0xff6fd0, (-.2, .1, .4), (.2, .12, .2), soft=.9).c(0xc9f6ff, (0, .2, 0), (0, .55, 0), .19, .16, .08); m = Model().skin(k)
    for y, r in ((.32, .2), (.58, .2)): m.tube(GOLD, [[r * math.cos(a), y, r * math.sin(a)] for a in np.linspace(0, 6.283, 9)[:-1]], .05, seg=12, U=5, closed=True)
    m.ball(0xb9793f, (0, .72, 0), (.15, .15, .15), n=.6, U=8, W=6); m.ball(WHITE, (-.24, .06, .37), (.1, .14, .04), (0, -30, 25), U=8, W=5); prism(m, CREAM, star(.2, .5, 5), (.06, -.24, .52), .02)
    for x, y, z, r in ((.2, -.02, .44, .06), (.32, .1, .3, .045), (-.36, -.24, .36, .05)): m.ball(0xd8fff4, (x, y, z), r, U=7, W=5)
    return m
def slipper():  # plastic flip-flop with an angry face; it comes back
    k = Skin(900, .03); k.c(0x1fa7c9, (0, 0, -.52), (0, 0, .46), .33, .4, .1).cut(0x1fa7c9, (0, .5, 0), (1, .42, 1.4), k=.03).cut(0x1b6f9c, (0, -.5, 0), (1, .42, 1.4), k=.03).dab(0xfff0c9, (0, .12, -.05), (.3, .06, .85), soft=.35); m = Model().skin(k)
    for s in (-1, 1): m.tube(0xff4f7b, [[0, .1, .5], [s * .14, .3, .32], [s * .34, .3, .02], [s * .36, .02, -.22]], .085, .075, 8, 6)
    m.ball(0xffc02e, (0, .2, .48), (.1, .09, .1), U=8, W=5)
    for s in (-1, 1): m.ball(WHITE, (s * .15, .4, .3), (.12, .14, .1)); m.ball(INK, (s * .13, .41, .39), (.055, .07, .03)); m.tube(INK, [[s * .03, .5, .37], [s * .27, .6, .28]], .035, seg=4)
    return m
def bomb():     # holiday firecracker: a paper ball with a twisted top and a lit fuse
    k = Skin(800, .03); k.e(0xe6313c, (0, -.1, 0), (.52, .5, .52)).c(0xe6313c, (0, .2, 0), (0, .5, 0), .2, .13, .12).c(0xffd23f, (0, .54, 0), (0, .74, 0), .1, .3, .05).cut(0xc98a12, (0, .98, 0), (.24, .2, .24), k=.03); m = Model().skin(k)
    for i in range(6): a = i * 1.047; m.tube(0xffd23f, [[math.sin(a) * r, y, math.cos(a) * r] for r, y in ((.2, .34), (.44, .14), (.53, -.1), (.44, -.36))], .035, seg=7, U=4)
    m.tube(0x2b7fd0, [[math.cos(a) * .17, .48, math.sin(a) * .17] for a in np.linspace(0, 6.283, 9)[:-1]], .055, seg=12, U=5, closed=True); m.tube(0xe8d9b0, [[0, .7, 0], [.06, .9, .03], [-.03, 1.04, .05]], .04, seg=5)
    for s in (-1, 1): m.ball(WHITE, (s * .16, .02, .45), (.11, .14, .08)); m.ball(INK, (s * .14, .01, .52), (.05, .07, .03))
    m.tube(0x6d0f17, [[-.14, -.22, .5], [0, -.28, .51], [.14, -.22, .5]], .035, seg=5); return m.ball(0xffe36a, (-.03, 1.1, .05), (.13, .15, .13), n=1.6, U=8, W=6)
def ice():      # shivering ice cube under a cap of snow
    m = Model(); m.ball(0x8fdcf7, (0, 0, 0), (.6, .56, .6), n=.28, U=16, W=10); k = Skin(500, .04); k.e(0xffffff, (0, .56, 0), (.62, .16, .62)).e(0xffffff, (.32, .44, .42), (.18, .2, .2)).e(0xffffff, (-.44, .42, .3), (.16, .24, .2)).e(0xffffff, (.4, .44, -.36), (.18, .22, .2)); m.skin(k)
    for x, z, h in ((-.12, .6, .34), (.5, .2, .3), (-.55, -.2, .34)): m.tube(0xe9fbff, [[x, .44, z], [x, .44 - h, z]], .07, .012, 4, 5)
    for a, x, y in ((0, .34, -.3), (90, -.3, .1), (180, .2, -.1), (270, .1, .2)): m.ball(0xe9fbff, rot((0, a, 0)) @ np.array([x, y, .585]), (.14, .05, .03) if a % 180 == 0 else (.03, .05, .14), (0, 0, 35 if a % 180 == 0 else 0), U=7, W=4)
    for s in (-1, 1): m.ball(WHITE, (s * .19, .08, .58), (.13, .15, .07)); m.ball(INK, (s * .17, .06, .635), (.055, .07, .03)); m.tube(0x2f7fa8, [[s * .08, .27, .62], [s * .3, .24, .6]], .032, seg=3)
    return m.tube(0x2f7fa8, [[-.2, -.24, .61], [-.1, -.17, .62], [0, -.24, .62], [.1, -.17, .62], [.2, -.24, .61]], .034, seg=10)
def magnet():   # fat horseshoe magnet, open end up
    pts = [(-.44, .62, 0), (-.46, .1, 0), (-.36, -.3, 0), (0, -.52, 0), (.36, -.3, 0), (.46, .1, 0), (.44, .62, 0)]; m = Model(); m.tube(0xe2283a, pts, .215, seg=22, U=10)
    for s in (-1, 1):
        m.tube(0xe6edf5, [(s * .445, .5, 0), (s * .44, .86, 0)], .235, seg=3, U=10); m.ball(0xe6edf5, (s * .44, .86, 0), (.235, .05, .235), U=10, W=4)
        m.tube(0xffe36a, [(s * .4, 1.02, .05), (s * .52, 1.14, .05), (s * .38, 1.24, .05), (s * .5, 1.4, .05)], .045, .02, 6, 4)
        m.ball(WHITE, (s * .17, -.34, .2), (.12, .14, .07)); m.ball(INK, (s * .15, -.32, .265), (.055, .065, .02))
    return m.tube(0x7a0d18, [(-.12, -.56, .2), (0, -.61, .21), (.12, -.56, .2)], .03, seg=5)
def drum():     # tabla: goblet drum with a tight skin, brass rims and inlaid diamonds
    k = Skin(900, .035); k.e(0x13808c, (0, .22, 0), (.56, .46, .56)).c(0x13808c, (0, -.05, 0), (0, -.55, 0), .24, .22, .12).c(0x13808c, (0, -.62, 0), (0, -.78, 0), .22, .4, .1).cut(0x13808c, (0, 1.05, 0), (1, .5, 1), k=.02).cut(0x0b4a52, (0, -1.22, 0), (1, .42, 1), k=.02); m = Model().skin(k); ring = lambda r, y, t, c=GOLD: m.tube(c, [[r * math.cos(a), y, r * math.sin(a)] for a in np.linspace(0, 6.283, 13)[:-1]], t, seg=20, U=5, closed=True)
    ring(.5, .54, .075); ring(.27, -.3, .05); ring(.42, -.77, .055); m.ball(CREAM, (0, .55, 0), (.48, .06, .48), U=18, W=5); m.ball(0xd9a066, (0, .595, 0), (.2, .035, .2), U=12, W=4)
    for i in range(8): a = i * .7854; prism(m, [CREAM, 0xff9d2e][i % 2], [(0, -.17), (.12, 0), (0, .17), (-.12, 0)], (math.sin(a) * .55, .2, math.cos(a) * .55), .03, (0, math.degrees(a), 0))
    return m
def carpet():   # flying carpet at full size: 2.5 wide, 3.6 long, tassels at both ends
    m = Model(); W, L = 2.5, 3.6; h = lambda z: .13 * math.sin(z / L * 9.4) + .16 * max(0, abs(z) / L * 2 - .72) ** 1 * 2; P = lambda i, j, d, X=11, Z=17: [(i / X - .5) * W, h((j / Z - .5) * L) + d, (j / Z - .5) * L]
    X, Z = 11, 17
    def col(i, j):
        a, b = abs(i - (X - 1) / 2), abs(j - (Z - 1) / 2)
        if a > 4 or b > 7: return 0xffc02e
        if a > 3 or b > 6: return 0x2b1f7a
        q = a / 3.4 + b / 5.6
        return 0xfff0c9 if q < .3 else 0x19b5a5 if q < .62 else 0xffc02e if q < .82 else 0xc21f4e
    for d, s, X, Z in ((-.045, -1, 1, 12), (.045, 1, 11, 17)):
        V, N, C, T = [], [], [], []
        for i in range(X):
            for j in range(Z): k = len(V); V += [P(i, j, d, X, Z), P(i + 1, j, d, X, Z), P(i + 1, j + 1, d, X, Z), P(i, j + 1, d, X, Z)]; N += [[0, s, 0]] * 4; C += [rgb(col(i, j) if s > 0 else 0x7a1638)] * 4; T += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
        m.put(np.array(V, float), np.array(N, float), np.array(C), T)
    for s in (-1, 1):
        y = h(s * L / 2); m.tube(0xffc02e, [[-W / 2, y, s * L / 2], [W / 2, y, s * L / 2]], .07, seg=6, U=5); m.tube(0xffc02e, [P(0 if s < 0 else X, j, 0) for j in range(0, Z + 1, 2)] + [P(0 if s < 0 else X, Z, 0)], .06, seg=18, U=4)
        for i in range(7): x = (i / 6 - .5) * (W - .2); m.tube(0xfff0c9, [[x, y, s * L / 2], [x * 1.04, y - .05, s * (L / 2 + .2)], [x * 1.06, y - .13, s * (L / 2 + .36)]], .06, .03, 3, 4)
    return m
OUT = os.path.join(ROOT, 'public', 'js', 'items.js'); only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None   # ONLY=box,plank keeps the rest as they are
out = json.loads(open(OUT).read().split('export default ')[1].rstrip(';\n')) if only else {}
for f in (box, plank, qmark, date, chili, meteor, melon, honey, jar, barrel, storm, ghost, sand, dome, rocket, tnt, elixir, panel, corner, slipper, bomb, ice, magnet, drum, carpet):
    if only and f.__name__ not in only: continue
    out[f.__name__] = f().out(); print('ITEM', f.__name__, out[f.__name__]['t'])
open(OUT, 'w').write('// Generated by tools/items.py\nexport default ' + json.dumps(out, separators=(',', ':')) + ';\n'); print('DONE')
