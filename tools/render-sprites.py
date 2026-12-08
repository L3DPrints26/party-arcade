# Game sprites for volley-heads and soccer-random, rendered with the same shapes and light as the box art.
# Usage: blender -b -P tools/render-sprites.py -- <raw_dir> [name-filter ...]
#        python tools/pack-sprites.py <raw_dir>
# Parts are centred on their pivot in a square frame, so the game draws them with drawImage around the joint.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGV = sys.argv[sys.argv.index('--') + 1:]
RAW = os.path.abspath(ARGV[0]); ONLY = ARGV[1:]
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('failed = []')]
G = {'__file__': os.path.join(HERE, 'render-thumbs.py'), '__name__': 'thumbs'}
_argv = sys.argv; sys.argv = ['x']
exec(compile(src, 'render-thumbs', 'exec'), G)
sys.argv = _argv
globals().update({k: v for k, v in G.items() if not k.startswith('__')})
V = Vector

def want(name):
    return not ONLY or any(f in name for f in ONLY)

def settings(w, h, samples, alpha):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 8
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.film_transparent = alpha
    sc.view_settings.view_transform = 'Standard'
    try: sc.view_settings.look = 'Medium High Contrast'
    except TypeError: pass
    sc.view_settings.exposure = -.2
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'

def shoot(path):
    sc = bpy.context.scene
    sc.render.filepath = os.path.join(RAW, path)
    bpy.ops.render.render(write_still=True)

# ------------------------------------------------------------ sprite parts
def part(name, frame, px, build, el=0.0, centre=(0, 0, 0), samples=40):
    if not want(name): return
    c = reset(); c.bg = ('#808080', '#808080'); c.amb = .46
    build()
    world(c)
    sun(2.7, -38, 50, (1.0, .95, .87), 22)
    sun(.6, 55, 16, (.78, .86, 1.0), 40)
    sun(2.6, 148, 35, (.9, .94, 1.0), 15)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = frame
    o = link(bpy.data.objects.new('c', cam))
    back = V((0, -math.cos(rad(el)), math.sin(rad(el))))
    o.location = V(centre) + back * 20; o.rotation_euler = back.to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    settings(px, px, samples, True)
    shoot(name + '.png')

def heads():
    for k in MASCOTS:
        for eff, tag in ((False, 'a'), (True, 'b')):
            part('head_%s_%s' % (k, tag), 3.1, 208, lambda: mascot(k, eff, rz=36), el=4)

TEAM = {'blue': ('#1769e6', '#0f2b70'), 'red': ('#f0303e', '#7a0f18')}

def volley_parts():
    for t, (col, dark) in TEAM.items():
        def body():
            sphere(.9, plastic(col), (0, 0, 0), (1, .9, 1.02), seg=48)
            torus(.86, .09, plastic('#ffffff'), (0, 0, -.2), (0, 0, 0))
            torus(.5, .13, plastic(dark), (0, 0, .78))
            prism(star(5, .32, .14), .08, mat('#ffffff', .4), (.12, -.86, .18), (90, 0, 8))
        part('body_' + t, 2.4, 128, body, el=4)
        def shoe():
            sphere(.78, plastic(col), (-.1, 0, .06), (1.05, .8, .72))
            sphere(.62, plastic(col), (.42, 0, -.06), (1.0, .82, .62))
            box(1.9, 1.05, .3, plastic('#ffffff'), (.1, 0, -.42), bv=.15)
            torus(.4, .12, plastic('#ffffff'), (-.35, 0, .52), (0, -14, 0))
            for x in (.05, .34): box(.13, .7, .1, plastic('#ffffff'), (x, 0, .5 - x * .35), (0, 24, 0), bv=.04)
        part('shoe_' + t, 2.4, 96, shoe, el=14)
        def hand():
            sphere(.8, plastic('#fbfbf6'), (0, 0, 0))
            sphere(.34, plastic('#fbfbf6'), (.55, -.25, .5))
            torus(.55, .2, plastic(col), (-.62, 0, -.2), (0, 70, 0))
        part('hand_' + t, 2.4, 72, hand, el=6)

