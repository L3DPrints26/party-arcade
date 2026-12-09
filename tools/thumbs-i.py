# 3D box art for slide-tiles, peg-solitaire, flood-it, pipe-fit, mastermind, tangram: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-i.py -- [id ...] [--size 512] [--samples 64]
# Then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')] if '\nGAMES = {' in src else src[:src.index('# ---------------------------------------------------------------- the games')]
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')   # CPU only
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

PAPER, INK = ('#fbf8ef', '#cfc6b0'), '#1a1a1a'
RED, BLUE, YEL, GRN, PUR, ORG, TEAL = '#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88'

def table(c, el=50, az=-16):
    c.el = el; c.az = az; c.bg = PAPER; c.amb = .5; c.key = 2.4; c.rim = 1.0; c.fill = .93
    floor(matte('#e9e3d3'))

def slide_tiles(c):
    table(c, 54, -14)
    box(6.5, 6.5, .35, mat('#2b2a27', .5), (0, 0, .175), bv=.12)
    cols = [RED, YEL, BLUE, GRN, PUR, ORG, TEAL, '#f6f1e4']
    grid = [[1, 2, 3], [4, 5, 6], [7, 0, 8]]
    for r in range(3):
        for k in range(3):
            n = grid[r][k]
            if not n: continue
            x, y = (k - 1) * 2.0, (1 - r) * 2.0
            dy = -.5 if n == 8 else 0                       # one tile mid slide into the gap
            dz = .12 if n == 8 else 0
            box(1.88, 1.88, .55, plastic(cols[n - 1]), (x, y + dy, .62 + dz), (0, 0, -4 if n == 8 else 0), bv=.14)
            text(str(n), 1.1, matte('#faf8f3' if n != 8 else INK), (x, y + dy, .95 + dz), (0, 0, 0), depth=.04)

def peg_solitaire(c):
    table(c, 52, -12)
    pts = [(-3.6, -3.1), (3.6, -3.1), (0, 3.4)]
    prism(pts, .4, mat('#b08a55', .45), (0, -.15, .2), bv=.12)
    spots = [(r, k) for r in range(5) for k in range(r + 1)]
    full = {(0, 0), (1, 0), (2, 1), (3, 0), (3, 3), (4, 1), (4, 4), (2, 2), (4, 2)}
    for r, k in spots:
        x, y = (k - r / 2) * 1.5, 2.2 - r * 1.3
        cyl(.34, .1, mat('#5b4326', .6), (x, y, .4), bv=.02)
        if (r, k) in full:
            cyl(.38, .5, plastic(BLUE), (x, y, .65), bv=.12)
            sphere(.3, plastic(BLUE), (x, y, .95), scale=(1, 1, .6))
    # a peg lifted in the middle of a jump
    cyl(.38, .5, plastic(RED), (.4, .3, 1.5), bv=.12); sphere(.3, plastic(RED), (.4, .3, 1.8), scale=(1, 1, .6))

def flood_it(c):
    table(c, 52, -14)
    pal = {'0': BLUE, '1': YEL, '2': RED, '3': GRN}
    rows = ['00112', '01122', '11223', '12233', '22333']
    box(5.5, 5.5, .3, mat('#2b2a27', .5), (0, 0, .15), bv=.1)
    reg = {(0, 0), (0, 1), (1, 0)}
    for r in range(5):
        for k in range(5):
            up = (r, k) in reg
            box(.99, .99, .55 if up else .3, mat(pal[rows[r][k]], .4, coat=.2 if up else 0), (k - 2, 2 - r, .45 if up else .38), bv=.06)

