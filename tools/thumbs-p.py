# 3D box art for territory-war, lane-defense, auto-squads, gear-works, frontier: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-p.py -- [id ...] [--size 512] [--samples 48]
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

def gear(r, teeth, depth, col, loc):
    pts = []
    for i in range(teeth * 4):
        a = 2 * math.pi * i / (teeth * 4); rr = r if (i % 4) in (0, 1) else r * .8
        pts.append((rr * math.cos(a), rr * math.sin(a)))
    prism(pts, depth, plastic(col), loc, bv=.04)
    cyl(r * .3, depth + .05, plastic('#f7f3ea'), (loc[0], loc[1], loc[2] + .02), bv=.02)

def territory_war(c):
    c.el = 46; c.az = 18; c.bg = PAPER_BG; c.fill = .9
    floor(matte('#e9e4d6'))
    nodes = [(-3.2, -2.2, '#c4503e'), (-.4, -2.6, '#c4503e'), (2.8, -1.8, '#3b6ea8'), (-2.6, 1.0, '#c4503e'), (.2, .4, '#4d8a5c'), (3.0, 1.6, '#3b6ea8'), (-.8, 3.2, '#4d8a5c'), (2.2, 3.8, '#3b6ea8')]
    links = [(0, 1), (1, 2), (0, 3), (1, 4), (3, 4), (4, 5), (2, 5), (3, 6), (4, 6), (5, 7), (6, 7), (4, 2)]
    for a, b in links:
        (x0, y0, _), (x1, y1, _) = nodes[a], nodes[b]
        L = math.hypot(x1 - x0, y1 - y0)
        box(L, .22, .14, plastic(INK), ((x0 + x1) / 2, (y0 + y1) / 2, .1), rot=(0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))), bv=.02)
    for i, (x, y, col) in enumerate(nodes):
        cyl(.8, .5, plastic(col), (x, y, .25), bv=.05)
        cyl(.8, .12, plastic(INK), (x, y, .56), bv=.01, seg=64)
        for k in range(1 + i % 3):
            cyl(.14, .24, plastic('#ffffff'), (x - .26 + k * .26, y, .72), bv=.02, seg=24)
    c.focus = [V((-4.4, -3.6, 0)), V((4.2, -3.6, 0)), V((-4.4, 5.0, 0)), V((4.2, 5.0, 0))]

def lane_defense(c):
    c.el = 40; c.az = 14; c.bg = PAPER_BG; c.fill = .9
    floor(matte('#e9e4d6'))
    for r in range(3):
        box(9.4, 1.9, .18, matte('#f1ede3' if r % 2 else '#e3ddcd'), (0, (r - 1) * 2.0, .09), bv=.02)
    cyl(.62, .9, plastic('#4d8a5c'), (-3.8, -2.0, .6), bv=.05)
    cyl(.22, 1.0, plastic(INK), (-3.0, -2.0, .8), (0, 90, 0), bv=.03)
    box(1.1, 1.1, 1.3, plastic('#3b6ea8'), (-3.6, 0, .8), bv=.06)
    sphere(.7, plastic('#e3b23c'), (-3.7, 2.0, .9), seg=40)
    prism([(0, .9), (.8, -.7), (-.8, -.7)], .9, plastic('#c4503e'), (3.0, -2.0, .3), bv=.05)
    prism([(0, .9), (.8, -.7), (-.8, -.7)], .9, plastic('#c4503e'), (4.0, 0, .3), bv=.05)
    box(.9, .9, 1.0, plastic('#76589e'), (1.4, 2.0, .7), bv=.05)
    sphere(.2, plastic(INK), (-1.8, -2.0, .8), seg=24)
    c.focus = [V((-4.8, -3.2, 0)), V((4.8, -3.2, 0)), V((-4.8, 3.2, 0)), V((4.8, 3.2, 1.2))]

