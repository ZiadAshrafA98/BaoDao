"""Build a Bao Dao dish in Blender: plate, rice, sauce, and pieces dropped with rigid-body physics.

Run headless:
  blender -b --factory-startup --python tools/blender/dish.py -- kungpao <out_dir> [preview]

Units and placement match the website (src/kit3d.js): plate radius 1.645, main pile centred at
site (x .34, z -.08), rice at site (x -.66, z .2). Blender is Z-up, so a site point (x, y, z) sits at
Blender (x, -z, y); the glTF exporter turns it back.
"""
import bpy, bmesh, math, random, sys, os, base64, re
from mathutils import Vector, Matrix, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DISH = argv[0] if argv else 'kungpao'
OUT = os.path.abspath(argv[1] if len(argv) > 1 else 'tools/blender/out')
PREVIEW = 'preview' in argv
os.makedirs(OUT, exist_ok=True)
RND = random.Random(11)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))

def site(x, z):  # site ground point -> Blender XY
    return Vector((x, -z))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.get_devices()
for d in prefs.devices: d.use = d.type in ('OPTIX',)
scn.cycles.device = 'GPU'
scn.unit_settings.scale_length = 1

def link(obj):
    scn.collection.objects.link(obj); return obj

def mesh_obj(name, bm, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth()
    return link(bpy.data.objects.new(name, me))

# ---------------------------------------------------------------- geometry helpers
def lathe(prof, seg=128):
    """profile [(r, z), ...] spun around Z; outward-ordered top profiles face up"""
    bm = bmesh.new(); rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in prof])
    for i in range(seg):
        A, B = rings[i], rings[(i + 1) % seg]
        for j in range(len(prof) - 1):
            try: bm.faces.new((A[j], B[j], B[j + 1], A[j + 1]))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    return bm

def displace(bm, amps, seed=0.0, mask=None):
    """push vertices along their normals by layered Perlin noise; amps = [(amplitude, frequency)]"""
    bm.normal_update()
    off = Vector((seed * 7.1, seed * 3.3, -seed * 5.7))
    for v in bm.verts:
        d = sum(a * noise.noise(v.co * f + off) for a, f in amps)
        if mask: d *= mask(v.co)
        v.co += v.normal * d

