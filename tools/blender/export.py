"""Bake a built dish (from dish.py) into light textures and export a GLB for the website.

  blender -b <out>/<dish>.blend --python tools/blender/export.py -- <dish> <public/models dir>

Per ingredient layer: reduce the mesh, unwrap, bake its colour (procedural detail plus contact
shading from the whole scene) into one texture, and swap in a plain textured material that
three.js can draw. The rice grains are baked onto the rice dome as colour and a normal map.
Node names are the layer names the site lifts apart in "Take it apart".
"""
import bpy, sys, os
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
DISH, DEST = argv[0], os.path.abspath(argv[1])
os.makedirs(DEST, exist_ok=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'; scn.cycles.device = 'GPU'
prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = d.type == 'OPTIX'
scn.cycles.samples = 64; scn.cycles.use_denoising = False
scn.world.light_settings.distance = .08  # contact shading reach: about 6 mm of real food
O = bpy.data.objects

def ctx(obj, sel=None):
    sel = sel or [obj]
    return bpy.context.temp_override(object=obj, active_object=obj, selected_objects=sel, selected_editable_objects=sel)

def select_only(objs):
    for o in scn.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]

def decimate(o, ratio):
    if ratio >= 1: return
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio
    with ctx(o): bpy.ops.object.modifier_apply(modifier=m.name)

def unwrap(o):
    select_only([o])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')

def target(o, name, size, data=False):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    if data: img.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img
        for x in m.node_tree.nodes: x.select = False
        n.select = True; m.node_tree.nodes.active = n
    return img

DBG = os.path.join(os.path.dirname(bpy.data.filepath), 'bakes'); os.makedirs(DBG, exist_ok=True)
def bake(o, kind, img, **kw):
    select_only(kw.pop('sources', []) + [o])
    bpy.ops.object.bake(type=kind, margin=6, use_clear=True, **kw)
    img.filepath_raw = os.path.join(DBG, img.name.replace(' ', '_') + '.png'); img.file_format = 'PNG'; img.save()
    a = np.array(img.pixels[:]).reshape(-1, 4)[:, :3]; print('  bake', img.name, 'mean', a.mean(0).round(3)); sys.stdout.flush()
    img.pack()

def finish(o, img_col, rough, coat=0.0, coat_rough=.2, normal=None):
    """replace the procedural material with one three.js can draw"""
    m = bpy.data.materials.new(o.name + ' baked'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img_col
    m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = coat_rough
    if normal:
        tn = m.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = normal
        nm = m.node_tree.nodes.new('ShaderNodeNormalMap')
        m.node_tree.links.new(tn.outputs['Color'], nm.inputs['Color']); m.node_tree.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(m)

def multiply(img_a, img_b, strength=1.0):
    """bake colour times contact shading"""
    a = np.array(img_a.pixels[:]).reshape(-1, 4); ao = np.array(img_b.pixels[:]).reshape(-1, 4)[:, :1]
    a[:, :3] *= (1 - strength) + strength * ao
    img_a.pixels[:] = a.ravel(); img_a.pack()

# --------------------------------------------------------------- pieces: colour + contact shading
LAYERS = [('Diced chicken', .35, 2048, .5, .45), ('Peanuts', .5, 1024, .45, .4), ('Dried chili', .6, 1024, .4, .4), ('Scallion', 1, 512, .35, .3)]
for name, ratio, size, rough, coat in LAYERS:
    o = O.get(name)
    if not o: continue
    decimate(o, ratio); unwrap(o)
    col = target(o, name + ' colour', size)
    bake(o, 'DIFFUSE', col, pass_filter={'COLOR'})
    ao = target(o, name + ' ao', size, data=True)
    bake(o, 'AO', ao)
    multiply(col, ao, .45)
    finish(o, col, rough, coat, .1)
    print('baked', name, len(o.data.polygons)); sys.stdout.flush()

# --------------------------------------------------------------- rice: grains onto the dome
dome, grains = O['Rice dome'], O['Rice grains']
unwrap(dome)
col = target(dome, 'Rice colour', 2048); nrm = target(dome, 'Rice normal', 2048, data=True)
col.pixels[:] = np.tile(np.array([.9, .86, .78, 1.0]), 2048 * 2048)  # warm white; the grains' relief comes from the normal map and contact shading
bake(dome, 'NORMAL', nrm, sources=[grains], use_selected_to_active=True, cage_extrusion=.03)
ao = target(dome, 'Rice ao', 2048, data=True); grains.hide_render = False
bake(dome, 'AO', ao, sources=[grains], use_selected_to_active=True, cage_extrusion=.03)
multiply(col, ao, .6)
finish(dome, col, .55, .2, .3, normal=nrm)
O.remove(grains); dome.name = 'Steamed rice'
print('baked rice'); sys.stdout.flush()

# --------------------------------------------------------------- sauce: pool and bed as one layer
pool, bed = O['Sauce pool'], O['Sauce bed']
for o in (pool, bed):
    with ctx(o): bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o, c in ((pool, (.075, .016, .005)), (bed, (.085, .02, .006))):
    m = bpy.data.materials.new(o.name + ' plain'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .2
    b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .08
    o.data.materials.clear(); o.data.materials.append(m)
with ctx(bed, [pool, bed]): bpy.ops.object.join()
bed.name = 'Sauce'

# --------------------------------------------------------------- plate: plain glazed white
p = O['Plate']; m = bpy.data.materials.new('Plate plain'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (.92, .9, .86, 1); b.inputs['Roughness'].default_value = .2
b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .05
p.data.materials.clear(); p.data.materials.append(m)

keep = [o for o in scn.objects if o.name in ('Plate', 'Steamed rice', 'Sauce', 'Diced chicken', 'Peanuts', 'Dried chili', 'Scallion')]
select_only(keep)
path = os.path.join(DEST, DISH + '.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                          export_image_format='JPEG', export_jpeg_quality=86,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_cameras=False, export_lights=False)
print('exported', path, round(os.path.getsize(path) / 1e6, 2), 'MB')
