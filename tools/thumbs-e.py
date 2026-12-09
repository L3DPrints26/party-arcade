# 3D box art for hashi, binary-puzzle, slitherlink, kenken, hitori, tents: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" -b -P tools/thumbs-e.py -- [id ...] [--size 512] [--samples 96]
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
BLUE, ORANGE, GREEN, RED, YELLOW = '#3b6ea8', '#d67d2c', '#4d8a5c', '#c4503e', '#e3b23c'

def tile_board(n, s, top=.0, color='#ffffff'):
    """a paper board of n x n white tiles; returns a function cell(i, j) -> centre"""
    box(n * s + .5, n * s + .5, .3, matte(INK), (0, 0, .15), bv=.05)
    for i in range(n):
        for j in range(n):
            box(s * .94, s * .94, .08, matte(color), ((i - (n - 1) / 2) * s, ((n - 1) / 2 - j) * s, .32), bv=.015)
    return lambda i, j, z=.36: V(((i - (n - 1) / 2) * s, ((n - 1) / 2 - j) * s, z))

def hashi(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .86
    floor(matte('#e9e4d6'))
    box(6.6, 6.6, .3, matte('#ffffff'), (0, 0, .15), bv=.06)
    z = .5
    def bridge(a, b, k):
        for o in ((-.16, .16) if k == 2 else (0,)):
            if a[1] == b[1]: box(abs(b[0] - a[0]), .1, .1, plastic(INK), ((a[0] + b[0]) / 2, a[1] + o, z), bv=.03)
            else: box(.1, abs(b[1] - a[1]), .1, plastic(INK), (a[0] + o, (a[1] + b[1]) / 2, z), bv=.03)
    P = [(-2, 2), (2, 2), (2, -2), (-2, -2)]
    bridge(P[0], P[1], 2); bridge(P[1], P[2], 1); bridge(P[3], P[2], 2); bridge(P[0], P[3], 1)
    for (x, y) in P:
        cyl(.66, .3, plastic('#ffffff'), (x, y, .45), bv=.05)
        torus(.64, .05, plastic(INK), (x, y, .6))
        text('3', .8, mat(INK, .35), (x, y, .62), depth=.04, bv=.01)
    # one more island hanging off the left side, still needing a bridge
    cyl(.5, .26, plastic('#ffffff'), (0, 0, .43), bv=.05); torus(.48, .05, plastic(INK), (0, 0, .56)); text('2', .62, mat(INK, .35), (0, 0, .58), depth=.04, bv=.01)
    c.focus = [V((-3.4, -3.4, 0)), V((3.4, 3.4, 0)), V((-3.4, 3.4, .8)), V((3.4, -3.4, .8))]

def binary_puzzle(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    cell = tile_board(4, 1.5)
    rows = ['0110', '1001', '0101', '1010']
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            p = cell(i, j)
            if ch == '0':
                cyl(.5, .22, plastic(BLUE), (p.x, p.y, .47), bv=.04); torus(.5, .03, plastic(INK), (p.x, p.y, .58))
            else:
                box(.86, .86, .22, plastic(ORANGE), (p.x, p.y, .47), bv=.05)
    # signs on two shared edges
    for (a, b, t) in [((0, 0), (1, 0), '='), ((2, 2), (2, 3), 'x')]:
        p = (cell(*a) + cell(*b)) / 2
        cyl(.22, .12, plastic('#ffffff'), (p.x, p.y, .5), bv=.02); text('=' if t == '=' else 'x', .36, mat(INK, .35), (p.x, p.y, .57), depth=.03, bv=.006)
    c.focus = [V((-3.2, -3.2, 0)), V((3.2, 3.2, 0)), V((-3.2, 3.2, .8)), V((3.2, -3.2, .8))]

def slitherlink(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    s = 1.45
    box(4 * s + 1.0, 4 * s + 1.0, .3, matte('#ffffff'), (0, 0, .15), bv=.06)
    P = lambda x, y, z=.33: V(((x - 2) * s, (2 - y) * s, z))
    loop = [(1, 0), (3, 0), (3, 1), (4, 1), (4, 3), (3, 3), (3, 4), (1, 4), (1, 3), (0, 3), (0, 1), (1, 1)]
    prism([((x - 2) * s, (2 - y) * s) for x, y in loop], .06, matte('#f2d98c'), (0, 0, .34), bv=.0)
    clue = {(1, 0): 2, (1, 2): 3, (2, 1): 3, (3, 2): 2, (0, 3): 3, (2, 3): 3, (3, 3): 2}
    for (i, j), v in clue.items(): text(str(v), .75, mat(INK, .35), ((i - 1.5) * s, (1.5 - j) * s, .4), depth=.03, bv=.008)
    for x in range(5):
        for y in range(5): sphere(.1, plastic(INK), P(x, y, .38))
    m = plastic(INK)
    for a, b in zip(loop, loop[1:] + loop[:1]):
        limb(P(*a, .42), P(*b, .42), .11, .11, m)
        sphere(.11, m, P(*a, .42))
    c.focus = [V((-3.6, -3.6, 0)), V((3.6, 3.6, 0)), V((-3.6, 3.6, .8)), V((3.6, -3.6, .8))]

def kenken(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    s = 1.5
    cell = tile_board(4, s)
    cages = ['0011', '0211', '3244', '3555']
    wall = matte(INK)
    for j in range(4):
        for i in range(4):
            p = cell(i, j, .4)
            if i < 3 and cages[j][i] != cages[j][i + 1]: box(.16, s + .1, .24, wall, (p.x + s / 2, p.y, .44), bv=.03)
            if j < 3 and cages[j][i] != cages[j + 1][i]: box(s + .1, .16, .24, wall, (p.x, p.y - s / 2, .44), bv=.03)
    labels = {(0, 0): '6+', (2, 0): '3-', (3, 0): '4x', (0, 2): '5+', (2, 2): '1', (3, 2): '2:', (1, 3): '7+'}
    for (i, j), t in labels.items():
        p = cell(i, j, .4); text(t, .5, mat(INK, .35), (p.x - .3, p.y + .42, .41), depth=.03, bv=.007)
    for (i, j), v in {(0, 1): '2', (1, 1): '4', (2, 1): '3', (1, 2): '3', (3, 3): '2', (0, 3): '4', (2, 3): '1'}.items():
        p = cell(i, j, .4); text(v, .85, mat('#2a4f7c', .35), (p.x, p.y - .12, .42), depth=.04, bv=.01)
    c.focus = [V((-3.4, -3.4, 0)), V((3.4, 3.4, 0)), V((-3.4, 3.4, .8)), V((3.4, -3.4, .8))]

def hitori(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    cell = tile_board(4, 1.5)
    a = ['3412', '4231', '2143', '1324']; sh = ['0100', '0001', '0000', '1000']
    for j in range(4):
        for i in range(4):
            p = cell(i, j)
            if sh[j][i] == '1':
                box(1.2, 1.2, .3, plastic(INK), (p.x, p.y, .5), bv=.05)
                text(a[j][i], .8, mat('#8a8578', .4), (p.x, p.y, .67), depth=.03, bv=.008)
            else:
                text(a[j][i], .85, mat(INK, .35), (p.x, p.y, .42), depth=.04, bv=.01)
                if (i, j) in ((1, 1), (2, 2)): torus(.5, .045, plastic(INK), (p.x, p.y, .44))
    c.focus = [V((-3.4, -3.4, 0)), V((3.4, 3.4, 0)), V((-3.4, 3.4, .8)), V((3.4, -3.4, .8))]

def tents(c):
    c.el = 58; c.az = 0; c.bg = ('#f7f3ea', '#bdb6a4'); c.fill = .88
    floor(matte('#e9e4d6'))
    cell = tile_board(4, 1.5, color='#e7efdc')
    for (i, j) in [(1, 0), (3, 1), (0, 2), (2, 3)]:            # trees
        p = cell(i, j)
        cyl(.1, .5, plastic('#8a6a43'), (p.x, p.y, .6), bv=.02)
        sphere(.46, plastic(GREEN), (p.x, p.y, 1.05), seg=32)
    for (i, j) in [(0, 0), (2, 1), (0, 3), (3, 3)]:            # tents
        p = cell(i, j)
        prism([(-.55, 0), (.55, 0), (0, .85)], .95, plastic(RED), (p.x, p.y, .38), (90, 0, 0), bv=.03)
        prism([(-.17, 0), (.17, 0), (0, .46)], .97, matte('#faf8f3'), (p.x, p.y - .01, .385), (90, 0, 0), bv=.01)
    c.focus = [V((-3.4, -3.4, 0)), V((3.4, 3.4, 0)), V((-3.4, 3.4, 1.2)), V((3.4, -3.4, 1.2))]

GAMES_E = {'hashi': hashi, 'binary-puzzle': binary_puzzle, 'slitherlink': slitherlink, 'kenken': kenken, 'hitori': hitori, 'tents': tents}
failed = []
for gid in (ARGS or list(GAMES_E)):
    try:
        c = reset()
        GAMES_E[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
