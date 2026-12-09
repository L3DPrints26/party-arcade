# 3D box art for rock-drift, star-defender, sky-guard, bubble-pop, tile-pop, hop-up: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-f.py -- [id ...] [--size 512] [--samples 96]
# Then: python tools/make-thumbs.py
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')]                      # helpers only, not the render loop
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')   # CPU only
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

PAPER, INK = '#f3efe4', '#1a1a1a'
RED, BLUE, GREEN, YELLOW, PURPLE, TEAL, ORANGE = '#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#2f8c88', '#d67d2c'

def paper(c, lo='#bdb6a4'):
    c.az = 0; c.bg = ('#f7f3ea', lo); c.fill = .88
    floor(matte('#ebe6d8'))

def rock(x, y, r, rot, seed, m):
    n = 10; pts = [(r * (.78 + ((i * 7 + seed) % 5) * .07) * math.cos(2 * math.pi * i / n), r * (.78 + ((i * 7 + seed) % 5) * .07) * math.sin(2 * math.pi * i / n)) for i in range(n)]
    big = [(px * 1.1, py * 1.1) for px, py in pts]
    prism(big, .38, matte(INK), (x, y, .19), (0, 0, rot), bv=.02)
    prism(pts, .46, m, (x, y, .23), (0, 0, rot), bv=.05)
    return r

def rock_drift(c):
    c.el = 58; paper(c)
    m = matte('#d6cfba')
    for (x, y, r, rot, sd) in [(-1.6, 1.4, 1.7, 10, 1), (3.0, 2.4, .9, 40, 2), (2.5, -1.9, 1.2, 80, 3), (-3.3, -2.1, .6, 5, 4), (.4, 3.2, .55, 20, 5)]:
        rock(x, y, r, rot, sd, m)
    e = empty((-.4, -1.4, .3), (0, 0, 80))
    tri = [(1.0, 0), (-.8, .75), (-.35, 0), (-.8, -.75)]
    prism([(a * 1.15, b * 1.15) for a, b in tri], .1, matte(INK), (0, 0, -.12), bv=.01, parent=e)
    prism(tri, .45, plastic(INK), (0, 0, 0), bv=.05, parent=e)
    for k, d in enumerate((1.8, 3.0)):
        box(.2, .2, .2, plastic(INK), (-.4 + math.cos(rad(80)) * d, -1.4 + math.sin(rad(80)) * d, .3), bv=.02)
    box(.5, .1, .1, plastic(INK), (.2, -.4, .2), (0, 0, 20), bv=.02)
    c.focus = [V((-4.0, -3.4, 0)), V((4.2, 3.9, 0)), V((-4.0, 3.9, .5)), V((4.2, -3.4, .5))]

def foe(kind, x, y, z=.3):
    if kind == 0:
        box(1.0, .8, .45, plastic(TEAL), (x, y, z), bv=.1)
        box(.55, .12, .12, plastic(INK), (x, y - .1, z + .26), bv=.02)
        for s in (-1, 1): box(.12, .3, .12, plastic(INK), (x + s * .36, y + .45, z), bv=.02)
    elif kind == 1:
        cyl(.55, .45, plastic(ORANGE), (x, y, z), seg=6, bv=.06)
        for s in (-1, 1): box(.5, .1, .12, plastic(INK), (x + s * .62, y, z + .1), (0, 0, s * 20), bv=.02)
    else:
        cyl(.6, .45, plastic(PURPLE), (x, y, z), (0, 0, 90), seg=3, bv=.04)
        box(.16, .22, .12, plastic(INK), (x, y - .05, z + .26), bv=.02)

def star_defender(c):
    c.el = 56; paper(c)
    for i in range(5):
        x = -3.0 + i * 1.5
        foe(2, x, 3.2); foe(1, x, 1.9); foe(0, x, .6)
    for i, x in enumerate((-3.0, -1.0, 1.0, 3.0)):
        for a in range(5):
            for b in range(3):
                if b == 2 and a == 2: continue
                box(.32, .32, .3, plastic(GREEN), (x + (a - 2) * .34, -1.6 + b * .34, .2), bv=.03)
    pent = [(0, 1.0), (.3, .3), (1.0, -.5), (1.0, -.9), (-1.0, -.9), (-1.0, -.5), (-.3, .3)]
    prism([(a * .6, b * .6) for a, b in pent], .4, plastic(INK), (0, -3.5, .3), bv=.05)
    for y in (-2.4, -.9): box(.14, .5, .14, plastic(INK), (0, y, .3), bv=.02)
    box(.14, .4, .14, plastic(RED), (-1.5, .4 + .0, .3), bv=.02)
    c.focus = [V((-4.2, -4.4, 0)), V((4.2, 4.2, 0)), V((-4.2, 4.2, 0)), V((4.2, -4.4, 0))]