def ball_sheet(name, build, frames, px):
    """one ball rolling through 360 degrees under fixed light."""
    for i in range(frames):
        def b():
            e = empty((0, 0, 0), (0, 360 * i / frames, 0))
            build(e)
        part('%s_%02d' % (name, i), 2.08, px, b, samples=20)

def balls_volley():
    def b(e):
        o = volley_ball(1.0, (0, 0, 0), (28, 20, 35)); o.parent = e
    ball_sheet('ball', b, 24, 120)

def balls_soccer():
    def mk(fn):
        def b(e):
            o = fn(); o.parent = e
        return b
    ball_sheet('ball_classic', mk(lambda: foot_ball(1.0, (0, 0, 0), (24, 18, 30), 'classic')), 20, 96)
    ball_sheet('ball_beach', mk(lambda: beach_ball(1.0, (0, 0, 0), (58, 14, 0))), 20, 128)
    ball_sheet('ball_snow', mk(lambda: foot_ball(1.0, (0, 0, 0), (24, 18, 30), 'orange')), 20, 96)
    ball_sheet('ball_moon', mk(lambda: foot_ball(1.0, (0, 0, 0), (10, 40, 15), 'moon')), 20, 96)

def soccer_parts():
    white = '#f6f6f2'
    for t, (col, dark) in TEAM.items():
        for style in range(3):
            def torso():
                limb((0, 0, -.34), (0, 0, .24), .47, .58, plastic(col))
                if style == 1:
                    for a in (-62, -22, 18, 58):
                        d = V((math.sin(rad(a)), -math.cos(rad(a)), 0))
                        tube([d * .45 + V((0, 0, -.52)), d * .515 + V((0, 0, -.2)), d * .585 + V((0, 0, .2)), d * .52 + V((0, 0, .54))], .08, plastic(white))
                elif style == 2:
                    for z, r in ((-.3, .482), (.08, .55)):
                        torus(r, .095, plastic(white), (0, 0, z))
                else:
                    torus(.55, .07, plastic(white), (0, 0, .14), (0, 26, 0))
                    prism(star(5, .2, .088), .07, mat(white, .4), (.18, -.54, -.12), (90, 0, 18))
                sphere(.48, matte(dark if t == 'blue' else white), (0, 0, -.52), (1.02, 1.02, .66))
                torus(.3, .1, plastic(white), (0, 0, .76))
            part('torso_%s_%d' % (t, style), 2.4, 144, torso, el=4)
        def leg():
            sh = matte(dark if t == 'blue' else white)
            limb((0, 0, 0), (0, 0, -.38), .24, .19, sh)
            limb((0, 0, -.38), (.02, 0, -.84), .165, .13, plastic(col))
            torus(.17, .05, plastic(white), (0, 0, -.44))
            sphere(.19, plastic('#20222c'), (.04, 0, -.9), (1.1, 1, .9))
            box(.52, .34, .22, plastic('#20222c'), (.2, 0, -.93), bv=.11)
            box(.5, .35, .07, plastic('#ffd21f'), (.2, 0, -1.04), bv=.03)
        part('leg_' + t, 2.5, 150, leg, el=3)
        def arm():
            limb((0, 0, 0), (0, 0, -.62), .2, .15, plastic(col))
            torus(.16, .06, plastic(white), (0, 0, -.62))
            sphere(.21, plastic('#fbfbf6'), (.02, 0, -.82))
        part('arm_' + t, 2.4, 112, arm, el=3)

