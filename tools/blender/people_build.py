"""Black Coffee Brew · builds the people of the café: models/person.glb.

  <python with bpy> tools/blender/people_build.py [--preview out.png]

One body, in parts that hang from their joints (hips > torso > head, arms, forearms; legs,
shins), so that the game poses it with a few turns: standing, walking, sitting. Everybody
is made from it: materials are recoloured by name (skin, top, sleeve, bottom, shoes, hair,
accent, apron) and the `opt_*` and `hair_*` nodes are shown or hidden.
Metres, Z up, facing -Y (the game's +Z). Rounded, smooth forms: the same soft, careful
look as the things of the kitchen.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
import lib
from lib import mat

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ARGS = sys.argv[1:]
arg = lambda k, d=None: (ARGS[ARGS.index(k) + 1] if k in ARGS and ARGS.index(k) + 1 < len(ARGS) else d)


def _obj(C, name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    C.objects.link(o)
    return o


def blob(C, name, centre, radii, material, square=1, keep=None, fine=1):
    """A rounded form: a cube smoothed `square`+1 times (0: nearly a ball; 2: a soft box), sized by `radii`.
    `keep(v)` drops the vertices it refuses (for hair, caps, shells)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    if square:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.9 / square if square > 1 else 0.6, segments=1, affect='EDGES')
    me = bpy.data.meshes.new('tmp')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('tmp', me)
    C.objects.link(o)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = fine
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier='s')
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bpy.data.objects.remove(o)
    # Bring the form back to its size (smoothing shrinks it), then to its place.
    ext = [max(abs(v.co[i]) for v in bm.verts) for i in range(3)]
    for v in bm.verts:
        v.co = Vector((v.co.x / ext[0] * radii[0] + centre[0], v.co.y / ext[1] * radii[1] + centre[1], v.co.z / ext[2] * radii[2] + centre[2]))
    if keep:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS')
    return _obj(C, name, bm, material)


