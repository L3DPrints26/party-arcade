# 3D box art for go, hex, backgammon, block-claim, mills, crazy-eights: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-g.py -- [id ...] [--size 512] [--samples 96]
# Then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')]                      # helpers only, not the render loop
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')   # CPU only
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

PAPER, INK = '#f3efe4', '#1a1a1a'
RED, BLUE, YEL, GRN = '#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c'

def go(c):
    c.el = 50; c.az = -8; c.bg = ('#d8c28c', '#4a3a1a'); c.fill = .94
    box(7.6, 7.6, .6, matte('#e7d3a0'), (0, 0, -.3), bv=.1, bg=True)
    line = matte(INK)
    for i in range(-3, 4):
        box(6.0, .045, .01, line, (0, i, .005), bv=0, bg=True); box(.045, 6.0, .01, line, (i, 0, .005), bv=0, bg=True)
    for sx, sy in ((-2, -2), (2, -2), (-2, 2), (2, 2), (0, 0)):
        cyl(.07, .02, line, (sx, sy, .012), bv=.005, seg=16, bg=True)
    black = plastic('#17171a'); white = plastic('#f7f4ea')
    def stone(x, y, m, dz=0.0, rot=(0, 0, 0)): sphere(.46, m, (x, y, .2 + dz), (1, 1, .48), rot, seg=56)
    for p in ((-2, 1), (-1, 1), (-1, 2), (0, 1), (-2, 0), (1, 0), (0, -1), (2, -1)): stone(*p, black)
    for p in ((-1, 0), (0, 0), (0, 2), (1, 1), (1, -1), (2, 0), (-1, -1), (-2, -1)): stone(*p, white)
    stone(1.0, 2.0, black, .0)
    torus(.34, .05, matte(RED), (1.0, 2.0, .44))
    c.focus = [V((-3.9, -3.9, 0)), V((3.9, 3.9, 0)), V((-3.9, 3.9, 0)), V((3.9, -3.9, 0)), V((1, 2, .8))]
    c.fill = .86

def hexgame(c):
    c.el = 56; c.az = 0; c.bg = ('#7ea0cf', '#1d2f4f'); c.fill = .9
    R = 0.62; S3 = 3 ** .5
    n = 5
    def pos(r, k): return ((k + r / 2 - (n - 1) * .75) * R * S3, -(r - (n - 1) / 2) * R * 1.5)
    hexpts = [(R * .95 * math.cos(rad(60 * i + 30)), R * .95 * math.sin(rad(60 * i + 30))) for i in range(6)]
    cell = matte('#fffdf8')
    for r in range(n):
        for k in range(n):
            x, y = pos(r, k); prism(hexpts, .14, cell, (x, y, .07), bv=.02, bg=True)
    # side bands: red top and bottom, blue left and right
    tl, tr, bl, br = pos(0, 0), pos(0, n - 1), pos(n - 1, 0), pos(n - 1, n - 1)
    w = R * S3 * .6
    box((tr[0] - tl[0]) + R * S3, .34, .2, plastic(RED), ((tl[0] + tr[0]) / 2, tl[1] + R * 1.05, .1), bv=.04, bg=True)
    box((br[0] - bl[0]) + R * S3, .34, .2, plastic(RED), ((bl[0] + br[0]) / 2, bl[1] - R * 1.05, .1), bv=.04, bg=True)
    ln = math.hypot(bl[0] - tl[0], bl[1] - tl[1]) + R * 1.6
    for (a0, b0, sg) in ((tl, bl, -1), (tr, br, 1)):
        mx, my = (a0[0] + b0[0]) / 2 + sg * .866 * .72, (a0[1] + b0[1]) / 2 + sg * .5 * .72
        box(.34, ln, .2, plastic(BLUE), (mx, my, .1), (0, 0, 30), bv=.04, bg=True)
    red, blue = plastic(RED), plastic(BLUE)
    for r, k in ((0, 2), (1, 2), (2, 1), (3, 1), (4, 0), (2, 2)):
        x, y = pos(r, k); sphere(.43, red, (x, y, .3), (1, 1, .55), seg=48)
    for r, k in ((1, 3), (2, 3), (3, 3), (3, 2), (4, 2), (1, 0)):
        x, y = pos(r, k); sphere(.43, blue, (x, y, .3), (1, 1, .55), seg=48)
    x, y = pos(2, 2); torus(.26, .045, matte(PAPER), (x, y, .55))
    c.focus = [V((tl[0] - 1.2, tl[1] + 1.1, 0)), V((tr[0] + 1.2, tr[1] + 1.1, 0)), V((bl[0] - 1.2, bl[1] - 1.1, 0)), V((br[0] + 1.2, br[1] - 1.1, 0.6)), V((tl[0] - 1.0, tl[1], 0)), V((br[0] + 1.0, br[1], 0))]