def auto_squads(c):
    c.el = 42; c.az = 16; c.bg = PAPER_BG; c.fill = .9
    floor(matte('#e9e4d6'))
    for i in range(4):
        for j in range(2):
            box(1.9, 1.9, .16, matte('#f1ede3' if (i + j) % 2 else '#e3ddcd'), ((i - 1.5) * 2.0, (j - .5) * 2.0, .08), bv=.02)
    cyl(.65, .9, plastic('#3b6ea8'), (-3.0, -1.0, .6), bv=.05)
    box(1.0, 1.0, 1.0, plastic('#3b6ea8'), (-1.0, -1.0, .65), bv=.05)
    prism([(0, .9), (.8, -.7), (-.8, -.7)], 1.0, plastic('#3b6ea8'), (1.0, -1.0, .3), bv=.05)
    prism([(0, 1.0), (1.0, 0), (0, -1.0), (-1.0, 0)], 1.1, plastic('#c4503e'), (-1.0, 1.0, .35), bv=.05)
    box(1.0, 1.0, 1.0, plastic('#c4503e'), (1.0, 1.0, .65), bv=.05)
    cyl(.65, .9, plastic('#c4503e'), (3.0, 1.0, .6), bv=.05)
    sphere(.4, plastic('#e3b23c'), (3.0, -1.0, 1.0), seg=32)
    c.focus = [V((-4.2, -2.4, 0)), V((4.2, -2.4, 0)), V((-4.2, 2.4, 0)), V((4.2, 2.4, 1.2))]

def gear_works(c):
    c.el = 38; c.az = 12; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    gear(2.1, 12, .6, '#e3b23c', (-1.8, 0.4, .3))
    gear(1.5, 9, .6, '#3b6ea8', (1.5, -1.0, .3))
    gear(1.1, 8, .6, '#c4503e', (2.4, 1.9, .3))
    gear(.9, 7, .6, '#4d8a5c', (-3.8, -1.9, .3))
    box(1.8, 1.2, .5, plastic('#efe9d8'), (3.4, -2.6, .25), bv=.04)
    c.focus = [V((-4.8, -3.2, 0)), V((4.6, -3.4, 0)), V((-4.8, 3.2, 0)), V((4.6, 3.2, 1.2))]

def frontier(c):
    c.el = 44; c.az = 16; c.bg = PAPER_BG; c.fill = .9
    floor(matte('#e9e4d6'))
    for i in range(5):
        for j in range(4):
            box(1.8, 1.8, .16, matte('#f1ede3' if (i + j) % 2 else '#e3ddcd'), ((i - 2) * 1.9, (j - 1.5) * 1.9, .08), bv=.02)
    box(1.0, 1.0, 1.0, plastic('#c4503e'), (-3.8, -2.85, .66), bv=.05)
    prism([(0, 1.0), (.9, -.7), (-.9, -.7)], 1.4, plastic('#c4503e'), (-3.8, -2.85, 1.2), bv=.04)
    prism([(0, .9), (.9, -.6), (-.9, -.6)], 1.2, plastic('#4d8a5c'), (0, .95, .3), bv=.05)
    prism([(0, .7), (.7, 0), (0, -.7), (-.7, 0)], 1.0, plastic('#e3b23c'), (1.9, -.95, .3), bv=.05)
    cyl(.55, .9, plastic('#3b6ea8'), (3.8, 2.85, .6), bv=.05)
    box(1.0, 1.0, 1.0, plastic('#3b6ea8'), (-.5, 2.8, .66), bv=.05)
    c.focus = [V((-5.0, -3.8, 0)), V((5.0, -3.8, 0)), V((-5.0, 3.8, 0)), V((5.0, 3.8, 1.2))]

GAMES_P = {'territory-war': territory_war, 'lane-defense': lane_defense, 'auto-squads': auto_squads, 'gear-works': gear_works, 'frontier': frontier}
failed = []
for gid in (ARGS or list(GAMES_P)):
    try:
        c = reset()
        GAMES_P[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
