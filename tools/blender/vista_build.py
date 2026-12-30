"""Black Coffee Brew · builds the outside: the café on top of the cliff, over the sea.

  <python with bpy> tools/blender/vista_build.py [--preview out.png] [--no-bake] [--lm 2048]

Writes models/vista.glb, models/vista_lightmaps/*.webp and models/vista_lightmaps.json.
The café (tools/blender/cafe_build.py) ends at its terrace, y = -14. From there, towards -Y:
a strip of park, the edge, the cliff down to the coast road, the beach and the sea; the bay
bends out to sea on both sides, with the city on top. A late afternoon, the sun over the water.
Names: `Vista_Sky`, `Vista_Sea`, `Vista_Foam`, `Vista_Glider_*` are drawn unlit by the game.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
import lib
import street
from lib import box, cyl, sphere, quad, empty, mat

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ARGS = sys.argv[1:]
arg = lambda k, d=None: (ARGS[ARGS.index(k) + 1] if k in ARGS and ARGS.index(k) + 1 < len(ARGS) else d)
X0, X1, Y0 = -4.2, 5.2, -10.0          # the room's walls and its glass front
TX0, TX1, TY = X0 - 2.0, X1 + 2.0, -14.0   # the terrace
SEA = -62.4
# The sand. It was laid out 32 m wide, too narrow to be seen from the terrace over the edge of the
# cliff: its dry part, between DRY[0] and DRY[1] of that layout, is stretched so that the water's
# edge is WIDE metres further out. kitchen/fx/coast.js has the same numbers (WIDE, DRY).
WIDE, DRY = 80.0, (92.0, 108.0)
# The park in front of the terrace is a grass bank: from BANK[0] metres out it falls to LIP at the
# edge. Level, it hid the beach from the tables (the eye is 1.65 m up and the sand 60 m down, so
# every centimetre of ground in front hides metres of beach). Only in front of the terrace: beyond
# BANK_X to either side the path and the benches keep their shelf. kitchen/fx/terrace.js lowers the
# flower beds it moves onto the bank.
BANK, LIP, BANK_X = (2.6, 7.0), -2.6, (9.0, 12.0)
BEND = 0.0009                           # how the bay bends out to sea, per metre of x squared
# The headland the rival's plant stands on (kitchen/idle/shore.js): the top of the cliff goes
# HEAD_OUT metres further out to sea, flat, round x = HEAD_X.
HEAD_X, HEAD_FLAT, HEAD_RAMP, HEAD_OUT = 250.0, 78.0, 45.0, 130.0
SX1, SY1 = 7.6, 3.4                     # the far corner of the logistics room (tools/blender/cafe_build.py)


def head(x):
    t = max(0.0, min(1.0, (HEAD_FLAT + HEAD_RAMP - abs(x - HEAD_X)) / HEAD_RAMP))
    return HEAD_OUT * t * t * (3 - 2 * t)


def laid(d):
    """Where on the layout of the beach a place d metres from the terrace's edge is."""
    if d <= DRY[0]:
        return d
    if d < DRY[1] + WIDE:
        return DRY[0] + (d - DRY[0]) * (DRY[1] - DRY[0]) / (DRY[1] - DRY[0] + WIDE)
    return d - WIDE


def bank(x):
    """How much of the bank there is at x: all of it in front of the terrace, none at its sides."""
    t = max(0.0, min(1.0, (BANK_X[1] - abs(x)) / (BANK_X[1] - BANK_X[0])))
    return t * t * (3 - 2 * t)


def height(d, x=1e9):
    """The ground along a line out to sea, d metres from the terrace's edge."""
    if d <= 0:
        return -0.2
    w = bank(x)
    if d < 7:
        level = -0.2 - 0.5 * (d / 7) ** 2
        if d <= BANK[0] or w == 0:
            return level
        top = -0.2 - 0.5 * (BANK[0] / 7) ** 2
        low = top + (LIP - top) * ((d - BANK[0]) / (BANK[1] - BANK[0])) ** 1.2
        return level + (low - level) * w
    lip = -0.7 + (LIP + 0.7) * w
    if d < 52:
        t = (d - 7) / 45
        return lip - (56.0 + lip) * (t ** 0.8 * 0.75 + 0.25 * t * t * (3 - 2 * t))
    if d < 58:
        return -56.0 - 4.0 * (d - 52) / 6
    if d < 84:
        return -60.0
    return -60.0 - (laid(d) - 84) * 0.075


def ground(x, d):
    z = height(d, x)
    y = TY - d - BEND * x * x - (head(x) * min(1.0, d / 1.2) if d > 0 else 0.0)
    if 8 < d < 57:
        # Gullies and ribs down the face.
        w = min(1.0, (d - 8) / 6, (57 - d) / 8)
        n = noise.fractal(Vector((x * 0.045, d * 0.012, 3.1)), 1.0, 2.0, 4)
        y += w * n * 5.0
        z += w * noise.fractal(Vector((x * 0.11, d * 0.09, 7.7)), 1.0, 2.0, 3) * 1.6
    elif d <= 0:
        z += 0.0
    return Vector((x, y, z))


