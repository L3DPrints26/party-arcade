# 3D box art for the second batch of games: previews/<id>-cover.png (512x512).
# Reuses the helpers and the renderer of render-thumbs.py without editing it.
# Usage: blender -b -P tools/thumbs-b.py -- [id ...] [--size 512] [--samples 96] [--out dir]
# Then: python tools/make-thumbs.py
import os
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'render-thumbs.py'), encoding='utf-8').read()
# everything up to the game table: setup, helpers, shared props and the earlier scenes
exec(compile(_src[:_src.index('\nGAMES = {')], os.path.join(_here, 'render-thumbs.py'), 'exec'))

IVORY = '#fbf6ea'

# ---------------------------------------------------------------- unblock
def unblock(c):
    c.el = 56; c.az = -10; c.bg = ('#e6604a', '#4a1208'); c.fill = .94
    dark = wood('#3a1d0b', '#6b3a18', .8)
    box(7.5, 7.5, .5, dark, (0, 0, -.45), bv=.12)
    box(6.1, 6.1, .12, mat('#d9c9a4', .6), (0, 0, -.14), bv=.02)
    # the frame, open on the right of the red car's row
    wallm = wood('#5a2e12', '#935523', .8)
    box(6.6, .4, .8, wallm, (0, 3.2, .1), bv=.08); box(6.6, .4, .8, wallm, (0, -3.2, .1), bv=.08)
    box(.4, 6.6, .8, wallm, (-3.2, 0, .1), bv=.08)
    box(.4, 2.6, .8, wallm, (3.2, 2.2, .1), bv=.08); box(.4, 2.6, .8, wallm, (3.2, -2.2, .1), bv=.08)
    # a real level of the game, 6 x 6; letters are pieces, 'A' is the red car
    grid = 'HCCJDDH..JFF..AAEB..LLEB..GGIK....IK'
    cols = ['#e63a2a', '#2f6fd0', '#1f9a68', '#ffc531', '#8a5cd6', '#35b8d8', '#f08a24', '#2f6fd0', '#1f9a68', '#ffc531', '#8a5cd6', '#f08a24']
    seen = {}
    for i, ch in enumerate(grid):
        if ch != '.': seen.setdefault(ch, []).append(i)
    for k, ch in enumerate(sorted(seen)):
        cells = seen[ch]; h = cells[1] - cells[0] == 1; ln = len(cells)
        r0, c0 = cells[0] // 6, cells[0] % 6
        w, d = (ln, 1) if h else (1, ln)
        x = c0 + w / 2 - 3; y = 3 - r0 - d / 2
        col = cols[k % len(cols)] if ch != 'A' else '#e63a2a'
        box(w - .14, d - .14, .5, plastic(col), (x, y, .13), bv=.16)
        if ch == 'A': box((w - .14) * .5, (d - .14) * .5, .06, plastic('#ffffff'), (x, y, .4), bv=.03)
    c.focus = [V((-3.8, -3.8, -.7)), V((3.8, 3.8, 1)), V((3.8, -3.8, -.7)), V((-3.8, 3.8, -.7))]

# ---------------------------------------------------------------- mahjong-match
def mj_tile(loc, face, rz=0):
    e = empty(loc, (0, 0, rz))
    box(1.0, 1.32, .38, plastic('#2f8a55'), (0, 0, -.1), bv=.09, parent=e)
    box(1.0, 1.32, .26, plastic(IVORY), (0, 0, .22), bv=.09, parent=e)
    z = .36
    ink = mat('#1c1c28', .45)
    red = mat('#d02a2a', .45); green = mat('#1d7a45', .45); blue = mat('#2455b8', .45)
    kind, n = face
    if kind == 'dots':
        pts = {1: [(0, 0)], 2: [(0, .34), (0, -.34)], 3: [(-.22, .38), (0, 0), (.22, -.38)], 4: [(-.22, .3), (.22, .3), (-.22, -.3), (.22, -.3)],
               5: [(-.24, .34), (.24, .34), (0, 0), (-.24, -.34), (.24, -.34)], 6: [(-.22, .42), (.22, .42), (-.22, 0), (.22, 0), (-.22, -.42), (.22, -.42)]}[n]
        for i, (x, y) in enumerate(pts):
            r = .3 if n == 1 else .13
            m = red if (n == 1 or i % 2 == 0) else blue if n != 3 else green
            sphere(r, m, (x, y, z), (1, 1, .22), parent=e)
            sphere(r * .45, plastic(IVORY), (x, y, z + .02), (1, 1, .22), parent=e)
    elif kind == 'sticks':
        cols = {2: [(-.2, 0), (.2, 0)], 3: [(0, .3), (-.22, -.3), (.22, -.3)], 4: [(-.22, .3), (.22, .3), (-.22, -.3), (.22, -.3)], 5: [(-.24, .32), (.24, .32), (0, 0), (-.24, -.32), (.24, -.32)]}[n]
        for i, (x, y) in enumerate(cols):
            box(.15, .5 if n < 5 else .4, .07, green if i != 2 or n != 5 else red, (x, y, z), bv=.03, parent=e)
    elif kind == 'text':
        text(n, 1.0, red if n in ('R', '9') else ink, (0, 0, z), depth=.03, bv=.01, parent=e)
    return e

