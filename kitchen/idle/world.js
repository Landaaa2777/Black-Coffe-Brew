/* ==========================================================================
   BLACK COFFEE BREW · THE WORLD ROUND THE KITCHEN
   What lives in the café besides the customers (customers.js):
     the cast    people with a name: Beto in the storeroom, Don Anselmo at the
                 door on the first day, the envoy who comes with the third café,
     the films   the camera taken from the player for a moment: the café seen
                 from the sea with its sign, the envoy walking in,
     the photos  a still of each face, taken once from the 3D model, for the
                 talks (dialogue.js),
     the TV      programmes, and now and then a word from the rival,
     the mess    what the closed years left in the room (`Cafe_Mess_*` of
                 models/cafe.glb): the player clears it away, and the room
                 gets its light back.
   It keeps nothing: cafe.js says what has been cleared and who is hired.
   ========================================================================== */
import * as THREE from 'three';
import { createShore } from './shore.js';
import { loadPeople, makePerson, pose, snap, LOOKS } from './people.js';
import { follow } from './customers.js';

const DYNAMIC_LAYER = 1;
const TV = { w: 480, h: 270, each: 14, ad: 10, after: 3 };                     // s for a programme, for the ad; programmes between ads
const DIM = 0.2;              // the room's light with all the mess still there (1 once cleared)

