/* ==========================================================================
   BLACK COFFEE BREW · THE CUSTOMERS
   The people behind the tickets of the rail. They come in by the main door,
   walk to a free seat in the room (bar, tables for two or sofas),
   sit and order; the waiter takes the order to the kitchen and brings the cup
   back. Nobody but the staff comes near the kitchen.

   The one whose order is in hand shows how long they have waited: calm, then
   drumming on the table, then cross. Served, they drink for a while and leave;
   left waiting too long, they get up and go.

   They are a picture of what cafe.js already counts (the time of the order
   against its par): they pay nothing and change nothing. Nobody bumps into
   them and a click goes through them.
   Seats, doors and the boxes people walk round come from models/cafe.glb
   (`seat_*`, `anc_*`, `col_*`, `walk_*`); the bodies from people.js.

   With the floor upstairs open (config.js › UPSTAIRS) the bistro sets on the deck
   of the lookout (fx/deck-sets.js) are seats like the rest: whoever takes one goes
   round by the patio and up the lookout's stairs, and the waiter after them.
   ========================================================================== */
import * as THREE from 'three';
import { loadPeople, makePerson, pose, handAt, LOOKS, guestBatches } from './people.js';
import { onDeck, lookoutFoot, lookoutHeight } from '../fx/lookout.js';
import { CHAIRS, SEAT, TABLE, setBoxes } from '../fx/deck-sets.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
const WALK = 1.25;            // m/s
const CELL = 0.2;             // m: the grid people find their way on
const BODY = 0.2;             // m: how far from furniture they keep
const MOOD = { tap: 1, cross: 2 };   // the wait, in pars of the order: when the fingers drum, when the arms cross
const STAY = [35, 80];        // s: how long a served customer sits with the cup
const SIP = [5, 11];          // s between sips
// The lookout's stairs are the only way between the two floors: their foot, as the ways of the
// deck see it and, a step back on the paving, as those of the patio do. DECK: the grid the deck
// and the stairs are walked on, with a row of cells on the first step.
const STEP = lookoutFoot, FOOT = [STEP[0], STEP[1] + 0.28], DECK = [-6.2, 5.4, 1.9, 9.5];
// `ask` is a cup: whoever has it is the first in line, and nobody has taken their order yet (game.js › canTake).
const SIGNS = { ask: ['', '#8a4b1f'], calm: ['···', '#5a7d4f'], tap: ['!', '#c9a23f'], cross: ['!!', '#a8321e'], glad: ['♥', '#a8321e'] };

function sign([text, color]) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#f6efe2';
  g.beginPath(); g.arc(48, 44, 40, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(34, 78); g.lineTo(48, 96); g.lineTo(60, 80); g.fill();
  g.fillStyle = color;
  g.font = '700 46px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 48, 46);
  if (!text) {
    g.beginPath(); g.moveTo(27, 36); g.lineTo(61, 36); g.quadraticCurveTo(60, 62, 44, 62); g.quadraticCurveTo(28, 62, 27, 36); g.fill();
    g.strokeStyle = color; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(62, 45, 8, -1.3, 1.5); g.stroke();
    g.lineWidth = 4; for (const x of [36, 45, 54]) { g.beginPath(); g.moveTo(x, 29); g.quadraticCurveTo(x + 4, 24, x, 18); g.stroke(); }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

const contains = (r, x, z) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
const inside = (list, x, z) => list.some((r) => contains(r, x, z));

/* The way through the room: a grid over the floor people may walk on, without the boxes of
   the furniture (grown by a body's width). Paths are found with A* and straightened. */
export function createRoutes(scene, clutter = []) {
  const rects = [], boxes = [...clutter];
  const box = new THREE.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const r = o.userData.rect;
    if (o.name.startsWith('walk_') && r && !o.name.startsWith('walk_doorway')) rects.push({ minX: r[0], maxX: r[2], minZ: -r[3], maxZ: -r[1] });
    if (o.isMesh && o.name.startsWith('col_')) { box.setFromObject(o); boxes.push({ minX: box.min.x - BODY, maxX: box.max.x + BODY, minZ: box.min.z - BODY, maxZ: box.max.z + BODY }); }
  });
  if (!rects.length) return null;
  return ways((x, z) => inside(rects, x, z), boxes, [
    Math.min(...rects.map((r) => r.minX)), Math.max(...rects.map((r) => r.maxX)),
    Math.min(...rects.map((r) => r.minZ)), Math.max(...rects.map((r) => r.maxZ))]);
}