def tube(pts, radius, segs=40, radial=10, flat=1.0):
    """tube along a smooth curve through pts, radius(t) gives the width, ends closed to a point"""
    from mathutils import geometry
    curve = []
    for i in range(len(pts) - 1):
        p0 = pts[max(0, i - 1)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(len(pts) - 1, i + 2)]
        for k in range(segs // (len(pts) - 1)):
            t = k / (segs // (len(pts) - 1)); t2, t3 = t * t, t * t * t
            curve.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    curve.append(pts[-1])
    bm = bmesh.new(); rings = []; n = len(curve)
    up = Vector((0, 0, 1))
    for i, c in enumerate(curve):
        tan = (curve[min(n - 1, i + 1)] - curve[max(0, i - 1)]).normalized()
        side = tan.cross(up).normalized() if abs(tan.dot(up)) < .99 else Vector((1, 0, 0))
        nrm = side.cross(tan).normalized()
        t = i / (n - 1); r = radius(t)
        rings.append([bm.verts.new(c + (math.cos(2 * math.pi * j / radial) * side + math.sin(2 * math.pi * j / radial) * flat * nrm) * r) for j in range(radial)])
    for i in range(n - 1):
        for j in range(radial):
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % radial], rings[i][(j + 1) % radial]))
    for ring, end in ((rings[0], curve[0]), (rings[-1], curve[-1])):
        c = bm.verts.new(end)
        for j in range(radial):
            try: bm.faces.new((ring[(j + 1) % radial], ring[j], c) if ring is rings[0] else (ring[j], ring[(j + 1) % radial], c))
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def rounded_box(dims, roundness=.55, subdiv=4):
    """an icosphere pushed toward a box: even tessellation, soft edges"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    for v in bm.verts:
        s = v.co.normalized(); m = max(abs(s.x), abs(s.y), abs(s.z)); cube = s / m
        p = s.lerp(cube, 1 - roundness)
        v.co = Vector((p.x * dims[0] / 2, p.y * dims[1] / 2, p.z * dims[2] / 2))
    return bm

def ellipsoid(dims, subdiv=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    for v in bm.verts: v.co = Vector((v.co.x * dims[0] / 2, v.co.y * dims[1] / 2, v.co.z * dims[2] / 2))
    return bm

# ---------------------------------------------------------------- materials
def mat(name, color, rough=.45, coat=0.0, coat_rough=.15, sss=0.0, sss_radius=(.2, .1, .05), tex=None, spec=.5):
    """Principled material; tex = (scale, [(pos, rgb), ...], detail) mixes a noise ramp into the base colour"""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = sss_radius
    b.inputs['Subsurface Scale'].default_value = .03
    b.inputs['Specular IOR Level'].default_value = spec
    if tex == 'chicken':
        co = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 14; nz.inputs['Detail'].default_value = 8
        ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
        el[0].position, el[0].color = .3, (*srgb('#b0662a'), 1); el[1].position, el[1].color = .75, (*srgb('#e8bc86'), 1)
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .06; ao.samples = 16
        sauce_c = nt.nodes.new('ShaderNodeRGB'); sauce_c.outputs[0].default_value = (*srgb('#6a2408'), 1)
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
        nt.links.new(co.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ao.outputs['AO'], pw.inputs[0]); nt.links.new(pw.outputs[0], mix.inputs['Factor'])
        nt.links.new(sauce_c.outputs[0], mix.inputs['A']); nt.links.new(ramp.outputs['Color'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    elif tex:
        scale, stops, detail = tex
        co = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail; nz.inputs['Roughness'].default_value = .62
        ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
        el[0].position, el[0].color = stops[0][0], (*stops[0][1], 1)
        el[1].position, el[1].color = stops[-1][0], (*stops[-1][1], 1)
        for pos, rgb in stops[1:-1]:
            e = el.new(pos); e.color = (*rgb, 1)
        nt.links.new(co.outputs['Object'], nz.inputs['Vector'])
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def assign(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m)

# ---------------------------------------------------------------- plate, rice, sauce
PLATE = [(0, .055), (1.0, .055), (1.24, .1), (1.5, .22), (1.6, .268), (1.627, .266), (1.645, .25), (1.64, .235),
         (1.56, .19), (1.27, .07), (1.03, 0), (.97, -.033), (.86, -.033), (.82, 0), (0, .01)]
plate = mesh_obj('Plate', lathe(PLATE, 160))
assign(plate, mat('Glazed stoneware', srgb('#f6f4ef'), rough=.18, coat=1, coat_rough=.04,
                  tex=(60, [(.0, srgb('#f6f4ef')), (.72, srgb('#f6f4ef')), (.76, srgb('#cfc8bc'))], 2)))

RICE = dict(c=site(-.66, .2), rad=.5, h=.44)
def rice_h(d): return RICE['h'] * max(0, 1 - (d / RICE['rad']) ** 2.3) ** .5
prof = [(RICE['rad'] * .985 * i / 30, .055 + rice_h(RICE['rad'] * .985 * i / 30) * .96) for i in range(31)]
bm = lathe(prof, 96); displace(bm, [(.01, 9)], 2, mask=lambda co: min(1, (co.z - .055) / .05))
rice_dome = mesh_obj('Rice dome', bm); rice_dome.location = (*RICE['c'], 0)
rice_mat = mat('Steamed rice', srgb('#f7f3ea'), rough=.42, sss=.35, sss_radius=(.6, .5, .35), coat=.25, coat_rough=.3,
               tex=(40, [(0, srgb('#f1ebdf')), (1, srgb('#fbf9f3'))], 3))
assign(rice_dome, rice_mat)
# grains: one mesh, each grain a slim ellipsoid lying along the dome
g = ellipsoid((.075, .026, .022), 2); gv = [v.co.copy() for v in g.verts]; gf = [[v.index for v in f.verts] for f in g.faces]; g.free()
bm = bmesh.new(); UP = Vector((0, 0, 1))
for i in range(2600):
    d = RICE['rad'] * math.sqrt(RND.random()) * .99; a = RND.random() * 2 * math.pi
    e = .002; s = (rice_h(d + e) - rice_h(max(0, d - e))) / (2 * e)
    n = Vector((-s * math.cos(a), -s * math.sin(a), 1)).normalized()
    rot = UP.rotation_difference(n).to_matrix().to_4x4() @ Matrix.Rotation(RND.random() * 6.283, 4, 'Z') @ Matrix.Rotation((RND.random() - .5) * .8, 4, 'X')
    pos = Vector((RICE['c'].x + d * math.cos(a), RICE['c'].y + d * math.sin(a), .055 + rice_h(d) + .003)) + n * .006
    M = Matrix.Translation(pos) @ rot @ Matrix.Scale(.85 + .3 * RND.random(), 4)
    vs = [bm.verts.new(M @ c) for c in gv]
    for f in gf: bm.faces.new([vs[k] for k in f])
grains = mesh_obj('Rice grains', bm); assign(grains, rice_mat)

MAIN = dict(c=site(.34, -.08), rad=.74, h=.6)
def bed_h(d): return MAIN['h'] * .28 * max(0, 1 - (d / (MAIN['rad'] * .72)) ** 2) ** .7
bm = bmesh.new(); seg, rings = 160, 20
center = bm.verts.new((0, 0, 0)); prev = None
k0 = RND.random() * 6
ring_list = []
for j in range(1, rings + 1):
    rr = j / rings; ring = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        k = (1 + .05 * math.sin(a * 4 + k0) + .03 * math.sin(a * 7 + k0 * 2) + .02 * math.sin(a * 13)) * MAIN['rad'] * .98
        zz = .003 + .004 * (lambda t: t * t * (3 - 2 * t))(min(1, (1 - rr) / .3))
        ring.append(bm.verts.new((rr * k * math.cos(a), rr * k * math.sin(a), zz)))
    ring_list.append(ring)
for i in range(seg): bm.faces.new((center, ring_list[0][i], ring_list[0][(i + 1) % seg]))
for j in range(rings - 1):
    A, B = ring_list[j], ring_list[j + 1]
    for i in range(seg): bm.faces.new((A[i], B[i], B[(i + 1) % seg], A[(i + 1) % seg]))
pool = mesh_obj('Sauce pool', bm); pool.location = (*MAIN['c'], .055)
sauce = mat('Sichuan sauce', srgb('#4a1a0a'), rough=.22, coat=1, coat_rough=.12,
            tex=(6, [(0, srgb('#3a1206')), (1, srgb('#5e2410'))], 2))
assign(pool, sauce)
prof = [(MAIN['rad'] * .72 * i / 24, .059 + bed_h(MAIN['rad'] * .95 * i / 24)) for i in range(25)]
bm = lathe(prof, 112); displace(bm, [(.03, 6), (.012, 16)], 3, mask=lambda co: min(1, max(0, (co.z - .065) / .06)))
bed = mesh_obj('Sauce bed', bm); bed.location = (*MAIN['c'], 0)
assign(bed, mat('Sauced bed', srgb('#4e1c0b'), rough=.25, coat=1, coat_rough=.1,
                tex=(9, [(0, srgb('#35110a')), (1, srgb('#6a2a12'))], 4)))

# ---------------------------------------------------------------- pieces
def piece_meshes(kind):
    out = []
    if kind == 'chicken':
        for s in range(6):
            bm = rounded_box((.18 * (.8 + .4 * RND.random()), .14 * (.8 + .4 * RND.random()), .11 * (.8 + .4 * RND.random())), .62, 4)
            displace(bm, [(.028, 4.5), (.012, 12), (.005, 30), (.002, 70)], s + 1); out.append(bm)
    elif kind == 'peanut':
        for s in range(3):
            bm = ellipsoid((.13, .09, .08), 3); displace(bm, [(.003, 25)], s + 9)
            for v in bm.verts: v.co.y *= 1 - .08 * math.exp(-(v.co.x / .02) ** 2)  # faint waist
            out.append(bm)
    elif kind == 'chili':
        for s in range(3):
            L = .36 + .1 * RND.random(); pts = [Vector((-L / 2 + L * i / 5, (RND.random() - .5) * .05, (RND.random() - .5) * .02)) for i in range(6)]
            bm = tube(pts, lambda t: .045 * (1 - .5 * t) * min(1, (min(t, 1 - t) / .05)) ** .5, 40, 12, .65)
            displace(bm, [(.008, 14), (.003, 40)], s + 20); out.append(bm)
    elif kind == 'scallion':
        bm = lathe([(.03, 0), (.036, 0), (.036, .03), (.03, .03), (.03, 0)], 28); out.append(bm)
    return out

LAYERS = {
  'kungpao': [  # name, label colour for the site, kind, count, material
    ('Diced chicken', '#c48850', 'chicken', 64, lambda: mat('Diced chicken', srgb('#8a4a20'), rough=.45, coat=.8, coat_rough=.22, sss=.12, sss_radius=(.5, .25, .1), spec=.4, tex='chicken')),
    ('Peanuts', '#d9a066', 'peanut', 40, lambda: mat('Peanuts', srgb('#9a5a26'), rough=.4, coat=.8, coat_rough=.18, spec=.4,
        tex=(18, [(0, srgb('#5e3010')), (.5, srgb('#94551f')), (1, srgb('#c2864a'))], 6))),
    ('Dried chili', '#8e1410', 'chili', 14, lambda: mat('Dried chili', srgb('#5a0c08'), rough=.38, coat=.7, coat_rough=.2, spec=.35,
        tex=(10, [(0, srgb('#250403')), (.5, srgb('#5e0c08')), (1, srgb('#8e1c12'))], 6))),
    ('Scallion', '#6fae3a', 'scallion', 24, lambda: mat('Scallion', srgb('#9cc46a'), rough=.3, coat=.5, coat_rough=.1, sss=.4, sss_radius=(.3, .6, .2), tex=(18, [(0, srgb('#5f9a2e')), (.55, srgb('#9cc46a')), (1, srgb('#e4edc8'))], 3))),
  ]}

scn.frame_start, scn.frame_end = 1, 160
bpy.ops.rigidbody.world_add()
rbw = scn.rigidbody_world
rbw.substeps_per_frame = 30; rbw.solver_iterations = 30
rbw.point_cache.frame_start, rbw.point_cache.frame_end = 1, 160

def rb(obj, kind, shape, friction=1.0):
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.rigidbody.object_add(type=kind)
    r = obj.rigid_body; r.collision_shape = shape; r.friction = friction; r.restitution = 0
    r.use_margin = True; r.collision_margin = .001
    if kind == 'ACTIVE':
        r.mass = .02; r.linear_damping = .9; r.angular_damping = .97

rb(plate, 'PASSIVE', 'MESH'); rb(bed, 'PASSIVE', 'CONVEX_HULL'); rb(rice_dome, 'PASSIVE', 'CONVEX_HULL')
fbm = bmesh.new(); bmesh.ops.create_cone(fbm, cap_ends=True, segments=48, radius1=1.02, radius2=1.02, depth=.3)
slab = mesh_obj('Collider', fbm, False); slab.location.z = .055 - .15; rb(slab, 'PASSIVE', 'CONVEX_HULL'); slab.hide_render = True

pieces = {}
drop = 0
for li, (name, _, kind, count, mk) in enumerate(LAYERS[DISH]):
    meshes = piece_meshes(kind); m = mk(); objs = []
    datas = []
    for k, bm in enumerate(meshes):
        me = bpy.data.meshes.new(f'{name} {k}'); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(m); datas.append(me)
    for i in range(count):
        o = link(bpy.data.objects.new(f'{name}.{i:03d}', datas[i % len(datas)]))
        r = .4 * math.sqrt(RND.random()); a = RND.random() * 6.283
        late = kind == 'scallion'
        o.location = (MAIN['c'].x + r * math.cos(a), MAIN['c'].y + r * math.sin(a), .3 + drop * .012 + (.15 if late else 0))
        o.rotation_euler = (RND.random() * 6.283, RND.random() * 6.283, RND.random() * 6.283)
        o.scale = (1, 1, 1); s = .9 + .2 * RND.random(); o.scale = (s, s, s)
        drop += 1; rb(o, 'ACTIVE', 'CONVEX_HULL'); objs.append(o)
    pieces[name] = objs

# shuffle the drop heights across layers so the stir-fry mixes instead of falling in layers
allp = [o for n in pieces for o in pieces[n] if not n.startswith('Scallion')]
zs = sorted(o.location.z for o in allp); RND.shuffle(zs)
for o, z in zip(allp, zs): o.location.z = z

wbm = lathe([(.5, -.1), (.5, 1.6), (.56, 1.6), (.56, -.1), (.5, -.1)], 48)
wall = mesh_obj('Wall', wbm, False); wall.location = (*MAIN['c'], 0); wall.hide_render = True; rb(wall, 'PASSIVE', 'MESH', .3)
wall.rigid_body.kinematic = True
wall.keyframe_insert('location', frame=90); wall.location.z = 2.2; wall.keyframe_insert('location', frame=130)
scn.frame_end = 200; rbw.point_cache.frame_end = 200
print('simulating', sum(len(v) for v in pieces.values()), 'pieces'); sys.stdout.flush()
AP = [o for v in pieces.values() for o in v]
for f in range(1, 201):
    scn.frame_set(f)
    if f in (1, 90, 160, 200):
        dg = bpy.context.evaluated_depsgraph_get(); zz = sorted(o.evaluated_get(dg).matrix_world.translation.z for o in AP)
        print('frame', f, 'z min/median/max', round(zz[0], 3), round(zz[len(zz) // 2], 3), round(zz[-1], 3)); sys.stdout.flush()
dg = bpy.context.evaluated_depsgraph_get()
final = {o.name: o.evaluated_get(dg).matrix_world.copy() for o in AP}
for n, objs in pieces.items():
    keep = []
    for o in objs:
        mw = final[o.name]
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.rigidbody.object_remove()
        o.matrix_world = mw
        if o.location.z < .03 or (Vector(o.location[:2]) - MAIN['c']).length > 1.4: bpy.data.objects.remove(o); continue
        keep.append(o)
    pieces[n] = keep
for o in (plate, bed, rice_dome, slab, wall):
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.rigidbody.object_remove()
bpy.data.objects.remove(slab); bpy.data.objects.remove(wall)
bpy.ops.rigidbody.world_remove()
scn.frame_set(1)

# one object per ingredient layer: this is what the site's "Take it apart" lifts
layer_objs = {}
for n, objs in pieces.items():
    if not objs: continue
    for o in objs: o.data = o.data.copy()
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    objs[0].name = n; layer_objs[n] = objs[0]
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=[objs[0]], selected_editable_objects=[objs[0]]):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print('kept', {n: len(o.data.polygons) for n, o in layer_objs.items()}); sys.stdout.flush()

# ---------------------------------------------------------------- light, camera, preview
hd = open(os.path.join(ROOT, 'src', 'hdri.js'), encoding='utf8').read()
exr = os.path.join(OUT, 'studio.exr'); open(exr, 'wb').write(base64.b64decode(re.search(r"'([^']+)'", hd).group(1)))
world = bpy.data.worlds.new('Studio'); world.use_nodes = True; scn.world = world
env = world.node_tree.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(exr)
world.node_tree.links.new(env.outputs['Color'], world.node_tree.nodes['Background'].inputs['Color'])
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .8
sun = link(bpy.data.objects.new('Key', bpy.data.lights.new('Key', 'SUN')))
sun.data.energy = 3.2; sun.data.angle = math.radians(12); sun.data.color = srgb('#fff0dc')
sun.rotation_euler = (Vector((-3, 3.2, 5.6)).to_track_quat('Z', 'Y')).to_euler()
fill = link(bpy.data.objects.new('Fill', bpy.data.lights.new('Fill', 'SUN')))
fill.data.energy = .7; fill.data.angle = math.radians(40); fill.rotation_euler = (Vector((2.6, -4.6, 3)).to_track_quat('Z', 'Y')).to_euler()
floor_bm = bmesh.new(); bmesh.ops.create_grid(floor_bm, x_segments=1, y_segments=1, size=12)
floor = mesh_obj('Floor', floor_bm, False); floor.location.z = -.035
assign(floor, mat('Stage', srgb('#f5f5f7'), rough=.9, spec=.2))
cam = link(bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))); scn.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle_y = math.radians(22)
cam.location = Vector((.9, -3.9, 2.5))
cam.rotation_euler = (Vector((.15, 0, .2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scn.render.resolution_x, scn.render.resolution_y = 1200, 800
scn.cycles.samples = 128; scn.cycles.use_denoising = True
scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f'{DISH}.blend'))
if PREVIEW:
    scn.render.filepath = os.path.join(OUT, f'{DISH}-preview.png'); bpy.ops.render.render(write_still=True)
print('done', OUT)