# goal: near post foot at the origin, mouth faces +X, net goes back to -X. Drawn flipped for the right side.
GOAL_FRAME, GOAL_C = 3.4, (-.35, 0, 1.2)
def goal_part():
    def g():
        white = mat('#f6f7fb', .3, coat=.3); net = mat('#e8ecf6', .6)
        H, D, near, far = 2.0, .95, V((0, 0, 0)), V((-.34, 1.5, 0))
        for o in (near, far):
            limb(o, o + V((0, 0, H)), .075, .075, white)
            tube([o + V((0, 0, H)), o + V((-D * .72, 0, H - .1)), o + V((-D, 0, H - .55)), o + V((-D * 1.05, 0, 0))], .045, white)
        limb(near + V((0, 0, H)), far + V((0, 0, H)), .075, .075, white)
        tube([near + V((-D * 1.05, 0, .04)), far + V((-D * 1.05, 0, .04))], .045, white, smooth=False)
        prof = [(0, H), (-D * .72, H - .1), (-D, H - .55), (-D * 1.05, 0)]
        for j in range(1, 11):
            o = near.lerp(far, j / 11)
            tube([o + V((x, 0, z)) for x, z in prof], .0085, net, smooth=False, res=2)
        pts = [(-D * 1.05 + .05 * k / 9, H * .72 * k / 9) for k in range(1, 10)] + [(-D * .92, H - .3), (-D * .55, H - .07), (-D * .25, H - .035)]
        for x, z in pts:
            tube([near + V((x, 0, z)), far + V((x, 0, z))], .0085, net, smooth=False, res=2)
        # side netting, both sides
        for o in (near, far):
            for k in range(1, 9):
                x = -D * k / 9
                top = H - (.0 if k < 4 else (k / 9) ** 3 * .8)
                tube([o + V((x, 0, .02)), o + V((x, 0, top - .02))], .007, net, smooth=False, res=2)
            for k in range(1, 9):
                tube([o + V((-D * 1.0, 0, H * k / 10)), o + V((0, 0, H * k / 10))], .007, net, smooth=False, res=2)
    part('goal', GOAL_FRAME, 480, g, el=10, centre=GOAL_C, samples=40)

# volleyball net seen almost edge on: near post foot at the origin
NET_FRAME, NET_C = 3.0, (0, 0, 1.15)
def net_part():
    def g():
        white = mat('#f6f7fb', .45); pole = metal('#cfd5e2', .3)
        H, far = 1.72, V((.42, 1.5, 0))
        for o in (V((0, 0, 0)), far):
            cyl(.065, H + .22, pole, o + V((0, 0, (H + .22) / 2)))
            sphere(.1, plastic('#ffd21f'), o + V((0, 0, H + .24)))
            cyl(.15, .5, plastic('#1769e6'), o + V((0, 0, .25)), bv=.07)
        for k in range(9):
            z = H - .06 - k * .115
            tube([V((0, 0, z)), far + V((0, 0, z))], .009, white, smooth=False, res=2)
        for j in range(1, 14):
            o = V((0, 0, 0)).lerp(far, j / 14)
            tube([o + V((0, 0, H - 1.0)), o + V((0, 0, H))], .009, white, smooth=False, res=2)
        for z, w, c_ in ((H, .05, '#ffffff'), (H - 1.0, .025, '#f0303e')):
            tube([V((0, 0, z)), far + V((0, 0, z))], w, plastic(c_), smooth=False, res=2)
    part('net', NET_FRAME, 420, g, el=9, centre=NET_C)

# ------------------------------------------------------------ backgrounds
# World px 960x540, ground line at y 470, 100 px = 1 unit. Picture covers x -60..1020, y -90..630.
def sky(top, mid, hor, amb=.55, ambcol=(.8, .86, 1)):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    N = w.node_tree.nodes; L = w.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputWorld'); tc = N.new('ShaderNodeTexCoord')
    sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sp.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = .34
    L.new(sp.outputs['Z'], mr.inputs['Value'])
    ramp = N.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position = 0; e[0].color = lin(hor); e[1].position = 1; e[1].color = lin(top)
    m = ramp.color_ramp.elements.new(.42); m.color = lin(mid)
    L.new(mr.outputs['Result'], ramp.inputs['Fac'])
    seen = N.new('ShaderNodeBackground'); L.new(ramp.outputs['Color'], seen.inputs['Color'])
    am = N.new('ShaderNodeBackground'); am.inputs['Color'].default_value = (*ambcol, 1); am.inputs['Strength'].default_value = amb
    lp = N.new('ShaderNodeLightPath'); mix = N.new('ShaderNodeMixShader')
    L.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    L.new(am.outputs[0], mix.inputs[1]); L.new(seen.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], out.inputs['Surface'])

