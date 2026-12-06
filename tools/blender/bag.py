"""The Bao Dao delivery bag for the order finale, from the owner's model (tools/blender/src/paper_pack_2.obj, kept local).

  blender -b --factory-startup --python tools/blender/bag.py -- <public/models dir> [preview]

The owner's model comes closed, its top rolled over. The finale needs the bag open while the order goes in,
then rolled shut, so this script keeps the model's body and replaces its top:
- turns it so the front faces the camera (Blender -Y), scales it to the scene (2.3 units tall), smooths it,
- cuts the body level at CUT, just below where the top starts to taper, and removes the rolled top,
- grows "Top": a regular paper sleeve from the cut edge straight up (open), with a deckled top edge and
  light crumples. Its bottom row follows the cut edge exactly, so body and sleeve meet without a seam.
  The site folds the sides in, flattens it and rolls it down toward the front (src/bag3d.js),
- builds a realistic kraft paper material in object space (fibres, flecks, mottling, grain, darker creases)
  and bakes colour, roughness and normal for the body and the sleeve; being generated in space, the
  paper runs on across the join,
- adds "Print": the front wall as a thin layer with a front-projected UV for 饱到 / Bao Dao.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DEST = os.path.abspath(argv[0] if argv else 'public/models')
PREVIEW = 'preview' in argv
HERE = os.path.dirname(os.path.abspath(__file__))
SIZE = 2048

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene; scn.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = d.type == 'OPTIX'
scn.cycles.device = 'GPU'

def ctx(o, sel=None):
    sel = sel or [o]
    return bpy.context.temp_override(object=o, active_object=o, selected_objects=sel, selected_editable_objects=sel)

bpy.ops.wm.obj_import(filepath=os.path.join(HERE, 'src', 'paper_pack_2.obj'))
bag = bpy.context.selected_objects[0]; bag.name = 'Bag'
# the fold hangs toward +Y in the source; turn it to face -Y (the camera), scale 21 cm to 2.3 units
bag.rotation_euler = (bag.rotation_euler.x, 0, math.pi); bag.scale = (.109, .109, .109)
with ctx(bag): bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
sub = bag.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
with ctx(bag): bpy.ops.object.modifier_apply(modifier='sub')
bag.data.shade_smooth()
me = bag.data
# the source unwrap squeezes the walls vertically, which smears baked detail into bands: re-unwrap evenly
for o in scn.objects: o.select_set(False)
bag.select_set(True); bpy.context.view_layer.objects.active = bag
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
zs = [v.co.z for v in me.vertices]; H = max(zs)
CUT, L, NU, NS = 1.62, 1.25, 128, 64
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, CUT), plane_no=(0, 0, 1), clear_outer=True)
rim = [type('V', (), {'co': v.co.copy()}) for v in bm.verts if v.is_boundary and abs(v.co.z - CUT) < 1e-3]
bm.to_mesh(me); bm.free(); me.update()
cx = (max(v.co.x for v in rim) + min(v.co.x for v in rim)) / 2; cy = (max(v.co.y for v in rim) + min(v.co.y for v in rim)) / 2
W = max(v.co.x for v in rim) - min(v.co.x for v in rim); D = max(v.co.y for v in rim) - min(v.co.y for v in rim)
ring = sorted(((math.atan2((v.co.y - cy) / D, (v.co.x - cx) / W), v.co.copy()) for v in rim), key=lambda t: t[0])
def at_angle(al):  # the cut edge, read at an angle from the centre
    n = len(ring)
    for i in range(n):
        a0, p0 = ring[i - 1]; a1, p1 = ring[i]
        if i == 0: a0 -= 2 * math.pi
        if a0 <= al <= a1 or (i == 0 and al < a1):
            t = 0 if a1 == a0 else (al - a0) / (a1 - a0); return p0.lerp(p1, max(0, min(1, t)))
    return ring[-1][1]
def rect(t):  # a point on the clean W x D rectangle, t in [0,1) by arc length, counter-clockwise from +x
    P = 2 * (W + D); d = (t * P + D / 2) % P
    if d < D: return Vector((W / 2, -D / 2 + d, 0))
    d -= D
    if d < W: return Vector((W / 2 - d, D / 2, 0))
    d -= W
    if d < D: return Vector((-W / 2, D / 2 - d, 0))
    d -= D; return Vector((-W / 2 + d, -D / 2, 0))
tb = bmesh.new(); uvl = tb.loops.layers.uv.new('UVMap'); rows = []
for j in range(NS + 1):
    s_ = j / NS; row = []
    for k in range(NU):
        r = rect(k / NU); base = at_angle(math.atan2(r.y / D, r.x / W))
        blend = min(1, s_ / .14); blend = blend * blend * (3 - 2 * blend)
        flare = 1 + .035 * s_ * s_
        p = Vector((cx + r.x * flare, cy + r.y * flare, 0)).lerp(Vector((base.x, base.y, 0)), 1 - blend)
        z = CUT + s_ * L
        if j == NS: z += .012 * (1 if k % 2 else -1)  # a deckled, cut-paper top edge
        row.append(tb.verts.new((p.x, p.y, z)))
    rows.append(row)
for j in range(NS):
    for k in range(NU):
        f = tb.faces.new((rows[j][k], rows[j][(k + 1) % NU], rows[j + 1][(k + 1) % NU], rows[j + 1][k]))
        for lp, (u, v) in zip(f.loops, ((k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1))): lp[uvl].uv = (u / NU, v / NS)
tme = bpy.data.meshes.new('Top'); tb.to_mesh(tme); tb.free()
top = bpy.data.objects.new('Top', tme); scn.collection.objects.link(top)
# light crumples: noise along the normal, none on the bottom row so the join stays closed
tex = bpy.data.textures.new('crumple', 'CLOUDS'); tex.noise_scale = .18; tex.noise_depth = 3
vg = top.vertex_groups.new(name='w')
for v in tme.vertices: vg.add([v.index], min(1, (v.co.z - CUT) / .12), 'REPLACE')
dm = top.modifiers.new('crumple', 'DISPLACE'); dm.texture = tex; dm.strength = .018; dm.mid_level = .5; dm.vertex_group = 'w'; dm.texture_coords = 'GLOBAL'
with ctx(top): bpy.ops.object.modifier_apply(modifier='crumple')
tme.shade_smooth()
print('cut', CUT, 'W', round(W, 3), 'D', round(D, 3), 'rim verts', len(rim))

# ── kraft paper ───────────────────────────────────────────────────────────────
m = bpy.data.materials.new('Kraft'); m.use_nodes = True; nt = m.node_tree; N, Ln = nt.nodes, nt.links
bsdf = N['Principled BSDF']
tco = N.new('ShaderNodeTexCoord')
class _UV:  # the paper is generated in the bag's own space, not its unwrap, so nothing stretches
    outputs = {'UV': tco.outputs['Object']}
uv = _UV()
def node(t, **kw):
    n = N.new(t)
    for k, v in kw.items():
        if k in n.inputs: n.inputs[k].default_value = v
        else: setattr(n, k, v)
    return n
def mapped(sx, sy):
    mp = node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sy, 1); Ln.new(uv.outputs['UV'], mp.inputs['Vector']); return mp
# long fibres: noise stretched along one direction, two scales
f1 = node('ShaderNodeTexNoise', Scale=30, Detail=6, Roughness=.65); Ln.new(mapped(1, 4).outputs['Vector'], f1.inputs['Vector'])
f2 = node('ShaderNodeTexNoise', Scale=110, Detail=3, Roughness=.6); Ln.new(mapped(1, 3).outputs['Vector'], f2.inputs['Vector'])
# mottling: slow tone changes across the sheet
mo = node('ShaderNodeTexNoise', Scale=2.2, Detail=5, Roughness=.55); Ln.new(uv.outputs['UV'], mo.inputs['Vector'])
# flecks: small dark specks and a few lighter ones, as recycled kraft has
vo = node('ShaderNodeTexVoronoi', Scale=90); Ln.new(uv.outputs['UV'], vo.inputs['Vector'])
fl = node('ShaderNodeMath', operation='LESS_THAN'); fl.inputs[1].default_value = .045; Ln.new(vo.outputs['Distance'], fl.inputs[0])
vo2 = node('ShaderNodeTexVoronoi', Scale=48); Ln.new(uv.outputs['UV'], vo2.inputs['Vector'])
fl2 = node('ShaderNodeMath', operation='LESS_THAN'); fl2.inputs[1].default_value = .03; Ln.new(vo2.outputs['Distance'], fl2.inputs[0])
# base kraft colour from the mottling
tone = node('ShaderNodeValToRGB'); e = tone.color_ramp.elements
e[0].position, e[0].color = .32, (.47, .30, .15, 1); e[1].position, e[1].color = .7, (.60, .41, .22, 1)
Ln.new(mo.outputs['Fac'], tone.inputs['Fac'])
def mix(a, b, fac, blend='MIX', f=None):
    n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend
    if f is not None: n.inputs['Factor'].default_value = f
    if fac is not None: Ln.new(fac, n.inputs['Factor'])
    for sock, src in (('A', a), ('B', b)):
        if isinstance(src, tuple): n.inputs[sock].default_value = src
        else: Ln.new(src, n.inputs[sock])
    return n.outputs['Result']
c = mix(tone.outputs['Color'], f1.outputs['Color'], None, 'OVERLAY', .12)
c = mix(c, f2.outputs['Color'], None, 'SOFT_LIGHT', .3)
k1 = node('ShaderNodeMath', operation='MULTIPLY'); k1.inputs[1].default_value = .7; Ln.new(fl.outputs[0], k1.inputs[0])
c = mix(c, (.16, .09, .04, 1), k1.outputs[0])
k2 = node('ShaderNodeMath', operation='MULTIPLY'); k2.inputs[1].default_value = .35; Ln.new(fl2.outputs[0], k2.inputs[0])
c = mix(c, (.78, .62, .42, 1), k2.outputs[0])
# creases a touch darker, ridges a touch lighter: the geometry's own pointiness
geo = N.new('ShaderNodeNewGeometry')
pr = node('ShaderNodeMapRange'); pr.inputs['From Min'].default_value = .46; pr.inputs['From Max'].default_value = .54
Ln.new(geo.outputs['Pointiness'], pr.inputs['Value'])
crease = node('ShaderNodeValToRGB'); ce = crease.color_ramp.elements
ce[0].color = (.72, .72, .72, 1); ce[1].color = (1.1, 1.1, 1.1, 1); Ln.new(pr.outputs['Result'], crease.inputs['Fac'])
c = mix(c, crease.outputs['Color'], None, 'MULTIPLY', .6)
Ln.new(c, bsdf.inputs['Base Color'])
# roughness: matte paper, a little variation
rr = node('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .78; rr.inputs['To Max'].default_value = .92
Ln.new(f1.outputs['Fac'], rr.inputs['Value']); Ln.new(rr.outputs['Result'], bsdf.inputs['Roughness'])
# surface: fibre grain and a fine tooth
bh = node('ShaderNodeMath', operation='ADD'); Ln.new(f2.outputs['Fac'], bh.inputs[0]); Ln.new(f1.outputs['Fac'], bh.inputs[1])
bump = node('ShaderNodeBump', Strength=.35, Distance=.0015); Ln.new(bh.outputs[0], bump.inputs['Height']); Ln.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Sheen Weight'].default_value = .25
me.materials.clear(); me.materials.append(m); tme.materials.append(m)

# ── bake: body and sleeve each get colour, roughness and normal ────────────────────
tgt = N.new('ShaderNodeTexImage')
def bake_set(obj, name, w, h):
    out = {}
    for k, data in (('colour', False), ('rough', True), ('normal', True)):
        im = bpy.data.images.new(name + k, w, h)
        if data: im.colorspace_settings.name = 'Non-Color'
        tgt.image = im
        for n in N: n.select = False
        tgt.select = True; N.active = tgt
        kind = {'colour': 'DIFFUSE', 'rough': 'ROUGHNESS', 'normal': 'NORMAL'}[k]
        with ctx(obj): bpy.ops.object.bake(type=kind, margin=12, use_clear=True, **({'pass_filter': {'COLOR'}} if kind == 'DIFFUSE' else {}))
        im.pack(); out[k] = im
    return out
scn.cycles.samples = 24
for o in scn.objects: o.select_set(False)
bag.select_set(True); bpy.context.view_layer.objects.active = bag
body_imgs = bake_set(bag, 'Bag', SIZE, SIZE)
bag.select_set(False); top.select_set(True); bpy.context.view_layer.objects.active = top
top_imgs = bake_set(top, 'Top', 2048, 1024)

def paper(name, imgs):
    pm = bpy.data.materials.new(name); pm.use_nodes = True; P = pm.node_tree; pb = P.nodes['Principled BSDF']
    def img(im):
        t = P.nodes.new('ShaderNodeTexImage'); t.image = im; return t
    P.links.new(img(imgs['colour']).outputs['Color'], pb.inputs['Base Color'])
    P.links.new(img(imgs['rough']).outputs['Color'], pb.inputs['Roughness'])
    nm = P.nodes.new('ShaderNodeNormalMap'); P.links.new(img(imgs['normal']).outputs['Color'], nm.inputs['Color']); P.links.new(nm.outputs['Normal'], pb.inputs['Normal'])
    pm.use_backface_culling = False; return pm
me.materials.clear(); me.materials.append(paper('Paper', body_imgs))
tme.materials.clear(); tme.materials.append(paper('TopPaper', top_imgs))

# ── the print layer: front-facing faces of the wall, projected from the front ─────
bm = bmesh.new(); bm.from_mesh(me)
xs = [v.co.x for v in bm.verts]; X0, X1 = min(xs), max(xs)
keep = [f for f in bm.faces if f.normal.y < -.6 and .12 * H < f.calc_center_median().z < .7 * H]
pb2 = bmesh.new(); uvl = pb2.loops.layers.uv.new(); vmap = {}
for f in keep:
    vs = []
    for v in f.verts:
        if v.index not in vmap: vmap[v.index] = pb2.verts.new(v.co + Vector((0, -.004, 0)))  # a hair in front of the paper
        vs.append(vmap[v.index])
    nf = pb2.faces.new(vs)
    for lp in nf.loops: lp[uvl].uv = ((lp.vert.co.x - X0) / (X1 - X0), lp.vert.co.z / H)
bm.free()
pme = bpy.data.meshes.new('Print'); pb2.to_mesh(pme); pb2.free(); pme.shade_smooth()
prn = bpy.data.objects.new('Print', pme); scn.collection.objects.link(prn)
im = bpy.data.materials.new('Ink'); im.use_nodes = True; im.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.02, .02, .02, 1)
pme.materials.append(im)

if PREVIEW:
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = .8
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); scn.collection.objects.link(sun); sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(48), math.radians(-20), math.radians(-35))
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scn.collection.objects.link(cam); scn.camera = cam
    cam.location = (2.4, -5.4, 2.6); cam.rotation_euler = (Vector((0, 0, 1.45)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scn.render.resolution_x = scn.render.resolution_y = 900; scn.cycles.samples = 64
    prn.hide_render = True
    scn.render.filepath = os.path.join(HERE, 'out', 'bag-preview.png'); bpy.ops.render.render(write_still=True)
    prn.hide_render = False

for o in scn.objects: o.select_set(o.name in ('Bag', 'Top', 'Print'))
bpy.ops.export_scene.gltf(filepath=os.path.join(DEST, 'bag.glb'), export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=88,
                          export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
print('exported', round(os.path.getsize(os.path.join(DEST, 'bag.glb')) / 1e6, 2), 'MB')
