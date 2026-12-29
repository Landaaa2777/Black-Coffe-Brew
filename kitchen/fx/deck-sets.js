/* The bistro sets of the floor upstairs, on the deck of the lookout (fx/lookout.js): where each
   one stands, what of it is in the way, and the shade it throws on the paving. The meshes are
   idle/upstairs.js's; who sits here is idle/customers.js's business.
   Metres, +Z to the sea, heights over the deck. */

// [x, z, turn]: the table with its mast, and the line its two chairs face each other along.
// Two rows with an aisle between them, clear of the landing, the benches and the railings; a
// turn stays within 30 degrees of an axis, so a seat never falls inside its table's box.
export const SETS = [
  [-2.55, 4.75, 0.3], [0.35, 4.7, 1.45], [3.15, 4.8, -0.25],
  [-2.0, 7.15, 0.15], [0.6, 7.1, -0.1], [3.45, 7.15, -0.4],
];
export const TABLE = 0.74, SEAT = 0.46;       // the top of a table, and of a seat
const APART = 0.62;           // from the mast to the middle of a seat
const ROUND = 0.36, CHAIR = 0.25;   // what a table and a chair take of the floor, as circles
const RIM = 2.0, TIP = 2.44, TIED = 1.33;     // the canvas: its rim open, its top, its hem when shut
const SPAN = 1.035;           // from the mast to the middle of an edge of the open canvas

// Each chair faces its table. The names read like the seats of models/cafe.glb.
export const CHAIRS = SETS.flatMap(([x, z, turn], set) => [1, -1].map((side, n) => {
  const fx = -side * Math.cos(turn), fz = -side * Math.sin(turn);
  return { name: `seat_Up_T2_${set}_${'ab'[n]}`, x: x - fx * APART, z: z - fz * APART, fx, fz };
}));

// Nobody walks through a table or a chair. `body`: half the width of whoever asks.
export function setsClear(x, z, body = 0.3) {
  for (const [a, b] of SETS) if ((x - a) ** 2 + (z - b) ** 2 < (ROUND + body) ** 2) return false;
  for (const c of CHAIRS) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (CHAIR + body) ** 2) return false;
  return true;
}
// The same as boxes, for the customers' ways (idle/customers.js): the square inside a round top.
const box = (x, z, r) => ({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
export const setBoxes = (body) => [...SETS.map(([x, z]) => box(x, z, 0.3 + body)), ...CHAIRS.map((c) => box(c.x, c.z, CHAIR + body))];

// What stands still shades the paving for good (lookout.js › shadowField, at `y`): the foot,
// column and top of each table, the mast up to the canvas, the seat, legs and back of each chair.
export function castSets(shadow, y) {
  const post = (x, z, from, to, w) => shadow.cast([x, y + from, z], [x, y + to, z], w, w);
  for (const [x, z] of SETS) {
    post(x, z, 0.02, 0.02, 0.46);
    post(x, z, 0.05, 0.7, 0.07);
    post(x, z, 0.72, 0.72, 2 * ROUND);
    post(x, z, TABLE, TIED, 0.042);
  }
  for (const c of CHAIRS) {
    const sx = -c.fz * 0.17, sz = c.fx * 0.17;        // half the width of the seat, across it
    post(c.x, c.z, 0.45, 0.45, 0.4);
    for (const side of [-1, 1]) {
      const bx = c.x - c.fx * 0.2 + side * sx, bz = c.z - c.fz * 0.2 + side * sz;
      post(c.x + c.fx * 0.19 + side * sx, c.z + c.fz * 0.19 + side * sz, 0, 0.44, 0.024);
      post(bx, bz, 0, 0.88, 0.024);
    }
    const bx = c.x - c.fx * 0.21, bz = c.z - c.fz * 0.21;
    shadow.cast([bx - sx, y + 0.82, bz - sz], [bx + sx, y + 0.82, bz + sz], 0.1, 0.03);
  }
}

// The canvas itself opens and shuts, so its shade is laid over the paving apart: 0 to 255 for
// each texel of `width` across, `ppm` texels to the metre from (x0, z0), in every `step`-th byte
// from `at`. Open, the eight-sided rim; shut, the bundle round the mast. The sun and the soft
// edge are those of the lookout's bake.
const FALL = [0.5625, -0.6875];               // how far a shadow falls for each metre of height
export function canvasShade(open, field, width, ppm, x0, z0, step = 1, at = 0) {
  const height = field.length / (width * step);
  field.fill(0);
  for (const [x, z] of SETS) {
    const ax = x + FALL[0] * (open ? RIM : TIED), az = z + FALL[1] * (open ? RIM : TIED);
    const ux = open ? 0 : FALL[0] * (TIP - TIED), uz = open ? 0 : FALL[1] * (TIP - TIED);
    const reach = open ? SPAN * 1.1 : 0.12, soft = 0.009 + 0.057 * (open ? RIM : 1.9), pad = reach + 2 * soft;
    const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ux) - pad - x0) * ppm)), i1 = Math.min(width, Math.ceil((Math.max(ax, ax + ux) + pad - x0) * ppm));
    const j0 = Math.max(0, Math.floor((Math.min(az, az + uz) - pad - z0) * ppm)), j1 = Math.min(height, Math.ceil((Math.max(az, az + uz) + pad - z0) * ppm));
    for (let j = j0; j < j1; j += 1) for (let i = i0; i < i1; i += 1) {
      const dx = x0 + (i + 0.5) / ppm - ax, dz = z0 + (j + 0.5) / ppm - az;
      let d;
      if (open) d = Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) * Math.SQRT1_2) - SPAN;
      else {
        const t = Math.min(1, Math.max(0, (dx * ux + dz * uz) / (ux * ux + uz * uz)));
        d = Math.hypot(dx - ux * t, dz - uz * t) - 0.11;
      }
      const f = Math.min(1, Math.max(0, 0.5 - d / (2 * soft)));
      const id = (j * width + i) * step + at;
      field[id] = Math.max(field[id], 255 * f * f * (3 - 2 * f));
    }
  }
  return field;
}