def backdrop(name, build, fstop=.4):
    if not want(name): return
    reset(); build()
    lens = 35.0; width = 10.8; zc = 3.15
    cam = bpy.data.cameras.new('c'); cam.lens = lens; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
    cam.shift_y = (2.0 - zc) / width; cam.clip_end = 2000
    o = link(bpy.data.objects.new('c', cam))
    o.location = (0, -width * lens / 36, zc); o.rotation_euler = (rad(90), 0, 0)
    # a touch of depth of field keeps the scenery behind the players
    cam.dof.use_dof = True; cam.dof.focus_distance = width * lens / 36; cam.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    settings(1440, 960, 48, False)
    shoot(name + '.png')

def cloud(p, s, col='#ffffff', seed=1):
    rnd = random.Random(seed); m = mat(col, .9, emit=.22)
    for i in range(9):
        x = (i - 4) * .55 * s + rnd.uniform(-.2, .2) * s
        r = (1.0 - abs(i - 4) * .16) * s * rnd.uniform(.75, 1.05)
        sphere(r, m, (p[0] + x, p[1] + rnd.uniform(-.3, .3), p[2] + r * .35), (1, .7, .8), seg=24)

def palm(p, s, lean, trunk='#8a5a2a', leaf='#2f9a3a'):
    e = empty(p, scale=s)
    pts = [(0, 0, 0), (lean * .25, 0, 1.2), (lean * .65, 0, 2.3), (lean * 1.15, 0, 3.2)]
    tube(pts, .17, mat(trunk, .8), taper=[1.3, 1.05, .85, .65], parent=e)
    top = V(pts[-1])
    for i in range(7):
        a = rad(i * 360 / 7 + 15)
        d = V((math.cos(a), math.sin(a) * .7, 0))
        tube([top, top + d * .75 + V((0, 0, .4)), top + d * 1.65 + V((0, 0, -.35))], .2, mat(leaf, .55), taper=[.6, 1.0, .05], parent=e)
    for i in range(3):
        sphere(.17, mat('#6a3a14', .6), top + V((i * .18 - .18, -.15, -.18)), parent=e)

def umbrella(p, c1, tilt):
    e = empty(p, (0, tilt, 0))
    cyl(.045, 1.5, mat('#f0f0f4', .5), (0, 0, .75), parent=e)
    for i in range(8):
        a0, a1 = rad(i * 45), rad((i + 1) * 45); am = (a0 + a1) / 2
        v = [(0, 0, 1.85), (math.cos(a0) * .95, math.sin(a0) * .95, 1.4), (math.cos(am) * 1.0, math.sin(am) * 1.0, 1.43), (math.cos(a1) * .95, math.sin(a1) * .95, 1.4)]
        ob = mesh_ob(v, [(0, 1, 2), (0, 2, 3)], False); ob.parent = e
        ob.data.materials.append(plastic(c1 if i % 2 else '#fbfbf6'))

