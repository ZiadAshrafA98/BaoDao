"""The Bao Dao delivery bag, built in Blender and exported for the site's order finale.

  blender -b --factory-startup --python tools/blender/bag.py -- <public/models dir> [preview]

A squared kraft bag: tucked side gussets, a crumple crease across the lower body, and a top
that closes the way a real bag does: the back slopes forward to meet the front, then the
flattened top folds down over the front twice into a thick band. The top is one mesh with
three shape keys (Flatten, Fold, Sealed) that the site plays in turn, so the bag folds rather
than snaps. Colour (kraft, fibre, specks) and a paper normal map are baked into an atlas whose
left part is the front wall, so the site can print 饱到 onto it. An empty marks where the
sticker goes on the band.
Blender is Z-up; the front of the bag faces -Y (the camera). The glTF exporter turns it to Y-up.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DEST = os.path.abspath(argv[0] if argv else 'public/models')
PREVIEW = 'preview' in argv
os.makedirs(DEST, exist_ok=True)

W, D, H, T = 1.5, .9, 1.7, .62         # width, depth, body height, top strip height (open)
NP, NZ, NT = 168, 64, 30               # columns round the bag, body rows, top rows
F = .2                                  # height over which the back slopes to the front when closing
PERIM = 2 * (W + D)

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene; scn.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = d.type == 'OPTIX'
scn.cycles.device = 'GPU'

sm = lambda t: 0 if t <= 0 else 1 if t >= 1 else t * t * (3 - 2 * t)

def ring_point(p):
    """walk the rectangle's perimeter from the front-left corner: front, right, back, left.
    Returns x, y and the outward normal (2D). Front is -Y."""
    s = (p % 1) * PERIM
    if s < W: return -W / 2 + s, -D / 2, (0, -1), 'front', s / W
    s -= W
    if s < D: return W / 2, -D / 2 + s, (1, 0), 'side', s / D
    s -= D
    if s < W: return W / 2 - s, D / 2, (0, 1), 'back', s / W
    s -= W
    return -W / 2, D / 2 - s, (-1, 0), 'side', s / D

def wall(p, z, top):
    """a point on the bag wall at height z, crumpled, with the gussets pulled in on the sides"""
    x, y, (nx, ny), face, f = ring_point(p)
    zz = z / H
    if face == 'side':  # the gusset: a vertical V folded in, deeper toward the top
        v = (1 - abs(f * 2 - 1)) * .12 * (.35 + .65 * sm(zz))
        x -= nx * v
    # the crease band low on the body, a soft ridge with a fold under it
    band = math.exp(-((z - .5) / .035) ** 2) * .03 - math.exp(-((z - .56) / .05) ** 2) * .015
    # broad dents and fine wrinkles, along the outward normal
    P = Vector((x * 1.6, y * 1.6, z * 1.6))
    n = noise.noise(P * 1.2) * .03 + noise.noise(P * 4.3 + Vector((3, 1, 2))) * .01 + noise.noise(P * 11) * .003
    n *= .4 + .6 * min(1, z / .25)        # a firmer base
    if top: n *= .5
    d = n + band * (1 if face != 'side' else .3)
    return Vector((x + nx * d, y + ny * d, z)), face

def uv(p, z):
    # atlas: u runs round the bag (the front wall is u in [0, W/PERIM]), v up the full height
    return (p, z / (H + T))

# ── body ───────────────────────────────────────────────────────────────────
bm = bmesh.new(); uvl = bm.loops.layers.uv.new()
grid = [[None] * (NP + 1) for _ in range(NZ + 1)]
for j in range(NZ + 1):
    z = H * j / NZ
    for i in range(NP + 1):
        co, _ = wall(i / NP, z, False); grid[j][i] = bm.verts.new(co)
for j in range(NZ):
    for i in range(NP):
        f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        for lp, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uvl].uv = uv(ii / NP, H * jj / NZ)
base = bm.faces.new([grid[0][i] for i in range(NP)][::-1])
for lp in base.loops: lp[uvl].uv = (.9, .02)
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts], dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Body'); bm.to_mesh(me); bm.free(); me.shade_smooth()
body = bpy.data.objects.new('Body', me); scn.collection.objects.link(body)

# ── top strip and its closing shapes ───────────────────────────────────────
def centerline(a1, a2, steps=600):
    """the flattened top's path in (y, z) as it folds: up, a first fold forward over the front
    by a1, down along the front, a second fold by a2 curling outward, then up again"""
    a, r1, b, r2 = .05, .045, .16, .038
    L = T - F
    pts = []; y, z, th = -D / 2 + .012, H + F, math.pi / 2; ds = L / steps
    for k in range(steps + 1):
        u = k * ds
        pts.append((y, z, th))
        if u < a: pass
        elif u < a + r1 * a1: th += ds / r1
        elif u < a + r1 * a1 + b: pass
        elif u < a + r1 * a1 + b + r2 * a2: th -= ds / r2
        y += math.cos(th) * ds; z += math.sin(th) * ds
    return pts, ds

def closed(p, s, a1, a2):
    """where a top vertex sits when the bag is closed with folds a1, a2"""
    x, y, (nx, ny), face, f = ring_point(p)
    w = (y + D / 2) / D * .028                       # the two walls pressed together, back behind front
    if face == 'side':
        x -= nx * .2 * (1 - abs(f * 2 - 1))           # gussets tucked fully in
    n = noise.noise(Vector((x * 3, y * 3, s * 3)) + Vector((7, 2, 5))) * .008
    if s <= F:
        k = sm(s / F)
        return Vector((x, y + (-D / 2 + w - y) * k + n, H + s - .02 * k))
    pts, ds = centerline(a1, a2)
    i = min(len(pts) - 1, int((s - F) / ds)); cy, cz, th = pts[i]
    # offset across the sheet's thickness, perpendicular to the path
    oy, oz = -math.sin(th) * -1, math.cos(th) * -1
    return Vector((x, cy + oy * w + n, cz + oz * w))

bm = bmesh.new(); uvl = bm.loops.layers.uv.new()
tg = [[None] * (NP + 1) for _ in range(NT + 1)]
for j in range(NT + 1):
    s = T * j / NT
    for i in range(NP + 1):
        co, _ = wall(i / NP, H + s, True) if j else wall(i / NP, H, False)
        if j: co.z = H + s
        tg[j][i] = bm.verts.new(co)
for j in range(NT):
    for i in range(NP):
        f = bm.faces.new((tg[j][i], tg[j][i + 1], tg[j + 1][i + 1], tg[j + 1][i]))
        for lp, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uvl].uv = uv(ii / NP, H + T * jj / NT)
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts], dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Top'); bm.to_mesh(me); bm.free(); me.shade_smooth()
top = bpy.data.objects.new('Top', me); scn.collection.objects.link(top)
# vertex -> (p, s) by position on the open strip
top.shape_key_add(name='Basis')
cols = {}
for v in me.vertices:
    best, bi = 9, 0
    # nearest column on the ring
    for i in range(NP + 1):
        x, y, *_ = ring_point(i / NP)
        dd = (x - v.co.x) ** 2 + (y - v.co.y) ** 2
        if dd < best: best, bi = dd, i
    cols[v.index] = (bi / NP, max(0, v.co.z - H))
for name, a1, a2 in (('Flatten', 0, 0), ('Fold', math.pi, 0), ('Sealed', math.pi, math.pi * .95)):
    k = top.shape_key_add(name=name)
    for v in me.vertices:
        p, s = cols[v.index]
        k.data[v.index].co = closed(p, s, a1, a2) if s > 1e-4 else v.co
# where the sticker presses on: the middle of the folded band's outer face
pts, ds = centerline(math.pi, math.pi * .95)
mid = pts[int(len(pts) * .55)]
anchor = bpy.data.objects.new('StickerAnchor', None); scn.collection.objects.link(anchor)
anchor.location = (0, mid[0] - .03, mid[1]); anchor.rotation_euler = (math.pi / 2, 0, 0)

# ── kraft material, baked ──────────────────────────────────────────────────
def kraft():
    m = bpy.data.materials.new('Kraft'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    co = nt.nodes.new('ShaderNodeTexCoord')
    def tex(kind, scale, det=2):
        t = nt.nodes.new(kind); t.inputs['Scale'].default_value = scale
        if 'Detail' in t.inputs: t.inputs['Detail'].default_value = det
        nt.links.new(co.outputs['UV'], t.inputs['Vector']); return t
    blot = tex('ShaderNodeTexNoise', 6, 4); fib = tex('ShaderNodeTexNoise', 180, 1); spk = tex('ShaderNodeTexVoronoi', 260)
    ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    el[0].position, el[0].color = .3, (.40, .25, .12, 1); el[1].position, el[1].color = .72, (.52, .35, .18, 1)
    nt.links.new(blot.outputs['Fac'], ramp.inputs['Fac'])
    mixf = nt.nodes.new('ShaderNodeMix'); mixf.data_type = 'RGBA'; mixf.blend_type = 'OVERLAY'; mixf.inputs['Factor'].default_value = .18
    nt.links.new(ramp.outputs['Color'], mixf.inputs['A']); nt.links.new(fib.outputs['Color'], mixf.inputs['B'])
    sp = nt.nodes.new('ShaderNodeMath'); sp.operation = 'LESS_THAN'; sp.inputs[1].default_value = .035
    nt.links.new(spk.outputs['Distance'], sp.inputs[0])
    dark = nt.nodes.new('ShaderNodeMix'); dark.data_type = 'RGBA'
    dark.inputs['B'].default_value = (.12, .07, .03, 1)
    sc = nt.nodes.new('ShaderNodeMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = .6
    nt.links.new(sp.outputs[0], sc.inputs[0]); nt.links.new(sc.outputs[0], dark.inputs['Factor'])
    nt.links.new(mixf.outputs['Result'], dark.inputs['A']); nt.links.new(dark.outputs['Result'], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .25; bump.inputs['Distance'].default_value = .002
    nt.links.new(fib.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .82; b.inputs['Sheen Weight'].default_value = .2
    return m
km = kraft()
for o in (body, top): o.data.materials.append(km)

SIZE = 2048
col = bpy.data.images.new('KraftColour', SIZE, SIZE); nrm = bpy.data.images.new('KraftNormal', SIZE, SIZE); nrm.colorspace_settings.name = 'Non-Color'
def target(img):
    n = km.node_tree.nodes.get('BakeTarget') or km.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'BakeTarget'; n.image = img
    for x in km.node_tree.nodes: x.select = False
    n.select = True; km.node_tree.nodes.active = n
scn.cycles.samples = 16
for o in scn.objects: o.select_set(False)
body.select_set(True); top.select_set(True); bpy.context.view_layer.objects.active = body  # both share the atlas
target(col); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True)
target(nrm); bpy.ops.object.bake(type='NORMAL', margin=8, use_clear=True)
for img in (col, nrm): img.pack()

# swap in a plain textured material three.js can draw (the top shares the body's atlas)
fm = bpy.data.materials.new('Paper'); fm.use_nodes = True; b = fm.node_tree.nodes['Principled BSDF']
t1 = fm.node_tree.nodes.new('ShaderNodeTexImage'); t1.image = col; fm.node_tree.links.new(t1.outputs['Color'], b.inputs['Base Color'])
t2 = fm.node_tree.nodes.new('ShaderNodeTexImage'); t2.image = nrm; nmap = fm.node_tree.nodes.new('ShaderNodeNormalMap')
fm.node_tree.links.new(t2.outputs['Color'], nmap.inputs['Color']); fm.node_tree.links.new(nmap.outputs['Normal'], b.inputs['Normal'])
b.inputs['Roughness'].default_value = .85; fm.use_backface_culling = False
for o in (body, top): o.data.materials.clear(); o.data.materials.append(fm)

if PREVIEW:
    for k in top.data.shape_keys.key_blocks[1:]: k.value = 0
    top.data.shape_keys.key_blocks['Sealed'].value = 1
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); scn.collection.objects.link(sun); sun.data.energy = 3; sun.rotation_euler = (math.radians(50), math.radians(-25), math.radians(-30))
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scn.collection.objects.link(cam); scn.camera = cam
    cam.location = (2.4, -4.6, 2.6); cam.rotation_euler = (Vector((0, 0, 1.05)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scn.render.resolution_x = scn.render.resolution_y = 900; scn.cycles.samples = 64; scn.render.filepath = os.path.join(DEST, '..', '..', 'tools', 'blender', 'out', 'bag-preview.png')
    bpy.ops.render.render(write_still=True)
    top.data.shape_keys.key_blocks['Sealed'].value = 0

for o in scn.objects: o.select_set(o.name in ('Body', 'Top', 'StickerAnchor'))
bpy.ops.export_scene.gltf(filepath=os.path.join(DEST, 'bag.glb'), export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=86,
                          export_morph=True, export_morph_normal=True, export_apply=False, export_cameras=False, export_lights=False)
print('exported', round(os.path.getsize(os.path.join(DEST, 'bag.glb')) / 1e6, 2), 'MB')
