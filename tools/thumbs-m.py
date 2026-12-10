# 3D box art for futoshiki, nurikabe, masyu, skyscrapers, star-battle, killer-sudoku: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-m.py -- [id ...] [--size 512] [--samples 64]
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
PAL = ['#e9a99c', '#a9c7e8', '#b9d7a0', '#f1dc8b', '#c9b4e0', '#f2bf8a', '#9ed3cd', '#e9b6d2']
P = 1.25   # distance between square centers

def at(r, c, n, z=0.0):
    return ((c - (n - 1) / 2) * P, ((n - 1) / 2 - r) * P, z)

def board_focus(n, hi=1.0):
    b = n * P / 2 + .5
    return [V((-b, -b, 0)), V((b, -b, 0)), V((-b, b, 0)), V((b, b, hi))]

def slab(n):
    box(n * P + .1, n * P + .1, .1, matte(INK), (0, 0, .05), bv=.02)

def tile(r, c, n, color, h=.2, s=1.1, m=None):
    x, y, _ = at(r, c, n)
    box(s, s, h, m or plastic(color), (x, y, h / 2), bv=.035)

def chevron(x, y, toward, kind='h'):
    """a < or > sign lying on the board; the apex touches the smaller square (toward = -1 left/up, +1 right/down)"""
    r = .035; ink = plastic(INK)
    if kind == 'h':
        a = V((x + toward * .12, y, .28)); b1 = V((x - toward * .1, y + .24, .28)); b2 = V((x - toward * .1, y - .24, .28))
    else:
        a = V((x, y - toward * .12, .28)); b1 = V((x + .24, y + toward * .1, .28)); b2 = V((x - .24, y + toward * .1, .28))
    limb(a, b1, r, r, ink); limb(a, b2, r, r, ink)

def futoshiki(c):
    c.el = 50; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#cfc8b6'))
    n = 4; slab(n)
    vals = ['2314', '4132', '1423', '3241']
    shown = {(0, 0), (1, 2), (3, 1), (2, 3), (0, 2), (2, 1), (3, 3)}
    for r in range(n):
        for q in range(n):
            tile(r, q, n, '#ffffff')
            x, y, _ = at(r, q, n)
            if (r, q) in shown:
                text(vals[r][q], .78, mat(INK if (r + q) % 2 else '#2a4f7c', .35), (x, y, .23), depth=.04, bv=.008)
    # (row, col, 'h' to the right or 'v' below, which side is smaller: -1 first, +1 second)
    for r, q, k, side in [(0, 0, 'h', -1), (1, 1, 'h', 1), (2, 2, 'h', -1), (3, 0, 'h', 1), (0, 3, 'v', -1), (1, 0, 'v', 1), (2, 1, 'v', 1), (1, 3, 'v', -1)]:
        x, y, _ = at(r, q, n)
        if k == 'h': chevron(x + P / 2, y, side, 'h')
        else: chevron(x, y - P / 2, side, 'v')
    c.focus = board_focus(n, .4)

def nurikabe(c):
    c.el = 50; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#cfc8b6'))
    n = 5; slab(n)
    rows = ['1#3##', '##.#2', '4.#..', '.##2#', '2#.#.']
    clue = {(0, 0): 1, (0, 2): 3, (1, 4): 2, (2, 0): 4, (3, 3): 2, (4, 0): 2}
    for r in range(n):
        for q in range(n):
            x, y, _ = at(r, q, n)
            if rows[r][q] == '#':
                box(1.1, 1.1, .5, plastic(INK), (x, y, .25), bv=.04)
            else:
                tile(r, q, n, '#ffffff', .18)
                if (r, q) in clue: text(str(clue[(r, q)]), .8, mat(INK, .35), (x, y, .21), depth=.04, bv=.008)
                elif rows[r][q] == '.': cyl(.09, .05, plastic('#8b867b'), (x, y, .2), bv=.01)
    c.focus = board_focus(n, .6)

def masyu(c):
    c.el = 50; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#cfc8b6'))
    n = 5; slab(n)
    for r in range(n):
        for q in range(n): tile(r, q, n, '#ffffff', .16)
    path = [(0, 1), (0, 3), (2, 3), (2, 4), (4, 4), (4, 1), (3, 1), (3, 0), (1, 0), (1, 1)]
    pts = [V((at(r, q, n)[0], at(r, q, n)[1], .26)) for r, q in path]
    tube(pts, .075, plastic(INK), closed=True, smooth=False, res=3)
    for p in pts: sphere(.075, plastic(INK), p, seg=16)
    def pearl(r, q, black):
        x, y, _ = at(r, q, n)
        cyl(.3, .17, plastic(INK) if black else plastic('#fbf8f0'), (x, y, .32), bv=.07)
        if not black: torus(.3, .03, plastic(INK), (x, y, .405))
    for r, q in [(0, 3), (4, 4)]: pearl(r, q, True)
    for r, q in [(0, 2), (4, 2), (2, 0), (3, 4)]: pearl(r, q, False)
    c.focus = board_focus(n, .5)