def textures():
    T = {}
    n1, n2, n3 = lib.tile_noise(512, 1, 1.3), lib.tile_noise(512, 2, 0.8), lib.tile_noise(512, 3, 1.8)
    fine = lib.tile_noise(512, 4, 0.3)
    T['grass'] = lib.image('tex_grass', lib.ramp(np.clip(n1 * 0.6 + fine * 0.4, 0, 1), [(0.2, (0.16, 0.27, 0.08)), (0.5, (0.27, 0.40, 0.13)), (0.8, (0.42, 0.50, 0.18))]))
    cliff = lib.ramp(np.clip(n3 * 0.55 + n2 * 0.25 + fine * 0.2, 0, 1), [(0.2, (0.36, 0.30, 0.24)), (0.5, (0.56, 0.48, 0.38)), (0.8, (0.70, 0.63, 0.52))])
    # Scrub holds on here and there.
    scrub = np.clip((lib.tile_noise(512, 9, 2.0) - 0.62) * 6, 0, 1)[..., None]
    cliff = cliff * (1 - scrub) + np.array([0.24, 0.31, 0.14]) * scrub
    T['cliff'] = lib.image('tex_cliff', cliff)
    T['sand'] = lib.image('tex_sand', lib.ramp(np.clip(n2 * 0.5 + fine * 0.5, 0, 1), [(0.2, (0.46, 0.43, 0.38)), (0.5, (0.60, 0.56, 0.49)), (0.8, (0.70, 0.66, 0.58))]))
    T['asphalt'] = lib.image('tex_asphalt', lib.ramp(np.clip(fine * 0.7 + n1 * 0.3, 0, 1), [(0.2, (0.13, 0.13, 0.14)), (0.8, (0.24, 0.24, 0.25))]))
    T['stone'] = lib.image('tex_stone', lib.ramp(np.clip(n1 * 0.5 + fine * 0.5, 0, 1), [(0.2, (0.52, 0.47, 0.40)), (0.8, (0.70, 0.65, 0.57))]))
    T['hedge'] = lib.image('tex_hedge', lib.ramp(np.clip(fine * 0.75 + n2 * 0.25, 0, 1), [(0.25, (0.05, 0.13, 0.04)), (0.55, (0.13, 0.26, 0.07)), (0.8, (0.26, 0.40, 0.12))]))
    T['sea'] = lib.image('tex_sea', lib.ramp(np.clip(n1 * 0.55 + n2 * 0.45, 0, 1), [(0.25, (0.16, 0.33, 0.38)), (0.5, (0.24, 0.43, 0.47)), (0.72, (0.36, 0.55, 0.57)), (0.9, (0.75, 0.78, 0.72))]))
    # Foam: white, clear at both edges, torn along its length.
    v = np.linspace(0, 1, 128)[:, None]
    a = np.clip(np.sin(v * np.pi) ** 1.5 * (lib.tile_noise(512, 12, 1.0)[:128] * 1.6 - 0.15), 0, 1)
    T['foam'] = lib.image('tex_foam', np.concatenate([np.ones((128, 512, 3), np.float32) * 0.96, a[..., None]], axis=2))
    # The fronts of the city's buildings, three kinds of them.
    for k, kind in enumerate(('glass', 'concrete', 'homes')):
        T[f'tower{k}'] = lib.image(f'tex_tower{k}', front(kind, 5 + k))
    # The sky: haze low, blue high, the sun's glow where the sun is.
    hgt, wid = 512, 1024
    el = (np.linspace(1, 0, hgt)[:, None] - 0.5) * np.pi
    az = (np.linspace(0, 1, wid)[None, :] - 0.5) * 2 * np.pi
    sun_dir = -(Matrix.Rotation(lib.SUN[2], 3, 'Z') @ Matrix.Rotation(lib.SUN[0], 3, 'X') @ Vector((0, 0, -1)))
    d = np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el) * np.ones_like(az)], axis=2)
    cosang = np.clip(d @ np.array(sun_dir), -1, 1)
    up = np.clip(d[..., 2], 0, 1)
    sky = lib.ramp(up ** 0.55, [(0.0, (0.93, 0.80, 0.66)), (0.18, (0.80, 0.80, 0.80)), (0.5, (0.50, 0.66, 0.84)), (1.0, (0.27, 0.45, 0.72))])
    glow = (np.clip(cosang, 0, 1) ** 24)[..., None] * np.array([1.0, 0.72, 0.42]) * 0.7 + (np.clip(cosang, 0, 1) ** 900)[..., None] * 1.2
    sky = np.clip(sky + glow, 0, 1)
    below = (d[..., 2] < 0)[..., None]
    sky = np.where(below, np.array([0.70, 0.72, 0.70], np.float32) * (1 - np.clip(-d[..., 2:3] * 3, 0, 1)) + np.array([0.30, 0.47, 0.50], np.float32) * np.clip(-d[..., 2:3] * 3, 0, 1), sky)
    T['sky'] = lib.image('tex_sky', sky.astype(np.float32))
    T['sun_dir'] = sun_dir
    return T


# One picture of a building's front: BAYS windows across by FLOORS up, each CELL pixels, and what a
# bay and a floor measure. building() puts whole ones on each face.
BAYS, FLOORS, CELL = 8, 8, 128
BAY_M, FLOOR_M = 3.0, 3.2


def front(kind, seed):
    """The front of a building: a curtain of glass, concrete with windows let into it, or flats with balconies."""
    rng = np.random.default_rng(seed)
    n = CELL * BAYS
    big, fine = lib.tile_noise(n, seed, 1.5), lib.tile_noise(n, seed + 40, 0.5)
    wall = np.array({'glass': (0.17, 0.19, 0.22), 'concrete': (0.70, 0.68, 0.64), 'homes': (0.80, 0.71, 0.60)}[kind], np.float32)
    img = np.ones((n, n, 3), np.float32) * wall * (0.88 + 0.18 * big[..., None]) * (0.95 + 0.10 * fine[..., None])
    down = np.linspace(0, 1, CELL, dtype=np.float32)[:, None, None]          # 0 at the top of a cell, 1 at its foot

    def pane(cell, sky, y0, y1, x0, x1, lit, blind):
        g = np.linspace(0, 1, y1 - y0, dtype=np.float32)[:, None, None]
        if lit:
            glass = np.array((0.98, 0.84, 0.56), np.float32) * (0.72 + 0.28 * (1 - g)) * rng.uniform(0.7, 1.0) * np.ones((1, x1 - x0, 1), np.float32)
        else:
            # The sky in it: pale at the top, the street's dark at the foot, clouds across the whole front.
            glass = (np.array((0.60, 0.72, 0.84), np.float32) * (1 - g ** 0.8) + np.array((0.15, 0.21, 0.28), np.float32) * g ** 0.8) * (0.78 + 0.44 * sky[y0:y1, x0:x1, None]) * rng.uniform(0.82, 1.08)
        cell[y0:y1, x0:x1] = glass
        if blind > 0:
            rows = int((y1 - y0) * blind)
            slat = 1.0 - 0.10 * ((np.arange(rows) % 4) == 0)[:, None, None]
            cell[y0:y0 + rows, x0:x1] = np.array((0.84, 0.82, 0.76), np.float32) * slat * (0.9 if not lit else 1.0)

    for r in range(FLOORS):
        for c in range(BAYS):
            cell = img[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]
            sky = big[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]
            lit = rng.random() < {'glass': 0.07, 'concrete': 0.09, 'homes': 0.11}[kind]
            blind = rng.uniform(0.15, 0.85) if rng.random() < 0.32 else 0.0
            ground = cell.copy()
            if kind == 'glass':
                pane(cell, sky, 3, 90, 3, 125, lit, blind)
                cell[93:125, 3:125] = np.array((0.19, 0.26, 0.32), np.float32) * (0.85 + 0.3 * sky[93:125, 3:125, None])      # the band that hides each floor
                cell[90:93, 3:125] *= 0.8
            elif kind == 'concrete':
                cell[0:2] = ground[0:2] * 0.88                                           # the joint between two floors
                cell[17:95, 17:111] = (0.14, 0.15, 0.17)                                 # the frame
                pane(cell, sky, 20, 92, 20, 108, lit, blind)
                cell[20:92, 63:66] = (0.14, 0.15, 0.17)
                cell[95:101, 13:115] = np.clip(ground[95:101, 13:115] * 1.14, 0, 1)      # the sill, its shadow, and where the rain runs off its ends
                cell[101:105, 13:115] = ground[101:105, 13:115] * 0.74
                for x in (13, 111):
                    cell[105:128, x:x + 4] = ground[105:128, x:x + 4] * (0.86 + 0.12 * down[105:128])
                if rng.random() < 0.18:                                                 # an air conditioner under the window
                    cell[106:123, 40:78] = (0.80, 0.80, 0.78)
                    cell[108:121:3, 43:75] = (0.45, 0.46, 0.47)
                    cell[123:126, 40:78] = ground[123:126, 40:78] * 0.7
            else:
                cell[0:2] = ground[0:2] * 0.9
                cell[11:103, 23:105] = (0.92, 0.91, 0.88)                                # a white frame, floor to head
                pane(cell, sky, 14, 100, 26, 102, lit, 0.0)
                cell[14:100, 63:65] = (0.92, 0.91, 0.88)
                if rng.random() < 0.55:                                                 # curtains drawn part of the way
                    cloth = np.array([(0.93, 0.90, 0.82), (0.86, 0.80, 0.70), (0.78, 0.84, 0.88), (0.90, 0.78, 0.70)][int(rng.integers(0, 4))], np.float32)
                    for x0, x1 in ((26, 26 + int(rng.integers(8, 30))), (102 - int(rng.integers(8, 30)), 102)):
                        folds = 1.0 - 0.12 * ((np.arange(x1 - x0) % 5) == 0)[None, :, None]
                        cell[14:100, x0:x1] = cloth * folds * (1.0 if lit else 0.86)
                if c % 2 == 0:                                                          # a balcony: its slab, the dark under it, its rail
                    cell[100:108, 5:123] = (0.88, 0.86, 0.82)
                    cell[108:114, 5:123] = ground[108:114, 5:123] * 0.68
                    cell[64:100, 7:121:6] = (0.18, 0.18, 0.20)
                    cell[64:67, 5:123] = (0.18, 0.18, 0.20)
                else:
                    cell[103:107, 19:109] = np.clip(ground[103:107, 19:109] * 1.12, 0, 1)
                    cell[107:110, 19:109] = ground[107:110, 19:109] * 0.76
                    if rng.random() < 0.25:
                        cell[110:124, 44:76] = (0.80, 0.80, 0.78)
                        cell[112:122:3, 47:73] = (0.45, 0.46, 0.47)
    return np.clip(img, 0, 1)


