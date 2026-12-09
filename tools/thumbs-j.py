# 3D box art for card-climb, dungeon-squares, chain-reaction, rail-builder, merge-grove: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-j.py -- [id ...] [--size 512] [--samples 48]
# Then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')]
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

INK = '#1a1a1a'

def card_climb(c):
    c.el = 38; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .86
    floor(matte('#e9e4d6'))
    for i, (col, rz, x) in enumerate([('#4d8a5c', 16, -2.1), ('#3b6ea8', -14, 2.1), ('#c4503e', 0, 0)]):
        z = .06 + i * .07
        box(2.5, 3.6, .06, matte('#ffffff'), (x, 0, z), (0, 0, rz), bv=.02)
        box(2.5, .55, .07, plastic(col), (x, 1.5, z + .02), (0, 0, rz), bv=.02)
        box(.4, .4, .09, plastic('#e3b23c'), (x - .95, 1.5, z + .06), (0, 0, rz), bv=.02)
    sphere(.6, plastic('#c4503e'), (0, -.2, .75), seg=48)
    c.focus = [V((-3.6, -2.2, 0)), V((3.6, 2.2, 0)), V((-3.6, 2.2, .8)), V((3.6, -2.2, .8))]

def dungeon_squares(c):
    c.el = 50; c.az = 20; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    for x in range(-2, 3):
        for y in range(-2, 3):
            box(1.0, 1.0, .1, matte('#f3efe4' if (x + y) % 2 else '#e0d9c8'), (x * 1.0, y * 1.0, .05), bv=.01)
    for (x, y, w, h) in [(-2, 2, 2, 1), (1, 1, 1, 2), (-1, -1, 2, 1)]:
        box(w, h, .9, matte('#55524b'), (x + (w - 1) / 2, y + (h - 1) / 2, .5), bv=.04)
    box(.7, .7, .7, matte('#faf8f3'), (-2, -2, .45), bv=.05); sphere(.12, matte(INK), (-2, -2, .85))
    box(.6, .6, .6, plastic('#c4503e'), (0, 0, .4), bv=.05)
    sphere(.34, plastic('#d67d2c'), (2, -2, .45), seg=40)
    prism([(0, .4), (.36, -.3), (-.36, -.3)], .6, plastic('#4d8a5c'), (2, 1, .35), bv=.03)
    c.focus = [V((-2.6, -2.6, 0)), V((2.6, 2.6, 0)), V((-2.6, 2.6, 1)), V((2.6, -2.6, 1))]

def chain_reaction(c):
    c.el = 55; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    cols = ['#c4503e', '#3b6ea8', '#4d8a5c']
    grid = {(0, 0): (0, 2), (1, 0): (0, 1), (0, 1): (0, 1), (3, 0): (1, 2), (3, 1): (1, 2), (2, 2): (0, 3), (1, 3): (2, 2), (2, 3): (2, 1), (3, 3): (1, 1)}
    for x in range(4):
        for y in range(4):
            box(1.2, 1.2, .1, matte('#ffffff'), (x * 1.2 - 1.8, y * 1.2 - 1.8, .05), bv=.02)
            if (x, y) in grid:
                o, n = grid[(x, y)]
                offs = [[(0, 0)], [(-.2, 0), (.2, 0)], [(0, .2), (-.2, -.15), (.2, -.15)]][n - 1]
                for dx, dy in offs: sphere(.19, plastic(cols[o]), (x * 1.2 - 1.8 + dx, y * 1.2 - 1.8 + dy, .3), seg=40)
    c.focus = [V((-2.5, -2.5, 0)), V((2.5, 2.5, 0)), V((-2.5, 2.5, .6)), V((2.5, -2.5, .6))]

def rail_builder(c):
    c.el = 52; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .9
    floor(matte('#e8e2d2'))
    rail = matte('#2a2a2a'); tie = matte('#8a6a3c')
    def seg(x0, y0, x1, y1):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) / .35)
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / max(1, n); y = y0 + (y1 - y0) * i / max(1, n)
            horiz = abs(x1 - x0) > abs(y1 - y0)
            box(.12 if horiz else .9, .9 if horiz else .12, .06, tie, (x, y, .05), bv=.01)
        if abs(x1 - x0) > abs(y1 - y0):
            for s in (-.2, .2): box(abs(x1 - x0) + .1, .07, .1, rail, ((x0 + x1) / 2, y0 + s, .12), bv=.01)
        else:
            for s in (-.2, .2): box(.07, abs(y1 - y0) + .1, .1, rail, (x0 + s, (y0 + y1) / 2, .12), bv=.01)
    seg(-3, 2, 1, 2); seg(1, 2, 1, -2); seg(1, -2, 3.2, -2)
    box(1.1, .8, .6, plastic('#c4503e'), (-2.4, 2, .4), bv=.08)
    box(1.1, 1.1, .5, matte('#ffffff'), (1, 0, .3), bv=.05); box(.5, .5, .6, plastic('#c4503e'), (1, 0, .6), bv=.04)
    cyl(.5, .3, plastic('#3b6ea8'), (3.4, -2, .2), bv=.03)
    box(.9, .9, .6, matte('#a59f92'), (-1.6, -1.6, .35), (0, 0, 25), bv=.1)
    c.focus = [V((-3.6, -2.6, 0)), V((3.9, 2.8, 0)), V((-3.6, 2.8, .8)), V((3.9, -2.6, .8))]

def merge_grove(c):
    c.el = 48; c.az = 15; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    for x in range(-2, 3):
        for y in range(-2, 3):
            box(1.0, 1.0, .1, matte('#f3efe4' if (x + y) % 2 else '#e0d9c8'), (x, y, .05), bv=.01)
    sphere(.3, plastic('#c4503e'), (-1, 1, .45), seg=40); sphere(.3, plastic('#c4503e'), (0, 1, .45), seg=40)
    box(.6, .6, .6, plastic('#8a867b'), (-2, -1, .4), bv=.05)
    prism([(0, .5), (.55, -.4), (-.55, -.4)], .8, plastic('#d67d2c'), (1.5, 0, .5), bv=.04)
    sphere(.5, plastic('#3b6ea8'), (0, -1.5, .6), scale=(1, 1, 1.3), seg=40)
    cyl(.5, 1.0, plastic('#4d8a5c'), (2, -2, .6), bv=.05, seg=6)
    c.focus = [V((-2.6, -2.6, 0)), V((2.6, 2.6, 0)), V((-2.6, 2.6, 1)), V((2.6, -2.6, 1.2))]

GAMES_J = {'card-climb': card_climb, 'dungeon-squares': dungeon_squares, 'chain-reaction': chain_reaction, 'rail-builder': rail_builder, 'merge-grove': merge_grove}
failed = []
for gid in (ARGS or list(GAMES_J)):
    try:
        c = reset()
        GAMES_J[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
