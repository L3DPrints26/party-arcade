# 3D box art for blast-grid, paint-turf, pong-four, tug-tap, grid-tag: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-h.py -- [id ...] [--size 512] [--samples 96]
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

PAPER, INK = '#f3efe4', '#1a1a1a'

def blast_grid(c):
    c.el = 56; c.az = 0; c.bg = ('#e8c36a', '#4a3a10'); c.fill = .9
    floor(matte(PAPER))
    for i in range(-3, 4):
        box(.03, 9, .01, matte('#ddd7c8'), (i * 1.2, 0, .005), bv=0); box(9, .03, .01, matte('#ddd7c8'), (0, i * 1.2, .005), bv=0)
    pil, crate = matte('#4a4741'), matte('#e4d6b4')
    cell = 1.2
    for gx in range(-3, 4):
        for gy in range(-3, 4):
            x, y = gx * cell, gy * cell
            if gx % 2 and gy % 2: box(1.1, 1.1, .7, pil, (x, y, .35), bv=.05)
    for gx, gy in [(-2, 1), (0, 1), (2, 1), (-3, 2), (-1, 2), (1, 2), (-2, -1), (0, -2), (2, -2), (3, -1), (-1, -3), (1, 0)]:
        x, y = gx * cell, gy * cell
        box(1.05, 1.05, .8, crate, (x, y, .4), bv=.07); box(1.1, .1, .1, matte(INK), (x, y, .82), (0, 0, 45), bv=.01); box(1.1, .1, .1, matte(INK), (x, y, .82), (0, 0, -45), bv=.01)
    # a blast in a plus shape
    for gx, gy in [(0, -1), (-1, 0), (1, 0), (2, 0), (0, 0)]:
        box(1.0, 1.0, .12, plastic('#e3b23c'), (gx * cell, gy * cell, .07), bv=.03); box(.7, .7, .14, plastic('#d67d2c'), (gx * cell, gy * cell, .1), bv=.03)
    sphere(.5, plastic(INK), (0, 0, .62), seg=48); cyl(.08, .35, matte('#6f6b63'), (.1, 0, 1.12), (0, 20, 0)); sphere(.1, plastic('#e3b23c'), (.18, 0, 1.3))
    for (x, y, col) in [(-3.6, -3.6, '#3b6ea8'), (3.6, 3.6, '#c4503e')]:
        box(.95, .95, .95, plastic(col), (x, y, .5), bv=.14); box(.36, .36, .16, plastic('#ffffff'), (x + .2, y, 1.0), bv=.05)
    c.focus = [V((-4.6, -4.6, 0)), V((4.6, 4.6, 0)), V((-4.6, 4.6, 1)), V((4.6, -4.6, 1))]

def paint_turf(c):
    c.el = 58; c.az = 0; c.bg = ('#8fc7a0', '#1d3a26'); c.fill = .9
    floor(matte(PAPER))
    cols = {'b': '#8fb0d6', 'r': '#e29a8d', 'g': '#8fc7a0', 'o': '#efb877', '.': '#f3efe4'}
    rows = ['bbbb.rrr', 'bbbbbrrr', 'bbbbbbrr', 'bb.b..rr', 'gg.gooo.', 'ggggoooo', 'ggggggoo', 'gggg.ooo']
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            box(1.05, 1.05, .1, matte(cols[ch]), ((i - 3.5) * 1.1, (3.5 - j) * 1.1, .05), bv=.02)
    for (i, j) in [(2, 3), (5, 3), (2, 6), (5, 6)]:
        box(.9, .9, .55, matte('#4a4741'), ((i - 3.5) * 1.1, (3.5 - j) * 1.1, .3), bv=.05)
    for (i, j, col) in [(1, 1, '#3b6ea8'), (6, 1, '#c4503e'), (1, 6, '#4d8a5c'), (6, 6, '#d67d2c')]:
        x, y = (i - 3.5) * 1.1, (3.5 - j) * 1.1
        box(.8, .8, .8, plastic(col), (x, y, .5), (0, 0, 10), bv=.12); box(.3, .3, .14, plastic('#ffffff'), (x + .18, y, .94), (0, 0, 10), bv=.04)
    c.focus = [V((-4.5, -4.5, 0)), V((4.5, 4.5, 0)), V((-4.5, 4.5, 1)), V((4.5, -4.5, 1))]

