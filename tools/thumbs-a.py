# 3D box art for block-fit, water-sort, nonogram and queens. Reuses the modelling helpers in render-thumbs.py.
# Usage: blender -b -P tools/thumbs-a.py -- [id ...] [--size 512] [--samples 96] [--out dir] [--cpu]
# Then: python tools/make-thumbs.py
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
# load everything above render-thumbs.py's own game list, without running its render loop
_src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
_src = _src[:_src.index('# ---------------------------------------------------------------- the games')]
_src = _src.replace("for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):", "for kind in (() if '--cpu' in sys.argv else ('OPTIX', 'CUDA', 'HIP', 'ONEAPI')):")
exec(compile(_src, 'render-thumbs.py', 'exec'))
if '--cpu' in ARGS: ARGS.remove('--cpu')

PAPER = ('#fbf8ef', '#cfc6b0')

def table(c, el=48, az=-18):
    c.el = el; c.az = az; c.bg = PAPER; c.amb = .5; c.key = 2.4; c.rim = 1.0
    floor(matte('#e9e3d3'))

def block_fit(c):
    table(c, 50, -20); c.fill = .96
    col = {'a': '#c4503e', 'b': '#e3b23c', 'c': '#3b6ea8', 'd': '#76589e', 'e': '#4d8a5c', 'f': '#d67d2c'}
    rows = ['......', '......', '....aa', 'bb...a', 'bbccc.', 'eefffd']
    box(6.3, 6.3, .3, mat('#2b2a27', .5), (0, 0, .15), bv=.12)
    for r in range(6):
        for k in range(6):
            x, y = k - 2.5, 2.5 - r
            box(.93, .93, .06, matte('#f4f0e4'), (x, y, .31), bv=.02)
            ch = rows[r][k]
            if ch != '.': box(.9, .9, .52, plastic(col[ch]), (x, y, .58), bv=.1)
    e = empty((-.6, .55, 2.1), (6, -8, 4))
    for x, y in ((0, 0), (1, 0), (2, 0), (1, 1)):
        box(.9, .9, .52, plastic(col['d']), (x - 1, y - .5, 0), bv=.1, parent=e)

def water_sort(c):
    table(c, 18, -12); c.fill = .94
    cols = ['#c4503e', '#3566b0', '#ecc94b', '#2f7a4a', '#7d55a6']
    fills = [[0, 2, 1, 0], [1, 1, 3, 2], [4, 4], [3, 0, 2, 4]]
    R = .52
    glass_m = mat('#ffffff', .03, trans=1.0, ior=1.08)
    rim = mat('#2b2a27', .35)
    for i, units in enumerate(fills):
        x = (i - 1.5) * 1.5
        lift = .65 if i == 2 else 0
        e = empty((x, 0, lift))
        prof = [(0, 0)] + [(R * math.sin(rad(a)), R - R * math.cos(rad(a))) for a in range(15, 91, 15)] + [(R, 3.5)]
        lathe(prof, glass_m, parent=e)
        torus(R, .055, rim, (0, 0, 3.5), parent=e)
        z = .06
        for k, u in enumerate(units):
            h = .72
            if k == 0:
                r = R * .9
                p = [(0, z)] + [(r * math.sin(rad(a)), z + r - r * math.cos(rad(a))) for a in range(15, 91, 15)] + [(r, z + h), (0, z + h)]
                lathe(p, plastic(cols[u]), parent=e)
            else:
                cyl(R * .9, h, plastic(cols[u]), (0, 0, z + h / 2), bv=.02, parent=e)
            z += h + .004

def nonogram(c):
    table(c, 56, -16); c.fill = .96
    rows = ['.#.#.', '#####', '#####', '.###.', '..#..']
    box(5.6, 5.6, .3, mat('#2b2a27', .5), (0, 0, .15), bv=.12)
    for r in range(5):
        for k in range(5):
            x, y = (k - 2) * 1.05, (2 - r) * 1.05
            on = rows[r][k] == '#'
            if (r, k) == (1, 3):
                box(.98, .98, .08, matte('#f7f4ea'), (x, y, .33), bv=.02)
            elif on:
                box(.96, .96, .42, plastic('#c4503e'), (x, y, .5), bv=.09)
            else:
                box(.98, .98, .08, matte('#f7f4ea'), (x, y, .33), bv=.02)
                for a in (45, -45):
                    box(.55, .09, .05, matte('#6f6b63'), (x, y, .39), (0, 0, a), bv=.02)
    box(.96, .96, .42, plastic('#c4503e'), (1.45, .85, 1.7), (14, -18, 12), bv=.09)

def queens(c):
    table(c, 50, -18); c.fill = .95
    col = {'a': '#e07f6c', 'b': '#7fa8da', 'c': '#97c374', 'd': '#ecca55', 'e': '#a98bd0'}
    rows = ['aaabb', 'acabb', 'ccdde', 'ccdde', 'cddee']
    box(5.45, 5.45, .3, mat('#2b2a27', .5), (0, 0, .15), bv=.1)
    for r in range(5):
        for k in range(5):
            box(.99, .99, .3, mat(col[rows[r][k]], .45), (k - 2, 2 - r, .38), bv=.05)
    gold = mat('#26241f', .22, coat=.5)
    for r, k in ((0, 0), (1, 3), (2, 1), (3, 4), (4, 2)):
        crown((k - 2, 2 - r, .53), .34, gold)

GAMES = {'block-fit': block_fit, 'water-sort': water_sort, 'nonogram': nonogram, 'queens': queens}

failed = []
for gid in (ARGS or list(GAMES)):
    try:
        c = reset()
        GAMES[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
