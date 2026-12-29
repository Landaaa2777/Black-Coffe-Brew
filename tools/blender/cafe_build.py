"""Black Coffee Brew · builds the café around the kitchen: the dining room.

  <python with bpy> tools/blender/cafe_build.py [--preview out.png] [--no-bake] [--lm 2048]

Writes models/cafe.glb (geometry, two UV sets, material names; the textures stay in
kitchen.glb and kitchen/render.js hands them over by name), models/cafe_lightmaps/*.webp
and models/cafe_lightmaps.json.

Plan, in metres, Z up, the kitchen at x -2.5..2.5, y -2..2 (its front wall at y = -2):
  dining room   x -4.2..5.2, y -10..-2, ceiling 3.1
  the divider   a counter along the kitchen's front wall, open above, a half swing door on the right
  the front     glass, at y = -10, the main doors in its middle, open; the terrace beyond
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
import lib
from lib import box, cyl, sphere, quad, empty, mat

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ARGS = sys.argv[1:]
arg = lambda k, d=None: (ARGS[ARGS.index(k) + 1] if k in ARGS and ARGS.index(k) + 1 < len(ARGS) else d)
A = 'Salon'
X0, X1, Y0, Y1, H = -4.2, 5.2, -10.0, -2.0, 3.1


def turn(x, y, cx, cy, deg):
    a = math.radians(deg)
    dx, dy = x - cx, y - cy
    return cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a)


def main():
    lib.reset()
    lib.import_kitchen(os.path.join(ROOT, 'models', 'kitchen.glb'))
    C = bpy.data.collections.new('Cafe')
    bpy.context.scene.collection.children.link(C)
    S = bpy.data.collections.new('CafeLoose')      # what is not lightmapped: glass, screens, bulbs
    bpy.context.scene.collection.children.link(S)
    N = bpy.data.collections.new('CafeNodes')      # anchors and colliders
    bpy.context.scene.collection.children.link(N)

    M = lambda base: mat(base, A)
    plaster, wood, walnut, marble, parquet = M('ClayPlaster'), M('KitchenWood'), M('WalnutVeneer'), M('MarbleCounter'), M('HerringboneParquet')
    brass, dark, cream = M('Brass'), M('EspressoDark'), M('Crema3')
    fabric = mat('SeatFabric', A, color=(0.42, 0.13, 0.07), rough=0.85)
    fabric2 = mat('SeatFabricOlive', A, color=(0.16, 0.19, 0.10), rough=0.85)
    iron = mat('BlackIron', A, color=(0.02, 0.02, 0.02), rough=0.45, metal=0.0, coat=0.3)
    stone = mat('TerraceStone', A, color=(0.36, 0.32, 0.28), rough=0.8)
    glass = mat('CafeGlass', color=(0.9, 0.95, 0.96), rough=0.05, alpha=0.18)
    screen = mat('TVScreen', color=(0.01, 0.01, 0.012), rough=0.15, emission=(0.2, 0.25, 0.3), strength=1.0)
    bulb = mat('WarmBulb', None)
    colliders = []

    def col(name, lo, hi):
        """A box nobody walks through. Kept as a tiny hidden mesh: kitchen/game.js reads its corners."""
        colliders.append((name, lo, hi))

    # ---- The shell ---------------------------------------------------------------
    box(C, 'Cafe_Floor', (X0, Y0, -0.12), (X1, Y1, 0.0), parquet, bevel=0)
    box(C, 'Cafe_Ceiling', (X0 - 0.15, Y0 - 0.15, H), (X1 + 0.15, Y1 + 0.15, H + 0.15), plaster, bevel=0)
    # Left wall, whole: the stairs to the lookout run along it outside. Right wall, with the
    # shuttered window: it looks along the cliff, over the side terrace.
    WY0, WY1, WZ0, WZ1 = -7.2, -5.2, 0.95, 2.35
    box(C, 'Cafe_Wall_L', (X0 - 0.15, Y0, 0), (X0, Y1, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_R_a', (X1, Y0, 0), (X1 + 0.15, WY0, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_R_b', (X1, WY1, 0), (X1 + 0.15, Y1, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_R_c', (X1, WY0, 0), (X1 + 0.15, WY1, WZ0), plaster, bevel=0)
    box(C, 'Cafe_Wall_R_d', (X1, WY0, WZ1), (X1 + 0.15, WY1, H), plaster, bevel=0)
    # The wall it shares with the kitchen: full at both ends, a header over the opening, a pier by the door.
    box(C, 'Cafe_Wall_B_left', (X0, Y1, 0), (-2.5, Y1 + 0.15, H), plaster, bevel=0)
    # ...and with the storeroom: a doorway next to the kitchen's.
    SD0, SD1 = 2.72, 3.52
    box(C, 'Cafe_Wall_B_right_a', (2.5, Y1, 0), (SD0, Y1 + 0.15, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_B_right_b', (SD1, Y1, 0), (X1, Y1 + 0.15, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_B_right_c', (SD0, Y1, 2.08), (SD1, Y1 + 0.15, H), plaster, bevel=0)
    for k, (lo, hi) in enumerate([((SD0 - 0.05, Y1 - 0.03, 0), (SD0, Y1 + 0.17, 2.13)), ((SD1, Y1 - 0.03, 0), (SD1 + 0.05, Y1 + 0.17, 2.13)), ((SD0 - 0.05, Y1 - 0.03, 2.08), (SD1 + 0.05, Y1 + 0.17, 2.13))]):
        box(C, f'Cafe_StoreDoor_Frame_{k}', lo, hi, walnut, bevel=0.005)
    box(C, 'Cafe_Wall_B_header', (-2.5, Y1, 2.46), (2.5, Y1 + 0.15, H), plaster, bevel=0)
    box(C, 'Cafe_Wall_B_pier', (2.07, Y1, 0), (2.5, Y1 + 0.15, 2.46), plaster, bevel=0)
    box(C, 'Cafe_Wall_B_overdoor', (1.13, Y1, 2.12), (2.07, Y1 + 0.15, 2.46), plaster, bevel=0)
    box(C, 'Cafe_Header_Beam', (-2.56, Y1 - 0.04, 2.36), (2.56, Y1 + 0.19, 2.50), walnut, bevel=0.008)
    # Wainscot and skirting round the room.
    for name, lo, hi in [('L', (X0, Y0, 0), (X0 + 0.02, Y1, 0.95)),
                         ('R', (X1 - 0.02, Y0, 0), (X1, Y1, 0.95)), ('Bl', (X0, Y1 - 0.02, 0), (-2.5, Y1, 0.95)), ('Br', (3.57, Y1 - 0.02, 0), (X1, Y1, 0.95)), ('Br0', (2.5, Y1 - 0.02, 0), (2.67, Y1, 0.95))]:
        box(C, f'Cafe_Wainscot_{name}', lo, hi, wood, bevel=0.003)
    for name, lo, hi in [('L', (X0 + 0.02, Y0, 0.95), (X0 + 0.05, Y1, 0.99)), ('R', (X1 - 0.05, Y0, 0.95), (X1 - 0.02, Y1, 0.99)),
                         ('Bl', (X0, Y1 - 0.05, 0.95), (-2.5, Y1 - 0.02, 0.99)), ('Br', (3.57, Y1 - 0.05, 0.95), (X1, Y1 - 0.02, 0.99)), ('Br0', (2.5, Y1 - 0.05, 0.95), (2.67, Y1 - 0.02, 0.99))]:
        box(C, f'Cafe_ChairRail_{name}', lo, hi, walnut, bevel=0.004)
    # Ceiling beams, front to back.
    for k, x in enumerate([-3.2, -1.6, 0.0, 1.6, 3.2, 4.6]):
        box(C, f'Cafe_Beam_{k}', (x - 0.07, Y0, H - 0.2), (x + 0.07, Y1, H), walnut, bevel=0.008)

    # ---- The shuttered window (it opens later in the story) ------------------------
    box(C, 'Cafe_Shutter_Frame_T', (X1 - 0.05, WY0 - 0.05, WZ1), (X1 + 0.02, WY1 + 0.05, WZ1 + 0.06), walnut)
    box(C, 'Cafe_Shutter_Frame_B', (X1 - 0.09, WY0 - 0.08, WZ0 - 0.05), (X1 + 0.02, WY1 + 0.08, WZ0), walnut)
    for k, y in enumerate([WY0 - 0.05, WY1 - 0.01]):
        box(C, f'Cafe_Shutter_Frame_S{k}', (X1 - 0.05, y, WZ0), (X1 + 0.02, y + 0.06, WZ1), walnut)
    # The reveal of the opening, through the wall: the eye must not see the edge of the plaster.
    box(C, 'Cafe_Window_Reveal_B', (X1, WY0, WZ0 - 0.03), (X1 + 0.19, WY1, WZ0), walnut, bevel=0.004)
    box(C, 'Cafe_Window_Reveal_T', (X1, WY0, WZ1), (X1 + 0.19, WY1, WZ1 + 0.03), walnut, bevel=0.004)
    for k, y in enumerate([WY0 - 0.03, WY1]):
        box(C, f'Cafe_Window_Reveal_S{k}', (X1, y, WZ0 - 0.03), (X1 + 0.19, y + 0.03, WZ1 + 0.03), walnut, bevel=0.004)
    # The two leaves and the board behind them are loose pieces: the game swings the leaves open
    # and takes the board away (kitchen/idle/world.js). They stay shut while the light is baked.
    for leaf, (ya, yb) in enumerate([(WY0 + 0.01, (WY0 + WY1) / 2 - 0.005), ((WY0 + WY1) / 2 + 0.005, WY1 - 0.01)]):
        parts = [box(S, f'Cafe_Shutter_{leaf}_stileA', (X1 - 0.035, ya, WZ0), (X1, ya + 0.06, WZ1), wood),
                 box(S, f'Cafe_Shutter_{leaf}_stileB', (X1 - 0.035, yb - 0.06, WZ0), (X1, yb, WZ1), wood)]
        n = 16
        for s in range(n):
            z = WZ0 + 0.03 + s * (WZ1 - WZ0 - 0.06) / n
            parts.append(box(S, f'Cafe_Shutter_{leaf}_slat{s}', (X1 - 0.03, ya + 0.06, z), (X1 - 0.004, yb - 0.06, z + 0.06), wood, bevel=0.003))
        lib.join(parts, f'Cafe_Window_Leaf_{leaf}')
    box(S, 'Cafe_Window_Back', (X1 + 0.10, WY0, WZ0), (X1 + 0.15, WY1, WZ1), dark, bevel=0)
    # Where the window was, two frames: the coast in old prints.
    print_m = mat('CafePrint', A, color=(0.72, 0.66, 0.52), rough=0.9)
    for k, (ya, yb, za, zb) in enumerate([(-6.35, -5.55, 1.35, 2.05), (-5.25, -4.7, 1.45, 2.15)]):
        box(C, f'Cafe_Print_{k}_frame', (X0, ya, za), (X0 + 0.03, yb, zb), walnut, bevel=0.006)
        box(C, f'Cafe_Print_{k}_paper', (X0 + 0.02, ya + 0.07, za + 0.07), (X0 + 0.034, yb - 0.07, zb - 0.07), print_m, bevel=0)

    # ---- The divider between the kitchen and the room ------------------------------
    DX0, DX1 = -2.5, 1.11
    box(C, 'Cafe_Divider_Body', (DX0, -2.40, 0.10), (DX1, -2.02, 1.04), wood, bevel=0.004)
    box(C, 'Cafe_Divider_Plinth', (DX0, -2.36, 0.0), (DX1, -2.04, 0.10), dark, bevel=0.003)
    box(C, 'Cafe_Divider_Top', (DX0 - 0.0, -2.50, 1.04), (DX1 + 0.04, -1.92, 1.085), marble, bevel=0.008)
    cyl(C, 'Cafe_Divider_FootRail', (DX0 + 0.1, -2.50, 0.20), 0.018, DX1 - DX0 - 0.2, brass, axis='X', bevel=0)
    for k, x in enumerate([DX0 + 0.25, (DX0 + DX1) / 2, DX1 - 0.25]):
        cyl(C, f'Cafe_Divider_RailPost_{k}', (x, -2.50, 0.20), 0.012, 0.10, brass, axis='Y', bevel=0)
    col('col_divider', (DX0, -2.50, 0), (DX1 + 0.04, -1.92, 1.1))
    # The half swing door, in the old doorway (x 1.17..2.03): two leaves, hip to chest.
    for k, (xa, xb) in enumerate([(1.185, 1.595), (1.605, 2.015)]):
        g = [box(S, f'Cafe_SwingDoor_{k}_panel', (xa, -2.0, 0.32), (xb, -1.965, 1.22), mat('KitchenWood'), bevel=0.006),
             box(S, f'Cafe_SwingDoor_{k}_rail', (xa, -2.004, 1.16), (xb, -1.961, 1.22), mat('WalnutVeneer'), bevel=0.004),
             box(S, f'Cafe_SwingDoor_{k}_kick', (xa, -2.004, 0.32), (xb, -1.961, 0.40), mat('Brass'), bevel=0.002)]
        o = lib.join(g, f'Cafe_SwingDoor_{k}')
        # Hinged on its outer edge: the origin goes there, so that the game can swing it.
        hinge = Vector((xa if k == 0 else xb, -1.9825, 0.0))
        o.data.transform(__import__('mathutils').Matrix.Translation(-hinge))
        o.location = hinge

    # ---- Furniture ------------------------------------------------------------------
    seats = []

    def seat(name, x, y, z, face):
        e = empty(N, f'seat_{name}', (x, y, z))
        a = math.radians(face)
        e['face'] = [round(-math.sin(a), 4), round(math.cos(a), 4)]      # the way the sitter looks, in x and y
        seats.append(e)

    def chair(name, x, y, face, cushion=fabric):
        """A walnut chair, its back to -Y before turning `face` degrees. The sitter looks to +Y."""
        P = lambda dx, dy: turn(x + dx, y + dy, x, y, face)
        b = lambda n, lo, hi, m, bevel=0.006: box(C, f'{name}_{n}', (x + lo[0], y + lo[1], lo[2]), (x + hi[0], y + hi[1], hi[2]), m, bevel=bevel, rot_z=face, pivot=(x, y, 0))
        for n, (dx, dy) in enumerate([(-0.19, -0.19), (0.19, -0.19), (-0.19, 0.17), (0.19, 0.17)]):
            px, py = P(dx, dy)
            cyl(C, f'{name}_leg{n}', (px, py, 0), 0.016, 0.44 if dy > 0 else 0.86, walnut, top_radius=0.021, segs=12, bevel=0)
        b('frame', (-0.215, -0.215, 0.40), (0.215, 0.20, 0.44), walnut, 0.008)
        b('cushion', (-0.20, -0.19, 0.44), (0.20, 0.19, 0.485), cushion, 0.018)
        b('back', (-0.21, -0.215, 0.68), (0.21, -0.185, 0.88), walnut, 0.012)
        b('backpad', (-0.17, -0.19, 0.70), (0.17, -0.165, 0.86), cushion, 0.01)
        seat(name, x, y, 0.485, face)
        lo = (x - 0.24, y - 0.24, 0)
        col(f'col_{name}', lo, (x + 0.24, y + 0.24, 0.9))

    def table_round(name, x, y, r=0.36):
        cyl(C, f'{name}_base', (x, y, 0), 0.20, 0.025, iron, bevel=0.006)
        cyl(C, f'{name}_stem', (x, y, 0.025), 0.03, 0.69, iron, bevel=0)
        cyl(C, f'{name}_collar', (x, y, 0.69), 0.05, 0.025, brass, bevel=0.004)
        cyl(C, f'{name}_top', (x, y, 0.715), r, 0.035, walnut, bevel=0.008, segs=48)
        col(f'col_{name}', (x - r * 0.8, y - r * 0.8, 0), (x + r * 0.8, y + r * 0.8, 0.75))

    def table_rect(name, lo, hi, legs=True):
        (xa, ya), (xb, yb) = lo, hi
        box(C, f'{name}_top', (xa, ya, 0.715), (xb, yb, 0.755), walnut, bevel=0.01)
        box(C, f'{name}_apron', (xa + 0.06, ya + 0.06, 0.64), (xb - 0.06, yb - 0.06, 0.715), walnut, bevel=0.004)
        for n, (px, py) in enumerate([(xa + 0.08, ya + 0.08), (xb - 0.08, ya + 0.08), (xa + 0.08, yb - 0.08), (xb - 0.08, yb - 0.08)]):
            cyl(C, f'{name}_leg{n}', (px, py, 0), 0.022, 0.64, iron, top_radius=0.028, segs=12, bevel=0)
        col(f'col_{name}', (xa, ya, 0), (xb, yb, 0.76))

    def setting(name, x, y, z=0.755):
        """What a laid table has: a candle on a brass dish."""
        cyl(C, f'{name}_candle_base', (x, y, z - 0.005), 0.035, 0.012, brass, bevel=0.003)
        cyl(C, f'{name}_candle', (x, y, z + 0.007), 0.022, 0.07, cream, bevel=0.004)

    # Tables for two, against the left wall.
    for k, y in enumerate([-3.3, -5.6]):
        table_round(f'Cafe_T2_{k}', X0 + 0.62, y)
        chair(f'Cafe_T2_{k}_a', X0 + 0.62, y - 0.62, 0)
        chair(f'Cafe_T2_{k}_b', X0 + 0.62, y + 0.62, 180)
        setting(f'Cafe_T2_{k}', X0 + 0.62, y)
    # ...and one more by the right wall, near the door.
    table_round('Cafe_T2_2', X1 - 0.62, -8.4)
    chair('Cafe_T2_2_a', X1 - 0.62, -9.02, 0)
    chair('Cafe_T2_2_b', X1 - 0.62, -7.78, 180)
    setting('Cafe_T2_2', X1 - 0.62, -8.4)
    # Tables for four, in the middle of the right half.
    for k, (x, y) in enumerate([(3.2, -3.9), (3.2, -6.3)]):
        table_rect(f'Cafe_T4_{k}', (x - 0.45, y - 0.45), (x + 0.45, y + 0.45))
        for n, (dx, dy, f) in enumerate([(0, -0.78, 0), (0, 0.78, 180), (-0.78, 0, -90), (0.78, 0, 90)]):
            chair(f'Cafe_T4_{k}_{n}', x + dx, y + dy, f, fabric2)
        setting(f'Cafe_T4_{k}', x, y)
    # The lounge for six, by the glass: two sofas face to face, a long low table between them.
    leather = mat('SofaLeather', A, color=(0.20, 0.09, 0.05), rough=0.55, coat=0.15)
    LX0, LX1 = -3.95, -1.85

    def sofa(name, y_back, face):
        sg = 1 if face == 0 else -1          # the sitter looks to +Y (0) or to -Y (180)
        yb, yf = y_back, y_back + sg * 0.86
        lo_y, hi_y = min(yb, yf), max(yb, yf)
        box(C, f'{name}_plinth', (LX0 + 0.04, lo_y + 0.04, 0.0), (LX1 - 0.04, hi_y - 0.04, 0.10), dark, bevel=0.004)
        box(C, f'{name}_base', (LX0, lo_y, 0.10), (LX1, hi_y, 0.30), leather, bevel=0.03)
        box(C, f'{name}_back', (LX0, min(yb, yb + sg * 0.2), 0.28), (LX1, max(yb, yb + sg * 0.2), 0.84), leather, bevel=0.05)
        for k, (xa, xb) in enumerate([(LX0, LX0 + 0.17), (LX1 - 0.17, LX1)]):
            box(C, f'{name}_arm{k}', (xa, lo_y, 0.28), (xb, hi_y, 0.62), leather, bevel=0.05)
        w = (LX1 - LX0 - 0.34) / 3
        for k in range(3):
            xa = LX0 + 0.17 + k * w
            box(C, f'{name}_seat{k}', (xa + 0.008, min(yb + sg * 0.2, yf), 0.28), (xa + w - 0.008, max(yb + sg * 0.2, yf), 0.45), leather, bevel=0.045)
            box(C, f'{name}_pad{k}', (xa + 0.02, min(yb + sg * 0.17, yb + sg * 0.32), 0.44), (xa + w - 0.02, max(yb + sg * 0.17, yb + sg * 0.32), 0.82), fabric if k != 1 else fabric2, bevel=0.05)
            seat(f'{name}_{k}', xa + w / 2, yb + sg * 0.56, 0.45, face)
        col(f'col_{name}', (LX0, lo_y, 0), (LX1, hi_y, 0.85))
    sofa('Cafe_Sofa_a', -9.78, 0)
    sofa('Cafe_Sofa_b', -7.0, 180)
    box(C, 'Cafe_LowTable_top', (LX0 + 0.25, -8.66, 0.38), (LX1 - 0.25, -8.12, 0.42), walnut, bevel=0.01)
    box(C, 'Cafe_LowTable_shelf', (LX0 + 0.33, -8.60, 0.14), (LX1 - 0.33, -8.18, 0.16), walnut, bevel=0.005)
    for n, (px, py) in enumerate([(LX0 + 0.31, -8.60), (LX1 - 0.31, -8.60), (LX0 + 0.31, -8.18), (LX1 - 0.31, -8.18)]):
        box(C, f'Cafe_LowTable_leg{n}', (px - 0.02, py - 0.02, 0), (px + 0.02, py + 0.02, 0.38), iron, bevel=0.004)
    col('col_lowtable', (LX0 + 0.25, -8.66, 0), (LX1 - 0.25, -8.12, 0.42))
    setting('Cafe_LowTable', (LX0 + LX1) / 2, -8.39, 0.42)
    box(C, 'Cafe_Lounge_Rug', (LX0 - 0.15, -9.0, 0.0), (LX1 + 0.15, -7.75, 0.012), mat('LoungeRug', A, color=(0.33, 0.24, 0.17), rough=0.95), bevel=0.004)

    # The bar in the middle of the room, with stools on both sides.
    BX0, BX1, BY0, BY1 = -1.5, 1.5, -6.0, -5.3
    box(C, 'Cafe_Bar_Body', (BX0 + 0.08, BY0 + 0.14, 0.10), (BX1 - 0.08, BY1 - 0.14, 1.02), wood, bevel=0.005)
    box(C, 'Cafe_Bar_Plinth', (BX0 + 0.11, BY0 + 0.17, 0.0), (BX1 - 0.11, BY1 - 0.17, 0.10), dark, bevel=0.003)
    box(C, 'Cafe_Bar_Top', (BX0, BY0, 1.02), (BX1, BY1, 1.065), marble, bevel=0.01)
    for side, y in enumerate([BY0 + 0.05, BY1 - 0.05]):
        cyl(C, f'Cafe_Bar_FootRail_{side}', (BX0 + 0.15, y, 0.22), 0.018, BX1 - BX0 - 0.3, brass, axis='X', bevel=0)
    col('col_bar', (BX0, BY0, 0), (BX1, BY1, 1.07))
    stool_src = 'Kitchen_BarStool_1'
    n = 0
    for y, f in [(BY0 - 0.36, 0), (BY1 + 0.36, 180)]:
        for x in [-1.0, 0.0, 1.0]:
            name = f'Cafe_Stool_{n}'
            parts = lib.copy_from_kitchen(C, stool_src, name, (x, y, 0.0), rot_z=f, material_atlas=A)
            # Keep the stool's own UV0; drop any lightmap UVs it came with.
            for p in parts:
                while len(p.data.uv_layers) > 1:
                    p.data.uv_layers.remove(p.data.uv_layers[-1])
            top = max((Vector(c).z for p in parts for c in [p.matrix_world @ Vector(b) for b in p.bound_box]), default=0.75)
            seat(name, x, y, round(top, 3), f)
            col(f'col_{name}', (x - 0.2, y - 0.2, 0), (x + 0.2, y + 0.2, top))
            n += 1
    # Pendants over the bar and over the divider: the kitchen's own lamp.
    for k, (x, y) in enumerate([(-1.0, -5.65), (0.0, -5.65), (1.0, -5.65), (-1.9, -3.0), (-0.7, -3.0), (0.5, -3.0), (3.2, -3.9), (3.2, -6.3), (-2.9, -8.39), (X0 + 0.62, -3.3), (X0 + 0.62, -5.6), (X1 - 0.62, -8.4)]):
        zb = 2.05
        cyl(C, f'Cafe_Pendant_{k}_rod', (x, y, zb + 0.16), 0.004, H - zb - 0.16, dark, bevel=0, segs=8)
        cyl(C, f'Cafe_Pendant_{k}_socket', (x, y, zb + 0.10), 0.022, 0.07, brass, bevel=0.003, segs=16)
        cyl(C, f'Cafe_Pendant_{k}_shade', (x, y, zb), 0.13, 0.11, dark, top_radius=0.035, bevel=0, segs=32)
        sphere(S, f'Cafe_Pendant_{k}_bulb', (x, y, zb + 0.045), 0.035, bulb)
        light = bpy.data.lights.new(f'Cafe_PendantLight_{k}', 'POINT')
        light.energy = 28
        light.color = (1.0, 0.72, 0.42)
        light.shadow_soft_size = 0.05
        lo = bpy.data.objects.new(f'Cafe_PendantLight_{k}', light)
        lo.location = (x, y, zb - 0.02)
        bpy.data.collections[lib.REF].objects.link(lo)

    # The television, on the wall at the right of the kitchen opening.
    TX, TZ = 4.38, 1.95
    box(C, 'Cafe_TV_Case', (TX - 0.64, Y1 - 0.06, TZ - 0.38), (TX + 0.64, Y1 - 0.02, TZ + 0.38), iron, bevel=0.006)
    quad(S, 'Cafe_TV_Screen', [(TX + 0.61, Y1 - 0.062, TZ - 0.35), (TX - 0.61, Y1 - 0.062, TZ - 0.35), (TX - 0.61, Y1 - 0.062, TZ + 0.35), (TX + 0.61, Y1 - 0.062, TZ + 0.35)], screen, uv=1.0)
    # The menu board, at the left of it.
    box(C, 'Cafe_Menu_Frame', (-4.0, Y1 - 0.045, 1.25), (-2.75, Y1 - 0.02, 2.35), walnut, bevel=0.008)
    box(C, 'Cafe_Menu_Board', (-3.94, Y1 - 0.05, 1.31), (-2.81, Y1 - 0.04, 2.29), mat('Chalkboard', A, color=(0.025, 0.03, 0.028), rough=0.9), bevel=0)
    # A sideboard under the television: cups, the water, a plant.
    box(C, 'Cafe_Sideboard_Body', (3.8, Y1 - 0.46, 0.10), (5.0, Y1 - 0.02, 0.86), wood, bevel=0.005)
    box(C, 'Cafe_Sideboard_Plinth', (3.83, Y1 - 0.43, 0.0), (4.97, Y1 - 0.04, 0.10), dark, bevel=0.003)
    box(C, 'Cafe_Sideboard_Top', (3.77, Y1 - 0.5, 0.86), (5.03, Y1 - 0.02, 0.90), walnut, bevel=0.008)
    col('col_sideboard', (3.77, Y1 - 0.5, 0), (5.03, Y1, 0.9))
    for k, src in enumerate(['Kitchen_Plant', 'Kitchen_Vase']):
        found = next((o.name for o in bpy.data.collections[lib.REF].objects if o.name.startswith(src) and o.parent is None), None)
        if found:
            lib.copy_from_kitchen(C, found, f'Cafe_Sideboard_Deco_{k}', (4.05 + k * 0.7, Y1 - 0.26, 0.90), material_atlas=A)

    # ---- The front: glass from a low wall to the ceiling, the doors in the middle -----
    DOOR0, DOOR1 = 0.3, 1.9
    posts = [X0, -2.7, -1.2, DOOR0, DOOR1, 3.4, X1]
    box(C, 'Cafe_Front_Lintel', (X0 - 0.15, Y0 - 0.15, 2.78), (X1 + 0.15, Y0, H), plaster, bevel=0)
    box(C, 'Cafe_Front_LintelTrim', (X0, Y0 - 0.17, 2.72), (X1, Y0 + 0.02, 2.80), walnut, bevel=0.006)
    for k, x in enumerate(posts):
        box(C, f'Cafe_Front_Post_{k}', (x - 0.06, Y0 - 0.14, 0), (x + 0.06, Y0 - 0.02, 2.72), walnut, bevel=0.006)
    for k in range(len(posts) - 1):
        xa, xb = posts[k] + 0.06, posts[k + 1] - 0.06
        if posts[k] == DOOR0:
            box(C, 'Cafe_Front_Threshold', (xa, Y0 - 0.15, -0.02), (xb, Y0, 0.012), brass, bevel=0.003)
            quad(S, 'Cafe_Front_Transom', [(xa, Y0 - 0.08, 2.15), (xb, Y0 - 0.08, 2.15), (xb, Y0 - 0.08, 2.72), (xa, Y0 - 0.08, 2.72)], glass)
            box(C, 'Cafe_Front_DoorHead', (xa, Y0 - 0.12, 2.10), (xb, Y0 - 0.04, 2.16), walnut, bevel=0.004)
            continue
        box(C, f'Cafe_Front_Sill_{k}', (xa, Y0 - 0.15, 0), (xb, Y0, 0.5), plaster, bevel=0)
        box(C, f'Cafe_Front_SillCap_{k}', (xa - 0.02, Y0 - 0.17, 0.5), (xb + 0.02, Y0 + 0.06, 0.54), walnut, bevel=0.006)
        quad(S, f'Cafe_Front_Glass_{k}', [(xa, Y0 - 0.08, 0.54), (xb, Y0 - 0.08, 0.54), (xb, Y0 - 0.08, 2.72), (xa, Y0 - 0.08, 2.72)], glass)
        col(f'col_front_{k}', (xa - 0.1, Y0 - 0.2, 0), (xb + 0.1, Y0 + 0.08, 2.7))
    # The doors stand open, folded back against the glass outside.
    for k, (hx, sgn) in enumerate([(DOOR0 + 0.06, -1), (DOOR1 - 0.06, 1)]):
        xa, xb = (hx - 0.74, hx) if sgn < 0 else (hx, hx + 0.74)
        y = Y0 - 0.2
        for n, (lo, hi) in enumerate([((xa, y - 0.02, 0.02), (xa + 0.06, y + 0.02, 2.08)), ((xb - 0.06, y - 0.02, 0.02), (xb, y + 0.02, 2.08)),
                                      ((xa, y - 0.02, 0.02), (xb, y + 0.02, 0.22)), ((xa, y - 0.02, 2.0), (xb, y + 0.02, 2.08))]):
            box(C, f'Cafe_MainDoor_{k}_frame{n}', lo, hi, walnut, bevel=0.005)
        quad(S, f'Cafe_MainDoor_{k}_glass', [(xa + 0.06, y, 0.22), (xb - 0.06, y, 0.22), (xb - 0.06, y, 2.0), (xa + 0.06, y, 2.0)], glass)
        cyl(C, f'Cafe_MainDoor_{k}_pull', ((xa + 0.12) if sgn > 0 else (xb - 0.12), y - 0.05, 0.95), 0.012, 0.32, brass, bevel=0)

    # ---- The terrace, for now a slab: the cliff and the sea come with the outside -----
    box(C, 'Cafe_Terrace', (X0 - 2.0, Y0 - 4.0, -0.14), (X1 + 2.0, Y0, -0.02), stone, bevel=0)

    # ---- The storeroom, behind the room and beside the kitchen ---------------------
    R = bpy.data.collections.new('CafeStore')
    bpy.context.scene.collection.children.link(R)
    M2 = lambda base, **new: mat(base, 'Store', **new)
    sp, sw, sd, sb = M2('ClayPlaster'), M2('KitchenWood'), M2('EspressoDark'), M2('Brass')
    conc = M2('StoreConcrete', color=(0.30, 0.29, 0.27), rough=0.9)
    burlap = M2('StoreBurlap', color=(0.46, 0.34, 0.19), rough=0.97)
    burlap2 = M2('StoreBurlapPale', color=(0.58, 0.47, 0.30), rough=0.97)
    card = M2('StoreCardboard', color=(0.50, 0.37, 0.24), rough=0.9)
    crate = M2('StoreCrate', color=(0.40, 0.27, 0.15), rough=0.8)
    rack = M2('StoreSteel', color=(0.25, 0.26, 0.27), rough=0.5, metal=0.0)
    # The logistics room: it goes past the room's right wall and further back than the kitchen.
    SX0, SX1, SY0, SY1, SH = 2.62, 7.6, Y1 + 0.15, 3.4, 2.6
    DY = SY1 - 2.0                       # how far back the far wall went, when the room grew
    box(R, 'Store_Floor', (SX0 - 0.1, SY0 - 0.15, -0.12), (SX1, SY1, 0.0), conc, bevel=0)
    box(R, 'Store_Ceiling', (SX0 - 0.1, SY0, SH), (SX1 + 0.15, SY1 + 0.15, SH + 0.65), sp, bevel=0)
    box(R, 'Store_Wall_L', (SX0 - 0.1, SY0, 0), (SX0, SY1 + 0.15, SH), sp, bevel=0)
    box(R, 'Store_Wall_R', (SX1, SY0 - 0.15, 0), (SX1 + 0.15, SY1 + 0.15, SH + 0.65), sp, bevel=0)
    box(R, 'Store_Wall_B', (SX0 - 0.1, SY1, 0), (SX1, SY1 + 0.15, SH), sp, bevel=0)
    box(R, 'Store_Wall_F', (X1, SY0 - 0.15, 0), (SX1, SY0, SH + 0.65), sp, bevel=0)      # the front of what sticks out
    # The sliding door is fitted at runtime in kitchen/fx/storeroom.js.
    # Steel shelving along the right wall.
    for k, y in enumerate([-1.55, -0.45, 0.65, 1.75, 2.85]):
        for x in (SX1 - 0.48, SX1 - 0.06):
            box(R, f'Store_Rack_post_{k}_{x}', (x - 0.02, y - 0.02, 0), (x + 0.02, y + 0.02, 2.2), rack, bevel=0.003)
    for k, z in enumerate([0.25, 0.85, 1.45, 2.05]):
        box(R, f'Store_Rack_shelf_{k}', (SX1 - 0.495, -1.565, z), (SX1 - 0.045, 2.865, z + 0.03), rack, bevel=0.003)
    col('col_store_rack', (SX1 - 0.52, -1.6, 0), (SX1, 2.9, 2.2))
    rng = __import__('random').Random(4)

    # Keep the stock in the baked batches. UV0 wraps a woven stamp across
    # the broad side facing the aisle. UV1 will hold the baked room light.
    def sack(name, x, y, z, m, size, on_rack=False):
        w, d, h = size
        o = sphere(R, name, (0, 0, 0), 1.0, m, segs=14)
        mesh = o.data
        # A compressed body with pinched ends. The 14-segment sphere
        # doesn't touch +/-1 on both axes, so normalize its actual span.
        span = [max(abs(v.co[k]) for v in mesh.vertices) for k in range(3)]
        def square(a):
            return math.copysign(abs(a)**0.60, a)
        uv = []
        for v in mesh.vertices:
            u, t, a = [square(v.co[k] / span[k]) for k in range(3)]
            end = u if w > d else t
            v.co = (x + u*w/2, y + t*d/2, z + h*(1 + a*(1 - 0.18*end**6))/2)
            side, facing = (-t, -u) if on_rack else (u, -t)
            uv.append((0.5 + 0.5*side, 0.43 - 0.37*a + 0.07*facing))
        mesh.normals_split_custom_set_from_vertices([v.co * 0 for v in mesh.vertices])
        for j, loop in enumerate(mesh.loops):
            mesh.uv_layers[0].data[j].uv = uv[loop.vertex_index]
        mesh.update()

    for k, z in enumerate([0.25, 0.85, 1.45]):
        for n, y in enumerate([-1.25, -0.6, 0.1, 0.75, 1.4, 2.0, 2.55]):
            if (k + n) % 3 == 0:
                box(R, f'Store_Box_{k}_{n}', (SX1 - 0.46, y - 0.2, z + 0.03), (SX1 - 0.08, y + 0.2, z + 0.03 + 0.26 + 0.1 * ((k + n) % 2)), card, bevel=0.006)
            else:
                sack(f'Store_RackSack_{k}_{n}', SX1 - 0.27, y, z + 0.03, burlap if (k + n) % 2 else burlap2, (0.37, 0.52, 0.18), True)
    # Sacks of green coffee on pallets, against the back wall.
    for pal, px in enumerate([3.25, 4.1, 4.98]):
        for sl in range(5):
            box(R, f'Store_Pallet_{pal}_slat{sl}', (px - 0.42, DY + 1.12 + sl * 0.17, 0.09), (px + 0.42, DY + 1.24 + sl * 0.17, 0.115), crate, bevel=0.003)
        for sl, dx in enumerate([-0.38, 0.0, 0.38]):
            box(R, f'Store_Pallet_{pal}_foot{sl}', (px + dx - 0.04, DY + 1.12, 0), (px + dx + 0.04, DY + 1.92, 0.09), crate, bevel=0.003)
        layers = 4 - pal
        for ly in range(layers):
            for n in range(2):
                yy = DY + (1.32 + n * 0.4 if ly % 2 == 0 else 1.52)
                xx = px if ly % 2 == 0 else px - 0.2 + n * 0.4
                size = (0.70, 0.385, 0.19) if ly % 2 == 0 else (0.37, 0.67, 0.19)
                sack(f'Store_Sack_{pal}_{ly}_{n}', xx + rng.uniform(-0.009, 0.009), yy, 0.115 + ly * 0.19, burlap if (ly + n + pal) % 3 else burlap2, size)
    sack('Store_Sack_top', 4.98, 2.92, 0.495, burlap, (0.70, 0.385, 0.19))
    col('col_store_pallets', (2.8, DY + 1.05, 0), (5.45, SY1, 1.0))

    # Receiving area along the return wall. The threshold and the route
    # to the switches stay clear, even when Beto is at his desk.
    for k, (x, base, width) in enumerate([(6.51, 0, 0.50), (6.51, 0.45, 0.42), (6.005, 0, 0.36)]):
        r = width / 2
        height = width * 0.9
        y = -1.45
        box(R, f'Store_Crate_{k}', (x-r, y-r, base), (x+r, y+r, base+height), crate, bevel=0.006)
        for side in (-1, 1):
            # Narrow cleats recess the handle on each end.
            for q in (-1, 1):
                left = x + q*(r-0.038)
                box(R, f'Store_Cleat_{k}_{side}_{q}', (left-0.021, y+side*r-0.009, base+0.004),
                    (left+0.021, y+side*r+0.009, base+height-0.004), sw, bevel=0.002)
            box(R, f'Store_Slot_{k}_{side}', (x-0.059, y+side*r-0.002, base+height-0.093),
                (x+0.059, y+side*r+0.002, base+height-0.066), sd, bevel=0.001)
    col('col_store_crates', (5.805, -1.73, 0), (6.785, -1.19, 0.83))
    box(R, 'Store_Parcel_0', (5.205, -1.7, 0), (5.655, -1.3, 0.30), card, bevel=0.008)
    box(R, 'Store_Parcel_1', (5.28, -1.7, 0.30), (5.58, -1.3, 0.54), card, bevel=0.008)
    col('col_store_parcels', (4.96, -1.79, 0), (5.72, -1.27, 0.54))
    sack('Store_Sack_floor', 2.95, 1.73, 0, burlap2, (0.46, 0.67, 0.20))
    sack('Store_Sack_floor2', 2.90, 1.76, 0.2, burlap, (0.46, 0.67, 0.20))
    col('col_store_floorsacks', (2.655, 1.39, 0), (3.225, 2.11, 0.4))

    # Beto's desk faces the door. His own stool is not a customer seat.
    box(R, 'Store_Desk_top', (3.05, 0.67, 0.72), (4.05, 1.19, 0.755), sw, bevel=0.006)
    for n, (px, py) in enumerate([(3.09, 0.71), (3.09, 1.15), (4.01, 0.71), (4.01, 1.15)]):
        box(R, f'Store_Desk_leg{n}', (px - 0.02, py - 0.02, 0), (px + 0.02, py + 0.02, 0.72), sd, bevel=0.003)
    paper = M2('StorePaper', color=(0.78, 0.74, 0.64), rough=0.9)
    ledger = M2('StoreLedger', color=(0.10, 0.16, 0.12), rough=0.7)
    box(R, 'Store_Ledger', (3.4, 0.77, 0.755), (3.72, 1.01, 0.785), ledger, bevel=0.004, rot_z=12)
    box(R, 'Store_Pages', (3.413, 0.768, 0.762), (3.709, 1.012, 0.778), paper, bevel=0.002, rot_z=12)
    box(R, 'Store_Papers', (3.12, 0.755, 0.755), (3.32, 0.985, 0.765), paper, bevel=0, rot_z=-7)
    cyl(R, 'Store_Mug', (3.95, 1.0, 0.755), 0.04, 0.085, M2('Crema3'), bevel=0.004, segs=20)
    cyl(R, 'Store_Coffee', (3.95, 1.0, 0.839), 0.036, 0.002, sd, bevel=0, segs=20)
    cyl(R, 'Store_DeskLamp_base', (3.95, 0.79, 0.755), 0.06, 0.015, sd, bevel=0.003)
    cyl(R, 'Store_DeskLamp_stem', (3.95, 0.79, 0.77), 0.008, 0.28, sb, bevel=0, segs=8)
    cyl(R, 'Store_DeskLamp_shade', (3.95, 0.79, 1.03), 0.09, 0.07, M2('StoreLampGreen', color=(0.04, 0.16, 0.10), rough=0.4), top_radius=0.05, bevel=0, segs=20)
    sphere(S, 'Store_DeskLamp_bulb', (3.95, 0.79, 1.035), 0.022, bulb)
    col('col_store_desk', (3.03, 0.65, 0), (4.07, 1.21, 0.8))
    cyl(R, 'Store_Stool_seat', (3.65, 1.53, 0.46), 0.16, 0.03, sw, bevel=0.006, segs=20)
    for q in range(3):
        qa = math.radians(30 + q * 120)
        cyl(R, f'Store_Stool_leg{q}', (3.65 + math.cos(qa) * 0.12, 1.53 + math.sin(qa) * 0.12, 0), 0.014, 0.46, sd, bevel=0, segs=8)
    col('col_store_stool', (3.36, 1.30, 0), (3.94, 1.76, 0.49))
    # Broom and the two bare bulbs on their flexes.
    cyl(R, 'Store_Broom', (5.05, -1.68, 0.02), 0.012, 1.35, sw, bevel=0, segs=8)
    box(R, 'Store_Broom_head', (4.99, -1.78, 0.0), (5.13, -1.58, 0.06), crate, bevel=0.01)
    for k, (bx, by) in enumerate([(3.9, 0.3), (6.0, 1.1)]):
        tag = '' if k == 0 else f'_{k}'
        cyl(R, f'Store_Bulb{tag}_flex', (bx, by, 2.15), 0.004, SH - 2.15, sd, bevel=0, segs=6)
        cyl(R, f'Store_Bulb{tag}_socket', (bx, by, 2.1), 0.018, 0.05, sb, bevel=0.002, segs=12)
        sphere(S, f'Store_Bulb{tag}', (bx, by, 2.07), 0.035, bulb)

    # The light board, on the far wall: the café has no light until somebody mends it
    # (kitchen/idle/world.js opens its door, throws its switches and lights its lamp).
    FX0, FX1, FZ0, FZ1, FY = 6.0, 6.6, 1.0, 1.8, SY1
    enamel = M2('StoreBoardEnamel', color=(0.33, 0.38, 0.36), rough=0.55)
    inside = M2('StoreBoardInside', color=(0.07, 0.07, 0.075), rough=0.8)
    box(R, 'Store_FuseBox_back', (FX0, FY - 0.035, FZ0), (FX1, FY, FZ1), inside, bevel=0)
    for n, (lo, hi) in enumerate([((FX0, FY - 0.16, FZ0), (FX0 + 0.02, FY, FZ1)), ((FX1 - 0.02, FY - 0.16, FZ0), (FX1, FY, FZ1)),
                                  ((FX0, FY - 0.16, FZ0), (FX1, FY, FZ0 + 0.02)), ((FX0, FY - 0.16, FZ1 - 0.02), (FX1, FY, FZ1))]):
        box(R, f'Store_FuseBox_side{n}', lo, hi, enamel, bevel=0.003)
    for n, z in enumerate([1.30, 1.56]):
        box(R, f'Store_FuseBox_rail{n}', (FX0 + 0.05, FY - 0.05, z), (FX1 - 0.05, FY - 0.035, z + 0.03), rack, bevel=0)
    # Old porcelain fuse holders on the upper rail, the cables down to the main switch.
    for n in range(4):
        x = FX0 + 0.115 + n * 0.123
        box(R, f'Store_FuseBox_holder{n}', (x - 0.035, FY - 0.075, 1.52), (x + 0.035, FY - 0.035, 1.66), M2('StorePorcelain', color=(0.80, 0.77, 0.70), rough=0.5), bevel=0.006)
        cyl(R, f'Store_FuseBox_wire{n}', (x, FY - 0.045, 1.33), 0.006, 0.19, M2('StoreWire', color=(0.45, 0.07, 0.05), rough=0.6) if n % 2 else sd, bevel=0, segs=6)
    for n, x in enumerate([FX0 + 0.14, FX1 - 0.14]):
        cyl(R, f'Store_FuseBox_conduit{n}', (x, FY - 0.045, FZ1), 0.017, SH - FZ1, rack, bevel=0, segs=10)
    box(R, 'Store_FuseBox_plate', (FX0 + 0.08, FY - 0.045, 1.06), (FX0 + 0.30, FY - 0.035, 1.16), M2('StorePaper'), bevel=0)
    # Loose: the door (hinged at the left), the four switches, the main lever and the pilot lamp.
    fuse_m = mat('FuseBlack', color=(0.05, 0.05, 0.055), rough=0.5)
    door_m = mat('FuseEnamel', color=(0.33, 0.38, 0.36), rough=0.55)
    g = [box(S, 'fd_panel', (FX0 - 0.012, FY - 0.178, FZ0 - 0.012), (FX1 + 0.012, FY - 0.16, FZ1 + 0.012), door_m, bevel=0.004),
         box(S, 'fd_latch', (FX1 - 0.07, FY - 0.195, 1.36), (FX1 - 0.03, FY - 0.178, 1.44), mat('Brass'), bevel=0.004)]
    o = lib.join(g, 'Store_FuseBox_Door')
    hinge = Vector((FX0 - 0.012, FY - 0.169, 0.0))
    o.data.transform(__import__('mathutils').Matrix.Translation(-hinge))
    o.location = hinge
    for n in range(4):
        x = FX0 + 0.115 + n * 0.123
        o = box(S, f'Store_Fuse_{n}', (x - 0.022, FY - 0.115, 1.555), (x + 0.022, FY - 0.075, 1.625), fuse_m, bevel=0.005)
        at = Vector((x, FY - 0.075, 1.59))
        o.data.transform(__import__('mathutils').Matrix.Translation(-at))
        o.location = at
    o = lib.join([box(S, 'fm_arm', (FX0 + 0.42, FY - 0.10, 1.18), (FX0 + 0.45, FY - 0.045, 1.36), mat('Brass'), bevel=0.003),
                  box(S, 'fm_grip', (FX0 + 0.385, FY - 0.125, 1.33), (FX0 + 0.485, FY - 0.085, 1.37), fuse_m, bevel=0.008)], 'Store_Fuse_Main')
    at = Vector((FX0 + 0.435, FY - 0.06, 1.18))
    o.data.transform(__import__('mathutils').Matrix.Translation(-at))
    o.location = at
    box(R, 'Store_FuseBox_lampbase', ((FX0 + FX1) / 2 - 0.03, FY - 0.05, FZ1 + 0.06), ((FX0 + FX1) / 2 + 0.03, FY, FZ1 + 0.12), enamel, bevel=0.004)
    sphere(S, 'Store_FuseBox_Lamp', ((FX0 + FX1) / 2, FY - 0.06, FZ1 + 0.09), 0.022, mat('FuseLamp', color=(0.8, 0.08, 0.05), rough=0.3, emission=(1.0, 0.1, 0.05), strength=2.0))
    empty(N, 'anc_fusebox', ((FX0 + FX1) / 2, FY - 0.16, (FZ0 + FZ1) / 2))
    for name, at, e in (('Store_BulbLight', (3.9, 0.3, 2.0), 22), ('Store_BulbLight_1', (6.0, 1.1, 2.0), 22), ('Store_DeskLight', (3.935, 0.815, 0.98), 4)):
        light = bpy.data.lights.new(name, 'POINT')
        light.energy = e
        light.color = (1.0, 0.70, 0.40)
        light.shadow_soft_size = 0.04
        lo = bpy.data.objects.new(name, light)
        lo.location = at
        bpy.data.collections[lib.REF].objects.link(lo)
    e = empty(N, 'anc_beto', (3.65, 1.53, 0))
    e['face'] = [0, -1]
    e['seated'] = True

    # ---- What the years left: gone as the café comes back to life -------------------
    # (kitchen/idle/life.js shows each `Cafe_Mess_<level>_*` until the reputation reaches <level>.)
    sheet = mat('MessSheet', color=(0.78, 0.76, 0.70), rough=0.95)
    box_m = mat('MessCardboard', color=(0.50, 0.37, 0.24), rough=0.9)
    paper = mat('MessNewspaper', color=(0.70, 0.67, 0.58), rough=0.95)
    mess = []
    mess.append(lib.join([box(S, 'm', (LX0 - 0.06, -9.86, 0.0), (LX1 + 0.06, -8.84, 0.92), sheet, bevel=0.09)], 'Cafe_Mess_1_SheetA'))
    mess.append(lib.join([box(S, 'm', (LX0 - 0.06, -7.94, 0.0), (LX1 + 0.06, -6.92, 0.92), sheet, bevel=0.09)], 'Cafe_Mess_1_SheetB'))
    mess.append(lib.join([box(S, 'm1', (-0.5, -4.6, 0), (0.1, -4.1, 0.42), box_m, bevel=0.01, rot_z=14), box(S, 'm2', (-0.42, -4.55, 0.42), (0.02, -4.15, 0.78), box_m, bevel=0.01, rot_z=-9),
                          box(S, 'm3', (0.2, -4.5, 0), (0.7, -4.05, 0.36), box_m, bevel=0.01, rot_z=-20)], 'Cafe_Mess_1_Boxes'))
    mess.append(lib.join([quad(S, f'n{k}', [(xa, Y0 - 0.06, za), (xa + 0.62, Y0 - 0.06, za + 0.03), (xa + 0.6, Y0 - 0.06, za + 0.85), (xa - 0.02, Y0 - 0.06, za + 0.82)], paper)
                          for k, (xa, za) in enumerate([(-3.9, 0.7), (-3.2, 1.2), (-2.3, 0.75), (-0.9, 1.0), (2.2, 0.8), (2.8, 1.4), (3.9, 0.9), (4.4, 1.5)])], 'Cafe_Mess_2_Newspapers'))
    mess.append(lib.join([box(S, 'm', (3.2 - 0.62, -6.3 - 0.62, 0.0), (3.2 + 0.62, -6.3 + 0.62, 1.0), sheet, bevel=0.1)], 'Cafe_Mess_2_SheetTable'))
    mess.append(lib.join([box(S, 'm1', (4.3, -4.9, 0), (4.95, -4.3, 0.5), box_m, bevel=0.01, rot_z=6), box(S, 'm2', (4.4, -4.85, 0.5), (4.9, -4.4, 0.9), box_m, bevel=0.01, rot_z=-12),
                          cyl(S, 'm3', (4.0, -4.4, 0), 0.16, 0.3, mat('MessBucket', color=(0.25, 0.32, 0.40), rough=0.5), top_radius=0.19, bevel=0, segs=20)], 'Cafe_Mess_3_Corner'))
    mess.append(lib.join([box(S, 'm', (BX0 - 0.05, BY0 - 0.6, 0.0), (BX0 + 1.6, BY1 + 0.6, 1.12), sheet, bevel=0.1)], 'Cafe_Mess_3_SheetBar'))

    # ---- Anchors: where people come in, and how they get to their seats ---------------
    empty(N, 'anc_door_main', ((DOOR0 + DOOR1) / 2, Y0 - 1.2, 0))
    empty(N, 'anc_door_inside', ((DOOR0 + DOOR1) / 2, Y0 + 0.9, 0))
    empty(N, 'anc_pass', (-0.7, -2.95, 0))               # in front of the divider: where a waiter stands
    empty(N, 'anc_tv', (TX, Y1 - 0.07, TZ))
    for name, lo, hi in colliders:
        o = box(N, name, lo, hi, mat('Collider', color=(1, 0, 1)), bevel=0)
        o.hide_render = True
    walk = [('walk_salon', (X0 + 0.25, Y0 + 0.2), (X1 - 0.25, Y1 - 0.55)), ('walk_doorway', (1.22, -2.6), (1.98, -1.4)), ('walk_storedoor', (2.86, -2.7), (3.38, -1.3)), ('walk_store', (2.95, -1.6), (7.0, 2.4)),
            ('walk_frontdoor', (DOOR0 + 0.2, Y0 - 0.6), (DOOR1 - 0.2, Y0 + 0.4)), ('walk_terrace', (X0 - 1.6, Y0 - 3.6), (X1 + 1.6, Y0 - 0.35))]
    for name, lo, hi in walk:
        e = empty(N, name, ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0))
        e['rect'] = [lo[0], lo[1], hi[0], hi[1]]

    finish(C, S, N)


def finish(C, S, N):
    # What the room hides of the kitchen while the light is baked: its front wall and its door.
    for name in ['Kitchen_Wall_Front', 'Kitchen_DoorLeaf', 'Kitchen_DoorHandle', 'Kitchen_Baseboard_FrontL']:
        o = bpy.data.objects.get(name)
        if o:
            o.hide_render = True
    lib.daylight(bpy.data.collections[lib.REF])

    groups = [('Salon', [o for o in C.objects if o.type == 'MESH'], 1.0), ('Store', [o for o in bpy.data.collections['CafeStore'].objects if o.type == 'MESH'], 0.5)]
    statics = groups[0][1] + groups[1][1]
    loose = [o for o in S.objects if o.type == 'MESH']
    print(f'[cafe] {len(statics)} lightmapped pieces, {len(loose)} loose, {len([o for o in N.objects])} nodes')
    lib.setup_cycles(int(arg('--samples', 64)))

    if arg('--preview'):
        for o in loose:
            if 'Glass' in o.name or 'Transom' in o.name or 'glass' in o.name:
                o.hide_render = True
        cam = bpy.data.cameras.new('Preview')
        cam.lens = 18
        co = bpy.data.objects.new('Preview', cam)
        bpy.context.scene.collection.objects.link(co)
        views = {'a': ((4.6, -9.4, 1.7), (-1.0, -4.0, 1.1)), 'b': ((0.0, -0.6, 1.6), (0.6, -7.0, 1.0)), 'c': ((-3.6, -2.6, 1.7), (2.0, -8.0, 0.9)), 'd': ((1.1, -12.5, 1.7), (1.1, -5, 1.4)),
                 # the logistics room and its light board, the window of the room, the wall where it was
                 'e': ((3.1, -1.3, 1.6), (6.3, 3.3, 1.3)), 'f': ((1.6, -6.2, 1.6), (5.2, -6.2, 1.55)), 'g': ((0.5, -5.4, 1.6), (-4.2, -5.4, 1.5)), 'h': ((6.9, -1.2, 1.6), (4.6, 3.0, 0.9))}
        sc = bpy.context.scene
        sc.camera = co
        sc.render.resolution_x, sc.render.resolution_y = 960, 540
        sc.cycles.samples = int(arg('--samples', 48))
        sc.view_settings.view_transform = 'AgX'
        for tag in (arg('--views', 'a,b,c')).split(','):
            eye, look = views[tag]
            co.location = eye
            d = Vector(look) - Vector(eye)
            co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = arg('--preview').replace('.png', f'_{tag}.png')
            bpy.ops.render.render(write_still=True)
        return

    manifest = {'version': 4.1, 'channel': 1, 'colorSpace': 'srgb', 'encoding': 'linear_scaled_srgb', 'atlases': {}, 'materials': {}}
    # One mesh per material, before the bake: few draw calls, a bake of a dozen objects and not of
    # hundreds, and every face still has its own lightmap texel.
    joined = []
    for o in loose:
        o.hide_render = not o.name.startswith('Cafe_Window')      # glass would shade the room; bulbs are lit by their lamps
    for tag, objs, scale in groups:
        by_mat = {}
        for o in objs:
            if len(o.material_slots) == 1:
                by_mat.setdefault(o.material_slots[0].material.name, []).append(o)
                continue
            for x in bpy.context.selected_objects:
                x.select_set(False)
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.mesh.separate(type='MATERIAL')
            for p in bpy.context.selected_objects:
                by_mat.setdefault(p.material_slots[0].material.name, []).append(p)
        group = [lib.join(v, f'Cafe_{name}') for name, v in by_mat.items()]
        for name in by_mat:
            manifest['materials'][name] = f'LM_{tag}'
        lib.lightmap_uvs(group)
        if '--no-bake' not in ARGS:
            entry = lib.bake_atlas(group, tag, int(int(arg('--lm', 4096)) * scale), os.path.join(ROOT, 'models', 'cafe_lightmaps'))
            entry['file'] = 'cafe_lightmaps/' + os.path.basename(entry['file'])
            manifest['atlases'][f'LM_{tag}'] = entry
        joined += group
    for o in loose:
        o.hide_render = False
    nodes = [o for o in N.objects]
    for o in nodes:
        if o.type == 'MESH':
            o.hide_render = False
    lib.export_glb(joined + loose + nodes, os.path.join(ROOT, 'models', 'cafe.glb'))
    with open(os.path.join(ROOT, 'models', 'cafe_lightmaps.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    print('[cafe] written', os.path.getsize(os.path.join(ROOT, 'models', 'cafe.glb')) // 1024, 'KB')


main()
