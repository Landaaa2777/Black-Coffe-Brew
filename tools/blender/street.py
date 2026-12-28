"""Black Coffee Brew · the street behind the café, for tools/blender/vista_build.py.

The street runs along the top of the cliff, behind the café, and bends with the bay. On its far
side a row of small shops: some open, the cafés shut, the rival's kiosks lit cold. On the sea
side, west of the café, a small square with a fountain; a path of broad steps from the pavement
down to the café's gate; the car the buyer came in, at the kerb.

There are hundreds of plain pieces. They are gathered in one mesh per material, with no
operators (Heap): the build stays quick and the game draws each material once.
Heights the game also knows (kitchen/fx/terrace-ground.js › streetHeight): PAVE, GATE, STEP.
"""
import math
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import lib
from lib import mat

NEAR = 130.0              # closer than this to the café, a piece gets the street's own lightmap
PAVE = -0.056             # the top of the pavement and of the square: the turf of the café's garden
GATE = 0.285              # the landing at the café's gate
STEP = 1.9                # how long each broad step of the path is
ROAD = (10.0, 17.0)       # the two kerbs, in metres behind the café's back wall line
WALK = 2.5                # the width of each pavement
DEPTH = 10.0              # how deep a shop is
PATH = (-9.35, -7.45)     # the path to the gate, in x
SQUARE = (-42.0, -8.0, -20.0, 7.5)

WALLS = [(0.84, 0.76, 0.62), (0.74, 0.58, 0.46), (0.62, 0.68, 0.66), (0.86, 0.82, 0.74), (0.70, 0.52, 0.40), (0.60, 0.62, 0.52)]
AWNINGS = [(0.50, 0.12, 0.08), (0.10, 0.30, 0.24), (0.80, 0.62, 0.20), (0.14, 0.22, 0.40)]
CARS = [(0.60, 0.08, 0.06), (0.85, 0.85, 0.82), (0.10, 0.12, 0.16), (0.20, 0.30, 0.45), (0.45, 0.47, 0.48)]
# From west to east. The café stands opposite the sixteenth (CAFÉ DEL PUERTO).
SHOPS = [('CAFÉ MIRAMAR', 'closed', 10, 7.2), ('FERRETERÍA DON TITO', 'open', 11, 4.6), ('TOSTADURÍA EL GRANO', 'closed', 9, 7.6),
         ('24 H · SIN PERSONAL', 'mega', 8, 4.0), ('PANADERÍA LA ESPIGA', 'open', 10, 7.4), ('CAFÉ DOÑA MECHE', 'closed', 9, 4.4),
         ('LIBRERÍA EL FARO', 'open', 10, 10.4), ('CAFÉ LA ESQUINA', 'closed', 11, 7.0), ('FLORES MAR Y SOL', 'open', 8, 4.5),
         ('JUGUERÍA TROPICAL', 'closed', 9, 7.3), ('BODEGA ROSITA', 'open', 10, 4.8), ('24 H · SIN PERSONAL', 'mega', 8, 4.0),
         ('CAFÉ TRES HERMANOS', 'closed', 11, 7.5), ('BARBERÍA EL MALECÓN', 'open', 9, 7.1), ('FARMACIA COSTA', 'open', 11, 4.6),
         ('CAFÉ DEL PUERTO', 'closed', 10, 10.2), ('HELADERÍA NIEVE', 'open', 9, 4.4), ('SASTRERÍA ÁNGEL', 'closed', 10, 7.2),
         ('ZAPATERÍA LIMA', 'open', 10, 7.6), ('24 H · SIN PERSONAL', 'mega', 8, 4.0), ('CAFÉ AURORA', 'closed', 11, 7.0),
         ('ÓPTICA HORIZONTE', 'open', 9, 4.7), ('LAVANDERÍA OLA', 'open', 10, 7.3), ('CAFÉ LAS PALMAS', 'closed', 10, 4.5),
         ('PAPELERÍA SOL', 'open', 9, 7.4), ('RELOJERÍA TIC TAC', 'closed', 10, 4.6)]
FIRST = -152.0            # where the row of shops begins


