# 3D box art for every game: previews/<id>-cover.png (512x512), all modelled here in code.
# Usage: blender -b -P tools/render-thumbs.py -- [id ...] [--size 512] [--samples 96] [--out dir]
# Then: python tools/make-thumbs.py
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default):
    if name in ARGS:
        i = ARGS.index(name); v = ARGS[i + 1]; del ARGS[i:i + 2]; return v
    return default
SIZE = int(opt('--size', 512)); SAMPLES = int(opt('--samples', 96))
OUT = opt('--out', os.path.join(ROOT, 'previews'))
V = Vector
rad = math.radians

# ---------------------------------------------------------------- materials
def lin(h):
    h = h.lstrip('#')
    def f(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return (f(h[0:2]), f(h[2:4]), f(h[4:6]), 1.0)

MATS = {}
def mat(color, rough=.32, metal=0.0, trans=0.0, emit=0.0, coat=0.0, ior=1.45, alpha=1.0):
    key = (color, rough, metal, trans, emit, coat, ior, alpha)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new('m'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = lin(color)
        b.inputs['Emission Strength'].default_value = emit
    MATS[key] = m
    return m

def plastic(c): return mat(c, .26, coat=.3)
def matte(c): return mat(c, .7)
def metal(c, r=.25): return mat(c, r, 1.0)
def glow(c, s=2.0): return mat(c, .5, emit=s)
def glass(c, r=.02, ior=1.45): return mat(c, r, trans=1.0, ior=ior)

def tex_mat(c1, c2, kind, scale=1.0, rough=.45, bump=0.0, radial=None):
    key = (c1, c2, kind, scale, rough, bump, radial)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(kind); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    no = N.new('ShaderNodeTexNoise')
    L.new(mp.outputs['Vector'], no.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    if kind == 'wood':
        mp.inputs['Scale'].default_value = (.6 * scale, 7 * scale, 7 * scale)
        no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 6
        no.inputs['Distortion'].default_value = .8
        e = ramp.color_ramp.elements
        e[0].position = .36; e[1].position = .66
        b.inputs['Coat Weight'].default_value = .25
    else:  # felt, stone, grass
        b.inputs['Specular IOR Level'].default_value = .5 if rough < .3 else .08
        mp.inputs['Scale'].default_value = (scale, scale, scale)
        no.inputs['Scale'].default_value = 26.0; no.inputs['Detail'].default_value = 3
        e = ramp.color_ramp.elements
        e[0].position = .3; e[1].position = .75
    ramp.color_ramp.elements[0].color = lin(c1); ramp.color_ramp.elements[1].color = lin(c2)
    L.new(no.outputs['Fac'], ramp.inputs['Fac'])
    out = ramp.outputs['Color']
    if radial:  # darken away from the middle, for table tops
        gt = N.new('ShaderNodeNewGeometry')
        ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
        L.new(gt.outputs['Position'], ln.inputs[0])
        mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
        mr.inputs['From Min'].default_value = radial * .35; mr.inputs['From Max'].default_value = radial * 1.5
        mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = .12
        L.new(ln.outputs['Value'], mr.inputs['Value'])
        mul = N.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'
        L.new(out, mul.inputs[0]); L.new(mr.outputs['Result'], mul.inputs['Scale'])
        out = mul.outputs['Vector']
    L.new(out, b.inputs['Base Color'])
    if bump:
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = .02
        L.new(no.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    MATS[key] = m
    return m

def wood(c1='#7a3f17', c2='#c27a38', s=1.0): return tex_mat(c1, c2, 'wood', s, .38)
def felt(c1, c2, radial=None): return tex_mat(c1, c2, 'felt', 1.0, .93, .5, radial)

# ---------------------------------------------------------------- geometry
def link(ob):
    bpy.context.scene.collection.objects.link(ob); return ob

def place(ob, loc=(0, 0, 0), rot=(0, 0, 0), m=None, parent=None, bg=False):
    ob.location = loc; ob.rotation_euler = [rad(a) for a in rot]
    if m: ob.data.materials.append(m)
    if parent: ob.parent = parent
    if bg: ob['bg'] = 1
    return ob

def mesh_ob(verts, faces, smooth=True, sharp=40):
    me = bpy.data.meshes.new('g'); me.from_pydata(verts, [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        me.shade_smooth(); me.set_sharp_from_angle(angle=rad(sharp))
    return link(bpy.data.objects.new('g', me))

def bevel(ob, w, seg=4):
    if w > 0:
        md = ob.modifiers.new('b', 'BEVEL'); md.width = w; md.segments = seg
        md.limit_method = 'ANGLE'; md.angle_limit = rad(35); md.harden_normals = False
    return ob

def box(sx, sy, sz, m, loc=(0, 0, 0), rot=(0, 0, 0), bv=.06, **kw):
    x, y, z = sx / 2, sy / 2, sz / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = mesh_ob(v, f)
    return place(bevel(ob, min(bv, min(sx, sy, sz) * .48)), loc, rot, m, **kw)

def prism(pts, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bv=.04, **kw):
    """2D outline in XY, extruded along Z (centred)."""
    n = len(pts); h = depth / 2
    v = [(x, y, -h) for x, y in pts] + [(x, y, h) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    ob = mesh_ob(v, f)
    return place(bevel(ob, bv, 3), loc, rot, m, **kw)

def rrect(w, h, r, n=8):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = rad(a0 + 90 * i / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def slab(w, h, r, d, m, loc=(0, 0, 0), rot=(0, 0, 0), bv=.04, **kw):
    return prism(rrect(w, h, r), d, m, loc, rot, bv, **kw)

def star(n, r1, r2, a0=90):
    return [((r1 if i % 2 == 0 else r2) * math.cos(rad(a0 + i * 180 / n)), (r1 if i % 2 == 0 else r2) * math.sin(rad(a0 + i * 180 / n))) for i in range(2 * n)]

def circle(r, n=40, sx=1.0, sy=1.0):
    return [(r * sx * math.cos(2 * math.pi * i / n), r * sy * math.sin(2 * math.pi * i / n)) for i in range(n)]

def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=64, sharp=35, **kw):
    """profile: list of (radius, z) from bottom to top, spun around Z."""
    v = []; f = []; rings = []
    for r, z in profile:
        if r <= 1e-5:
            rings.append([len(v)]); v.append((0, 0, z))
        else:
            rings.append(list(range(len(v), len(v) + seg)))
            v += [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for i in range(seg)]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: f.append((a[0], b[j], b[i]))
            elif len(b) == 1: f.append((a[i], a[j], b[0]))
            else: f.append((a[i], a[j], b[j], b[i]))
    return place(mesh_ob(v, f, True, sharp), loc, rot, m, **kw)

def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), bv=.05, seg=64, **kw):
    b = min(bv, r * .45, h * .45)
    p = [(0, -h / 2), (r - b, -h / 2)]
    for i in range(1, 5):
        a = rad(-90 + 90 * i / 4); p.append((r - b + b * math.cos(a), -h / 2 + b + b * math.sin(a)))
    for i in range(0, 5):
        a = rad(90 * i / 4); p.append((r - b + b * math.cos(a), h / 2 - b + b * math.sin(a)))
    p.append((0, h / 2))
    return lathe(p, m, loc, rot, seg, **kw)

def sphere(r, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=40, **kw):
    p = [(r * math.cos(rad(-90 + 180 * i / (seg // 2))), r * math.sin(rad(-90 + 180 * i / (seg // 2)))) for i in range(seg // 2 + 1)]
    p[0] = (0, -r); p[-1] = (0, r)
    ob = lathe(p, m, loc, rot, seg, 60, **kw); ob.scale = scale
    return ob

def tube(pts, r, m, taper=None, closed=False, smooth=True, res=24, parent=None, bg=False, loc=(0, 0, 0), rot=(0, 0, 0)):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r; cu.bevel_resolution = 8; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO' if smooth else 'VECTOR'
        if taper: bp.radius = taper[i]
    sp.use_cyclic_u = closed; cu.resolution_u = res
    ob = link(bpy.data.objects.new('t', cu))
    return place(ob, loc, rot, m, parent, bg)

def limb(a, b, r1, r2, m, **kw):
    """rounded capsule from a to b."""
    a, b = V(a), V(b)
    tube([a, b], 1.0, m, taper=[r1, r2], smooth=False, res=2, **kw)
    sphere(r1, m, a, seg=24, **kw); sphere(r2, m, b, seg=24, **kw)

def torus(R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), a0=0, a1=360, seg=96, **kw):
    full = a1 - a0 >= 360
    n = 24 if full else max(6, int((a1 - a0) / 8))
    pts = [(R * math.cos(rad(a0 + (a1 - a0) * i / n)), R * math.sin(rad(a0 + (a1 - a0) * i / n)), 0) for i in range(n if full else n + 1)]
    return tube(pts, r, m, closed=full, loc=loc, rot=rot, **kw)

FONT = None
def text(s, size, m, loc=(0, 0, 0), rot=(0, 0, 0), depth=.01, bv=.006, **kw):
    global FONT
    if FONT is None:
        FONT = bpy.data.fonts.load(r'C:\Windows\Fonts\ariblk.ttf')
    cu = bpy.data.curves.new('f', 'FONT'); cu.body = s; cu.size = size; cu.font = FONT
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = depth; cu.bevel_depth = bv
    return place(link(bpy.data.objects.new('f', cu)), loc, rot, m, **kw)

def empty(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    e = link(bpy.data.objects.new('e', None))
    e.location = loc; e.rotation_euler = [rad(a) for a in rot]; e.scale = (scale,) * 3
    if parent: e.parent = parent
    return e

def floor(m, z=0.0, s=80):
    return box(s, s, 1, m, (0, 0, z - .5), bv=0, bg=True)

def arc_sweep(pts, w, c, fade=True):
    n = len(pts)
    tube(pts, w, glow(c, 1.3), taper=[(i + 1) / n for i in range(n)] if fade else None, bg=True)

# ---------------------------------------------------------------- scene setup
class Cfg: pass

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    global FONT; FONT = None
    c = Cfg()
    c.el = 35.0; c.az = 0.0; c.lens = 80.0; c.fill = .90; c.focus = None
    c.shift = (0.0, 0.0); c.bg = ('#4a6cff', '#141c5c'); c.halos = []
    c.amb = .38; c.key = 2.7; c.rim = 2.2; c.keyaz = -38.0; c.keyel = 52.0
    return c

def world(c):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    N = w.node_tree.nodes; L = w.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputWorld')
    tc = N.new('ShaderNodeTexCoord')
    sub = N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (.5, .6, 0)
    L.new(tc.outputs['Window'], sub.inputs[0])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(sub.outputs['Vector'], ln.inputs[0])
    ramp = N.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position = .02; e[0].color = lin(c.bg[0]); e[1].position = .72; e[1].color = lin(c.bg[1])
    L.new(ln.outputs['Value'], ramp.inputs['Fac'])
    seen = N.new('ShaderNodeBackground'); L.new(ramp.outputs['Color'], seen.inputs['Color'])
    amb = N.new('ShaderNodeBackground'); amb.inputs['Color'].default_value = (.8, .85, 1, 1)
    amb.inputs['Strength'].default_value = c.amb
    lp = N.new('ShaderNodeLightPath'); mix = N.new('ShaderNodeMixShader')
    mx = N.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'
    L.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); L.new(lp.outputs['Is Transmission Ray'], mx.inputs[1])
    L.new(mx.outputs[0], mix.inputs['Fac'])
    L.new(amb.outputs['Background'], mix.inputs[1]); L.new(seen.outputs['Background'], mix.inputs[2])
    L.new(mix.outputs['Shader'], out.inputs['Surface'])

def sun(energy, az, el, color=(1, 1, 1), angle=25):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.color = color; l.angle = rad(angle)
    o = link(bpy.data.objects.new('s', l))
    d = V((math.sin(rad(az)) * math.cos(rad(el)), -math.cos(rad(az)) * math.cos(rad(el)), math.sin(rad(el))))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return o

def lamp(loc, energy, color, size=.3):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = energy; l.color = lin(color)[:3]; l.shadow_soft_size = size
    o = link(bpy.data.objects.new('p', l)); o.location = loc
    return o

def halo(c, loc, r, color, strength=1.0, power=2.2):
    c.halos.append((V(loc), r, color, strength, power))

def make_halo(loc, r, color, strength, power, cam):
    m = bpy.data.materials.new('h'); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); tc = N.new('ShaderNodeTexCoord')
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = r
    mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = 0
    L.new(ln.outputs['Value'], mr.inputs['Value'])
    pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power
    L.new(mr.outputs['Result'], pw.inputs[0])
    st = N.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; st.inputs[1].default_value = strength
    L.new(pw.outputs[0], st.inputs[0])
    em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = lin(color)
    L.new(st.outputs[0], em.inputs['Strength'])
    tr = N.new('ShaderNodeBsdfTransparent'); add = N.new('ShaderNodeAddShader')
    L.new(tr.outputs[0], add.inputs[0]); L.new(em.outputs[0], add.inputs[1])
    L.new(add.outputs[0], out.inputs['Surface'])
    ob = prism_flat(circle(r, 48))
    ob.data.materials.append(m); ob.location = loc
    ob.rotation_euler = cam.rotation_euler
    for a in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'):
        setattr(ob, a, False)

def prism_flat(pts):
    return mesh_ob([(x, y, 0) for x, y in pts], [tuple(range(len(pts)))], False)

def camera(c):
    dg = bpy.context.evaluated_depsgraph_get()
    objs = c.focus
    if objs is None:
        objs = [o for o in bpy.context.scene.collection.objects if o.type in ('MESH', 'CURVE', 'FONT') and not o.get('bg')]
    pts = []
    for o in objs:
        if isinstance(o, Vector): pts.append(o); continue
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        mw = ev.matrix_world
        step = max(1, len(me.vertices) // 600)
        pts += [mw @ me.vertices[i].co for i in range(0, len(me.vertices), step)]
        ev.to_mesh_clear()
    a, e = rad(c.az), rad(c.el)
    back = V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    q = back.to_track_quat('Z', 'Y')
    r, u = q @ V((1, 0, 0)), q @ V((0, 1, 0))
    lo = V([min(p[i] for p in pts) for i in range(3)]); hi = V([max(p[i] for p in pts) for i in range(3)])
    tgt = (lo + hi) / 2
    t = 18.0 / c.lens * c.fill
    d = 10.0
    for _ in range(6):
        d = max(max(abs((p - tgt).dot(r)), abs((p - tgt).dot(u))) / t + (p - tgt).dot(back) for p in pts)
        xs = [(p - tgt).dot(r) / (d - (p - tgt).dot(back)) for p in pts]
        ys = [(p - tgt).dot(u) / (d - (p - tgt).dot(back)) for p in pts]
        tgt += r * ((max(xs) + min(xs)) / 2 * d) + u * ((max(ys) + min(ys)) / 2 * d)
    cam = bpy.data.cameras.new('c'); cam.lens = c.lens; cam.sensor_width = 36
    cam.shift_x, cam.shift_y = c.shift; cam.clip_end = 1000
    o = link(bpy.data.objects.new('c', cam))
    o.location = tgt + back * d; o.rotation_euler = q.to_euler()
    bpy.context.scene.camera = o
    return o

def render(c, path):
    sc = bpy.context.scene
    world(c)
    sun(c.key, c.az + c.keyaz, c.keyel, (1.0, .95, .87), 22)
    sun(.55, c.az + 55, 18, (.78, .86, 1.0), 40)
    sun(c.rim, c.az + 148, 35, (.9, .94, 1.0), 15)
    bpy.context.view_layer.update()
    cam = camera(c)
    for h in c.halos: make_halo(*h, cam=cam)
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
        except Exception:
            continue
        devs = [d for d in prefs.devices if d.type == kind]
        if devs:
            for d in prefs.devices: d.use = d.type == kind
            sc.cycles.device = 'GPU'; break
    sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10; sc.cycles.transparent_max_bounces = 24
    sc.cycles.sample_clamp_indirect = 8
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.view_settings.view_transform = 'Standard'
    try: sc.view_settings.look = 'Medium High Contrast'
    except TypeError: sc.view_settings.look = 'None'
    sc.view_settings.exposure = -.2
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.compression = 90
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- shared props
def die(s, n, loc, rot, body='#fbf6ea', pip='#1c1c28'):
    e = empty(loc, rot)
    box(s, s, s, plastic(body), bv=s * .17, parent=e)
    P = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
         5: [(-1, -1), (1, -1), (-1, 1), (1, 1), (0, 0)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
    top, front, side = n, (n % 6) + 1, ((n + 1) % 6) + 1
    if front == 7 - top: front = (front % 6) + 1
    while side in (top, front, 7 - top, 7 - front): side = (side % 6) + 1
    o = s * .235; h = s * .495; pr = s * .09
    for a, b in P[top]: sphere(pr, mat(pip, .4), (a * o, b * o, h), (1, 1, .25), parent=e)
    for a, b in P[front]: sphere(pr, mat(pip, .4), (a * o, -h, b * o), (1, .25, 1), parent=e)
    for a, b in P[side]: sphere(pr, mat(pip, .4), (h, a * o, b * o), (.25, 1, 1), parent=e)
    return e

def suit(kind, s, m, loc, parent, d=.012):
    if kind == 'heart' or kind == 'spade':
        pts = []
        for i in range(48):
            t = 2 * math.pi * i / 48
            x = 16 * math.sin(t) ** 3
            y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            pts.append((x * s / 32, y * s / 32))
        if kind == 'spade':
            prism([(x, -y) for x, y in pts], d, m, loc, bv=.003, parent=parent)
            prism([(-s * .06, -s * .2), (s * .06, -s * .2), (s * .18, -s * .55), (-s * .18, -s * .55)], d, m, loc, bv=0, parent=parent)
        else:
            prism(pts, d, m, loc, bv=.003, parent=parent)
    else:
        prism([(0, s * .55), (s * .4, 0), (0, -s * .55), (-s * .4, 0)], d, m, loc, bv=.003, parent=parent)

def card(w, h, face, loc, rot, parent=None):
    e = empty(loc, rot, parent=parent)
    slab(w, h, w * .09, .035, mat(face, .35, coat=.2), bv=.012, parent=e)
    return e

def fan(n, spread, R, build, y0=0.0):
    """cards standing up, facing the camera, fanned around a point below."""
    out = []
    for i in range(n):
        t = (i - (n - 1) / 2) * spread
        pivot = empty((0, y0 - i * .05, 0), (0, t, 0))
        e = empty((0, 0, R), (90, 0, 0), parent=pivot)
        build(i, e); out.append(e)
    return out

def ball_seams(r, loc, rot=(18, -22, 25)):
    e = empty(loc, rot)
    sphere(r, mat('#f07a16', .55), seg=64, parent=e)
    k = mat('#2a1206', .6)
    torus(r * 1.0, r * .028, k, parent=e); torus(r, r * .028, k, rot=(90, 0, 0), parent=e)
    for s in (-1, 1):
        torus(r * .8, r * .028, k, (s * r * .6, 0, 0), (0, 90, 0), parent=e)

def eyes(parent, y, z, dx, r, look=(0, 0)):
    for s in (-1, 1):
        sphere(r, plastic('#ffffff'), (s * dx, y, z), (1, .6, 1.15), parent=parent)
        sphere(r * .55, plastic('#15151f'), (s * dx + look[0] * r, y - r * .52, z + look[1] * r), (1, .6, 1.1), parent=parent)
        sphere(r * .16, glow('#ffffff', 1.5), (s * dx + look[0] * r - r * .18, y - r * .86, z + look[1] * r + r * .25), parent=parent)

def crown(loc, s, m=None, parent=None):
    m = m or metal('#ffc531', .2)
    e = empty(loc, parent=parent)
    lathe([(.8 * s, 0), (1.0 * s, 0), (1.05 * s, .35 * s), (.9 * s, .38 * s), (.8 * s, .1 * s)], m, parent=e)
    for i in range(6):
        a = 2 * math.pi * i / 6 + .5
        p = (math.cos(a) * .95 * s, math.sin(a) * .95 * s, .3 * s)
        lathe([(0, 0), (.28 * s, 0), (0, .62 * s)], m, p, parent=e, seg=24)
        sphere(.12 * s, m, (p[0], p[1], .92 * s), parent=e)

# ---------------------------------------------------------------- the games
def air_hockey(c):
    c.el = 41; c.az = -14; c.fill = .92
    floor(tex_mat('#a9d4f4', '#d4ecfd', 'felt', .4, .18, 0, 5.5))
    red = plastic('#e8222f'); blue = plastic('#1565e8')
    torus(1.7, .035, mat('#2a62e0', .3), (0, .3, .005), bg=True)
    box(30, .09, .01, mat('#e02838', .3), (0, .3, .004), bg=True)
    for x in (-3.3, 4.3):
        box(.5, 30, .8, plastic('#232a52'), (x, 0, .4), bv=.18, bg=True)
    for y, col in ((4.2, '#1565e8'),):
        box(30, .45, .8, plastic(col), (0, y, .4), bv=.18, bg=True)
        box(3.0, .5, .42, mat('#05060a', .6), (0, y - .06, .22), bv=.05, bg=True)
    def mallet(x, y, m):
        e = empty((x, y, 0))
        lathe([(0, 0), (1.0, 0), (1.07, .07), (1.07, .34), (.98, .44), (.8, .44), (.74, .24), (.46, .22), (.38, .5),
               (.34, .95), (.45, 1.1), (.5, 1.28), (.4, 1.47), (.2, 1.55), (0, 1.57)], m, parent=e)
        return e
    mallet(-.75, -.4, red)
    mallet(2.0, 2.5, blue)
    px, py = 1.2, -.55
    cyl(.7, .3, plastic('#20222c'), (px, py, .15), bv=.09)
    torus(.44, .06, plastic('#ffd21f'), (px, py, .3))
    for i, (dx, dy) in enumerate(((.55, .28), (.68, .08), (.62, -.18))):
        tube([(px + dx * .85, py + dy, .12), (px + dx * 2.2, py + dy * 1.5, .12)], .035, glow('#ff9a1f', 1.2), taper=[1, .1], bg=True)
    c.focus = [V((-1.9, -1.1, 0)), V((2.4, -1.0, 0)), V((-1.5, .2, 1.7)), V((2.4, 3.1, 1.4)), V((2.1, -1.4, 0))]

def aura_wars(c):
    c.el = 20; c.bg = ('#2a1a6e', '#070418'); c.amb = .25; c.rim = 3.0
    rnd = random.Random(4)
    for i in range(130):
        sphere(rnd.uniform(.008, .028), glow('#ffffff', 1.4), (rnd.uniform(-9, 9), 6, rnd.uniform(-7, 7)), seg=8, bg=True)
    def planet(p, r, c1, c2, g):
        o = sphere(r, tex_mat(c1, c2, 'felt', .08 / r, .55, 0), p, seg=64)
        halo(c, V(p) + V((0, r * .6, 0)), r * 1.85, g, 1.1, 2.0)
        return o
    A = V((-1.15, 0, -.85)); B = V((1.35, .8, 1.05))
    planet(A, 1.2, '#0a62d8', '#54d6ff', '#2fb8ff')
    planet(B, .78, '#c9201c', '#ff9a4a', '#ff4a2a')
    torus(1.72, .028, glow('#7fe4ff', 1.6), A, (14, -24, 0))
    def swarm(ctr, R, col, n, rx):
        mt = glow(col, 3.0)
        for i in range(n):
            a = rnd.uniform(0, 2 * math.pi); d = R + rnd.gauss(0, .11)
            q = V((math.cos(a) * d, math.sin(a) * d, rnd.gauss(0, .08)))
            q.rotate(Euler((rad(rx), rad(-24), 0)))
            sphere(rnd.uniform(.035, .075), mt, ctr + q, seg=10)
    swarm(A, 1.72, '#8ceaff', 120, 14)
    swarm(B, 1.12, '#ffb04a', 55, 30)
    for i in range(70):
        t = i / 69
        p = A.lerp(B, .18 + t * .62) + V((-.55, -.4, .55)) * math.sin(t * math.pi) + V((rnd.gauss(0, .09), rnd.gauss(0, .09), rnd.gauss(0, .09)))
        sphere(.03 + t * .045, glow('#b8f4ff', 3.0), p, seg=10)

def blockfall(c):
    c.el = 20; c.az = -24; c.bg = ('#2b4fd0', '#0a1040')
    cols = {'r': '#ff3b4e', 'o': '#ff8a1c', 'y': '#ffd21f', 'g': '#27d366', 'c': '#16cdea', 'b': '#2f6bff', 'p': '#a648f0'}
    def cube(x, z, col, y=0, e=None):
        box(.96, .96, .96, mat(cols[col], .15, coat=.5), (x, y, z), bv=.14, parent=e)
        slab(.52, .52, .1, .06, mat(cols[col], .1, coat=1, emit=.18), (x, y - .49, z), (90, 0, 0), bv=.025, parent=e)
    rows = ['bb...ggr', 'oobp.yrr']
    for z, row in enumerate(rows[::-1]):
        for x, ch in enumerate(row):
            if ch != '.': cube(x - 3.5, z, ch)
    box(8.5, 1.5, .35, plastic('#1b2468'), (0, 0, -.7), bv=.12)
    e = empty((-.5, -.15, 3.35), (0, 9, 0))
    for x, z in ((-1, 0), (0, 0), (1, 0), (0, -1)): cube(x, z, 'p', 0, e)
    for x in (-1.5, -.5, .5):
        tube([(x, 0, 4.1), (x, 0, 5.2)], .07, glow('#c98aff', 1.5), taper=[1, .05])
    c.fill = .98

def bottle_flip(c):
    c.el = 12; c.az = 0; c.bg = ('#ffb35c', '#d8456b'); c.fill = .96; c.rim = 2.6
    # side table and sofa arm far below
    box(40, 1, 3.0, mat('#7a2d5e', .8), (0, 3.2, -4.6), bg=True)
    tbl = empty((-1.15, .2, -1.55), scale=1.0)
    box(2.6, 1.8, .24, wood(), (0, 0, 0), bv=.08, parent=tbl)
    for x in (-1.05, 1.05):
        for y in (-.65, .65):
            limb((x, y, -.1), (x * 1.1, y * 1.1, -1.7), .11, .07, wood(), parent=tbl)
    teal = felt('#0d7f86', '#16a3a6')
    sofa = empty((1.65, .5, -1.85))
    box(1.9, 1.7, .8, teal, (0, 0, -.35), bv=.28, parent=sofa)
    box(1.9, .5, 1.5, teal, (0, .75, .35), bv=.22, parent=sofa)
    box(.45, 1.8, 1.1, teal, (.95, 0, -.1), bv=.21, parent=sofa)
    # the bottle
    e = empty((.05, -.5, 1.15), (0, 40, 0), 1.08)
    H = 1.45
    prof = [(0, -H), (.5, -H), (.62, -H + .1), (.63, -H + .35), (.57, -H + .45), (.63, -H + .55), (.63, .35), (.6, .55), (.45, .82), (.25, 1.05), (.22, 1.15), (.22, 1.3), (0, 1.3)]
    shell = lathe(prof, mat('#f4fcff', .02, trans=1.0, ior=1.04), parent=e)
    water = lathe([(max(0, r - .045), max(z, -H + .045)) for r, z in prof[:9]] + [(0, .6)], mat('#18a8ff', .05, trans=.62, ior=1.12, emit=.12), parent=e)
    # level water surface (tilted a little, it is sloshing)
    bpy.context.view_layer.update()
    cut = box(5, 5, 4, None, (.05, -.5, -1.05), (0, -9, 0), bv=0, bg=True)
    cut.hide_render = True; cut.hide_viewport = True
    md = water.modifiers.new('w', 'BOOLEAN'); md.operation = 'INTERSECT'; md.object = cut; md.solver = 'EXACT'
    rnd = random.Random(2)
    for i in range(14):
        sphere(rnd.uniform(.025, .07), mat('#d8f4ff', .05, trans=.5, emit=.5), (rnd.uniform(-.4, .4), rnd.uniform(-.4, .1), rnd.uniform(-.1, .35)), parent=e, seg=12)
    cyl(.28, .34, plastic('#0b57d0'), (0, 0, 1.43), bv=.07, parent=e)
    for z in (1.34, 1.43, 1.52): torus(.282, .012, plastic('#0b57d0'), (0, 0, z), parent=e)
    lathe([(.638, -.7), (.655, -.66), (.655, -.18), (.638, -.14)], mat('#ffffff', .4), parent=e)
    lathe([(.658, -.52), (.668, -.49), (.668, -.35), (.658, -.32)], mat('#0b57d0', .4), parent=e)
    for r, a0, a1, w in ((2.0, 105, 170, .06), (2.35, 112, 160, .04), (1.9, -62, -12, .05)):
        pts = [(math.cos(rad(a)) * r * .9, -.4, 1.1 + math.sin(rad(a)) * r * .9) for a in range(a0, a1 + 1, 8)]
        arc_sweep(pts if a0 > 0 else pts, w, '#ffffff')
    c.focus = [shell, V((-2.2, 0, -2.5)), V((2.5, 0, -2.5)), V((0, 0, 2.7))]

def brick_pong(c):
    c.el = 27; c.az = -18; c.bg = ('#3a2a9a', '#0b0830')
    cols = ['#ff3b4e', '#ff9a1c', '#ffd21f', '#2fd86a']
    for r in range(4):
        for i in range(4):
            if (r, i) in ((3, 1), (3, 2), (2, 2)): continue
            box(1.14, .62, .52, mat(cols[r], .16, coat=.5), ((i - 1.5) * 1.2, 0, 3.7 - r * .58), bv=.11)
    rnd = random.Random(3)
    for i in range(9):
        box(rnd.uniform(.1, .28), .1, rnd.uniform(.08, .18), mat(cols[2 + i % 2], .2, coat=.4), (.5 + rnd.uniform(-.6, .6), -.7, 2.2 + rnd.uniform(-.45, .35)), (rnd.uniform(0, 90), rnd.uniform(0, 90), 0), bv=.03)
    b = V((.25, -.5, 1.55))
    sphere(.46, mat('#ffffff', .1, coat=.5, emit=.25), b)
    halo(c, b + V((0, .6, 0)), 1.1, '#8fd8ff', .5)
    tube([(-.85, -.5, .3), b + V((-.28, 0, -.4))], .18, glow('#6fd0ff', 1.3), taper=[.05, 1])
    p = empty((-.7, -.4, -.15), (0, 7, 0))
    cyl(.31, 2.0, plastic('#e9eef8'), (0, 0, 0), (0, 90, 0), parent=p, bv=.06)
    for s in (-1, 1):
        sphere(.38, plastic('#ff3b4e'), (s * 1.1, 0, 0), (1.15, 1, 1), parent=p)
        cyl(.35, .16, metal('#c9ced8'), (s * .75, 0, 0), (0, 90, 0), parent=p)

def bump_arena(c):
    c.el = 31; c.bg = ('#29c7d9', '#0a2f63'); c.fill = .97
    lathe([(0, -1.4), (1.7, -1.2), (3.0, -.55), (3.25, -.2), (3.25, -.04), (3.18, 0), (0, 0)], wood('#8a4a1c', '#d8914a', .6))
    torus(3.1, .09, plastic('#fff4d8'), (0, 0, 0))
    torus(1.4, .03, plastic('#fff4d8'), (0, 0, 0))
    def bot(p, col, lean, face, look):
        e = empty(p, (0, lean, face))
        sphere(.92, plastic(col), (0, 0, .82), (1, 1, .93), parent=e)
        torus(.9, .13, plastic('#2a2c3a'), (0, 0, .45), parent=e)
        eyes(e, -.82, 1.07, .3, .22, look)
        for s in (-1, 1):
            box(.42, .14, .11, matte('#2a1018'), (s * .3, -.87, 1.4), (-14, s * 20, 0), bv=.04, parent=e)
    bot((-.98, -.2, 0), '#ff3552', 17, 28, (.35, 0))
    bot((1.12, .15, .38), '#19a8ff', 34, -30, (-.35, 0))
    s = V((.12, -.95, 1.0))
    prism(star(9, .72, .34), .08, glow('#ffd21f', 1.4), s, (90, 0, 0))
    prism(star(9, .38, .2, 70), .12, glow('#ffffff', 1.4), s + V((0, -.05, 0)), (90, 0, 0))
    c.focus = [V((-2.4, -.3, .5)), V((2.6, 0, 1.1)), V((-.9, 0, 2.4)), V((1.6, 0, 2.9)), V((0, -2.8, -.1))]
    c.fill = .96

def checker_piece(p, m, r=.46, king=False, rot=(0, 0, 0)):
    e = empty(p, rot)
    lathe([(0, 0), (r * .92, 0), (r, .04), (r, .17), (r * .9, .215), (r * .78, .17), (r * .55, .17), (r * .46, .22), (0, .22)], m, parent=e)
    for i in range(24):
        a = 2 * math.pi * i / 24
        cyl(.022, .13, m, (math.cos(a) * r, math.sin(a) * r, .11), parent=e, seg=12, bv=.01)
    if king: crown((0, 0, .2), r * .5, parent=e)
    return e

def board(n, s, light, dark, th=.35, frame=None):
    for i in range(n):
        for j in range(n):
            box(s, s, th, light if (i + j) % 2 == 0 else dark, ((i - (n - 1) / 2) * s, (j - (n - 1) / 2) * s, -th / 2), bv=.015, bg=True)
    if frame:
        L = n * s
        for k in (-1, 1):
            box(L + 1.0, .5, th + .12, frame, (0, k * (L / 2 + .25), -th / 2), bv=.09, bg=True)
            box(.5, L + 1.0, th + .1, frame, (k * (L / 2 + .25), 0, -th / 2), bv=.09, bg=True)

def checkers(c):
    c.el = 31; c.az = -10; c.bg = ('#c9782e', '#3a1606')
    board(8, 1.25, wood('#d9a867', '#f6d59a'), wood('#3f1c0a', '#7a3d18'), frame=wood('#4a2008', '#8a4a1e'))
    red = mat('#e0182a', .22, coat=.4); black = mat('#23222a', .24, coat=.4)
    k = [checker_piece((-.65, -.75, 0), red, .85, True)]
    checker_piece((-.65, -.75, .22), red, .85, False)
    k[0].location.z = 0
    for o in [o for o in bpy.context.scene.collection.objects if o.parent == k[0] and o.type == 'EMPTY']:
        o.location.z = .42
    checker_piece((.95, -.1, 0), black, .72)
    checker_piece((1.15, 1.2, 1.15), red, .72, rot=(22, -18, 0))
    checker_piece((-1.25, 1.35, 0), black, .72)
    for dx in (-.35, .2, .75):
        tube([(1.15 + dx, 1.0, .3), (1.15 + dx, 1.15, .85)], .045, glow('#fff0b0', 1.2), taper=[.05, 1], bg=True)
    c.focus = [V((-1.6, -.9, 0)), V((-.65, -1.6, 0)), V((-.65, -.75, 1.1)), V((1.8, -.2, .1)), V((1.15, 1.2, 1.7)), V((1.95, 1.2, 1.2)), V((-1.8, 1.4, .2))]
    c.fill = .93

def chess_piece(kind, p, m, s=1.0, rot=0):
    e = empty(p, (0, 0, rot), s)
    base = [(0, 0), (.62, 0), (.66, .08), (.6, .18), (.5, .22), (.52, .3), (.4, .38)]
    if kind == 'king':
        lathe(base + [(.27, .75), (.2, 1.45), (.38, 1.52), (.38, 1.6), (.24, 1.66), (.28, 1.75), (.4, 2.15), (.34, 2.2), (0, 2.28)], m, parent=e)
        box(.17, .17, .62, m, (0, 0, 2.52), bv=.045, parent=e); box(.48, .17, .17, m, (0, 0, 2.57), bv=.045, parent=e)
    elif kind == 'pawn':
        lathe(base + [(.24, .6), (.18, .9), (.36, .95), (.34, 1.02), (.18, 1.06), (0, 1.06)], m, parent=e)
        sphere(.31, m, (0, 0, 1.3), parent=e)
    elif kind == 'queen':
        lathe(base + [(.26, .75), (.19, 1.4), (.36, 1.47), (.36, 1.55), (.22, 1.6), (.4, 2.05), (.3, 2.0), (0, 2.1)], m, parent=e)
        for i in range(8):
            a = 2 * math.pi * i / 8
            sphere(.08, m, (.37 * math.cos(a), .37 * math.sin(a), 2.1), parent=e)
        sphere(.15, m, (0, 0, 2.2), parent=e)
    elif kind == 'knight':
        lathe(base + [(.42, .46), (0, .46)], m, parent=e)
        pts = [(-.36, .38), (.34, .38), (.4, .8), (.3, 1.15), (.12, 1.32), (.5, 1.2), (.68, 1.28), (.72, 1.5), (.55, 1.66),
               (.22, 1.86), (.12, 2.18), (-.05, 1.94), (-.34, 1.78), (-.5, 1.42), (-.52, .95)]
        prism(pts, .36, m, (0, 0, 0), (90, 0, 0), bv=.12, parent=e)
        for k in (-1, 1): sphere(.06, mat('#c89b3c', .2, 1), (.22, k * .2, 1.62), parent=e)

def chess(c):
    c.el = 20; c.az = -8; c.bg = ('#2f8f6b', '#08261f')
    board(8, 1.25, wood('#caa070', '#f3d9ae'), wood('#3a1a0a', '#6e3716'), frame=wood('#3a1a08', '#6a3414'))
    white = mat('#f6e7c6', .2, coat=.5); black = mat('#241c1c', .18, coat=.6)
    chess_piece('king', (0, 0, 0), white, 1.12, 20)
    chess_piece('knight', (1.35, -.7, 0), black, 1.2, 196)
    chess_piece('pawn', (-1.25, -.9, 0), white, 1.05)
    chess_piece('queen', (-1.45, 1.1, 0), black, 1.05)
    c.fill = .93

def color_card(e, col, kind):
    w, h = 1.5, 2.3
    slab(w - .16, h - .16, .1, .012, mat(col, .3, coat=.3), (0, 0, .022), bv=.004, parent=e)
    white = mat('#ffffff', .4)
    prism(circle(.62, 48, .85, 1.25), .01, white, (0, 0, .032), (0, 0, -32), bv=0, parent=e)
    ink = mat(col, .35)
    if kind == 'wild':
        for i, cc in enumerate(('#e0251b', '#1667e0', '#36a81c', '#f5bd00')):
            pts = [(0, 0)] + [(math.cos(rad(a)) * .5, math.sin(rad(a)) * .68) for a in range(i * 90, i * 90 + 91, 10)]
            prism(pts, .012, mat(cc, .3), (0, 0, .042), (0, 0, -32), bv=.004, parent=e)
        text('+4', .46, white, (-.34, .82, .045), parent=e)
    else:
        text(kind, .95, ink, (0, 0, .045), depth=.012, parent=e)
        text(kind, .46, white, (-.38, .8, .045), parent=e)

def color_clash(c):
    c.el = 4; c.bg = ('#ffcf2e', '#d3361f')
    C = [('#36a81c', '+2'), ('#1667e0', '5'), ('#e0251b', '7'), ('#16151c', 'wild')]
    def build(i, e):
        slab(1.5, 2.3, .16, .035, mat('#ffffff', .35, coat=.2), bv=.012, parent=e)
        color_card(e, C[i][0], C[i][1])
    fan(4, 21, 2.6, build)
    c.fill = .93

def crate(p, rz=0, gold=False, s=1.5):
    e = empty(p, (0, 0, rz))
    inner = wood('#a8641f', '#e0a252'); trim = wood('#6e3a10', '#b06a28')
    if gold: inner = wood('#1f8a3a', '#46c862'); trim = wood('#0f5a24', '#2b9244')
    box(s * .9, s * .9, s * .9, inner, (0, 0, s / 2), bv=.02, parent=e)
    t = s * .15; h = s / 2
    for a in (-1, 1):
        for b in (-1, 1):
            box(t, t, s, trim, (a * (h - t / 2), b * (h - t / 2), h), bv=.035, parent=e)
            box(s - 2 * t, t, t, trim, (0, a * (h - t / 2), h + b * (h - t / 2)), bv=.035, parent=e)
            box(t, s - 2 * t, t, trim, (a * (h - t / 2), 0, h + b * (h - t / 2)), bv=.035, parent=e)
    box(s * 1.05, t * .55, t, trim, (0, -h + t * .5, h), (0, -45, 0), bv=.03, parent=e)
    box(t * .55, s * 1.05, t, trim, (h - t * .5, 0, h), (45, 0, 0), bv=.03, parent=e)
    for a in (-1, 1):
        for b in (-1, 1):
            sphere(.035, metal('#d8d8d8'), (a * (h - t / 2), -h - .005, h + b * (h - t / 2)), parent=e)

def toy(p, rz, shirt, pose, hat=None, skin='#f2b184', scale=1.0, pants='#2a3458', shoe='#f4f4f4', hair='#4a2410', look=(0, 0), tilt=(0, 0)):
    """chunky toy person, faces -Y. pose: hip/chest/head points and hand/foot positions."""
    e = empty(p, (tilt[0], tilt[1], rz), scale)
    sk = mat(skin, .45); sh = plastic(shirt); pn = matte(pants); so = plastic(shoe)
    hip = V(pose['hip']); ch = V(pose['chest']); hd = V(pose['head'])
    limb(hip, ch, .34, .45, sh, parent=e)
    sphere(.34, pn, hip + V((0, 0, -.04)), (1.08, 1.02, .85), parent=e)
    for k, s in (('L', -1), ('R', 1)):
        sho = ch + V((s * .42, 0, .08)); el = V(pose['elb' + k]); hand = V(pose['hand' + k])
        limb(sho, el, .17, .13, sh, parent=e); limb(el, hand, .13, .11, sk, parent=e)
        sphere(.17, sk, hand, parent=e)
        hp = hip + V((s * .2, 0, -.08)); kn = V(pose['knee' + k]); ft = V(pose['foot' + k])
        limb(hp, kn, .22, .17, pn, parent=e); limb(kn, ft, .16, .12, pn, parent=e)
        box(.36, .55, .24, so, ft + V((0, -.12, -.04)), bv=.11, parent=e)
    h = empty(hd, parent=e)
    sphere(.58, sk, parent=h, seg=56)
    eyes(h, -.5, .05, .2, .14, look)
    sphere(.09, sk, (0, -.58, -.1), parent=h)
    torus(.14, .027, mat('#5a1a14', .5), (0, -.545, -.2), (90, 0, 0), 200, 340, parent=h)
    for s in (-1, 1):
        sphere(.13, sk, (s * .57, 0, -.02), (.6, .8, 1), parent=h)
    if hair:
        hm = mat(hair, .6)
        sphere(.61, hm, (0, .09, .13), (1.02, 1.0, .93), parent=h)
        for x, z, r in ((-.3, .46, .2), (0, .53, .23), (.28, .47, .19)):
            sphere(r, hm, (x, -.22, z), parent=h)
    if hat == 'band':
        torus(.575, .07, plastic('#ffffff'), (0, 0, .27), (-12, 0, 0), parent=h)
    return e

def dots_and_boxes(c):
    c.el = 52; c.az = -14; c.bg = ('#22a6b8', '#07354a'); c.fill = .98
    box(5.5, 5.5, .45, mat('#f3e6c4', .55), (0, 0, -.23), bv=.22)
    red = plastic('#ef2b3a'); blue = plastic('#1465ee'); peg = plastic('#20212c')
    s = 2.1
    P = lambda i, j: V(((i - 1) * s, (j - 1) * s, .3))
    for i in range(3):
        for j in range(3):
            cyl(.33, .6, peg, (P(i, j).x, P(i, j).y, .3), bv=.24)
    def stick(a, b, m):
        a, b = P(*a), P(*b); d = (b - a).normalized()
        limb(a + d * .45, b - d * .45, .22, .22, m)
    for a, b, m in (((0, 0), (1, 0), red), ((0, 0), (0, 1), red), ((1, 0), (1, 1), red), ((0, 1), (1, 1), red),
                    ((1, 1), (2, 1), blue), ((2, 1), (2, 2), blue), ((1, 2), (2, 2), blue), ((0, 1), (0, 2), red), ((1, 0), (2, 0), blue)):
        stick(a, b, m)
    for x, y, col in ((-1.05, -1.05, '#ff5662'), (1.05, 1.05, '#3d86ff')):
        box(1.65, 1.65, .14, mat(col, .3, coat=.3), (x, y, .06), bv=.06)
    prism(star(5, .62, .28), .12, plastic('#ffd21f'), (-1.05, -1.05, .2), bv=.04)
    # the line that closes the third box, about to drop in
    limb((0, .5, 1.25), (0, 1.65, 1.55), .22, .22, blue)
    torus(.34, .05, glow('#ffe23a', 1.2), P(1, 2) + V((0, 0, .32)))

def ship(e, L, w=.62):
    grey = mat('#8c99ab', .35, .35); dk = mat('#4a5466', .45, .35); red = mat('#c42a2a', .4)
    hull = [(-L / 2, w * .75), (L * .22, w * .75), (L / 2, 0), (L * .22, -w * .75), (-L / 2, -w * .75), (-L / 2 - .15, 0)]
    prism([(x * .96, y * .86) for x, y in hull], .34, red, (0, 0, .17), bv=.1, parent=e)
    prism(hull, .45, grey, (0, 0, .53), bv=.1, parent=e)
    box(L * .3, w * .85, .35, grey, (-L * .1, 0, .9), bv=.1, parent=e)
    box(L * .17, w * .65, .34, dk, (-L * .13, 0, 1.22), bv=.1, parent=e)
    cyl(.17, .65, dk, (-L * .22, 0, 1.55), parent=e)
    cyl(.19, .1, mat('#14171f', .5), (-L * .22, 0, 1.9), parent=e)
    tube([(-L * .04, 0, 1.35), (-L * .04, 0, 2.15)], .03, dk, parent=e)
    for x, d in ((L * .23, 1), (-L * .4, -1)):
        cyl(.25, .22, dk, (x, 0, .86), parent=e, bv=.09)
        for y in (-.09, .09):
            cyl(.055, .7, dk, (x + d * .45, y, .92), (0, 90, 0), parent=e, seg=20, bv=.02)

def splash(c, p, s=1.0):
    rnd = random.Random(7); m = mat('#f2fbff', .5, emit=.25)
    for i in range(90):
        a = rnd.uniform(0, 6.28); d = rnd.uniform(.05, .65); h = rnd.uniform(0, 1.9) * (1 - d)
        sphere(rnd.uniform(.04, .13) * s, m, V(p) + V((math.cos(a) * d * s, math.sin(a) * d * s, h * s)), seg=12)

def fleet_battle(c):
    c.el = 20; c.az = 8; c.bg = ('#8fd4ff', '#16539a'); c.fill = .95
    n = 70; S = 50.0
    verts = []; faces = []
    for j in range(n + 1):
        for i in range(n + 1):
            x = -S / 2 + S * i / n; y = -S / 2 + S * j / n
            verts.append((x, y, .09 * math.sin(x * 1.9 + y * .6) + .07 * math.sin(y * 2.7 - x * .8)))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; faces.append((a, a + 1, a + n + 2, a + n + 1))
    place(mesh_ob(verts, faces), m=tex_mat('#073f86', '#0b5cab', 'felt', .07, .2, 0), bg=True)
    e = empty((-.2, 0, -.05), (0, -5, -22))
    ship(e, 5.0, .7)
    c.focus = [V((-3.2, 1.2, 0)), V((3.1, -1.6, 0)), V((2.5, -2.2, 0)), V((-1.6, 0, 3.0)), V((2.6, -.9, 3.0))]
    splash(c, (2.5, -2.0, 0), 1.0)
    # incoming shell
    b = V((1.15, -.9, 2.5))
    sphere(.44, metal('#2a2d38', .3), b, (1, 1, 1))
    tube([b + V((.15, 0, .15)), b + V((.9, .3, 1.0))], .24, glow('#ff8a1c', 1.8), taper=[1, .02])
    halo(c, b, .8, '#ff9a2a', .8)
    # forward gun firing at the other fleet
    bpy.context.view_layer.update()
    m = e.matrix_world @ V((2.25, 0, .95))
    d = (e.matrix_world.to_3x3() @ V((1, 0, .12))).normalized()
    sphere(.27, glow('#fff2a0', 2.2), m + d * .15)
    for k in range(7):
        a = 2 * math.pi * k / 7
        q = d.orthogonal().normalized(); q.rotate(Matrix.Rotation(a, 3, d))
        tube([m, m + d * .6 + q * .6], .14, glow('#ff8a14', 1.8), taper=[1, .03])
    halo(c, m, 1.2, '#ff8a1c', .9)
    for p, r in (((-1.35, .1, 2.35), .24), ((-1.6, .2, 2.75), .33), ((-2.0, .3, 3.2), .42)):
        sphere(r, matte('#4a4f5e'), p)

def four_in_a_row(c):
    c.el = 8; c.az = -13; c.bg = ('#ffcf3a', '#e0561c'); c.fill = .93
    s = 1.0; nx, nz = 5, 4
    blue = mat('#1450e0', .22, coat=.5)
    frame = slab(nx * s + .35, nz * s + .3, .3, .36, blue, (0, 0, (nz - 1) * s / 2), (90, 0, 0), bv=.05)
    grid = ['.....', '..r..', '.yry.', 'yrryr']
    red = plastic('#f0202c'); yel = plastic('#ffca12')
    def disc(p, m):
        e = empty(p, (90, 0, 0))
        cyl(.42, .34, m, bv=.08, parent=e)
        torus(.27, .045, m, (0, 0, .15), parent=e); torus(.27, .045, m, (0, 0, -.15), parent=e)
    cutters = []
    for r in range(nz):
        for i in range(nx):
            x = (i - (nx - 1) / 2) * s; z = r * s
            ct = cyl(.37, 2, None, (x, 0, z), (90, 0, 0), bg=True, bv=.02)
            ct.hide_render = True; cutters.append(ct)
            ch = grid[nz - 1 - r][i]
            if ch == '.': cyl(.4, .04, mat('#071a5c', .7), (x, .16, z), (90, 0, 0))
            if ch != '.': disc((x, -.02, z), red if ch == 'r' else yel)
    for ct in cutters:
        md = frame.modifiers.new('h', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = ct; md.solver = 'EXACT'
    for r in range(nz):
        for i in range(nx):
            torus(.39, .06, blue, ((i - (nx - 1) / 2) * s, -.19, r * s), (90, 0, 0))
    for k in (-1, 1):
        box(.36, 1.5, .5, plastic('#0d2f96'), (k * (nx / 2 + .22), 0, -.55), bv=.16)
        box(.3, .5, 1.6, blue, (k * (nx / 2 + .2), 0, .1), bv=.13)
    disc((0, 0, 4.45), red)
    for x in (-.22, .22):
        tube([(x, 0, 4.95), (x, 0, 5.5)], .045, glow('#ffffff', 1.2), taper=[1, .05])

def gomoku(c):
    c.el = 52; c.az = -6; c.bg = ('#7a3a14', '#1e0a02'); c.fill = 1.0
    box(8.6, 8.6, .9, wood('#c9852f', '#f2bd62', .5), (0, 0, -.45), bv=.12, bg=True)
    k = mat('#4a2408', .6)
    for i in range(-4, 5):
        box(8.0, .035, .004, k, (0, i, .001), bv=0, bg=True)
        box(.035, 8.0, .004, k, (i, 0, .002), bv=0, bg=True)
    black = mat('#101015', .13, coat=.6); white = mat('#fbf8f0', .18, coat=.5)
    def stone(x, y, m, z=0.0, rot=(0, 0, 0)):
        sphere(.47, m, (x, y, z + .2), (1, 1, .46), rot, seg=56)
    for i in range(-2, 2): stone(i, i, black)
    for x, y in ((-1, 0), (0, 1), (-2, -1), (1, 2), (2, 0)): stone(x, y, white)
    stone(1, -1, white)
    stone(2.0, 2.0, black, .8, (22, -14, 0))
    torus(.55, .045, glow('#ffd21f', 1.5), (2, 2, .02))
    c.focus = [V((-2.3, -2.4, 0)), V((2.45, 2.3, 1.2)), V((-2.4, -1.0, .3)), V((2.35, -.1, .3))]
    c.fill = .96

def hoop_scene(c):
    pass

def hot_hoops(c):
    c.el = 8; c.bg = ('#5a4cf0', '#141056'); c.fill = .91; c.keyel = 42
    floor(wood('#d9822c', '#ffb65c', .5), -.15)
    # hoop
    hx = 2.15
    box(.16, 2.0, 1.45, mat('#dff2ff', .05, trans=.85, ior=1.05), (hx + .5, .1, 4.15), bv=.05)
    white = plastic('#ffffff'); orange = plastic('#ff5a14')
    for z, hh in ((3.43, 2.0), (4.87, 2.0)): box(.2, hh, .1, white, (hx + .48, .1, z))
    for y in (-.9, 1.1): box(.2, .1, 1.5, white, (hx + .48, y, 4.15))
    box(.22, .7, .09, orange, (hx + .42, 0, 4.0))
    torus(.66, .075, orange, (hx - .28, -.15, 3.55))
    box(.28, .22, .12, orange, (hx + .38, -.12, 3.55))
    for i in range(12):
        a = 2 * math.pi * i / 12
        for d in (1, -1):
            b = a + d * .75
            tube([(hx - .28 + math.cos(a) * .64, -.15 + math.sin(a) * .64, 3.52),
                  (hx - .28 + math.cos((a + b) / 2) * .46, -.15 + math.sin((a + b) / 2) * .46, 3.1),
                  (hx - .28 + math.cos(b) * .4, -.15 + math.sin(b) * .4, 2.75)], .022, white, res=8)
    cyl(.14, 3.8, metal('#9aa4b8'), (hx + .95, .2, 1.8))
    # shooter, mid jump
    toy((-1.25, -.1, .55), 38, '#ff4a1c', dict(
        hip=(0, 0, .95), chest=(0, 0, 1.55), head=(0, -.02, 2.45),
        elbL=(-.72, -.25, 2.05), handL=(-.35, -.4, 2.95), elbR=(.78, -.2, 2.1), handR=(.62, -.35, 3.0),
        kneeL=(-.35, -.4, .55), footL=(-.42, .05, .1), kneeR=(.38, .05, .4), footR=(.55, .35, -.05)),
        hat='band', pants='#8a1c08', tilt=(0, 9), look=(.4, .3))
    # blocker
    toy((.75, .25, .1), -34, '#12b8ff', dict(
        hip=(0, 0, .95), chest=(0, 0, 1.55), head=(0, -.02, 2.42),
        elbL=(-.8, -.2, 2.0), handL=(-.72, -.4, 2.9), elbR=(.8, -.1, 1.3), handR=(1.05, -.4, 1.05),
        kneeL=(-.35, -.15, .5), footL=(-.45, 0, .08), kneeR=(.36, -.1, .5), footR=(.55, .05, .08)),
        skin='#a86a43', hair='#171010', pants='#08457a', tilt=(0, -8), look=(-.4, .35))
    ball_seams(.52, (-.35, -.75, 4.25))
    arc_sweep([(-1.35, -.7, 3.75), (-1.0, -.72, 4.3), (-.75, -.74, 4.4)], .07, '#ffd21f')

def liars_dice(c):
    c.el = 30; c.az = -6; c.bg = ('#1f9a68', '#04301f')
    floor(felt('#0c6b45', '#15905e', 4.6))
    leather = tex_mat('#4a1d0c', '#7a3316', 'felt', 1.4, .45, .7)
    cup = empty((-.55, 1.0, 1.75), (-18, 52, 0))
    lathe([(0, 1.55), (.9, 1.55), (1.0, 1.4), (1.22, -1.25), (1.28, -1.4), (1.15, -1.42), (1.08, -1.2), (.88, 1.3), (0, 1.35)], leather, parent=cup)
    gold = metal('#f0b83a', .25)
    for r, z in ((1.25, -1.28), (1.05, 1.0)): torus(r, .065, gold, (0, 0, z), parent=cup)
    lathe([(1.145, -.75), (1.175, -.7), (1.12, -.1), (1.1, -.1)], plastic('#b3121c'), parent=cup)
    die(1.25, 6, (-.65, -.9, .63), (0, 0, 14))
    die(1.25, 5, (.95, -.35, .63), (0, 0, -28), '#e5202e', '#ffffff')
    die(1.1, 1, (1.05, -1.75, 1.15), (24, -30, 20))
    c.fill = .95

def lights_out(c):
    c.el = 45; c.az = -20; c.bg = ('#33407a', '#090b1c'); c.amb = .2; c.fill = 1.06
    box(4.9, 4.9, .6, mat('#171a26', .3, .5), (0, 0, -.35), bv=.28)
    on = ['..#..', '.###.', '#####', '.###.', '..#..']
    on = ['..#..', '.#.#.', '#.#.#', '.#.#.', '..#..']
    on = ['.....', '..#..', '.###.', '..#..', '.....']
    for j, row in enumerate(on):
        for i, ch in enumerate(row):
            x, y = (i - 2) * .9, (2 - j) * .9
            lit = ch == '#'
            h = .42
            if (i, j) == (2, 2): h = .24
            box(.76, .76, h, mat('#ffcb1f', .25, emit=.85) if lit else mat('#3a4158', .22, coat=.5), (x, y, h / 2 - .1), bv=.16)
            if lit:
                lamp((x, y, h + .35), 5, '#ffb81f')
                box(.46, .46, .02, glow('#fff0a8', 1.25), (x, y, h - .09), bv=.15)

def link_flow(c):
    c.el = 52; c.az = -14; c.bg = ('#222a44', '#080a14'); c.fill = 1.0
    s = 1.0
    for i in range(5):
        for j in range(5):
            box(.95, .95, .3, mat('#252c48', .35), ((i - 2) * s, (j - 2) * s, -.15), bv=.1)
    P = lambda i, j, z=.3: V(((i - 2) * s, (j - 2) * s, z))
    def path(cells, col):
        m = mat(col, .14, coat=.6, emit=.12)
        for a, b in zip(cells, cells[1:]):
            limb(P(*a), P(*b), .23, .23, m)
        for a in (cells[0], cells[-1]):
            lathe([(0, 0), (.4, 0), (.43, .12), (.4, .4), (.28, .55), (0, .6)], m, P(a[0], a[1], 0))
    path([(0, 4), (4, 4), (4, 2)], '#ff2d42')
    path([(0, 3), (0, 0), (2, 0)], '#1f8bff')
    path([(1, 3), (3, 3), (3, 1), (4, 1), (4, 0), (3, 0)], '#ffcc0a')
    path([(1, 2), (1, 1), (2, 1), (2, 2)], '#2fd85a')

def mancala(c):
    c.el = 47; c.az = -22; c.bg = ('#1f8a8a', '#05282e'); c.fill = 1.02
    floor(felt('#0e5f66', '#16808a', 5.0), -.9)
    body = slab(8.6, 3.6, 1.5, .9, wood('#8a4416', '#d0883c', .55), (0, 0, -.45), bv=.18)
    pits = [(x, y, .6, .6) for x in (-1.5, 0, 1.5) for y in (-.78, .78)] + [(-3.2, 0, .62, 1.35), (3.2, 0, .62, 1.35)]
    for x, y, rx, ry in pits:
        ct = sphere(1, wood('#4a1f08', '#8a4a1c', .55), (x, y, .12), (rx, ry, .72), bg=True)
        ct.hide_render = True
        md = body.modifiers.new('p', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = ct; md.solver = 'EXACT'
        md.material_mode = 'TRANSFER'
    rnd = random.Random(9)
    cols = ['#1fb6ff', '#ff3d6e', '#ffd21f', '#35d96a', '#b565ff']
    for x, y, rx, ry in pits:
        n = 11 if ry > 1 else rnd.choice((3, 4, 5))
        for i in range(n):
            a = i * 2.4; d = math.sqrt((i + .5) / n) * .55
            col = cols[rnd.randrange(5)]
            sphere(.2, mat(col, .05, trans=.55, ior=1.4, emit=.14), (x + math.cos(a) * d * rx, y + math.sin(a) * d * ry, -.34 + (i % 3) * .1 + (.12 if i > 6 else 0)), (1, 1.15, .75), (rnd.uniform(-20, 20), 0, rnd.uniform(0, 180)))
    for i, col in enumerate(('#1fb6ff', '#ff3d6e', '#ffd21f')):
        sphere(.24, mat(col, .05, trans=.5, emit=.2), (-.9 + i * .65, -.6 + i * .2, 1.1 + i * .35 - i * i * .08), (1, 1.15, .78), (20, 30, i * 40))
    c.focus = [V((-3.2, -1.6, 0)), V((3.2, -1.6, 0)), V((-3.2, 1.6, 0)), V((3.2, 1.6, 0)), V((0, 0, 1.8))]

def memory_match(c):
    c.el = 34; c.az = 0; c.bg = ('#8a4ad8', '#240a55'); c.fill = .92
    def back(e):
        slab(1.4, 1.9, .12, .012, mat('#2a3ab8', .3, coat=.4), (0, 0, .026), bv=.005, parent=e)
        for sx in (.52, .34):
            prism([(0, sx * 1.25), (sx, 0), (0, -sx * 1.25), (-sx, 0)], .012, metal('#ffd45a', .3) if sx > .4 else mat('#2a3ab8', .3), (0, 0, .035 if sx > .4 else .045), bv=.004, parent=e)
        prism(star(4, .24, .09), .012, metal('#ffd45a', .3), (0, 0, .056), bv=.004, parent=e)
    def face(e):
        prism(star(5, .62, .29), .09, mat('#ffbf0a', .2, coat=.5), (0, 0, .06), bv=.04, parent=e)
    def mk(p, rot, up):
        e = card(1.62, 2.12, '#fffaf0', p, rot)
        (face if up else back)(e)
    mk((-.92, .5, 2.0), (74, -8, 0), True)
    mk((.92, .4, 2.15), (74, 9, 0), True)
    for x, y, r in ((-1.75, -1.0, -5), (0, -1.15, 3), (1.75, -1.0, 7)):
        mk((x, y, 0), (0, 0, r), False)
    rnd = random.Random(5)
    for x, z, s in ((0, 3.55, .3), (-2.0, 2.9, .17), (2.0, 3.3, .2)):
        prism(star(4, s, s * .28), .05, glow('#fff2a8', 1.5), (x, -.4, z), (90, 0, 0), bv=.015)

def merge_quest(c):
    c.el = 25; c.az = -18; c.bg = ('#ffd23a', '#d86a08'); c.fill = .92
    def tile(n, col, ink, p, s=1.9, rot=(0, 0, 0)):
        e = empty(p, rot, s / 1.9)
        box(1.9, .85, 1.9, mat(col, .22, coat=.4), bv=.3, parent=e)
        t = str(n)
        text(t, {1: 1.15, 2: .98, 3: .74, 4: .62}[len(t)], mat(ink, .35), (0, -.45, 0), (90, 0, 0), depth=.07, bv=.018, parent=e)
    tile(2048, '#f59a00', '#ffffff', (0, -.2, 2.55), 2.5, (0, -5, 0))
    tile(64, '#f2542d', '#ffffff', (-1.15, 0, .1), 1.8, (0, 6, 0))
    tile(16, '#f78a45', '#ffffff', (1.0, .1, .1), 1.8, (0, -4, 0))
    for a in range(0, 360, 45):
        p = V((math.cos(rad(a)), 0, math.sin(rad(a))))
        o = V((0, .5, 2.55))
        if a == 270: continue
        tube([o + p * 1.65, o + p * 2.1], .09, glow('#fff6c0', 1.3), taper=[1, .1], bg=True)
    halo(c, (0, .6, 2.55), 2.8, '#fff0a0', .5)

def mine(p, r):
    m = mat('#262833', .22, .6)
    sphere(r, m, p, seg=64)
    dirs = [V((x, y, z)).normalized() for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if abs(x) + abs(y) + abs(z) in (1, 2)]
    for d in dirs[::1]:
        if d.z < -.6: continue
        a = V(p) + d * r * .85; b = V(p) + d * r * 1.38
        limb(a, b, r * .11, r * .075, m)
    sphere(r * .2, glow('#ff2a2a', 2.0), V(p) + V((-.35, -.88, .32)).normalized() * r * 1.0)

def minesweeper(c):
    c.el = 36; c.az = -14; c.bg = ('#8fb8e8', '#233a66'); c.fill = .96
    up = mat('#aab6cc', .28, .2); down = mat('#dfe4ee', .5)
    nums = {(0, 0): ('1', '#1450e0'), (1, 0): ('2', '#0f8a2a'), (2, 0): ('1', '#1450e0'), (3, 1): ('3', '#e0141e'), (0, 1): ('1', '#1450e0')}
    for i in range(-1, 6):
        for j in range(-1, 5):
            x, y = (i - 1.6) * 1.0, (j - 1.4) * 1.0
            if (i, j) in nums:
                box(.96, .96, .2, down, (x, y, -.06), bv=.04, bg=True)
                text(nums[(i, j)][0], .72, mat(nums[(i, j)][1], .4), (x, y, .07), depth=.03, bg=True)
            else:
                box(.95, .95, .42, up, (x, y, .05), bv=.13, bg=True)
    mine((.35, -.1, 1.15), .78)
    # flag
    f = empty((-1.5, .35, .25))
    cyl(.36, .16, mat('#262833', .3, .4), (0, 0, .08), parent=f)
    cyl(.07, 2.1, metal('#e8ecf4'), (0, 0, 1.1), parent=f)
    sphere(.11, metal('#ffc531'), (0, 0, 2.18), parent=f)
    prism([(0, .45), (1.05, 0), (0, -.45)], .08, plastic('#f0202c'), (.06, 0, 1.65), (90, 0, 0), parent=f)
    c.focus = [V((-1.9, -.8, 0)), V((1.7, -1.2, 0)), V((-1.5, .35, 2.7)), V((1.5, .2, 2.0)), V((-.5, -1.9, 0))]

def mini_golf(c):
    c.el = 17; c.az = -8; c.bg = ('#9fe0ff', '#2f86e0'); c.fill = .97
    floor(felt('#2f9a28', '#52c23a'), -.05)
    for x, y, r in ((-7, 12, 3.2), (6, 14, 4.0), (0, 18, 4.5)):
        sphere(r, felt('#1f7a2a', '#2f9a34'), (x, y, -1.2), (1.4, 1, .8), bg=True)
    # windmill
    w = empty((-1.65, 2.6, 0))
    lathe([(1.15, 0), (.8, 2.6), (.7, 2.65), (0, 2.7)], plastic('#fff3dc'), parent=w, seg=8, sharp=20)
    lathe([(.98, 2.55), (.9, 2.75), (0, 3.9)], plastic('#e0322c'), parent=w, seg=8, sharp=20)
    box(.5, .2, .8, wood(), (0, -1.05, .4), parent=w)
    hub = empty((0, -1.05, 2.45), (0, 20, 0), parent=w)
    cyl(.17, .4, wood(), (0, 0, 0), (90, 0, 0), parent=hub)
    for a in range(4):
        b = empty(rot=(0, a * 90, 0), parent=hub)
        box(.12, .08, 1.9, wood(), (0, -.15, .95), parent=b)
        box(.55, .06, 1.35, plastic('#f4f7ff'), (.3, -.15, 1.2), parent=b)
    # cup and flag
    cyl(.5, .03, mat('#07120a', .9), (1.4, .9, -.03), bg=True)
    torus(.5, .04, plastic('#ffffff'), (1.4, .9, -.02))
    cyl(.055, 3.0, metal('#f0f2f6'), (1.4, .9, 1.5))
    prism([(0, .45), (1.15, 0), (0, -.45)], .06, plastic('#ff2d3c'), (1.45, .9, 2.55), (90, 0, 0))
    # ball
    p = V((.15, -2.2, .72))
    ball = sphere(.72, plastic('#fbfdff'), p, seg=96)
    n = 150
    me = ball.data
    dim = [V((math.cos(i * 2.39996) * math.sqrt(1 - z * z), math.sin(i * 2.39996) * math.sqrt(1 - z * z), z)) for i, z in ((i, 1 - 2 * (i + .5) / n) for i in range(n))]
    for v in me.vertices:
        d = v.co.normalized()
        near = max(d.dot(q) for q in dim)
        if near > .9955: v.co = d * (.72 - .03 * min(1, (near - .9955) / .003))
    me.update()
    lathe([(0, 0), (.06, 0), (.08, .1), (0, .1)], wood(), (p.x, p.y, -.05))
    c.focus = [V((-3.2, 2.6, 3.9)), V((2.6, .9, 3.0)), V((-.7, -2.2, 0)), V((1.0, -2.2, 1.4))]
    # sphere() uses 40 segments by default; dimples need more
    c.fill = .95

def parkour_rush(c):
    c.el = 13; c.az = 0; c.bg = ('#ffb04a', '#8a1f8a'); c.fill = .98; c.rim = 3.2; c.keyaz = -30
    sphere(2.6, glow('#ffe27a', 1.05), (2.6, 16, 1.6), bg=True)
    rnd = random.Random(11)
    for i in range(-9, 10):
        h = rnd.uniform(2, 5.5)
        box(1.35, 1, h, mat('#6a2a78', .9), (i * 1.5, 11, -6 + h / 2 + 1.0), bg=True)
    def roof(x, top, w, col):
        box(w, 3.0, 5, mat(col, .75), (x, .3, top - 2.65), bv=.05, bg=True)
        box(w + .25, 3.25, .32, plastic('#f4e8d4'), (x, .3, top - .16), bv=.08, bg=True)
        for i in range(int(w // .95)):
            for k in range(3):
                box(.45, .1, .6, glow('#ffd76a', 1.0) if rnd.random() < .5 else mat('#1c2a5a', .1), (x - w / 2 + .65 + i * .95, -1.22, top - 1.0 - k * .95), bv=.04, bg=True)
    roof(-3.4, -.2, 4.0, '#b8402e')
    roof(3.4, -.75, 3.8, '#2c5296')
    toy((-.1, -.3, .7), 55, '#1769ff', dict(
        hip=(0, .1, .95), chest=(0, -.22, 1.55), head=(0, -.5, 2.3),
        elbL=(-.75, -.55, 1.45), handL=(-.7, -1.05, 1.9), elbR=(.75, .3, 1.7), handR=(.85, .85, 1.45),
        kneeL=(-.28, .85, .65), footL=(-.32, 1.55, .95), kneeR=(.28, -.75, .95), footR=(.32, -1.05, .2)),
        skin='#e8a070', hair='#3a1a08', hat='band', pants='#22263c', shoe='#ff3d2e', scale=1.08, look=(0, .1))
    for z, x0, l in ((2.7, -2.2, 1.1), (1.95, -2.55, 1.4), (1.2, -2.2, 1.0)):
        tube([(x0 - l, -.3, z - .15), (x0, -.3, z)], .055, glow('#ffffff', 1.1), taper=[.02, 1], bg=True)
    c.focus = [V((-3.0, -1.2, -1.9)), V((3.0, -1.2, -1.9)), V((0, -.3, 4.2))]

def pool_ball(n, p, col, striped=False, face=None, r=.62):
    e = empty(p, face or (0, 0, 0))
    ivory = mat('#fbf6e6', .08, coat=.6); paint = mat(col, .08, coat=.6)
    o = sphere(r, ivory if striped else paint, seg=96, parent=e)
    if striped:
        o.data.materials.append(paint)
        for poly in o.data.polygons:
            if abs(poly.center.z) < r * .55: poly.material_index = 1
    if n:
        # number spot facing the camera (-Y, a little up)
        s = empty(rot=(65, 0, 0), parent=e)
        v = []; k = 40
        v.append((0, 0, r * 1.004))
        for ring in (.18, .33, .46):
            for i in range(k):
                a = 2 * math.pi * i / k
                v.append((math.sin(ring) * math.cos(a) * r * 1.004, math.sin(ring) * math.sin(a) * r * 1.004, math.cos(ring) * r * 1.004))
        f = [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)]
        for q in range(2):
            b = 1 + q * k
            f += [(b + i, b + k + i, b + k + (i + 1) % k, b + (i + 1) % k) for i in range(k)]
        place(mesh_ob(v, f), m=ivory, parent=s)
        text(str(n), r * (.4 if n < 10 else .34), mat('#0c0c10', .4), (0, 0, r * 1.012), depth=.002, bv=0, parent=s)

def pool(c):
    c.el = 37; c.az = -4; c.bg = ('#12805a', '#03271c'); c.fill = .95
    floor(felt('#087048', '#0e9560', 5.2))
    pool_ball(8, (-.15, -.2, .62), '#101014')
    pool_ball(1, (-1.3, .65, .62), '#ffbe0a')
    pool_ball(3, (1.12, .6, .62), '#d8141c')
    pool_ball(11, (.0, 1.65, .62), '#1450c8', True, (0, 8, 0))
    pool_ball(0, (.95, -1.75, .62), '#fbf8ee')
    # cue coming at the cue ball
    tip = V((1.35, -2.25, .68)); d = V((.7, -.72, .22)).normalized()
    def seg(a, b, r1, r2, m): tube([tip + d * a, tip + d * b], 1.0, m, taper=[r1, r2], smooth=False, res=2)
    seg(0, .1, .085, .09, mat('#1f6ad0', .8)); seg(.1, .35, .09, .095, plastic('#fbf6e6'))
    seg(.35, 3.0, .095, .16, wood('#d8a05a', '#f6cf90', 2.0)); seg(3.0, 6, .16, .19, wood('#2a0e04', '#5a2410', 2.0))
    c.focus = [V((-2.0, .65, .6)), V((1.8, .6, .6)), V((-.1, 1.5, 1.3)), V((1.2, -2.4, 0)), V((2.0, -2.2, .9))]

def reversi(c):
    c.el = 42; c.az = -16; c.bg = ('#0f7a50', '#032618'); c.fill = .97
    for i in range(-4, 5):
        for j in range(-4, 5):
            box(1.17, 1.17, .3, felt('#0b7344', '#13935a'), (i * 1.2, j * 1.2, -.16), bv=.02, bg=True)
    box(11, 11, .3, mat('#032b1a', .6), (0, 0, -.22), bg=True)
    black = mat('#121216', .16, coat=.5); white = mat('#f8f6ee', .16, coat=.5)
    def disc(p, top, rot=(0, 0, 0)):
        e = empty(p, rot)
        other = white if top is black else black
        lathe([(0, 0), (.4, 0), (.5, .035), (.52, .11), (0, .11)], top, (0, 0, 0), parent=e)
        lathe([(0, -.11), (.4, -.11), (.5, -.075), (.52, 0), (0, 0)], other, parent=e)
    for x, y, col in ((-1, 1, black), (0, 1, white), (1, 1, white), (-1, 0, white), (0, 0, black), (1, 0, black), (-1, -1, black), (1, -1, white)):
        disc((x * 1.2, y * 1.2, .12), col)
    f = V((.1, -1.15, 1.35))
    disc((0, 0, 0), black)
    e = [o for o in bpy.context.scene.collection.objects if o.type == 'EMPTY'][-1]
    e.location = f; e.rotation_euler = (rad(12), rad(62), rad(-14)); e.scale = (1.35, 1.35, 1.5)
    for r in (.95, 1.2):
        torus(r, .04, glow('#eafff2', 1.2), f, (90, 0, 0), 20, 85, bg=True)
    c.focus = [V((-1.75, -1.5, 0)), V((1.75, -1.5, 0)), V((-1.75, 1.6, 0)), V((1.75, 1.6, 0)), V((.1, -1.15, 2.25))]
    c.fill = .97

def snake_arena(c):
    c.el = 44; c.az = 0; c.bg = ('#146a4a', '#031d16'); c.fill = .95
    floor(felt('#0b3d2c', '#10513a', 5.0))
    g = mat('#35d94a', .2, coat=.5); belly = mat('#d8f04a', .3, coat=.3)
    pts = [(-2.6, 3.6, .12), (-.4, 3.9, .3), (1.9, 3.0, .38), (1.2, 1.7, .45), (-1.1, 1.4, .5), (-2.1, .2, .55), (-1.2, -.6, .9), (-1.1, -1.0, 1.65)]
    tube(pts, .56, g, taper=[.15, .55, .85, .95, 1, 1.02, 1.0, .95], res=40)
    for p, r in (((1.2, 1.7, .99), .22), ((-1.1, 1.4, 1.03), .24), ((1.9, 3.0, .87), .19), ((-.4, 3.9, .72), .16), ((-2.1, .2, 1.08), .22)):
        sphere(r, belly, p, (1, 1, .22))
    h = empty((-1.15, -1.35, 2.0), (8, -6, -8))
    sphere(.95, g, (0, 0, 0), (1.05, 1.05, .88), parent=h, seg=72)
    eyes(h, -.62, .6, .46, .36, (.1, -.15))
    for s in (-1, 1):
        sphere(.07, mat('#0a4a14', .5), (s * .2, -.99, .05), parent=h)
    torus(.45, .045, mat('#0a4a14', .5), (0, -.82, .02), (72, 0, 0), 215, 325, parent=h)
    red = plastic('#ff2d55')
    tube([(0, -.9, -.3), (0, -1.35, -.5), (0, -1.65, -.55)], .085, red, parent=h)
    for s in (-1, 1):
        tube([(0, -1.62, -.55), (s * .22, -1.95, -.5)], .06, red, taper=[1, .4], parent=h)
    a = V((1.4, -1.7, .75))
    o = sphere(.7, mat('#ff2a34', .15, coat=.6), a, (1, 1, .92))
    tube([a + V((0, 0, .55)), a + V((.12, 0, 1.0))], .06, mat('#5a3010', .6))
    sphere(.28, plastic('#6ad83a'), a + V((.4, 0, .9)), (1, .5, .2), (0, -25, 0))

def playing_card(rank, kind, e):
    col = mat('#d8141c' if kind in ('heart', 'diamond') else '#14141c', .35)
    text(rank, .62, col, (-.38, .74, .035), depth=.008, parent=e)
    suit(kind, .42, col, (-.4, .2, .03), e)
    if rank == 'K':
        gold = mat('#f5ac0a', .25, .6)
        prism([(-.46, -.34), (.46, -.34), (.56, .3), (.27, .02), (0, .42), (-.27, .02), (-.56, .3)], .05, gold, (.14, -.5, .045), bv=.02, parent=e)
        box(.92, .14, .06, gold, (.14, -.94, .045), bv=.025, parent=e)
        for x, y in ((-.42, -.14), (.14, -.02), (.70, -.14)):
            sphere(.08, plastic('#d8141c'), (x, y, .06), parent=e)
    else:
        suit(kind, 1.0, col, (.1, -.45, .03), e)

def solitaire(c):
    c.el = 5; c.bg = ('#17925c', '#04321f'); c.fill = .94
    C = [('A', 'spade'), ('Q', 'heart'), ('K', 'spade')]
    def build(i, e):
        slab(1.65, 2.35, .15, .035, mat('#fffaf0', .3, coat=.3), bv=.012, parent=e)
        playing_card(C[i][0], C[i][1], e)
    fan(3, 23, 2.4, build)

def spell_duel(c):
    c.el = 7; c.az = 0; c.bg = ('#5a2ab8', '#0d0430'); c.amb = .28; c.rim = 3.5; c.fill = .93
    robe = tex_mat('#2438c0', '#3552e8', 'felt', 1.0, .7, .2)
    dark = mat('#17227a', .7); gold = metal('#ffc531', .25); skin = mat('#f2b58c', .5); beard = mat('#f4f1fa', .65)
    e = empty((-.75, 0, 0), (0, 0, 28))
    lathe([(0, 0), (1.3, 0), (1.35, .12), (.95, 1.0), (.62, 2.0), (.42, 2.45), (0, 2.6)], robe, parent=e)
    torus(1.31, .085, gold, (0, 0, .13), parent=e); torus(.74, .09, gold, (0, 0, 1.62), parent=e)
    h = empty((.05, -.08, 2.95), (0, 0, 0), parent=e)
    sphere(.62, skin, parent=h, seg=56)
    eyes(h, -.54, .08, .22, .15, (.4, 0))
    for s in (-1, 1):
        limb((s * .08, -.64, .3), (s * .42, -.52, .2 + .14), .075, .05, beard, parent=h)
        limb((s * .06, -.66, -.2), (s * .48, -.55, -.3), .13, .06, beard, parent=h)
    sphere(.15, mat('#e8946c', .5), (0, -.66, -.07), parent=h)
    for p, r in (((-.34, -.34, -.38), .27), ((0, -.46, -.5), .34), ((.34, -.34, -.38), .27), ((-.18, -.45, -.78), .24), ((.18, -.45, -.78), .24), ((0, -.46, -1.02), .19), ((0, -.48, -1.24), .11)):
        sphere(r, beard, p, parent=h)
    for p in ((-.5, .2, -.25), (.5, .2, -.25), (0, .45, -.3)):
        sphere(.3, beard, p, parent=h)
    hat = empty((0, .02, .36), (-6, -9, 0), parent=h)
    lathe([(0, 0), (1.12, -.02), (1.16, .05), (1.05, .12), (.62, .13), (0, .15)], robe, parent=hat)
    tube([(0, 0, .1), (0, .02, .7), (-.06, .08, 1.3), (-.42, .1, 1.72), (-.85, .1, 1.7)], .63, robe, taper=[1, .7, .43, .2, .04], parent=hat)
    torus(.6, .095, gold, (0, 0, .24), parent=hat)
    prism(star(5, .24, .105), .08, glow('#ffe14a', 1.1), (.05, -.52, .6), (80, 0, 0), parent=hat)
    prism(star(5, .15, .065), .06, gold, (.55, -1.1, .7), (80, 0, 0), parent=e)
    prism(star(5, .11, .05), .06, gold, (-.4, -1.0, 1.1), (80, 0, 0), parent=e)
    # casting arm with staff
    limb((.4, -.1, 2.15), (1.05, -.45, 1.85), .27, .22, robe, parent=e)
    limb((1.05, -.45, 1.85), (1.6, -.75, 2.15), .21, .29, robe, parent=e)
    sphere(.2, skin, (1.74, -.82, 2.22), parent=e)
    wd = wood('#4a2408', '#8a4a1c', 2.0)
    tube([(1.55, -.7, 1.1), (1.74, -.82, 2.2), (2.05, -.95, 3.05)], .095, wd, parent=e)
    limb((-.42, 0, 2.15), (-1.0, -.35, 1.55), .27, .27, robe, parent=e)
    sphere(.19, skin, (-1.12, -.48, 1.45), parent=e)
    bpy.context.view_layer.update()
    tip = e.matrix_world @ V((2.13, -1.0, 3.22))
    f = tip + V((.45, -.2, .12))
    sphere(.3, glow('#fff6b0', 2.4), f)
    rnd = random.Random(6)
    for i in range(14):
        d = V((rnd.gauss(0, 1), rnd.gauss(0, .6), rnd.gauss(0, 1))).normalized()
        tube([f + d * .2, f + d * rnd.uniform(.55, .95)], .17, glow('#ff7a14' if i % 2 else '#ffbf1f', 1.7), taper=[1, .03])
    for i in range(26):
        d = V((rnd.gauss(0, 1), rnd.gauss(0, .5), rnd.gauss(0, 1))).normalized()
        sphere(rnd.uniform(.025, .07), glow('#ffe27a', 2.5), f + d * rnd.uniform(.8, 1.6), seg=10)
    halo(c, f + V((0, .1, 0)), 2.0, '#ff7a14', 1.0, 2.0)
    lamp(f + V((-.2, -.7, 0)), 110, '#ff9a2a', .4)
    for k, col in enumerate(('#6fe8ff', '#d06aff')):
        pts = [tip + V((math.cos(t * 5 + k * 3.14) * (.3 + t * .5), math.sin(t * 5 + k * 3.14) * .4, -t * 1.9)) for t in [i / 14 for i in range(15)]]
        arc_sweep(pts[::-1], .04, col)
    c.focus = [V((-2.4, 0, 0)), V((-.9, 0, 5.1)), V((f.x + .8, f.y, f.z + .3)), V((.6, 0, .6))]

def sudoku(c):
    c.el = 52; c.az = -14; c.bg = ('#3a7af0', '#0c2670'); c.fill = 1.0
    vals = [[5, 3, 0], [6, 0, 7], [0, 9, 8]]
    box(4.0, 4.0, .35, mat('#14245a', .3, coat=.3), (0, 0, -.2), bv=.16)
    for j in range(3):
        for i in range(3):
            x, y = (i - 1) * 1.24, (1 - j) * 1.24
            n = vals[j][i]
            if (i, j) == (1, 1): continue
            box(1.15, 1.15, .34, mat('#fbf8ee', .25, coat=.3), (x, y, .13), bv=.13)
            if n: text(str(n), .84, mat('#17213f', .35), (x, y, .31), depth=.02, bv=.012)
    box(1.12, 1.12, .1, glow('#ffd21f', .8), (0, 0, .02), bv=.03)
    e = empty((.15, -.3, 1.35), (24, -14, 8))
    box(1.15, 1.15, .36, mat('#ffbf14', .2, coat=.5), bv=.14, parent=e)
    text('4', .88, mat('#ffffff', .35), (0, 0, .2), depth=.025, bv=.014, parent=e)

def tank(p, rz, col, dark, turret=0):
    e = empty(p, (0, 0, rz))  # barrel points +X
    body = mat(col, .3, coat=.3); tread = mat('#20222a', .6, .3)
    for s in (-1, 1):
        slab(3.0, .78, .37, .6, tread, (0, s * 1.0, .42), (90, 0, 0), bv=.09, parent=e)
        for i in range(4):
            cyl(.26, .08, metal('#8a92a4', .35), (-1.05 + i * .7, s * 1.32, .42), (90, 0, 0), parent=e)
            cyl(.09, .1, tread, (-1.05 + i * .7, s * 1.35, .42), (90, 0, 0), parent=e)
        for i in range(10):
            box(.13, .66, .07, tread, (-1.17 + i * .26, s * 1.0, .82), bv=.025, parent=e)
        box(2.9, .75, .12, body, (0, s * 1.0, .95), bv=.05, parent=e)
    box(2.65, 1.5, .62, body, (0, 0, .82), bv=.2, parent=e)
    t = empty((-.15, 0, 1.15), (0, 0, turret), parent=e)
    lathe([(.92, 0), (.9, .3), (.68, .62), (0, .68)], body, parent=t, seg=48)
    cyl(.34, .14, mat(dark, .35), (-.2, 0, .7), parent=t)
    cyl(.19, 1.7, mat(dark, .3, .3), (1.5, 0, .32), (0, 90, 0), parent=t)
    cyl(.28, .38, mat(dark, .3, .3), (2.42, 0, .32), (0, 90, 0), parent=t)
    cyl(.3, .35, body, (.82, 0, .32), (0, 90, 0), parent=t)
    prism(star(5, .3, .13), .05, mat('#ffffff', .4), (.15, 0, .69), parent=t)
    return t

def tank_duel(c):
    c.el = 30; c.az = 0; c.bg = ('#ffb04a', '#8a2a10'); c.fill = .93
    floor(felt('#b07836', '#d29a50', 7.0))
    t = tank((-.9, -.4, 0), -24, '#2178ff', '#0c2f78')
    tank((2.5, 3.2, 0), 205, '#f02d30', '#7a0a10')
    bpy.context.view_layer.update()
    m = t.matrix_world @ V((2.95, 0, .32)); d = (t.matrix_world.to_3x3() @ V((1, 0, 0))).normalized()
    for r, col, k in ((.36, '#fff6b0', .1), (.24, '#ff8a14', .55)):
        sphere(r, glow(col, 2.0), m + d * k)
    for i in range(7):
        a = 2 * math.pi * i / 7
        q = V((0, math.cos(a), math.sin(a)))
        tube([m + d * .1, m + d * .6 + q * .75], .15, glow('#ffbf1f', 1.6), taper=[1, .03])
    halo(c, m, 1.5, '#ff9a14', .9)
    for x, y, z in ((-2.6, 2.4, 0), (-1.5, 2.9, 0), (-2.2, 2.6, 1.0)):
        crate((x, y, z), 12, s=1.0)
    c.focus = [V((-2.9, -.2, 0)), V((m.x + .8, m.y, m.z)), V((2.8, 3.2, 1.9)), V((-2.4, 2.5, 2.0)), V((0, -2.2, 0))]

def crate_push(c):
    c.el = 27; c.az = -20; c.bg = ('#7a6ad8', '#221850'); c.fill = .95
    for i in range(-5, 6):
        for j in range(-5, 6):
            box(1.47, 1.47, .3, tex_mat('#b49a76', '#d4bc94', 'felt', .5, .7, .3) if (i + j) % 2 else tex_mat('#a68c68', '#c4a984', 'felt', .5, .7, .3), (i * 1.5, j * 1.5, -.15), bv=.06, bg=True)
    for i in range(-5, 6):
        for k in range(2):
            box(1.46, .8, .72, tex_mat('#8a2c20', '#b8452e', 'felt', .6, .8, .5), (i * 1.5 + (k % 2) * .7, 3.9, .36 + k * .75), bv=.09, bg=True)
    crate((.35, -.2, 0), 0, s=1.9)
    # target spot
    torus(.62, .09, glow('#3dff7a', 1.3), (2.6, -.2, .03))
    torus(.28, .08, glow('#3dff7a', 1.3), (2.6, -.2, .03))
    toy((-1.55, -.2, 0), 62, '#ffb714', dict(
        hip=(0, .2, .85), chest=(0, -.15, 1.38), head=(0, -.4, 2.12),
        elbL=(-.55, -.55, 1.2), handL=(-.32, -1.0, 1.3), elbR=(.55, -.55, 1.2), handR=(.32, -1.0, 1.3),
        kneeL=(-.25, -.05, .45), footL=(-.28, .15, .1), kneeR=(.28, .55, .5), footR=(.32, .95, .15)),
        pants='#1c4a9a', shoe='#5a3416', look=(0, 0))
    for z in (.55, 1.15, 1.75):
        tube([(-3.45 - (z == 1.15) * .35, -.2, z), (-2.75, -.2, z)], .045, glow('#ffffff', 1.0), taper=[.05, 1], bg=True)
    c.focus = [V((-2.8, -.2, 0)), V((-1.5, -.2, 2.8)), V((3.2, -.2, 0)), V((1.3, -1.1, 0)), V((1.3, 0, 1.9))]

def ultimate_ttt(c):
    c.el = 50; c.az = -16; c.bg = ('#18a0a8', '#06323c'); c.fill = 1.0
    box(7.0, 7.0, .5, mat('#fbf4e0', .35, coat=.2), (0, 0, -.28), bv=.22)
    big = mat('#26283a', .3, coat=.3); small = mat('#a89c84', .6)
    for k in (-1.1, 1.1):
        limb((k, -3.0, .08), (k, 3.0, .08), .13, .13, big)
        limb((-3.0, k, .08), (3.0, k, .08), .13, .13, big)
    red = plastic('#f0303e'); blue = plastic('#1769e6')
    def X(p, s, w):
        for d in (-1, 1):
            limb((p[0] - s, p[1] - s * d, p[2]), (p[0] + s, p[1] + s * d, p[2]), w, w, blue)
    def O(p, s, w): torus(s, w, red, p)
    rnd = random.Random(3)
    big_marks = {(-1, 1): 'X', (0, 0): 'O', (1, -1): 'X'}
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            cx, cy = i * 2.2, j * 2.2
            if (i, j) in big_marks:
                (X if big_marks[(i, j)] == 'X' else O)((cx, cy, .3), .66 if big_marks[(i, j)] == 'X' else .7, .22)
                continue
            for k in (-.3, .3):
                box(.045, 1.7, .04, small, (cx + k, cy, -.01), bv=.015)
                box(1.7, .045, .04, small, (cx, cy + k, -.01), bv=.015)
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    q = rnd.random()
                    if q < .22: X((cx + a * .6, cy + b * .6, .06), .17, .065)
                    elif q < .42: O((cx + a * .6, cy + b * .6, .06), .18, .065)
    box(1.9, 1.9, .06, mat('#ffd23a', .4, emit=.2), (2.2, 2.2, -.05), bv=.02)

# ---------------------------------------------------------------- sport mascots (also rendered as game sprites by render-sprites.py)
MASCOTS = ['kid', 'buns', 'ginger', 'frog', 'robot', 'panda']

def mascot(kind, effort=False, p=(0, 0, 0), rz=0, s=1.0, tilt=0, parent=None):
    '''big toy head, radius 1, faces -Y. effort = eyes squeezed shut and mouth open.'''
    e = empty(p, (0, tilt, rz), s, parent)
    ink = mat('#1b1210', .5); mouthm = mat('#4a0f12', .5); tongue = mat('#e2566a', .45)
    def face(y, z, dx, r, brow=None, white=True):
        if effort:
            for k in (-1, 1):
                tube([(k * (dx + r * .85), y - .02, z + r * .45), (k * (dx - r * .55), y - r * .5, z), (k * (dx + r * .85), y - .02, z - r * .45)], r * .2, ink, smooth=False, res=2, parent=e)
        else:
            eyes(e, y, z, dx, r, (.18, 0))
        if brow:
            for k in (-1, 1):
                tube([(k * (dx - r * .9), y - r * .5, z + r * (1.25 if effort else 1.55)), (k * (dx + r * .9), y - r * .1, z + r * (1.75 if effort else 1.5))], r * .2, brow, parent=e)
    def grin(y, z, w):
        if effort:
            sphere(w, mouthm, (0, y + .06, z - .04), (1.05, .42, .92), parent=e)
            sphere(w * .6, tongue, (0, y + .03 - w * .3, z - w * .55), (1, .5, .55), parent=e)
            box(w * 1.25, .1, w * .26, mat('#ffffff', .3), (0, y - w * .3, z + w * .5), bv=.04, parent=e)
        else:
            torus(w * 1.15, .045, mouthm, (0, y, z + w * .72), (90, 0, 0), 215, 325, parent=e)
    if kind in ('kid', 'buns', 'ginger'):
        skin, hair = {'kid': ('#f2b184', '#4a2410'), 'buns': ('#8d5128', '#24120a'), 'ginger': ('#ffc7a0', '#e2551a')}[kind]
        sk = mat(skin, .42); hm = mat(hair, .55, coat=.15)
        sphere(1.0, sk, seg=64, parent=e)
        for k in (-1, 1):
            sphere(.23, sk, (k * .98, .06, -.1), (.55, .75, 1), parent=e)
            sphere(.1, mat('#b8624a', .6), (k * 1.07, -.06, -.1), (.4, .5, .9), parent=e)
            sphere(.17, mat('#ee8272' if kind != 'buns' else '#a4472e', .6), (k * .62, -.74, -.2), (1, .3, .7), parent=e)
        sphere(.15, sk, (0, -1.0, -.14), parent=e)
        face(-.9, .1, .32, .22, hm)
        grin(-.93, -.45, .24)
        sphere(1.045, hm, (0, .17, .2), (1.02, 1.0, .94), seg=64, parent=e)
        if kind == 'kid':
            for x, z, r in ((-.52, .74, .3), (-.1, .9, .38), (.36, .84, .32), (.66, .62, .22)):
                sphere(r, hm, (x, -.4, z), parent=e)
            torus(1.01, .11, plastic('#ffffff'), (0, .02, .5), (-17, 0, 0), parent=e)
        elif kind == 'buns':
            for k in (-1, 1):
                sphere(.46, hm, (k * .84, .12, .96), parent=e)
                torus(.25, .085, plastic('#ffd21f'), (k * .66, .1, .74), (0, k * 40, 0), parent=e)
            for x, z in ((-.55, .72), (-.2, .86), (.18, .87), (.55, .72)):
                sphere(.27, hm, (x, -.48, z), parent=e)
        else:
            for x, y, z, r in ((-.55, -.5, .76, .3), (-.2, -.62, .84, .33), (.2, -.62, .86, .33), (.55, -.48, .78, .29), (0, -.1, 1.08, .34), (-.45, .05, .96, .3), (.46, .05, .96, .3)):
                limb((x, y, z), (x + .34, y + .02, z + .16), r, .07, hm, parent=e)
            for k in (-1, 1):
                for dx, dz in ((.52, -.16), (.66, -.1), (.62, -.27)):
                    sphere(.028, mat('#b9663c', .7), (k * dx, -.86 + abs(dx - .5) * .5, dz), parent=e)
    elif kind == 'frog':
        g = plastic('#3fc43a'); belly = plastic('#c8ee6a')
        sphere(1.0, g, (0, 0, -.06), (1.1, 1.0, .9), seg=64, parent=e)
        sphere(.8, belly, (0, -.32, -.38), (1.12, .86, .62), seg=48, parent=e)
        for k in (-1, 1):
            sphere(.43, g, (k * .5, -.28, .66), parent=e)
            if effort:
                tube([(k * .74, -.68, .86), (k * .34, -.76, .68), (k * .74, -.68, .52)], .055, ink, smooth=False, res=2, parent=e)
            else:
                sphere(.3, plastic('#ffffff'), (k * .5, -.55, .68), (1, .75, 1), parent=e)
                sphere(.16, plastic('#14141c'), (k * .5 + .06, -.77, .68), (1, .6, 1.1), parent=e)
                sphere(.05, glow('#ffffff', 1.5), (k * .5, -.88, .76), parent=e)
            sphere(.15, plastic('#ff8f6a'), (k * .76, -.74, -.12), (1, .35, .65), parent=e)
            sphere(.04, ink, (k * .12, -.99, .12), parent=e)
        if effort: grin(-1.02, -.3, .3)
        else: tube([(-.55, -.92, -.14), (-.28, -1.04, -.32), (0, -1.08, -.37), (.28, -1.04, -.32), (.55, -.92, -.14)], .048, mouthm, parent=e)
    elif kind == 'robot':
        body = mat('#c9d2e2', .28, .85); dark = mat('#2b3248', .35, .5)
        box(1.9, 1.7, 1.7, body, (0, 0, -.04), bv=.55, parent=e)
        box(1.5, .2, .98, mat('#0b1020', .08, coat=.8), (0, -.83, .02), bv=.09, parent=e)
        eye = glow('#38f0ff', 2.4)
        for k in (-1, 1):
            if effort:
                tube([(k * .56, -.96, .35), (k * .24, -.96, .2), (k * .56, -.96, .05)], .055, eye, smooth=False, res=2, parent=e)
            else:
                sphere(.17, eye, (k * .36 + .04, -.92, .17), (1, .3, 1.15), parent=e)
            cyl(.34, .2, dark, (k * 1.0, 0, -.05), (0, 90, 0), parent=e)
            cyl(.18, .24, plastic('#ffb020'), (k * 1.04, 0, -.05), (0, 90, 0), parent=e)
        if effort: box(.5, .06, .22, eye, (.04, -.93, -.24), bv=.08, parent=e)
        else:
            for i in range(5): box(.09, .06, .09 + (i % 2) * .06, eye, (-.24 + i * .13, -.93, -.24), bv=.02, parent=e)
        cyl(.06, .5, dark, (0, 0, 1.0), parent=e)
        sphere(.19, plastic('#ff3b4e'), (0, 0, 1.28), parent=e)
        box(1.1, 1.0, .16, dark, (0, 0, .82), bv=.07, parent=e)
    elif kind == 'panda':
        w = mat('#f4f1ea', .5); k_ = mat('#23222a', .45)
        sphere(1.0, w, (0, 0, 0), (1.07, 1.0, .96), seg=64, parent=e)
        for k in (-1, 1):
            sphere(.4, k_, (k * .76, .1, .78), (1, .7, 1), parent=e)
            sphere(.22, plastic('#ff9ab0'), (k * .76, -.16, .76), (1, .4, 1), parent=e)
            sphere(.36, k_, (k * .4, -.8, .06), (.9, .48, 1.15), rot=(0, k * -28, 0), parent=e)
        face(-1.0, .1, .34, .17)
        sphere(.42, w, (0, -.82, -.36), (1.15, .8, .75), parent=e)
        sphere(.14, k_, (0, -1.16, -.22), (1.35, .8, .9), parent=e)
        grin(-1.13, -.5, .17)
    return e

def volley_ball(r, p, rot=(0, 0, 0), seg=36):
    '''18 panel ball built from a cube pushed out to a sphere.'''
    e = empty(p, rot)
    cols = [mat('#ffd21f', .38, coat=.25), mat('#1c5fe0', .38, coat=.25), mat('#f6f4ee', .38, coat=.25)]
    axes = [((1, 0, 0), (0, 1, 0), (0, 0, 1), 0), ((-1, 0, 0), (0, -1, 0), (0, 0, 1), 0), ((0, 1, 0), (0, 0, 1), (1, 0, 0), 1),
            ((0, -1, 0), (0, 0, -1), (1, 0, 0), 1), ((0, 0, 1), (1, 0, 0), (0, 1, 0), 2), ((0, 0, -1), (-1, 0, 0), (0, 1, 0), 2)]
    for n, a, b, ci in axes:
        n, a, b = V(n), V(a), V(b)
        for k in range(3):
            v = []; f = []
            nu, nv = seg, seg // 3
            for j in range(nv + 1):
                t = -1 + 2 / 3 * k + .035 + (2 / 3 - .07) * j / nv
                for i in range(nu + 1):
                    u = -.965 + 1.93 * i / nu
                    q = n + a * math.tan(u * math.pi / 4) + b * math.tan(t * math.pi / 4)
                    v.append(tuple(q.normalized() * r))
            for j in range(nv):
                for i in range(nu):
                    o = j * (nu + 1) + i
                    f.append((o, o + 1, o + nu + 2, o + nu + 1))
            ob = mesh_ob(v, f, True, 60); ob.parent = e
            ob.data.materials.append(cols[(ci + (k == 1)) % 3])
    sphere(r * .975, mat('#4a4636', .6), parent=e)
    return e

def foot_ball(r, p, rot=(0, 0, 0), kind='classic', sub=6):
    e = empty(p, rot)
    phi = (1 + 5 ** .5) / 2
    pent = [V(q).normalized() for a in (-1, 1) for b in (-1, 1) for q in ((0, a, b * phi), (a, b * phi, 0), (b * phi, 0, a))]
    hexa = [V((a, b, c)).normalized() for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    hexa += [V(q).normalized() for a in (-1, 1) for b in (-1, 1) for q in ((0, a / phi, b * phi), (a / phi, b * phi, 0), (b * phi, 0, a / phi))]
    cen = pent + hexa
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    me = bpy.data.meshes.new('b')
    pal = {'classic': ('#f4f4f0', '#17181f', '#8d8f98'), 'orange': ('#ff7a18', '#1c1420', '#8a3a0a'), 'moon': ('#cfd8ff', '#4636c8', '#8890c0')}[kind]
    for f in bm.faces:
        d = f.calc_center_median().normalized()
        top = sorted(((d.dot(q), i) for i, q in enumerate(cen)), reverse=True)
        f.material_index = 2 if top[0][0] - top[1][0] < .0055 else (1 if top[0][1] < 12 else 0)
        f.smooth = True
    bm.to_mesh(me); bm.free()
    for c_ in pal: me.materials.append(mat(c_, .34, coat=.35))
    o = link(bpy.data.objects.new('b', me)); o.parent = e
    return e

def beach_ball(r, p, rot=(0, 0, 0), seg=60):
    e = empty(p, rot)
    ob = sphere(r, plastic('#f8f6f0'), seg=seg, parent=e)
    cols = ['#f0303e', '#ffd21f', '#1769e6', '#22b84a']
    me = ob.data
    for c_ in cols: me.materials.append(plastic(c_))
    for f in me.polygons:
        c_ = f.center
        a = int((math.atan2(c_.y, c_.x) / (2 * math.pi) % 1) * 8)
        f.material_index = 0 if a % 2 else 1 + (a // 2) % 4
        if abs(c_.z) > r * .94: f.material_index = 0
    return e

def volley_heads(c):
    c.el = 11; c.az = -21; c.bg = ('#ffb457', '#c23a62'); c.fill = .96; c.rim = 2.8
    box(60, 20, 1, felt('#d6a455', '#f0c878'), (0, -3, -.5), bv=0, bg=True)
    box(90, 60, 1, mat('#1590c8', .25), (0, 37, -.52), bv=0, bg=True)
    box(60, .35, .06, mat('#ffffff', .6, emit=.3), (0, 7.1, .0), bv=0, bg=True)
    white = mat('#f8f6f0', .5)
    for x in (.05,):
        cyl(.09, 3.45, metal('#d8dce6', .3), (x, .9, 1.72))
        for i in range(8):
            box(.03, 3.2, .028, white, (x, 2.45, 1.8 + i * .2), bv=.01, bg=True)
        for j in range(14):
            box(.028, .028, 1.55, white, (x, 1.1 + j * .24, 2.5), bv=.01, bg=True)
        box(.07, 3.2, .19, plastic('#ffffff'), (x, 2.45, 3.32), bv=.03, bg=True)
    def player(x, z, kind, rz, col, effort, tilt, s):
        mascot(kind, effort, (x, 0, z), rz, s, tilt)
        body = plastic(col)
        sphere(.5 * s, body, (x - tilt * .004, .05, z - 1.05 * s), (1, .9, 1.05))
        for k in (-1, 1):
            sphere(.27 * s, plastic('#ffffff'), (x + k * .4 * s - tilt * .008, -.1, z - 1.58 * s + (k > 0) * .12), (1.35, 1, .75))
            sphere(.2 * s, plastic('#ffffff'), (x + k * (1.25 if effort and k > 0 else .92) * s, -.45, z - .85 * s + (effort and k > 0) * 1.45))
    player(-1.62, 2.35, 'kid', 38, '#1769e6', True, 14, .95)
    player(1.72, 1.62, 'frog', -34, '#f0303e', False, -4, .92)
    volley_ball(.56, (.0, -.7, 3.55), (30, 25, 40))
    for k, dz in enumerate((.0, .32, -.3)):
        tube([(.32, -.7, 3.3 + dz), (1.25 - abs(dz) * .6, -.7, 2.82 + dz * 1.2)][::-1], .05, glow('#ffffff', 1.3), taper=[.05, 1], bg=True)
    c.focus = [V((-2.6, 0, .6)), V((2.7, 0, .1)), V((-.2, -.7, 4.05)), V((-1.6, 0, 3.4)), V((0, -.5, 0))]

def soccer_random(c):
    c.el = 12; c.az = -6; c.bg = ('#63c8ff', '#14307e'); c.fill = .96; c.rim = 2.8
    for i in range(-7, 8):
        box(1.3, 22, .4, felt('#2c8a2a', '#44ac38') if i % 2 else felt('#25751f', '#379230'), (i * 1.3, 3, -.2), bv=0, bg=True)
    white = mat('#f6f7fb', .35)
    gx = 2.1
    for y in (.4, 2.4):
        limb((gx, y, 0), (gx, y, 2.5), .09, .09, white)
        limb((gx, y, 2.5), (gx + 1.2, y, 2.15), .06, .06, white)
        limb((gx + 1.2, y, 2.15), (gx + 1.35, y, 0), .06, .06, white)
    limb((gx, .4, 2.5), (gx, 2.4, 2.5), .09, .09, white)
    for j in range(9):
        y = .4 + j * .25
        tube([(gx, y, 2.5), (gx + 1.2, y, 2.15), (gx + 1.35, y, 0)], .012, white, smooth=False, res=2, bg=True)
    for i in range(10):
        tube([(gx + 1.33 - i * .012, .4, i * .22), (gx + 1.33 - i * .012, 2.4, i * .22)], .012, white, smooth=False, res=2, bg=True)
    def man(p, tilt, rz, kind, kit, shorts, effort, legs):
        e = empty(p, (0, tilt, 0), 1.0)
        limb((0, 0, .95), (0, 0, 1.55), .36, .43, plastic(kit), parent=e)
        sphere(.37, matte(shorts), (0, 0, .88), (1, 1, .85), parent=e)
        for k, ang in zip((-1, 1), legs):
            hp = V((0, k * .18, .86)); a = rad(ang)
            kn = hp + V((math.sin(a) * .42, 0, -math.cos(a) * .42)); ft = kn + V((math.sin(a * 1.15) * .42, 0, -math.cos(a * 1.15) * .42))
            limb(hp, kn, .2, .14, matte(shorts), parent=e); limb(kn, ft, .14, .12, plastic(kit), parent=e)
            b = box(.5, .28, .24, plastic('#1b1d26'), ft + V((math.cos(a) * .13, 0, math.sin(a) * .13)), (0, -ang, 0), bv=.1, parent=e)
            limb((0, k * .4, 1.52), (-k * .35 + .1, k * .78, 1.25 + (k > 0) * .55), .15, .11, plastic(kit), parent=e)
            sphere(.15, plastic('#ffffff'), (-k * .35 + .1, k * .78, 1.25 + (k > 0) * .55), parent=e)
        mascot(kind, effort, (0, 0, 2.15), rz, .66, parent=e)
    man((-1.45, -.2, .42), 24, 42, 'ginger', '#f0303e', '#ffffff', True, (-38, 76))
    man((1.05, .5, 0), -15, -36, 'panda', '#1769e6', '#14235a', False, (-22, 20))
    foot_ball(.45, (.02, -.8, 1.0), (24, 18, 30))
    for k, dz in enumerate((0, .28, -.28)):
        tube([(-1.0 + abs(dz) * .5, -.8, .82 + dz * .9), (-.45, -.8, .92 + dz)], .045, glow('#ffffff', 1.3), taper=[.05, 1], bg=True)
    c.focus = [V((-2.5, -.2, .1)), V((3.2, 1.2, .1)), V((-.9, 0, 3.3)), V((2.1, 1.4, 2.7)), V((0, -1, 0))]

GAMES = {
    'air-hockey': air_hockey, 'aura-wars': aura_wars, 'blockfall': blockfall, 'bottle-flip': bottle_flip,
    'brick-pong': brick_pong, 'bump-arena': bump_arena, 'checkers': checkers, 'chess': chess,
    'color-clash': color_clash, 'crate-push': crate_push, 'dots-and-boxes': dots_and_boxes,
    'fleet-battle': fleet_battle, 'four-in-a-row': four_in_a_row, 'gomoku': gomoku, 'hot-hoops': hot_hoops,
    'liars-dice': liars_dice, 'lights-out-quest': lights_out, 'link-flow': link_flow, 'mancala': mancala,
    'memory-match': memory_match, 'merge-quest': merge_quest, 'minesweeper-plus': minesweeper,
    'mini-golf': mini_golf, 'parkour-rush': parkour_rush, 'pool-8ball': pool, 'reversi': reversi,
    'snake-arena': snake_arena, 'solitaire': solitaire, 'spell-duel': spell_duel, 'sudoku-deluxe': sudoku,
    'tank-duel': tank_duel, 'ultimate-tic-tac-toe': ultimate_ttt,
    'volley-heads': volley_heads, 'soccer-random': soccer_random,
}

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