def pipe_fit(c):
    table(c, 54, -14)
    box(6.3, 6.3, .3, mat('#2b2a27', .5), (0, 0, .15), bv=.1)
    arms = {(0, 0): 'E', (0, 1): 'WS', (0, 2): 'S', (1, 0): 'S', (1, 1): 'NES', (1, 2): 'NW', (2, 0): 'NE', (2, 1): 'WE', (2, 2): 'W'}
    d = {'N': (0, 1), 'S': (0, -1), 'E': (1, 0), 'W': (-1, 0)}
    for r in range(3):
        for k in range(3):
            x, y = (k - 1) * 2.0, (1 - r) * 2.0
            box(1.94, 1.94, .1, matte('#f6f1e4'), (x, y, .35), bv=.02)
            for a in arms[(r, k)]:
                dx, dy = d[a]
                box(.52 + abs(dx) * .46, .52 + abs(dy) * .46, .34, plastic(BLUE), (x + dx * .5, y + dy * .5, .55), bv=.1)
            sphere(.3, plastic(BLUE), (x, y, .62), scale=(1, 1, .8))
    sphere(.62, plastic(ORG), (-2, 2, .95)); cyl(.2, .2, matte(INK), (-2, 2, 1.45), bv=.04)
    for (x, y) in ((0, 2), (-2, -2), (2, -2)):
        cyl(.5, .3, plastic('#f6f1e4'), (x * 1.0, y * 1.0, .75), bv=.06)

def mastermind(c):
    table(c, 50, -14)
    box(6.6, 6.0, .35, mat('#3b2c1b', .5), (0, 0, .175), bv=.12)
    cols = [RED, BLUE, YEL, GRN, PUR, ORG]
    rows = [[0, 1, 2, 1], [3, 0, 1, 2], [1, 2, 0, 3]]
    fb = [[2, 1], [1, 2], [4, 0]]
    for r in range(3):
        y = .9 - r * 1.5
        for k in range(4):
            x = -2.0 + k * 1.15
            cyl(.42, .12, mat('#241a0f', .6), (x, y, .38), bv=.02)
            cyl(.4, .5, plastic(cols[rows[r][k]]), (x, y, .65), bv=.1); sphere(.34, plastic(cols[rows[r][k]]), (x, y, .85), scale=(1, 1, .55))
        for i in range(4):
            x, yy = 2.55 + (i % 2) * .5, y + .25 - (i // 2) * .5
            cyl(.17, .3, plastic('#111111' if i < fb[r][0] else '#f6f1e4') if i < fb[r][0] + fb[r][1] else mat('#241a0f', .6), (x, yy, .5), bv=.04)
    # the hidden code behind a shield
    box(5.1, 1.0, .5, plastic('#c9c3b2'), (-.55, 2.35, .6), bv=.12)
    for k in range(4): box(.28, .28, .06, matte(INK), (-2.0 + k * 1.15, 2.35, .88), (0, 0, 45), bv=.01)

def tangram(c):
    table(c, 56, 0)
    data = [[0, [[4, 2.828], [4, 6.828], [0, 2.828]]], [1, [[5.414, 8.243], [5.414, 4.243], [9.414, 8.243]]], [2, [[0, 2.828], [2.828, 0], [2.828, 2.828]]],
            [3, [[8, 9.657], [6.586, 8.243], [9.414, 8.243]]], [4, [[1.414, 1.414], [0, 0], [2.828, 0]]], [5, [[8.243, 4.243], [6.828, 5.657], [5.414, 4.243], [6.828, 2.828]]],
            [6, [[5.414, 8.243], [4, 6.828], [4, 4], [5.414, 5.414]]]]
    cols = [BLUE, GRN, YEL, RED, ORG, PUR, TEAL]
    cx, cy = 4.7, 4.8; s = .66
    for i, pts in data:
        p = [((x - cx) * s, (cy - y) * s) for x, y in pts]
        lift = .55 if i == 5 else 0                         # one piece lifted out of place
        off = (.9, -.5) if i == 5 else (0, 0)
        p = [(x + off[0], y + off[1]) for x, y in p]
        prism(p, .34, plastic(cols[i]), (0, 0, .35 + lift), bv=.04)
    c.az = -10; c.fill = .84

GAMES_I = {'slide-tiles': slide_tiles, 'peg-solitaire': peg_solitaire, 'flood-it': flood_it, 'pipe-fit': pipe_fit, 'mastermind': mastermind, 'tangram': tangram}
failed = []
for gid in (ARGS or list(GAMES_I)):
    try:
        c = reset()
        GAMES_I[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
