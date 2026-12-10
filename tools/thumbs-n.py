# 3D box art for tile-beats, dodge-field, lane-runner, gravity-flip, zig-zag, brick-builder: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-n.py -- [id ...] [--size 512] [--samples 64]
# Then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')]                      # helpers only, not the render loop
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')   # CPU only
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

INK = '#1a1a1a'
PAPER_BG = ('#f7f3ea', '#bdb6a4')

def focus_box(x0, y0, x1, y1, z1=1.0):
    return [V((x0, y0, 0)), V((x1, y0, 0)), V((x0, y1, 0)), V((x1, y1, z1))]

def tile_beats(c):
    c.el = 50; c.az = 0; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    box(8.6, 12.4, .3, matte('#faf8f3'), (0, 0, .15), bv=.05)
    for x in (-2, 0, 2): box(.08, 12.2, .05, matte('#d9d4c8'), (x, 0, .32), bv=0)
    for i in range(9): box(.62, .12, .05, matte(INK), (-4.0 + i * 1.0, -3.4, .32), bv=0)
    for x, y in [(3, 4.4), (-1, 1.7), (1, -.9), (-3, -1.6 + 4.1)]:
        box(1.84, 2.7, .55, plastic(INK), (x, y, .55), bv=.05)
    box(1.84, 2.7, .12, plastic('#3b6ea8'), (-3, -4.2, .36), bv=.03)       # the tile just played
    box(1.84, 2.7, .55, plastic(INK), (3, 1.0, .55), bv=.05)
    c.focus = focus_box(-4.3, -6.2, 4.3, 6.2, .8)

def dodge_field(c):
    c.el = 58; c.az = 0; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    box(9.0, 12.0, .3, matte('#faf8f3'), (0, 0, .15), bv=.05)
    # boss: an ink frame with a paper core
    box(1.7, 1.7, .5, plastic(INK), (0, 3.8, .55), (0, 0, 20), bv=.05)
    box(.95, .95, .56, matte('#faf8f3'), (0, 3.8, .57), (0, 0, 20), bv=.02)
    box(.4, .4, .6, plastic(INK), (0, 3.8, .6), (0, 0, 20), bv=.02)
    # ring of red bullets and two blue spiral arms
    for i in range(16):
        a = rad(i * 22.5 + 8)
        sphere(.34, plastic('#c4503e'), (math.cos(a) * 2.6, 3.8 + math.sin(a) * 2.6, .6), seg=28)
    for arm in range(2):
        for j in range(9):
            a = rad(arm * 180 + j * 24 + 10); r = 1.2 + j * .27
            sphere(.28, plastic('#3b6ea8'), (math.cos(a) * r, 3.8 + math.sin(a) * r, .55), seg=24)
    for x, y in [(-3.2, -.2), (-1.4, .9), (2.9, -.6), (1.1, -1.4)]:
        sphere(.3, plastic('#d67d2c'), (x, y, .55), seg=24)
    # player
    cyl(.38, .5, plastic(INK), (.2, -4.2, .55), bv=.04, seg=40)
    cyl(.15, .52, matte('#faf8f3'), (.2, -4.2, .57), bv=0, seg=24)
    c.focus = focus_box(-4.5, -6.0, 4.5, 6.0, 1.0)

def lane_runner(c):
    c.el = 25; c.az = 0; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#e9e4d6'))
    box(7.4, 22, .3, matte('#fdfcf8'), (0, 7, .15), bv=.04)
    for x in (-1.2, 1.2):
        for i in range(8): box(.1, 1.0, .05, matte('#d9d4c8'), (x, -3 + i * 2.3, .32), bv=0)
    for x in (-3.7, 3.7): box(.16, 22, .35, matte(INK), (x, 7, .3), bv=.02)
    box(2.0, 1.4, 1.5, plastic('#c4503e'), (-2.4, 3.0, 1.05), bv=.05)                    # block
    box(2.0, 1.0, .5, plastic('#d67d2c'), (2.4, 1.2, .55), bv=.05)                       # low bar
    for sx in (-.95, .95): box(.14, .14, 2.3, matte(INK), (sx, 6.6, 1.45), bv=0)         # high gate
    box(2.2, .5, .8, plastic('#76589e'), (0, 6.6, 2.0), bv=.04)
    box(2.0, 6.0, 1.7, plastic('#3b6ea8'), (2.4, 9.5, 1.15), bv=.05)                     # train
    for k in range(5): cyl(.28, .1, plastic('#e3b23c'), (-2.4, -.2 + k * 1.0 - 1.3, .75), (90, 0, 0), bv=.02, seg=32)
    box(1.1, 1.1, 1.1, plastic(INK), (0, -3.3, .85), bv=.06)
    box(.7, .12, .4, matte('#faf8f3'), (0, -3.86, 1.0), bv=0)
    c.focus = [V((-3.8, -4.4, 0)), V((3.8, -4.4, 0)), V((-3.8, 13.0, 0)), V((3.8, 13.0, 2.4))]