def ball(C, name, centre, radii, material, segs=20, keep=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs * 2 // 3), radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0] + centre[0], v.co.y * radii[1] + centre[1], v.co.z * radii[2] + centre[2]))
    if keep:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS')
    return _obj(C, name, bm, material)


def limb(C, name, x, y, z_top, z_bottom, r_top, r_bottom, material, segs=14):
    """A capsule that hangs from z_top to z_bottom, thinner at one end."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=1.0)
    for v in bm.verts:
        up = v.co.z >= 0
        r = r_top if up else r_bottom
        v.co = Vector((x + v.co.x * r, y + v.co.y * r, (z_top if up else z_bottom) + v.co.z * r))
    return _obj(C, name, bm, material)


def tube(C, name, a, b, r, material, segs=10):
    """A thin round bar from a to b."""
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=(b - a).length)
    rot = Vector((0, 0, 1)).rotation_difference((b - a).normalized()).to_matrix()
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(a + b) / 2, verts=bm.verts)
    return _obj(C, name, bm, material)


def ring(C, name, centre, radius, thick, material, axis='Z', segs=24):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=segs, minor_segments=8, location=(0, 0, 0))
    o = bpy.context.active_object
    for c in list(o.users_collection):
        c.objects.unlink(o)
    C.objects.link(o)
    if axis == 'Y':
        o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    o.data.transform(Matrix.Translation(Vector(centre)))
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(material)
    return o


def part(name, origin, pieces, parent=None):
    """Joins `pieces` into the node `name`, which turns about `origin`."""
    o = lib.join(pieces, name)
    o.data.transform(Matrix.Translation(-Vector(origin)))
    o.location = origin
    bpy.context.view_layer.update()
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def main():
    lib.reset()
    C = bpy.data.collections.new('Person')
    bpy.context.scene.collection.children.link(C)
    skin = mat('skin', color=(0.74, 0.50, 0.37), rough=0.55)
    top = mat('top', color=(0.55, 0.16, 0.10), rough=0.8)
    sleeve = mat('sleeve', color=(0.74, 0.50, 0.37), rough=0.6)
    bottom = mat('bottom', color=(0.05, 0.06, 0.09), rough=0.8)
    shoes = mat('shoes', color=(0.03, 0.025, 0.02), rough=0.4, coat=0.3)
    hair = mat('hair', color=(0.03, 0.02, 0.015), rough=0.5)
    eyes = mat('eyes', color=(0.01, 0.008, 0.006), rough=0.15, coat=1.0)
    accent = mat('accent', color=(0.10, 0.20, 0.30), rough=0.85)
    apron = mat('apron', color=(0.05, 0.04, 0.035), rough=0.9)
    shirt = mat('shirt', color=(0.85, 0.83, 0.78), rough=0.7)
    stubble = mat('stubble', color=(0.30, 0.22, 0.18), rough=0.8)
    wire = mat('wire', color=(0.02, 0.02, 0.02), rough=0.3, metal=1.0)
    out = []

    hips = part('hips', (0, 0, 0.92), [blob(C, 'p', (0, 0, 0.935), (0.168, 0.108, 0.105), bottom, square=1),
                                      blob(C, 'belt', (0, 0, 1.02), (0.160, 0.104, 0.02), shoes, square=1)])
    torso = part('torso', (0, 0, 1.0), [
        blob(C, 'chest', (0, 0, 1.215), (0.178, 0.112, 0.225), top, square=1, fine=2),
        limb(C, 'neck', 0, 0.005, 1.47, 1.40, 0.047, 0.05, skin),
        ring(C, 'collar', (0, 0.0, 1.425), 0.058, 0.017, top),
    ], hips)
    head = part('head', (0, 0, 1.46), [
        blob(C, 'skull', (0, 0, 1.585), (0.104, 0.112, 0.126), skin, square=0, fine=3),
        ball(C, 'ear_l', (0.103, 0.012, 1.58), (0.014, 0.022, 0.03), skin, segs=10),
        ball(C, 'ear_r', (-0.103, 0.012, 1.58), (0.014, 0.022, 0.03), skin, segs=10),
        ball(C, 'nose', (0, -0.113, 1.572), (0.016, 0.02, 0.022), skin, segs=10),
        ball(C, 'eye_l', (0.036, -0.107, 1.603), (0.013, 0.008, 0.017), eyes, segs=10),
        ball(C, 'eye_r', (-0.036, -0.107, 1.603), (0.013, 0.008, 0.017), eyes, segs=10),
        tube(C, 'mouth', (-0.02, -0.109, 1.527), (0.02, -0.109, 1.527), 0.0045, stubble, segs=6),
    ], torso)
    # Brows are their own node: they tilt with the mood.
    for s, n in ((1, 'l'), (-1, 'r')):
        out.append(part(f'brow_{n}', (s * 0.038, -0.104, 1.633), [tube(C, 'b', (s * 0.02, -0.112, 1.634), (s * 0.056, -0.108, 1.636), 0.0055, hair, segs=6)], head))

    H = (1.062, 1.06, 1.05)        # hair sits just off the skull
    hr = lambda k=1.0: (0.104 * H[0] * k, 0.112 * H[1] * k, 0.126 * H[2] * k)
    hc = (0, 0.004, 1.59)
    styles = {
        'hair_short': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, keep=lambda v: v.z > 1.615 - 0.55 * v.y - 0.25 * abs(v.x))],
        'hair_long': [blob(C, 'h', hc, hr(1.03), hair, square=0, fine=3, keep=lambda v: v.z > 1.63 - 1.6 * max(v.y + 0.035, -0.02) - 0.3 * abs(v.x) * (v.y < 0)),
                      blob(C, 'h2', (0, 0.06, 1.47), (0.105, 0.06, 0.10), hair, square=1)],
        'hair_bun': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, keep=lambda v: v.z > 1.60 - 0.75 * v.y - 0.2 * abs(v.x)),
                     ball(C, 'bun', (0, 0.07, 1.715), (0.05, 0.05, 0.045), hair, segs=14)],
        'hair_side': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, keep=lambda v: v.z > 1.60 - 0.6 * v.y - 0.5 * v.x * (v.y < 0.02)),
                      blob(C, 'quiff', (-0.03, -0.075, 1.705), (0.07, 0.045, 0.028), hair, square=1)],
        'hair_bald': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, keep=lambda v: v.y > -0.03 and 1.525 < v.z < 1.63 + 0.4 * v.y - (0.05 if abs(v.x) < 0.05 else 0))],
        'hair_curly': [ball(C, f'c{i}', (0.085 * math.cos(a) * math.cos(e), 0.012 + 0.09 * math.sin(a) * math.cos(e), 1.63 + 0.075 * math.sin(e)), (0.05, 0.05, 0.048), hair, segs=10)
                       for i, (a, e) in enumerate([(math.radians(d), math.radians(el)) for el, ds in ((10, range(20, 180, 40)), (10, range(200, 360, 53)), (50, range(0, 360, 60)), (88, (0,))) for d in ds])],
        'hair_cap': [blob(C, 'cap', (0, 0.004, 1.60), hr(1.07), accent, square=0, fine=3, keep=lambda v: v.z > 1.625 - 0.35 * v.y),
                     ring(C, 'brim', (0, 0.004, 1.632), 0.111, 0.02, accent)],
    }
    # The brim follows the cap's slope.
    styles['hair_cap'][1].data.transform(Matrix.Translation((0, 0.004, 1.632)) @ Matrix.Rotation(math.radians(-19), 4, 'X') @ Matrix.Scale(1.06, 4, (0, 1, 0)) @ Matrix.Translation((0, -0.004, -1.632)))
    for name, pieces in styles.items():
        out.append(part(name, (0, 0, 1.46), pieces, head))
    opts = {
        'opt_moustache': [blob(C, 'm', (0, -0.108, 1.546), (0.036, 0.012, 0.011), hair, square=1)],
        'opt_beard': [blob(C, 'b', (0, -0.002, 1.582), (0.108, 0.116, 0.13), stubble, square=0, fine=3, keep=lambda v: v.z < 1.565 - 0.2 * max(v.y, -1) - (0.03 if (abs(v.x) < 0.03 and v.y < 0 and v.z > 1.515) else 0) and v.y < 0.05)],
        'opt_glasses': [ring(C, 'g1', (0.038, -0.108, 1.603), 0.024, 0.0028, wire, axis='Y', segs=20), ring(C, 'g2', (-0.038, -0.108, 1.603), 0.024, 0.0028, wire, axis='Y', segs=20),
                        tube(C, 'g3', (-0.014, -0.11, 1.606), (0.014, -0.11, 1.606), 0.0026, wire, segs=6),
                        tube(C, 'g4', (0.062, -0.106, 1.606), (0.103, 0.0, 1.604), 0.0024, wire, segs=6), tube(C, 'g5', (-0.062, -0.106, 1.606), (-0.103, 0.0, 1.604), 0.0024, wire, segs=6)],
        'opt_shades': [blob(C, 's1', (0.038, -0.107, 1.603), (0.028, 0.006, 0.02), eyes, square=1), blob(C, 's2', (-0.038, -0.107, 1.603), (0.028, 0.006, 0.02), eyes, square=1),
                       tube(C, 's3', (-0.014, -0.11, 1.608), (0.014, -0.11, 1.608), 0.003, wire, segs=6),
                       tube(C, 's4', (0.064, -0.105, 1.608), (0.103, 0.0, 1.604), 0.003, wire, segs=6), tube(C, 's5', (-0.064, -0.105, 1.608), (-0.103, 0.0, 1.604), 0.003, wire, segs=6)],
    }
    for name, pieces in opts.items():
        out.append(part(name, (0, 0, 1.46), pieces, head))
    # What is worn over the chest.
    wear = {
        # An apron from the chest to the thighs, tied at the neck and the waist.
        'opt_apron': [blob(C, 'a', (0, -0.112, 1.03), (0.165, 0.014, 0.30), apron, square=2),
                      ring(C, 'a2', (0, -0.02, 1.02), 0.19, 0.008, apron),
                      tube(C, 'a3', (0.10, -0.118, 1.31), (0.05, -0.02, 1.445), 0.007, apron, segs=6), tube(C, 'a4', (-0.10, -0.118, 1.31), (-0.05, -0.02, 1.445), 0.007, apron, segs=6),
                      blob(C, 'a5', (0, -0.128, 0.98), (0.07, 0.006, 0.05), apron, square=2)],
        # A jacket: lapels, a shirt front and a tie.
        'opt_suit': [blob(C, 'shirtfront', (0, -0.107, 1.30), (0.055, 0.012, 0.125), shirt, square=1),
                     blob(C, 'tie', (0, -0.118, 1.27), (0.018, 0.006, 0.12), accent, square=1),
                     blob(C, 'knot', (0, -0.118, 1.405), (0.022, 0.012, 0.02), accent, square=1),
                     blob(C, 'lapel_l', (0.075, -0.113, 1.29), (0.035, 0.008, 0.13), top, square=2), blob(C, 'lapel_r', (-0.075, -0.113, 1.29), (0.035, 0.008, 0.13), top, square=2),
                     ring(C, 'shirtcollar', (0, 0.0, 1.432), 0.057, 0.016, shirt)],
        # A cardigan or open overshirt: two fronts and the shirt between.
        'opt_open': [blob(C, 'in', (0, -0.108, 1.22), (0.05, 0.011, 0.20), shirt, square=1),
                     tube(C, 'o1', (0.052, -0.119, 1.41), (0.052, -0.119, 1.02), 0.008, accent, segs=6), tube(C, 'o2', (-0.052, -0.119, 1.41), (-0.052, -0.119, 1.02), 0.008, accent, segs=6)],
        'opt_bag': [tube(C, 'strap', (0.17, -0.09, 1.40), (-0.16, -0.10, 1.03), 0.012, shoes, segs=6), tube(C, 'strap2', (0.17, 0.09, 1.40), (-0.16, 0.10, 1.03), 0.012, shoes, segs=6),
                    blob(C, 'bag', (-0.2, 0.0, 0.98), (0.04, 0.10, 0.08), shoes, square=2)],
    }
    for name, pieces in wear.items():
        out.append(part(name, (0, 0, 1.0), pieces, torso))

    for s, n in ((1, 'l'), (-1, 'r')):
        x = s * 0.212
        arm = part(f'arm_{n}', (x, 0, 1.385), [limb(C, 'u', x, 0, 1.39, 1.13, 0.052, 0.044, top)], torso)
        fore = part(f'fore_{n}', (x, 0, 1.12), [limb(C, 'f', x, 0, 1.125, 0.89, 0.043, 0.035, sleeve),
                                               blob(C, 'hand', (x, -0.004, 0.835), (0.03, 0.042, 0.056), skin, square=0)], arm)
        lx = s * 0.088
        leg = part(f'leg_{n}', (lx, 0, 0.90), [limb(C, 't', lx, 0, 0.91, 0.50, 0.078, 0.058, bottom)], hips)
        shin = part(f'shin_{n}', (lx, 0, 0.50), [limb(C, 's', lx, 0, 0.505, 0.11, 0.056, 0.043, bottom),
                                               blob(C, 'shoe', (lx, -0.04, 0.047), (0.052, 0.118, 0.047), shoes, square=1)], leg)
        out += [arm, fore, leg, shin]
    out += [hips, torso, head]
    print('[people] tris', sum(len(p.vertices) - 2 for o in out for p in o.data.polygons))

    if arg('--preview'):
        # A pose and three looks side by side would need the game; here: the body as built, front and side.
        sc = bpy.context.scene
        w = bpy.data.worlds.new('W')
        sc.world = w
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.9, 0.85, 0.8, 1)
        w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
        sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
        sun.data.energy = 3
        sun.data.angle = math.radians(20)
        sun.rotation_euler = (math.radians(55), 0, math.radians(35))
        sc.collection.objects.link(sun)
        fl = lib.box(C, 'floor', (-3, -3, -0.02), (3, 3, 0), mat('floor', color=(0.5, 0.42, 0.35), rough=0.7), bevel=0)
        show = (arg('--show', 'hair_short')).split(',')
        for o in out:
            if o.name.startswith(('hair_', 'opt_')) and o.name not in show:
                o.hide_render = True
        cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
        cam.data.lens = 60
        sc.collection.objects.link(cam)
        sc.camera = cam
        lib.setup_cycles(48)
        sc.render.resolution_x, sc.render.resolution_y = 500, 760
        sc.view_settings.view_transform = 'AgX'
        for tag, eye in (('front', (0.9, -3.4, 1.35)), ('head', (0.35, -0.95, 1.62))):
            cam.location = eye
            look = Vector((0, 0, 0.9 if tag == 'front' else 1.57))
            cam.rotation_euler = (look - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = arg('--preview').replace('.png', f'_{tag}.png')
            bpy.ops.render.render(write_still=True)
        return
    lib.export_glb(out, os.path.join(ROOT, 'models', 'person.glb'))
    print('[people] written', os.path.getsize(os.path.join(ROOT, 'models', 'person.glb')) // 1024, 'KB')


main()
