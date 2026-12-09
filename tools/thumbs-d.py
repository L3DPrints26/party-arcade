# 3D box art for tower-defense, light-cycles, maze-chase, road-hop, stack-tower: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-d.py -- [id ...] [--size 512] [--samples 96]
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

def tower_defense(c):
    c.el = 52; c.az = 0; c.bg = ('#6fa06b', '#1d3b26'); c.fill = .9
    floor(matte('#e8e2d2'))
    road = matte('#c9bd9c')
    # an S shaped road made of slabs
    pts = [(-3.2, 3.2), (-3.2, 1.2), (3.2, 1.2), (3.2, -1.2), (-3.2, -1.2), (-3.2, -3.2)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        box(abs(x1 - x0) + 1.3, abs(y1 - y0) + 1.3, .14, road, ((x0 + x1) / 2, (y0 + y1) / 2, .07), bv=.03)
    def base(x, y, col):
        box(1.25, 1.25, .5, matte('#ffffff'), (x, y, .25), bv=.08)
        box(1.25, 1.25, .08, matte(INK), (x, y, .52), bv=.02)
        return col
    base(-1.3, 2.4, 0); sphere(.38, plastic('#3b6ea8'), (-1.3, 2.4, .98), seg=48)
    cyl(.11, .9, plastic('#3b6ea8'), (-.95, 2.4, 1.08), (0, 90, 0))
    base(1.2, 0, 0); sphere(.46, plastic(INK), (1.2, 0, 1.02), seg=48)
    cyl(.17, 1.0, plastic(INK), (1.65, 0, 1.12), (0, 90, 0))
    base(-1.3, -2.4, 0)
    for a in (0, 60, 120): box(1.0, .14, .14, plastic('#2f8c88'), (-1.3, -2.4, .98), (0, 0, a), bv=.04)
    base(2.6, 3.0, 0); box(.5, .5, 1.1, plastic('#c4503e'), (2.6, 3.0, 1.1), (0, 0, 45), bv=.08)
    # foes walking the road
    for i, (x, y) in enumerate([(-3.2, 2.4), (-1.5, 1.2), (.4, 1.2), (3.2, .6), (1.6, -1.2)]):
        box(.6, .6, .6, plastic('#c4503e'), (x, y, .45), (0, 0, 8 * i), bv=.12)
    c.focus = [V((-4.2, 4.2, 0)), V((4.2, 4.2, 0)), V((-4.2, -4.2, 0)), V((4.2, -4.2, 1.6))]

def light_cycles(c):
    c.el = 56; c.az = 0; c.bg = ('#7fa4d6', '#1d2f4f'); c.fill = .9
    floor(matte(PAPER))
    for i in range(-5, 6):
        box(.03, 12, .01, matte('#ddd7c8'), (i * 1.0, 0, .005), bv=0); box(12, .03, .01, matte('#ddd7c8'), (0, i * 1.0, .005), bv=0)
    wall = lambda sx, sy, x, y, col: box(sx, sy, .55, plastic(col), (x, y, .275), bv=.07)
    blue, red = '#3b6ea8', '#c4503e'
    wall(.5, 5.2, -2.6, -.4, blue); wall(4.0, .5, -.85, 2.2, blue); wall(.5, 3.4, 1.15, .5, blue)
    wall(.5, 5.4, 2.8, 2.3, red); wall(3.6, .5, 1.25, -.4, red); wall(.5, 3.0, -.3, -1.9, red)
    for (x, y, col, rz) in [(1.15, -1.3, blue, 270), (-.3, -3.5, red, 270)]:
        e = empty((x, y, .55), (0, 0, rz))
        box(.9, 1.5, .5, plastic(INK), (0, 0, .25), bv=.14, parent=e)
        box(.62, 1.2, .3, plastic(col), (0, 0, .58), bv=.1, parent=e)
        box(.4, .4, .22, plastic('#ffffff'), (0, .35, .8), bv=.07, parent=e)
    c.focus = [V((-3.4, -4.4, 0)), V((3.6, 3.4, 0)), V((-3.4, 3.4, 0)), V((3.6, -4.4, 1))]

def maze_chase(c):
    c.el = 55; c.az = 0; c.bg = ('#4a6a9a', '#142238'); c.fill = .88
    floor(matte('#2f4a6d'))
    cream = matte('#f6f1e4')
    # corridors are cream slabs, walls are the dark floor left between them
    segs = [(-3, -3, 3, -3), (-3, 3, 3, 3), (-3, -3, -3, 3), (3, -3, 3, 3), (-3, 0, 3, 0), (0, -3, 0, 0)]
    for x0, y0, x1, y1 in segs:
        box(abs(x1 - x0) + 1.0, abs(y1 - y0) + 1.0, .12, cream, ((x0 + x1) / 2, (y0 + y1) / 2, .06), bv=.04)
    for x, y in [(-1.5, -3), (1.5, -3), (-1.5, 3), (1.5, 3), (-3, -1.5), (-3, 1.5), (3, -1.5), (3, 1.5), (1.5, 0), (-1.5, 0), (0, -1.5)]:
        box(.26, .26, .2, matte('#6f6b63'), (x, y, .2), bv=.05)
    box(.9, .9, .9, plastic('#e3b23c'), (-.2, 0, .6), (0, 0, 8), bv=.3)
    box(.2, .2, .2, plastic(INK), (.35, 0, .8), (0, 0, 45), bv=.03)
    cyl(.55, .9, plastic('#c4503e'), (2.4, 3.0, .6), seg=3, bv=.03)
    cyl(.5, .9, plastic('#76589e'), (-3.0, 3.0, .6), (0, 0, 45), seg=4, bv=.03)
    cyl(.5, .9, plastic('#2f8c88'), (3.0, -3.0, .6), seg=5, bv=.03)
    cyl(.48, .9, plastic('#d67d2c'), (-3.0, -3.0, .6), seg=6, bv=.03)
    c.focus = [V((-4.2, -4.2, 0)), V((4.2, 4.2, 0)), V((-4.2, 4.2, 1)), V((4.2, -4.2, 1))]

def road_hop(c):
    c.el = 50; c.az = 0; c.bg = ('#8fc7e8', '#2a5a3e'); c.fill = .92
    floor(matte('#9cc675'))
    rows = ['g', 'r', 'w', 'r', 'g']
    for i, k in enumerate(rows):
        y = (i - 2) * 1.5
        col = {'g': '#9cc675' if i % 2 else '#93bd6c', 'r': '#56565a', 'w': '#6aa6c9'}[k]
        box(8.5, 1.5, .2, matte(col), (0, y, .1), bv=0)
    for x in (-3.4, -2.6): pass
    for x, y, h in [(-3.2, -3, 1.0), (3.0, -3, .8), (-3.2, 3, .9), (2.6, 3, 1.1)]:
        box(.35, .35, .3, matte('#8a6240'), (x, y, .35), bv=.04); box(1.1, 1.1, h, matte('#4d8a5c'), (x, y, .5 + h / 2), bv=.1)
    box(1.7, .9, .55, plastic('#c4503e'), (-1.6, -1.5, .5), bv=.1); box(.8, .8, .45, plastic('#ffffff'), (-.9, -1.5, .9), bv=.08)
    box(1.7, .9, .55, plastic('#3b6ea8'), (2.1, 1.5 * 1 - 3.0 + 3.0 - 0, .5), bv=.1)
    box(2.4, .8, .3, plastic('#a9784e'), (-2.0, 0, .35), bv=.06); box(2.0, .8, .3, plastic('#a9784e'), (1.8, 0, .35), bv=.06)
    # the hopper: a white block with a comb and beak, mid hop
    e = empty((.2, -3.0, 1.0), (0, 0, 0))
    box(1.1, 1.1, 1.1, plastic('#ffffff'), (0, 0, 0), bv=.18, parent=e)
    box(.3, .5, .4, plastic('#c4503e'), (0, 0, .7), bv=.06, parent=e)
    box(.4, .35, .3, plastic('#d67d2c'), (0, .6, .1), bv=.05, parent=e)
    for s in (-1, 1): box(.14, .1, .14, plastic(INK), (s * .28, .56, .3), bv=.02, parent=e)
    c.focus = [V((-4.4, -4.2, 0)), V((4.4, 4.4, 0)), V((-4.4, 4.4, 1.6)), V((4.4, -4.2, 2))]

def stack_tower(c):
    c.el = 30; c.az = 40; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .84
    floor(matte('#e9e4d6'))
    cols = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#2f8c88', '#3b6ea8', '#76589e']
    offs = [(0, 0, 3.4, 3.4), (.15, 0, 3.2, 3.4), (-.2, .1, 3.1, 3.2), (.1, -.25, 2.9, 3.0), (-.1, .15, 2.8, 2.9), (.25, 0, 2.5, 2.8), (0, -.1, 2.5, 2.6)]
    for i, (col, (ox, oy, w, d)) in enumerate(zip(cols, offs)):
        box(w, d, .8, plastic(col), (ox, oy, .4 + i * .8), bv=.03)
    box(1.0, 2.6, .8, plastic('#76589e'), (2.4, .2, 6.5 + .1), (0, 0, 0), bv=.03)    # the slice that was just cut
    box(2.8, 2.8, .8, plastic('#f0b8c8'), (-.2, 0, 6.1), (0, 0, 0), bv=.03)
    c.focus = [V((-2.2, -2.2, 0)), V((2.2, 2.2, 0)), V((-2.2, 2.2, 0)), V((2.2, -2.2, 0)), V((0, 0, 7.3)), V((3.0, .2, 6.6))]

GAMES_D = {'tower-defense': tower_defense, 'light-cycles': light_cycles, 'maze-chase': maze_chase, 'road-hop': road_hop, 'stack-tower': stack_tower}
failed = []
for gid in (ARGS or list(GAMES_D)):
    try:
        c = reset()
        GAMES_D[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