def building(C, name, x, y, w, dp, h, deg, wall, roof, rng):
    """A block of the city: whole bays and floors on each of its fronts, a parapet, and what stands on the roof."""
    o = box(C, name, (x - w / 2, y - dp / 2, -0.3), (x + w / 2, y + dp / 2, h), wall, bevel=0, rot_z=deg)
    me = o.data
    uv = me.uv_layers[0].data
    floors = max(1, round((h + 0.3) / FLOOR_M))
    for p in me.polygons:
        n = p.normal
        if abs(n.z) > 0.5:
            for li in p.loop_indices:                                  # under the parapet, or in the ground: a spot of plain wall
                uv[li].uv = (0.5 / (BAYS * CELL), 0.5 / (FLOORS * CELL))
            continue
        along = Vector((-n.y, n.x, 0)).normalized()
        co = [me.vertices[me.loops[li].vertex_index].co for li in p.loop_indices]
        s = [v.dot(along) for v in co]
        s0, wide = min(s), max(s) - min(s)
        bays = max(1, round(wide / BAY_M))
        b0, f0 = int(rng.integers(0, BAYS)), int(rng.integers(0, FLOORS))
        for li, v, si in zip(p.loop_indices, co, s):
            uv[li].uv = ((b0 + (si - s0) / wide * bays) / BAYS, (f0 + (v.z + 0.3) / (h + 0.3) * floors) / FLOORS)
    out = [o, box(C, f'{name}_crown', (x - w / 2 - 0.25, y - dp / 2 - 0.25, h - 0.05), (x + w / 2 + 0.25, y + dp / 2 + 0.25, h + 0.9), roof, bevel=0, rot_z=deg, pivot=(x, y, 0))]
    a = math.radians(deg)
    for j in range(int(rng.integers(1, 4))):                           # the lift's head, tanks, the air plant
        bw, bd, bh = 2.5 + rng.random() * 4, 2.5 + rng.random() * 3, 1.8 + rng.random() * 2.6
        ox, oy = (rng.random() - 0.5) * (w - bw - 2), (rng.random() - 0.5) * (dp - bd - 2)
        px, py = x + ox * math.cos(a) - oy * math.sin(a), y + ox * math.sin(a) + oy * math.cos(a)
        out.append(box(C, f'{name}_roof{j}', (px - bw / 2, py - bd / 2, h + 0.9), (px + bw / 2, py + bd / 2, h + 0.9 + bh), roof, bevel=0, rot_z=deg))
    return out


def terrain(C, mats):
    xs = sorted(set([float(x) for x in range(-48, 49, 3)] + [s * v for s in (-1, 1) for v in (56, 66, 78, 92, 110, 135, 165, 200, 245, 300, 370, 460, 580, 720)]
                    + [124.0, 130, 137, 145, 152, 160, 168, 175, 190, 210, 230, 250, 270, 290, 310, 325, 332, 340, 348, 355, 362, 380]))
    ds = [-420, -180, -70, -28, -10, 0, 1.2, BANK[0], 3.3, 4, 4.8, 5.5, 6.3, 7, 8, 9.5, 11.5, 14, 17, 20, 23.5, 27, 31, 35, 39, 43, 47, 50, 52, 55, 58, 59, 64, 70.5, 71.5, 77, 83, 84, DRY[0]] + [DRY[0] + (DRY[1] + WIDE - DRY[0]) * k / 5 for k in range(1, 6)] + [DRY[1] + WIDE + v for v in (12, 27, 52)]
    parts = {}
    for i in range(len(xs) - 1):
        for jn in range(len(ds) - 1):
            xm, dm = (xs[i] + xs[i + 1]) / 2, (ds[jn] + ds[jn + 1]) / 2
            kind = 'grass' if dm < 8 and dm > -30 else 'city' if dm <= -30 else 'cliff' if dm < 58 else 'asphalt' if dm < 84 else 'sand'
            if kind == 'asphalt' and (dm < 59 or 70.5 < dm < 71.5 or dm > 83):
                kind = 'kerb'
            near = abs(xm) < 50 and -30 < dm < 58
            parts.setdefault((kind, near), []).append([ground(xs[a], ds[b]) for a, b in ((i, jn), (i + 1, jn), (i + 1, jn + 1), (i, jn + 1))])
    out = {'near': [], 'far': []}
    for (kind, near), faces in parts.items():
        bm = bmesh.new()
        seen = {}
        for f in faces:
            vs = []
            for c in f:
                key = (round(c.x, 3), round(c.y, 3), round(c.z, 3))
                if key not in seen:
                    seen[key] = bm.verts.new(c)
                vs.append(seen[key])
            try:
                bm.faces.new(vs)
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if kind == 'cliff':
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
            for v in bm.verts:
                v.co.y += noise.noise(v.co * 0.4) * 0.5
        me = bpy.data.meshes.new('t')
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f'Vista_Ground_{kind}_{"near" if near else "far"}', me)
        C.objects.link(o)
        m = mats[kind]('Terrace' if near else 'Vista')
        for p in me.polygons:
            p.use_smooth = True
        if me.polygons and sum(p.normal.z for p in me.polygons) < 0:
            me.flip_normals()
        lib.box_uv(o, lib.UV_PER_M.get(lib.base_of(m.name), 0.2))
        me.materials.append(m)
        out['near' if near else 'far'].append(o)
    return out


def palm(C, name, x, y, z, h, lean, trunk, leaf, seed):
    out = []
    rng = np.random.default_rng(seed)
    top = None
    bm = bmesh.new()
    prev = None
    for k in range(15):
        t = k / 14
        c = Vector((x + lean * t * t * h * 0.22, y, z + h * t))
        r = (0.24 - 0.11 * t) * (1.0 + 0.07 * (k % 2)) + (0.12 * (1 - t * 6) if t < 1 / 6 else 0)
        ring = [bm.verts.new(c + Vector((math.cos(q / 10 * 2 * math.pi) * r, math.sin(q / 10 * 2 * math.pi) * r, 0))) for q in range(10)]
        if prev:
            for q in range(10):
                bm.faces.new([prev[q], prev[(q + 1) % 10], ring[(q + 1) % 10], ring[q]])
        prev = ring
        top = c
    me = bpy.data.meshes.new('trunk')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(f'{name}_trunk', me)
    C.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    lib.box_uv(o, 0.6)
    me.materials.append(trunk)
    out.append(o)
    n = 13
    for k in range(n):
        a = k / n * 2 * math.pi + rng.random() * 0.3
        droop = 0.5 + rng.random() * 0.5
        length = 2.6 + rng.random() * 0.8
        bm = bmesh.new()
        prev = None
        for s in range(8):
            t = s / 7
            out_r = length * t
            zz = math.sin(t * math.pi * 0.55) * 0.9 - droop * t * t * 2.0
            wdt = 0.34 * math.sin(min(1, t * 1.15 + 0.08) * math.pi) + 0.02
            c = top + Vector((math.cos(a) * out_r, math.sin(a) * out_r, zz))
            side = Vector((-math.sin(a), math.cos(a), 0)) * wdt
            row = [bm.verts.new(c - side - Vector((0, 0, wdt * 0.45))), bm.verts.new(c), bm.verts.new(c + side - Vector((0, 0, wdt * 0.45)))]
            if prev:
                bm.faces.new([prev[0], prev[1], row[1], row[0]])
                bm.faces.new([prev[1], prev[2], row[2], row[1]])
            prev = row
        me = bpy.data.meshes.new('leaf')
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f'{name}_leaf{k}', me)
        C.objects.link(o)
        for p in me.polygons:
            p.use_smooth = True
        lib.box_uv(o, 0.5)
        me.materials.append(leaf)
        out.append(o)
    out.append(sphere(C, f'{name}_heart', top, 0.3, trunk, scale=(1, 1, 0.8), segs=10, uv=0.6))
    return out


