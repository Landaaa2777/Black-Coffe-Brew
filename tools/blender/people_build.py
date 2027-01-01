"""Black Coffee Brew · builds the people of the café: models/person.glb.

  <python with bpy> tools/blender/people_build.py [--preview out.png] [--out person.glb]
  or: blender --background --factory-startup --python tools/blender/people_build.py -- [the same]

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
from mathutils.bvhtree import BVHTree
import lib
from lib import mat

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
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


def ramp(a, b, t):
    """0 at a, 1 at b, soft at both ends."""
    t = min(1.0, max(0.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def cut(bm, keep, inside, thin):
    """Cuts a closed shell along keep(v) = 0 and leaves the side where it is positive. The edges are
    divided exactly on that line, so it runs smooth across the faces, and the rim turns inwards to
    `inside(v)` (a point under the skin): the shell has a thickness and its back is never seen.
    `thin`: how far the edge itself comes down towards the skin (0: not at all)."""
    f = {v: keep(v.co) for v in bm.verts}

    def root(a, b):
        lo, hi = 0.0, 1.0           # from a (kept) to b (cut away)
        for _ in range(24):
            m = (lo + hi) / 2
            if keep(a.co.lerp(b.co, m)) > 0:
                lo = m
            else:
                hi = m
        return lo
    crossed = lambda: [((a, b) if f[a] > 0 else (b, a)) for a, b in (e.verts for e in bm.edges) if f[a] * f[b] < 0]
    # A corner that lies almost on the line is brought to it: no slivers.
    near = {}
    for a, b in crossed():
        t = root(a, b)
        v, d = (a, t) if t < 0.5 else (b, 1 - t)
        if d < 0.22 and d < near.get(v, (1,))[0]:
            near[v] = (d, a.co.lerp(b.co, t))
    for v, (_, co) in near.items():
        v.co = co
        f[v] = 0.0
    on = {}
    for a, b in crossed():
        v = bm.verts.new(a.co.lerp(b.co, root(a, b)))
        on[frozenset((a, b))] = v
    f.update({v: 0.0 for v in on.values()})
    for face in list(bm.faces):
        vs = list(face.verts)
        if all(f[v] >= 0 for v in vs) and any(f[v] > 0 for v in vs):
            continue
        ring = []
        for a, b in zip(vs, vs[1:] + vs[:1]):
            if f[a] >= 0:
                ring.append(a)
            if frozenset((a, b)) in on:
                ring.append(on[frozenset((a, b))])
        bm.faces.remove(face)
        if len(ring) > 2 and any(f[v] > 0 for v in ring):
            bm.faces.new(ring)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    under = {}
    for e in [e for e in bm.edges if len(e.link_faces) == 1]:
        loop = e.link_loops[0]
        a, b = loop.vert, loop.link_loop_next.vert
        for v in (a, b):
            if v not in under:
                under[v] = bm.verts.new(inside(v.co))
        bm.faces.new((b, a, under[a], under[b]))
    for v, w in under.items():
        v.co = v.co.lerp(w.co, thin)


def blob(C, name, centre, radii, material, square=1, keep=None, fine=1, inside=None, thin=0.35):
    """A rounded form: a cube smoothed `square`+1 times (0: nearly a ball; 2: a soft box), sized by `radii`.
    `keep(v)` (positive: stays) cuts it, for hair, caps, shells: see `cut`."""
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
        cut(bm, keep, inside, thin)
    return _obj(C, name, bm, material)


def ball(C, name, centre, radii, material, segs=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs * 2 // 3), radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0] + centre[0], v.co.y * radii[1] + centre[1], v.co.z * radii[2] + centre[2]))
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


def tree(*objs):
    """The surface of some pieces, to lay things on it."""
    vs, fs = [], []
    for o in objs:
        n = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        fs += [[n + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, fs)


def around(centre, u, w, layers, n, taut=60):
    """A line round the body, in the plane of u and w through `centre`. `layers`: (tree, how far off it).
    `taut`: how much it is pulled tight over the hollows."""
    centre, u, w = Vector(centre), Vector(u).normalized(), Vector(w).normalized()
    dirs = [u * math.cos(k * math.pi / 90) + w * math.sin(k * math.pi / 90) for k in range(180)]
    far = []
    for d in dirs:
        hits = [(t.ray_cast(centre + d, -d, 1.0)[0], off) for t, off in layers]
        far.append(max((h - centre).dot(d) + off for h, off in hits if h))
    for _ in range(taut):
        far = [max(r, (far[k - 1] + far[(k + 1) % 180]) / 2) for k, r in enumerate(far)]
    line = [centre + d * r for d, r in zip(dirs, far)]
    # Even steps along it.
    sides = list(zip(line, line[1:] + line[:1]))
    total, out, gone, k = sum((b - a).length for a, b in sides), [], 0.0, 0
    for a, b in sides:
        l = (b - a).length
        while k < n and k * total / n < gone + l:
            out.append(a.lerp(b, (k * total / n - gone) / l))
            k += 1
        gone += l
    return out


def lay(p, t, off):
    """`p`, pushed out of the surface `t` until it is `off` above it."""
    hit, normal, _, _ = t.find_nearest(p)
    h = (p - hit).dot(normal)
    return p + normal * (off - h) if h < off else p.copy()


def loft(C, name, rings, material, closed=False):
    """A skin over rings of points, each with the same number."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    m = len(vs[0])
    for a, b in zip(vs, vs[1:] + (vs[:1] if closed else [])):
        for i in range(m):
            bm.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
    if not closed:
        bm.faces.new(vs[0][::-1])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _obj(C, name, bm, material)