// The same over any floor: `walkable` says where there is floor, `boxes` what stands on it.
function ways(walkable, boxes, [minX, maxX, minZ, maxZ]) {
  const w = Math.ceil((maxX - minX) / CELL) + 1, h = Math.ceil((maxZ - minZ) / CELL) + 1;
  const free = new Uint8Array(w * h);
  for (let iz = 0; iz < h; iz += 1) for (let ix = 0; ix < w; ix += 1) {
    const x = minX + ix * CELL, z = minZ + iz * CELL;
    free[iz * w + ix] = walkable(x, z) && !inside(boxes, x, z) ? 1 : 0;
  }
  const cell = (x, z) => [Math.round((x - minX) / CELL), Math.round((z - minZ) / CELL)];
  const at = (ix, iz) => [minX + ix * CELL, minZ + iz * CELL];
  const ok = (ix, iz) => ix >= 0 && iz >= 0 && ix < w && iz < h && free[iz * w + ix] === 1;
  // Test a shortcut against the actual furniture, including its corners.
  // The first/last step may cross the seat's own box. Never pick a nearer
  // approach on the other side of the glass (e.g. the window sofa).
  function clear(a, b, fromSeat = false) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const r of boxes) {
      if (fromSeat && contains(r, a[0], a[1])) continue;
      if (Math.max(a[0], b[0]) < r.minX || Math.min(a[0], b[0]) > r.maxX ||
          Math.max(a[1], b[1]) < r.minZ || Math.min(a[1], b[1]) > r.maxZ) continue;
      // Intersect the two ranges of fractions along the segment in X and Z.
      if (!dx || !dz) return false;
      const x0 = (r.minX - a[0]) / dx, x1 = (r.maxX - a[0]) / dx;
      const z0 = (r.minZ - a[1]) / dz, z1 = (r.maxZ - a[1]) / dz;
      if (Math.max(Math.min(x0, x1), Math.min(z0, z1)) <= Math.min(Math.max(x0, x1), Math.max(z0, z1))) return false;
    }
    const n = Math.ceil(Math.hypot(dx, dz) / (CELL * 0.5));
    for (let i = 1; i < n; i += 1) {
      if (!walkable(a[0] + dx * i / n, a[1] + dz * i / n)) return false;
    }
    return true;
  }
  // The nearest free cell that can reach the point.
  function nearest(x, z) {
    const [cx, cz] = cell(x, z);
    for (let r = 0; r < 12; r += 1) {
      let best = null, bestD = Infinity;
      for (let dz = -r; dz <= r; dz += 1) for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !ok(cx + dx, cz + dz)) continue;
        const [px, pz] = at(cx + dx, cz + dz), d = Math.hypot(px - x, pz - z);
        if (d < bestD && clear([x, z], [px, pz], true)) { bestD = d; best = [cx + dx, cz + dz]; }
      }
      if (best) return best;
    }
    return null;
  }
  // Keep A* costs exact. Rounding sums of 1.42 to float32 used to put the
  // same equal-cost path back in the open list many times around the bar.
  const NEAR = [[1, 0, 100], [-1, 0, 100], [0, 1, 100], [0, -1, 100], [1, 1, 142], [1, -1, 142], [-1, 1, 142], [-1, -1, 142]];
  // A path is computed synchronously. Reuse these grids even after the
  // street loads, when allocating both per customer would cost ~500 KiB.
  const cost = new Float32Array(w * h), came = new Int32Array(w * h);
  function path(from, to) {
    const a = nearest(from[0], from[1]), b = nearest(to[0], to[1]);
    if (!a || !b) return [to];
    const start = a[1] * w + a[0], goal = b[1] * w + b[0];
    cost.fill(Infinity);
    came.fill(-1);
    const open = [[0, start]];
    cost[start] = 0;
    while (open.length) {
      let low = 0;
      for (let i = 1; i < open.length; i += 1) if (open[i][0] < open[low][0]) low = i;
      const [, cur] = open.splice(low, 1)[0];
      if (cur === goal) break;
      const cx = cur % w, cz = (cur - cx) / w;
      for (const [dx, dz, c] of NEAR) {
        const nx = cx + dx, nz = cz + dz;
        if (!ok(nx, nz) || (dx && dz && (!ok(cx + dx, cz) || !ok(cx, cz + dz)))) continue;
        const next = nz * w + nx, g = cost[cur] + c;
        if (g >= cost[next]) continue;
        cost[next] = g; came[next] = cur;
        const ax = Math.abs(b[0] - nx), az = Math.abs(b[1] - nz);
        open.push([g + 100 * Math.max(ax, az) + 42 * Math.min(ax, az), next]);
      }
    }
    if (came[goal] < 0 && goal !== start) return [to];
    const cells = [];
    for (let c = goal; c >= 0; c = came[c]) { cells.push(at(c % w, (c - c % w) / w)); if (c === start) break; }
    cells.reverse();
    // Straighten: from each point, go to the furthest one in plain sight.
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let jn = cells.length - 1;
      while (jn > i + 1 && !clear(cells[i], cells[jn])) jn -= 1;
      out.push(cells[jn]);
      i = jn;
    }
    out.push(to);
    // Getting up needs the same approach as sitting down. Dropping the
    // first cell unconditionally sends people through their own table.
    if (clear(from, out[1])) out.shift();
    return out;
  }
  function approach(x, z) {
    const p = nearest(x, z);
    return p && at(...p);
  }
  return { path, approach, free: (x, z) => ok(...cell(x, z)),
    canSit: (s, x, z) => clear([s.x, s.z], [x, z], true) };
}

/* The end of a way to a seat. Nobody walks into a chair: they stop beside it and `sit` takes them from
   there onto it (settle). To a sofa they go along its front, between the seats and the low table,
   and not through its arm. Returns where they stop and the way back out, for when they get up. */
const FRONT = 0.43;           // m from the middle of a sofa's seat to where one stands before it
export function toSeat(path, s) {
  if (path.length < 2) return { path, back: [] };
  const way = path.slice(0, -1), cell = way[way.length - 1], mark = (p) => (cell.length > 2 ? [...p, cell[2]] : p);
  if (!s.sofa) return { path: way, back: [] };
  const along = (cell[1] - s.z) * s.fx - (cell[0] - s.x) * s.fz, x = s.x + s.fx * FRONT, z = s.z + s.fz * FRONT;
  const turn = mark([x - s.fz * along, z + s.fx * along]);
  return { path: [...way, turn, mark([x, z])], back: [turn, cell] };
}
// Who sits down or gets up is between the seat and where they stopped, as far as they are seated.
export function settle(p) {
  if (!p.hop) return;
  const k = p.sit * p.sit * (3 - 2 * p.sit), [x, z, toX, toZ] = p.hop;
  p.x = x + (toX - x) * k; p.z = z + (toZ - z) * k;
}

