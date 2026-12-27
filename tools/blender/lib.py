"""Black Coffee Brew · helpers to build the café in Blender (bpy as a module).

Everything is modelled in metres, in world space, Z up, with the kitchen where
models/kitchen.glb has it. The materials are the kitchen's own (imported with
it), so that every room reads as the same place. Each piece gets:
  - a bevel on its edges and weighted normals (no razor edges, soft highlights),
  - UV0 by box projection at the texel density the kitchen uses for that material,
and, once joined by atlas, a second UV set and a baked Cycles lightmap that
kitchen/render.js reads exactly as it reads the kitchen's.
"""
import bpy, bmesh, math, os, json
from mathutils import Vector, Matrix
import numpy as np

# UV0 repeats per metre, measured on the kitchen's meshes.
UV_PER_M = {
    'HerringboneParquet': 0.5, 'ClayPlaster': 0.5, 'WalnutVeneer': 1.25, 'KitchenWood': 1.4,
    'MarbleCounter': 0.5, 'LongWhiteTiles': 1.67, 'Steel.001': 1.0,
}
REF = 'KitchenRef'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_kitchen(path):
    """The kitchen, for its materials, a few of its objects, and to stand in the bake."""
    bpy.ops.import_scene.gltf(filepath=path)
    ref = bpy.data.collections.new(REF)
    bpy.context.scene.collection.children.link(ref)
    for o in list(bpy.context.scene.collection.objects):
        bpy.context.scene.collection.objects.unlink(o)
        ref.objects.link(o)
    return ref


def base_of(name):
    return name.split('__LM_')[0]


_mats = {}


def mat(base, atlas=None, **new):
    """The kitchen's material `base`, as a copy named for `atlas`; or a new plain one from `new`
    (color, rough, metal, emission, strength, alpha)."""
    name = f'{base}__LM_{atlas}' if atlas else base
    if name in _mats:
        return _mats[name]
    src = next((m for m in bpy.data.materials if base_of(m.name) == base and m.name != name), None)
    if src and not new:
        m = src.copy()
        m.name = name
    else:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes['Principled BSDF']
        c = new.get('color', (0.8, 0.8, 0.8))
        p.inputs['Base Color'].default_value = (*c, 1)
        p.inputs['Roughness'].default_value = new.get('rough', 0.6)
        p.inputs['Metallic'].default_value = new.get('metal', 0.0)
        if 'emission' in new:
            p.inputs['Emission Color'].default_value = (*new['emission'], 1)
            p.inputs['Emission Strength'].default_value = new.get('strength', 1.0)
        if 'alpha' in new:
            p.inputs['Alpha'].default_value = new['alpha']
            m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else m.blend_method
        if 'coat' in new:
            p.inputs['Coat Weight'].default_value = new['coat']
        if 'image' in new:
            t = m.node_tree.nodes.new('ShaderNodeTexImage')
            t.image = new['image']
            m.node_tree.links.new(t.outputs['Color'], p.inputs['Base Color'])
            if new.get('alpha_image'):
                m.node_tree.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
                m.blend_method = 'BLEND'
        if 'per_m' in new:
            UV_PER_M[base] = new['per_m']
    m['bcb_new'] = bool(new) or not src
    _mats[name] = m
    return m


def _finish(o, material, bevel, uv_scale=None, smooth=True):
    """Bevel, weighted normals, UV0 by box projection, material."""
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    me = o.data
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(40)
        b.harden_normals = False
        bpy.ops.object.modifier_apply(modifier=b.name)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        w.keep_sharp = False
        w.weight = 100
        bpy.ops.object.modifier_apply(modifier=w.name)
    box_uv(o, uv_scale if uv_scale is not None else UV_PER_M.get(base_of(material.name), 1.0))
    me.materials.clear()
    me.materials.append(material)
    return o


def box_uv(o, per_m):
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers[0].data
    mw = o.matrix_world
    for p in me.polygons:
        n = (mw.to_3x3() @ p.normal).normalized()
        ax = max(range(3), key=lambda k: abs(n[k]))
        for li in p.loop_indices:
            v = mw @ me.vertices[me.loops[li].vertex_index].co
            a, b = [(v.y, v.z), (v.x, v.z), (v.x, v.y)][ax]
            uv[li].uv = (a * per_m, b * per_m)


def _new(name, bm, coll):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def box(coll, name, lo, hi, material, bevel=0.006, uv=None, rot_z=0.0, pivot=None):
    """An axis-aligned box from corner `lo` to corner `hi`; `rot_z` (degrees) turns it about `pivot` (its middle)."""
    lo, hi = Vector(lo), Vector(hi)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    size = hi - lo
    mid = (lo + hi) / 2
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=mid, verts=bm.verts)
    if rot_z:
        c = Vector(pivot) if pivot else mid
        bmesh.ops.rotate(bm, cent=c, matrix=Matrix.Rotation(math.radians(rot_z), 3, 'Z'), verts=bm.verts)
    o = _new(name, bm, coll)
    return _finish(o, material, min(bevel, min(size) * 0.3) if bevel else 0, uv)