def beach(sunset):
    rnd = random.Random(5)
    if sunset: sky('#4a2a86', '#e8606a', '#ffcc6a', .5, (1, .82, .78))
    else: sky('#1a78e0', '#5ab8f4', '#cdefff', .55)
    sun(2.6 if sunset else 3.0, -40, 34 if sunset else 52, (1, .8, .55) if sunset else (1, .94, .84), 8)
    sun(1.2, 140, 25, (.75, .7, 1) if sunset else (.9, .95, 1), 20)
    sand = tex_mat('#d49a50' if sunset else '#e0b868', '#eeba70' if sunset else '#f6d890', 'felt', .55, .9, .6)
    box(80, 12.5, 1, sand, (0, -.25, -.5), bv=0)
    box(300, 200, 1, mat('#7a4a8a' if sunset else '#0e86c4', .22), (0, 106, -.56), bv=0)
    for y, w in ((6.1, .3), (7.6, .1), (10.5, .07)):
        tube([(x * 1.5, y + math.sin(x * 1.3) * .25, -.02) for x in range(-12, 13)], w * .3, mat('#ffffff', .6, emit=.35))
    for x, y in ((-6.6, 4.2), (6.8, 3.6)):
        palm((x, y, 0), 1.2, .8 if x < 0 else -.9, leaf='#3a5a2a' if sunset else '#2fa23a')
    palm((-8.8, 5.6, 0), 1.0, -.3, leaf='#34502a' if sunset else '#2a8c34')
    umbrella((-3.7, 3.4, 0), '#f0303e', 10); umbrella((3.9, 4.6, 0), '#1769e6', -9)
    for x, y, col in ((-2.5, 3.0, '#ffd21f'), (4.9, 3.9, '#22b84a'), (-5.0, 3.8, '#1769e6')):
        box(1.1, .7, .05, matte(col), (x, y, .03), (0, 0, rnd.uniform(-25, 25)), bv=.02)
    for i in range(40):
        x, y = rnd.uniform(-7, 7), rnd.uniform(.8, 5)
        sphere(rnd.uniform(.02, .06), mat(rnd.choice(['#f8e4c8', '#d8905a', '#c8a080']), .7), (x, y, .02), (1, 1, .5), seg=10)
    if sunset:
        sphere(3.2, glow('#ffe7a0', 1.6), (6, 90, 5.5), seg=48)
    cloud((-17, 55, 9), 2.2, '#ffc0b0' if sunset else '#ffffff', 2)
    cloud((15, 70, 15), 2.8, '#f09ab0' if sunset else '#ffffff', 3)
    cloud((-3, 90, 20), 2.4, '#d880b0' if sunset else '#ffffff', 4)
    # islands
    for x, r in ((-34, 7), (-26, 4.5), (38, 6)):
        sphere(r, mat('#4a2a5a' if sunset else '#2a8a62', .9), (x, 92, -1), (1.7, 1, .5), seg=32)

def stands(y0, z0, rows, cols, seat, seed, folk=('#9a4458', '#3c5c9c', '#b49448', '#a8acbc', '#3e8466', '#a86a48', '#5a4a8a')):
    rnd = random.Random(seed)
    for r in range(rows):
        y = y0 + r * .7; z = z0 + r * .43
        box(30, .7, .43 + z, mat(seat, .6), (0, y, z / 2), bv=.03)
        for i in range(cols):
            x = -9.4 + i * 18.8 / (cols - 1) + rnd.uniform(-.08, .08) + (r % 2) * .15
            c_ = rnd.choice(folk)
            sphere(.17, plastic(c_), (x, y - .1, z + .36), (1, .8, 1.25), seg=12)
            sphere(.13, mat(rnd.choice(['#b8866c', '#6a4028', '#c89c84', '#94664a']), .6), (x, y - .12, z + .68), seg=12)