const ease = (u) => u * u * (3 - 2 * u);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createWorld(k, { t, customers, root, restore, sfx }) {
  const scene = k.scene, camera = k.camera;
  const group = new THREE.Group();
  group.name = 'Cafe_Cast';
  scene.add(group);
  scene.updateMatrixWorld(true);
  const at = (name, fallback) => {
    const o = scene.getObjectByName(name);
    return o ? o.getWorldPosition(v3(0, 0, 0)) : fallback;
  };
  const door = at('anc_door_main', v3(1.1, 0, 10.6));

  let model = null;
  const ready = loadPeople().then((m) => { model = m; }).catch(() => {});

  /* ---- The cast ---------------------------------------------------------- */
  const people = new Map();
  const betoNode = scene.getObjectByName('anc_beto');
  const betoAt = betoNode ? betoNode.getWorldPosition(v3(0, 0, 0)) : v3(3.55, 0, 0.5);
  const betoYaw = betoNode?.userData.face ? Math.atan2(betoNode.userData.face[0], -betoNode.userData.face[1]) : Math.PI;
  function cast(id, look, x, z, yaw = 0) {
    drop(id);
    const p = makePerson(model, look);
    Object.assign(p, { id, x, z, yaw, home: yaw, state: 'stand', seat: null, face: 'calm' });
    group.add(p.holder);
    people.set(id, p);
    return p;
  }
  function drop(id) {
    const p = people.get(id);
    if (!p) return;
    if (p.seat) customers.free(p.seat.name);
    group.remove(p.holder);
    people.delete(id);
  }
  const turn = (p, want, dt, rate = 6) => { p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * rate); };
  function runCast(dt) {
    const eye = camera.position;
    for (const p of people.values()) {
      let moving = false;
      if (p.state === 'walk') { moving = !follow(p, dt, p.speed ?? 1.15); if (!moving) { p.state = p.seat ? 'sit' : 'stand'; p.then?.(); p.then = null; } }
      else if (p.state === 'sit') { p.sit = Math.min(1, p.sit + dt * 2.2); turn(p, p.seat.yaw, dt, 8); }
      else {
        p.sit = Math.max(0, p.sit - dt * 2.5);
        // Whoever can be talked to looks at the player who comes near.
        const near = p.talks && !film && Math.hypot(eye.x - p.x, eye.z - p.z) < 2.6;
        turn(p, near || p.speaks ? Math.atan2(eye.x - p.x, eye.z - p.z) : p.home, dt, 4);
      }
      pose(p, dt, { moving, seat: p.seat?.top ?? 0.49, talk: Boolean(p.speaks) });
      p.holder.position.set(p.x, 0, p.z);
      p.holder.rotation.y = p.yaw;
    }
  }
  const walkTo = (p, to, then) => { const r = customers.routes(); p.path = r ? r.path([p.x, p.z], to) : [to]; p.state = 'walk'; p.then = then; };
  const headOf = (p) => v3(p.x, (p.sit > 0.5 && p.seat ? p.seat.top + 0.62 : 1.56 * (p.holder.scale.y || 1)), p.z);

  /* ---- Who is back ------------------------------------------------------- */
  // The café's people come back one by one (cafe.js): Beto to the storeroom, Tomás to the tables.
  // Tomás leaves his bicycle by the door.
  const bike = new THREE.Group();
  {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0xb4431f, roughness: 0.5 });
    const bar = (a, b, mat = red, r = 0.016) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); bike.add(m); };
    for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 8, 28), dark); w.position.set(x, 0.35, 0); bike.add(w); }
    const seat = v3(-0.2, 0.86, 0), head = v3(0.36, 0.86, 0), crank = v3(-0.04, 0.33, 0);
    bar(v3(-0.52, 0.35, 0), seat); bar(seat, head); bar(seat, crank); bar(crank, head); bar(v3(-0.52, 0.35, 0), crank); bar(head, v3(0.52, 0.35, 0)); bar(head, v3(0.36, 1.0, 0), dark); bar(v3(0.36, 1.0, -0.22), v3(0.36, 1.0, 0.22), dark);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.12), dark); saddle.position.set(-0.22, 0.9, 0); bike.add(saddle);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: 0xd9541e, roughness: 0.7 })); box.position.set(-0.5, 0.9, 0); bike.add(box);
    bike.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    bike.position.set(door.x + 2.3, 0, door.z + 0.9); bike.rotation.set(0, 0.5, -0.13);
    bike.name = 'Cafe_Bicycle'; bike.visible = false;
    group.add(bike);
  }
  const back = { beto: false, tomas: false };
  function runBack(who, robots = 0) {
    for (const id of ['beto', 'tomas']) back[id] = Boolean(who[id]);
    // The contract sends machines in the place of the people (cafe.js › pact).
    customers.back?.(back.tomas || robots > 0, robots);
    bike.visible = (back.tomas && !robots) || arriving === 'tomas';
    if (film) return;
    if (back.beto && !people.has('beto')) cast('beto', LOOKS.beto, betoAt.x, betoAt.z, betoYaw).talks = true;
    else if (!back.beto && people.has('beto')) drop('beto');
  }
  let arriving = '';

  /* ---- The order screen ---------------------------------------------------- */
  // On the kitchen wall, over the counter: one card for each ticket of the rail. A card is grey
  // while the order is still being taken at the table, and lights up, with a bell, once the
  // waiter has it on the tablet. The first card is the one in hand.
  const kds = { canvas: document.createElement('canvas'), key: '', seen: new WeakMap(), count: 0, lit: new WeakSet(), age: 0 };
  {
    kds.canvas.width = 1024; kds.canvas.height = 448;
    kds.map = new THREE.CanvasTexture(kds.canvas);
    kds.map.colorSpace = THREE.SRGBColorSpace;
    const node = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.04), new THREE.MeshBasicMaterial({ color: 0x17181c }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.5), new THREE.MeshBasicMaterial({ map: kds.map }));
    face.position.z = 0.021;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.14), new THREE.MeshBasicMaterial({ color: 0x17181c }));
    arm.position.set(0, 0.05, -0.08);
    node.add(frame, face, arm);
    const espresso = k.nodes?.Espresso, hob = k.nodes?.Hob;
    const a = espresso ? new THREE.Box3().setFromObject(espresso) : null, b = hob ? new THREE.Box3().setFromObject(hob) : null;
    // Beside the machine, above the shelf, leaning down toward whoever is brewing.
    node.position.set(a ? a.max.x + 0.36 : 0.65, 2.18, a ? a.min.z + 0.02 : -1.83);
    node.rotation.x = 0.2;
    node.name = 'Cafe_OrderScreen';
    node.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    scene.add(node);
    kds.node = node;
  }
  function drawOrders(list, dt) {
    kds.age += dt;
    const at = customers.orders?.() ?? [];
    const cards = list.slice(0, 4).map((o, n) => {
      if (!kds.seen.has(o.ref)) kds.seen.set(o.ref, (kds.count += 1));
      const taken = n === 0 || (at[n]?.asked ?? true);
      if (taken && !kds.lit.has(o.ref)) { kds.lit.add(o.ref); if (kds.age > 4 && n > 0) sfx?.shot('order'); }
      return { n: kds.seen.get(o.ref), name: t(o.name), table: o.special ? t('Special of the day') : at[n]?.table ? t('Table {n}', { n: at[n].table }) : t('Bar'), taken, now: n === 0, held: n === 0 && !o.taken, left: o.left, critic: o.critic, note: o.note };
    });
    const key = JSON.stringify(cards);
    kds.node.visible = list.length > 0;
    if (key === kds.key) return;
    kds.key = key;
    const g = kds.canvas.getContext('2d'), W = 1024, H = 448;
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b2430'; g.fillRect(0, 0, W, 62);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = '800 30px sans-serif'; g.fillStyle = '#f3ead9'; g.fillText(t('ORDERS'), 24, 32);
    g.textAlign = 'right'; g.font = '600 24px sans-serif'; g.fillStyle = '#8fa3ba';
    g.fillText(t('{n} waiting', { n: cards.length }), W - 24, 32);
    const w = 236, gap = 12, x0 = 22;
    cards.forEach((c, i) => {
      const x = x0 + i * (w + gap), y = 78, h = 346;
      g.fillStyle = !c.taken ? '#222a35' : c.now ? '#f3ead9' : '#e2d6bf';
      g.fillRect(x, y, w, h);
      g.fillStyle = !c.taken ? '#39434f' : c.now ? '#c8862b' : c.critic ? '#7b3fa0' : '#5a4632';
      g.fillRect(x, y, w, 54);
      g.textAlign = 'left'; g.font = '800 30px sans-serif'; g.fillStyle = '#ffffff';
      g.fillText(`#${String(c.n).padStart(2, '0')}`, x + 12, y + 28);
      g.textAlign = 'right'; g.font = '700 25px sans-serif';
      g.fillText(c.table, x + w - 12, y + 28, w - 96);
      g.textAlign = 'left';
      const ink = c.taken ? '#1c1410' : '#7d8894';
      g.fillStyle = ink;
      if (!c.taken) {
        g.font = '600 28px sans-serif';
        wrap(g, t('Taking the order…'), x + 14, y + 104, w - 28, 34);
        return;
      }
      g.font = '800 40px sans-serif';
      const y1 = wrap(g, c.name, x + 14, y + 104, w - 28, 44);
      g.font = '600 24px sans-serif'; g.fillStyle = '#5c5146';
      if (c.note) wrap(g, c.note, x + 14, y1 + 8, w - 28, 28);
      g.font = '800 26px sans-serif'; g.fillStyle = c.now ? '#b3541e' : '#5c5146';
      g.fillText(c.held ? t('TAKE IT: ENTER') : c.now ? t('IN HAND') : c.critic ? t('CRITIC') : t('WAITING'), x + 14, y + h - (c.left === null || c.left === undefined ? 28 : 46), w - 28);
      // The customer's patience: green, then amber, then red.
      if (c.left !== null && c.left !== undefined) {
        g.fillStyle = '#c9bda6'; g.fillRect(x + 14, y + h - 26, w - 28, 12);
        g.fillStyle = c.left > 0.5 ? '#3f9b4b' : c.left > 0.25 ? '#d99a1c' : '#c8321e';
        g.fillRect(x + 14, y + h - 26, (w - 28) * c.left, 12);
      }
    });
    kds.map.needsUpdate = true;
  }
  // Text on several lines; returns where the next line would go.
  function wrap(g, text, x, y, max, line) {
    let row = '';
    for (const word of String(text).split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (row && g.measureText(next).width > max) { g.fillText(row, x, y); y += line; row = word; } else row = next;
    }
    if (row) { g.fillText(row, x, y); y += line; }
    return y;
  }

  /* ---- The file, on its board ---------------------------------------------- */
  // A cork board on two legs beside Beto, once the contract is refused: each part of the file is
  // pinned to it as it comes (cafe.js › fileParts), and a red thread goes from one to the next.
  const board = { node: new THREE.Group(), canvas: document.createElement('canvas'), key: '' };
  {
    board.canvas.width = 512; board.canvas.height = 352;
    board.map = new THREE.CanvasTexture(board.canvas);
    board.map.colorSpace = THREE.SRGBColorSpace;
    const wood = new THREE.MeshBasicMaterial({ color: 0x5a3f28 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.8), new THREE.MeshBasicMaterial({ map: board.map }));
    face.position.set(0, 1.42, 0.021);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.88, 0.04), wood);
    back.position.set(0, 1.42, 0);
    board.node.add(back, face);
    for (const x of [-0.5, 0.5]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.86, 0.05), wood); leg.position.set(x, 0.93, -0.03); leg.rotation.x = -0.07; board.node.add(leg); }
    // To one side of him, turned a little toward whoever comes in.
    const side = betoYaw + Math.PI / 2;
    board.node.position.set(betoAt.x + Math.sin(side) * 0.95 - Math.sin(betoYaw) * 0.25, 0, betoAt.z + Math.cos(side) * 0.95 - Math.cos(betoYaw) * 0.25);
    board.node.rotation.y = betoYaw - 0.35;
    board.node.name = 'Cafe_FileBoard';
    board.node.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    board.node.visible = false;
    group.add(board.node);
  }
  function drawBoard(file) {
    const key = JSON.stringify(file);
    if (key === board.key) return;
    board.key = key;
    board.node.visible = Boolean(file);
    if (!file) return;
    const g = board.canvas.getContext('2d'), W = 512, H = 352;
    g.fillStyle = '#b98a55'; g.fillRect(0, 0, W, H);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i += 1) { g.fillStyle = `rgba(${90 + rnd() * 60},${60 + rnd() * 40},${30 + rnd() * 20},0.35)`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
    const pins = [];
    const sheet = (x, y, w, h, tilt, paper, draw) => {
      g.save(); g.translate(x, y); g.rotate(tilt);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      g.fillStyle = paper; g.fillRect(-w / 2, -h / 2, w, h);
      draw?.(w, h);
      g.fillStyle = '#b3261e'; g.beginPath(); g.arc(0, -h / 2 + 9, 6, 0, 7); g.fill();
      g.restore();
      pins.push([x - Math.sin(tilt) * (-h / 2 + 9), y + Math.cos(tilt) * (-h / 2 + 9)]);
    };
    const rows = (n, ink = '#3a3a3a') => (w, h) => { g.fillStyle = ink; for (let i = 0; i < n; i += 1) g.fillRect(-w / 2 + 9, -h / 2 + 22 + i * 9, (w - 18) * (0.55 + ((i * 37) % 40) / 100), 2.5); };
    // The proofs: a card for each (a review, an invoice, the card of an inspector).
    for (let i = 0; i < file.proofs; i += 1) sheet(70 + i * 78, 78 + (i % 2) * 14, 64, 82, (i - 1) * 0.09, ['#f1ead9', '#e9e2c8', '#dfe6ea'][i % 3], rows(5));
    if (file.carmen) sheet(372, 96, 96, 124, 0.06, '#f4efe2', (w, h) => { g.strokeStyle = '#9db7d6'; g.lineWidth = 1; for (let y = -h / 2 + 26; y < h / 2 - 6; y += 9) { g.beginPath(); g.moveTo(-w / 2 + 6, y); g.lineTo(w / 2 - 6, y); g.stroke(); } rows(10, '#28324a')(w, h); });
    if (file.beto) sheet(128, 246, 104, 118, -0.05, '#ece7da', (w, h) => { g.fillStyle = '#3a3a3a'; for (let c = 0; c < 4; c += 1) for (let r = 0; r < 9; r += 1) g.fillRect(-w / 2 + 10 + c * 23, -h / 2 + 24 + r * 9.5, 15, 2.5); });
    if (file.vidal) sheet(278, 250, 112, 70, 0.04, '#d9c9a3', (w, h) => { g.strokeStyle = '#8f7d55'; g.lineWidth = 2; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(0, 2); g.lineTo(w / 2, -h / 2); g.stroke(); });
    // Those who left the rival's coffee: a tally, five by five.
    if (file.quit > 0) sheet(418, 262, 110, 74, -0.03, '#f1ead9', (w) => { g.strokeStyle = '#1f1f1f'; g.lineWidth = 2.4; for (let i = 0; i < file.quit; i += 1) { const five = Math.floor(i / 5), k = i % 5, x0 = -w / 2 + 12 + five * 32; g.beginPath(); if (k < 4) { g.moveTo(x0 + k * 5, -8); g.lineTo(x0 + k * 5, 18); } else { g.moveTo(x0 - 3, 14); g.lineTo(x0 + 19, -5); } g.stroke(); } });
    // The thread, from pin to pin.
    g.strokeStyle = '#b3261e'; g.lineWidth = 2;
    g.beginPath(); pins.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    board.map.needsUpdate = true;
  }

  /* ---- The regulars ------------------------------------------------------ */
  // Don Lucho takes a stool at the bar; Doña Carmen a table by the wall, once the room is half
  // cleared. They sit as long as the café is open, and can be talked to (cafe.js › talkTo).
  const REGULARS = [{ id: 'lucho', want: /Stool/, from: 0 }, { id: 'carmen', want: /T2/, from: 4 }, { id: 'anselmo', want: /T4/, from: Infinity }];
  let seating = 0, settledIn = false;
  function runRegulars(dt, on, tidied) {
    if ((seating -= dt) > 0) return;
    seating = 2;
    for (const r of REGULARS) {
      const here = people.get(r.id);
      if (!on || tidied < Math.min(r.from, mess.length)) { if (here) drop(r.id); continue; }
      if (here) continue;
      const free = customers.seats().filter((s) => !s.taken && r.want.test(s.name) && !customers.seat(s.name)?.covered);
      const pick = free[free.length - 1];
      if (!pick || !customers.take(pick.name)) continue;
      const seat = customers.seat(pick.name);
      // Whoever was here when the day began is at the table already; the rest come in by the door.
      if (!settledIn || film) {
        const p = cast(r.id, LOOKS[r.id], seat.x, seat.z, seat.yaw);
        Object.assign(p, { seat, state: 'sit', sit: 1, talks: true });
      } else {
        const p = cast(r.id, LOOKS[r.id], door.x, door.z + 1.6, Math.PI);
        p.seat = seat;
        sfx?.shot('door');
        walkTo(p, [seat.x, seat.z], () => { p.talks = true; });
      }
    }
    if (on) settledIn = true;
  }

  /* ---- The photos -------------------------------------------------------- */
  const photo = (who, face, guise) => (model ? snap(model, who, face, guise) : '');

  /* ---- The films --------------------------------------------------------- */
  const veil = document.createElement('div');
  veil.className = 'film';
  veil.hidden = true;
  veil.innerHTML = '<div class="film__bar"></div><p class="film__caption" data-film-caption></p><div class="film__bar film__bar--low"><span data-film-skip></span></div><div class="film__fade" data-film-fade></div>';
  root.append(veil);
  const captionEl = veil.querySelector('[data-film-caption]'), fadeEl = veil.querySelector('[data-film-fade]'), skipEl = veil.querySelector('[data-film-skip]');
  let film = null;            // { pos, look, run(dt) } while the camera is not the player's
  // The sign stands outside, in the part of the café that may come in later (render.js › loadLater).
  let sign = [];
  const findSign = () => { if (!sign.length) sign = ['Cafe_ForSale', 'Cafe_ForSale_Board'].map((n) => scene.getObjectByName(n)).filter(Boolean); return sign; };
  function forSale(on) {
    findSign();
    for (const o of sign) o.visible = on;
    const board = sign.find((o) => o.name === 'Cafe_ForSale_Board');
    if (!on || !board || board.userData.painted) return;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#a8321e'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#f3ead9'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 228);
    g.fillStyle = '#f3ead9'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = t('FOR SALE');
    let size = 120;
    do { size -= 6; g.font = `800 ${size}px sans-serif`; } while (g.measureText(text).width > 440 && size > 30);
    g.fillText(text, 256, 132);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false;
    map.wrapS = THREE.RepeatWrapping; map.repeat.x = -1;      // the board is read from the sea side
    board.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }); });
    board.userData.painted = true;
  }
  forSale(false);

  const wait = (secs) => new Promise((done) => { timers.push({ left: secs, done }); });
  const timers = [];
  // The camera flies from where it is to `pos`, looking at `look()`; resolves when there. A key or a click cuts it short.
  function fly(pos, look, secs) {
    const from = camera.position.clone();
    return new Promise((done) => {
      let u = 0;
      film.skip = () => { u = 1; };
      film.run = (dt) => {
        u = Math.min(1, u + dt / secs);
        camera.position.lerpVectors(from, pos, ease(u));
        camera.lookAt(look(u));
        if (u >= 1) { film.run = () => camera.lookAt(look(1)); film.skip = null; done(); }
      };
    });
  }
  const fade = async (to, secs = 0.5) => { fadeEl.style.transitionDuration = `${secs}s`; fadeEl.style.opacity = String(to); await wait(secs); };
  const onKey = (e) => { if (film?.skip && (e.type === 'pointerdown' || ['Enter', 'Space', 'Escape'].includes(e.code))) film.skip(); };
  function begin(caption = '') {
    film = { back: camera.position.clone(), run: null, skip: null };
    veil.hidden = false;
    k.looks?.film(true);          // what is not looked at goes soft (looks.js)
    root.classList.add('is-film');
    captionEl.textContent = caption;
    skipEl.textContent = matchMedia('(pointer: coarse)').matches ? t('Tap: skip') : t('Enter: skip');
    document.exitPointerLock?.();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onKey);
  }
  function end() {
    camera.position.copy(film.back);
    film = null;
    sfx?.bed(null);
    k.looks?.film(false);
    veil.hidden = true;
    root.classList.remove('is-film');
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onKey);
    fadeEl.style.opacity = '0';
    restore?.();
  }

  async function arrive(talk, id, look, caption) {
    begin(caption);
    arriving = id;
    if (id === 'tomas') { bike.visible = true; sfx?.shot('bell'); } else sfx?.shot('door');
    drop(id);
    const e = cast(`${id}:in`, look, door.x, door.z + 2.6, Math.PI);
    const head = () => headOf(e);
    await fly(v3(door.x - 2.2, 1.7, door.z - 4.4), head, 1.6);
    await new Promise((done) => { film.run = () => camera.lookAt(head()); walkTo(e, [door.x, door.z - 1.6], done); });
    captionEl.textContent = '';
    e.speaks = true;
    await fly(v3(e.x - 0.5, 1.55, e.z - 1.5), head, 1.4);
    await talk();
    await fade(1);
    drop(`${id}:in`);
    arriving = '';
    end();
  }

  /* ---- The drive ---------------------------------------------------------- */
  // An avenue far below the café, for the first film: every café on it closed, each a different
  // colour, and the rival's kiosk on every corner. Built once, flat colours, thrown away after.
  const CITY_Y = -300, CITY_X = -160, CITY_LONG = 118;
  function buildCity() {
    const set = new THREE.Group();
    set.name = 'City_Drive';
    set.position.set(CITY_X, CITY_Y, 0);
    const flat = (color, more = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...more });
    const box = (w, h, d, x, y, z, color, more) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? flat(color, more) : color); m.position.set(x, y, z); set.add(m); return m; };
    const write = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map; };
    const label = (text, ink, paper, w = 256, h = 64) => flat(0xffffff, { map: write(w, h, (g) => { g.fillStyle = paper; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = h * 0.62; do { g.font = `700 ${size}px sans-serif`; size -= 2; } while (g.measureText(text).width > w - 24 && size > 10); g.fillText(text, w / 2, h / 2 + 2); }) });
    // An overcast evening, the road, the pavements.
    const sky = 0xc3cedb, deep = CITY_LONG + 80, mid = -CITY_LONG / 2;
    box(90, 1, deep, 0, 54, mid, sky); box(90, 60, 1, 0, 24, mid - deep / 2, sky); box(90, 60, 1, 0, 24, mid + deep / 2, sky);
    for (const side of [-1, 1]) box(1, 60, deep, side * 45, 24, mid, sky);
    box(90, 0.1, deep, 0, -0.06, mid, 0x545a61); box(9, 0.1, CITY_LONG + 60, 0, -0.05, -CITY_LONG / 2, 0x3d4148);
    for (let z = 6; z > -CITY_LONG - 20; z -= 6) box(0.16, 0.01, 2.6, 0, 0.005, z, 0xb9b39f);
    for (const side of [-1, 1]) box(5, 0.22, CITY_LONG + 60, side * 7, 0.06, -CITY_LONG / 2, 0x9ba1a8);
    const closed = label(t('CLOSED'), '#7a1d12', '#efe7d6'), rent = label(t('FOR RENT'), '#1c1c1c', '#f1d35a');
    const NAMES_OF = ['Café Luna', 'El Tostador', 'La Taza', 'Café Sol', 'Aroma', 'Dos Granos', 'Café Central', 'La Esquina', 'Café Mar', 'El Molino', 'La Molienda', 'Café Norte'];
    const PAINT = [0xe3a585, 0x9dbcad, 0xe8cc85, 0xa4b0d6, 0xd595a8, 0xbccf96, 0xe0bda3, 0x8cb9c8, 0xe9a977, 0xc2a8d6, 0xadcdbb, 0xd6bd8a];
    const kiosk = flat(0xffffff, { toneMapped: false, map: write(256, 64, (g, w, h) => { g.fillStyle = '#0d1a14'; g.fillRect(0, 0, w, h); g.fillStyle = '#58e08a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 40px sans-serif'; g.fillText('MegaBrew', w / 2, h / 2 + 2); }) });
    let n = 0;
    for (const side of [-1, 1]) {
      for (let z = -4; z > -CITY_LONG - 6; z -= 9, n += 1) {
        const x = side * 11.2, face = side * 9.45, turn = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        const sign = (mat, w, h, y, dz, tilt = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(face - side * 0.02, y, z + dz); m.rotation.set(0, turn, 0); m.rotateZ(tilt); set.add(m); };
        if (n % 4 === 2) {
          // The rival's kiosk: lit, a machine behind the counter, a queue that does not move.
          box(3.4, 3.4, 8.6, x, 1.7, z, 0xe9efe9, { toneMapped: false });
          sign(kiosk, 5.2, 1.1, 2.75, 0);
          box(0.3, 1.1, 5, face - side * 0.5, 0.55, z, 0x1f3a2c);
          if (model) {
            const stand = (look, px, pz, yaw) => { const m = makePerson(model, look); pose(m, 0.016, {}); m.holder.position.set(px, 0.17, pz); m.holder.rotation.y = yaw; m.holder.traverse((o) => { if (o.isMesh) { const from = o.material; o.material = new THREE.MeshBasicMaterial({ color: from.color.clone().multiplyScalar(1.25), map: from.map ?? null, fog: false }); o.castShadow = false; } }); set.add(m.holder); };
            stand(LOOKS.robot, face - side * 0.1, z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
            for (let q = 0; q < 4; q += 1) stand({ seed: 400 + n * 7 + q }, face - side * 1.3, z + 1.6 + q * 0.85, Math.PI);
          }
          continue;
        }
        // A café that was: its colour, its name, the shutter down, a paper on it.
        const tall = 4.2 + (n * 37 % 5) * 0.5;
        box(3.4, tall, 8.6, x, tall / 2, z, PAINT[n % PAINT.length]);
        box(0.1, 2.5, 5.6, face, 1.35, z, 0xa2a8af);
        for (let y = 0.3; y < 2.6; y += 0.3) box(0.12, 0.03, 5.6, face - side * 0.01, y, z, 0x7d838a);
        box(0.9, 0.12, 6.4, face - side * 0.4, 2.95, z, [0x8a2f24, 0x2f5a47, 0x34506e, 0x8a6a24][n % 4]);
        sign(label(NAMES_OF[n % NAMES_OF.length], '#f3ead9', '#2a211b'), 5.6, 0.9, 3.6, 0);
        sign(n % 3 ? closed : rent, 1.5, 0.42, 1.55, (n % 2 ? 0.9 : -0.7), (n % 5 - 2) * 0.05);
      }
    }
    // The bonnet of the car, in front of whoever drives.
    const hood = box(1.9, 0.5, 2.2, 0, 0, 0, 0x7a3a2c);
    set.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; if (o.isSkinnedMesh) o.frustumCulled = false; });
    group.add(set);
    return { set, hood };
  }
  // Drives down it once. A key cuts it short.
  async function drive() {
    const city = buildCity();
    const lane = CITY_X + 2.1, says = [
      t('Two years since they gave my apron to a machine.'),
      t('I worked in half of these. Closed, every one of them.'),
      t('And on every corner, that same cup. I never liked it.'),
      t('One address left on my list. An old café, by the sea. Let it be this one.'),
    ];
    fadeEl.style.transitionDuration = '0s'; fadeEl.style.opacity = '1';
    camera.position.set(lane, CITY_Y + 1.3, 0);
    sfx?.bed('car');
    camera.lookAt(lane, CITY_Y + 1.4, -20);
    await wait(0.4);
    fade(0, 1.5);
    await new Promise((done) => {
      let z = 0;
      film.skip = () => { z = -CITY_LONG; };
      film.run = (dt) => {
        z = Math.max(-CITY_LONG, z - dt * 8.5);
        const sway = Math.sin(z * 0.045);
        camera.position.set(lane, CITY_Y + 1.3, z);
        camera.lookAt(lane + sway * 5.5, CITY_Y + 1.7, z - 12);
        city.hood.position.set(lane - CITY_X, 0.55, z - 2.1);
        captionEl.textContent = says[Math.min(says.length - 1, Math.floor(-z / CITY_LONG * says.length))];
        if (z <= -CITY_LONG) { film.skip = null; film.run = null; done(); }
      };
    });
    sfx?.bed(null);
    await fade(1, 0.8);
    captionEl.textContent = '';
    group.remove(city.set);
    city.set.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
  }

  /* ---- The tower, from the inside ---------------------------------------- */
  // Two rooms far below the café, where nothing else is: the lobby, with nobody in it, and the
  // meeting room with its screen. Built the first time a film goes there; flat colours, no lights.
  const TOWER_Y = -300;
  let tower = null;
  function buildTower() {
    if (tower) return tower;
    const set = new THREE.Group();
    set.name = 'Tower_Inside';
    set.position.y = TOWER_Y;
    const flat = (color, more = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...more });
    const box = (w, h, d, x, y, z, color, more) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? flat(color, more) : color); m.position.set(x, y, z); set.add(m); return m; };
    const write = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map; };
    // Walls that are darker near the floor, as if lit from above.
    const wall = flat(0xffffff, { map: write(8, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#8b97a8'); l.addColorStop(0.5, '#5d6877'); l.addColorStop(1, '#2c333d'); g.fillStyle = l; g.fillRect(0, 0, w, h); }) });
    const room = (cx, w, h, d, floor) => {
      box(w, 0.1, d, cx, -0.05, -d / 2, floor); box(w, 0.1, d, cx, h + 0.05, -d / 2, 0x1d2128);
      box(0.1, h, d, cx - w / 2, h / 2, -d / 2, wall); box(0.1, h, d, cx + w / 2, h / 2, -d / 2, wall);
      box(w, h, 0.1, cx, h / 2, 0.05, wall); box(w, h, 0.1, cx, h / 2, -d - 0.05, wall);
      for (let z = -2; z > -d; z -= 4) { box(0.35, 0.03, 2.6, cx, h - 0.02, z, 0xe6eeff, { toneMapped: false }); box(0.5, 0.004, 2.8, cx, 0.003, z, 0x596574); }
    };
    // The lobby: a desk with nobody at it, gates that open by themselves, a screen on the far wall.
    room(0, 10, 4.6, 24, 0x2a303a);
    box(3.4, 1.05, 0.8, -2.7, 0.525, -9, 0x4a5362); box(3.5, 0.04, 0.9, -2.7, 1.07, -9, 0x97a3b3);
    box(0.5, 0.34, 0.03, -2.7, 1.3, -9, 0x9fd0ff, { toneMapped: false });
    for (const x of [-1.5, -0.5, 0.5, 1.5]) { box(0.16, 1, 1.2, x, 0.5, -14.5, 0x97a3b3); box(0.06, 0.06, 0.06, x, 1.04, -13.95, 0x39ff7a, { toneMapped: false }); }
    for (const x of [3.1, 4.0]) box(0.85, 2.3, 0.06, x, 1.15, -23.9, 0xa9b4c2);
    const greet = box(4.4, 2.4, 0.04, -0.6, 2.2, -23.9, 0x101820);
    box(4.6, 2.6, 0.02, -0.6, 2.2, -23.95, 0x050608);
    // The meeting room: a long table, every chair pushed in exactly, a hole in the wall for the screen.
    const X = 40;
    room(X, 7, 3.4, 14, 0x2e333c);
    box(1.5, 0.07, 8, X, 0.74, -6.5, 0x6a4326); box(1.2, 0.7, 7.4, X, 0.35, -6.5, 0x2e1d11);
    const chair = (x, z, turn) => { const c = new THREE.Group(); const part = (w, h, d, y, zz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(0x1b1d23)); m.position.set(0, y, zz); c.add(m); }; part(0.5, 0.07, 0.5, 0.47, 0); part(0.5, 0.62, 0.06, 0.8, 0.24); part(0.08, 0.44, 0.08, 0.22, 0); c.position.set(x, 0, z); c.rotation.y = turn; set.add(c); };
    for (let z = -3.5; z >= -9.5; z -= 2) { chair(X - 1.1, z, -Math.PI / 2); chair(X + 1.1, z, Math.PI / 2); }
    chair(X, -1.7, 0);
    const paper = new THREE.Group();
    { const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.004, 0.3), flat(0xf1ece0)); const pen = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.14), flat(0x101114)); pen.position.set(0.16, 0.006, 0); paper.add(sheet, pen); }
    paper.position.set(X, 0.78, -3.05); paper.visible = false; set.add(paper);
    // The front of the screen: four pieces round the hole. He stands behind it, larger than life.
    const zf = -12.6, sw = 3.4, sh = 1.9, sy = 1.8;
    box(7, sy - sh / 2, 0.2, X, (sy - sh / 2) / 2, zf, wall); box(7, 3.4 - sy - sh / 2, 0.2, X, 3.4 - (3.4 - sy - sh / 2) / 2, zf, wall);
    box((7 - sw) / 2, sh, 0.2, X - sw / 2 - (7 - sw) / 4, sy, zf, wall); box((7 - sw) / 2, sh, 0.2, X + sw / 2 + (7 - sw) / 4, sy, zf, wall);
    for (const [w, h, x, y] of [[sw + 0.16, 0.08, 0, sh / 2], [sw + 0.16, 0.08, 0, -sh / 2], [0.08, sh, -sw / 2, 0], [0.08, sh, sw / 2, 0]]) box(w, h, 0.24, X + x, sy + y, zf, 0x050608);
    const backdrop = box(sw + 0.4, sh + 0.4, 0.02, X, sy, -13.9, flat(0xffffff, { map: write(8, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#b9c6d6'); l.addColorStop(1, '#6f7c8d'); g.fillStyle = l; g.fillRect(0, 0, w, h); }) }));
    const lines = write(4, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(120,170,255,0.07)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5); });
    const glass = box(sw, sh, 0.01, X, sy, zf + 0.09, flat(0xffffff, { map: lines, transparent: true, depthWrite: false }));
    const dark = box(sw, sh, 0.01, X, sy, zf + 0.1, 0x030405); dark.visible = false;
    // Hugo Brandt, as the screen shows him: flat as a picture, and he never moves.
    const man = makePerson(model, LOOKS.brandt);
    pose(man, 0.016, {});
    man.holder.scale.multiplyScalar(3.1);
    man.holder.position.set(X, sy + 0.2 - 1.62 * 3.1, -13.35);
    man.holder.traverse((o) => { if (o.isMesh) { const from = o.material; o.material = new THREE.MeshBasicMaterial({ color: from.color.clone().multiplyScalar(1.5).addScalar(0.03), map: from.map ?? null, fog: false }); o.castShadow = false; } });
    set.add(man.holder);
    set.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; o.frustumCulled = o.isSkinnedMesh ? false : o.frustumCulled; });
    set.visible = false;
    group.add(set);
    // What the screen in the lobby says, in the language of the moment.
    const welcome = () => {
      greet.material.map?.dispose();
      greet.material = flat(0xffffff, { toneMapped: false, map: write(1024, 560, (g, w, h) => {
        g.fillStyle = '#0c1620'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#7fd0ff'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 120, 54, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#dff2ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const fit = (text, y, size, weight = 700) => { do { g.font = `${weight} ${size}px sans-serif`; size -= 4; } while (g.measureText(text).width > w - 120 && size > 24); g.fillText(text, w / 2, y); };
        fit(t('WELCOME'), 260, 96, 800); fit(t('YOU ARE EXPECTED'), 370, 72); g.fillStyle = '#7fd0ff'; fit(t('FLOOR 40 · THE LIFT IS WAITING'), 470, 44, 500);
      }) });
    };
    tower = { set, paper, man, glass, dark, backdrop, welcome, X, at: (x, y, z) => v3(x, TOWER_Y + y, z) };
    return tower;
  }
  // Into the tower: the lobby, then the meeting room. Leaves the camera sitting at the table.
  async function toTower(first) {
    const T = buildTower();
    await fade(1, 0.8);
    T.welcome();
    T.set.visible = true; T.paper.visible = false;
    sfx?.bed('tower_hum');
    T.man.holder.visible = first; T.glass.visible = first; T.dark.visible = !first;
    camera.position.copy(T.at(0, 1.62, -1.5));
    film.run = () => camera.lookAt(T.at(-0.6, 2.1, -24));
    captionEl.textContent = first ? t('A car from MegaBrew was waiting outside. Nobody was driving it.') : '';
    await fade(0, 0.8);
    await wait(first ? 2.6 : 0.6);
    captionEl.textContent = first ? t('The lobby of the tower. Nobody at the desk. Nobody anywhere.') : t('The same lobby. The gates open before you reach them.');
    await fly(T.at(0, 1.62, -12.5), () => T.at(-0.6, 2.1, -24), first ? 6 : 3.5);
    captionEl.textContent = '';
    await fly(T.at(-0.4, 1.7, -19.6), () => T.at(-0.6, 2.2, -24), first ? 3.2 : 1.6);
    await wait(first ? 2.2 : 0.4);
    sfx?.shot('ding');
    await fade(1, 0.6);
    camera.position.copy(T.at(T.X, 1.5, -0.9));
    const screen = () => T.at(T.X, 1.75, -12.6);
    film.run = () => camera.lookAt(screen());
    captionEl.textContent = first ? t('Floor 10. A long table. Every chair pushed in exactly.') : t('The same room. The screen is off.');
    await fade(0, 0.6);
    await fly(T.at(T.X, 1.32, first ? -2.2 : -7.5), screen, first ? 4.5 : 3);
    captionEl.textContent = '';
    return T;
  }

  const FILMS = {
    // Eight cafés: the tower sends for the player (cafe.js). The scene ends in the choice.
    async summons(talk) {
      begin('');
      const T = await toTower(true);
      await fly(T.at(T.X, 1.35, -8.6), () => T.at(T.X, 1.8, -12.6), 3.5);
      T.paper.visible = true;
      sfx?.shot('screen');
      await talk();
      await fade(1, 0.8);
      T.set.visible = false;
      end();
    },
    // The contract, at its end: the tower again, a blow, and the café that goes on without the player.
    async replaced(talk) {
      begin('');
      await talk();
      const T = await toTower(false);
      await wait(2);
      captionEl.textContent = t('A door opens behind you.');
      await wait(1.6);
      // The blow: nothing is seen. Everything goes black, and stays black.
      captionEl.textContent = '';
      fadeEl.style.transitionDuration = '0s'; fadeEl.style.opacity = '1';
      sfx?.bed(null);
      sfx?.shot('blow');
      await wait(4);
      T.set.visible = false;
      // The café, some morning after.
      const stools = customers.seats().filter((s) => s.bar);
      const bar = stools.length ? v3(stools.reduce((a, s) => a + s.x + s.fx * 1.25, 0) / stools.length, 0, stools.reduce((a, s) => a + s.z + s.fz * 1.25, 0) / stools.length) : v3(door.x, 0, door.z - 5);
      const face = stools.length ? Math.atan2(-stools[0].fx, -stools[0].fz) : 0;
      const double = cast('double', LOOKS.double, bar.x - 0.7, bar.z, face);
      const head = () => headOf(double);
      // Nothing of the closed years is left, and they queue from the door: every one of them standing still.
      for (const m of mess) { m.node.visible = false; if (m.real) m.real.visible = true; }
      const QUEUE = [LOOKS.lucho, LOOKS.waiter2, LOOKS.carmen, LOOKS.waiter3, LOOKS.tomas, LOOKS.envoy];
      QUEUE.forEach((look, n) => cast(`queue${n}`, { ...look, seed: 101 + n * 7 }, door.x + 0.75 + (n % 2) * 0.12, door.z - 0.9 - n * 0.72, Math.PI));
      camera.position.set(door.x - 2.4, 2.1, door.z - 1.2);
      film.run = () => camera.lookAt(bar.x, 1.3, bar.z);
      captionEl.textContent = t('The café opens at six. They were queuing already.');
      await fade(0, 2.5);
      await fly(v3(door.x - 1.2, 1.7, door.z - 4.2), () => v3(bar.x, 1.3, bar.z), 6);
      captionEl.textContent = t('Nobody waits. Nobody talks. Every cup is the same.');
      await fly(v3(bar.x - 0.7 + Math.sin(face) * 2.6, 1.6, bar.z + Math.cos(face) * 2.6), head, 6);
      captionEl.textContent = t('At the bar there is somebody who looks like you.');
      await fly(v3(bar.x - 0.7 + Math.sin(face) * 1.25, 1.6, bar.z + Math.cos(face) * 1.25), head, 5);
      captionEl.textContent = t('It is not you.');
      await wait(4.5);
      await fade(1, 2.5);
      captionEl.textContent = '';
      drop('double');
      QUEUE.forEach((look, n) => drop(`queue${n}`));
      end();
    },
    // The first day: the café from the sea side, its sign, and the man who is selling it at the door.
    async opening(talk) {
      begin('');
      customers.hush(true);         // nobody comes to a café that is for sale
      // First, the way here: the avenue of the closed cafés.
      await drive();
      captionEl.textContent = t('A café on the cliff, above the sea. It has seen better years.');
      forSale(true);
      const a = cast('anselmo', LOOKS.anselmo, door.x, door.z - 1.3, 0);
      a.speaks = true;
      const board = sign.length ? new THREE.Box3().setFromObject(sign[0]).getCenter(v3(0, 0, 0)) : v3(door.x, 2.2, door.z);
      camera.position.set(door.x + 16, 10.5, door.z + 30);
      camera.lookAt(door.x, 2.6, door.z);
      fade(0, 1.2);
      const face = headOf(a);
      await fly(v3(board.x + 1.2, 1.9, board.z + 5.2), (u) => v3(0, 0, 0).lerpVectors(v3(door.x, 2.6, door.z), board, ease(Math.min(1, u * 1.4))), 9);
      await wait(1.6);
      captionEl.textContent = '';
      await fly(v3(door.x + 0.5, 1.58, door.z + 1.25), (u) => v3(0, 0, 0).lerpVectors(board, face, ease(u)), 3.2);
      await talk();
      await fade(1);
      forSale(false);
      customers.hush(false);
      drop('anselmo');
      end();
    },
    // Somebody who worked here comes back: in at the door, a word, and they are part of the café.
    tomas: (talk) => arrive(talk, 'tomas', LOOKS.tomas, t('Somebody has stopped outside.')),
    beto: (talk) => arrive(talk, 'beto', LOOKS.beto, t('Somebody is at the door.')),
    rosa: (talk) => arrive(talk, 'rosa', LOOKS.rosa, t('Somebody is at the door.')),
    // The evening news: the camera goes to the television of the room, which has nothing else on.
    async scandal(talk) {
      begin('');
      tv.forced = true;
      if (tv.pane) {
        // The picture hangs on the back wall and looks into the room (+z).
        const at = tv.pane.position;
        await fly(v3(at.x + 0.6, 1.7, at.z + 3.4), () => at, 2.2);
        await fly(v3(at.x, at.y - 0.05, at.z + 1.9), () => at, 4);
      }
      await talk();
      tv.forced = false;
      end();
    },
    // What was in the laboratory of the first tower: over the plant, what the additive is and does.
    async lab(talk) {
      begin('');
      const out = v3(win.at.x - 1, 1.7, win.at.z);
      await fade(1, 0.8);
      camera.position.set(win.at.x - 40, 20, win.at.z + 16);
      camera.lookAt(shore.tower);
      await fade(0, 1.2);
      captionEl.textContent = t('Floor 7 of their tower was a laboratory. Its notes were about this place.');
      await fly(v3(win.at.x - 60, 26, win.at.z + 24), () => shore.tower, 5);
      captionEl.textContent = t('"Compound 7. No effect on taste. Subjects ask for the next cup sooner each time."');
      await fly(v3(shore.tower.x + 120, 40, shore.tower.z + 90), () => shore.tower, 7);
      captionEl.textContent = t('"Without it: no sleep, tremor, a headache that only the product relieves. Internal name: loyalty."');
      await fly(v3(shore.tower.x + 60, 18, shore.tower.z + 110), () => shore.tower, 7);
      captionEl.textContent = t('"Output: by the tonne. Residue: to the outfall. No action needed."');
      await fly(v3(shore.tower.x + 30, 9, shore.tower.z + 70), () => v3(shore.tower.x + 40, -60, shore.tower.z + 40), 7);
      await fade(1);
      captionEl.textContent = '';
      camera.position.copy(out);
      await fade(0);
      await talk();
      end();
    },
    // The window is opened for the first time: out over the park, to the plant on the shore.
    async window(talk) {
      begin('');
      const from = v3(win.at.x + 2.2, 1.62, win.at.z), out = v3(win.at.x - 1, 1.7, win.at.z);
      await fly(from, () => out, 1.2);
      setWindow(true);
      await wait(1.9);
      const high = v3(win.at.x - 60, 26, win.at.z + 24);
      await fly(high, (u) => v3(0, 0, 0).lerpVectors(out, shore.tower, ease(u)), 6.5);
      await wait(4.5);
      captionEl.textContent = '';
      await talk();
      await fade(1);
      end();
    },
    // The third café: a man in a suit comes in, sits down and asks for the owner.
    async envoy(talk) {
      begin('');
      const all = customers.seats().filter((s) => !s.taken), clear = all.filter((s) => !customers.seat(s.name)?.covered);
      const seats = clear.length ? clear : all;
      const pick = seats.find((s) => /T4/.test(s.name)) ?? seats.find((s) => !/Stool|Sofa/.test(s.name)) ?? seats[0];
      const e = cast('envoy', LOOKS.envoy, door.x, door.z + 2.4, Math.PI);
      sfx?.shot('door');
      const seat = pick && customers.take(pick.name) ? customers.seat(pick.name) : null;
      const head = () => headOf(e);
      await fly(v3(door.x - 2.6, 1.75, door.z - 4.6), () => v3(door.x, 1.5, door.z), 1.6);
      captionEl.textContent = t('Somebody is at the door.');
      await new Promise((done) => {
        film.run = () => camera.lookAt(head());
        if (seat) { e.seat = seat; walkTo(e, [seat.x, seat.z], done); } else walkTo(e, [door.x, door.z - 2], done);
      });
      await wait(1.2);
      captionEl.textContent = '';
      e.speaks = true;
      const front = seat ? v3(seat.x + seat.fx * 1.25 + seat.fz * 0.35, 1.22, seat.z + seat.fz * 1.25 - seat.fx * 0.35) : v3(e.x, 1.5, e.z + 1.4);
      await fly(front, head, 1.8);
      await talk();
      e.speaks = false;
      if (e.seat) { customers.free(e.seat.name); e.seat = null; }
      e.state = 'stand';
      await wait(0.7);
      film.run = () => camera.lookAt(head());
      await new Promise((done) => walkTo(e, [door.x, door.z + 2.6], done));
      await fade(1);
      drop('envoy');
      end();
    },
  };
  let queue = Promise.resolve();
  // One film at a time; `talk` returns a promise that ends with what is said in it.
  const play = (name, talk) => (queue = queue.then(() => ready).then(() => k.loadLater?.()).then(() => (model && FILMS[name] ? FILMS[name](talk) : talk())).catch(() => { customers.hush(false); if (film) end(); }));

  /* ---- The television ---------------------------------------------------- */
  const tv = { canvas: document.createElement('canvas'), at: 0, show: 0, shown: -1, ad: false, since: 0, tick: 0, rival: '', onAd: null, face: null };
  tv.canvas.width = TV.w; tv.canvas.height = TV.h;
  const pen = tv.canvas.getContext('2d');
  const tvMap = new THREE.CanvasTexture(tv.canvas);
  tvMap.colorSpace = THREE.SRGBColorSpace;
  const screen = scene.getObjectByName('Cafe_TV_Screen');
  if (screen) {
    const b = new THREE.Box3().setFromObject(screen), size = b.getSize(v3(0, 0, 0)), mid = b.getCenter(v3(0, 0, 0));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 0.97, size.y * 0.95), new THREE.MeshBasicMaterial({ map: tvMap, toneMapped: false }));
    pane.name = 'Cafe_TV_Picture';
    pane.position.set(mid.x, mid.y, b.max.z + 0.004);         // the back wall looks into the room (+z)
    pane.layers.set(DYNAMIC_LAYER);
    pane.raycast = () => {};
    scene.add(pane);
    tv.pane = pane;
  }
  const words = (text, x, y, size, color = '#f3ead9', align = 'left', weight = 700, max = TV.w - 40) => {
    pen.fillStyle = color; pen.textAlign = align; pen.textBaseline = 'middle';
    let s = size;
    do { pen.font = `${weight} ${s}px sans-serif`; s -= 2; } while (pen.measureText(text).width > max && s > 10);
    pen.fillText(text, x, y);
  };
  const SHOWS = [
    (u) => {    // the weather
      const g = pen.createLinearGradient(0, 0, 0, TV.h);
      g.addColorStop(0, '#3f7fc4'); g.addColorStop(1, '#bfe0f2');
      pen.fillStyle = g; pen.fillRect(0, 0, TV.w, TV.h);
      pen.fillStyle = '#ffd766'; pen.beginPath(); pen.arc(380, 84, 40 + Math.sin(u * 3) * 3, 0, 7); pen.fill();
      pen.fillStyle = '#ffffffd0';
      for (const [x, y, r] of [[90, 70, 26], [120, 62, 32], [156, 72, 24]]) { pen.beginPath(); pen.arc(x + (u * 14) % 60, y, r, 0, 7); pen.fill(); }
      words(t('The weather'), 24, 150, 30, '#10243a');
      [['Lima', 24], ['Cusco', 17], ['Arequipa', 21]].forEach(([city, deg], i) => words(`${city}  ${deg}°`, 24 + i * 150, 205, 24, '#10243a', 'left', 600, 140));
    },
    (u) => {    // a match
      pen.fillStyle = '#2f7d3a'; pen.fillRect(0, 0, TV.w, TV.h);
      pen.strokeStyle = '#e8f3e4'; pen.lineWidth = 3;
      pen.strokeRect(20, 50, TV.w - 40, TV.h - 70);
      pen.beginPath(); pen.moveTo(TV.w / 2, 50); pen.lineTo(TV.w / 2, TV.h - 20); pen.stroke();
      pen.beginPath(); pen.arc(TV.w / 2, 150, 36, 0, 7); pen.stroke();
      pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(240 + Math.sin(u * 0.9) * 170, 150 + Math.sin(u * 1.7) * 60, 6, 0, 7); pen.fill();
      for (let i = 0; i < 8; i += 1) { pen.fillStyle = i % 2 ? '#c8302a' : '#e9e4d6'; pen.beginPath(); pen.arc(80 + i * 46 + Math.sin(u * 0.7 + i) * 18, 90 + (i * 53) % 130 + Math.cos(u * 0.6 + i * 2) * 14, 7, 0, 7); pen.fill(); }
      pen.fillStyle = '#10161cd0'; pen.fillRect(20, 10, 190, 32);
      words(`LIM 2 · 1 CUS   ${67 + Math.floor(u / 6)}'`, 30, 27, 18, '#f3ead9', 'left', 700, 170);
      pen.fillStyle = '#c8302a'; pen.fillRect(TV.w - 96, 10, 76, 32);
      words(t('LIVE'), TV.w - 58, 27, 17, '#fff', 'center', 800, 66);
    },
    (u) => {    // the news
      pen.fillStyle = '#16324a'; pen.fillRect(0, 0, TV.w, TV.h);
      pen.fillStyle = '#24506f'; pen.fillRect(0, 0, TV.w, 150);
      pen.fillStyle = '#d9b48a'; pen.beginPath(); pen.arc(130, 92, 30, 0, 7); pen.fill();
      pen.fillStyle = '#2b2f3a'; pen.beginPath(); pen.ellipse(130, 168, 62, 52, 0, Math.PI, 0); pen.fill();
      pen.fillStyle = '#0f2233'; pen.fillRect(240, 40, 200, 90);
      words(t('The news'), 340, 85, 26, '#f3ead9', 'center', 800, 180);
      pen.fillStyle = '#c8302a'; pen.fillRect(0, 196, TV.w, 44);
      const line = t('Coffee prices rise again this month. Small cafés say they cannot keep up.');
      pen.font = '700 22px sans-serif';
      const w = pen.measureText(line).width + TV.w;
      pen.fillStyle = '#fff'; pen.textAlign = 'left'; pen.textBaseline = 'middle';
      pen.fillText(line, TV.w - (u * 70) % w, 218);
    },
  ];
  function drawAd(u) {
    pen.fillStyle = '#12090a'; pen.fillRect(0, 0, TV.w, TV.h);
    const g = pen.createRadialGradient(110, 120, 10, 110, 120, 260);
    g.addColorStop(0, '#7a1512'); g.addColorStop(1, '#12090a');
    pen.fillStyle = g; pen.fillRect(0, 0, TV.w, TV.h);
    if (tv.face?.complete && tv.face.naturalWidth) pen.drawImage(tv.face, 22, 26, 150, 180);
    words(tv.rival, 196, 62, 40, '#f3ead9', 'left', 800, 262);
    words(t('A word from our founder, Hugo Brandt'), 196, 104, 17, '#e9c9a0', 'left', 600, 262);
    const lines = [t('Why pay more for a coffee?'), t('Cheaper. Faster. On every corner.'), t('Soon, the only coffee you will need.')];
    words(lines[Math.min(lines.length - 1, Math.floor(u / (TV.ad / lines.length)))], 196, 160, 24, '#fff', 'left', 700, 262);
    pen.fillStyle = '#c8302a'; pen.fillRect(0, TV.h - 34, TV.w * Math.min(1, u / TV.ad), 34);
  }
  // The report: once the story is out, and until the company is bought, the television has nothing else.
  function drawNews(u) {
    pen.fillStyle = '#101826'; pen.fillRect(0, 0, TV.w, TV.h);
    pen.fillStyle = '#1d2c44'; pen.fillRect(0, 0, TV.w, 150);
    // A hand holding up a school notebook.
    pen.save(); pen.translate(120, 96); pen.rotate(Math.sin(u * 1.3) * 0.03);
    pen.fillStyle = '#f4efe2'; pen.fillRect(-52, -62, 104, 124);
    pen.strokeStyle = '#9db7d6'; pen.lineWidth = 1;
    for (let y = -46; y < 56; y += 9) { pen.beginPath(); pen.moveTo(-44, y); pen.lineTo(44, y); pen.stroke(); }
    pen.fillStyle = '#28324a'; for (let i = 0; i < 10; i += 1) pen.fillRect(-42, -44 + i * 9, 50 + (i * 37) % 34, 2.5);
    pen.restore();
    words(t('SPECIAL REPORT'), 210, 44, 20, '#ffd766', 'left', 800, 250);
    words(t('41 names from one street'), 210, 80, 24, '#f3ead9', 'left', 800, 250);
    words(t('What is in the cup?'), 210, 114, 20, '#bcd0ea', 'left', 600, 250);
    pen.fillStyle = '#b3261e'; pen.fillRect(0, 196, TV.w, 44);
    words(tv.rival || 'MegaBrew', 16, 226, 24, '#ffffff', 'left', 800, 220);
    words(t('LIVE'), TV.w - 16, 226, 20, '#ffffff', 'right', 800, 90);
    pen.fillStyle = '#0b1220'; pen.fillRect(0, 240, TV.w, 30);
    const line = t('Purchase orders for a compound that is not coffee · Shareholders want out · The company has not answered');
    pen.font = '600 15px sans-serif'; pen.fillStyle = '#dbe6f5'; pen.textAlign = 'left';
    const wide = pen.measureText(line).width + 80;
    pen.fillText(line, TV.w - ((u * 60) % (wide + TV.w)), 260);
  }
  function runTv(dt) {
    if (!screen) return;
    tv.at += dt; tv.since += dt; tv.tick -= dt;
    if (tv.ad && tv.since >= TV.ad) { tv.ad = false; tv.since = 0; tv.onAd?.(); }
    else if (!tv.ad && tv.since >= TV.each) {
      tv.since = 0; tv.show += 1;
      if (tv.show % TV.after === 0 && tv.rival) {
        tv.ad = true;
        if (!tv.face) { const url = photo('brandt', 'calm'); if (url) { tv.face = new Image(); tv.face.src = url; } }
      }
    }
    if (tv.tick > 0) return;
    tv.tick = 0.12;
    if (tv.news) drawNews(tv.at); else if (tv.ad) drawAd(tv.since); else SHOWS[tv.show % SHOWS.length](tv.at);
    tvMap.needsUpdate = true;
  }

  /* ---- The shuttered window, and what it looks out on --------------------- */
  // Two leaves hinged at the sides and a board behind them (tools/blender/cafe_build.py). Open,
  // the leaves lie back against the wall and the board is gone: the shore, and the rival's plant.
  const shore = createShore(k);
  const win = { leaves: [], back: scene.getObjectByName('Cafe_Window_Back'), open: false, u: 0, at: null };
  for (const n of [0, 1]) {
    const leaf = scene.getObjectByName(`Cafe_Window_Leaf_${n}`);
    if (!leaf) continue;
    const b = new THREE.Box3().setFromObject(leaf), mid = b.getCenter(v3(0, 0, 0));
    win.at = win.at ? win.at.add(mid).multiplyScalar(0.5) : mid.clone();
    // The first leaf hangs from the side nearer the sea, the second from the other.
    const hinge = new THREE.Group();
    hinge.name = `Cafe_Window_Hinge_${n}`;
    hinge.position.set(b.max.x, 0, n === 0 ? b.max.z : b.min.z);
    leaf.parent.add(hinge);
    hinge.attach(leaf);
    win.leaves.push({ hinge, turn: n === 0 ? -1 : 1 });
  }
  function setWindow(open, now = false) {
    win.open = open;
    if (now) win.u = open ? 1 : 0;
    swing();
  }
  function swing() {
    for (const l of win.leaves) l.hinge.rotation.y = l.turn * ease(win.u) * 2.9;
    if (win.back) win.back.visible = win.u < 0.02;
  }
  function runWindow(dt) {
    const to = win.open ? 1 : 0;
    if (win.u === to) return;
    win.u = to > win.u ? Math.min(1, win.u + dt / 1.6) : Math.max(0, win.u - dt / 1.6);
    swing();
  }

  /* ---- The mess ---------------------------------------------------------- */
  const mess = [];
  scene.traverse((o) => { if (/^Cafe_Mess_\d+_/.test(o.name) && !mess.some((m) => m.node === o.parent)) mess.push({ node: o, name: o.name, mid: new THREE.Box3().setFromObject(o).getCenter(v3(0, 0, 0)) }); });
  // The dust sheets are boxes in the model: each is drawn here as a cloth thrown over what stands
  // under it. It hangs in folds to the floor, sags between the shapes below, and is grey with dust.
  {
    const cloth = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#d3cab6'; g.fillRect(0, 0, 256, 256);
      let seed = 29; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // The weave, then stains of damp and dust.
      for (let i = 0; i < 256; i += 2) { g.fillStyle = `rgba(90,80,62,${0.05 + rnd() * 0.05})`; g.fillRect(i, 0, 1, 256); g.fillRect(0, i, 256, 1); }
      for (let i = 0; i < 26; i += 1) {
        const x = rnd() * 256, y = rnd() * 256, r = 14 + rnd() * 44, b = g.createRadialGradient(x, y, r * 0.2, x, y, r);
        const tone = rnd() > 0.5 ? '96,84,60' : '130,122,104';
        b.addColorStop(0, `rgba(${tone},${0.18 + rnd() * 0.2})`); b.addColorStop(0.8, `rgba(${tone},${0.1 + rnd() * 0.14})`); b.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      return c;
    })());
    cloth.colorSpace = THREE.SRGBColorSpace; cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    const linen = new THREE.MeshStandardMaterial({ map: cloth, vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const drape = (box, seed0) => {
      let seed = seed0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const w = box.max.x - box.min.x, d = box.max.z - box.min.z, h = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      // What is under it: a few humps (chairs on a table, a till), each a centre, a radius and a height.
      const humps = Array.from({ length: 2 + Math.floor(w * d * 1.6) }, () => [(rnd() - 0.5) * w * 0.7, (rnd() - 0.5) * d * 0.7, 0.16 + rnd() * 0.14, 0.1 + rnd() * 0.2]);
      const top = (x, z) => { let y = 0; for (const [hx, hz, r, up] of humps) y = Math.max(y, up * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r))); return y; };
      const pos = [], col = [], uv = [], idx = [];
      const put = (x, y, z, shade) => { pos.push(cx + x, box.min.y + y, cz + z); col.push(shade, shade * 0.985, shade * 0.95); uv.push(x * 0.9 + z * 0.13, y * 0.9 + z * 0.9); return pos.length / 3 - 1; };
      // The top: a grid that keeps a little inside the edge, lifted over the humps.
      const NX = 14, NZ = 14, hw = w / 2 + 0.01, hd = d / 2 + 0.01, grid = [];
      for (let j = 0; j <= NZ; j += 1) for (let i = 0; i <= NX; i += 1) {
        const x = -hw + 2 * hw * i / NX, z = -hd + 2 * hd * j / NZ, y = top(x, z);
        grid.push(put(x, h + 0.012 + y, z, 0.74 + y * 0.5 + rnd() * 0.04));
      }
      for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) { const a = grid[j * (NX + 1) + i], b = a + 1, c = a + NX + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
      // The skirt: from the edge of the top to the floor, flaring out in folds.
      const rim = [];
      for (let i = 0; i <= NX; i += 1) rim.push([i, 0]);
      for (let j = 1; j <= NZ; j += 1) rim.push([NX, j]);
      for (let i = NX - 1; i >= 0; i -= 1) rim.push([i, NZ]);
      for (let j = NZ - 1; j >= 1; j -= 1) rim.push([0, j]);
      const ROWS = 9, n = rim.length, phase = rnd() * 6, folds = Math.round((w + d) * 3.2), rows = [];
      for (let k = 0; k < n; k += 1) {
        const [i, j] = rim[k], x = -hw + 2 * hw * i / NX, z = -hd + 2 * hd * j / NZ;
        // Outwards from the edge (the corners go out along both axes).
        let ox = i === 0 ? -1 : i === NX ? 1 : 0, oz = j === 0 ? -1 : j === NZ ? 1 : 0; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
        const u = k / n * Math.PI * 2, fold = Math.sin(u * folds + phase) * 0.5 + Math.sin(u * folds * 2.3 + phase * 1.7) * 0.25, hem = 0.01 + (0.5 + 0.5 * Math.sin(u * 5 + phase)) * 0.05 * (rnd() * 0.5 + 0.75);
        const col = [grid[j * (NX + 1) + i]];
        for (let r = 1; r <= ROWS; r += 1) {
          const v = r / ROWS, out = 0.015 + v * (0.03 + 0.03 * (fold + 0.75)) + v * v * (0.07 + 0.06 * (fold + 0.75)), y = (h + 0.012) * (1 - v) + hem * v;
          col.push(put(x + ox * out, y, z + oz * out, (0.7 + fold * 0.14 * v) * (1 - 0.3 * v * v)));
        }
        rows.push(col);
      }
      for (let k = 0; k < n; k += 1) { const A = rows[k], B = rows[(k + 1) % n]; for (let r = 0; r < ROWS; r += 1) idx.push(A[r], A[r + 1], B[r], B[r], A[r + 1], B[r + 1]); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    mess.filter((m) => /Sheet/.test(m.name)).forEach((m, i) => {
      const box = new THREE.Box3().setFromObject(m.node);
      m.node.updateWorldMatrix(true, false);
      const sheet = new THREE.Mesh(drape(box, 41 + i * 13).applyMatrix4(m.node.matrixWorld.clone().invert()), linen);
      sheet.name = `${m.name}_Cloth`;
      sheet.userData.cafe = true; sheet.layers.set(DYNAMIC_LAYER); sheet.raycast = () => {};
      sheet.castShadow = true; sheet.receiveShadow = true;
      // The box of the model is not drawn any more: only what hangs over it.
      m.node.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.visible = false; } });
      m.node.add(sheet);
    });
  }
  // More of what the closed years left, made here: grime on the floor, dead bulbs, boards over a pane by the door.
  {
    const far = { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 };      // nothing of this keeps anybody from a seat
    const add = (name, node, mid, real = null) => {
      node.name = name;
      node.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
      group.add(node);
      mess.push({ node, name, mid, made: far, real });
    };
    const grime = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 46; i += 1) {
        const x = 64 + (rnd() - 0.5) * 84, y = 64 + (rnd() - 0.5) * 84, r = 8 + rnd() * 20;
        const b = g.createRadialGradient(x, y, 0, x, y, r);
        b.addColorStop(0, 'rgba(196,186,168,0.42)'); b.addColorStop(1, 'rgba(196,186,168,0)');
        g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      return c;
    })());
    grime.colorSpace = THREE.SRGBColorSpace;
    const tables = customers.seats().filter((x) => !x.bar && Number.isFinite(x.fx));
    for (let i = 0; i < 4 && tables.length; i += 1) {
      const at = tables[Math.floor((i + 0.5) * tables.length / 4)];
      const spot = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ map: grime, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      spot.rotation.x = -Math.PI / 2; spot.rotation.z = i * 1.3;
      spot.position.set(at.x - at.fx * 0.75, 0.035, at.z - at.fz * 0.75);
      add(`Cafe_Mess_20_Grime_${i}`, spot, spot.position.clone());
    }
    for (const n of [0, 2]) {
      const real = scene.getObjectByName(`Cafe_Pendant_${n}_bulb`);
      if (!real) continue;
      const at = new THREE.Box3().setFromObject(real).getCenter(v3(0, 0, 0));      // its node is at the origin: the place is in the mesh
      const dead = new THREE.Mesh(new THREE.SphereGeometry(0.037, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2a2623 }));
      dead.position.copy(at);
      add(`Cafe_Mess_21_Bulb_${n}`, dead, at, real);
    }
    const boards = new THREE.Group();
    for (const lean of [-0.42, 0.42]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 0.03), new THREE.MeshBasicMaterial({ color: lean > 0 ? 0x7a5a3c : 0x6b4d32 }));
      plank.rotation.z = lean; boards.add(plank);
    }
    // On the pane beside the door, not across it: people come in from the first day.
    boards.position.set(door.x - 1.5, 1.25, door.z - 0.16);
    add('Cafe_Mess_22_Boards', boards, v3(door.x - 1.5, 0, door.z - 0.5));
  }
  for (const m of mess) { if (m.made) { m.box = m.made; continue; } const b = new THREE.Box3().setFromObject(m.node); m.box = { minX: b.min.x - 0.25, maxX: b.max.x + 0.25, minZ: b.min.z - 0.25, maxZ: b.max.z + 0.25 }; }
  // The room's materials and the light they have when it is clean. The baked light comes in
  // after the models (render.js), so the list is looked over again now and then.
  const lit = new Map(), walls = [];
  scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Cafe_') && !/^Cafe_Mess_|LM_Store/.test(o.name)) walls.push(o); });
  let life = -1, looked = 0, shown = null;
  const dim = () => { for (const [mat, full] of lit) mat.lightMapIntensity = full * (DIM + (1 - DIM) * life); };
  function setTidy(list, dt) {
    if ((looked -= dt) <= 0) {
      looked = 1;
      let more = false;
      for (const o of walls) if (o.material?.lightMap && !lit.has(o.material)) { lit.set(o.material, o.material.lightMapIntensity); more = true; }
      if (more && life >= 0) dim();
    }
    const key = list.join();
    if (key === shown) return;
    shown = key;
    let left = 0;
    for (const m of mess) { m.node.visible = !list.includes(m.name); if (m.real) m.real.visible = !m.node.visible; if (m.node.visible) left += 1; }
    life = mess.length ? 1 - left / mess.length : 1;
    dim();
    customers.cover(mess.filter((m) => m.node.visible).map((m) => m.box));      // nobody sits under a sheet
  }
  // What is in front of the eye, in reach: somebody to talk to, or something to clear away.
  function ahead(x, z, dx, dz) {
    let best = null, bestD = 2.4;
    const see = (px, pz, what) => {
      const ox = px - x, oz = pz - z, d = Math.hypot(ox, oz);
      if (d < bestD && d > 0.05 && (ox * dx + oz * dz) / d > 0.8) { bestD = d; best = what; }
    };
    for (const p of people.values()) if (p.talks) see(p.x, p.z, { talk: p.id });
    for (const m of mess) if (m.node.visible) see(m.mid.x, m.mid.z, { tidy: m.name });
    if (win.at && !win.open && win.leaves.length) see(win.at.x, win.at.z, { window: true });
    return best;
  }

  return {
    update(dt, { tidy = [], rival = '', open = true, onAd = null, sea = 1, window: opened = false, regulars = false, back: who = { beto: true, tomas: true }, robots = 0, file = null, news = false, hooked = 0, orders = [] } = {}) {
      dt = Math.min(dt, 0.1);
      for (let i = timers.length - 1; i >= 0; i -= 1) if ((timers[i].left -= dt) <= 0) timers.splice(i, 1)[0].done();
      setTidy(open ? tidy : mess.map((m) => m.name), dt);     // free play: a clean room
      tv.rival = rival; tv.onAd = onAd; tv.news = open && (news || tv.forced);
      drawBoard(open && back.beto ? file : null);
      customers.hooked?.(open ? hooked : 0);
      drawOrders(open ? orders : [], dt);
      if (model) runBack(open ? who : { beto: true, tomas: true }, open ? robots : 0);      // free play: everybody is there
      if (model && !film) runRegulars(dt, open && regulars, tidy.length);
      if (model) runCast(dt);
      runTv(dt);
      if (opened && !win.open && !film) setWindow(true, true);       // opened on another day
      runWindow(dt);
      shore.update(dt, open ? sea : 0.5, rival);
      film?.run?.(dt);
    },
    filming: () => Boolean(film),
    play, photo, ahead,
    // For the tests.
    cast: () => [...people.values()].map((p) => ({ id: p.id, x: p.x, z: p.z, state: p.state })),
    mess: () => mess.map((m) => ({ name: m.name, x: m.mid.x, z: m.mid.z, there: m.node.visible })),
    life: () => life,
    skip: () => film?.skip?.(),
    tv: () => ({ ad: tv.ad, show: tv.show, screen: Boolean(screen) }),
    airAd: () => { tv.show = TV.after - 1; tv.since = TV.each; },
    loaded: () => Boolean(model),
    window: () => ({ open: win.open, u: win.u, there: win.leaves.length, x: win.at?.x, z: win.at?.z }),
    shore: () => ({ there: shore.there(), x: shore.tower.x, y: shore.tower.y, z: shore.tower.z }),
  };
}