def cyl(coll, name, base, radius, height, material, bevel=0.004, segs=32, top_radius=None, uv=None, axis='Z'):
    """A cylinder (or cone trunk) standing on `base`."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=radius, radius2=top_radius if top_radius is not None else radius, depth=height)
    bmesh.ops.translate(bm, vec=(0, 0, height / 2), verts=bm.verts)
    if axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'), verts=bm.verts)
    elif axis == 'Y':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-90), 3, 'X'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(base), verts=bm.verts)
    o = _new(name, bm, coll)
    return _finish(o, material, bevel, uv)


def sphere(coll, name, centre, radius, material, scale=(1, 1, 1), segs=24, uv=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=radius)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(centre), verts=bm.verts)
    o = _new(name, bm, coll)
    return _finish(o, material, 0, uv)


def quad(coll, name, corners, material, uv=None):
    """A flat sheet through four corners (counter-clockwise seen from its front)."""
    bm = bmesh.new()
    vs = [bm.verts.new(c) for c in corners]
    bm.faces.new(vs)
    o = _new(name, bm, coll)
    return _finish(o, material, 0, uv, smooth=False)


def empty(coll, name, at, rot_z=0.0):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.2
    e.location = at
    e.rotation_euler = (0, 0, math.radians(rot_z))
    coll.objects.link(e)
    return e


def copy_from_kitchen(coll, src_name, name, at, rot_z=0.0, material_atlas=None):
    """A copy of one of the kitchen's objects (with its children), set down at `at`."""
    src = bpy.data.objects[src_name]
    made = []

    def dup(o, parent):
        c = o.copy()
        if o.data:
            c.data = o.data.copy()
        coll.objects.link(c)
        c.parent = parent
        made.append(c)
        for ch in o.children:
            dup(ch, c)
        return c
    root = dup(src, None)
    root.name = name
    root.matrix_world = Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(rot_z), 4, 'Z') @ Matrix.Diagonal((*src.matrix_world.to_scale(), 1))
    bpy.context.view_layer.update()
    # Bake the transform into the meshes: everything of the café lives in world space.
    out = []
    for c in made:
        if c.type != 'MESH':
            continue
        mw = c.matrix_world.copy()
        c.data.transform(mw)
        c.parent = None
        c.matrix_world = Matrix.Identity(4)
        if material_atlas:
            for s in c.material_slots:
                if s.material:
                    s.material = mat(base_of(s.material.name), material_atlas)
        out.append(c)
    for c in made:
        if c.type != 'MESH':
            bpy.data.objects.remove(c)
    return out


def join(objs, name):
    objs = [o for o in objs if o.type == 'MESH']
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


def image(name, arr):
    """A packed image from a (h, w, 3 or 4) array of 0..1 sRGB values, row 0 at the top."""
    h, w, c = arr.shape
    if c == 3:
        arr = np.concatenate([arr, np.ones((h, w, 1), dtype=arr.dtype)], axis=2)
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(np.flipud(arr).astype(np.float32).ravel())
    img.file_format = 'PNG'
    img.pack()
    return img


def tile_noise(size, seed, falloff=1.6):
    """Noise that tiles, 0..1: random phases with less and less of the fine detail."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(size)
    fx, fy = np.meshgrid(f, f)
    r = np.sqrt(fx * fx + fy * fy)
    r[0, 0] = 1
    spec = (rng.normal(size=(size, size)) + 1j * rng.normal(size=(size, size))) / r ** falloff
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec))
    n = (n - n.min()) / (n.max() - n.min())
    return n.astype(np.float32)


def ramp(n, stops):
    """Colours a 0..1 field: stops are (at, (r, g, b)) in sRGB."""
    xs = [a for a, _ in stops]
    out = np.zeros(n.shape + (3,), dtype=np.float32)
    for k in range(3):
        out[..., k] = np.interp(n, xs, [c[k] for _, c in stops])
    return out


SUN = (math.radians(68), 0.0, math.radians(-18))     # low over the sea, in front of the café, a little to the left


def daylight(coll=None, sun=5.0, sky=1.3):
    """The afternoon every room and the outside are baked under."""
    w = bpy.data.worlds.new('Sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.62, 0.74, 0.95, 1)
    bg.inputs['Strength'].default_value = sky
    s = bpy.data.lights.new('Sun', 'SUN')
    s.energy = sun
    s.color = (1.0, 0.82, 0.62)
    s.angle = math.radians(3)
    so = bpy.data.objects.new('Sun', s)
    so.rotation_euler = SUN
    (coll or bpy.context.scene.collection).objects.link(so)
    return so


def strip_images(materials):
    """Takes the textures off materials the game replaces by name with the kitchen's own."""
    for m in materials:
        if m.get('bcb_new') or not m.node_tree:
            continue
        for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']:
            m.node_tree.nodes.remove(n)