class Heap:
    """Plain pieces of one lightmap, one mesh per material."""

    def __init__(self, coll, atlas, palette):
        self.coll, self.atlas, self.palette, self.bms = coll, atlas, palette, {}

    def bm(self, base):
        if base not in self.bms:
            self.bms[base] = bmesh.new()
            self.bms[base].loops.layers.uv.new('UVMap')
        return self.bms[base]

    def box(self, base, lo, hi, rot=0.0, pivot=None):
        bm, lo, hi = self.bm(base), Vector(lo), Vector(hi)
        vs = bmesh.ops.create_cube(bm, size=1.0)['verts']
        bmesh.ops.scale(bm, vec=hi - lo, verts=vs)
        bmesh.ops.translate(bm, vec=(lo + hi) / 2, verts=vs)
        if rot:
            bmesh.ops.rotate(bm, cent=Vector(pivot) if pivot else (lo + hi) / 2, matrix=Matrix.Rotation(math.radians(rot), 3, 'Z'), verts=vs)

    def quad(self, base, corners, uvs=None):
        bm = self.bm(base)
        f = bm.faces.new([bm.verts.new(c) for c in corners])
        if uvs:
            layer = bm.loops.layers.uv[0]
            for lp, uv in zip(f.loops, uvs):
                lp[layer].uv = uv

    def cone(self, base, at, r0, r1, h, segs=10):
        bm = self.bm(base)
        vs = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=max(r1, 0.001), depth=h)['verts']
        bmesh.ops.translate(bm, vec=Vector(at) + Vector((0, 0, h / 2)), verts=vs)
        for f in {f for v in vs for f in v.link_faces}:
            f.smooth = len(f.verts) == 4

    def ball(self, base, at, r, scale=(1, 1, 1), sub=2):
        bm = self.bm(base)
        vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)['verts']
        bmesh.ops.scale(bm, vec=Vector(scale), verts=vs)
        bmesh.ops.translate(bm, vec=Vector(at), verts=vs)
        for f in {f for v in vs for f in v.link_faces}:
            f.smooth = True

    def flush(self, own_uv=('StreetSigns',)):
        out = []
        for base, bm in self.bms.items():
            m = mat(base, self.atlas, **self.palette[base])
            me = bpy.data.meshes.new(base)
            bm.to_mesh(me)
            bm.free()
            o = bpy.data.objects.new(f'Street_{base}_{self.atlas}', me)
            self.coll.objects.link(o)
            if base not in own_uv:
                lib.box_uv(o, lib.UV_PER_M.get(base, 0.5))
            me.materials.append(m)
            out.append(o)
        return out


def sign_sheet(names):
    """Every shop's sign on one sheet: two columns of 512 x 96."""
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new('RGB', (1024, 1024), (20, 18, 16))
    d = ImageDraw.Draw(img)

    def font(size):
        for path in (r'C:\Windows\Fonts\georgiab.ttf', r'C:\Windows\Fonts\arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/System/Library/Fonts/Supplemental/Georgia Bold.ttf'):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
        return ImageFont.load_default(size)
    inks = {'open': [((58, 26, 18), (244, 226, 186)), ((18, 54, 46), (240, 232, 204)), ((236, 222, 190), (52, 30, 20)), ((24, 34, 62), (238, 226, 190))],
            'closed': [((104, 96, 84), (58, 52, 46)), ((120, 110, 94), (70, 62, 54))], 'mega': [((244, 247, 250), (20, 70, 150))]}
    cells = {}
    for i, (name, kind) in enumerate(names):
        c, r = i % 2, i // 2
        x, y = c * 512, r * 96
        bg, fg = inks[kind][i % len(inks[kind])]
        d.rectangle([x, y, x + 511, y + 95], fill=bg)
        d.rectangle([x + 6, y + 6, x + 505, y + 89], outline=fg, width=2)
        size = 46
        while size > 18 and d.textlength(name, font=font(size)) > 468:
            size -= 2
        d.text((x + 256, y + 48), name, font=font(size), fill=fg, anchor='mm')
        cells[i] = (c * 0.5, 1 - (r + 1) * 96 / 1024, c * 0.5 + 0.5, 1 - r * 96 / 1024)
    return lib.image('tex_signs', np.asarray(img, np.float32) / 255.0), cells