def main():
    lib.reset()
    C = bpy.data.collections.new('Vista')
    bpy.context.scene.collection.children.link(C)
    S = bpy.data.collections.new('VistaLoose')
    bpy.context.scene.collection.children.link(S)
    N = bpy.data.collections.new('VistaNodes')
    bpy.context.scene.collection.children.link(N)
    T = textures()
    A = 'Terrace'
    tex = lambda base, key, per_m, rough=0.9: (lambda atlas: mat(base, atlas, image=T[key], rough=rough, per_m=per_m))
    mats = {'grass': tex('VistaGrass', 'grass', 0.35), 'cliff': tex('VistaCliff', 'cliff', 0.09), 'sand': tex('VistaSand', 'sand', 0.12),
            'asphalt': tex('VistaAsphalt', 'asphalt', 0.3), 'city': tex('VistaCity', 'stone', 0.05),
            'kerb': (lambda atlas: mat('VistaKerb', atlas, color=(0.62, 0.60, 0.56), rough=0.8))}
    land = terrain(C, mats)
    near, far = land['near'], land['far']
    N_ = lambda o: (near.append(o), o)[1]
    F_ = lambda o: (far.append(o), o)[1]

    plaster = mat('VistaPlaster', A, color=(0.86, 0.80, 0.70), rough=0.8)
    walnut = mat('VistaWalnut', A, color=(0.13, 0.07, 0.04), rough=0.4)
    steel = mat('VistaSteel', A, color=(0.55, 0.56, 0.57), rough=0.35, metal=1.0)
    brass = mat('VistaBrass', A, color=(0.83, 0.62, 0.28), rough=0.3, metal=1.0)
    hedge = mat('VistaHedge', A, image=T['hedge'], rough=0.95, per_m=0.8)
    leaf = mat('VistaPalmLeaf', A, color=(0.13, 0.25, 0.07), rough=0.7)
    trunk = mat('VistaPalmTrunk', A, color=(0.30, 0.24, 0.18), rough=0.95)
    stone = mat('VistaStone', A, image=T['stone'], rough=0.85, per_m=0.5)
    canvas = mat('VistaCanvas', A, color=(0.80, 0.74, 0.62), rough=0.9)
    red = mat('VistaAwning', A, color=(0.42, 0.10, 0.07), rough=0.9)
    flower = [mat('VistaFlowerRed', A, color=(0.75, 0.08, 0.06), rough=0.8), mat('VistaFlowerYellow', A, color=(0.90, 0.62, 0.08), rough=0.8)]
    glass = mat('CafeGlass', color=(0.9, 0.95, 0.96), rough=0.05, alpha=0.18)
    globe = mat('VistaLampGlobe', color=(1, 0.95, 0.85), rough=0.4, emission=(1.0, 0.85, 0.6), strength=2.5)
    dark = mat('VistaIron', A, color=(0.03, 0.035, 0.04), rough=0.5)
    cols = []

    # ---- The building, seen from outside -----------------------------------------
    N_(box(C, 'Vista_Roof', (X0 - 0.45, Y0 - 1.5, 3.25), (X1 + 0.45, -1.9, 3.42), plaster, bevel=0.02))
    N_(box(C, 'Vista_Roof_Fascia', (X0 - 0.47, Y0 - 1.52, 3.12), (X1 + 0.47, Y0 - 1.44, 3.27), walnut, bevel=0.01))
    # The kitchen's outer walls. Its window (x -2.7, y -0.4..1.6, z 0.9..2.5 in models/kitchen.glb) is a real
    # opening: it looks west, at the path to the gate and the street.
    KW = (-0.4, 1.6, 0.9, 2.5)
    for k, (lo, hi) in enumerate([((-2.95, -1.85, -0.2), (-2.78, KW[0], 3.25)), ((-2.95, 2.2, -0.2), (2.5, 2.35, 3.25)),
                                  ((X0 - 0.15, -1.88, -0.2), (-2.78, -1.84, 3.25)), ((-2.95, KW[1], -0.2), (-2.78, 2.35, 3.25)),
                                  ((-2.95, KW[0], -0.2), (-2.78, KW[1], KW[2])), ((-2.95, KW[0], KW[3]), (-2.78, KW[1], 3.25))]):
        N_(box(C, f'Vista_Shell_{k}', lo, hi, plaster, bevel=0))
    sill = mat('StreetSill', A, color=(0.13, 0.07, 0.04), rough=0.4)
    for k, (lo, hi) in enumerate([((-3.0, KW[0] - 0.06, KW[2] - 0.06), (-2.7, KW[1] + 0.06, KW[2])), ((-2.99, KW[0] - 0.06, KW[3]), (-2.7, KW[1] + 0.06, KW[3] + 0.06)),
                                  ((-2.99, KW[0] - 0.06, KW[2]), (-2.7, KW[0], KW[3])), ((-2.99, KW[1], KW[2]), (-2.7, KW[1] + 0.06, KW[3])),
                                  ((-2.86, (KW[0] + KW[1]) / 2 - 0.02, KW[2]), (-2.82, (KW[0] + KW[1]) / 2 + 0.02, KW[3]))]):
        N_(box(C, f'Vista_KitchenWindow_{k}', lo, hi, sill, bevel=0.004))
    quad(S, 'Vista_KitchenWindow_glass', [(-2.84, KW[1], KW[2]), (-2.84, KW[0], KW[2]), (-2.84, KW[0], KW[3]), (-2.84, KW[1], KW[3])], glass)
    # The roof over the kitchen and the logistics room: seen from the lookout upstairs. Gravel, a
    # parapet, what a kitchen leaves on its roof.
    gravel = mat('StreetRoofing', A, color=(0.33, 0.31, 0.29), rough=0.95)
    coping = mat('StreetCoping', A, color=(0.80, 0.74, 0.64), rough=0.85)
    unit = mat('StreetRoofUnit', A, color=(0.70, 0.71, 0.70), rough=0.5)
    R0 = (-2.95, -1.9, 2.62, 2.35)            # over the kitchen
    R1 = (2.62, -2.0, SX1 + 0.15, SY1 + 0.15) # over the logistics room
    for k, (xa, ya, xb, yb) in enumerate((R0, R1)):
        N_(box(C, f'Vista_BackRoof_{k}', (xa, ya, 3.25), (xb, yb, 3.37), gravel, bevel=0))
    for k, (lo, hi) in enumerate([((R0[0], R0[3] - 0.14, 3.37), (R1[0], R0[3], 3.62)), ((R0[0], R0[1], 3.37), (R0[0] + 0.14, R0[3], 3.62)),
                                  ((R1[0], R1[3] - 0.14, 3.37), (R1[2], R1[3], 3.62)), ((R1[2] - 0.14, R1[1], 3.37), (R1[2], R1[3], 3.62)),
                                  ((X1 + 0.3, R1[1], 3.37), (R1[2], R1[1] + 0.14, 3.62)), ((R1[0], R0[3], 3.37), (R1[0] + 0.14, R1[3], 3.62))]):
        N_(box(C, f'Vista_BackRoof_coping{k}', lo, hi, coping, bevel=0.01))
    N_(box(C, 'Vista_BackRoof_unit', (-1.6, 0.2, 3.37), (-0.5, 1.1, 4.0), unit, bevel=0.02))
    N_(box(C, 'Vista_BackRoof_unit_grille', (-1.5, 0.17, 3.47), (-0.6, 0.2, 3.9), dark, bevel=0))
    N_(box(C, 'Vista_BackRoof_hatch', (4.2, 1.2, 3.37), (5.1, 2.1, 3.52), unit, bevel=0.01))
    for k, (x, y, r, hh) in enumerate([(0.9, 1.3, 0.16, 0.9), (1.5, 1.3, 0.11, 0.6), (6.3, 2.4, 0.13, 0.7)]):
        N_(cyl(C, f'Vista_BackRoof_vent{k}', (x, y, 3.37), r, hh, unit, bevel=0, segs=14))
        N_(cyl(C, f'Vista_BackRoof_vent{k}_cap', (x, y, 3.37 + hh), r * 1.5, 0.05, dark, bevel=0, segs=14))
    N_(cyl(C, 'Vista_BackRoof_tank', (6.4, 0.2, 3.5), 0.62, 1.25, mat('StreetTank', A, color=(0.05, 0.05, 0.06), rough=0.6), bevel=0.03, segs=24))
    for k, (dx, dy) in enumerate([(-0.4, -0.4), (0.4, -0.4), (-0.4, 0.4), (0.4, 0.4)]):
        N_(box(C, f'Vista_BackRoof_tank_leg{k}', (6.4 + dx - 0.04, 0.2 + dy - 0.04, 3.37), (6.4 + dx + 0.04, 0.2 + dy + 0.04, 3.5), dark, bevel=0))
    # The sign over the doors.
    N_(box(C, 'Vista_Sign_Board', (-1.9, Y0 - 1.5, 3.42), (4.1, Y0 - 1.42, 4.06), walnut, bevel=0.012))
    for k, x in enumerate([-1.6, 1.1, 3.8]):
        N_(box(C, f'Vista_Sign_Stay_{k}', (x - 0.02, Y0 - 1.42, 3.42), (x + 0.02, Y0 - 0.9, 3.46), dark, bevel=0))
    cu = bpy.data.curves.new('sign', 'FONT')
    cu.body = 'BLACK COFFE BREW'
    cu.size = 0.36
    cu.extrude = 0.012
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.space_character = 1.12
    to = bpy.data.objects.new('Vista_Sign_Text', cu)
    C.objects.link(to)
    to.location = (1.1, Y0 - 1.51, 3.74)
    to.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.objects.active = to
    for x in bpy.context.selected_objects:
        x.select_set(False)
    to.select_set(True)
    bpy.ops.object.convert(target='MESH')
    to = bpy.context.active_object
    to.data.transform(to.matrix_world)
    to.matrix_world = Matrix.Identity(4)
    lib.box_uv(to, 1.0)
    to.data.materials.clear()
    to.data.materials.append(brass)
    N_(to)
    # The awning: striped canvas on iron arms.
    for k in range(12):
        xa = X0 + 0.1 + k * (X1 - X0 - 0.2) / 12
        xb = xa + (X1 - X0 - 0.2) / 12
        m = canvas if k % 2 else red
        N_(quad(C, f'Vista_Awning_{k}', [(xa, Y0 - 0.2, 2.74), (xb, Y0 - 0.2, 2.74), (xb, Y0 - 1.9, 2.3), (xa, Y0 - 1.9, 2.3)], m, uv=1.0))
        N_(quad(C, f'Vista_Awning_{k}_drop', [(xa, Y0 - 1.9, 2.3), (xb, Y0 - 1.9, 2.3), (xb, Y0 - 1.9, 2.12), (xa, Y0 - 1.9, 2.12)], m, uv=1.0))
    for k, x in enumerate([X0 + 0.1, -1.2, 3.4, X1 - 0.1]):
        N_(cyl(C, f'Vista_Awning_Arm_{k}', (x, Y0 - 0.2, 2.72), 0.014, 1.76, dark, axis='Y', bevel=0, segs=8)).data.transform(Matrix.Translation((x, Y0 - 0.2, 2.72)) @ Matrix.Rotation(math.radians(180 - 14.5), 4, 'X') @ Matrix.Translation((-x, -Y0 + 0.2, -2.72)))

    # ---- The terrace's edge: glass and a rail, hedges at the sides -----------------
    def rail(tag, a, b):
        a, b = Vector(a), Vector(b)
        n = max(1, round((b - a).length / 1.6))
        along = (b - a).normalized()
        deg = math.degrees(math.atan2(along.y, along.x))
        for k in range(n + 1):
            p = a + (b - a) * k / n
            N_(box(C, f'Vista_Rail_{tag}_post{k}', (p.x - 0.02, p.y - 0.025, -0.02), (p.x + 0.02, p.y + 0.025, 1.08), steel, bevel=0.004))
            if k < n:
                q = a + (b - a) * (k + 1) / n
                pa, pb = p + along * 0.04, q - along * 0.04
                quad(S, f'Vista_Rail_{tag}_glass{k}', [(pa.x, pa.y, 0.08), (pb.x, pb.y, 0.08), (pb.x, pb.y, 1.0), (pa.x, pa.y, 1.0)], glass)
        mid = (a + b) / 2
        L = (b - a).length
        N_(box(C, f'Vista_Rail_{tag}_top', (mid.x - L / 2 - 0.03, mid.y - 0.035, 1.08), (mid.x + L / 2 + 0.03, mid.y + 0.035, 1.12), walnut, bevel=0.01, rot_z=deg))
    rail('front', (TX0 + 0.05, TY + 0.05, 0), (TX1 - 0.05, TY + 0.05, 0))
    rail('left', (TX0 + 0.05, TY + 0.05, 0), (TX0 + 0.05, Y0 - 0.05, 0))
    rail('right', (TX1 - 0.05, TY + 0.05, 0), (TX1 - 0.05, Y0 - 0.05, 0))
    for k, (lo, hi) in enumerate([((TX0 - 0.75, TY - 0.1, -0.2), (TX0 - 0.1, Y0 + 0.6, 0.55)), ((TX1 + 0.1, TY - 0.1, -0.2), (TX1 + 0.75, Y0 + 0.6, 0.55)),
                                  ((TX0 - 0.1, Y0 + 0.02, -0.2), (X0 - 0.2, Y0 + 0.6, 0.55)), ((X1 + 0.2, Y0 + 0.02, -0.2), (TX1 + 0.1, Y0 + 0.6, 0.55))]):
        N_(box(C, f'Vista_Planter_{k}', lo, hi, plaster, bevel=0.015))
        h = box(C, f'Vista_Hedge_{k}', (lo[0] + 0.04, lo[1] + 0.04, 0.5), (hi[0] - 0.04, hi[1] - 0.04, 2.25), hedge, bevel=0.12)
        N_(h)
    # Tables under parasols.
    for k, (x, y) in enumerate([(-4.3, -12.3), (-1.6, -12.6), (4.0, -12.6), (6.0, -11.2)]):
        N_(cyl(C, f'Vista_Table_{k}_base', (x, y, -0.02), 0.22, 0.03, dark, bevel=0.006))
        N_(cyl(C, f'Vista_Table_{k}_stem', (x, y, 0), 0.03, 0.7, dark, bevel=0))
        N_(cyl(C, f'Vista_Table_{k}_top', (x, y, 0.70), 0.40, 0.035, walnut, bevel=0.008, segs=40))
        N_(cyl(C, f'Vista_Parasol_{k}_pole', (x + 0.02, y, 0.73), 0.018, 1.7, walnut, bevel=0, segs=10))
        N_(cyl(C, f'Vista_Parasol_{k}_shade', (x + 0.02, y, 2.15), 1.25, 0.42, canvas, top_radius=0.03, bevel=0, segs=8, uv=0.7))
        for n, a in enumerate([35, 215]):
            cx, cy = x + math.cos(math.radians(a)) * 0.68, y + math.sin(math.radians(a)) * 0.68
            N_(cyl(C, f'Vista_Table_{k}_seat{n}', (cx, cy, 0.42), 0.19, 0.04, walnut, bevel=0.01, segs=24))
            for q in range(4):
                qa = math.radians(45 + q * 90)
                N_(cyl(C, f'Vista_Table_{k}_seat{n}_leg{q}', (cx + math.cos(qa) * 0.14, cy + math.sin(qa) * 0.14, -0.02), 0.014, 0.45, dark, bevel=0, segs=8))
        cols.append((f'col_terrace_{k}', (x - 0.75, y - 0.75, 0), (x + 0.75, y + 0.75, 1.0)))

    # ---- The park between the terrace and the edge ---------------------------------
    for k, (x, d, h, lean) in enumerate([(-9.5, 3.5, 8.5, 1.0), (-3.0, 5.2, 10.0, -0.6), (4.5, 4.4, 9.0, 0.8), (10.5, 3.2, 8.0, -1.0), (-17, 2.0, 9.5, 0.5), (18, 4.8, 10.5, 0.4), (-27, 4.0, 8.5, -0.8), (30, 3.0, 9.0, 1.0)]):
        g = ground(x, d)
        for o in palm(C, f'Vista_Palm_{k}', g.x, g.y, g.z - 0.1, h, lean, trunk, leaf, 20 + k):
            N_(o)
    # The path along the edge, its lamps and benches, and the fence nobody climbs.
    for k in range(-12, 12):
        xa, xb = k * 4.0, k * 4.0 + 4.0
        a, b = ground(xa, 6.3), ground(xb, 6.3)
        deg = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
        mid = (a + b) / 2
        N_(box(C, f'Vista_Fence_{k}_post', (a.x - 0.04, a.y - 0.04, a.z - 0.1), (a.x + 0.04, a.y + 0.04, a.z + 1.0), dark, bevel=0.005))
        for r, zz in enumerate([0.5, 0.95]):
            N_(box(C, f'Vista_Fence_{k}_rail{r}', (mid.x - 2.02, mid.y - 0.02, mid.z + zz - 0.02), (mid.x + 2.02, mid.y + 0.02, mid.z + zz + 0.02), dark, bevel=0, rot_z=deg))
        if abs(xa + 2) > TX1 + 1.5 and bank(xa) == 0 and bank(xb) == 0:      # no path across the bank
            p0, p1 = ground(xa, 3.0), ground(xb, 3.0)
            m2 = (p0 + p1) / 2
            N_(box(C, f'Vista_Path_{k}', (m2.x - 2.02, m2.y - 0.9, m2.z - 0.05), (m2.x + 2.02, m2.y + 0.9, m2.z + 0.03), stone, bevel=0, rot_z=math.degrees(math.atan2(p1.y - p0.y, p1.x - p0.x))))
    for k, x in enumerate([-21, -11.5, 12.5, 22, -33, 34]):
        g = ground(x, 1.7)
        N_(cyl(C, f'Vista_Lamp_{k}_post', (g.x, g.y, g.z - 0.1), 0.05, 3.6, dark, top_radius=0.035, bevel=0, segs=12))
        N_(cyl(C, f'Vista_Lamp_{k}_cap', (g.x, g.y, g.z + 3.78), 0.2, 0.05, dark, top_radius=0.05, bevel=0, segs=16))
        sphere(S, f'Vista_Lamp_{k}_globe', (g.x, g.y, g.z + 3.62), 0.17, globe)
    for k, x in enumerate([-14, 15.5, -25, 27]):
        g = ground(x, 4.6)
        for s in range(4):
            N_(box(C, f'Vista_Bench_{k}_slat{s}', (g.x - 0.8, g.y - 0.22 + s * 0.12, g.z + 0.42), (g.x + 0.8, g.y - 0.13 + s * 0.12, g.z + 0.45), walnut, bevel=0.006))
        for s in range(3):
            N_(box(C, f'Vista_Bench_{k}_back{s}', (g.x - 0.8, g.y + 0.26, g.z + 0.55 + s * 0.13), (g.x + 0.8, g.y + 0.29, g.z + 0.65 + s * 0.13), walnut, bevel=0.006))
        for s, dx in enumerate([-0.7, 0.7]):
            N_(box(C, f'Vista_Bench_{k}_leg{s}', (g.x + dx - 0.03, g.y - 0.22, g.z - 0.1), (g.x + dx + 0.03, g.y + 0.3, g.z + 0.42), dark, bevel=0.004))
            N_(box(C, f'Vista_Bench_{k}_up{s}', (g.x + dx - 0.03, g.y + 0.24, g.z + 0.42), (g.x + dx + 0.03, g.y + 0.3, g.z + 0.95), dark, bevel=0.004))
    rng = np.random.default_rng(3)
    for k, x in enumerate([-8.5, -5.5, 7.0, 9.5, -19.5, 20.5, 14.0, -15.5]):
        g = ground(x, 0.9)
        N_(sphere(C, f'Vista_Bed_{k}', (g.x, g.y, g.z + 0.05), 0.9, hedge, scale=(1.3, 0.6, 0.35), segs=14, uv=0.8))
        for n in range(16):
            a, r = rng.random() * 6.28, rng.random()
            N_(sphere(C, f'Vista_Bed_{k}_f{n}', (g.x + math.cos(a) * r * 1.05, g.y + math.sin(a) * r * 0.45, g.z + 0.33 - r * 0.14), 0.055, flower[(k + n // 5) % 2], segs=6))

    # ---- The coast road, far below --------------------------------------------------
    line = mat('VistaRoadLine', 'Vista', color=(0.85, 0.83, 0.75), rough=0.7)
    pole = mat('VistaIron', 'Vista', color=(0.03, 0.035, 0.04), rough=0.5)
    carm = [mat(f'VistaCar{k}', 'Vista', color=c, rough=0.35) for k, c in enumerate([(0.6, 0.08, 0.06), (0.85, 0.85, 0.82), (0.08, 0.1, 0.14), (0.75, 0.6, 0.1), (0.2, 0.3, 0.45)])]
    for k in range(-60, 60):
        xa = k * 9.0
        for d in (62.2, 65.2, 68.2, 73.8, 76.8, 79.8):
            if d in (65.2, 76.8) and k % 2:
                continue
            a, b = ground(xa, d), ground(xa + (9 if d in (62.2, 68.2, 73.8, 79.8) else 4.5), d)
            mid = (a + b) / 2
            L = (b - a).length
            F_(box(C, f'Vista_Line_{k}_{d}', (mid.x - L / 2, mid.y - 0.09, -59.99), (mid.x + L / 2, mid.y + 0.09, -59.96), line, bevel=0, rot_z=math.degrees(math.atan2(b.y - a.y, b.x - a.x))))
        if k % 4 == 0:
            g = ground(xa, 71)
            F_(cyl(C, f'Vista_RoadLamp_{k}', (g.x, g.y, -59.8), 0.09, 9.0, pole, top_radius=0.06, bevel=0, segs=8))
            F_(box(C, f'Vista_RoadLamp_{k}_arm', (g.x - 0.08, g.y - 2.2, -50.9), (g.x + 0.08, g.y + 2.2, -50.75), pole, bevel=0))
    for k in range(46):
        x = -400 + rng.random() * 800
        d = [63.7, 66.7, 75.3, 78.3][k % 4]
        g = ground(x, d)
        g2 = ground(x + 1, d)
        deg = math.degrees(math.atan2(g2.y - g.y, g2.x - g.x))
        m = carm[k % len(carm)]
        F_(box(C, f'Vista_Car_{k}', (g.x - 2.1, g.y - 0.9, -59.75), (g.x + 2.1, g.y + 0.9, -59.1), m, bevel=0.18, rot_z=deg))
        F_(box(C, f'Vista_Car_{k}_cab', (g.x - 1.1, g.y - 0.8, -59.15), (g.x + 0.9, g.y + 0.8, -58.55), pole, bevel=0.2, rot_z=deg, pivot=(g.x, g.y, 0)))

    # ---- The city on top, along the bay ---------------------------------------------
    towers = [mat(f'VistaTower{k}', 'Vista', image=T[f'tower{k}'], rough=0.7, per_m=1 / 12) for k in range(3)]
    roof = mat('VistaRoof', 'Vista', color=(0.47, 0.46, 0.44), rough=0.9)
    brng = np.random.default_rng(77)        # its own dice: the city stays where it was
    for k, m in enumerate(towers):
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    tints = [(1.0, 0.96, 0.9), (0.86, 0.88, 0.9), (0.95, 0.85, 0.75)]
    for k in range(120):
        side = -1 if k % 2 else 1
        x = side * (38 + rng.random() * 640)
        back = 14 + rng.random() * 55
        w, dp, h = 14 + rng.random() * 16, 14 + rng.random() * 12, 18 + rng.random() ** 2 * 62
        back = max(back, 47 + dp / 2)          # behind the street and its shops (tools/blender/street.py)
        g = ground(x, -back)
        deg = math.degrees(math.atan(-2 * BEND * x))
        for o in building(C, f'Vista_Tower_{k}', g.x, g.y, w, dp, h, deg, towers[k % 3], roof, brng):
            F_(o)
    # Behind the café: the street's own buildings.
    for k, (x, y, w, dp, h) in enumerate([(-22, 41, 20, 16, 34), (2, 43, 22, 18, 52), (27, 41, 18, 16, 28), (-46, 45, 22, 18, 44), (52, 45, 24, 18, 60), (-14, 68, 30, 20, 70), (30, 70, 26, 20, 48)]):
        for o in building(C, f'Vista_Street_{k}', x, y, w, dp, h, 0.0, towers[k % 3], roof, brng):
            F_(o)
    # The headland at the south end of the bay, and the island out at sea.
    haze1 = mat('VistaHeadland', 'Vista', color=(0.42, 0.38, 0.33), rough=1.0)
    F_(sphere(C, 'Vista_Headland', (-1500, -1250, SEA - 30), 1.0, haze1, scale=(520, 900, 300), segs=24, uv=0.01))
    unlit = lambda name, color: mat(name, color=color, rough=1.0, emission=color, strength=1.0)
    sphere(S, 'Vista_Island', (2600, -5200, SEA - 40), 1.0, unlit('VistaIsland', (0.55, 0.60, 0.63)), scale=(1900, 700, 420), segs=20, uv=0.01)

    # ---- The sea, its foam and the sky ----------------------------------------------
    seam = mat('VistaSea', image=T['sea'], rough=0.3, per_m=1 / 90)
    quad(S, 'Vista_Sea', [(-7000, -7000, SEA), (7000, -7000, SEA), (7000, 300, SEA), (-7000, 300, SEA)], seam, uv=1 / 90)
    foam = mat('VistaFoam', image=T['foam'], alpha_image=True, rough=1.0)
    for row, (d0, d1, zz) in enumerate([(108 + WIDE, 119 + WIDE, 0.04), (124 + WIDE, 133 + WIDE, 0.05), (142 + WIDE, 150 + WIDE, 0.06)]):
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        xs = list(range(-720, 721, 20))
        for i in range(len(xs) - 1):
            pts = [ground(xs[i], d1), ground(xs[i + 1], d1), ground(xs[i + 1], d0), ground(xs[i], d0)]
            f = bm.faces.new([bm.verts.new((p.x, p.y, SEA + zz)) for p in pts])
            for lp, (u, v) in zip(f.loops, [(i / 3 + row * 0.37, 0), ((i + 1) / 3 + row * 0.37, 0), ((i + 1) / 3 + row * 0.37, 1), (i / 3 + row * 0.37, 1)]):
                lp[uvl].uv = (u, v)
        me = bpy.data.meshes.new('foam')
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f'Vista_Foam_{row}', me)
        S.objects.link(o)
        me.materials.append(foam)
    skym = mat('VistaSky', image=T['sky'], rough=1.0)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=6500)
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        us = []
        for lp in f.loops:
            dvec = lp.vert.co.normalized()
            us.append([math.atan2(dvec.y, dvec.x) / (2 * math.pi) + 0.5, math.asin(max(-1, min(1, dvec.z))) / math.pi + 0.5])
        if max(u for u, _ in us) - min(u for u, _ in us) > 0.5:
            us = [[u + 1 if u < 0.5 else u, v] for u, v in us]
        for lp, uv in zip(f.loops, us):
            lp[uvl].uv = uv
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new('sky')
    bm.to_mesh(me)
    bm.free()
    sky = bpy.data.objects.new('Vista_Sky', me)
    S.objects.link(sky)
    me.materials.append(skym)
    # Paragliders ride the wind the cliff throws up.
    wing = [unlit('VistaWingA', (0.85, 0.2, 0.1)), unlit('VistaWingB', (0.95, 0.75, 0.1)), unlit('VistaWingC', (0.15, 0.4, 0.75))]
    for k, (x, y, z) in enumerate([(-34, -36, 14), (22, -48, 26), (64, -40, 6)]):
        parts = []
        for s in range(9):
            a0, a1 = math.radians(-50 + s * 100 / 9), math.radians(-50 + (s + 1) * 100 / 9)
            for rr in (5.5, 5.1):
                parts.append(quad(S, f'g{k}_{s}_{rr}', [(rr * math.sin(a0), -1.4, rr * math.cos(a0)), (rr * math.sin(a1), -1.4, rr * math.cos(a1)), (rr * math.sin(a1), 1.4, rr * math.cos(a1)), (rr * math.sin(a0), 1.4, rr * math.cos(a0))], wing[k % 3]))
            for yy in (-1.4, 1.4):
                parts.append(quad(S, f'g{k}_{s}_e{yy}', [(5.5 * math.sin(a0), yy, 5.5 * math.cos(a0)), (5.5 * math.sin(a1), yy, 5.5 * math.cos(a1)), (5.1 * math.sin(a1), yy, 5.1 * math.cos(a1)), (5.1 * math.sin(a0), yy, 5.1 * math.cos(a0))], wing[k % 3]))
        # The pilot sits in a harness well under the wing, on lines to both ends of it.
        pm, lm = unlit('VistaPilot', (0.08, 0.08, 0.1)), unlit('VistaLine', (0.16, 0.16, 0.18))
        parts.append(box(S, f'g{k}_seat', (-0.24, -0.34, -1.35), (0.24, 0.42, -0.62), pm, bevel=0.08))
        parts.append(box(S, f'g{k}_legs', (-0.2, -0.95, -1.30), (0.2, -0.3, -1.08), pm, bevel=0.06))
        parts.append(sphere(S, f'g{k}_head', (0, 0.05, -0.42), 0.17, unlit('VistaHelmet', (0.85, 0.82, 0.75)), segs=8))
        for s in range(-4, 5):
            a = math.radians(s * 12.0)
            tip = Vector((5.1 * math.sin(a), 0.0, 5.1 * math.cos(a)))
            for yy in (-1.0, 1.0):
                foot, end = Vector((0.2 if s > 0 else -0.2, 0.1, -0.6)), tip + Vector((0, yy, 0))
                side = Vector((0.03, 0, 0)) if abs(s) < 2 else Vector((0, 0, 0.03))
                parts.append(quad(S, f'g{k}_line{s}_{yy}', [foot - side, foot + side, end + side, end - side], lm))
        g = lib.join(parts, f'Vista_Glider_{k}')
        g.location = (x, y, z)

    # ---- The sign of the first day (the game shows it only then) --------------------
    fs = [box(S, 'fs_post', (3.02, Y0 - 1.25, 0), (3.08, Y0 - 1.19, 1.75), mat('VistaWalnut'), bevel=0.006),
          box(S, 'fs_frame', (2.55, Y0 - 1.265, 1.0), (3.55, Y0 - 1.225, 1.68), mat('VistaWalnut'), bevel=0.008)]
    lib.join(fs, 'Cafe_ForSale')
    b = quad(S, 'Cafe_ForSale_Board', [(3.51, Y0 - 1.27, 1.04), (2.59, Y0 - 1.27, 1.04), (2.59, Y0 - 1.27, 1.64), (3.51, Y0 - 1.27, 1.64)], mat('VistaSignBoard', color=(0.95, 0.93, 0.88), rough=0.6))
    uvs = b.data.uv_layers[0].data
    for lp, uv in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]):
        uvs[lp].uv = uv

    # ---- The street behind the café: shops, the square, the path to the gate, the car -----
    road, road_far, more_cols, walks, _ = street.build(C, S, N, T, BEND, globe, 6)
    far += road_far
    cols += more_cols
    for name, lo, hi in walks:
        e = empty(N, name, ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0))
        e['rect'] = [lo[0], lo[1], hi[0], hi[1]]

    for name, lo, hi in cols:
        o = box(N, name, lo, hi, mat('Collider', color=(1, 0, 1)), bevel=0)
        o.hide_render = True          # nothing of it in the baked light
    empty(N, 'anc_vista_far', (1.1, -30.0, 6.0))        # where the first picture of the café is taken from
    empty(N, 'anc_vista_sun', tuple(T['sun_dir'] * 100))
    finish(C, S, N, near, far, road)