def stadium():
    sky('#1558c8', '#4aa8f0', '#c4e8ff', .55)
    sun(2.9, -35, 55, (1, .95, .86), 6); sun(1.1, 130, 30, (.85, .92, 1), 20)
    g1 = felt('#2c8c2a', '#45ae38'); g2 = felt('#247620', '#38942e')
    for i in range(-9, 9):
        box(1.2, 12.4, 1, g1 if i % 2 else g2, (i * 1.2 + .6, -.2, -.5), bv=0)
    white = mat('#f4f6f2', .7)
    box(24, .09, .012, white, (0, 2.6, .004), bv=0); box(.09, 7, .012, white, (0, -.9, .003), bv=0)
    torus(1.5, .045, white, (0, .2, .0))
    box(30, 3, 1, mat('#2a3350', .8), (0, 7.4, -.52), bv=0)
    # advert boards: plain colour blocks, no brands
    for i, c_ in enumerate(['#f0303e', '#1769e6', '#ffb714', '#1769e6', '#22a84a', '#f0303e', '#6a3ae0', '#ffb714', '#1769e6', '#22a84a']):
        x = -9.0 + i * 2.0
        box(1.94, .14, .55, plastic(c_), (x, 5.9, .28), bv=.05)
        prism(star(5, .17, .075), .04, mat('#ffffff', .5), (x, 5.8, .28), (90, 0, 0))
    stands(6.8, .55, 6, 52, '#31406e', 8)
    box(30, .2, .28, plastic('#f4f6fb'), (0, 6.45, .62), bv=.08)
    box(30, 1.4, .28, plastic('#e8ecf6'), (0, 11.0, 3.75), bv=.1)
    for x in (-8.6, -2.9, 2.9, 8.6):
        cyl(.09, 3.9, metal('#c8ced8'), (x, 11.4, 1.9))
    for x in (-8.0, 8.0):
        cyl(.14, 6.4, metal('#aab2c4'), (x, 12.4, 3.2))
        box(1.7, .3, .9, mat('#2a3350', .5), (x, 12.2, 6.5), bv=.08)
        for i in range(4):
            for j in range(2):
                sphere(.15, glow('#fff6d0', 3.0), (x - .6 + i * .4, 11.98, 6.28 + j * .42), seg=12)
    cloud((-14, 50, 10), 2.4, seed=7); cloud((11, 62, 17), 2.8, seed=9); cloud((24, 55, 8), 1.8, seed=11)

def pine(p, s, snow=True):
    e = empty(p, scale=s)
    cyl(.14, .6, mat('#5a3416', .8), (0, 0, .3), parent=e)
    for i, (r, z) in enumerate(((1.0, .5), (.8, 1.15), (.58, 1.78))):
        lathe([(0, z), (r, z), (0, z + 1.05)], felt('#14503a', '#1f6e4e'), parent=e, seg=28)
        if snow:
            lathe([(0, z + .45), (r * .6, z + .46), (r * .45, z + .6), (0, z + 1.1)], mat('#f4f8ff', .7), parent=e, seg=18)

def snow_field():
    rnd = random.Random(12)
    sky('#2a4a9a', '#7a9ad8', '#e8ddf0', .5, (.78, .84, 1))
    sun(2.1, -45, 36, (1, .9, .82), 8); sun(1.4, 130, 30, (.6, .72, 1), 20)
    snow = tex_mat('#cfdcf2', '#eef4ff', 'felt', .35, .8, .5)
    box(100, 60, 1, snow, (0, 24, -.5), bv=0)
    for x, y, r in ((-7, 7, 1.8), (-2, 9, 1.2), (3.5, 8, 1.5), (8, 6.5, 2.0)):
        sphere(r, snow, (x, y, -r * .55), (1.8, 1, .8), seg=32)
    for x, y, s in ((-7.4, 4.0, 1.25), (-5.6, 5.6, 1.0), (-8.8, 7, 1.3), (7.2, 4.4, 1.3), (5.7, 7.5, 1.1), (9.5, 8.5, 1.5), (-3.4, 11, 1.0), (.4, 13, 1.2), (2.8, 12, .9), (-11, 12, 1.6), (12, 13, 1.6)):
        pine((x, y, 0), s)
    # cabin
    e = empty((-1.6, 8.2, 0), (0, 0, 12))
    box(2.2, 1.6, 1.2, wood('#6a3414', '#a05a24'), (0, 0, .6), bv=.06, parent=e)
    prism([(-1.4, 0), (1.4, 0), (0, .95)], 2.0, mat('#f4f8ff', .7), (0, 0, 1.2), (90, 0, 0), bv=.08, parent=e)
    for x in (-.55, .55):
        box(.45, .1, .45, glow('#ffc65a', 2.2), (x, -.82, .65), bv=.03, parent=e)
    # snowman
    for r, z in ((.55, .45), (.4, 1.2), (.28, 1.78)):
        sphere(r, mat('#f6f9ff', .75), (3.9, 3.6, z))
    for x in (-.1, .1):
        sphere(.04, mat('#17181f', .5), (3.9 + x, 3.34, 1.86), seg=10)
    limb((3.9, 3.32, 1.76), (3.8, 2.95, 1.74), .06, .01, mat('#ff7a18', .5))
    torus(.27, .08, felt('#c01828', '#f03038'), (3.9, 3.6, 1.52))
    cyl(.22, .34, mat('#20222c', .5), (3.9, 3.6, 2.15))
    for i, (x, h) in enumerate(((-52, 17), (-22, 25), (14, 20), (44, 27))):
        lathe([(0, 0), (h * 1.35, 0), (0, h)], mat('#5a6ea8', .9), (x, 130 + i * 4, -1), seg=9, sharp=20)
        lathe([(0, h * .62), (h * .52, h * .63), (0, h * 1.005)], mat('#e8eefc', .8), (x, 129.6 + i * 4, -1), seg=9, sharp=20)
    for i in range(240):
        y = rnd.uniform(-1, 14)
        sphere(rnd.uniform(.012, .035), glow('#ffffff', .9), (rnd.uniform(-9, 9), y, rnd.uniform(.4, 6.5)), seg=8)