def backgammon(c):
    c.el = 50; c.az = 0; c.bg = ('#a9814a', '#2a1d0e'); c.fill = .95
    W, H = 9.6, 7.0
    box(W, H, .5, matte('#e9dcb8'), (0, 0, -.25), bv=.1, bg=True)
    box(.34, H, .24, matte('#8a6a3c'), (0, 0, .06), bv=.04, bg=True)
    dark, tan = matte('#7c6a45'), matte('#cdbb8c')
    pw = (W - .9) / 12
    for i in range(12):
        x = -W / 2 + .35 + pw * (i + .5) + (.35 if i >= 6 else 0)
        for top in (0, 1):
            ys = 1 if top else -1
            m = dark if (i + top) % 2 == 0 else tan
            prism([(-pw * .46, 0), (pw * .46, 0), (0, -ys * H * .4)], .03, m, (x, ys * (H / 2 - .1), .02), bv=0, bg=True)
    wm, bm = plastic('#faf6ea'), plastic('#202024')
    def stack(i, top, n, m, hit=0):
        x = -W / 2 + .35 + pw * (i + .5) + (.35 if i >= 6 else 0)
        ys = 1 if top else -1
        for k in range(n): cyl(pw * .44, .2, m, (x, ys * (H / 2 - .1 - pw * .46 - k * pw * .9), .12 + hit), bv=.04)
    stack(11, 0, 5, wm); stack(8, 0, 3, wm); stack(4, 1, 2, bm); stack(1, 1, 4, wm); stack(2, 0, 3, bm); stack(9, 1, 2, wm); stack(6, 0, 1, bm)
    die(1.0, 5, (-1.8, .2, .6), (0, 0, 14)); die(1.0, 3, (-.4, -.5, .6), (0, 0, -22))
    c.focus = [V((-W / 2 - .2, -H / 2 - .2, 0)), V((W / 2 + .2, -H / 2 - .2, 0)), V((-W / 2 - .2, H / 2 + .2, 0)), V((W / 2 + .2, H / 2 + .2, .6))]

def block_claim(c):
    c.el = 54; c.az = 0; c.bg = ('#6c93c4', '#1c2c45'); c.fill = .95
    n, u = 9, .9
    box(n * u + .5, n * u + .5, .3, matte('#fffdf8'), (0, 0, -.15), bv=.06, bg=True)
    ln = matte('#d6cfbd')
    for i in range(n + 1):
        o = (i - n / 2) * u
        box(n * u, .03, .01, ln, (0, o, .005), bv=0, bg=True); box(.03, n * u, .01, ln, (o, 0, .005), bv=0, bg=True)
    def put(cells, col):
        m = plastic(col)
        for (x, y) in cells: box(u * .94, u * .94, .3, m, ((x - n / 2 + .5) * u, (y - n / 2 + .5) * u, .15), bv=.05)
    put([(0, 0), (1, 0), (1, 1), (2, 1), (1, 2)], BLUE); put([(3, 3), (4, 3), (4, 4), (5, 4)], BLUE)
    put([(8, 0), (7, 0), (7, 1), (6, 1), (6, 2)], YEL); put([(5, 2), (4, 2), (4, 1)], YEL)
    put([(8, 8), (7, 8), (6, 8), (6, 7), (8, 7)], RED); put([(5, 6), (4, 6), (4, 7), (3, 7)], RED)
    put([(0, 8), (0, 7), (1, 7), (1, 6), (2, 6)], GRN); put([(2, 4), (1, 4), (1, 3)], GRN)
    h = n * u / 2 + .25
    c.focus = [V((-h, -h, 0)), V((h, -h, 0)), V((-h, h, 0)), V((h, h, .5))]