/* Two people on the same spot of the way step aside, each to their own right, and come back to it.
   Only the body moves over (p.aside): the way and who arrives when stay as they were. */
const APART = 0.62, NONE = [0, 0];         // m between two who pass
const nearness = (a, b, r) => { const u = Math.min(1, Math.max(0, (a - r) / (a - b))); return u * u * (3 - 2 * u); };
export function stepAside(p, people, walking, dt, free) {
  const a = p.aside ??= [0, 0];
  let x = 0, z = 0;
  if (walking) {
    const hx = Math.sin(p.yaw), hz = Math.cos(p.yaw);
    let want = 0, near = 0, other = 0;
    for (const q of people) {
      if (q === p || Boolean(q.up) !== Boolean(p.up) || q.sit > 0.5) continue;
      const dx = q.x - p.x, dz = q.z - p.z, r = Math.hypot(dx, dz), side = dz * hx - dx * hz;   // over 0: on the right hand
      if (r > 2.2 || dx * hx + dz * hz < -0.45 || Math.abs(side) > APART) continue;
      const goes = q.path?.length > 0, meets = !goes || Math.sin(q.yaw) * hx + Math.cos(q.yaw) * hz < 0.2;
      const w = meets ? nearness(2.2, 1.1, r) : nearness(0.65, 0.35, r);
      if (w <= near) continue;
      near = w;
      // The side they are on already, as they are drawn: both of them see the same one. Level, each goes to the right.
      const o = q.aside ?? NONE, now = side + (o[1] - a[1]) * hx - (o[0] - a[0]) * hz;
      want = w * (goes ? 0.5 : 1) * (now > 0.06 ? side - APART : side + APART);
      other = goes ? 0 : want > 0 ? w * (side - APART) : w * (side + APART);
    }
    const open = (v) => !free || free(p.x - hz * v, p.z + hx * v);
    // Round who stands still, by whichever side there is room.
    if (other && !open(want) && open(other)) want = other;
    want = Math.min(0.5, Math.max(-0.5, want));
    // To the right is (-hz, hx). Never into what stands there: then less of it.
    for (const k of [1, 0.6, 0.3, 0]) if (!k || open(want * k)) { want *= k; break; }
    x = -hz * want; z = hx * want;
  }
  const dx = x - a[0], dz = z - a[1], d = Math.hypot(dx, dz), go = d > 1e-4 ? Math.min(1, dt * 7, dt * 0.9 / d) : 0;
  a[0] += dx * go; a[1] += dz * go;
}

// Walks p along its path. Returns true once at the end.
export function follow(p, dt, speed = WALK) {
  let left = speed * dt;
  while (p.path?.length && left > 0) {
    const [x, z] = p.path[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 1e-3) { p.path.shift(); continue; }
    const move = Math.min(d, left);
    p.x += dx / d * move; p.z += dz / d * move;
    left -= move;
    const want = Math.atan2(dx, dz);
    let turn = want - p.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    p.yaw += turn * Math.min(1, dt * 10);
    if (move >= d) p.path.shift();
  }
  return !p.path?.length;
}