def moon():
    rnd = random.Random(21)
    sky('#03030c', '#0b0a28', '#241c4c', .22, (.6, .66, 1))
    sun(3.2, -55, 34, (1, .96, .9), 3); sun(1.3, 135, 22, (.5, .6, 1), 12)
    dust = tex_mat('#6e7086', '#a0a2b8', 'felt', .5, .95, 1.0)
    box(60, 18, 1, dust, (0, 3, -.5), bv=0)
    def crater(x, y, r):
        torus(r, r * .17, dust, (x, y, -r * .07))
        cyl(r * .86, .02, tex_mat('#505266', '#767890', 'felt', .5, .95, .6), (x, y, .006), bv=.005)
    for x, y, r in ((-4.2, 3.2, 1.0), (3.2, 5.4, 1.4), (5.6, 2.2, .65), (-.8, 7.6, .9), (-6.5, 7.5, 1.2), (1.2, 2.9, .4), (-2.2, -1.9, .35), (3.6, -1.8, .5)):
        crater(x, y, r)
    for i in range(70):
        x, y = rnd.uniform(-9, 9), rnd.uniform(1.4, 11)
        r = rnd.uniform(.04, .17) * (2.2 if rnd.random() < .07 else 1)
        sphere(r, dust, (x, y, r * .4), (1.2, 1, .75), rot=(rnd.uniform(0, 40), 0, rnd.uniform(0, 180)), seg=9)
    # base dome and lander
    sphere(1.5, mat('#cfd6ea', .25, .6), (-6.4, 8.6, 0), seg=48)
    torus(1.5, .12, plastic('#ffb714'), (-6.4, 8.6, .12))
    for i in range(5):
        a = rad(-150 + i * 30)
        sphere(.17, glow('#7fe4ff', 2.0), (-6.4 + math.cos(a) * 1.33, 8.6 + math.sin(a) * 1.33, .65), seg=12)
    e = empty((6.2, 6.4, 0), (0, 0, 20))
    box(1.3, 1.3, .8, metal('#d8a838', .35), (0, 0, 1.0), bv=.2, parent=e)
    sphere(.55, mat('#d8dcea', .3, .5), (0, 0, 1.7), parent=e)
    sphere(.2, mat('#101830', .05, coat=1), (-.1, -.48, 1.75), parent=e)
    for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        limb((a * .55, b * .55, .85), (a * 1.0, b * 1.0, .08), .06, .06, metal('#aab2c4'), parent=e)
        cyl(.18, .08, metal('#aab2c4'), (a * 1.0, b * 1.0, .05), parent=e)
    # earth
    earth = sphere(4.2, tex_mat('#1658c8', '#2f86e8', 'felt', .05, .6, 0), (13, 70, 13.5), seg=64)
    for i in range(46):
        d = V((rnd.gauss(0, 1), -abs(rnd.gauss(0, 1)), rnd.gauss(0, 1))).normalized()
        base = V((13, 70, 13.5))
        green = i < 24
        sphere(rnd.uniform(.5, 1.1) if green else rnd.uniform(.3, .7), mat('#3aa650' if green else '#f4f8ff', .8, emit=.08), base + d * (4.05 if green else 4.2), (1.2, .5, .7), rot=(0, rnd.uniform(-30, 30), 0), seg=16)
    for i in range(420):
        y = 150
        sphere(rnd.uniform(.06, .2), glow('#ffffff', 1.6), (rnd.uniform(-95, 95), y, rnd.uniform(.5, 75)), seg=6)