def finish(C, S, N, near, far, road):
    lib.daylight()
    loose = [o for o in S.objects if o.type == 'MESH']
    print(f'[vista] {len(near)} near pieces, {len(road)} of the street, {len(far)} far, {len(loose)} loose')
    lib.setup_cycles(int(arg('--samples', 48)))
    if arg('--preview'):
        sc = bpy.context.scene
        for o in loose:
            if 'glass' in o.name or o.name == 'Vista_Sky':
                o.hide_render = True
        cam = bpy.data.objects.new('Preview', bpy.data.cameras.new('Preview'))
        cam.data.lens = 20
        cam.data.clip_end = 20000
        sc.collection.objects.link(cam)
        sc.camera = cam
        sc.render.resolution_x, sc.render.resolution_y = 960, 540
        sc.view_settings.view_transform = 'AgX'
        views = {'a': ((1.0, -11.0, 1.65), (-8, -60, -8)), 'b': ((1.1, -34, 9.0), (1.1, -10, 1.5)), 'c': ((5.5, -13.0, 1.65), (-200, -160, -40)), 'd': ((-5, -13.2, 1.65), (300, -200, -30)),
                 # the street: from the west as the car comes, the shops across it, the square, the roof from above, the headland
                 'e': ((-60, 13.0, 1.5), (0, 11, 2.0)), 'f': ((-8.4, 8.6, 1.6), (-6, 19.5, 2.4)), 'g': ((-24, 9.0, 1.6), (-34, -2, 0.6)),
                 'h': ((0.5, -6, 5.1), (2.5, 3, 3.3)), 'i': ((5.4, -6.2, 1.6), (250, -180, 30)),
                 # the beach from the tables: the front ones, the back ones, and standing at the rail
                 'l': ((1.0, -14.6, 1.6), (0, -200, -62)), 'm': ((1.0, -12.3, 1.6), (0, -200, -62)), 'n': ((1.0, -16.1, 1.6), (-120, -180, -62)),
                 # the city's buildings: from the terrace to either side, and close to one
                 'o': ((-2.0, -13.0, 1.65), (70, 45, 24)), 'p': ((0.0, -16.0, 1.6), (-120, 40, 30)), 'q': ((60, 10, 14), (80, 45, 16)), 'j': ((-3.2, 0.6, 1.6), (-12, 1.5, 1.2)), 'k': ((-30, 60, 40), (-6, 4, 0))}
        for tag in (arg('--views', 'a,b')).split(','):
            eye, look = views[tag]
            cam.location = eye
            cam.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = arg('--preview').replace('.png', f'_{tag}.png')
            bpy.ops.render.render(write_still=True)
        return
    manifest = {'version': 4.1, 'channel': 1, 'colorSpace': 'srgb', 'encoding': 'linear_scaled_srgb', 'atlases': {}, 'materials': {}}
    out = []
    for o in loose:
        o.hide_render = True
    for tag, objs, size in (('Terrace', near, int(arg('--lm', 2048))), ('Street', road, int(arg('--lm', 2048))), ('Vista', far, int(arg('--lm', 2048)))):
        by_mat = {}
        for o in objs:
            by_mat.setdefault(o.material_slots[0].material.name, []).append(o)
        joined = [lib.join(v, f'Vista_{name}') for name, v in by_mat.items()]
        for name in by_mat:
            manifest['materials'][name] = f'LM_{tag}'
        lib.lightmap_uvs(joined, margin=0.004)
        if '--no-bake' not in ARGS:
            entry = lib.bake_atlas(joined, tag, size, os.path.join(ROOT, 'models', 'vista_lightmaps'))
            entry['file'] = 'vista_lightmaps/' + os.path.basename(entry['file'])
            manifest['atlases'][f'LM_{tag}'] = entry
        out += joined
    for o in loose:
        o.hide_render = False
    lib.export_glb(out + loose + [o for o in N.objects], os.path.join(ROOT, 'models', 'vista.glb'))
    with open(os.path.join(ROOT, 'models', 'vista_lightmaps.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    print('[vista] written', os.path.getsize(os.path.join(ROOT, 'models', 'vista.glb')) // 1024, 'KB')


main()
