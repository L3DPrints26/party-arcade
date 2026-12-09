# 3D box art for flap-gap, helix-drop, color-gate, pattern-memory, quick-hands, orbit-sling: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-l.py -- [id ...] [--size 512] [--samples 48]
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

def sector(r0, r1, a0, a1, depth, m, loc, n=8):
    """a ring slice between radii r0 and r1, from angle a0 to a1 (degrees), flat on XY, extruded up."""
    outer = [(r1 * math.cos(rad(a0 + (a1 - a0) * i / n)), r1 * math.sin(rad(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    inner = [(r0 * math.cos(rad(a1 - (a1 - a0) * i / n)), r0 * math.sin(rad(a1 - (a1 - a0) * i / n))) for i in range(n + 1)]
    return prism(outer + inner, depth, m, loc, bv=.03)

def arrow_pts(s=1.0):
    return [(1.0 * s, 0), (-.8 * s, .72 * s), (-.8 * s, -.72 * s)]

def flap_gap(c):
    c.el = 16; c.az = 24; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#e9e4d6'))
    cols = ['#4d8a5c', '#d67d2c', '#3b6ea8']
    for i, (x, g0, g1) in enumerate([(-3.4, 2.4, 4.9), (0.2, 3.5, 6.0), (3.8, 1.7, 4.2)]):
        box(1.5, 1.5, g0, plastic(cols[i]), (x, 0, g0 / 2), bv=.04)
        box(1.5, 1.5, 8.2 - g1, plastic(cols[i]), (x, 0, g1 + (8.2 - g1) / 2), bv=.04)
        box(1.62, 1.62, .28, plastic(INK), (x, 0, g0 + .05), bv=.02)
        box(1.62, 1.62, .28, plastic(INK), (x, 0, g1 - .05), bv=.02)
    box(12.6, 2.4, .5, plastic('#8b867b'), (.2, 0, 8.45), bv=.04)
    cyl(.8, 1.9, plastic('#ffffff'), (-1.5, -1.2, 4.1), (0, 90, 0), bv=.05, seg=3)
    cyl(.45, .5, plastic(INK), (-.45, -1.2, 4.1), (0, 90, 0), bv=.03, seg=3)
    c.focus = [V((-4.6, -1.4, 0)), V((5.0, 1.4, 0)), V((-4.6, 1.4, 8.8)), V((5.0, -1.4, 8.8))]

def helix_drop(c):
    c.el = 20; c.az = 18; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    cyl(.95, 7.4, matte('#ece7da'), (0, 0, 3.7), bv=.04)
    rings = [[0, 0, 0, 0, 2, 2, 1, 1, 0, 0, 0, 0], [0, 2, 0, 0, 0, 0, 0, 1, 1, 0, 2, 0], [0, 0, 1, 1, 0, 0, 2, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 1, 1, 0, 2, 2, 0, 0]]
    for i, cells in enumerate(rings):
        z = .9 + i * 1.8
        for j, t in enumerate(cells):
            if t == 1: continue
            col = INK if t == 2 else '#4d8a5c'
            a0 = j * 30 + i * 37
            sector(.9, 2.9, a0, a0 + 30, .42, plastic(col), (0, 0, z))
    sphere(.55, plastic('#c4503e'), (0, -1.9, 7.3), seg=48)
    c.focus = [V((-3.0, -3.0, 0)), V((3.0, 3.0, 0)), V((-3.0, 3.0, 8.0)), V((3.0, -3.0, 8.0))]

def color_gate(c):
    c.el = 44; c.az = 14; c.bg = PAPER_BG; c.fill = .9
    floor(matte('#e9e4d6'))
    bars = [(4.4, '#3b6ea8', 1.2), (1.4, '#e3b23c', .9), (-1.6, '#c4503e', 1.4)]
    for y, col, h in bars:
        box(8.6, h, .6, plastic(col), (0, y, .3), bv=.05)
        for k in range(5):
            x = -3.4 + k * 1.7
            if col == '#3b6ea8': box(.36, .36, .06, matte('#faf8f3'), (x, y, .62), bv=0)
            elif col == '#c4503e': cyl(.2, .06, matte('#faf8f3'), (x, y, .62), bv=0, seg=24)
            else: cyl(.24, .06, matte('#faf8f3'), (x, y, .62), (0, 0, 0), bv=0, seg=3)
    sphere(.85, plastic('#c4503e'), (0, -4.4, .85), seg=56)
    cyl(.28, .1, matte('#faf8f3'), (0, -4.4, 1.68), bv=0, seg=32)
    c.focus = [V((-4.6, -5.4, 0)), V((4.6, -5.4, 0)), V((-4.6, 5.2, 0)), V((4.6, 5.2, 1.0)), V((0, -4.4, 1.8))]

def pattern_memory(c):
    c.el = 42; c.az = 16; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#e9e4d6'))
    box(8.2, 8.2, .3, matte('#faf8f3'), (0, 0, .15), bv=.05)
    pads = [(-2.05, 2.05, '#c4503e', .5), (2.05, 2.05, '#3b6ea8', 1.0), (-2.05, -2.05, '#e3b23c', .5), (2.05, -2.05, '#4d8a5c', .5)]
    for x, y, col, h in pads:
        box(3.6, 3.6, h, plastic(col), (x, y, .3 + h / 2), bv=.05)
        box(3.6, .16, .06, plastic(INK), (x, y + 1.8, .3 + h), bv=0); box(3.6, .16, .06, plastic(INK), (x, y - 1.8, .3 + h), bv=0)
        box(.16, 3.6, .06, plastic(INK), (x + 1.8, y, .3 + h), bv=0); box(.16, 3.6, .06, plastic(INK), (x - 1.8, y, .3 + h), bv=0)
    cyl(1.0, .5, plastic('#ffffff'), (0, 0, 1.0), bv=.05)
    prism([(-.32, -.42), (.5, 0), (-.32, .42)], .12, plastic(INK), (0, 0, 1.3), bv=.01)
    c.focus = [V((-4.3, -4.3, 0)), V((4.3, -4.3, 0)), V((-4.3, 4.3, 0)), V((4.3, 4.3, 1.4))]

def quick_hands(c):
    c.el = 46; c.az = 14; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#e9e4d6'))
    for x, y in [(-2.35, 2.35), (2.35, 2.35), (-2.35, -2.35), (2.35, -2.35)]:
        box(4.4, 4.4, .3, matte('#ffffff'), (x, y, .15), bv=.05)
        box(4.4, .12, .34, matte(INK), (x, y + 2.2, .17), bv=0); box(4.4, .12, .34, matte(INK), (x, y - 2.2, .17), bv=0)
        box(.12, 4.4, .34, matte(INK), (x + 2.2, y, .17), bv=0); box(.12, 4.4, .34, matte(INK), (x - 2.2, y, .17), bv=0)
    # stop it
    box(3.4, .4, .16, matte('#e4dfd2'), (-2.35, 2.35, .38), bv=.02); box(1.0, .6, .24, plastic('#4d8a5c'), (-3.0, 2.35, .42), bv=.03); box(.2, 1.2, .3, plastic(INK), (-2.0, 2.35, .48), bv=.02)
    # go
    cyl(1.4, .4, plastic('#4d8a5c'), (2.35, 2.35, .5), bv=.04, seg=64)
    # hop
    box(3.6, .1, .06, matte(INK), (-2.35, -2.35, .36), bv=0); box(.7, .8, .8, plastic('#c4503e'), (-1.4, -2.35, .7), bv=.05); box(.6, .6, .6, plastic('#ffffff'), (-3.2, -2.35, 1.3), bv=.05)
    # biggest
    cyl(.5, .3, plastic('#e3b23c'), (1.4, -2.9, .45), bv=.03); cyl(.95, .3, plastic('#3b6ea8'), (3.0, -2.2, .45), bv=.03); cyl(.4, .3, plastic('#c4503e'), (2.2, -1.5, .45), bv=.03)
    c.focus = [V((-4.6, -4.6, 0)), V((4.6, -4.6, 0)), V((-4.6, 4.6, 0)), V((4.6, 4.6, 1.0))]

def orbit_sling(c):
    c.el = 52; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#e9e4d6'))
    ink = matte(INK)
    def anchor(x, y, R, body, goal=False):
        torus(R, .07, ink, (x, y, .09))
        cyl(.62 if goal else .42, .3, plastic(body), (x, y, .17), bv=.04)
        if goal: cyl(.25, .34, plastic('#ffffff'), (x, y, .2), bv=.02)
    anchor(-2.5, -2.7, 1.7, '#3b6ea8'); anchor(2.4, -.4, 1.5, '#3b6ea8'); anchor(-1.4, 3.0, 1.6, '#4d8a5c', True)
    for i in range(6):
        t = i / 5
        sphere(.1, ink, (-1.2 + 1.7 * t, -2.4 + 1.1 * t, .2), seg=16)
    e = empty((.95, -1.0, .45), (0, 0, 33))
    prism([(.6, 0), (-.45, .42), (-.45, -.42)], .3, plastic('#d67d2c'), (0, 0, 0), bv=.03, parent=e)
    prism(star(8, .62, .42), .3, ink, (3.3, 3.2, .27), bv=.02)
    prism(star(8, .62, .42), .3, ink, (-3.7, .5, .27), bv=.02)
    c.focus = [V((-4.4, -4.6, 0)), V((4.4, -4.6, 0)), V((-4.4, 5.0, 0)), V((4.4, 5.0, 0.6))]

GAMES_L = {'flap-gap': flap_gap, 'helix-drop': helix_drop, 'color-gate': color_gate, 'pattern-memory': pattern_memory, 'quick-hands': quick_hands, 'orbit-sling': orbit_sling}
failed = []
for gid in (ARGS or list(GAMES_L)):
    try:
        c = reset()
        GAMES_L[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