def mills(c):
    c.el = 50; c.az = -6; c.bg = ('#b98a55', '#35210f'); c.fill = .94
    box(8.0, 8.0, .6, matte('#e9d6a4'), (0, 0, -.3), bv=.1, bg=True)
    k = matte(INK)
    P = 1.05
    def sq(a):
        s = (3 - a) * P * 2
        for sgn in (-1, 1):
            box(s, .09, .03, k, (0, sgn * s / 2, .015), bv=.01, bg=True); box(.09, s, .03, k, (sgn * s / 2, 0, .015), bv=.01, bg=True)
    for a in (0, 1, 2): sq(a)
    L = 3 * P
    box(.09, 6 * P, .03, k, (0, 0, .015), bv=.01, bg=True); box(6 * P, .09, .03, k, (0, 0, .015), bv=.01, bg=True)
    box(.2, .2, .04, matte('#e9d6a4'), (0, 0, .02), bv=.01, bg=True)
    wm, bm = plastic('#faf6ea'), plastic('#1c1c20')
    def man(x, y, m, z=0, rot=(0, 0, 0)):
        cyl(.42, .26, m, (x * P, y * P, .15 + z), rot, bv=.07)
    for (x, y) in ((-3, 3), (0, 3), (3, 3)): man(x, y, wm)
    for (x, y) in ((-2, -2), (3, 0), (-3, 0)): man(x, y, wm)
    for (x, y) in ((-1, 1), (2, -2), (0, -3), (0, -1), (1, -1)): man(x, y, bm)
    man(3, -3, bm, .9, (14, -10, 0))
    tube([(-3 * P, 3 * P, .34), (3 * P, 3 * P, .34)], .09, matte(RED))
    c.focus = [V((-4.0, -4.0, 0)), V((4.0, -4.0, 0)), V((-4.0, 4.0, 0)), V((4.0, 4.0, 1.2))]

def crazy_eights(c):
    c.el = 60; c.az = 0; c.bg = ('#d96a55', '#4a1810'); c.fill = .88
    floor(matte('#2f6f4e'))
    face = mat('#fffdf8', .38, coat=.2)
    def one(x, y, rot, col, kind, z=0.0):
        e = empty((x, y, .02 + z), (0, 0, rot))
        slab(2.2, 3.1, .22, .04, face, (0, 0, .02), bv=.014, parent=e)
        m = matte(col)
        suit(kind, 1.5, m, (0, -.1, .05), e, .015)
        suit(kind, .42, m, (-.72, .55, .05), e, .012)
        text('8', .62, m, (-.98, .98, .05), depth=.012, parent=e)
        return e
    one(-1.9, -.1, 14, '#1a1a1a', 'spade'); one(1.9, -.1, -12, '#1a1a1a', 'diamond' if False else 'spade')
    one(0, .15, 0, RED, 'heart', .06)
    c.focus = [V((-3.2, -1.9, 0)), V((3.2, -1.9, 0)), V((-3.2, 1.9, 0)), V((3.2, 1.9, 0.3))]

GAMES_G = {'go': go, 'hex': hexgame, 'backgammon': backgammon, 'block-claim': block_claim, 'mills': mills, 'crazy-eights': crazy_eights}
failed = []
for gid in (ARGS or list(GAMES_G)):
    try:
        c = reset()
        GAMES_G[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