def pong_four(c):
    c.el = 60; c.az = 0; c.bg = ('#7fa4d6', '#162c47'); c.fill = .9
    floor(matte(PAPER))
    box(8.6, 8.6, .08, matte('#ffffff'), (0, 0, .04), bv=.02)
    for sx, sy, x, y in [(8.8, .3, 0, 4.4), (8.8, .3, 0, -4.4), (.3, 8.8, 4.4, 0), (.3, 8.8, -4.4, 0)]:
        box(sx, sy, .4, matte(INK), (x, y, .2), bv=.04)
    torus(1.6, .03, matte('#d9d4c8'), (0, 0, .09))
    box(2.4, .5, .5, plastic('#3b6ea8'), (.8, -3.9, .3), bv=.1); box(2.4, .5, .5, plastic('#c4503e'), (-.6, 3.9, .3), bv=.1)
    box(.5, 2.4, .5, plastic('#4d8a5c'), (-3.9, .4, .3), bv=.1); box(.5, 2.4, .5, plastic('#d67d2c'), (3.9, -.8, .3), bv=.1)
    sphere(.4, plastic(INK), (.9, 1.0, .5), seg=48); sphere(.14, plastic('#e3b23c'), (.9, 1.0, .88), seg=24)
    for i in range(3):
        box(.3, .3, .3, plastic('#3b6ea8'), (-.4 + i * .5, -3.1, .2), bv=.05); box(.3, .3, .3, plastic('#c4503e'), (.4 - i * .5, 3.1, .2), bv=.05)
    c.focus = [V((-4.6, -4.6, 0)), V((4.6, 4.6, 0)), V((-4.6, 4.6, 1)), V((4.6, -4.6, 1))]

def tug_tap(c):
    c.el = 52; c.az = 0; c.bg = ('#e08a7c', '#4a1a12'); c.fill = .9
    floor(matte(PAPER))
    box(4.4, 3.2, .16, matte('#b9cbe3'), (-2.2, 0, .08), bv=.03); box(4.4, 3.2, .16, matte('#efc0b8'), (2.2, 0, .08), bv=.03)
    box(8.8, .12, .24, matte(INK), (0, 0, .28), bv=.02); box(.1, 3.2, .2, matte(INK), (0, 0, .26), bv=.02)
    cyl(.12, 8.6, matte('#8a6240'), (0, 0, .48), (0, 90, 0), seg=24)
    box(.2, .2, 1.5, matte(INK), (1.3, 0, .9), bv=.03); box(.9, .08, .6, plastic('#e3b23c'), (1.75, 0, 1.45), bv=.03)
    for x, y, col in [(-3.6, -2.5, '#3b6ea8'), (-2.5, -2.5, '#4d8a5c'), (2.5, -2.5, '#d67d2c'), (3.6, -2.5, '#c4503e')]:
        box(.85, .85, .85, plastic(col), (x, y, .5), bv=.13); box(.3, .3, .14, plastic('#ffffff'), (x + .18, y, .92), bv=.04)
    for x, col in ((-1.2, '#3b6ea8'), (1.2, '#c4503e')):
        box(1.9, 1.1, .3, plastic('#ffffff'), (x, 2.6, .2), bv=.08); box(1.5, .7, .12, plastic(col), (x, 2.6, .4), bv=.04)
    c.focus = [V((-4.0, -3.0, 0)), V((4.0, 3.3, 0)), V((-4.0, 3.3, 1)), V((4.0, -3.0, 1.6))]

def grid_tag(c):
    c.el = 56; c.az = 0; c.bg = ('#e08a7c', '#4a1a12'); c.fill = .9
    floor(matte(PAPER))
    wall = matte('#4a4741')
    rows = ['#########', '#...#...#', '#.#.#.#.#', '#.#...#.#', '#.#####.#', '#.......#', '#.##.##.#', '#...#...#', '#########']
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch == '#': box(.98, .98, .9, wall, ((i - 4) * 1.0, (4 - j) * 1.0, .45), bv=.05)
    def sq(i, j, col, z=.62, big=False):
        s = .72 if big else .55
        box(s, s, s, plastic(col), ((i - 4) * 1.0, (4 - j) * 1.0, s / 2 + .02), bv=.1); box(.2, .2, .1, plastic('#ffffff'), ((i - 4) * 1.0 + .12, (4 - j) * 1.0, s + .04), bv=.03)
    sq(1, 1, '#3b6ea8'); sq(7, 7, '#4d8a5c'); sq(3, 5, '#d67d2c'); sq(5, 5, '#c4503e', big=True)
    torus(.62, .05, plastic('#c4503e'), (1.0, -1.0, .1))
    box(.4, .4, .12, plastic('#e3b23c'), (-1.0, -3.0, .08), bv=.03)
    c.focus = [V((-4.6, -4.6, 0)), V((4.6, 4.6, 0)), V((-4.6, 4.6, 1)), V((4.6, -4.6, 1))]

GAMES_H = {'blast-grid': blast_grid, 'paint-turf': paint_turf, 'pong-four': pong_four, 'tug-tap': tug_tap, 'grid-tag': grid_tag}
failed = []
for gid in (ARGS or list(GAMES_H)):
    try:
        c = reset()
        GAMES_H[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
