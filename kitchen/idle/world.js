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
import { finishSacks } from '../fx/storeroom.js';
import { debrisSites, debris, coverPanes, finishCartons } from '../fx/cleanup.js';
import { createDirt } from '../fx/dirt.js';
import { createShore } from './shore.js';
import { loadPeople, makePerson, pose, snap, handAt, LOOKS, OWNERS } from './people.js';
import { who, subtitles } from '../options.js';
import { FILM } from './story.js';
import { follow, toSeat, settle as ontoSeat } from './customers.js';
import { streetHeight, terraceHeight } from '../fx/terrace-ground.js';
import { buildApartment } from '../fx/apartment.js';
import { oldCar, SPOT } from '../fx/old-car.js';
import { buildOldJob, buildEnvelope } from '../fx/old-job.js';

const DYNAMIC_LAYER = 1;
const TV = { w: 480, h: 270, each: 14, ad: 10, after: 3 };                     // s for a programme, for the ad; programmes between ads
const DIM = 0.2;              // the room's light with all the mess still there (1 once cleared)
const NO_LIGHT = 0.36;        // ...and with no electric light: what the glass lets in
const NO_LIGHT_KITCHEN = 0.1; // the kitchen has one window (0.3 still read as a lit kitchen: the room is dimmed by its mess as well)
const NO_LIGHT_STORE = 0.15;  // the logistics room has none: what comes in by its door
// The night shift puts out a share of the light of the room (config.js › NIGHT.dark). The kitchen and
// the logistics room are baked brighter and take more of it to read as dark: this many times that share.
const NIGHT_SHIFT = [1, 1.5, 1.3];
const NIGHT = 0.6;            // how much of what the glass lets in is gone at night
const owner = () => OWNERS[who()] ?? OWNERS.woman;   // who plays, when a film or a look down shows them