def skyscrapers(c):
    c.el = 40; c.az = 14; c.bg = PAPER_BG; c.fill = .86
    floor(matte('#cfc8b6'))
    n = 4; slab(n)
    sol = ['2413', '3142', '1324', '4231']
    tone = ['#efe2c6', '#e6cb98', '#d9ad66', '#c78e36']
    for r in range(n):
        for q in range(n):
            h = int(sol[r][q]); x, y, _ = at(r, q, n)
            box(1.12, 1.12, .12, matte('#ffffff'), (x, y, .06), bv=.02)
            box(.98, .98, .45 * h + .1, plastic(tone[h - 1]), (x, y, (.45 * h + .1) / 2 + .12), bv=.04)
    clue = [[2, 3, 1, 2], [2, 1, 3, 2], [2, 2, 1, 3], [1, 2, 3, 2]]
    for i in range(n):
        text(str(clue[0][i]), .6, mat(INK, .35), (at(0, i, n)[0], at(0, 0, n)[1] + P * .95, .03), depth=.03, bv=.006)
        text(str(clue[1][i]), .6, mat(INK, .35), (at(0, i, n)[0], at(n - 1, 0, n)[1] - P * .95, .03), depth=.03, bv=.006)
        text(str(clue[2][i]), .6, mat(INK, .35), (at(0, 0, n)[0] - P * .95, at(i, 0, n)[1], .03), depth=.03, bv=.006)
        text(str(clue[3][i]), .6, mat(INK, .35), (at(0, n - 1, n)[0] + P * .95, at(i, 0, n)[1], .03), depth=.03, bv=.006)
    c.focus = [V((-3.5, -3.5, 0)), V((3.5, -3.5, 0)), V((-3.5, 3.5, 0)), V((3.5, 3.5, 0)), V((-2.6, -2.6, 2.2)), V((2.6, 2.6, 2.2))]

def star_battle(c):
    c.el = 50; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#cfc8b6'))
    n = 5; slab(n)
    rows = ['aabbc', 'aabcc', 'ddbce', 'ddeee', 'dddee']
    for r in range(n):
        for q in range(n):
            tile(r, q, n, PAL[ord(rows[r][q]) - 97], .2, 1.12)
    for r, q in [(0, 1), (1, 3), (2, 0), (3, 2), (4, 4)]:
        x, y, _ = at(r, q, n)
        prism(star(5, .46, .2), .16, plastic(INK), (x, y, .2), bv=.025)
    # thick lines between colors
    for r in range(n):
        for q in range(n):
            x, y, _ = at(r, q, n)
            if q < n - 1 and rows[r][q] != rows[r][q + 1]: box(.07, 1.12, .27, matte(INK), (x + P / 2, y, .135), bv=0)
            if r < n - 1 and rows[r][q] != rows[r + 1][q]: box(1.12, .07, .27, matte(INK), (x, y - P / 2, .135), bv=0)
    c.focus = board_focus(n, .5)

def killer_sudoku(c):
    c.el = 50; c.az = 8; c.bg = PAPER_BG; c.fill = .88
    floor(matte('#cfc8b6'))
    n = 4; slab(n)
    cage = ['aabb', 'cdde', 'cffe', 'ggee'.replace('ee', 'hh')]
    sums = {(0, 0): 4, (0, 2): 5, (1, 0): 5, (1, 1): 7, (1, 3): 3, (2, 1): 6, (3, 0): 6, (3, 2): 5}
    sol = ['1234', '3412', '2143', '4321']
    for r in range(n):
        for q in range(n):
            tile(r, q, n, '#ffffff', .18)
            x, y, _ = at(r, q, n)
            if (r * 4 + q) % 3 == 1: text(sol[r][q], .7, mat('#2a4f7c', .35), (x + .06, y - .1, .21), depth=.04, bv=.008)
            if (r, q) in sums: text(str(sums[(r, q)]), .3, mat(INK, .35), (x - .3, y + .34, .21), depth=.03, bv=.006)
    # dashed cage outlines: short dashes inside the squares along every cage edge
    for r in range(n):
        for q in range(n):
            x, y, _ = at(r, q, n)
            me = cage[r][q]
            if q == 0 or cage[r][q - 1] != me:
                for t in (-.3, .05, .38): box(.045, .2, .05, matte(INK), (x - .44, y + t, .2), bv=0)
            if q == n - 1 or cage[r][q + 1] != me:
                for t in (-.3, .05, .38): box(.045, .2, .05, matte(INK), (x + .44, y + t, .2), bv=0)
            if r == 0 or cage[r - 1][q] != me:
                for t in (-.3, .05, .38): box(.2, .045, .05, matte(INK), (x + t, y + .44, .2), bv=0)
            if r == n - 1 or cage[r + 1][q] != me:
                for t in (-.3, .05, .38): box(.2, .045, .05, matte(INK), (x + t, y - .44, .2), bv=0)
    # heavy box lines
    b = n * P / 2
    box(.09, b * 2, .28, matte(INK), (0, 0, .14), bv=0); box(b * 2, .09, .28, matte(INK), (0, 0, .14), bv=0)
    c.focus = board_focus(n, .4)

GAMES_M = {'futoshiki': futoshiki, 'nurikabe': nurikabe, 'masyu': masyu, 'skyscrapers': skyscrapers, 'star-battle': star_battle, 'killer-sudoku': killer_sudoku}
failed = []
for gid in (ARGS or list(GAMES_M)):
    try:
        c = reset()
        GAMES_M[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
