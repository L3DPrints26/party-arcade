# Box art for the platformer batch: previews/square-jump-cover.png and previews/beat-dash-cover.png.
# Reuses every helper of tools/render-thumbs.py (materials, box, prism, torus, camera, render) without editing it.
# Usage: blender -b -P tools/thumbs-c.py -- [id ...] [--size 512] [--samples 96]
# Then: python tools/make-thumbs.py
import os, sys
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'render-thumbs.py'), encoding='utf-8').read().split('\nGAMES = {')[0]
exec(compile(_src, 'render-thumbs.py', 'exec'), globals())

def spike(x, y, z, s, m, depth=.8):
    prism([(-.5 * s, 0), (.5 * s, 0), (0, .95 * s)], depth, m, (x, y, z), (90, 0, 0), bv=.03)

def square_jump(c):
    c.el = 16; c.az = -14; c.bg = ('#f4f0e6', '#c9c1ac'); c.fill = .96; c.rim = 2.0
    ink, edge = matte('#23262d'), matte('#3a3f49')
    box(5.2, 1.6, 2.6, ink, (-3.4, 0, -1.3), bv=.05)
    box(4.6, 1.6, 5.2, ink, (4.1, 0, -2.6 + 1.3), bv=.05)
    box(5.2, 1.6, .22, edge, (-3.4, 0, .01), bv=.02); box(4.6, 1.6, .22, edge, (4.1, 0, 2.6), bv=.02)
    red = plastic('#c4503e')
    for i in range(4): spike(-.25 + i * .72 - .3, 0, -2.6, .72, red, 1.4)
    # fading dash trail then the square
    for i, a in enumerate((.35, .55, .8)):
        box(.9, .9, .9, mat('#3b6ea8', .5, alpha=1.0), (-.6 - (2 - i) * 1.05, 0, 1.55 + (2 - i) * .55), rot=(0, 0, 0), bv=.1)
    box(1.35, 1.35, 1.35, plastic('#d67d2c'), (1.0, 0, 3.2), rot=(0, 0, 8), bv=.16)
    box(.2, .1, .4, matte('#1a1a1a'), (1.55, -.7, 3.45), bv=.02)
    box(1.0, .5, 1.9, plastic('#4d8a5c'), (5.2, 0, 4.0), bv=.06)
    box(.5, .52, 1.5, matte('#f4f0e6'), (5.2, -.02, 3.85), bv=.02)
    c.focus = [V((-6, -1, -2.7)), V((6.6, 1, 5.2)), V((-6, -1, 5.2))]

def beat_dash(c):
    c.el = 14; c.az = -16; c.bg = ('#3f87a8', '#1e4558'); c.fill = .96; c.rim = 2.4
    ink = matte('#17181c')
    box(15, 2.4, 1.6, ink, (0, 0, -.8), bv=.04)
    box(15, 2.4, .1, plastic('#faf8f3'), (0, 0, .02), bv=.01)
    wh = plastic('#faf8f3')
    for x in (-4.3, -3.2, 3.2, 4.3): spike(x, 0, 0, 1.0, wh, 1.5)
    box(1.7, 1.7, 1.7, plastic('#e8b838'), (-.3, 0, 2.6), rot=(0, 0, 32), bv=.2)
    box(.75, .5, .75, matte('#17181c'), (-.3, -.85, 2.6), rot=(0, 0, 32), bv=.06)
    torus(.85, .15, glow('#f0c050', 1.2), (3.1, 0, 3.7), (90, 0, 0))
    for i in range(5): box(.5 + i * .12, .25, .22, mat('#faf8f3', .5), (-3.6 - i * 1.1, 0, 2.0 - i * .12), bv=.04)
    for r, (x, z) in enumerate(((-5.6, 4.6), (1.4, 5.9), (5.4, 2.6))): box(1.1, .2, 1.1, mat('#2f6f8c', .9), (x, 2.2, z), bv=.03, bg=True)
    c.focus = [V((-7.5, -1.2, -1.6)), V((7.5, 1.2, 4.9)), V((-7.5, -1.2, 4.9))]

GAMES = {'square-jump': square_jump, 'beat-dash': beat_dash}
failed = []
for gid in (ARGS or list(GAMES)):
    try:
        c = reset(); GAMES[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png')); print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
