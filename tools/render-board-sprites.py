# Top-down board-game sprites in the same materials as the box art: img/sprites/<id>/*.png
# Usage: blender -b -P tools/render-board-sprites.py -- [id ...]
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
argv_keep = list(sys.argv)
sys.argv = sys.argv[:sys.argv.index('--')] if '--' in sys.argv else sys.argv
exec(src.split('\nfailed = []')[0])
sys.argv = argv_keep
IDS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def shoot(gid, name, w, h, build, px=128, key=2.6, amb=.55):
    """w x h world units, px pixels per unit, camera straight down on the XY plane."""
    reset()
    build()
    sc = bpy.context.scene
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.8, .85, 1, 1); bg.inputs['Strength'].default_value = amb
    sun(key, -135, 50, (1.0, .95, .87), 30)
    sun(.7, 45, 28, (.8, .87, 1.0), 40)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h)
    o = link(bpy.data.objects.new('c', cam)); o.location = (0, 0, 20); sc.camera = o
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = int(w * px); sc.render.resolution_y = int(h * px)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = -.2
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.compression = 100
    d = os.path.join(ROOT, 'img', 'sprites', gid); os.makedirs(d, exist_ok=True)
    sc.render.filepath = os.path.join(d, name + '.png')
    bpy.ops.render.render(write_still=True)

# ---------------- four in a row: one cell of the blue frame, and the two discs
def f4_cell():
    blue = mat('#1450e0', .22, coat=.5)
    plate = box(1.04, 1.04, .3, blue, (0, 0, 0), bv=0)
    ct = cyl(.38, 2, None, bv=.02); ct.hide_render = True
    md = plate.modifiers.new('h', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = ct; md.solver = 'EXACT'
    torus(.41, .055, blue, (0, 0, .16))

def f4_disc(col):
    def build():
        m = plastic(col)
        cyl(.43, .24, m, bv=.09)
        torus(.27, .045, m, (0, 0, .12))
        cyl(.14, .03, m, (0, 0, .125), bv=.012)
    return build

def four():
    shoot('four-in-a-row', 'cell', 1, 1, f4_cell, 160)
    shoot('four-in-a-row', 'd0', .9, .9, f4_disc('#f0202c'), 160)
    shoot('four-in-a-row', 'd1', .9, .9, f4_disc('#ffca12'), 160)

# ---------------- gomoku stones
def gm_stone(col, rough, coat):
    def build():
        sphere(.47, mat(col, rough, coat=coat), (0, 0, 0), (1, 1, .46), seg=72)
    return build

def gomoku_s():
    shoot('gomoku', 'd0', 1, 1, gm_stone('#14141a', .13, .6), 112, key=2.4, amb=.5)
    shoot('gomoku', 'd1', 1, 1, gm_stone('#f6f2e8', .2, .5), 112, key=1.9, amb=.45)

# ---------------- dots and boxes: black pegs and colored sticks (as in the box art)
PENS = ['#1450e0', '#e8222e', '#179a43', '#8b3fd0']
def dots():
    def peg():
        cyl(.46, .5, mat('#171a22', .25, coat=.5), bv=.14)
        cyl(.27, .12, mat('#2b303c', .3, coat=.4), (0, 0, .28), bv=.05)
    shoot('dots-and-boxes', 'peg', 1, 1, peg, 72)
    for i, col in enumerate(PENS):
        def rod_h(col=col):
            cyl(.2, 1.62, plastic(col), rot=(0, 90, 0), bv=.19)
        def rod_v(col=col):
            cyl(.2, 1.62, plastic(col), rot=(90, 0, 0), bv=.19)
        shoot('dots-and-boxes', 'h%d' % i, 1.7, .5, rod_h, 96)
        shoot('dots-and-boxes', 'v%d' % i, .5, 1.7, rod_v, 96)

# ---------------- fleet: ships seen from above, bow to the right, one unit per square
def fb_ship(L, kind):
    def build():
        grey = mat('#9aa7b8', .34, .35); dk = mat('#4a5466', .4, .35); red = mat('#c42a2a', .4)
        half = L / 2 - .06; w = .36
        hull = [(-half + .1, w), (half - .62, w), (half - .22, w * .62), (half, 0), (half - .22, -w * .62), (half - .62, -w), (-half + .1, -w), (-half, -w * .5), (-half, w * .5)]
        if kind == 'sub':
            sm = mat('#56667c', .3, .3)
            cyl(.27, L - .2, sm, rot=(0, 90, 0), bv=.26)
            slab(L * .24, .26, .12, .3, grey, (-.1, 0, .32), bv=.08)
            cyl(.07, .12, dk, (-.05, 0, .52))
            box(.08, .74, .06, dk, (-half + .35, 0, .05), bv=.02)
            return
        prism([(x * 1.0, y * 1.06) for x, y in hull], .1, red, (0, 0, -.05), bv=.04)
        prism(hull, .3, grey, (0, 0, .15), bv=.09)
        def turret(x, d):
            cyl(.17, .16, dk, (x, 0, .38), bv=.06)
            for y in (-.06, .06): cyl(.03, .34, dk, (x + d * .26, y, .4), (0, 90, 0), seg=20, bv=.012)
        if kind == 'carrier':
            slab(L - .55, .56, .08, .1, mat('#434b58', .6), (-.12, 0, .34), bv=.03)
            for i in range(int(L * 2) - 2):
                box(.22, .035, .004, mat('#f2ead0', .6), (-half + .45 + i * .5, -.06, .395), bv=0)
            box(.7, .17, .24, grey, (.35, .25, .5), bv=.06)
            cyl(.06, .2, dk, (.2, .25, .7))
            for x in (-1.6, -1.0, -.4):
                prism([(.17, 0), (-.05, .04), (-.1, .16), (-.12, .03), (-.17, .08), (-.17, -.08), (-.12, -.03), (-.1, -.16), (-.05, -.04)], .05, mat('#d3dbe6', .4), (x, .12, .42), bv=.01)
            return
        slab(L * .26, .4, .08, .2, grey, (-.08 if L > 2 else -.2, 0, .39), bv=.06)
        slab(L * .13, .28, .06, .18, dk, (-.12 if L > 2 else -.25, 0, .55), bv=.05)
        cyl(.09, .26, mat('#1b1f28', .5), (-.2 if L > 2 else -.3, 0, .68))
        if L >= 3:
            turret(half - .85, 1); turret(-half + .5, -1)
        else:
            turret(half - .68, 1)
    return build

def fleet():
    for name, L, kind in (('s2', 2, ''), ('s3', 3, ''), ('s3s', 3, 'sub'), ('s4', 4, ''), ('s5', 5, 'carrier')):
        shoot('fleet-battle', name, L, 1, fb_ship(L, kind), 80)
    def peg(col):
        def build():
            m = plastic(col)
            cyl(.4, .12, m, bv=.05)
            sphere(.25, m, (0, 0, .1), (1, 1, .85))
        return build
    shoot('fleet-battle', 'hit', .9, .9, peg('#ee2a22'), 72)
    shoot('fleet-battle', 'miss', .9, .9, peg('#f2f6fa'), 72, key=2.0, amb=.45)

JOBS = {'four-in-a-row': four, 'gomoku': gomoku_s, 'dots-and-boxes': dots, 'fleet-battle': fleet}
for gid in (IDS or list(JOBS)):
    JOBS[gid]()
    print('OK', gid, flush=True)