def gravity_flip(c):
    c.el = 30; c.az = 12; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#e9e4d6'))
    box(1.6, 12, 6.2, plastic(INK), (-3.8, 0, 3.1), bv=.05)
    box(1.6, 12, 6.2, plastic(INK), (3.8, 0, 3.1), bv=.05)
    box(6.0, 12, .2, matte('#faf8f3'), (0, 0, .1), bv=0)
    # spikes point inward from both walls
    for y, z, side in [(-3.6, 4.4, -1), (1.0, 1.8, -1), (3.4, 4.6, 1), (-.6, 2.4, 1), (-4.5, 1.2, 1)]:
        prism([(0, .6), (0, -.6), (side * -1.1, 0)], .9, plastic('#c4503e'), (side * 3.0, y, z), (90, 0, 0), bv=.02)
    box(1.1, 1.1, 1.1, plastic('#e3b23c'), (1.4, -1.6, 2.7), (20, 18, 28), bv=.06)
    for k in range(4): box(.9 - k * .1, .9 - k * .1, .9 - k * .1, matte('#d9d4c8'), (1.9 + k * .35, -1.6 - k * .85, 2.2 - k * .3), (20, 18, 28), bv=.04)
    c.focus = [V((-4.6, -6.2, 0)), V((4.6, -6.2, 0)), V((-4.6, 6.2, 6.4)), V((4.6, 6.2, 6.4))]

def zig_zag(c):
    c.el = 44; c.az = 30; c.bg = PAPER_BG; c.fill = .8
    floor(matte('#cfc9ba'))
    W = 2.4
    pts = [(0, 0), (8, 0), (8, 7), (1, 7), (1, 13)]
    pieces = []                                  # (centre x, centre y, size x, size y): corner squares and the straights between them, never overlapping
    for i, (x, y) in enumerate(pts):
        pieces.append((x, y, W, W))
        if i:
            px, py = pts[i - 1]
            L = abs(x - px) + abs(y - py) - W
            if L > .01: pieces.append(((x + px) / 2, (y + py) / 2, L if y == py else W, L if x == px else W))
    for cx, cy, sx, sy in pieces: box(sx + .2, sy + .2, .56, matte(INK), (cx, cy, .28), bv=.03)
    for cx, cy, sx, sy in pieces: box(sx, sy, .2, matte('#faf8f3'), (cx, cy, .5), bv=.0)
    sphere(.62, plastic(INK), (5.2, 0, 1.22), seg=48)
    sphere(.26, matte('#faf8f3'), (5.0, -.4, 1.62), seg=24)
    box(.62, .62, .62, plastic('#d67d2c'), (8, 3.6, 1.2), (45, 35, 0), bv=.04)
    box(.62, .62, .62, plastic('#d67d2c'), (4.5, 7, 1.2), (45, 35, 0), bv=.04)
    c.focus = [V((-1.4, -1.6, 0)), V((9.4, -1.6, 0)), V((9.4, 8.4, 1.5)), V((-.2, 14.4, 1.5)), V((2.4, 14.4, 0))]

def brick_builder(c):
    c.el = 46; c.az = 0; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    box(10.2, 11.6, .3, matte('#faf8f3'), (0, 0, .15), bv=.05)
    cols = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#3b6ea8']
    for r in range(5):
        for k in range(6):
            if r == 3 and k in (2, 3): continue
            x = -4.0 + k * 1.6; y = 4.6 - r * .95
            box(1.5, .85, .6, plastic(cols[r]), (x + .0, y, .6), bv=.05)
    box(1.5, .85, .6, metal('#9a968c', .35), (-.8, 1.8, .6), bv=.05)
    box(1.5, .85, .6, plastic('#e3b23c'), (.8, 1.8, .6), bv=.05)
    sphere(.34, plastic(INK), (2.0, -1.0, .66), seg=40)
    for i in range(4): sphere(.08, matte(INK), (1.3 - i * .35, -1.0 + (3 - i) * -.0 - (i * .5), .4), seg=12)
    box(3.0, .5, .5, plastic(INK), (.4, -4.6, .55), bv=.06)
    c.focus = focus_box(-4.9, -5.6, 4.9, 5.6, 1.0)

GAMES_N = {'tile-beats': tile_beats, 'dodge-field': dodge_field, 'lane-runner': lane_runner, 'gravity-flip': gravity_flip, 'zig-zag': zig_zag, 'brick-builder': brick_builder}
failed = []
for gid in ([a for a in ARGS if a in GAMES_N] or list(GAMES_N)):
    try:
        c = reset()
        GAMES_N[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