def gym():
    sky('#101830', '#1a2548', '#26335c', .42, (1, .96, .9))
    sun(2.2, -30, 58, (1, .94, .84), 30); sun(.9, 60, 40, (.85, .9, 1), 40)
    for i in range(-18, 19):
        box(.598, 13, 1, wood('#b5722e', '#e0a050', .8) if i % 3 else wood('#a86426', '#d49040', .8), (i * .6, 0, -.5), bv=.004)
    white = mat('#f8f8f4', .35); blue = mat('#1b4fb8', .35)
    box(9.0, 3.4, .008, blue, (0, .6, .002), bv=0)
    for y in (-1.1, 2.3): box(9.1, .08, .01, white, (0, y, .006), bv=0)
    for x in (-4.5, 0, 4.5): box(.08, 3.4, .01, white, (x, .6, .007), bv=0)
    box(30, .5, 9, mat('#2c3a6a', .85), (0, 10.4, 4.5), bv=0)
    box(30, .2, 1.1, felt('#1a46a8', '#2358c8'), (0, 6.2, .55), bv=.08)
    stands(6.8, .75, 5, 46, '#a8321e', 15)
    for i in range(-3, 4):
        x = i * 2.9
        box(2.1, .12, 1.45, glow('#bfe4ff', .9), (x, 10.1, 4.55), bv=.02)
        for k in (-.52, .52): box(.07, .16, 1.45, mat('#26304e', .6), (x + k * .8, 10.05, 4.55), bv=.01)
        box(2.1, .16, .07, mat('#26304e', .6), (x, 10.05, 4.55), bv=.01)
    for i, c_ in enumerate(['#ffb714', '#f0303e', '#22a84a', '#6a3ae0', '#ff7a18', '#1769e6']):
        x = -6.3 + i * 2.52
        prism([(-.45, .75), (.45, .75), (.45, -.45), (0, -.75), (-.45, -.45)], .06, felt(c_, c_), (x, 9.9, 3.2), (90, 0, 0), bv=.02)
        prism(star(5, .24, .1), .04, mat('#ffffff', .6), (x, 9.82, 3.35), (90, 0, 0))
    for x in (-5, 0, 5):
        lamp((x, 3.0, 5.6), 110, '#fff2d8', .6)
        cyl(.5, .3, mat('#d8dce6', .4, .6), (x, 8.8, 6.1))
        cyl(.42, .05, glow('#fff6d8', 3.0), (x, 8.8, 5.93))

# ------------------------------------------------------------ run
os.makedirs(os.path.join(RAW, 'volley-heads'), exist_ok=True)
os.makedirs(os.path.join(RAW, 'soccer-random'), exist_ok=True)
base = RAW
RAW = os.path.join(base, 'volley-heads')
heads(); volley_parts(); balls_volley(); net_part()
backdrop('bg_beach', lambda: beach(True)); backdrop('bg_gym', gym, .26)
RAW = os.path.join(base, 'soccer-random')
heads(); soccer_parts(); balls_soccer(); goal_part()
backdrop('bg_stadium', stadium, .26); backdrop('bg_sand', lambda: beach(False)); backdrop('bg_snow', snow_field); backdrop('bg_moon', moon)
print('DONE')