def cord(C, name, pts, r, material, closed=False, segs=6):
    """A round string through `pts`."""
    rings, n = [], len(pts)
    for i, p in enumerate(pts):
        along = (pts[(i + 1) % n] if closed or i < n - 1 else p) - (pts[i - 1] if closed or i else p)
        a = along.cross(Vector((0, 0, 1)) if abs(along.normalized().z) < 0.95 else Vector((0, 1, 0))).normalized()
        b = along.cross(a).normalized()
        rings.append([p + (a * math.cos(q * math.tau / segs) + b * math.sin(q * math.tau / segs)) * r for q in range(segs)])
    return loft(C, name, rings, material, closed)


def strap(C, name, pts, body, width, off, material):
    """A flat belt through `pts`, which goes once round the body and lies on it, `off` high at the least."""
    rings, n, up = [], len(pts), []
    for i, p in enumerate(pts):
        along = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        normal = body.find_nearest(p)[1]
        side = along.cross(normal).normalized() * (width / 2)
        outer = [lay(p + side, body, off), lay(p - side, body, off)]
        inner = []
        for q in outer[::-1]:
            hit, out, _, _ = body.find_nearest(q)
            inner.append(hit + out * 0.001)
        rings.append(outer + inner)
        up += [(normal + side.normalized() * k).normalized() for k in (0.5, -0.5, -1.0, 1.0)]
    o = loft(C, name, rings, material, closed=True)
    # Lit as one softly rounded band: its thin sides do not catch the light by themselves.
    o.data.normals_split_custom_set_from_vertices(up)
    return o


# The chest is an egg: its top is drawn out to the arms. For each height of the egg, how much wider it gets.
SHOULDER = ((1.25, 1.0), (1.30, 1.06), (1.34, 1.26), (1.36, 1.45), (1.38, 1.68), (1.40, 2.02), (1.415, 2.1), (1.426, 1.6), (1.434, 1.4), (1.45, 1.4))