def shutter_sheet():
    rows = np.arange(64)[:, None] * np.ones((1, 64))
    v = 0.44 + 0.10 * np.sin(rows / 8 * 2 * np.pi) + 0.02 * np.sin(np.arange(64)[None, :] * 0.7)
    return lib.image('tex_shutter', np.stack([v * 0.98, v, v * 1.02], axis=2).astype(np.float32))


def build(C, S, N, T, bend, globe, lamp_from):
    """Returns (near, far, colliders, walks): the pieces for the two lightmaps, boxes nobody walks
    through, and the rectangles where the player walks. `bend` is the bay's bend per metre squared."""
    names = [(n, k) for n, k, _, _ in SHOPS]
    signs, cells = sign_sheet(names)
    P = {'StreetAsphalt': dict(image=T['asphalt'], rough=0.9, per_m=0.3), 'StreetPaving': dict(image=T['stone'], rough=0.85, per_m=0.5),
         'StreetLine': dict(color=(0.85, 0.83, 0.75), rough=0.7), 'StreetTrim': dict(color=(0.80, 0.76, 0.68), rough=0.8),
         'StreetFrame': dict(color=(0.07, 0.06, 0.055), rough=0.5), 'StreetGlass': dict(color=(0.10, 0.14, 0.17), rough=0.15),
         'StreetShopLit': dict(color=(0.95, 0.80, 0.52), rough=0.6, emission=(1.0, 0.78, 0.45), strength=1.6),
         'StreetMegaLit': dict(color=(0.86, 0.93, 0.98), rough=0.4, emission=(0.80, 0.92, 1.0), strength=2.2),
         'StreetMega': dict(color=(0.93, 0.94, 0.95), rough=0.35), 'StreetMegaBand': dict(color=(0.08, 0.28, 0.62), rough=0.4),
         'StreetShutter': dict(image=shutter_sheet(), rough=0.6, per_m=1.56), 'StreetSigns': dict(image=signs, rough=0.7),
         'StreetPaper': dict(color=(0.86, 0.82, 0.70), rough=0.9), 'StreetPlank': dict(color=(0.42, 0.30, 0.18), rough=0.9),
         'StreetTrunk': dict(color=(0.24, 0.17, 0.11), rough=0.95), 'StreetLeaf': dict(color=(0.16, 0.30, 0.09), rough=0.85),
         'StreetLeafPale': dict(color=(0.30, 0.42, 0.12), rough=0.85), 'StreetHedge': dict(image=T['hedge'], rough=0.95, per_m=0.8),
         'StreetStone': dict(color=(0.66, 0.62, 0.55), rough=0.8), 'StreetWater': dict(color=(0.20, 0.42, 0.46), rough=0.1),
         'StreetIron': dict(color=(0.03, 0.035, 0.04), rough=0.5), 'StreetBench': dict(color=(0.30, 0.18, 0.09), rough=0.6),
         'StreetTyre': dict(color=(0.03, 0.03, 0.03), rough=0.8)}
    for k, c in enumerate(WALLS):
        P[f'StreetWall{k}'] = dict(color=c, rough=0.85)
    for k, c in enumerate(AWNINGS):
        P[f'StreetAwning{k}'] = dict(color=c, rough=0.9)
    for k, c in enumerate(CARS):
        P[f'StreetCar{k}'] = dict(color=c, rough=0.35)
    heaps = [Heap(C, 'Street', P), Heap(C, 'Vista', P)]
    H = lambda x: heaps[0 if abs(x) < NEAR else 1]
    at = lambda x, off: Vector((x, off - bend * x * x, 0.0))          # a point `off` metres behind the café's line
    slope = lambda x: math.degrees(math.atan(-2 * bend * x))
    cols, walks, extra = [], [], []

    def turned(p, pivot, deg):
        a = math.radians(deg)
        dx, dy = p[0] - pivot[0], p[1] - pivot[1]
        return (pivot[0] + dx * math.cos(a) - dy * math.sin(a), pivot[1] + dx * math.sin(a) + dy * math.cos(a), p[2])

    # ---- The road and its pavements, as far as the eye goes ------------------------------
    xs = [float(x) for x in range(-126, 127, 6)]
    far = [126.0 + 15 * k for k in range(1, 39)]
    xs = sorted([-v for v in far] + xs + far)
    for i in range(len(xs) - 1):
        xa, xb = xs[i], xs[i + 1]
        xm = (xa + xb) / 2
        h = H(xm)
        for base, o0, o1, z0, z1 in (('StreetAsphalt', ROAD[0], ROAD[1], -0.25, -0.17), ('StreetPaving', ROAD[0] - WALK, ROAD[0], -0.25, PAVE), ('StreetPaving', ROAD[1], ROAD[1] + WALK, -0.25, PAVE)):
            a, b = at(xa, (o0 + o1) / 2), at(xb, (o0 + o1) / 2)
            mid, L = (a + b) / 2, (b - a).length + (0.04 if xb - xa < 10 else 0.14)
            h.box(base, (mid.x - L / 2, mid.y - (o1 - o0) / 2, z0), (mid.x + L / 2, mid.y + (o1 - o0) / 2, z1), rot=math.degrees(math.atan2(b.y - a.y, b.x - a.x)))
        if i % 2 == 0 and abs(xm) < 300 and not PATH[0] - 3 < xm < PATH[1] + 3:
            m = at(xm, (ROAD[0] + ROAD[1]) / 2)
            h.box('StreetLine', (m.x - 1.3, m.y - 0.07, -0.171), (m.x + 1.3, m.y + 0.07, -0.166), rot=slope(xm))
    # The crossing in front of the path.
    for k in range(7):
        y = at(PATH[0], ROAD[0]).y + 0.35 + k * 0.95
        H(PATH[0]).box('StreetLine', (PATH[0] - 0.6, y, -0.171), (PATH[1] + 0.6, y + 0.5, -0.166))

    # ---- The shops ------------------------------------------------------------------------
    x = FIRST
    for i, (name, kind, w, top) in enumerate(SHOPS):
        xc = x + w / 2
        x += w
        h, deg = H(xc), slope(xc)
        yf = at(xc, ROAD[1] + WALK).y
        piv = (xc, yf, 0.0)
        B = lambda base, lo, hi: h.box(base, lo, hi, rot=deg, pivot=piv)
        Q = lambda base, pts, uvs=None: h.quad(base, [turned(p, piv, deg) for p in pts], uvs)
        B('StreetMega' if kind == 'mega' else f'StreetWall{i % len(WALLS)}', (xc - w / 2, yf, -0.25), (xc + w / 2, yf + DEPTH, top))
        B('StreetTrim', (xc - w / 2 - 0.06, yf - 0.14, top - 0.22), (xc + w / 2 + 0.06, yf + 0.12, top + 0.08))
        f0, f1 = xc - w / 2 + 0.45, xc + w / 2 - 0.45
        B('StreetFrame', (f0, yf - 0.05, PAVE), (f1, yf, 2.75))
        d1 = f1 - 0.25
        d0 = d1 - 1.0
        if kind == 'open':
            B('StreetShopLit', (f0 + 0.25, yf - 0.07, 0.55), (d0 - 0.25, yf - 0.05, 2.45))
            B('StreetShopLit', (d0, yf - 0.07, PAVE + 0.02), (d1, yf - 0.05, 2.25))
            B('StreetFrame', (d0, yf - 0.085, 1.0), (d1, yf - 0.07, 1.06))
            n = max(1, round((d0 - f0 - 0.5) / 1.5))
            for k in range(1, n):
                mx = f0 + 0.25 + k * (d0 - f0 - 0.5) / n
                B('StreetFrame', (mx - 0.025, yf - 0.085, 0.55), (mx + 0.025, yf - 0.07, 2.45))
            if i % 3 != 2:
                aw = f'StreetAwning{i % len(AWNINGS)}'
                Q(aw, [(f0, yf - 1.35, 2.35), (f1, yf - 1.35, 2.35), (f1, yf - 0.02, 2.80), (f0, yf - 0.02, 2.80)])
                Q(aw, [(f0, yf - 1.35, 2.17), (f1, yf - 1.35, 2.17), (f1, yf - 1.35, 2.35), (f0, yf - 1.35, 2.35)])
        elif kind == 'closed':
            B('StreetShutter', (f0 + 0.2, yf - 0.08, PAVE + 0.02), (f1 - 0.2, yf - 0.05, 2.55))
            B('StreetPaper', (xc - 0.26, yf - 0.09, 1.30), (xc + 0.26, yf - 0.08, 1.66))
            if i % 4 == 0:
                # Two planks nailed across.
                for lean in (-0.5, 0.5):
                    cx, cz, L, wd = xc - 1.6, 1.35, 2.4, 0.16
                    ux, uz = math.cos(lean), math.sin(lean)
                    pts = [(cx - ux * L / 2 + uz * wd / 2, yf - 0.1, cz - uz * L / 2 - ux * wd / 2), (cx + ux * L / 2 + uz * wd / 2, yf - 0.1, cz + uz * L / 2 - ux * wd / 2),
                           (cx + ux * L / 2 - uz * wd / 2, yf - 0.1, cz + uz * L / 2 + ux * wd / 2), (cx - ux * L / 2 - uz * wd / 2, yf - 0.1, cz - uz * L / 2 + ux * wd / 2)]
                    Q('StreetPlank', pts)
        else:
            B('StreetMegaLit', (f0, yf - 0.07, 0.3), (f1, yf - 0.05, 2.5))
            B('StreetMegaBand', (xc - w / 2, yf - 0.1, 2.75), (xc + w / 2, yf, 2.9))
            for k, dx in enumerate((-1.6, 1.6)):
                B('StreetMega', (xc + dx - 0.25, yf - 1.1, PAVE), (xc + dx + 0.25, yf - 0.8, 1.45))
                B('StreetMegaLit', (xc + dx - 0.19, yf - 1.115, 0.85), (xc + dx + 0.19, yf - 1.1, 1.35))
        # The sign.
        s0, s1, u = xc - 1.76, xc + 1.76, cells[i]
        B('StreetFrame', (s0 - 0.1, yf - 0.10, 2.86), (s1 + 0.1, yf - 0.02, 3.66))
        Q('StreetSigns', [(s0, yf - 0.105, 2.93), (s1, yf - 0.105, 2.93), (s1, yf - 0.105, 3.59), (s0, yf - 0.105, 3.59)], [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])])
        # The floors above.
        for row, z in enumerate((4.3, 7.3)):
            if top < z + 2.2:
                continue
            n = max(2, int((w - 1.2) / 2.2))
            for k in range(n):
                wx = xc - w / 2 + (k + 0.5) * w / n
                lit = kind == 'open' and (i + k + row) % 3 == 0
                B('StreetShopLit' if lit else 'StreetGlass', (wx - 0.5, yf - 0.03, z), (wx + 0.5, yf, z + 1.3))
                B('StreetTrim', (wx - 0.6, yf - 0.08, z - 0.08), (wx + 0.6, yf, z))

    # ---- Trees, benches, lamps --------------------------------------------------------------
    def tree(tx, ty, tall, seed):
        h = H(tx)
        rng = np.random.default_rng(seed)
        h.cone('StreetTrunk', (tx, ty, -0.25), 0.17, 0.10, tall * 0.5 + 0.25, segs=8)
        for k in range(3):
            a, r = rng.random() * 6.28, 0.5 + rng.random() * 0.5
            rad = tall * (0.26 + rng.random() * 0.08)
            h.ball('StreetLeafPale' if k == 2 else 'StreetLeaf', (tx + math.cos(a) * r, ty + math.sin(a) * r, tall * (0.62 + 0.13 * k)), rad, scale=(1, 1, 0.82))

    def bench(bx, by, deg):
        h, piv = H(bx), (bx, by, 0.0)
        h.box('StreetBench', (bx - 0.8, by - 0.22, PAVE + 0.42), (bx + 0.8, by + 0.22, PAVE + 0.47), rot=deg, pivot=piv)
        h.box('StreetBench', (bx - 0.8, by + 0.20, PAVE + 0.55), (bx + 0.8, by + 0.25, PAVE + 0.95), rot=deg, pivot=piv)
        for dx in (-0.7, 0.7):
            h.box('StreetIron', (bx + dx - 0.03, by - 0.2, PAVE), (bx + dx + 0.03, by + 0.25, PAVE + 0.42), rot=deg, pivot=piv)
            h.box('StreetIron', (bx + dx - 0.03, by + 0.2, PAVE + 0.42), (bx + dx + 0.03, by + 0.25, PAVE + 0.95), rot=deg, pivot=piv)
        ax, ay = (0.85, 0.3) if deg % 180 == 0 else (0.3, 0.85)
        cols.append((f'col_street_bench_{len(cols)}', (bx - ax, by - ay, 0), (bx + ax, by + ay, 1.0)))

    lamp_n = [lamp_from]

    def lamp(lx, ly, tall, arm=0.0):
        h = H(lx)
        h.cone('StreetIron', (lx, ly, -0.25), 0.07, 0.045, tall + 0.25, segs=8)
        gx, gy = lx, ly - arm
        if arm:
            h.box('StreetIron', (lx - 0.04, ly - arm, tall - 0.06), (lx + 0.04, ly, tall))
        h.cone('StreetIron', (gx, gy, tall - 0.02 if arm else tall), 0.2, 0.05, 0.06, segs=10)
        extra.append(lib.sphere(S, f'Vista_Lamp_{lamp_n[0]}_globe', (gx, gy, tall - 0.2), 0.17, globe))
        lamp_n[0] += 1

    for k in range(-7, 8):
        lx = k * 24.0 + 6
        p = at(lx, ROAD[1] + 0.45)
        lamp(p.x, p.y, 5.2, arm=1.4)

    # ---- The square, west of the café ------------------------------------------------------
    qx0, qy0, qx1, qy1 = SQUARE
    h = heaps[0]
    h.box('StreetPaving', (qx0, qy0, -0.25), (qx1, qy1, PAVE - 0.004))
    for lo, hi in (((qx0 - 0.15, qy0 - 0.15, -0.25), (qx1 + 0.15, qy0, PAVE + 0.05)), ((qx0 - 0.15, qy0, -0.25), (qx0, qy1 - 2.2, PAVE + 0.05)), ((qx1, qy0, -0.25), (qx1 + 0.15, qy1 - 1.0, PAVE + 0.05))):
        h.box('StreetStone', lo, hi)
    fx, fy = (qx0 + qx1) / 2, -0.5
    h.cone('StreetStone', (fx, fy, PAVE), 2.0, 2.0, 0.40, segs=24)
    h.cone('StreetWater', (fx, fy, PAVE + 0.40), 1.74, 1.74, 0.03, segs=24)
    for k in range(16):
        a = k / 16 * 2 * math.pi
        cx, cy = fx + math.cos(a) * 1.87, fy + math.sin(a) * 1.87
        h.box('StreetStone', (cx - 0.39, cy - 0.13, PAVE + 0.38), (cx + 0.39, cy + 0.13, PAVE + 0.54), rot=math.degrees(a) + 90)
    h.cone('StreetStone', (fx, fy, PAVE + 0.40), 0.30, 0.20, 1.25, segs=12)
    h.cone('StreetStone', (fx, fy, PAVE + 1.65), 0.22, 0.80, 0.26, segs=16)
    h.cone('StreetWater', (fx, fy, PAVE + 1.91), 0.70, 0.70, 0.02, segs=16)
    h.ball('StreetStone', (fx, fy, PAVE + 2.08), 0.16)
    cols.append(('col_street_fountain', (fx - 2.1, fy - 2.1, 0), (fx + 2.1, fy + 2.1, 1.0)))
    for bx, by, deg in ((fx, fy + 3.7, 0), (fx, fy - 3.7, 180), (fx + 3.7, fy, 270), (fx - 3.7, fy, 90)):
        bench(bx, by, deg)
    for k, (tx, ty, tall) in enumerate([(qx0 + 1.4, qy0 + 1.4, 6.5), (qx1 - 1.4, qy0 + 1.4, 7.2), (qx0 + 1.4, 3.6, 7.0), (qx1 - 1.6, 4.4, 6.2), (qx0 + 6.5, qy0 + 1.2, 5.6), (qx1 - 6.5, qy0 + 1.2, 6.0)]):
        tree(tx, ty, tall, 40 + k)
        h.box('StreetStone', (tx - 0.6, ty - 0.6, -0.25), (tx + 0.6, ty + 0.6, PAVE + 0.12))
        cols.append((f'col_street_tree_{k}', (tx - 0.62, ty - 0.62, 0), (tx + 0.62, ty + 0.62, 2.0)))
    for hx0, hx1 in ((qx0 + 2.4, qx0 + 5.6), (qx0 + 7.4, qx1 - 7.4), (qx1 - 5.6, qx1 - 2.4)):
        h.box('StreetHedge', (hx0, qy0 + 0.15, PAVE), (hx1, qy0 + 0.75, PAVE + 0.7))
    for lx, ly in ((qx0 + 1.2, -2.5), (qx1 - 1.2, -2.5), (qx0 + 1.2, 5.0), (qx1 - 1.2, 1.6)):
        lamp(lx, ly, 3.6)
    walks.append(('walk_street_square', (qx0 + 0.3, qy0 + 1.0), (qx1 - 0.3, qy1 - 0.3)))

    # ---- The lawn on the sea side: trees along the street, east and west ---------------------
    for k, (tx, off, tall) in enumerate([(14, 5.5, 6.5), (22, -3, 7.5), (30, 4, 6.0), (39, -6, 7.0), (47, 2, 6.4), (56, -4, 7.8), (64, 5, 6.2), (73, -2, 7.0), (86, 3, 6.6), (101, -3, 7.4),
                                          (-51, 4, 7.0), (-60, -4, 6.2), (-70, 3, 7.6), (-82, -2, 6.4), (-95, 4, 7.0), (-109, -1, 6.6), (-124, 3, 7.2), (-14, 5.2, 5.8)]):
        p = at(tx, off)
        tree(p.x, p.y, tall, 60 + k)
    for k, bx in enumerate((18, 34, 52, -56, -78)):
        p = at(bx, ROAD[0] - WALK - 0.5)
        H(bx).box('StreetPaving', (p.x - 1.2, p.y - 0.5, -0.25), (p.x + 1.2, p.y + 0.55, PAVE - 0.004))
        n = len(cols)
        bench(p.x, p.y, 180)
        del cols[n:]            # out of the player's reach

    # ---- The path of broad steps from the pavement down to the gate -------------------------
    drop = (GATE - PAVE) / 6
    for k in range(5):
        top = GATE - (k + 1) * drop
        h.box('StreetPaving', (PATH[0], -2.0 + STEP * k, -0.25), (PATH[1], -2.0 + STEP * (k + 1) + 0.02, top))
        for xa, xb in ((PATH[0] - 0.12, PATH[0]), (PATH[1], PATH[1] + 0.12)):
            h.box('StreetStone', (xa, -2.0 + STEP * k, -0.25), (xb, -2.0 + STEP * (k + 1) + 0.02, top + 0.05))
    walks.append(('walk_street_path', (PATH[0] + 0.25, -2.6), (PATH[1] - 0.25, 7.9)))
    # The pavement on the café's side, where the player walks: short rectangles that follow the bend.
    for k, xa in enumerate(range(-64, 32, 8)):
        y = at(xa + 4, ROAD[0] - WALK).y
        walks.append((f'walk_street_p{k}', (xa - 0.1, y + 0.3), (xa + 8.1, y + WALK - 0.25)))

    # ---- Cars at the kerb -------------------------------------------------------------------
    for k, (cx, near) in enumerate([(-104, False), (-70, False), (-48, False), (-33, True), (16, False), (33, True), (58, False), (88, True), (112, False)]):
        p, deg, hh = at(cx, ROAD[0] + 1.0 if near else ROAD[1] - 1.0), slope(cx), H(cx)
        piv, z = (p.x, p.y, 0.0), -0.17
        B = lambda base, lo, hi: hh.box(base, (p.x + lo[0], p.y + lo[1], z + lo[2]), (p.x + hi[0], p.y + hi[1], z + hi[2]), rot=deg, pivot=piv)
        paint = f'StreetCar{k % len(CARS)}'
        B(paint, (-2.05, -0.86, 0.24), (2.05, 0.86, 0.84))
        B('StreetGlass', (-1.05, -0.78, 0.84), (0.95, 0.78, 1.36))
        B(paint, (-1.0, -0.80, 1.36), (0.9, 0.80, 1.42))
        for wx in (-1.3, 1.3):
            for wy in (-0.80, 0.80):
                B('StreetTyre', (wx - 0.32, wy - 0.11, 0.0), (wx + 0.32, wy + 0.11, 0.64))

    # ---- The buyer's car: old, small, the roof loaded ---------------------------------------
    car = []
    cx, cy, z = -14.2, at(-14.2, ROAD[0] + 1.0).y, -0.17
    paint = mat('StreetOldCar', 'Street', color=(0.66, 0.50, 0.16), rough=0.45)
    chrome = mat('StreetChrome', 'Street', color=(0.62, 0.62, 0.60), rough=0.3)
    glass_m = mat('StreetGlass', 'Street', **P['StreetGlass'])
    tyre = mat('StreetTyre', 'Street', **P['StreetTyre'])
    L = lambda name, lo, hi, m, bevel: car.append(lib.box(C, f'Street_Car_{name}', (cx + lo[0], cy + lo[1], z + lo[2]), (cx + hi[0], cy + hi[1], z + hi[2]), m, bevel=bevel))
    L('body', (-1.85, -0.78, 0.26), (1.85, 0.78, 0.86), paint, 0.10)
    L('cabin', (-1.25, -0.72, 0.84), (0.75, 0.72, 1.40), paint, 0.14)
    L('glass_side', (-1.12, -0.735, 0.93), (0.62, 0.735, 1.30), glass_m, 0.03)
    L('glass_ends', (-1.265, -0.62, 0.93), (0.765, 0.62, 1.30), glass_m, 0.03)
    for k, x in enumerate((-1.88, 1.82)):
        L(f'bumper{k}', (x - 0.02, -0.80, 0.26), (x + 0.08, 0.80, 0.42), chrome, 0.02)
    for k, y in enumerate((-0.6, 0.6)):
        L(f'lamp{k}', (1.84, y - 0.1, 0.56), (1.87, y + 0.1, 0.72), mat('StreetCarLamp', 'Street', color=(0.92, 0.88, 0.72), rough=0.3), 0.02)
        L(f'tail{k}', (-1.87, y - 0.08, 0.60), (-1.84, y + 0.08, 0.74), mat('StreetCarTail', 'Street', color=(0.55, 0.05, 0.04), rough=0.4), 0.01)
    for k, (wx, wy) in enumerate([(-1.15, -0.8), (1.15, -0.8), (-1.15, 0.62), (1.15, 0.62)]):
        car.append(lib.cyl(C, f'Street_Car_wheel{k}', (cx + wx, cy + wy, z + 0.3), 0.3, 0.18, tyre, axis='Y', bevel=0.02, segs=16))
        car.append(lib.cyl(C, f'Street_Car_hub{k}', (cx + wx, cy + wy - 0.005 if wy < 0 else cy + wy + 0.175, z + 0.3), 0.15, 0.01, chrome, axis='Y', bevel=0, segs=12))
    # What the buyer brought: on the roof rack, tied down.
    for k, y in enumerate((-0.6, 0.6)):
        L(f'rack{k}', (-1.1, y - 0.02, 1.40), (0.6, y + 0.02, 1.45), chrome, 0.0)
    L('case', (-1.0, -0.5, 1.45), (-0.1, 0.5, 1.72), mat('StreetCase', 'Street', color=(0.30, 0.18, 0.10), rough=0.7), 0.03)
    L('box', (0.0, -0.4, 1.45), (0.55, 0.4, 1.80), mat('StreetCardboard', 'Street', color=(0.55, 0.42, 0.27), rough=0.9), 0.01)
    e = lib.empty(N, 'anc_car', (cx + 0.2, cy - 1.75, 0))
    e['face'] = [0.0, -1.0]

    near = heaps[0].flush() + car
    return near, heaps[1].flush(), cols, walks, extra