def mahjong(c):
    c.el = 52; c.az = -8; c.bg = ('#3aa66a', '#0a3a22'); c.fill = .94
    floor(felt('#0e5d39', '#1a8a55', 5))
    faces = [[('dots', 1), ('dots', 5), ('sticks', 3), ('text', 'N')],
             [('sticks', 4), ('text', 'R'), ('dots', 3), ('dots', 6)],
             [('text', 'E'), ('dots', 2), ('sticks', 2), ('dots', 4)]]
    for j in range(3):
        for i in range(4):
            mj_tile(((i - 1.5) * 1.1, (1 - j) * 1.42, 0), faces[j][i], [2, -3, 1.5, -2][i] * (1 if j % 2 else -1))
    for j, i in ((0, 0), (0, 1), (1, 0), (1, 1)):
        mj_tile(((i - .5) * 1.1, (.5 - j) * 1.42 - .05, .38), [[('dots', 5), ('sticks', 5)], [('text', '9'), ('dots', 4)]][j][i], [-2, 2][i])
    mj_tile((-.02, -.02, .76), ('dots', 1), 1)

# ---------------------------------------------------------------- dice-poker
def dice_poker(c):
    c.el = 42; c.az = -6; c.bg = ('#4d86d8', '#0c2250'); c.fill = .94
    floor(felt('#0d3f78', '#1c62b0', 4.5))
    die(1.35, 5, (-1.55, .85, .68), (0, 0, 14))
    die(1.35, 5, (0.05, 1.05, .68), (0, 0, -9), '#e5202e', '#ffffff')
    die(1.35, 5, (1.65, .75, .68), (0, 0, 22))
    die(1.35, 5, (-.8, -.9, .68), (0, 0, -20), '#e5202e', '#ffffff')
    die(1.35, 5, (.85, -1.0, .68), (0, 0, 10))

# ---------------------------------------------------------------- draw-guess
def draw_guess(c):
    c.el = 55; c.az = -8; c.bg = ('#f09a3a', '#5a2606'); c.fill = .92
    floor(wood('#5a3216', '#9a6430', 1.4))
    slab(5.4, 4.2, .12, .1, matte('#fbfaf6'), (0, 0, .05), (0, 0, -5), bv=.03)
    ink = mat('#1c1c28', .5)
    def stroke(pts, col, r=.07, closed=False, sharp=True):
        tube([(x, y, .16) for x, y in pts], r, col, closed=closed, smooth=not sharp, rot=(0, 0, -5), res=12)
    stroke([(-1.6, -1.3), (-1.6, .2), (-.2, .2), (-.2, -1.3), (-1.6, -1.3)], ink, .075)
    stroke([(-1.8, .2), (-.9, 1.2), (0, .2)], ink, .075)
    stroke([(-1.1, -1.3), (-1.1, -.5), (-.7, -.5), (-.7, -1.3)], mat('#d02a2a', .5), .06)
    stroke([(1.2 + .62 * math.cos(a * math.pi / 12), .95 + .62 * math.sin(a * math.pi / 12)) for a in range(24)], mat('#e9a516', .5), .075, True, False)
    for a in range(8):
        t = a * math.pi / 4
        stroke([(1.2 + .9 * math.cos(t), .95 + .9 * math.sin(t)), (1.2 + 1.2 * math.cos(t), .95 + 1.2 * math.sin(t))], mat('#e9a516', .5), .055)
    stroke([(.6, -.6), (1.1, -.2), (1.6, -.7), (2.1, -.3)], mat('#2455b8', .5), .075)
    # a pencil lying across the corner
    pe = empty((1.5, -2.35, .5), (0, 0, 24))
    cyl(.17, 3.0, plastic('#f2c316'), (0, 0, 0), (0, 90, 0), bv=.04, seg=6, parent=pe)
    cyl(.18, .2, metal('#b8bcc4', .3), (1.6, 0, 0), (0, 90, 0), bv=.03, seg=24, parent=pe)
    lathe([(.17, 0), (.04, .55), (0, .6)], matte('#d9b48a'), (-1.5, 0, 0), (0, -90, 0), seg=24, parent=pe)
    lathe([(.05, .38), (0, .6)], mat('#2a2a30', .4), (-1.5, 0, 0), (0, -90, 0), seg=16, parent=pe)
    c.fill = .9

GAMES_B = {'unblock': unblock, 'mahjong-match': mahjong, 'dice-poker': dice_poker, 'draw-guess': draw_guess}

failed = []
for gid in (ARGS or list(GAMES_B)):
    try:
        c = reset()
        GAMES_B[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