const ease = (u) => u * u * (3 - 2 * u);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createWorld(k, { t, customers, root, restore, sfx, speech, film: mouse = {} }) {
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
    if (p.seat?.name) customers.free(p.seat.name);
    group.remove(p.holder);
    p.dispose();
    people.delete(id);
  }
  const turn = (p, want, dt, rate = 6) => { p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * rate); };
  function runCast(dt) {
    const eye = camera.position;
    for (const p of people.values()) {
      let moving = false;
      if (p.state === 'walk') { moving = !follow(p, dt, p.speed ?? 1.15); if (!moving) { p.state = p.seat ? 'sit' : 'stand'; if (p.seat) p.hop = [p.x, p.z, p.seat.x, p.seat.z]; p.then?.(); p.then = null; } }
      else if (p.state === 'sit') { p.sit = Math.min(1, p.sit + dt * 2.2); ontoSeat(p); turn(p, p.seat.yaw, dt, 8); }
      else {
        p.sit = Math.max(0, p.sit - dt * 2.5);
        ontoSeat(p);
        if (!p.sit) p.hop = null;
        // Whoever can be talked to looks at the player who comes near.
        const near = p.talks && !film && Math.hypot(eye.x - p.x, eye.z - p.z) < 2.6;
        turn(p, near || p.speaks ? Math.atan2(eye.x - p.x, eye.z - p.z) : p.home, dt, 4);
      }
      pose(p, dt, { moving, seat: p.seat?.top ?? 0.49, talk: Boolean(p.speaks), carry: Boolean(p.load?.visible) });
      if (p.id === 'beto' && p.seat) {
        // Look up from the book when approached without turning the
        // shoulders and legs through the desk.
        const dx = eye.x-p.x, dz = eye.z-p.z;
        const near = p.speaks || (dz>0 && Math.hypot(dx,dz)<2.6);
        const want = near ? THREE.MathUtils.clamp(Math.atan2(dx,dz),-.75,.75) : 0;
        p.glance = THREE.MathUtils.damp(p.glance ?? 0,want,6,dt);
        p.nod = THREE.MathUtils.damp(p.nod ?? .12,near ? -.41 : .12,6,dt);
        p.j.head.rotation.x += p.nod;
        p.j.head.rotation.y = p.glance + p.j.head.rotation.y*.25;
      }
      p.holder.position.set(p.x, p.lift ?? 0, p.z);
      p.holder.rotation.y = p.yaw;
    }
  }
  /* ---- The player's own body --------------------------------------------- */
  // What a look down shows: the person of the films (people.js › OWNERS) without the head and the
  // neck, which are where the eye is. Standing, it faces the way the eye does; seated it stays as
  // the chair faces (game.js keeps the view within a neck's turn of it). The eye is ahead of the
  // spine (SPINE, standing and seated), so a look down finds the chest, the legs and the feet and
  // not the collar. Not there while a film has the camera.
  const SPINE = [0.2, 0.16];
  let self = null, selfIs = '';
  const viewYaw = new THREE.Euler();
  function runSelf(dt, { moving = false, seat = null, eye = 1.65 } = {}) {
    if (!self || selfIs !== who()) {
      if (self) { group.remove(self.holder); self.dispose(); }
      selfIs = who();
      self = makePerson(model, owner());
      self.j.head.visible = false;
      // The neck is the skin of the torso's own mesh: the arms and what hangs from them keep theirs.
      const mine = (o) => { for (const c of o.children) if (c.isMesh) { if (c.material.name === 'skin') c.visible = false; } else if (!Object.values(self.j).includes(c) && !/^opt_/.test(c.name)) mine(c); };
      if (self.j.torso.isMesh && Array.isArray(self.j.torso.material)) self.j.torso.material = self.j.torso.material.map((m) => { if (m.name !== 'skin') return m; const gone = m.clone(); gone.visible = false; return gone; });
      mine(self.j.torso);
      self.holder.traverse((o) => { o.raycast = () => {}; });
      self.yaw = null;
      group.add(self.holder);
    }
    self.holder.visible = !film;
    if (film) return;
    // The way the eye faces, as the yaw of a body.
    const view = viewYaw.setFromQuaternion(camera.quaternion, 'YXZ').y + Math.PI;
    if (self.yaw === null) self.yaw = view;
    if (seat) { self.sit = Math.min(1, self.sit + dt * 2.2); self.yaw = seat.yaw; }
    else {
      self.sit = Math.max(0, self.sit - dt * 2.5);
      self.yaw += Math.atan2(Math.sin(view - self.yaw), Math.cos(view - self.yaw)) * Math.min(1, dt * 14);
    }
    // It goes with the eye, on the way to a seat too: placed on the seat at once, it was seen from behind, headless.
    const back = seat ? SPINE[1] - 0.04 : SPINE[0];
    self.x = camera.position.x - Math.sin(self.yaw) * back;
    self.z = camera.position.z - Math.cos(self.yaw) * back;
    self.lift = seat ? seat.floor : camera.position.y - eye;
    pose(self, dt, { moving: moving && !seat, seat: seat ? seat.top - seat.floor : 0.49 });
    self.holder.position.set(self.x, self.lift, self.z);
    self.holder.rotation.y = self.yaw;
  }

  const walkTo = (p, to, then) => { const r = customers.routes(); p.path = r ? r.path([p.x, p.z], to) : [to]; if (p.seat) p.path = toSeat(p.path, p.seat).path; p.state = 'walk'; p.then = then; };
  const headOf = (p) => v3(p.x, (p.lift ?? 0) + (p.sit > 0.5 && p.seat ? p.seat.top + 0.62 : 1.56 * (p.holder.scale.y || 1)), p.z);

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
    bike.position.set(door.x + 2.3, 0, door.z + 0.9);
    bike.position.y = terraceHeight(bike.position.x, bike.position.z) + .002;
    bike.rotation.set(-.13, .5, 0, 'YXZ');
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
    if (back.beto && !people.has('beto')) {
      const p = cast('beto', LOOKS.beto, betoAt.x, betoAt.z, betoYaw);
      p.talks = true;
      // A work stool, separate from the seats reserved for customers.
      if (betoNode?.userData.seated) {
        p.seat = { yaw:betoYaw, top:.49, table:.755 };
        p.state = 'sit';
        p.sit = 1;
      }
    }
    else if (!back.beto && people.has('beto')) drop('beto');
  }
  // The robots of a tower that was won carry boxes for Beto (economy.js › robotCrews): one of
  // them goes up and down the storeroom, a box in its arms one way and none on the way back.
  const HAUL = [[5.9, -2.05], [6.35, 0.85]], HAUL_REST = 1.6;
  function runHaul(dt, crews) {
    const want = back.beto && crews > 0 && !film;
    let p = people.get('hauler');
    if (!want) { if (p) drop('hauler'); return; }
    if (!p) {
      p = cast('hauler', LOOKS.robot, HAUL[0][0], HAUL[0][1], 0);
      p.load = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.85 }));
      p.load.position.set(0, 1.02, 0.3);
      p.load.userData.cafe = true; p.load.layers.set(DYNAMIC_LAYER); p.load.raycast = () => {}; p.load.castShadow = true;
      p.holder.add(p.load);
      p.far = 0; p.idle = 0; p.speed = 0.8;
    }
    if (p.state !== 'stand' || (p.idle += dt) < HAUL_REST) return;
    p.idle = 0;
    p.far = 1 - p.far;
    p.load.visible = p.far === 1;       // it takes a box at one end and sets it down at the other
    p.path = [HAUL[p.far]];
    p.home = p.far ? 0 : Math.PI;
    p.state = 'walk';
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
  // A cork board on the wall by Beto, once the contract is refused: each part of the file is
  // pinned to it as it comes (cafe.js › fileParts), and a red thread goes from one to the next.
  const board = { node: new THREE.Group(), canvas: document.createElement('canvas'), key: '' };
  {
    board.canvas.width = 512; board.canvas.height = 352;
    board.map = new THREE.CanvasTexture(board.canvas);
    board.map.colorSpace = THREE.SRGBColorSpace;
    const wood = new THREE.MeshBasicMaterial({ color: 0x5a3f28 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.8), new THREE.MeshBasicMaterial({ map: board.map }));
    face.position.set(0, 1.63, 0.026);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.88, 0.04), wood);
    back.position.set(0, 1.63, 0);
    board.node.add(back, face);
    board.node.position.set(4.12, 0, -3.375);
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
  // `when`: Ofelia comes down with her lot and stays the day; Inés comes only by night, when
  // the others have gone home (`comes`, from cafe.js › world).
  const REGULARS = [{ id: 'lucho', want: /Stool/, from: 0 }, { id: 'carmen', want: /T2/, from: 4 }, { id: 'anselmo', want: /T4/, from: Infinity },
    { id: 'ofelia', want: /T2/, from: 4, when: 'grower' }, { id: 'ines', want: /Stool/, from: 0, when: 'night' }];
  const comes = { night: false, grower: false };
  let seating = 0, settledIn = false, roomWas = [false, 0];
  function runRegulars(dt, on, tidied) {
    if ((seating -= dt) > 0) return;
    seating = 2;
    for (const r of REGULARS) {
      const here = people.get(r.id);
      const due = r.when === 'night' ? comes.night : !comes.night && (!r.when || comes[r.when]);
      if (!on || !due || tidied < Math.min(r.from, mess.length)) { if (here) drop(r.id); continue; }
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
  // Whoever should be in the room is put there at once, seated: a film has the screen dark.
  function settle() { seating = 0; runRegulars(0, ...roomWas); }

  /* ---- The photos -------------------------------------------------------- */
  const photo = (who, face, guise) => (model ? snap(model, who, face, guise) : '');

  /* ---- The films --------------------------------------------------------- */
  const veil = document.createElement('div');
  veil.className = 'film';
  veil.hidden = true;
  veil.innerHTML = '<div class="film__tone" data-film-tone></div><div class="film__bar film__bar--high"><button class="film__pause" type="button" data-film-pause></button></div><p class="film__caption" data-film-caption></p><div class="film__bar film__bar--low"><span data-film-skip></span></div><div class="film__fade" data-film-fade></div>';
  root.append(veil);
  const captionEl = veil.querySelector('[data-film-caption]'), fadeEl = veil.querySelector('[data-film-fade]'), skipEl = veil.querySelector('[data-film-skip]'), toneEl = veil.querySelector('[data-film-tone]'), pauseEl = veil.querySelector('[data-film-pause]');
  pauseEl.addEventListener('click', () => mouse.pause?.());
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
  function fly(pos, look, secs, path = null) {
    const from = camera.position.clone();
    return new Promise((done) => {
      let u = 0;
      film.skip = () => { u = 1; };
      film.run = (dt) => {
        u = Math.min(1, u + dt / secs);
        if (path) path.getPointAt(ease(u),camera.position);
        else camera.position.lerpVectors(from, pos, ease(u));
        camera.lookAt(look(u));
        if (u >= 1) { film.run = () => camera.lookAt(look(1)); film.skip = null; done(); }
      };
    });
  }
  const fade = async (to, secs = 0.5) => { fadeEl.style.transitionDuration = `${secs}s`; fadeEl.style.opacity = String(to); await wait(secs); };
  // Enter goes on, and so does a tap. Not a click: the mouse is the game's while a film runs, and the
  // first click only gives it back (game.js). Space, P and Esc stop the film there.
  const onKey = (e) => {
    if (!film?.skip || mouse.held?.() || e.target.closest?.('[data-film-pause]')) return;
    if (e.type === 'pointerdown' ? e.pointerType !== 'mouse' : e.code === 'Enter') { hush(); film.skip(); }
  };
  /* What is told over the picture (story.js › FILM), written and, when it has a recording, said
     aloud (speech.js). With the subtitles off it is only heard. `by`: whose voice, if it has several.
       utter(text)   change it now,
       tell(text)    the same once the one before has been said: no shot cuts a sentence,
       heard()       only wait for that. A key cuts it short, as it does a shot. */
  let take = null;
  const hush = () => { if (!take) return; take = null; speech?.()?.stop(); };
  function utter(text, by) {
    captionEl.textContent = text ? t(text) : '';
    const mine = take = text ? speech?.()?.say(text, '', by) ?? null : null;
    captionEl.classList.toggle('is-heard', Boolean(mine) && !subtitles());
    mine?.started.then((ok) => { if (!ok && take === mine) captionEl.classList.remove('is-heard'); });
  }
  async function heard() {
    const mine = take;
    if (!mine || !film) return;
    let cut;
    const skipped = new Promise((done) => { cut = done; });
    film.skip = () => cut();
    // The clock of the film too: a voice that cannot sound (a page nobody has clicked on) holds nothing up.
    await Promise.race([mine.ended, skipped, wait(mine.secs + 3)]);
    if (film) film.skip = null;
    if (take === mine) take = null;
  }
  async function tell(text, by) { await heard(); utter(text, by); }
  // The files of what is about to be told.
  const near = (texts, by) => speech?.()?.near(texts, by);
  function begin(caption = '') {
    film = { back: camera.position.clone(), run: null, skip: null };
    veil.hidden = false;
    k.looks?.film(true);          // what is not looked at goes soft (looks.js)
    root.classList.add('is-film');
    utter(caption);
    const touch = matchMedia('(pointer: coarse)').matches;
    skipEl.textContent = touch ? t('Tap: skip') : t('Enter: skip');
    pauseEl.textContent = touch ? t('Pause') : t('Space: pause');
    pauseEl.tabIndex = -1;
    mouse.take?.();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onKey);
  }
  // `place`: where the player is left standing ({ x, z, look: [x, y, z] }); without it, where they were.
  function end(place = null) {
    hush();
    camera.position.copy(film.back);
    film = null;
    sfx?.bed(null);
    k.looks?.film(false);
    veil.hidden = true;
    root.classList.remove('is-film');
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onKey);
    fadeEl.style.opacity = '0';
    restore?.(place);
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
    await tell('');
    e.speaks = true;
    await fly(v3(e.x - 0.5, 1.55, e.z - 1.5), head, 1.4);
    await talk();
    await fade(1);
    drop(`${id}:in`);
    arriving = '';
    end();
  }

  /* ---- Going home ---------------------------------------------------------- */
  // The café from the terrace with its windows lit; they go dark. Then, the long way only: the
  // owner on the pavement behind, as far as the old car, whose lights come on.
  let lightsOut = false;
  async function goHome(turn, long) {
    begin(FILM.closing);
    customers.hush(true);
    const front = v3(door.x, 1.9, door.z - 3);
    // From the lawn in front of the door, short of the palms (one stood in the middle of the picture).
    camera.position.set(door.x - 0.5, 1.8, door.z + 4.6);
    camera.lookAt(front);
    await fly(v3(door.x - 1.3, 2.3, door.z + 6.4), () => front, 2.6);
    lightsOut = true;
    sfx?.shot('door');
    await wait(1.5);
    const extras = [];
    if (long && scene.getObjectByName('anc_car')) {
      const car = at('anc_car', v3(-14, 0, -9.5)), ground = streetHeight(car.x, car.z);
      await fade(1, 0.5);
      const me = cast('owner', owner(), -8.4, car.z + 0.2, -Math.PI / 2);
      me.lift = ground;
      const beam = new THREE.SpriteMaterial({ map: lampMap(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
      for (const side of [-0.55, 0.55]) {
        const lamp = new THREE.Sprite(beam);
        lamp.position.set(car.x + 1.95, ground + 0.66, car.z - 1.75 + side);
        lamp.scale.setScalar(1.5);
        lamp.raycast = () => {};
        group.add(lamp);
        extras.push(lamp);
      }
      camera.position.set(car.x + 9.5, ground + 1.5, car.z + 2.6);
      camera.lookAt(car.x, ground + 1, car.z - 1.2);
      await tell('');
      fade(0, 0.6);
      film.run = () => camera.lookAt(car.x + (me.x - car.x) * 0.4, ground + 1.1, car.z - 0.9);
      me.path = [[car.x + 0.3, car.z + 0.1]];
      me.state = 'walk';
      await Promise.race([new Promise((done) => { me.then = done; }), wait(6)]);
      sfx?.bed('car');
      beam.opacity = 1;
      await wait(1.6);
    }
    await fade(1, 0.9);
    drop('owner');
    for (const lamp of extras) { group.remove(lamp); lamp.material.map?.dispose(); lamp.material.dispose(); }
    await turn();
    lightsOut = false;
    customers.hush(false);
    await wait(0.5);
    settle();          // after a night shift, the regulars of the day are back at their tables
    end();
  }

  /* ---- The night shift ------------------------------------------------------- */
  // The picture goes dark for a moment and comes back with most of the lamps out (roomLight).
  // Whoever sat in the room by day has gone home, and Inés is at the bar.
  let shade = 0, shadeTo = 0;       // how much of the light of the rooms is put out, and where it is going
  async function nightfall(turn) {
    begin(FILM.night);
    customers.hush(true);
    await fade(1, 0.6);
    sfx?.shot('door');
    await turn();
    await wait(0.6);
    settle();
    customers.hush(false);
    await fade(0, 0.8);
    end();
  }
  function lampMap() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,250,225,1)'); grad.addColorStop(0.3, 'rgba(255,232,170,0.6)'); grad.addColorStop(1, 'rgba(255,210,120,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  /* ---- Waking up ----------------------------------------------------------- */
  // Before the drive: the owner's flat (fx/apartment.js), far below the café like the rooms of
  // the tower, and built the first time the film goes there. Before dawn, turning over in bed;
  // with their eyes shut they are back at the bar they were let go from (fx/old-job.js). Then it
  // is morning: they sit up, and go out with the envelope they were given. They tell it
  // themselves (story.js › FILM.wake), each shot as long as its line takes to say.
  const FLAT = { x: -60, y: -200, z: 0 }, OLD_JOB = { x: -60, y: -230, z: 0 }, APRON = 0xd29a34;
  let flat = null, oldJob = null;
  const stage = (set, at) => {
    set.root.position.set(at.x, at.y, at.z);
    set.root.visible = false;
    set.root.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    group.add(set.root);
    return set;
  };
  async function wake() {
    fadeEl.style.transitionDuration = '0s'; fadeEl.style.opacity = '1';
    flat ??= stage(buildApartment(), FLAT);
    oldJob ??= stage(buildOldJob(), OLD_JOB);
    const F = flat, B = oldJob, at = (x, y, z) => v3(FLAT.x + x, FLAT.y + y, FLAT.z + z), there = ([x, y, z]) => v3(OLD_JOB.x + x, OLD_JOB.y + y, OLD_JOB.z + z);
    await Promise.race([F.ready, wait(4)]);
    stage(F, FLAT);               // what came with the model too
    // A key or a click goes straight to the car.
    let live = true;
    const cut = new Promise((done) => { film.skip = () => { live = false; done(); }; });
    const pause = (secs) => Promise.race([wait(secs), cut]);
    // Resolves when the line has been said: or, with nobody to say it, when there was time to read it.
    const said = async (text) => {
      utter(text, who());
      const mine = take, read = wait(1.2 + t(text).length * 0.055);
      const sounds = mine && await Promise.race([mine.started, cut]);
      if (live) await Promise.race([sounds ? Promise.race([mine.ended, wait(mine.secs + 3)]) : read, cut]);
      if (live) await pause(0.35);
    };
    const [restless, before, taken, paid, since, today, hope] = FILM.wake;
    const me = cast('owner', owner(), FLAT.x + F.bed.x, FLAT.z + F.bed.foot, 0);
    // Their eyes: a line when they are shut.
    let eyes = null;
    me.j.head.traverse((o) => { if (o.isMesh && o.material.name === 'eyes' && !/shades/.test(o.name) && !/shades/.test(o.parent?.name)) eyes = o; });
    const MID = 0.143, look = (open) => { if (eyes) { eyes.scale.y = Math.max(0.1, open); eyes.position.y = MID * (1 - eyes.scale.y); } };
    const paper = buildEnvelope();
    paper.userData.cafe = true; paper.layers.set(DYNAMIC_LAYER); paper.raycast = () => {};
    const ramp = (secs, from, long) => ease(THREE.MathUtils.clamp((secs - from) / long, 0, 1));
    // Lying down: on their back under the quilt, `roll` of a turn over to one side.
    const lie = (roll) => {
      const side = Math.abs(Math.sin(roll));
      me.yaw = me.home = roll;
      me.lift = FLAT.y + F.bed.top + 0.11 + 0.07 * side;
      if (F.cover) F.cover.scale.y = 1 + 0.56 * side;
    };
    const inBed = () => {
      me.holder.rotation.x = -Math.PI / 2;
      me.blob.visible = false;
      me.x = FLAT.x + F.bed.x; me.z = FLAT.z + F.bed.foot;
      me.state = 'stand'; me.seat = null; me.sit = 0;
      F.open(0);
      if (F.cover) F.cover.visible = true;
      F.root.visible = true;
      lie(0);
    };
    const pillow = at(F.bed.x, F.bed.top + 0.22, F.bed.head + 0.3);
    const memory = async () => {
      const [barX, barZ] = B.spots.behind, cam = there(B.views.bar), eye = there(B.views.barLook);
      const put = (id, look, [x, z], yaw) => { const p = cast(`old:${id}`, look, OLD_JOB.x + x, OLD_JOB.z + z, yaw); p.lift = OLD_JOB.y; return p; };
      // The bar as it was: who serves, in their apron, and two people who came in for the coffee.
      put('me', { ...owner(), opts: ['opt_apron'], apron: APRON }, [barX, barZ], 0);
      B.spots.guests.forEach((spot, n) => put(`guest${n}`, { seed: 520 + n * 9 }, spot, Math.PI));
      B.taken(false);
      F.root.visible = false; B.root.visible = true;
      toneEl.dataset.tone = 'memory';
      let secs = 0;
      const push = (from, to, look, long) => { film.run = (dt) => { secs += dt; camera.position.lerpVectors(from, to, Math.min(1, secs / long)); camera.lookAt(look); }; };
      push(cam, cam.clone().lerp(eye, 0.2), eye, 9);
      fade(0, 0.9);
      await beforeSaid;
      if (!live) return;
      // The same picture, one Monday: a machine with the apron on, and its owner on the other side of the bar.
      await Promise.race([fade(1, 0.25), cut]);
      if (!live) return;
      for (const id of ['me', 'guest0', 'guest1']) drop(`old:${id}`);
      put('robot', { ...LOOKS.robot, opts: ['opt_apron'], apron: APRON }, [barX, barZ], 0);
      const out = put('me', owner(), B.spots.out, Math.PI + 0.55);
      B.taken(true);
      secs = 0;
      push(cam, cam.clone().lerp(eye, 0.07), eye, 8);
      sfx?.shot('screen');
      fade(0, 0.25);
      await said(taken);
      if (!live) return;
      // What they were given for it.
      const boss = put('boss', { seed: 540, top: 0x2a2d35, long: true, bottom: 0x2a2d35, shoes: 0x0c0c0c, opts: ['opt_suit'], accent: 0x39424e, hair: 'hair_side', hairColor: 0x2b1a10, skin: 0xd9a988 }, B.spots.boss, Math.PI / 2);
      out.x = boss.x + 0.86; out.z = boss.z; out.yaw = out.home = -Math.PI / 2;
      const view = there(B.views.hands), hands = there(B.views.handsLook);
      group.add(paper);
      secs = 0;
      film.run = (dt) => {
        secs += dt;
        // One arm comes up with it, the other to take it.
        const give = ramp(secs, 0.3, 0.9), have = ramp(secs, 1.2, 0.8), gone = ramp(secs, 2.3, 0.8);
        boss.j.arm_r.rotation.x = -0.9 * give * (1 - gone); boss.j.fore_r.rotation.x = -0.08 - 0.62 * give * (1 - gone);
        out.j.arm_r.rotation.x = -0.9 * have + 0.35 * gone; out.j.fore_r.rotation.x = -0.08 - 0.62 * have - 0.3 * gone;
        out.j.head.rotation.x = 0.35 * gone;
        const from = handAt(boss), to = handAt(out);
        paper.position.lerpVectors(from, to, secs < 2.2 ? 0.5 * give : 0.5 + 0.5 * gone);
        if (secs < 1.2) paper.position.copy(from);
        paper.position.y += 0.012;
        paper.rotation.set(0.5, 0, 0);
        camera.position.lerpVectors(view, view.clone().lerp(hands, 0.16), Math.min(1, secs / 8));
        camera.lookAt(hands);
      };
      sfx?.shot('paper');
      await said(paid);
      if (live) utter('');
    };
    let beforeSaid = null;
    const scene = async () => {
      // Before dawn. They turn over to one side, and to the other, with their eyes shut.
      F.hour(0);
      toneEl.dataset.tone = 'night';
      inBed(); look(0);
      const from = at(...F.views.bed), near = from.clone().lerp(pillow, 0.3);
      let secs = 0, rolls = [[0.9, 1.15], [3.1, -1.2], [5.4, 0]], roll = 0;
      film.run = (dt) => {
        secs += dt;
        if (rolls.length && secs > rolls[0][0]) { roll = rolls.shift()[1]; sfx?.shot('cloth'); }
        me.turned = (me.turned ?? 0) + (roll - (me.turned ?? 0)) * Math.min(1, dt * 3.2);
        lie(me.turned);
        camera.position.lerpVectors(from, near, ease(Math.min(1, secs / 7)));
        camera.lookAt(pillow);
      };
      fade(0, 1.6);
      await pause(1.5);
      if (!live) return;
      await Promise.all([said(restless), pause(5.1)]);
      if (!live) return;
      utter('');
      // Their face: awake, looking at the ceiling; then they shut their eyes and go back to it.
      const close = at(...F.views.face), face = at(F.bed.x, F.bed.top + 0.2, F.bed.head + 0.19);
      secs = 0;
      film.run = (dt) => {
        secs += dt;
        lie(0);
        look(ramp(secs, 0.25, 0.2) - ramp(secs, 1.9, 0.45));
        camera.position.lerpVectors(close, close.clone().lerp(face, 0.14), Math.min(1, secs / 5));
        camera.lookAt(face);
      };
      await pause(2.1);
      if (!live) return;
      beforeSaid = said(before);
      await pause(0.9);
      await Promise.race([fade(1, 0.6), cut]);
      if (live) await memory();
      if (!live) return;
      await Promise.race([fade(1, 0.6), cut]);
      if (!live) return;
      // It is morning: the eyes open, and up.
      group.remove(paper);
      B.root.visible = false;
      toneEl.dataset.tone = '';
      F.hour(1);
      inBed(); look(0);
      secs = 0;
      film.run = (dt) => {
        secs += dt;
        look(ramp(secs, 1, 0.14));
        me.j.head.rotation.set(0.42 * ramp(secs, 1.9, 0.8), 0, 0);
        camera.position.lerpVectors(close, close.clone().lerp(face, -0.12), Math.min(1, secs / 4));
        camera.lookAt(face);
      };
      sfx?.shot('beep');
      fade(0, 0.7);
      await pause(1.5);
      if (!live) return;
      const sinceSaid = said(since);
      await pause(1.7);
      if (!live) return;
      // Sitting on the edge of the bed, with the envelope they have kept.
      if (F.cover) F.cover.visible = false;
      sfx?.shot('cloth');
      look(1);
      me.holder.rotation.x = 0;
      me.blob.visible = true;
      me.lift = FLAT.y;
      me.x = FLAT.x + F.bed.edge - 0.17; me.z = FLAT.z + F.bed.head + 0.85;
      me.yaw = me.home = Math.PI / 2;
      me.seat = { yaw: Math.PI / 2, top: F.bed.quilt };
      me.state = 'sit'; me.sit = 1;
      const sitting = at(...F.views.room);
      film.run = () => { camera.position.copy(sitting); camera.lookAt(headOf(me)); };
      await sinceSaid;
      if (!live) return;
      const hold = (down) => { me.j.head.rotation.x = 0.5 * down; paper.position.copy(handAt(me)).add(v3(0.03, 0.03, 0)); paper.rotation.set(0, Math.PI / 2, 0.35); };
      const low = at(...F.views.hands);
      group.add(paper);
      sfx?.shot('paper');
      secs = 0;
      film.run = (dt) => {
        secs += dt;
        hold(ramp(secs, 0, 0.5) * (1 - ramp(secs, 3.6, 0.9)));
        camera.position.copy(low);
        camera.lookAt(headOf(me).lerp(paper.position, 0.6));
      };
      await said(today);
      if (!live) return;
      // On their feet, a step clear of the bed.
      me.state = 'stand';
      const sat = me.x;
      const carried = () => { paper.position.copy(handAt(me)).add(v3(0, -0.04, 0)); paper.rotation.set(Math.PI / 2, me.yaw + Math.PI / 2, 0, 'YXZ'); };
      secs = 0;
      film.run = (dt) => { secs += dt; me.x = sat + 0.42 * ease(Math.min(1, secs / 0.6)); carried(); camera.position.copy(sitting); camera.lookAt(headOf(me)); };
      await pause(1);
      if (!live) return;
      const hopeSaid = said(hope);
      // Out of the bedroom: the camera waits at the far end of the living room and sees them cross
      // it. The front door opens before them.
      me.seat = null;
      me.speed = 1.05;
      me.path = [...F.way, F.exit].map(([x, z]) => [FLAT.x + x, FLAT.z + z]);
      me.state = 'walk';
      const walked = new Promise((done) => { me.then = done; });
      let seen = false, open = 0, dark = false;
      const [doorX, doorZ] = [FLAT.x + F.exit[0], FLAT.z + F.exit[1] - 1.1], across = at(...F.views.across);
      film.run = (dt) => {
        carried();
        if (!seen && me.x > FLAT.x + F.way[1][0] - 0.75) { seen = true; camera.position.copy(at(...F.views.living)); }
        const left = Math.hypot(me.x - doorX, me.z - doorZ);
        if (left < 1.5) { if (!open) sfx?.shot('door'); open = Math.min(1, open + dt / 0.55); F.open(ease(open)); }
        if (!dark && me.z > doorZ - 0.1) { dark = true; fade(1, 0.7); }
        camera.lookAt(seen ? headOf(me).lerp(across, 0.6) : headOf(me));
      };
      await Promise.race([walked, pause(14)]);
      if (live) await hopeSaid;
      if (live) await pause(0.3);
    };
    await scene();
    film.skip = null; film.run = null;
    fadeEl.style.transitionDuration = '0s'; fadeEl.style.opacity = '1';
    toneEl.dataset.tone = '';
    utter('');
    for (const id of [...people.keys()]) if (id === 'owner' || id.startsWith('old:')) drop(id);
    group.remove(paper);
    for (const m of paper.material) { m.map?.dispose(); m.dispose(); }
    paper.geometry.dispose();
    F.root.visible = B.root.visible = false;
  }

  /* ---- The drive ---------------------------------------------------------- */
  // The first film comes in by the street behind the café (tools/blender/street.py): its shops,
  // open and shut, the rival's kiosks with their queues, the square; the café is at the end of it.
  // The street bends with the bay: z = off + BEND x².
  // The owner keeps to their side, goes round the car parked at x = -33 and pulls in behind the café,
  // where the old car is from then on: until it gets there it is not at the kerb (fx/old-car.js).
  const HOOD = 3.2, BEND = 0.0009, STREET = { from: -168, to: SPOT.x + SPOT.front - HOOD, speed: 8.5, rest: 0.8, brake: 15, far: -18.05, kiosks: [-118, -43], shops: [-109, -80, -23] };
  // [x, how far from the back wall of the café]: the way, eased from one to the next.
  const WAY = [[-168, -12.35], [-58, -12.35], [-44, -13.5], [-27, -13.5], [-17.5, SPOT.off], [0, SPOT.off]];
  const lane = (x) => {
    const n = Math.max(1, WAY.findIndex(([at]) => x < at)), [a, from] = WAY[n - 1], [b, to] = WAY[n];
    return from + (to - from) * ease(THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)) + BEND * x * x;
  };
  async function drive() {
    const extras = [];
    const stand = (look, x, off, yaw) => { const id = `street:${extras.length}`; extras.push(id); cast(id, look, x, off + BEND * x * x, yaw); };
    // The queues at the kiosks do not move. Somebody at the door of a shop that is open.
    STREET.kiosks.forEach((x, n) => { for (let q = 0; q < 4; q += 1) stand({ seed: 400 + n * 7 + q }, x - 1.2 + q * 0.8, STREET.far - 0.3, Math.PI); });
    STREET.shops.forEach((x, n) => stand({ seed: 431 + n * 5 }, x, STREET.far - 0.9, n % 2 ? 0 : Math.PI));
    // The bonnet of the car, in front of whoever drives.
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 1.9), new THREE.MeshBasicMaterial({ color: 0xd4bc70 }));
    hood.userData.cafe = true; hood.layers.set(DYNAMIC_LAYER); hood.raycast = () => {};
    group.add(hood);
    // What goes through the head of whoever drives, in their own voice. Each thought has its stretch
    // of the street, as long as it takes to say; with no voices, a quarter of it.
    const long = STREET.to - STREET.from, me = who(), says = FILM.drive;
    const secs = says.map((x) => Math.max(long / STREET.speed / says.length, (speech?.()?.secs(x, me) ?? 0) + STREET.rest));
    const whole = secs.reduce((a, b) => a + b, 0), from = secs.map((_, i) => STREET.from + long * secs.slice(0, i).reduce((a, b) => a + b, 0) / whole);
    const place = (x) => {
      // Looking from side to side, and less and less as they arrive.
      const z = lane(x), turn = (lane(x + 0.5) - lane(x - 0.5)), sway = Math.sin(x * 0.05) * Math.min(1, (STREET.to - x) / 30);
      camera.position.set(x, 1.12, z);
      camera.lookAt(x + 12, 1.55, z + 12 * turn - 1.2 + sway * 4.6);
      hood.position.set(x + 2.1, 0.42, z + 2.1 * turn);
      hood.rotation.y = -Math.atan(turn);
    };
    fadeEl.style.transitionDuration = '0s'; fadeEl.style.opacity = '1';
    place(STREET.from);
    const parked = oldCar(scene);
    parked?.show(false);
    sfx?.bed('car');
    await wait(0.4);
    fade(0, 1.5);
    await new Promise((done) => {
      let x = STREET.from, said = -1;
      film.skip = () => { x = STREET.to; };
      film.run = (dt) => {
        x = Math.min(STREET.to, x + dt * long / whole * Math.min(1, 0.1 + Math.sqrt((STREET.to - x) / STREET.brake)));
        place(x);
        if (said + 1 < says.length && x >= from[said + 1]) { said += 1; utter(says[said], me); }
        if (x >= STREET.to) { film.skip = null; film.run = null; done(); }
      };
    });
    sfx?.bed(null);
    await fade(1, 0.8);
    await tell('');
    group.remove(hood);
    hood.geometry.dispose(); hood.material.dispose();
    for (const id of extras) drop(id);
    parked?.show(true);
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
    near(first ? [FILM.car, FILM.lobby, FILM.table] : [FILM.lobbyAgain, FILM.tableAgain, FILM.behind, ...FILM.after]);
    await tell(first ? FILM.car : '');
    await fade(0, 0.8);
    await wait(first ? 2.6 : 0.6);
    await tell(first ? FILM.lobby : FILM.lobbyAgain);
    await fly(T.at(0, 1.62, -12.5), () => T.at(-0.6, 2.1, -24), first ? 6 : 3.5);
    await tell('');
    await fly(T.at(-0.4, 1.7, -19.6), () => T.at(-0.6, 2.2, -24), first ? 3.2 : 1.6);
    await wait(first ? 2.2 : 0.4);
    sfx?.shot('ding');
    await fade(1, 0.6);
    camera.position.copy(T.at(T.X, 1.5, -0.9));
    const screen = () => T.at(T.X, 1.75, -12.6);
    film.run = () => camera.lookAt(screen());
    await tell(first ? FILM.table : FILM.tableAgain);
    await fade(0, 0.6);
    await fly(T.at(T.X, 1.32, first ? -2.2 : -7.5), screen, first ? 4.5 : 3);
    await tell('');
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
      await tell(FILM.behind);
      await wait(1.6);
      // The blow: nothing is seen. Everything goes black, and stays black.
      await tell('');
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
      await tell(FILM.after[0]);
      await fade(0, 2.5);
      await fly(v3(door.x - 1.2, 1.7, door.z - 4.2), () => v3(bar.x, 1.3, bar.z), 6);
      await tell(FILM.after[1]);
      await fly(v3(bar.x - 0.7 + Math.sin(face) * 2.6, 1.6, bar.z + Math.cos(face) * 2.6), head, 6);
      await tell(FILM.after[2]);
      await fly(v3(bar.x - 0.7 + Math.sin(face) * 1.25, 1.6, bar.z + Math.cos(face) * 1.25), head, 5);
      await tell(FILM.after[3]);
      await wait(4.5);
      await fade(1, 2.5);
      await tell('');
      drop('double');
      QUEUE.forEach((look, n) => drop(`queue${n}`));
      end();
    },
    // The first day: the owner wakes at home, the street, then the café from over the square, small against the sea, its
    // sign, and the man who is selling it, waiting outside the door. He leaves; the player stays
    // where they stood, outside, and walks in.
    async opening(talk) {
      begin('');
      customers.hush(true);         // nobody comes to a café that is for sale
      near([...FILM.wake, ...FILM.drive], who()); near([FILM.cliff]);
      await wake();
      await drive();
      await tell(FILM.cliff);
      forSale(true);
      const a = cast('anselmo', LOOKS.anselmo, door.x - 0.1, door.z + 0.9, 0);
      a.speaks = true;
      // What he hands over, at his feet until he does.
      const box = toolbox();
      box.position.set(door.x + 0.55, 0.06, door.z + 1.0);
      group.add(box);
      const board = sign.length ? new THREE.Box3().setFromObject(sign[0]).getCenter(v3(0, 0, 0)) : v3(door.x, 2.2, door.z);
      const cafe = v3(door.x, 2.2, door.z - 4);
      camera.position.set(-52, 14, -26);
      camera.lookAt(cafe);
      fade(0, 1.2);
      await fly(v3(-19, 5.5, 26), () => cafe, 10);
      const face = headOf(a), stand = { x: door.x + 0.35, z: door.z + 3.3 };
      await fly(v3(board.x + 1.2, 1.9, board.z + 5.2), (u) => v3(0, 0, 0).lerpVectors(cafe, board, ease(Math.min(1, u * 1.4))), 5);
      await wait(1.4);
      await tell('');
      await fly(v3(stand.x, 1.58, stand.z), (u) => v3(0, 0, 0).lerpVectors(board, face, ease(u)), 3.2);
      await talk();
      // The toolbox is the player's now. He goes the way the player came.
      group.remove(box);
      forSale(false);
      a.speaks = false;
      film.run = () => camera.lookAt(headOf(a));
      await Promise.race([new Promise((done) => walkTo(a, [-6.6, door.z + 2.2], done)), wait(4.5)]);
      customers.hush(false);
      drop('anselmo');
      end({ x: stand.x, z: stand.z, look: [door.x, 1.5, door.z - 2] });
    },
    // The day is over: the lights of the café go out and its owner goes home in the old car.
    // `turn` is the day itself turning, done in the dark; the next morning begins at the door.
    closing: (turn) => goHome(turn, true),
    closingShort: (turn) => goHome(turn, false),
    nightfall,
    // Somebody who worked here comes back: in at the door, a word, and they are part of the café.
    tomas: (talk) => arrive(talk, 'tomas', LOOKS.tomas, FILM.outside),
    beto: (talk) => arrive(talk, 'beto', LOOKS.beto, FILM.door),
    rosa: (talk) => arrive(talk, 'rosa', LOOKS.rosa, FILM.door),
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
      const side = winSide(), out = v3(win.at.x + side * 1, 1.7, win.at.z);
      await fade(1, 0.8);
      camera.position.set(win.at.x + side * 40, 20, win.at.z + 16);
      camera.lookAt(shore.tower);
      near(FILM.lab);
      await fade(0, 1.2);
      await tell(FILM.lab[0]);
      await fly(v3(win.at.x + side * 60, 26, win.at.z + 24), () => shore.tower, 5);
      await tell(FILM.lab[1]);
      await fly(v3(shore.tower.x - 150, 40, shore.tower.z + 120), () => shore.tower, 7);
      await tell(FILM.lab[2]);
      await fly(v3(shore.outfall.x - 70, 18, shore.outfall.z + 40), () => shore.tower, 7);
      await tell(FILM.lab[3]);
      await fly(v3(shore.outfall.x - 40, -38, shore.outfall.z + 30), () => shore.outfall, 7);
      await heard();
      await fade(1);
      utter('');
      camera.position.copy(out);
      await fade(0);
      await talk();
      end();
    },
    // The window is opened for the first time: out along the cliff, to the plant on its headland.
    async window(talk) {
      begin('');
      const side = winSide(), from = v3(win.at.x - side * 1.26, 1.62, win.at.z), out = v3(win.at.x + side * 1, 1.7, win.at.z);
      await fly(from, () => out, 1.2);
      setWindow(true);
      await wait(1.9);
      const high = v3(win.at.x + side * 60, 26, win.at.z + 24);
      // A straight climb intersects the lintel, then the terrace awning.
      // Cross at eye level and turn towards the headland above the parasols.
      const path = new THREE.CatmullRomCurve3([from,
        v3(win.at.x + side*.55,1.67,win.at.z),
        v3(win.at.x + side*4.5,3.95,win.at.z-.35),
        v3(win.at.x + side*13,8.6,win.at.z+2.7), high]);
      await fly(high, (u) => v3(0, 0, 0).lerpVectors(out, shore.tower, ease(u)), 6.5, path);
      await wait(4.5);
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
      utter(FILM.door);
      await new Promise((done) => {
        film.run = () => camera.lookAt(head());
        if (seat) { e.seat = seat; walkTo(e, [seat.x, seat.z], done); } else walkTo(e, [door.x, door.z - 2], done);
      });
      await wait(1.2);
      await tell('');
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
    // With no power the television is a dark glass.
    if (glow < 0.5) { pen.fillStyle = '#0b0c0e'; pen.fillRect(0, 0, TV.w, TV.h); }
    else if (tv.news) drawNews(tv.at); else if (tv.ad) drawAd(tv.since); else SHOWS[tv.show % SHOWS.length](tv.at);
    tvMap.needsUpdate = true;
  }

  /* ---- The shuttered window, and what it looks out on --------------------- */
  // Two leaves hinged at the sides (tools/blender/cafe_build.py). Open,
  // they lie back against the wall, revealing the shore and the rival's plant.
  const shore = createShore(k);
  const win = { leaves: [], open: false, u: 0, at: null };
  for (const n of [0, 1]) {
    const leaf = scene.getObjectByName(`Cafe_Window_Leaf_${n}`);
    if (!leaf) continue;
    const b = new THREE.Box3().setFromObject(leaf), mid = b.getCenter(v3(0, 0, 0));
    win.at = win.at ? win.at.add(mid).multiplyScalar(0.5) : mid.clone();
    // The first leaf hangs from the side nearer the sea, the second from the other. Both fold
    // back into the room, against the wall they are on (the right one; once it was the left).
    const right = mid.x > 0;
    const hinge = new THREE.Group();
    hinge.name = `Cafe_Window_Hinge_${n}`;
    hinge.position.set(right ? b.min.x : b.max.x, 0, n === 0 ? b.max.z : b.min.z);
    leaf.parent.add(hinge);
    hinge.attach(leaf);
    win.leaves.push({ hinge, turn: (n === 0 ? -1 : 1) * (right ? -1 : 1) });
  }
  const winSide = () => (win.at && win.at.x < 0 ? -1 : 1);      // which way is out: the window's wall
  function setWindow(open, now = false) {
    win.open = open;
    if (now) win.u = open ? 1 : 0;
    swing();
  }
  function swing() {
    for (const l of win.leaves) l.hinge.rotation.y = l.turn * ease(win.u) * 2.9;
  }
  function runWindow(dt) {
    const to = win.open ? 1 : 0;
    if (win.u === to) return;
    win.u = to > win.u ? Math.min(1, win.u + dt / 1.6) : Math.max(0, win.u - dt / 1.6);
    swing();
  }

  /* ---- The toolbox --------------------------------------------------------- */
  // What Don Anselmo hands over at the door: a dented red steel box. Seen in the first film only.
  function toolbox() {
    const g = new THREE.Group();
    const red = new THREE.MeshBasicMaterial({ color: 0x9c2a1c }), dark = new THREE.MeshBasicMaterial({ color: 0x2a2623 }), steel = new THREE.MeshBasicMaterial({ color: 0xa9a59c });
    const part = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
    part(0.46, 0.2, 0.22, 0, 0.1, 0, red); part(0.47, 0.06, 0.23, 0, 0.23, 0, dark);
    part(0.03, 0.09, 0.03, -0.12, 0.3, 0, steel); part(0.03, 0.09, 0.03, 0.12, 0.3, 0, steel); part(0.3, 0.03, 0.03, 0, 0.35, 0, steel);
    part(0.05, 0.05, 0.01, -0.14, 0.17, 0.115, steel); part(0.05, 0.05, 0.01, 0.14, 0.17, 0.115, steel);
    g.name = 'Cafe_Toolbox';
    g.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; });
    return g;
  }

  /* ---- The light board, and the light --------------------------------------- */
  // In the logistics room (tools/blender/cafe_build.py): a steel box with its door, four old
  // fuses and the main switch. The café has no light until the player mends it, in three goes:
  // the door, the fuses, the switch. Its pilot lamp blinks red until then.
  const fuses = { door: scene.getObjectByName('Store_FuseBox_Door'), fuses: [0, 1, 2, 3].map((n) => scene.getObjectByName(`Store_Fuse_${n}`)).filter(Boolean),
    main: scene.getObjectByName('Store_Fuse_Main'), lamp: scene.getObjectByName('Store_FuseBox_Lamp'), at: at('anc_fusebox', null), step: 0, lid: false, open: 0, set: 0, on: 0, blink: 0 };
  // Its loose parts are drawn flat: in the dark they are only less bright.
  const boardParts = [];
  for (const o of [fuses.door, ...fuses.fuses, fuses.main]) o?.traverse((m) => {
    if (!m.isMesh) return;
    m.material = new THREE.MeshBasicMaterial({ color: m.material.color.clone() });
    boardParts.push({ mat: m.material, full: m.material.color.clone() });
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xff2a14, toneMapped: false });
  if (fuses.lamp) fuses.lamp.material = lampMat;
  // The bulbs of the rooms are dark glass with no light.
  const bulbs = [], deadGlass = new THREE.MeshBasicMaterial({ color: 0x2a2623 });
  scene.traverse((o) => { if (o.isMesh && /^(Cafe_Pendant_\d+_bulb|Store_Bulb(_\d+)?|Store_DeskLamp_bulb)$/.test(o.name)) bulbs.push({ node: o, lit: o.material }); });
  let power = null, glow = 1;        // glow: 0 with no light, 1 with it; it comes up in a second, with a flicker
  function setPower(on, now = false) {
    if (power === on) return;
    if (now || power === null) glow = on ? 1 : 0;
    power = on;
    if (on) fuses.step = 3; else if (fuses.step >= 3) fuses.step = 0;
    if (now) { fuses.lid = fuses.step >= 1 && !on; fuses.open = fuses.lid ? 1 : 0; fuses.set = fuses.on = on ? 1 : 0; }
    for (const b of bulbs) b.node.material = on ? b.lit : deadGlass;
    dim();
  }
  function runBoard(dt) {
    const to = power ? 1 : 0;
    if (glow !== to) { glow = to > glow ? Math.min(1, glow + dt / 1.1) : Math.max(0, glow - dt * 4); dim(); }
    fuses.open += ((fuses.lid ? 1 : 0) - fuses.open) * Math.min(1, dt * 7);
    fuses.set += ((fuses.step >= 2 ? 1 : 0) - fuses.set) * Math.min(1, dt * 5);
    fuses.on += ((fuses.step >= 3 ? 1 : 0) - fuses.on) * Math.min(1, dt * 9);
    if (fuses.door) fuses.door.rotation.y = -1.9 * fuses.open;
    fuses.fuses.forEach((f, n) => { f.rotation.x = 0.55 * (1 - Math.min(1, Math.max(0, fuses.set * 4 - n))); });
    if (fuses.main) fuses.main.rotation.x = 2.1 * (1 - fuses.on);
    fuses.blink += dt * 5;
    // In the dark the red pilot is what is seen from the door: it shines through the gloom.
    if (power) lampMat.color.setRGB(0.2, 0.9, 0.4); else lampMat.color.setRGB(0.55 + 0.45 * Math.sin(fuses.blink), 0.1, 0.06).multiplyScalar(1 + 5 * (1 - glow));
    const shade = 0.3 + 0.7 * glow;
    for (const p of boardParts) p.mat.color.copy(p.full).multiplyScalar(shade);
  }
  // One go at the fuses. True when it was the last: the light is on. With light, its door only shuts and opens.
  function mend() {
    if (!fuses.at) return false;
    if (power) { fuses.lid = !fuses.lid; sfx?.shot('door'); return false; }
    if (fuses.step >= 3) return false;
    fuses.step += 1;
    if (fuses.step === 1) { fuses.lid = true; sfx?.shot('door'); }
    return fuses.step >= 3;
  }

  /* ---- The half door of the kitchen ----------------------------------------- */
  // Two leaves hinged at the jambs (tools/blender/cafe_build.py). Whoever comes to it pushes it:
  // it gives way from them, swings back past the middle and settles. Shut, it stops the player
  // for the moment it takes to push it (blocks).
  const half = { leaves: [0, 1].map((n) => scene.getObjectByName(`Cafe_SwingDoor_${n}`)).filter(Boolean), a: 0, v: 0, dir: 0, z: 1.98, x0: 1.17, x1: 2.03 };
  if (half.leaves.length) {
    const b = new THREE.Box3();
    for (const l of half.leaves) b.expandByObject(l);
    Object.assign(half, { z: (b.min.z + b.max.z) / 2, x0: b.min.x, x1: b.max.x });
  }
  function runSwing(dt) {
    let push = 0;
    const feel = (x, z) => { if (x > half.x0 - 0.12 && x < half.x1 + 0.12 && Math.abs(z - half.z) < 0.8) push = z > half.z ? 1 : -1; };
    for (const p of people.values()) if (p.state === 'walk') feel(p.x, p.z);
    if (!film) feel(camera.position.x, camera.position.z);
    // It goes on the way it was pushed while somebody is in it: it does not sweep back through them.
    if (push && half.dir) push = half.dir;
    half.dir = push;
    const to = push * 1.32, k = push ? 70 : 24, c = push ? 13 : 2.6;
    for (let left = dt; left > 0; left -= 0.016) {
      const h = Math.min(0.016, left);
      half.v += (-(half.a - to) * k - half.v * c) * h;
      half.a += half.v * h;
    }
    half.leaves.forEach((l, n) => { l.rotation.y = (n === 0 ? 1 : -1) * half.a; });
  }
  // Would this step take the player through it before it has given way?
  const blocks = (x, z, nz) => half.leaves.length > 0 && x > half.x0 - 0.05 && x < half.x1 + 0.05 && (z - half.z) * (nz - half.z) <= 0 && Math.abs(half.a) < 0.7;

  // The kitchen's window was a sheet of light. With the outside in, it is an opening on the street.
  const sheet = scene.getObjectByName('Kitchen_WindowLightPlane');

  /* ---- The mess ---------------------------------------------------------- */
  finishCartons(scene);
  finishSacks(scene);
  const mess = [];
  scene.traverse((o) => { if (/^Cafe_Mess_\d+_/.test(o.name) && !mess.some((m) => m.node === o.parent)) mess.push({ node: o, name: o.name, mid: new THREE.Box3().setFromObject(o).getCenter(v3(0, 0, 0)) }); });
  const papers = mess.find(m => /Newspapers/.test(m.name));
  if (papers?.node.isMesh) {
    papers.points = coverPanes(papers.node);
    papers.mid = papers.points[4];
  }
  // The dust sheets are boxes in the model: each is drawn here as a cloth thrown over what stands
  // under it. It hangs in folds to the floor, sags between the shapes below, and is grey with dust.
  {
    const cloth = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 1024;
      const g = c.getContext('2d');
      g.scale(4, 4);
      g.fillStyle = '#d3cab6'; g.fillRect(0, 0, 256, 256);
      let seed = 29; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // The weave, then stains of damp and dust.
      // Each thread fades at its sides over four pixels: ruled lines one pixel wide drew waves across the cloth.
      for (let i = 0; i < 256; i += 2) for (const [side, part] of [[0, 0.5], [0.25, 1], [0.5, 1], [0.75, 0.5]]) { g.fillStyle = `rgba(90,80,62,${(0.028 + rnd() * 0.012) * part})`; g.fillRect(i + side * 2, 0, 0.5, 256); g.fillRect(0, i + side * 2, 256, 0.5); }
      // Soft, overlapping marks. Wrap each mark at the texture borders
      // to keep the side of a long sheet free of square seams.
      const dust = g.createRadialGradient(0,0,0,0,0,1);
      dust.addColorStop(0, 'rgba(97,81,59,.075)');
      dust.addColorStop(1, 'rgba(97,81,59,0)');
      g.fillStyle = dust;
      for (let i = 0; i < 100; i++) {
        const x = rnd()*256, y = rnd()*256, r = 4+36*rnd(), angle = Math.PI*rnd();
        for (const u of [x-256,x,x+256]) for (const v of [y-256,y,y+256]) {
          if (u < -r || u > 256+r || v < -r || v > 256+r) continue;
          g.save(); g.translate(u,v); g.rotate(angle); g.scale(r,r*.5);
          g.fillRect(-1,-1,2,2); g.restore();
        }
      }
      return c;
    })());
    cloth.anisotropy = 8;
    cloth.colorSpace = THREE.SRGBColorSpace; cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    const linen = new THREE.MeshStandardMaterial({ map: cloth, vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const drape = (box, seed0, name) => {
      let seed = seed0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const w = box.max.x - box.min.x, d = box.max.z - box.min.z, h = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      // The furniture supports the fabric at different heights. The two
      // sofas face one another. Keep the back high and let the middle sag.
      const table = name.endsWith('SheetTable'), bar = name.endsWith('SheetBar');
      const spread = table ? .4 : .43;
      const smooth = THREE.MathUtils.smoothstep;
      function top(x,z) {
        const ripple = .008*Math.sin(17*x+6*z+seed0) + .006*Math.cos(23*z-7*x);
        if (bar) return h - .018 - .31*smooth(Math.abs(z),.38,.93) + ripple;
        if (table) {
          const back = smooth(Math.abs(z),.54,.76) * (1-smooth(Math.abs(x),.23,.5));
          return .80 + .106*back + .068*Math.exp(-25*(x*x+z*z)) + ripple;
        }
        const back = smooth(name.endsWith('SheetA') ? z : -z,-.1,.10);
        const arm = smooth(Math.abs(x),.42,.96);      // a slow slope: a short one went dark, like a hole
        return .55 + .11*arm + (.32-.11*arm)*back + ripple;
      }
      const pos = [], col = [], uv = [], idx = [];
      const put = (x, y, z, shade, u, v) => { pos.push(cx + x, box.min.y + y, cz + z); col.push(shade, shade * 0.985, shade * 0.95); uv.push(u * 0.9, v * 0.9); return pos.length / 3 - 1; };
      // The top: a grid fine enough for the folds that start at its edge (with fourteen squares a side
      // they came out as the facets of a rock), and the edge itself rounded.
      const hw = w / 2 + 0.01, hd = d / 2 + 0.01, NX = Math.min(72, Math.round(hw * 2 / 0.035)), NZ = Math.min(72, Math.round(hd * 2 / 0.035)), grid = [];
      const lie = (x, z) => top(x, z) - 0.034 * Math.max(0, 1 - Math.min(hw - Math.abs(x), hd - Math.abs(z)) / 0.075) ** 2;
      for (let j = 0; j <= NZ; j += 1) for (let i = 0; i <= NX; i += 1) {
        const x = -hw + 2 * hw * i / NX, z = -hd + 2 * hd * j / NZ;
        grid.push(put(x, lie(x, z), z, 0.78 + 0.018 * Math.sin(5 * x + 3 * z + seed0), x, z));
      }
      for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) { const a = grid[j * (NX + 1) + i], b = a + 1, c = a + NX + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
      // The skirt: from the edge of the top to the floor, flaring out in folds.
      const rim = [];
      for (let i = 0; i <= NX; i += 1) rim.push([i, 0]);
      for (let j = 1; j <= NZ; j += 1) rim.push([NX, j]);
      for (let i = NX - 1; i >= 0; i -= 1) rim.push([i, NZ]);
      for (let j = NZ - 1; j >= 1; j -= 1) rim.push([0, j]);
      const ROWS = 12, n = rim.length, phase = rnd() * 6, long = 4 * (hw + hd), folds = Math.round(long / 0.27), rows = [];
      // One more column than the edge has points: the last lies on the first, with the texture gone all the way round.
      let gone = 0, px = 0, pz = 0;
      for (let k = 0; k <= n; k += 1) {
        const [i, j] = rim[k % n], x = -hw + 2 * hw * i / NX, z = -hd + 2 * hd * j / NZ;
        if (k) gone += Math.hypot(x - px, z - pz);
        px = x; pz = z;
        // Outwards from the edge (the corners go out along both axes).
        let ox = i === 0 ? -1 : i === NX ? 1 : 0, oz = j === 0 ? -1 : j === NZ ? 1 : 0; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
        // Folds of uneven width and depth, each starting at its own height.
        const u = gone / long * Math.PI * 2, turn = u * folds + 1.2 * Math.sin(3 * u + phase) + 0.8 * Math.sin(7 * u + 2 * phase);
        const deep = 0.62 + 0.38 * Math.sin(5 * u + 3 * phase), fold = (Math.sin(turn) + 0.28 * Math.sin(2 * turn + 0.9)) / 1.2 * deep;
        const from = 0.12 + 0.12 * Math.sin(11 * u + phase), hem = 0.012 + 0.012 * (1 + Math.sin(5 * u + phase));
        const line = [], start = lie(x, z);
        for (let r = 0; r <= ROWS; r += 1) {
          const v = r / ROWS, grown = smooth(v, from, 0.95), out = (0.045 * v + 0.13 * v * v) * spread + 0.031 * fold * grown, y = start * (1 - v) + hem * v;
          // The window sofa backs onto the sill. Its hem falls straight
          // down here, without poking through the outside of the frame.
          const dz = oz * out, skirt = name.endsWith('SheetA') ? Math.min(.037, dz) : dz;
          line.push(put(x + ox * out, y, z + skirt, (0.77 + 0.1 * fold * grown) * (1 - 0.22 * v * v), gone, y));
        }
        rows.push(line);
      }
      // Outward winding matters even with DoubleSide. The occlusion prepass
      // draws only front faces and would imprint the hidden furniture on the cloth.
      for (let k = 0; k < n; k += 1) { const A = rows[k], B = rows[k + 1]; for (let r = 0; r < ROWS; r += 1) idx.push(A[r], B[r], A[r + 1], B[r], B[r + 1], A[r + 1]); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      // The edge has its points twice, for the texture: the light must not see the seam.
      const nor = geo.attributes.normal, a = v3(0, 0, 0), b = v3(0, 0, 0);
      const join = (...ids) => { a.set(0, 0, 0); for (const i of ids) a.add(b.fromBufferAttribute(nor, i)); a.normalize(); for (const i of ids) nor.setXYZ(i, a.x, a.y, a.z); };
      for (let r = 1; r <= ROWS; r += 1) join(rows[0][r], rows[n][r]);
      rim.forEach(([i, j], k) => join(grid[j * (NX + 1) + i], rows[k][0], ...(k ? [] : [rows[n][0]])));
      return geo;
    };
    mess.filter((m) => /Sheet/.test(m.name)).forEach((m, i) => {
      const box = new THREE.Box3().setFromObject(m.node);
      m.node.updateWorldMatrix(true, false);
      const sheet = new THREE.Mesh(drape(box, 41 + i * 13, m.name).applyMatrix4(m.node.matrixWorld.clone().invert()), linen);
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
    const wood = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    const cobweb = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.strokeStyle = 'rgba(232,228,218,0.9)'; g.lineWidth = 1;
      for (let s = 0; s <= 6; s += 1) { const a = (s / 6) * Math.PI / 2; g.beginPath(); g.moveTo(0, 128); g.lineTo(Math.cos(a) * 128, 128 - Math.sin(a) * 128); g.stroke(); }
      for (let r = 22; r < 128; r += 19) { g.beginPath(); for (let s = 0; s <= 6; s += 1) { const a = (s / 6) * Math.PI / 2, d = r * (s % 2 ? 0.9 : 1); if (s) g.lineTo(Math.cos(a) * d, 128 - Math.sin(a) * d); else g.moveTo(Math.cos(a) * d, 128 - Math.sin(a) * d); } g.stroke(); }
      return c;
    })());
    cobweb.colorSpace = THREE.SRGBColorSpace;
    debrisSites.forEach((_,i) => {
      const heap = debris(i);
      add(`Cafe_Mess_20_Grime_${i}`, heap, heap.position.clone());
    });
    for (const n of [0, 2]) {
      const real = scene.getObjectByName(`Cafe_Pendant_${n}_bulb`);
      if (!real) continue;
      const at = new THREE.Box3().setFromObject(real).getCenter(v3(0, 0, 0));      // its node is at the origin: the place is in the mesh
      const dead = new THREE.Mesh(new THREE.SphereGeometry(0.037, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2a2623 }));
      dead.position.copy(at);
      // By the dead bulb a slat of the ceiling hangs by one end, with a web on it.
      const loose = new THREE.Group(), slat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.025, 0.13), wood(0x7d6144));
      slat.position.set(0.6, 0, 0);
      const web = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: cobweb, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.55 }));
      web.position.set(0.36, 0.3, 0);
      const hang = new THREE.Group();
      hang.add(slat, web);
      hang.position.set(at.x + 0.45, 3.07, at.z + (n ? -0.5 : 0.5));
      hang.rotation.set(0, n ? 2.2 : 0.7, n ? -0.95 : -0.75);
      loose.add(dead, hang);
      add(`Cafe_Mess_21_Bulb_${n}`, loose, at, real);
    }
    const boards = new THREE.Group();
    const grain = k.nodes.Cafe_KitchenWood__LM_Salon?.material.map;
    for (const lean of [-0.42, 0.42]) {
      const timber = new THREE.BoxGeometry(1.54, .16, .03);
      // Turn the cabinet grain along the length of the salvaged board.
      const uv = timber.attributes.uv;
      for (let i=0; i<uv.count; i++) uv.setXY(i, .28+lean*.32+uv.getY(i)*.13, uv.getX(i));
      const plank = new THREE.Mesh(timber, new THREE.MeshBasicMaterial({
        color: grain ? (lean>0 ? 0xffe6bb : 0xf5d4aa) : 0x775034, map:grain ?? null
      }));
      plank.position.z = lean > 0 ? -.032 : 0;
      plank.rotation.z = lean; boards.add(plank);
    }
    // On the pane beside the door, against its glass: the café opens the day they come off.
    const pane = scene.getObjectByName('Cafe_Front_Glass_2');
    const glass = pane ? new THREE.Box3().setFromObject(pane) : null;
    const bx = glass ? (glass.min.x + glass.max.x) / 2 : door.x - 1.5, bz = glass ? glass.min.z - .085 : door.z - 1.05;
    boards.position.set(bx, 1.45, bz);
    add('Cafe_Mess_22_Boards', boards, boards.position.clone());
  }
  // What the day leaves (idle/economy.js › soil), cleaned by hand like the rest.
  const dirt = createDirt((node) => node.traverse((o) => { o.userData.cafe = true; o.layers.set(DYNAMIC_LAYER); o.raycast = () => {}; }));
  group.add(dirt.group);
  // The skirts bridge gaps between the covered chairs. Use the original
  // box plus 12 cm for the flare and 20 cm for a body. Small fragments
  // never block a footstep.
  let clutter = [];
  for (const m of mess) {
    if (m.made) { m.box = m.made; continue; }
    const cover = m.name.includes('_Sheet');
    const b = cover ? m.node.geometry.boundingBox.clone().applyMatrix4(m.node.matrixWorld) : new THREE.Box3().setFromObject(m.node);
    const pad = cover ? .32 : .25;
    m.box = { name: m.name, minX: b.min.x - pad, maxX: b.max.x + pad,
      minZ: b.min.z - pad, maxZ: b.max.z + pad };
  }
  // The room's materials and the light they have when it is clean. The baked light comes in
  // after the models (render.js), so the list is looked over again now and then.
  const lit = new Map(), walls = [], litStore = new Map(), stores = [];
  let dusk = 0;                 // how far the night has come, from fx/hours.js
  scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Cafe_') && !/^Cafe_Mess_/.test(o.name)) (/LM_Store/.test(o.name) ? stores : walls).push(o); });
  let life = -1, looked = 0, shown = null;
  // With no light (the board), the room keeps what comes in by the glass and the logistics room,
  // which has no window, next to nothing. While it comes on, it flickers.
  function dim() {
    if (life < 0) return;
    for (const [mat, full] of lit) mat.lightMapIntensity = full * (DIM + (1 - DIM) * life);
  }
  // How much light each room has, for fx/hours.js, which darkens whatever is in it: the room,
  // the kitchen, the logistics room. With no power, what the glass lets in (less at night).
  function roomLight() {
    const on = glow * (glow > 0 && glow < 1 && Math.sin(glow * 41) < 0 ? 0.45 : 1), day = 1 - NIGHT * dusk;
    return [NO_LIGHT * day, NO_LIGHT_KITCHEN * day, NO_LIGHT_STORE].map((dark, i) => (dark + (1 - dark) * on) * (1 - Math.min(0.9, shade * NIGHT_SHIFT[i])));
  }
  function setTidy(list, dt) {
    if ((looked -= dt) <= 0) {
      looked = 1;
      let more = false;
      for (const o of walls) if (o.material?.lightMap && !lit.has(o.material)) { lit.set(o.material, o.material.lightMapIntensity); more = true; }
      for (const o of stores) if (o.material?.lightMap && !litStore.has(o.material)) { litStore.set(o.material, o.material.lightMapIntensity); more = true; }
      if (more && life >= 0) dim();
    }
    const key = list.join();
    if (key === shown) return;
    shown = key;
    let left = 0;
    for (const m of mess) { m.node.visible = !list.includes(m.name); if (m.real) m.real.visible = !m.node.visible; if (m.node.visible) left += 1; }
    life = mess.length ? 1 - left / mess.length : 1;
    dim();
    const boxes = mess.filter(m => m.node.visible).map(m => m.box);
    clutter = boxes.filter(b => /_(Boxes|Corner)$|_Sheet/.test(b.name));
    customers.cover(boxes, clutter);
  }
  // What is in front of the eye, in reach: somebody to talk to, or something to clear away.
  function ahead(x, z, dx, dz, pitch = 0) {
    let best = null, score = Infinity;
    const see = (px, pz, what, y = 1.45) => {
      const ox = px - x, oz = pz - z, d = Math.hypot(ox, oz);
      if (d >= 2.4 || d <= .05) return;
      const alignment = (ox * dx + oz * dz) / d;
      if (alignment <= .8) return;
      // The boards and papers are fixed to the inside of the glass.
      // The kitchen and stockroom are separated from the salon by walls.
      if ((what.tidy || what.dirt || what.window) && (x < -4.2 || x > 5.2 || z > 10.09 || z < 2)) return;
      // A closer sheet or box should not steal E when the player is
      // looking straight at the crossed boards, a bulb or the floor.
      const tilt = Math.abs(Math.atan2(y - camera.position.y, d) - pitch);
      if (tilt > .55 || ((what.dirt || what.tidy?.includes('_Grime_')) && Math.abs(ox*dz-oz*dx) > .48)) return;
      const rank = 1 - alignment + .16 * tilt + .04 * d;
      if (rank < score) { score = rank; best = what; }
    };
    for (const p of people.values()) if (p.talks) see(p.x, p.z, { talk: p.id }, p.sit>.5 && p.seat ? p.seat.top+.62 : 1.45);
    // Rosa, behind the bar of the room (idle/customers.js): she is one of its people, not of these.
    const rosa = !film && customers.baristaAt?.();
    if (rosa) see(rosa.x, rosa.z, { talk: 'rosa' });
    for (const m of mess) if (m.node.visible) {
      if (m.points) for (const p of m.points) see(p.x,p.z,{tidy:m.name},p.y);
      else see(m.mid.x,m.mid.z,{tidy:m.name},m.mid.y);
    }
    for (const d of dirt.near()) see(d.x, d.z, { dirt: d }, d.y);
    if (win.at && !win.open && win.leaves.length) see(win.at.x, win.at.z, { window: true });
    if (fuses.at && power !== null) see(fuses.at.x, fuses.at.z, { board: !power ? fuses.step : fuses.lid ? 3 : 4 });
    return best;
  }

  return {
    update(dt, { body = null, tidy = [], dirt: soiled = [], rival = '', open = true, onAd = null, sea = 1, window: opened = false, regulars = false, back: who = { beto: true, tomas: true }, robots = 0, crews = 0, file = null, news = false, hooked = 0, orders = [], power: light = true, shut = false, hour = null, night = 0, grower = false } = {}) {
      dt = Math.min(dt, 0.1);
      // The night shift: `night` is how much of the light of the rooms is put out (config.js › NIGHT.dark).
      comes.night = open && night > 0; comes.grower = open && grower;
      shadeTo = comes.night ? night : 0;
      shade += (shadeTo - shade) * Math.min(1, dt * 2);
      roomWas = [open && regulars, tidy.length];
      setPower((!open || light) && !lightsOut, power === null);     // free play: the light is on
      // The hour outdoors (fx/hours.js): the sky, the street and what the glass lets into the room.
      if (k.hours) {
        dusk = k.hours.night;
        k.hours.set(open ? hour : null, { power: glow > 0.5, rooms: roomLight() });
        k.hours.update(dt);
      }
      customers.hush(open && shut, 'shut');         // nobody comes in before the café opens
      runBoard(dt);
      if (sheet?.visible && shore.there()) sheet.visible = false;
      for (let i = timers.length - 1; i >= 0; i -= 1) if ((timers[i].left -= dt) <= 0) timers.splice(i, 1)[0].done();
      setTidy(open ? tidy : mess.map((m) => m.name), dt);     // free play: a clean room
      dirt.show(open ? soiled : [], dt);
      tv.rival = rival; tv.onAd = onAd; tv.news = open && (news || tv.forced);
      drawBoard(open && back.beto ? file : null);
      customers.hooked?.(open ? hooked : 0);
      drawOrders(open ? orders : [], dt);
      if (model) runBack(open ? who : { beto: true, tomas: true }, open ? robots : 0);      // free play: everybody is there
      if (model && !film) runRegulars(dt, open && regulars, tidy.length);
      if (model) runHaul(dt, open ? crews : 0);
      if (model) runCast(dt);
      if (model && body) runSelf(dt, body);
      runTv(dt);
      if (opened && !win.open && !film) setWindow(true, true);       // opened on another day
      runWindow(dt);
      shore.update(dt, open ? sea : 0.5, rival);
      if (k.coast) k.coast.dirty = open ? sea : 0.5;
      film?.run?.(dt);
    },
    filming: () => Boolean(film),
    play, photo, ahead, mend, blocks, runSwing, clutter: () => clutter,
    // For the tests.
    board: () => ({ there: Boolean(fuses.at), step: fuses.step, lid: fuses.lid, open: fuses.open, power, glow, x: fuses.at?.x, z: fuses.at?.z }),
    swing: () => ({ a: half.a, z: half.z, x: (half.x0 + half.x1) / 2, there: half.leaves.length }),
    // For the tests.
    cast: () => [...people.values()].map((p) => ({ id: p.id, x: p.x, z: p.z, state: p.state })),
    self: () => (self ? { who: selfIs, shown: self.holder.visible, x: self.x, z: self.z, lift: self.lift, yaw: self.yaw, sit: self.sit, head: self.j.head.visible } : null),
    shade: () => shade,           // how much of the light of the rooms the night shift has put out
    mess: () => mess.map((m) => ({ name: m.name, x: m.mid.x, y: m.mid.y, z: m.mid.z, there: m.node.visible })),
    life: () => life,
    dirt: () => dirt.near(),
    skip: () => { if (film?.skip) { hush(); film.skip(); } },
    tv: () => ({ ad: tv.ad, show: tv.show, screen: Boolean(screen) }),
    airAd: () => { tv.show = TV.after - 1; tv.since = TV.each; },
    loaded: () => Boolean(model),
    window: () => ({ open: win.open, u: win.u, there: win.leaves.length, x: win.at?.x, z: win.at?.z }),
    shore: () => ({ there: shore.there(), x: shore.tower.x, y: shore.tower.y, z: shore.tower.z }),
  };
}