# ---- Lightmaps -------------------------------------------------------------------
def lightmap_uvs(objs, margin=0.006):
    """A second UV set, shared by all `objs`: every face has its own place in one atlas."""
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        me = o.data
        while len(me.uv_layers) > 1:
            me.uv_layers.remove(me.uv_layers[-1])
        lm = me.uv_layers.new(name='UVMap_LM')
        me.uv_layers.active = lm
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def setup_cycles(samples=96):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 4
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    try:
        s.cycles.use_denoising = True
        s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    s.render.threads_mode = 'AUTO'


def _blur(a, sigma):
    r = max(1, int(sigma * 2.5))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2).astype(np.float32)
    k /= k.sum()
    for axis in (0, 1):
        pad = [(0, 0)] * a.ndim
        pad[axis] = (r, r)
        p = np.pad(a, pad, mode='edge')
        out = np.zeros_like(a)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim
            sl[axis] = slice(i, i + a.shape[axis])
            out += w * p[tuple(sl)]
        a = out
    return a


def soften(px, sigma=1.3, spread=10):
    """Takes the grain off a baked lightmap: a small blur that only mixes texels that were baked
    (islands sit further apart than it reaches), then the islands grow into the empty texels
    round them, so that filtering at their edges finds light and not black."""
    mask = (px.max(axis=2) > 0).astype(np.float32)[:, :, None]
    if sigma:
        px = np.where(mask > 0, _blur(px * mask, sigma) / np.maximum(_blur(mask, sigma), 1e-4), 0)
    for _ in range(spread):
        num = np.zeros_like(px)
        den = np.zeros_like(mask)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            num += np.roll(px * mask, (dy, dx), axis=(0, 1))
            den += np.roll(mask, (dy, dx), axis=(0, 1))
        grow = (mask == 0) & (den > 0)
        px = np.where(grow, num / np.maximum(den, 1), px)
        mask = np.maximum(mask, (den > 0).astype(np.float32))
    return px.astype(np.float32)


def bake_atlas(objs, tag, size, out_dir, margin=0, sigma=1.3):
    """Bakes the diffuse light (direct and indirect, without the colour of the surface) of
    `objs` into one image. Returns the manifest entry of kitchen/render.js: the file, and the
    `intensity` its texels are divided by."""
    img = bpy.data.images.new(f'LM_{tag}', size, size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    mats = {s.material for o in objs for s in o.material_slots if s.material}
    added = []
    for m in mats:
        nt = m.node_tree
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = img
        nt.nodes.active = n
        n.select = True
        added.append((nt, n))
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.active = o.data.uv_layers['UVMap_LM']
    bpy.context.view_layer.objects.active = objs[0]
    bpy.context.scene.render.bake.margin = margin
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=margin)
    for nt, n in added:
        nt.nodes.remove(n)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)[:, :, :3]
    px = soften(px, sigma)
    lum = px.max(axis=2)
    lit = lum[lum > 1e-5]
    intensity = float(np.percentile(lit, 99.7)) if lit.size else 1.0
    enc = np.clip(px / intensity, 0, 1)
    srgb = np.where(enc <= 0.0031308, enc * 12.92, 1.055 * np.power(enc, 1 / 2.4) - 0.055)
    from PIL import Image
    os.makedirs(out_dir, exist_ok=True)
    # glTF UVs have V down: flip the rows, as the kitchen's atlases are (texture.flipY = false).
    arr = (np.flipud(srgb) * 255 + 0.5).astype(np.uint8)
    file = os.path.join(out_dir, f'LM_{tag}.webp')
    Image.fromarray(arr, 'RGB').save(file, 'WEBP', quality=92, method=4)
    stats = {'p90': round(float(np.percentile(lit, 90)), 4) if lit.size else 0, 'p997': round(intensity, 4), 'max': round(float(lit.max()), 4) if lit.size else 0}
    bpy.data.images.remove(img)
    return {'file': file, 'resolution': size, 'intensity': round(intensity, 4), 'stats': stats}


def export_glb(objs, path, images=True):
    strip_images({s.material for o in objs if o.type == 'MESH' for s in o.material_slots if s.material})
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_texcoords=True, export_normals=True,
                              export_image_format='WEBP' if images else 'NONE', export_cameras=False, export_lights=False,
                              export_extras=True, export_animations=False)