def sky_guard(c):
    c.el = 52; paper(c, '#b4ad9a')
    box(12, 3.2, .2, matte('#ddd6c2'), (0, -3.4, .1), bv=0)
    for k, x in enumerate((-3.6, -2.4, -1.2, 1.2, 2.4, 3.6)):
        h = (1.0, 1.5, .8, 1.3, .9, 1.6)[k]
        box(.9, .8, h, plastic('#ffffff'), (x, -2.9, .2 + h / 2), bv=.05)
        box(.55, .6, h * 1.4, plastic('#ffffff'), (x + .3, -2.8, .2 + h * .7), bv=.05)
        box(.12, .1, .12, plastic(INK), (x - .1, -3.35, .2 + h * .7), bv=.01)
    prism([(-.9, 0), (-.5, .55), (.5, .55), (.9, 0)], .5, plastic(INK), (0, -3.0, .35), (90, 0, 0), bv=.04)
    for (x0, y0, z0, x1, y1) in [(-3.8, 3.8, 3.0, -2.4, -1.3), (3.9, 4.0, 3.0, 2.0, -.6), (.6, 4.2, 3.2, -1.1, 1.6)]:
        tube([V((x0, y0, z0)), V((x1, y1, .4))], .07, plastic(RED), smooth=False, res=2)
        sphere(.19, plastic(RED), (x1, y1, .5), seg=24)
    cyl(1.25, .12, plastic('#f1d98a'), (.3, 1.0, 1.3), (90, 0, 0), bv=.02)
    torus(1.25, .045, plastic(INK), (.3, 1.0, 1.3), (90, 0, 0))
    tube([V((0, -2.8, .5)), V((.3, 0, 1.0))], .035, plastic(INK), smooth=False, res=2)
    c.focus = [V((-5.5, -4.8, 0)), V((5.5, 4.4, 3.4)), V((-5.5, 4.4, 3.4)), V((5.5, -4.8, 0))]

BPAL = [RED, BLUE, GREEN, YELLOW, PURPLE, TEAL]
def bubble_pop(c):
    c.el = 54; paper(c)
    box(8.6, .2, .6, matte('#d9d4c8'), (0, 3.9, .3), bv=.03)
    rows = [[0, 1, 1, 2, 2, 3, 3], [4, 0, 0, 1, 2, 2], [3, 4, 0, 1, 1, 2, 2], [3, 3, 4, 0, 5, 5]]
    for ri, row in enumerate(rows):
        for ci, col in enumerate(row):
            x = -3.0 + ci * 1.0 + (.5 if ri % 2 else 0) - (.0)
            sphere(.5, plastic(BPAL[col]), (x, 3.2 - ri * .87, .5), seg=40)
    for i in range(4): sphere(.1, matte(INK), (0, -.2 - i * .75, .12), seg=16)
    sphere(.5, plastic(BLUE), (0, -3.3, .5), seg=40)
    prism([(-.9, -.5), (-.5, .2), (.5, .2), (.9, -.5)], .5, plastic(INK), (0, -4.1, .3), bv=.05)
    sphere(.4, plastic(RED), (-3.3, -3.3, .4), seg=32)
    c.focus = [V((-4.2, -4.8, 0)), V((4.2, 4.2, 1)), V((-4.2, 4.2, 1)), V((4.2, -4.8, 0))]

def tile_pop(c):
    c.el = 55; paper(c)
    grid = ['00112', '03112', '33442', '34445', '34255', '30225']
    gone = {(1, 3), (2, 3), (2, 2)}
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if (x, y) in gone: continue
            lift = .0
            box(.92, .92, .5, plastic(BPAL[int(ch)]), (-2.5 + x * 1.0, 2.5 - y * 1.0, .25 + lift), bv=.12)
    # one group lifted and outlined, ready to pop
    for (x, y, col) in [(0, 4, 3), (0, 3, 3), (1, 4, 4)]:
        pass
    box(1.15, 1.15, .1, plastic(INK), (-1.5, 1.5, .55), bv=.04)
    box(.92, .92, .5, plastic(YELLOW), (-1.5, 1.5, .85), bv=.12)
    box(.55, .55, .35, plastic(INK), (-1.5, 1.5, 1.2), bv=.05)
    box(.3, .3, .1, plastic('#ffffff'), (-1.5, 1.5, 1.33), bv=.02)
    c.focus = [V((-3.2, -3.6, 0)), V((3.2, 3.4, 0)), V((-3.2, 3.4, 1.0)), V((3.2, -3.6, 0))]

def hop_up(c):
    c.el = 50; paper(c)
    def plat(x, y, z, w, col, d=None):
        box(w, 1.0, .35, plastic(col), (x, y, z), bv=.05)
    plat(-1.8, -1.2, .3, 2.6, GREEN); plat(1.6, .3, 1.6, 2.2, BLUE); plat(-1.6, 1.4, 3.0, 2.2, GREEN)
    plat(1.7, 3.0, 4.4, 2.2, '#d9c9a0'); plat(-.2, 4.6, 5.9, 1.9, GREEN)
    pts = [V((-1.8 - .45, -1.2, .6 + i * .12)) for i in range(0)]
    zig = [V((-1.1 + (.35 if i % 2 else -.35), -1.2, .55 + i * .16)) for i in range(7)]
    tube(zig, .07, plastic(INK), smooth=False, res=2)
    box(1.0, .9, .12, plastic(INK), (-1.1, -1.2, 1.72), bv=.03)
    # the square, mid hop
    box(1.15, 1.15, 1.15, plastic(YELLOW), (0.3, -.1, 3.3), (0, 0, 14), bv=.1)
    c.fill = .96; c.focus = [V((-3.2, -1.8, 0)), V((3.0, 5.2, 6.4)), V((-3.2, 5.2, 6.4)), V((3.0, -1.8, 0))]

GAMES_F = {'rock-drift': rock_drift, 'star-defender': star_defender, 'sky-guard': sky_guard, 'bubble-pop': bubble_pop, 'tile-pop': tile_pop, 'hop-up': hop_up}
failed = []
for gid in (ARGS or list(GAMES_F)):
    try:
        c = reset()
        GAMES_F[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