def shoulders(o):
    """Shoulders that slope from the neck and end inside the round heads of the arms (at x = +-0.212, 0.052
    round, about the joint itself): however the arm turns, it stays joined."""
    for v in o.data.vertices:
        z = v.co.z
        if z <= SHOULDER[0][0]:
            continue
        for (a, p), (b, q) in zip(SHOULDER, SHOULDER[1:]):
            if a <= z <= b:
                v.co.x *= p + (q - p) * (z - a) / (b - a)
        v.co.z += 0.016 * ramp(0.09, 0.18, abs(v.co.x)) * ramp(1.34, 1.40, z)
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

    pelvis = [blob(C, 'p', (0, 0, 0.935), (0.168, 0.108, 0.105), bottom, square=1),
              blob(C, 'belt', (0, 0, 1.02), (0.160, 0.104, 0.02), shoes, square=1)]
    chest = shoulders(blob(C, 'chest', (0, 0, 1.215), (0.178, 0.112, 0.225), top, square=1, fine=2))
    body = tree(chest, *pelvis)            # what the straps and strings lie on
    hips = part('hips', (0, 0, 0.92), pelvis)
    torso = part('torso', (0, 0, 1.0), [
        chest,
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
    def under(k=1.0, c=hc, r=None):
        """From a shell round the head (k times the hair's size) to just under the skin."""
        r = r or hr(k)
        return lambda v: Vector(((v.x - c[0]) / r[0] * 0.100, (v.y - c[1]) / r[1] * 0.108, 1.585 + (v.z - c[2]) / r[2] * 0.121))
    styles = {
        'hair_short': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, inside=under(), keep=lambda v: v.z - (1.615 - 0.55 * v.y - 0.25 * abs(v.x)))],
        'hair_long': [blob(C, 'h', hc, hr(1.03), hair, square=0, fine=3, inside=under(1.03), keep=lambda v: v.z - (1.63 - 1.6 * max(v.y + 0.035, -0.02) - 0.3 * abs(v.x) * ramp(0.03, -0.03, v.y))),
                      blob(C, 'h2', (0, 0.06, 1.47), (0.105, 0.06, 0.10), hair, square=1)],
        'hair_bun': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, inside=under(), keep=lambda v: v.z - (1.60 - 0.75 * v.y - 0.2 * abs(v.x))),
                     ball(C, 'bun', (0, 0.07, 1.715), (0.05, 0.05, 0.045), hair, segs=14)],
        'hair_side': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, inside=under(), keep=lambda v: v.z - (1.60 - 0.6 * v.y - 0.33 * v.x * ramp(0.05, -0.02, v.y))),
                      blob(C, 'quiff', (-0.03, -0.075, 1.705), (0.07, 0.045, 0.028), hair, square=1)],
        'hair_bald': [blob(C, 'h', hc, hr(), hair, square=0, fine=3, inside=under(), keep=lambda v: min(v.y + 0.03, v.z - 1.525, 1.63 + 0.4 * v.y - 0.05 * ramp(0.105, 0.02, abs(v.x)) - v.z))],
        'hair_curly': [ball(C, f'c{i}', (0.085 * math.cos(a) * math.cos(e), 0.012 + 0.09 * math.sin(a) * math.cos(e), 1.63 + 0.075 * math.sin(e)), (0.05, 0.05, 0.048), hair, segs=10)
                       for i, (a, e) in enumerate([(math.radians(d), math.radians(el)) for el, ds in ((10, range(20, 180, 40)), (10, range(200, 360, 53)), (50, range(0, 360, 60)), (88, (0,))) for d in ds])],
        'hair_cap': [blob(C, 'cap', (0, 0.004, 1.60), hr(1.07), accent, square=0, fine=3, inside=under(1.07, (0, 0.004, 1.60)), thin=0, keep=lambda v: v.z - (1.625 - 0.35 * v.y)),
                     ring(C, 'brim', (0, 0.004, 1.632), 0.111, 0.02, accent)],
    }
    # The brim follows the cap's slope.
    styles['hair_cap'][1].data.transform(Matrix.Translation((0, 0.004, 1.632)) @ Matrix.Rotation(math.radians(-19), 4, 'X') @ Matrix.Scale(1.06, 4, (0, 1, 0)) @ Matrix.Translation((0, -0.004, -1.632)))
    for name, pieces in styles.items():
        out.append(part(name, (0, 0, 1.46), pieces, head))
    opts = {
        'opt_moustache': [blob(C, 'm', (0, -0.108, 1.546), (0.036, 0.012, 0.011), hair, square=1)],
        'opt_beard': [blob(C, 'b', (0, -0.002, 1.584), (0.1065, 0.116, 0.13), stubble, square=0, fine=3, inside=under(1, (0, -0.002, 1.584), (0.1065, 0.116, 0.13)), thin=0.2,
                           keep=lambda v: min(1.563 - 0.018 * ramp(0.05, 0.018, abs(v.x)) * ramp(0.0, -0.02, v.y) - v.z, 0.05 - 0.07 * ramp(1.50, 1.525, v.z) - v.y))],
        'opt_glasses': [ring(C, 'g1', (0.038, -0.108, 1.603), 0.024, 0.0028, wire, axis='Y', segs=20), ring(C, 'g2', (-0.038, -0.108, 1.603), 0.024, 0.0028, wire, axis='Y', segs=20),
                        tube(C, 'g3', (-0.014, -0.11, 1.606), (0.014, -0.11, 1.606), 0.0026, wire, segs=6),
                        tube(C, 'g4', (0.062, -0.106, 1.606), (0.103, 0.0, 1.604), 0.0024, wire, segs=6), tube(C, 'g5', (-0.062, -0.106, 1.606), (-0.103, 0.0, 1.604), 0.0024, wire, segs=6)],
        'opt_shades': [blob(C, 's1', (0.038, -0.107, 1.603), (0.028, 0.006, 0.02), eyes, square=1), blob(C, 's2', (-0.038, -0.107, 1.603), (0.028, 0.006, 0.02), eyes, square=1),
                       tube(C, 's3', (-0.014, -0.11, 1.608), (0.014, -0.11, 1.608), 0.003, wire, segs=6),
                       tube(C, 's4', (0.064, -0.105, 1.608), (0.103, 0.0, 1.604), 0.003, wire, segs=6), tube(C, 's5', (-0.064, -0.105, 1.608), (-0.103, 0.0, 1.604), 0.003, wire, segs=6)],
    }
    for name, pieces in opts.items():
        out.append(part(name, (0, 0, 1.46), pieces, head))
    # What is worn over the chest. The straps and strings lie on the body, wherever it curves.
    waist = around((0, 0, 1.02), (1, 0, 0), (0, 1, 0), [(body, 0.006)], 28)
    halter = lambda s: [lay(Vector(p), body, 0.004) for p in [(s * 0.084, -0.113, 1.262)] + [(s * (0.09 - 0.035 * t), -0.113 + 0.078 * t, 1.31 + 0.125 * t) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)]]
    wear = {
        # An apron from the chest to the thighs, tied at the neck and the waist.
        'opt_apron': [blob(C, 'a', (0, -0.112, 1.03), (0.165, 0.014, 0.30), apron, square=2),
                      cord(C, 'a2', waist, 0.007, apron, closed=True),
                      cord(C, 'a3', halter(1), 0.007, apron), cord(C, 'a4', halter(-1), 0.007, apron),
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
        'opt_bag': [blob(C, 'bag', (-0.2, 0.0, 0.98), (0.04, 0.10, 0.08), shoes, square=2)],
    }
    # The bag's strap: from the shoulder to the other hip, front and back, over the open shirt when there is one.
    wear['opt_bag'].insert(0, strap(C, 'strap', around((-0.022, 0, 1.24), (0, 1, 0), (0.295, 0, 0.38), [(body, 0.008), (tree(*wear['opt_open']), 0.002)], 40, taut=200), body, 0.028, 0.008, shoes))
    for name, pieces in wear.items():
        out.append(part(name, (0, 0, 1.0), pieces, torso))

    for s, n in ((1, 'l'), (-1, 'r')):
        x = s * 0.212
        arm = part(f'arm_{n}', (x, 0, 1.385), [limb(C, 'u', x, 0, 1.375, 1.13, 0.052, 0.044, top)], torso)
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
    path = os.path.abspath(arg('--out', os.path.join(ROOT, 'models', 'person.glb')))
    lib.export_glb(out, path)
    print('[people] written', path, os.path.getsize(path) // 1024, 'KB')


main()
