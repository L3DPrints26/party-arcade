# Box art for the card games: previews/<id>-cover.png (512x512). Reuses the helpers of tools/render-thumbs.py without editing it.
# Usage: blender -b -P tools/thumbs-o.py -- [id ...] [--samples 64]   (CPU only)   then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf8').read().split('\nGAMES = {')[0]
_src = _src.replace("for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):", "for kind in ():")     # render on the CPU
exec(compile(_src, 'render-thumbs.py', 'exec'), globals())

def front(e, rank, kind, w=1.65, h=2.35):
    slab(w, h, .15 * w / 1.65, .035, mat('#fffaf0', .3, coat=.3), bv=.012, parent=e)
    playing_card(rank, kind, e)

def back(e, w=1.65, h=2.35, col='#2f5d96'):
    slab(w, h, .15 * w / 1.65, .035, mat('#fffaf0', .3, coat=.3), bv=.012, parent=e)
    slab(w * .84, h * .88, .1, .045, mat(col, .4, coat=.2), bv=.01, parent=e)
    slab(w * .66, h * .72, .08, .05, mat('#fbf8f0', .4), bv=.008, parent=e)
    slab(w * .6, h * .66, .07, .055, mat(col, .4, coat=.2), bv=.008, parent=e)

def upright(loc, rot_z=0, tilt=0):
    return empty(loc, (90 + tilt, 0, rot_z))

def frame(w, h, loc, t=.08):
    m = mat('#f4efe2', .6)
    e = empty(loc, (90, 0, 0))
    for x, y, sx, sy in ((0, h / 2, w, t), (0, -h / 2, w, t), (-w / 2, 0, t, h), (w / 2, 0, t, h)):
        box(sx, sy, .03, m, (x, y, 0), bv=.01, parent=e)
    return e

def freecell(c):
    c.el = 6; c.bg = ('#5aa469', '#10301b'); c.fill = .94
    ranks = [('K', 'spade'), ('Q', 'heart'), ('J', 'spade'), ('10', 'heart'), ('9', 'spade')]
    for i, (r, k) in enumerate(ranks):
        e = upright((-1.15, -i * .15, 1.2 - i * .62)); front(e, r, k)
    for i, (r, k) in enumerate([('A', 'spade'), ('K', 'heart'), ('Q', 'spade')]):
        e = upright((1.15, -i * .15, .6 - i * .62)); front(e, r, k)
    frame(1.65, 2.35, (-.4, .1, 3.0)); frame(1.65, 2.35, (1.4, .1, 3.0))
    c.focus = [V((-2.2, 0, -3.2)), V((2.2, 0, 4.4)), V((0, -.4, 0))]

def spider(c):
    c.el = 5; c.bg = ('#d0604c', '#40160f'); c.fill = .92
    R = [('9', 'spade'), ('10', 'spade'), ('J', 'spade'), ('Q', 'spade'), ('K', 'spade')]
    def build(i, e): front(e, *R[i])
    fan(5, 15, 2.5, build)

def pyramid(c):
    c.el = 6; c.bg = ('#e4903c', '#4a2a0d'); c.fill = .93
    kinds = ['spade', 'heart', 'diamond']
    cards = [['Q'], ['6', '7'], ['A', '4', 'K']]
    for r in range(3):
        for k, rk in enumerate(cards[r]):
            e = upright(((k - r / 2) * 1.55, -r * .18, 2.6 - r * 1.35)); front(e, rk, kinds[(r + k) % 3], 1.5, 2.1)

def tripeaks(c):
    c.el = 12; c.bg = ('#3aa39e', '#0d2f2c'); c.fill = .94
    ROWS = [[1.5, 4.5, 7.5], [1, 2, 4, 5, 7, 8], [.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]]
    w, h, u = 1.0, 1.42, 1.08
    for r, xs in enumerate(ROWS):
        for x in xs:
            e = empty(((x - 4.5) * u, -r * .06 - x * .004, 2.2 - r * .78), (90, 0, 0))
            if r == 3: slab(w, h, .09, .03, mat('#fffaf0', .3, coat=.2), bv=.01, parent=e)
            else: back(e, w, h)
    e = empty((-.6, -.7, -1.0), (90, 0, 0)); front(e, '7', 'heart', 1.5, 2.1)
    e = empty((1.0, -.75, -1.0), (90, 0, 0)); back(e, 1.5, 2.1)

def golf_solitaire(c):
    c.el = 22; c.bg = ('#69b377', '#18331f'); c.fill = .92
    cyl(2.9, .22, mat('#3f9a54', .9), (0, .2, -.15))
    for i, (r, k) in enumerate([('7', 'diamond'), ('6', 'spade'), ('5', 'heart')]):
        e = upright((-1.55 + i * 1.3, 1.0 - i * .02, .85), 10 - i * 10); front(e, r, k, 1.25, 1.77)
    cyl(.3, .24, mat('#101612', .9), (1.9, -.55, -.1), bv=.01)
    tube([(1.9, -.55, -.1), (1.9, -.55, 3.0)], .04, metal('#e8e8ee', .3))
    prism([(0, 0), (1.0, .32), (0, .64)], .035, plastic('#d8412f'), (1.93, -.55, 2.5), (90, 0, 0))
    sphere(.22, plastic('#ffffff'), (-.3, -1.0, .1))

def hearts(c):
    c.el = 5; c.bg = ('#d65a46', '#3a1410'); c.fill = .9
    R = [('10', 'heart'), ('Q', 'spade'), ('A', 'heart')]
    def build(i, e): front(e, *R[i])
    fan(3, 24, 2.6, build)
    h = empty((0, -.95, .75), (84, 0, -16), scale=.62)
    pts = []
    for i in range(72):
        t = 2 * math.pi * i / 72
        pts.append((16 * math.sin(t) ** 3 * .105, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * .105))
    prism(pts, .8, plastic('#c4172a'), (0, 0, 0), bv=.2, parent=h)

def gin_rummy(c):
    c.el = 5; c.bg = ('#4a82c0', '#0e2342'); c.fill = .92
    R = [('7', 'heart'), ('8', 'heart'), ('9', 'heart'), ('7', 'spade'), ('7', 'diamond')]
    def build(i, e): front(e, *R[i])
    fan(5, 14, 2.5, build)

CARD_GAMES = {'freecell': freecell, 'spider': spider, 'pyramid': pyramid, 'tripeaks': tripeaks,
              'golf-solitaire': golf_solitaire, 'hearts': hearts, 'gin-rummy': gin_rummy}
failed = []
for gid in (ARGS or list(CARD_GAMES)):
    try:
        c = reset()
        CARD_GAMES[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