export function createCustomers(k) {
  const group = new THREE.Group();
  group.name = 'Cafe_Customers';
  k.scene.add(group);
  const signs = Object.fromEntries(Object.entries(SIGNS).map(([name, look]) => [name, sign(look)]));

  let model = null;
  let routes = null, clutter = [];
  let deck = null;              // the ways over the lookout's deck and stairs, once there are people
  let calling = false;          // an order waits to be taken: the first in line says so
  let upper = false;            // the floor upstairs is open (cafe.js › upstairs)
  const seats = [];
  const spot = (name, fallback) => {
    const o = k.scene.getObjectByName(name);
    if (!o) return fallback;
    const v = o.getWorldPosition(new THREE.Vector3());
    return [v.x, v.z];
  };
  let outside = [1.1, 11.4], pass = [-0.7, 2.95];
  k.scene.updateMatrixWorld(true);
  k.scene.traverse((o) => {
    if (!o.name.startsWith('seat_') || !o.userData.face) return;
    const v = o.getWorldPosition(new THREE.Vector3());
    const [fx, fy] = o.userData.face;
    const bar = o.name.includes('Stool'), sofa = o.name.includes('Sofa');
    seats.push({ name: o.name, x: v.x, z: v.z, top: v.y, yaw: Math.atan2(fx, -fy), fx, fz: -fy, bar, sofa, table: bar ? 1.066 : sofa ? .421 : o.name.includes('_T2_') ? .751 : .756, reach: bar ? .45 : sofa ? .662 : .40, by: null, up: false, y: 0 });
  });
  // The floor upstairs: the chairs of the bistro sets on the deck. `top` and `table` are heights
  // over the floor sat on, which is `y` over the room's; `up` keeps them apart from the room's seats.
  const residence = k.scene.getObjectByName('BuenavistaResidence')?.controller;
  if (k.scene.getObjectByName('Lookout_Stairs')) for (const c of CHAIRS) {
    seats.push({ name: c.name, x: c.x, z: c.z, top: SEAT, yaw: Math.atan2(c.fx, c.fz), fx: c.fx, fz: c.fz, bar: false, sofa: false, table: TABLE, reach: .40, by: null, up: true, y: lookoutHeight(c.x, c.z) });
  }
  outside = spot('anc_door_main', outside);
  pass = spot('anc_pass', pass);

  let queue = [];             // those whose order is on the rail, the one in hand first
  let others = [];            // served and drinking, or on their way out
  const syncGuests = guestBatches(group, k.camera);
  // people.js culls a batched guest by a sphere at the height of the room: whoever is up the
  // stairs or on the deck is drawn singly.
  const low = [[], []];
  k.fx.syncGuests = () => {
    if (!queue.some((p) => p.up) && !others.some((p) => p.up)) { syncGuests(queue, others); return; }
    [queue, others].forEach((list, n) => {
      low[n].length = 0;
      for (const p of list) { if (p.up) p.body.visible = true; else low[n].push(p); }
    });
    syncGuests(low[0], low[1]);
  };
  let waiter = null;            // the first of the crew: the one who stayed with the café
  const crew = [];              // everybody who waits the tables
  let barista = null;           // behind the bar of the room, once somebody is hired for it
  let hired = -1;
  let hooked = 0;               // share of the customers who came off the rival's coffee and shake (the file)
  let wasMachines = 0;
  let machines = 0;             // the contract: 1, robots wait the tables; 2, a robot at the bar too
  let home = false;             // the first waiter is back with the café (idle/world.js › back)
  let hushed = false;           // a film wants the room empty for a moment
  const hushes = new Set();
  const jobs = [];            // what the waiter has to do, in order
  let alone = 0;
  let born = 0;
  let nextEntry = 0; // seconds until the next clear slot at the front door

  // All rounds share these five geometries. Only the cup and saucer
  // transforms belong to a particular customer or waiter.
  const shapes = {
    shell: new THREE.CylinderGeometry(0.036, 0.026, 0.055, 20, 1, true),
    base: new THREE.CylinderGeometry(0.026, 0.024, 0.006, 20),
    drink: new THREE.CircleGeometry(0.033, 20).rotateX(-Math.PI / 2),
    saucer: new THREE.CylinderGeometry(0.062, 0.04, 0.008, 24),
    ear: new THREE.TorusGeometry(0.016, 0.0045, 8, 14),
  };
  const china = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.35, side: THREE.DoubleSide });
  const coffee = new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.3 });
  function cup() {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(shapes.shell, china);
    shell.position.y = 0.0325;
    const base = new THREE.Mesh(shapes.base, china);
    base.position.y = 0.008;
    const drink = new THREE.Mesh(shapes.drink, coffee);
    drink.position.y = 0.05;
    const saucer = new THREE.Mesh(shapes.saucer, china);
    saucer.position.y = 0.004;
    const ear = new THREE.Mesh(shapes.ear, china);
    ear.position.set(0.04, 0.034, 0);
    g.china = new THREE.Group();
    g.china.add(shell, base, drink, ear);
    g.add(saucer, g.china);
    g.traverse((o) => { if (o.isMesh) { o.layers.set(DYNAMIC_LAYER); o.castShadow = true; o.raycast = () => {}; } });
    return g;
  }

  // Keep the saucer on the table. The handle is on the guest's right,
  // and stays against the palm while the cup tilts to meet the lips.
  const palm = new THREE.Vector3();
  function placeCup(p,s) {
    const cup = p.cup, china = cup.china;
    const side = s.sofa ? .135 : .17, top = s.y + s.table;
    cup.position.set(s.x + s.fx*s.reach - s.fz*side, top, s.z + s.fz*s.reach + s.fx*side);
    const sip = Math.sin(Math.min(1,p.sip)*Math.PI);
    const grip = THREE.MathUtils.smoothstep(sip,.27,.43);
    china.rotation.set(.20*THREE.MathUtils.smoothstep(sip,.78,1),s.yaw+Math.PI,0,'YXZ');
    if (!grip) { china.position.set(0,0,0); return; }
    p.j.fore_r.localToWorld(palm.set(0,-.285,.004));
    china.position.set(palm.x + s.fz*.052,Math.max(top,palm.y-.035),palm.z - s.fx*.052);
    china.position.sub(cup.position).multiplyScalar(grip);
  }

  const me = { x: 0, z: 0, sit: 0 };          // the player, for those who walk past them
  // Where the paving comes from the street, round the corner of the building. Nobody appears or is gone
  // before somebody's eyes: who leaves walks as far as this, and who comes in starts here when the
  // player is looking at the door. Looked at from the kitchen they start by the door, as their orders are timed.
  const STREET = [-7.7, 7.2], spot3 = new THREE.Vector3();
  function seen(x, z) {
    const eye = k.camera.position;
    if (eye.z < 2.6) return false;
    for (const y of [0.3, 1.6]) { spot3.set(x, y, z).project(k.camera); if (Math.abs(spot3.x) < 1.15 && Math.abs(spot3.y) < 1.15 && spot3.z < 1) return true; }
    return false;
  }
  const street = (from, to) => (routes ? routes.path(from, to) : [to]);

  function enter(look) {
    const p = makePerson(model, look);
    p.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: signs.calm, depthWrite: false, transparent: true }));
    p.bubble.scale.setScalar(0.22);
    p.bubble.layers.set(DYNAMIC_LAYER);
    p.bubble.raycast = () => {};
    p.bubble.visible = false;
    p.holder.add(p.bubble);
    // A new rail can fill in one frame. Space the arrivals on the paving
    // and let them reach the shared doorway one at a time. The first guest
    // walks straight in. Reservations and order timing stay independent.
    const waiting = queue.filter(q=>q.state==='in' && q.z>outside[1]+.65).length;
    const lane = waiting % 12;
    const offset = Math.ceil(lane/2) * (lane%2 ? -.78 : .78);
    p.x = outside[0] + offset + (Math.random()-.5)*.14;
    p.z = outside[1] + (waiting < 12 ? 1.98 : 1.02) + Math.random()*.25;
    p.way = [];
    let far = Math.hypot(p.x-outside[0],p.z-outside[1]);
    if (routes && seen(p.x,p.z)) {
      const n = queue.filter(q=>q.state==='in' && q.delay>0).length;
      p.x = STREET[0] + (n%3)*.6; p.z = STREET[1] - Math.floor(n/3)%4*.6;
      p.way = street([p.x,p.z],outside).slice(0,-1);
      far = 0;
      let [x,z] = [p.x,p.z];
      for (const q of [...p.way,outside]) { far += Math.hypot(q[0]-x,q[1]-z); [x,z] = q; }
    }
    const time = far/WALK;
    p.delay = Math.max(0,nextEntry-time);
    nextEntry = time + p.delay + .64;
    p.yaw = Math.PI;
    p.look = 'calm';
    group.add(p.holder);
    born += 1;
    return p;
  }
  function customer() {
    const open = seats.filter((s) => !s.by && !s.covered && (upper || !s.up));
    if (!open.length) return null;
    // People like a table of their own: seats whose neighbours are free first.
    const alone = open.filter((s) => !seats.some((o) => o.by && o.up === s.up && Math.hypot(o.x - s.x, o.z - s.z) < 1.3));
    let pick = alone.length ? alone : open;
    // The floor upstairs is open: while none of those waiting is up there, the next one goes up.
    if (upper && !queue.some((q) => q.seat.up)) { const high = pick.filter((s) => s.up); if (high.length) pick = high; }
    const seat = pick[Math.floor(Math.random() * pick.length)];
    const p = enter();
    p.hooked = Math.random() < hooked;
    p.seat = seat; seat.by = p;
    p.state = 'in';
    // By the door into the room, or straight along the paving to the stairs.
    const to = toSeat(seat.up ? way(p, [seat.x, seat.z], true) : way({ x: outside[0], z: outside[1] }, [seat.x, seat.z]), seat);
    p.path = seat.up ? to.path : [...p.way, outside, ...to.path];
    p.back = to.back;
    return p;
  }
  function leave(p, glad) {
    if (p.seat) { p.seat.by = null; }
    if (p.cup) { group.remove(p.cup); p.cup = null; }
    p.state = 'up';
    p.glad = glad;
    queue = queue.filter((q) => q !== p);
    if (!others.includes(p)) others.push(p);
  }
  function show(p, look) {
    if (p.look === look) return;
    p.look = look;
    p.bubble.material.map = signs[look];
    p.bubble.material.needsUpdate = true;
  }
  // From where p stands to a point of the room or, with `up`, of the deck. A third number marks
  // what is walked a storey up: the stairs from their foot, and the deck.
  const lifted = (path) => path.map(([x, z]) => [x, z, 1]);
  function way(p, to, up = false) {
    const from = [p.x, p.z];
    if (!routes) return [up ? [...to, 1] : to];
    if (!deck) return routes.path(from, to);
    const high = Boolean(p.up) && p.z <= STEP[1];
    if (high === up) return up ? lifted(deck.path(from, to)) : routes.path(from, to);
    return up ? [...routes.path(from, FOOT), ...lifted(deck.path(STEP, to))] : [...lifted(deck.path(from, STEP)), ...routes.path(FOOT, to)];
  }
  const go = (p, to, up = false) => { p.path = way(p, to, up); };
  // Where the waiter stands to talk to someone seated: beside them, off the chair.
  const beside = (s) => (s.up ? deck : routes)?.approach(s.x, s.z) ?? [s.x - s.fz * 0.5 - s.fx * 0.05, s.z + s.fx * 0.5 - s.fz * 0.05];

  loadPeople().then((scene) => {
    model = scene;
    routes = createRoutes(k.scene, clutter);
    // The deck never changes: its railings, the benches of the residence, the bistro sets.
    if (seats.some((s) => s.up)) deck = ways((x, z) => onDeck(x, z) && (!residence || residence.clear(x, z)), setBoxes(BODY), DECK);
  }).catch(() => { /* no customers: the rail still says who waits */ });

  // One more to wait the tables: each has a place of their own along the pass.
  const HOMES = [0, -1.0, 0.9];
  function serve(look, i) {
    const w = makePerson(model, look);
    w.home = [pass[0] + HOMES[i], pass[1]];
    w.x = i ? outside[0] : w.home[0]; w.z = i ? outside[1] + 1.5 : w.home[1]; w.yaw = i ? Math.PI : 0; w.state = 'idle';
    w.tray = cup(); w.tray.visible = false;
    // The tablet the order is written on (it shows on the kitchen's screen: idle/world.js).
    w.pad = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.24), new THREE.MeshBasicMaterial({ color: 0x1c1d22 }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.22), new THREE.MeshBasicMaterial({ color: 0xbfe3ff }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.007;
    w.pad.add(glow);
    w.pad.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    w.pad.visible = false;
    group.add(w.holder, w.tray, w.pad);
    crew.push(w);
    return w;
  }
  function retireWaiter() {
    const w = crew.pop();
    if (w.job) jobs.unshift(w.job);
    group.remove(w.holder, w.tray, w.pad);
    w.pad.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    w.dispose();
  }
  function retireBarista() {
    if (!barista) return;
    group.remove(barista.holder);
    barista.dispose();
    barista = null;
  }
  // The people hired show: a barista at the bar of the room, then a second and a third waiter.
  function staff(n) {
    // Done again only when the number hired changes, or the first waiter comes or goes.
    const key = `${home ? 1 : 0}:${machines}:${n}`;
    if (!model || key === hired) return;
    // Other people altogether: everybody goes, and who is wanted now comes.
    if (machines !== wasMachines) {
      wasMachines = machines;
      while (crew.length) retireWaiter();
      retireBarista();
    }
    hired = key;
    const want = home ? 1 + (n >= 4 ? 1 : 0) + (n >= 9 ? 1 : 0) : 0;
    while (crew.length < want) serve(LOOKS[machines ? 'robot' : crew.length === 0 ? 'waiter' : crew.length === 1 ? 'waiter2' : 'waiter3'], crew.length);
    while (crew.length > want) retireWaiter();
    waiter = crew[0] ?? null;
    if (n >= 2 && !barista) {
      const stools = seats.filter((s) => s.bar);
      if (stools.length) {
        const x = stools.reduce((a, s) => a + s.x, 0) / stools.length, z = stools.reduce((a, s) => a + s.z, 0) / stools.length;
        const s0 = stools[0];
        barista = makePerson(model, machines > 1 ? LOOKS.robot : LOOKS.barista);
        barista.x = x; barista.z = z + s0.fz * 1.25; barista.x += s0.fx * 1.25;
        barista.yaw = Math.atan2(-s0.fx, -s0.fz);
        group.add(barista.holder);
      }
    } else if (n < 2) retireBarista();
  }

  // A few words over somebody's head, for a moment.
  function words(text) {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#f6efe2';
    g.beginPath(); g.roundRect(6, 6, 628, 150, 28); g.fill();
    g.beginPath(); g.moveTo(290, 154); g.lineTo(320, 190); g.lineTo(350, 154); g.fill();
    g.fillStyle = '#2a1c12'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 40, lines = [];
    do {
      size -= 3; g.font = `600 ${size}px sans-serif`;
      lines = [''];
      for (const w of text.split(' ')) { const last = lines[lines.length - 1], next = last ? `${last} ${w}` : w; if (g.measureText(next).width > 590 && last) lines.push(w); else lines[lines.length - 1] = next; }
    } while (lines.length * size * 1.2 > 136 && size > 16);
    lines.forEach((line, i) => g.fillText(line, 320, 81 + (i - (lines.length - 1) / 2) * size * 1.2));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
    sp.scale.set(1.05, 0.315, 1);
    sp.layers.set(DYNAMIC_LAYER);
    sp.raycast = () => {};
    return sp;
  }
  let talk = null;              // { p, sprite, left }: what one of them is saying

  function place(p) {
    // Somebody who has gone without the rival's cup: the hands, the knees, all of them a little.
    const shake = p.hooked ? 0.011 * Math.sin(p.t * 41) * (0.6 + 0.4 * Math.sin(p.t * 2.3)) : 0;
    // The stretch being walked says which floor the feet are on; the steps give their height.
    if (p.path?.length) p.up = p.path[0][2] === 1;
    p.holder.position.set(p.x + shake + (p.aside?.[0] ?? 0), p.up ? lookoutHeight(p.x, p.z) : 0, p.z - shake * 0.6 + (p.aside?.[1] ?? 0));
    p.holder.rotation.y = p.yaw + shake * 1.5;
    p.bubble?.position.set(0, (p.sit > 0.5 ? p.seat.top + 1.02 : 1.95), 0);
  }

  function runWaiter(w, dt, all) {
    let moving = false;
    if (w.state === 'idle') {
      const job = jobs.shift();
      if (job) { w.job = job; w.state = 'to'; w.tray.visible = job.kind === 'bring'; go(w, beside(job.p.seat), job.p.seat.up); }
      else if (Math.hypot(w.x - w.home[0], w.z - w.home[1]) > 0.05) { if (!w.path?.length) go(w, w.home); moving = !follow(w, dt); }
      else { w.yaw += Math.atan2(Math.sin(0 - w.yaw), Math.cos(0 - w.yaw)) * Math.min(1, dt * 6); }   // faces the room
    } else if (w.state === 'to') {
      // Whoever was waited on may have left meanwhile.
      if (w.job.p.state === 'up' || w.job.p.state === 'out') { w.state = 'idle'; w.job = null; w.tray.visible = false; }
      // The cup is not put down before whoever asked for it has sat (the deck is a long way up).
      else if (follow(w, dt)) { if (w.job.p.state !== 'in') { w.state = 'at'; w.wait = w.job.kind === 'bring' ? 0.7 : 1.6; } }
      else moving = true;
    } else if (w.state === 'at') {
      const s = w.job.p.seat;
      const want = Math.atan2(s.x - w.x, s.z - w.z);
      w.yaw += Math.atan2(Math.sin(want - w.yaw), Math.cos(want - w.yaw)) * Math.min(1, dt * 8);
      w.wait -= dt;
      if (w.wait <= 0) {
        w.job.done();
        w.job = null;
        w.tray.visible = false;
        w.state = 'idle';
      }
    }
    stepAside(w, all, moving, dt, (w.up ? deck : routes)?.free);
    pose(w, dt, { moving, carry: w.tray.visible, talk: w.state === 'at' && w.job.kind === 'ask' });
    place(w);
    if (w.tray.visible) { const h = handAt(w); w.tray.position.set(h.x, h.y - 0.02, h.z); }
    w.pad.visible = Boolean(w.job) && w.job.kind === 'ask';
    if (w.pad.visible) { w.pad.position.set(w.holder.position.x + Math.sin(w.yaw) * 0.26, w.holder.position.y + 1.12, w.holder.position.z + Math.cos(w.yaw) * 0.26); w.pad.rotation.set(-0.5, w.yaw, 0, 'YXZ'); }
  }

  return {
    group,
    // wait: how long the order in hand has waited, in pars (cafe.js › mood). open: there are orders (not free play).
    // upstairs: the floor upstairs is open, and its seats are for the taking; shut, those sat there stay until they go.
    update(dt, wait, open, count = 3, people = 0, upstairs = false) {
      upper = upstairs && Boolean(deck);
      group.visible = open && !hushed;
      if (!model || !open || hushed) return;
      staff(people);
      dt = Math.min(dt, 0.1);
      nextEntry = Math.max(0, nextEntry-dt);
      while (queue.length < count) {
        const p = customer();
        if (!p) break;
        queue.push(p);
      }
      const first = queue[0], all = [...queue, ...others, ...crew];
      // The player is somebody to walk round as well.
      if (k.camera.position.y < 2.6) { me.x = k.camera.position.x; me.z = k.camera.position.z; all.push(me); }
      for (const p of [...queue, ...others]) {
        const s = p.seat;
        let moving = false, mood = 'calm';
        if (p.state === 'in') {
          const step = Math.max(0,dt-p.delay);
          p.delay = Math.max(0,p.delay-dt);
          moving = step > 0;
          if (moving && follow(p, step)) { p.state = 'sit'; p.hop = [p.x, p.z, s.x, s.z]; jobs.push({ kind: 'ask', p, done: () => { if (p.state === 'sit') p.state = 'asked'; } }); }
        } else if (p.state === 'sit' || p.state === 'asked' || p.state === 'has') {
          p.sit = Math.min(1, p.sit + dt * 2.2);
          settle(p);
          p.yaw += Math.atan2(Math.sin(s.yaw - p.yaw), Math.cos(s.yaw - p.yaw)) * Math.min(1, dt * 8);
          if (p === first && p.state !== 'has') mood = wait >= MOOD.cross ? 'cross' : wait >= MOOD.tap ? 'tap' : 'calm';
          if (p.state === 'has') {
            p.stay -= dt; p.next -= dt;
            if (p.sip > 0) { p.sip += dt * 0.45; if (p.sip >= 1) p.sip = 0; }
            else if (p.next <= 0) { p.sip = 0.001; p.next = SIP[0] + Math.random() * (SIP[1] - SIP[0]); }
            if (p.stay <= 0 && p.sip === 0) leave(p, false);
          }
        } else if (p.state === 'up') {
          p.sit = Math.max(0, p.sit - dt * 2.5);
          settle(p);
          if (p.sit === 0) { p.state = 'out'; const back = p.hop ? p.back : []; p.hop = null; if (back.length) { const [x, z] = back[back.length - 1]; p.path = [...back, ...way({ x, z, up: p.up }, outside)]; } else go(p, outside); p.path.push(...street(outside, STREET)); }
        } else if (p.state === 'out') {
          moving = true;
          p.gone = follow(p, dt);
        }
        const asks = calling && p === first && p.state !== 'has';
        if (p.look !== 'glad') show(p, asks ? 'ask' : mood);
        p.bubble.scale.setScalar(asks ? 0.36 + 0.03 * Math.sin(performance.now() / 260) : 0.22);
        p.bubble.visible = p.sit > 0.9 && ((p === first && p.state !== 'has') || p.look === 'glad' && p.gladFor > 0);
        if (p.gladFor > 0) { p.gladFor -= dt; if (p.gladFor <= 0) p.look = 'calm'; }
        stepAside(p, all, moving, dt, (p.up ? deck : routes)?.free);
        pose(p, dt, { moving, mood, seat: s?.top ?? 0.49 });
        place(p);
        if (p.cup) placeCup(p,s);
        if (p.gone) {
          group.remove(p.holder);
          p.bubble.material.dispose();
          p.dispose();
        }
      }
      others = others.filter((p) => !p.gone);
      for (const w of crew) runWaiter(w, dt, all);
      // Nobody to wait the tables yet: the owner hears the order from the kitchen, after a moment.
      if (!crew.length && jobs.length && (alone += dt) > 1.8) { alone = 0; const job = jobs.shift(); if (job.p.state !== 'up' && job.p.state !== 'out') job.done(); }
      if (barista) { pose(barista, dt, { talk: Math.sin(barista.t * 0.23) > 0.6 }); barista.holder.position.set(barista.x, 0, barista.z); barista.holder.rotation.y = barista.yaw; }
      if (talk) {
        talk.left -= dt;
        const p = talk.p;
        talk.sprite.position.set(p.x, (p.seat?.y ?? 0) + (p.seat?.top ?? 0.5) + 1.2, p.z);
        if (talk.left <= 0 || p.state === 'up' || p.state === 'out') {
          group.remove(talk.sprite);
          talk.sprite.material.map.dispose();
          talk.sprite.material.dispose();
          talk = null;
        }
      }
    },
    // The order in hand was paid: the waiter takes the cup over; they stay to drink it, glad if
    // the tip was good (share, 0 to 1). With share 0 and nothing made, they were left waiting: they go.
    served(share, made = share > 0) {
      const p = queue.shift();
      if (!p) return;
      if (!made) { leave(p, false); return; }
      others.push(p);
      const give = () => {
        if (p.state === 'up' || p.state === 'out') return;
        p.state = 'has';
        p.stay = STAY[0] + Math.random() * (STAY[1] - STAY[0]);
        p.next = 1.5 + Math.random() * 3;
        p.cup = cup();
        placeCup(p, p.seat);
        group.add(p.cup);
        if (share > 0.5) { show(p, 'glad'); p.gladFor = 4; }
      };
      // Still walking in: the cup waits for them to sit.
      p.state = p.state === 'in' ? 'in' : 'asked';
      if (waiter) jobs.push({ kind: 'bring', p, done: give }); else give();
    },
    /* The player's own seat. `near` gives the free seat in front of the eye, if one is in reach:
       (x, z) of the eye and the way it looks. `take` keeps customers off it, `free` gives it back. */
    seatNear(x, z, dx, dz, reach = 1.7) {
      let best = null, bestScore = Infinity;
      for (const s of seats) {
        if (s.by || s.covered || s.up) continue;      // the player sits in the room only
        const ox = s.x - x, oz = s.z - z, d = Math.hypot(ox, oz);
        if (d > reach || d < 0.05) continue;
        const facing = (ox * dx + oz * dz) / d;
        // Aiming through a clear aisle must not select a chair to its side.
        if (facing < .82 || Math.abs(ox * dz - oz * dx) > .34) continue;
        if (routes && !routes.canSit(s, x, z)) continue;  // no sitting through a window or the bar
        const score = d - facing;
        if (score < bestScore) { bestScore = score; best = s; }
      }
      return best && { name: best.name, x: best.x, z: best.z, top: best.top, fx: best.fx, fz: best.fz };
    },
    // Closing time: whoever is in the room gets up and goes.
    goHome() { for (const p of [...queue, ...others]) if (p.state !== 'up' && p.state !== 'out') leave(p, false); },
    // `why`: who asks (a film, the café not open yet): the room is empty while anybody does.
    hush(on, why = 'film') { if (on) hushes.add(why); else hushes.delete(why); hushed = hushes.size > 0; },
    // How many of those who come in from now on shake (0 to 1).
    hooked(share) { if (share === hooked) return; hooked = share; for (const p of queue) p.hooked = Math.random() < share; if (share > 0 && queue.length && !queue.some((p) => p.hooked)) queue[queue.length - 1].hooked = true; }, shaking: () => queue.filter((p) => p.hooked).length,
    // The first waiter is back, or not yet: with nobody, orders are heard from the kitchen.
    back(on, robots = 0) { home = Boolean(on); machines = robots; },
    // More of the café came in (render.js › loadLater): the ways through it are found again.
    reroute() { if (model) routes = createRoutes(k.scene, clutter); },
    // Seats inside these boxes are not to be sat on (something lies over them: idle/world.js).
    cover(boxes, standing = []) {
      for (const s of seats) s.covered = !s.up && boxes.some((b) => s.x >= b.minX && s.x <= b.maxX && s.z >= b.minZ && s.z <= b.maxZ);
      if (clutter.length === standing.length && standing.every((b,i) => b === clutter[i])) return;
      clutter = standing;
      if (model) routes = createRoutes(k.scene, clutter);
    },
    seat(name) { return seats.find((o) => o.name === name) ?? null; },
    // One of those sitting with a cup says `text` for a few seconds, or, with `anyone`, one of
    // those still waiting for theirs. False when nobody can.
    // `by`: whose voice says it, a woman's or a man's: one of them, if there is any.
    say(text, secs = 6, anyone = false, by = '') {
      const able = [...others.filter((p) => p.state === 'has'), ...(anyone ? queue : [])].filter((p) => p.sit > 0.9);
      if (talk || !able.length) return false;
      const like = by ? able.filter((p) => p.voice === by) : able, from = like.length ? like : able;
      const p = from[Math.floor(Math.random() * from.length)];
      talk = { p, sprite: words(text), left: secs };
      group.add(talk.sprite);
      return true;
    },
    // The first in line waits for the order to be taken: the sign over them says who it is.
    call(on) { calling = on; },
    saying: () => (talk ? { x: talk.p.x, z: talk.p.z } : null),
    crew: () => ({ waiters: crew.length, barista: Boolean(barista) }),
    // Where the barista of the room stands, for whoever wants a word with her: nowhere while a machine has the bar.
    baristaAt: () => (barista && machines < 2 ? { x: barista.x, z: barista.z, yaw: barista.yaw } : null),
    take(name) { const s = seats.find((o) => o.name === name); if (s && !s.by) { s.by = 'player'; return true; } return false; },
    free(name) { const s = seats.find((o) => o.name === name); if (s?.by === 'player') s.by = null; },
    // For the tests: who is where, and how the first one looks.
    // The orders as the kitchen's screen shows them, in the order of the rail: which table, and
    // whether it has been taken down yet (the waiter's tablet, or the table's own with nobody hired).
    orders: () => queue.map((p) => ({ table: /_T(\d+)_/.exec(p.seat?.name ?? '')?.[1] ?? '', asked: p.state !== 'in' && p.state !== 'sit' })),
    list: () => queue.map((p) => ({ x: p.x, y: p.holder.position.y, z: p.z, look: p.look, state: p.state, seat: p.seat?.name })),
    others: () => others.map((p) => ({ x: p.x, y: p.holder.position.y, z: p.z, state: p.state, seat: p.seat?.name, cup: Boolean(p.cup), cupY: p.cup?.position.y ?? 0 })),
    leaving: () => others.filter((p) => p.state === 'up' || p.state === 'out').length,
    // How many are sitting in the room with company, for what it sounds like (kitchen/sound.js › murmur): one alone does not talk.
    sat: () => { const n = hushed ? 0 : [...queue, ...others].filter((p) => p.sit > 0.9 && !p.up).length; return n > 1 ? n : 0; },
    // How many customers are in the room just now.
    count: () => (hushed ? 0 : queue.length + others.length),
    // The seats of the room (idle/world.js sits its own people on them); those of the deck apart.
    seats: () => seats.filter((s) => !s.up).map((s) => ({ name: s.name, x: s.x, z: s.z, fx: s.fx, fz: s.fz, bar: Boolean(s.bar), taken: Boolean(s.by) })),
    upper: () => seats.filter((s) => s.up).map((s) => ({ name: s.name, x: s.x, y: s.y, z: s.z, fx: s.fx, fz: s.fz, top: s.top, table: s.table, taken: Boolean(s.by) })),
    waiter: () => waiter && { x: waiter.x, y: waiter.holder.position.y, z: waiter.z, state: waiter.state, jobs: jobs.length, tray: waiter.tray.visible ? waiter.tray.position.y : 0 },
    routes: () => routes, deck: () => deck,
    loaded: () => Boolean(model),
  };
}
