/* ==========================================================================
   BLACK COFFEE BREW · THE CUSTOMERS
   The people behind the tickets of the rail. They come in by the main door,
   walk to a free seat of the room (the bar, the tables for two, four and six),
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
   ========================================================================== */
import * as THREE from 'three';
import { loadPeople, makePerson, pose, handAt, LOOKS } from './people.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
const WALK = 1.25;            // m/s
const CELL = 0.2;             // m: the grid people find their way on
const BODY = 0.2;             // m: how far from furniture they keep
const MOOD = { tap: 1, cross: 2 };   // the wait, in pars of the order: when the fingers drum, when the arms cross
const STAY = [35, 80];        // s: how long a served customer sits with the cup
const SIP = [5, 11];          // s between sips
const SIGNS = { calm: ['···', '#5a7d4f'], tap: ['!', '#c9a23f'], cross: ['!!', '#a8321e'], glad: ['♥', '#a8321e'] };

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
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/* The way through the room: a grid over the floor people may walk on, without the boxes of
   the furniture (grown by a body's width). Paths are found with A* and straightened. */
export function createRoutes(scene) {
  const rects = [], boxes = [];
  const box = new THREE.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const r = o.userData.rect;
    if (o.name.startsWith('walk_') && r && !o.name.startsWith('walk_doorway')) rects.push({ minX: r[0], maxX: r[2], minZ: -r[3], maxZ: -r[1] });
    if (o.isMesh && o.name.startsWith('col_')) { box.setFromObject(o); boxes.push({ minX: box.min.x - BODY, maxX: box.max.x + BODY, minZ: box.min.z - BODY, maxZ: box.max.z + BODY }); }
  });
  if (!rects.length) return null;
  const minX = Math.min(...rects.map((r) => r.minX)), maxX = Math.max(...rects.map((r) => r.maxX));
  const minZ = Math.min(...rects.map((r) => r.minZ)), maxZ = Math.max(...rects.map((r) => r.maxZ));
  const w = Math.ceil((maxX - minX) / CELL) + 1, h = Math.ceil((maxZ - minZ) / CELL) + 1;
  const free = new Uint8Array(w * h);
  const inside = (list, x, z) => list.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
  for (let iz = 0; iz < h; iz += 1) for (let ix = 0; ix < w; ix += 1) {
    const x = minX + ix * CELL, z = minZ + iz * CELL;
    free[iz * w + ix] = inside(rects, x, z) && !inside(boxes, x, z) ? 1 : 0;
  }
  const cell = (x, z) => [Math.round((x - minX) / CELL), Math.round((z - minZ) / CELL)];
  const at = (ix, iz) => [minX + ix * CELL, minZ + iz * CELL];
  const ok = (ix, iz) => ix >= 0 && iz >= 0 && ix < w && iz < h && free[iz * w + ix] === 1;
  // The free cell nearest to a point (a seat is inside its chair's box).
  function nearest(x, z) {
    const [cx, cz] = cell(x, z);
    for (let r = 0; r < 12; r += 1) {
      let best = null, bestD = Infinity;
      for (let dz = -r; dz <= r; dz += 1) for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !ok(cx + dx, cz + dz)) continue;
        const [px, pz] = at(cx + dx, cz + dz), d = Math.hypot(px - x, pz - z);
        if (d < bestD) { bestD = d; best = [cx + dx, cz + dz]; }
      }
      if (best) return best;
    }
    return null;
  }
  // A straight walk between two points that stays on free cells.
  function clear(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5));
    for (let i = 1; i < n; i += 1) {
      const [ix, iz] = cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n);
      if (!ok(ix, iz)) return false;
    }
    return true;
  }
  const NEAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function path(from, to) {
    const a = nearest(from[0], from[1]), b = nearest(to[0], to[1]);
    if (!a || !b) return [to];
    const start = a[1] * w + a[0], goal = b[1] * w + b[0];
    const cost = new Float32Array(w * h).fill(Infinity), came = new Int32Array(w * h).fill(-1);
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
        open.push([g + Math.hypot(b[0] - nx, b[1] - nz), next]);
      }
    }
    if (came[goal] < 0 && goal !== start) return [to];
    const cells = [];
    for (let c = goal; c >= 0; c = came[c]) { cells.push(at(c % w, (c - c % w) / w)); if (c === start) break; }
    cells.reverse();
    // Straighten: from each point, go to the furthest one in plain sight.
    const out = [];
    let i = 0;
    while (i < cells.length - 1) {
      let jn = cells.length - 1;
      while (jn > i + 1 && !clear(cells[i], cells[jn])) jn -= 1;
      out.push(cells[jn]);
      i = jn;
    }
    out.push(to);
    return out;
  }
  return { path, free: (x, z) => ok(...cell(x, z)) };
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
  let routes = null;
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
    seats.push({ name: o.name, x: v.x, z: v.z, top: v.y, yaw: Math.atan2(fx, -fy), fx, fz: -fy, bar, sofa, table: bar ? 1.068 : sofa ? 0.422 : 0.757, reach: bar ? 0.5 : sofa ? 0.68 : 0.44, by: null });
  });
  outside = spot('anc_door_main', outside);
  pass = spot('anc_pass', pass);

  let queue = [];             // those whose order is on the rail, the one in hand first
  let others = [];            // served and drinking, or on their way out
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

  // A cup on the table, in the kitchen's own china if it is there.
  const china = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.35 });
  const coffee = new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.3 });
  function cup() {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.055, 20, 1, true), china);
    shell.material.side = THREE.DoubleSide;
    shell.position.y = 0.0325;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.006, 20), china);
    base.position.y = 0.008;
    const drink = new THREE.Mesh(new THREE.CircleGeometry(0.033, 20).rotateX(-Math.PI / 2), coffee);
    drink.position.y = 0.05;
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.04, 0.008, 24), china);
    saucer.position.y = 0.004;
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 8, 14), china);
    ear.position.set(0.04, 0.034, 0);
    g.add(shell, base, drink, saucer, ear);
    g.traverse((o) => { if (o.isMesh) { o.layers.set(DYNAMIC_LAYER); o.castShadow = true; o.raycast = () => {}; } });
    return g;
  }

  function enter(look) {
    const p = makePerson(model, look);
    p.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: signs.calm, depthWrite: false, transparent: true }));
    p.bubble.scale.setScalar(0.22);
    p.bubble.layers.set(DYNAMIC_LAYER);
    p.bubble.raycast = () => {};
    p.bubble.visible = false;
    p.holder.add(p.bubble);
    p.x = outside[0] + (Math.random() - 0.5) * 3; p.z = outside[1] + 1.6 + Math.random();
    p.yaw = Math.PI;
    p.look = 'calm';
    group.add(p.holder);
    born += 1;
    return p;
  }
  function customer() {
    const open = seats.filter((s) => !s.by && !s.covered);
    if (!open.length) return null;
    // People like a table of their own: seats whose neighbours are free first.
    const alone = open.filter((s) => !seats.some((o) => o.by && Math.hypot(o.x - s.x, o.z - s.z) < 1.3));
    const seat = (alone.length ? alone : open)[Math.floor(Math.random() * (alone.length || open.length))];
    const p = enter();
    p.hooked = Math.random() < hooked;
    p.seat = seat; seat.by = p;
    p.state = 'in';
    p.path = routes ? [outside, ...routes.path(outside, [seat.x, seat.z])] : [[seat.x, seat.z]];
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
  const go = (p, to) => { p.path = routes ? routes.path([p.x, p.z], to) : [to]; };
  // Where the waiter stands to talk to someone seated: beside them, off the chair.
  const beside = (s) => [s.x - s.fz * 0.5 - s.fx * 0.05, s.z + s.fx * 0.5 - s.fz * 0.05];

  loadPeople().then((scene) => {
    model = scene;
    routes = createRoutes(k.scene);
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
  // The people hired show: a barista at the bar of the room, then a second and a third waiter.
  function staff(n) {
    // Done again only when the number hired changes, or the first waiter comes or goes.
    const key = `${home ? 1 : 0}:${machines}:${n}`;
    if (!model || key === hired) return;
    // Other people altogether: everybody goes, and who is wanted now comes.
    if (machines !== wasMachines) {
      wasMachines = machines;
      while (crew.length) { const w = crew.pop(); if (w.job) jobs.unshift(w.job); group.remove(w.holder, w.tray, w.pad); }
      if (barista) { group.remove(barista.holder); barista = null; }
    }
    hired = key;
    const want = home ? 1 + (n >= 4 ? 1 : 0) + (n >= 9 ? 1 : 0) : 0;
    while (crew.length < want) serve(LOOKS[machines ? 'robot' : crew.length === 0 ? 'waiter' : crew.length === 1 ? 'waiter2' : 'waiter3'], crew.length);
    while (crew.length > want) { const w = crew.pop(); if (w.job) jobs.unshift(w.job); group.remove(w.holder, w.tray, w.pad); }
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
    } else if (n < 2 && barista) { group.remove(barista.holder); barista = null; }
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
    p.holder.position.set(p.x + shake, 0, p.z - shake * 0.6);
    p.holder.rotation.y = p.yaw + shake * 1.5;
    p.bubble?.position.set(0, (p.sit > 0.5 ? p.seat.top + 1.02 : 1.95), 0);
  }

  function runWaiter(w, dt) {
    let moving = false;
    if (w.state === 'idle') {
      const job = jobs.shift();
      if (job) { w.job = job; w.state = 'to'; w.tray.visible = job.kind === 'bring'; go(w, beside(job.p.seat)); }
      else if (Math.hypot(w.x - w.home[0], w.z - w.home[1]) > 0.05) { if (!w.path?.length) go(w, w.home); moving = !follow(w, dt); }
      else { w.yaw += Math.atan2(Math.sin(0 - w.yaw), Math.cos(0 - w.yaw)) * Math.min(1, dt * 6); }   // faces the room
    } else if (w.state === 'to') {
      // Whoever was waited on may have left meanwhile.
      if (w.job.p.state === 'up' || w.job.p.state === 'out') { w.state = 'idle'; w.job = null; w.tray.visible = false; }
      else if (follow(w, dt)) { w.state = 'at'; w.wait = w.job.kind === 'bring' ? 0.7 : 1.6; }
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
    pose(w, dt, { moving, carry: w.tray.visible, talk: w.state === 'at' && w.job.kind === 'ask' });
    place(w);
    if (w.tray.visible) { const h = handAt(w); w.tray.position.set(h.x, h.y - 0.02, h.z); }
    w.pad.visible = Boolean(w.job) && w.job.kind === 'ask';
    if (w.pad.visible) { w.pad.position.set(w.x + Math.sin(w.yaw) * 0.26, 1.12, w.z + Math.cos(w.yaw) * 0.26); w.pad.rotation.set(-0.5, w.yaw, 0, 'YXZ'); }
  }

  return {
    group,
    // wait: how long the order in hand has waited, in pars (cafe.js › mood). open: there are orders (not free play).
    update(dt, wait, open, count = 3, people = 0) {
      group.visible = open && !hushed;
      if (!model || !open || hushed) return;
      staff(people);
      dt = Math.min(dt, 0.1);
      while (queue.length < count) {
        const p = customer();
        if (!p) break;
        queue.push(p);
      }
      const first = queue[0];
      for (const p of [...queue, ...others]) {
        const s = p.seat;
        let moving = false, mood = 'calm';
        if (p.state === 'in') {
          moving = true;
          if (follow(p, dt)) { p.state = 'sit'; jobs.push({ kind: 'ask', p, done: () => { if (p.state === 'sit') p.state = 'asked'; } }); }
        } else if (p.state === 'sit' || p.state === 'asked' || p.state === 'has') {
          p.sit = Math.min(1, p.sit + dt * 2.2);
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
          if (p.sit === 0) { p.state = 'out'; go(p, outside); p.path.push([outside[0] + (Math.random() - 0.5) * 4, outside[1] + 3]); }
        } else if (p.state === 'out') {
          moving = true;
          p.gone = follow(p, dt);
        }
        if (p.look !== 'glad') show(p, mood);
        p.bubble.visible = p.sit > 0.9 && ((p === first && p.state !== 'has') || p.look === 'glad' && p.gladFor > 0);
        if (p.gladFor > 0) { p.gladFor -= dt; if (p.gladFor <= 0) p.look = 'calm'; }
        pose(p, dt, { moving, mood, seat: s?.top ?? 0.49 });
        place(p);
        if (p.cup) {
          const sp = Math.sin(Math.min(1, p.sip) * Math.PI);
          if (sp > 0.3) { const h = handAt(p); p.cup.position.set(h.x, h.y - 0.015, h.z); }
          else p.cup.position.set(s.x + s.fx * s.reach + s.fz * 0.1, s.table, s.z + s.fz * s.reach - s.fx * 0.1);
        }
        if (p.gone) group.remove(p.holder);
      }
      others = others.filter((p) => !p.gone);
      for (const w of crew) runWaiter(w, dt);
      // Nobody to wait the tables yet: the owner hears the order from the kitchen, after a moment.
      if (!crew.length && jobs.length && (alone += dt) > 1.8) { alone = 0; const job = jobs.shift(); if (job.p.state !== 'up' && job.p.state !== 'out') job.done(); }
      if (barista) { pose(barista, dt, { talk: Math.sin(barista.t * 0.23) > 0.6 }); barista.holder.position.set(barista.x, 0, barista.z); barista.holder.rotation.y = barista.yaw; }
      if (talk) {
        talk.left -= dt;
        const p = talk.p;
        talk.sprite.position.set(p.x, (p.seat?.top ?? 0.5) + 1.2, p.z);
        if (talk.left <= 0 || p.state !== 'has') { group.remove(talk.sprite); talk.sprite.material.map.dispose(); talk = null; }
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
        if (s.by || s.covered) continue;
        const ox = s.x - x, oz = s.z - z, d = Math.hypot(ox, oz);
        if (d > reach || d < 0.05) continue;
        const facing = (ox * dx + oz * dz) / d;
        if (facing < 0.75) continue;
        const score = d - facing;
        if (score < bestScore) { bestScore = score; best = s; }
      }
      return best && { name: best.name, x: best.x, z: best.z, top: best.top, fx: best.fx, fz: best.fz };
    },
    // `why`: who asks (a film, the café not open yet): the room is empty while anybody does.
    hush(on, why = 'film') { if (on) hushes.add(why); else hushes.delete(why); hushed = hushes.size > 0; },
    // How many of those who come in from now on shake (0 to 1).
    hooked(share) { if (share === hooked) return; hooked = share; for (const p of queue) p.hooked = Math.random() < share; if (share > 0 && queue.length && !queue.some((p) => p.hooked)) queue[queue.length - 1].hooked = true; }, shaking: () => queue.filter((p) => p.hooked).length,
    // The first waiter is back, or not yet: with nobody, orders are heard from the kitchen.
    back(on, robots = 0) { home = Boolean(on); machines = robots; },
    // More of the café came in (render.js › loadLater): the ways through it are found again.
    reroute() { if (model) routes = createRoutes(k.scene); },
    // Seats inside these boxes are not to be sat on (something lies over them: idle/world.js).
    cover(boxes) { for (const s of seats) s.covered = boxes.some((b) => s.x >= b.minX && s.x <= b.maxX && s.z >= b.minZ && s.z <= b.maxZ); },
    seat(name) { return seats.find((o) => o.name === name) ?? null; },
    // One of those sitting with a cup says `text` for a few seconds. False when nobody can.
    say(text, secs = 6) {
      const able = others.filter((p) => p.state === 'has' && p.sit > 0.9);
      if (talk || !able.length) return false;
      const p = able[Math.floor(Math.random() * able.length)];
      talk = { p, sprite: words(text), left: secs };
      group.add(talk.sprite);
      return true;
    },
    saying: () => (talk ? { x: talk.p.x, z: talk.p.z } : null),
    crew: () => ({ waiters: crew.length, barista: Boolean(barista) }),
    take(name) { const s = seats.find((o) => o.name === name); if (s && !s.by) { s.by = 'player'; return true; } return false; },
    free(name) { const s = seats.find((o) => o.name === name); if (s?.by === 'player') s.by = null; },
    // For the tests: who is where, and how the first one looks.
    // The orders as the kitchen's screen shows them, in the order of the rail: which table, and
    // whether it has been taken down yet (the waiter's tablet, or the table's own with nobody hired).
    orders: () => queue.map((p) => ({ table: /_T(\d+)_/.exec(p.seat?.name ?? '')?.[1] ?? '', asked: p.state !== 'in' && p.state !== 'sit' })),
    list: () => queue.map((p) => ({ x: p.x, z: p.z, look: p.look, state: p.state, seat: p.seat?.name })),
    others: () => others.map((p) => ({ x: p.x, z: p.z, state: p.state, seat: p.seat?.name, cup: Boolean(p.cup) })),
    leaving: () => others.filter((p) => p.state === 'up' || p.state === 'out').length,
    // How many customers are in the room just now: what it sounds like (kitchen/music.js › murmur).
    count: () => (hushed ? 0 : queue.length + others.length),
    seats: () => seats.map((s) => ({ name: s.name, x: s.x, z: s.z, fx: s.fx, fz: s.fz, bar: Boolean(s.bar), taken: Boolean(s.by) })),
    waiter: () => waiter && { x: waiter.x, z: waiter.z, state: waiter.state, jobs: jobs.length },
    routes: () => routes,
    loaded: () => Boolean(model),
  };
}
