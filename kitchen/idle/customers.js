/* ==========================================================================
   BLACK COFFEE BREW · THE CUSTOMERS
   The people behind the tickets of the rail: three to five of them queue between the
   island and the door. The first one waits for the order in hand, and it shows
   how long they have waited: calm, then tapping a foot, then cross. When the
   order is paid they leave by the door and the next one steps up.

   They are a picture of what cafe.js already counts (the time of the order
   against its par): they pay nothing and change nothing. Nobody bumps into
   them and a click goes through them.
   Model: models/src/customer.sculta → models/customer.glb.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
// Where the queue stands, the first place first, and the door they come in and leave by.
const QUEUE = [[1.1, 1.42], [1.62, 1.5], [1.36, 1.84], [1.86, 1.86], [1.1, 2.0]];   // three at first, up to five with reputation
const DOOR = [1.6, 2.1];
const WALK = 1.3;             // m/s
const MOOD = { tap: 1, cross: 2 };   // the wait, in pars of the order: when the foot starts, when the arms cross
const TOPS = [0x9c4a36, 0x3d5a80, 0x5a7d4f, 0xc9a23f, 0x6b4a7a, 0xd8d2c4, 0x2f3a3a, 0xb5651d];
const SKINS = [0xdba886, 0xc68863, 0x9a6645, 0x6e4630, 0xeec4a4];
const HAIRS = [0x2a1a10, 0x111111, 0x6b4423, 0xa8703a, 0xb8b0a4, 0x7a2e1a];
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

export function createCustomers(k) {
  const group = new THREE.Group();
  group.name = 'Cafe_Customers';
  k.scene.add(group);
  const signs = Object.fromEntries(Object.entries(SIGNS).map(([name, look]) => [name, sign(look)]));

  let model = null;
  let people = [];            // in the order of the queue; those leaving are kept apart
  let leaving = [];
  let born = 0;

  function person() {
    const body = model.clone(true);
    const pick = (list) => list[(born * 7 + Math.floor(Math.random() * list.length)) % list.length];
    const colors = { top: pick(TOPS), skin: pick(SKINS), hair: pick(HAIRS) };
    const own = new Map();
    body.traverse((o) => {
      if (!o.isMesh) return;
      if (!own.has(o.material)) {
        const m = o.material.clone();
        if (colors[m.name] !== undefined) m.color.setHex(colors[m.name]);
        own.set(o.material, m);
      }
      o.material = own.get(o.material);
    });
    body.updateMatrixWorld(true);
    const parts = {};
    for (const name of ['arm_l', 'arm_r', 'leg_l', 'leg_r', 'head']) {
      const node = body.getObjectByName(name);
      if (!node) continue;
      if (name === 'head') { parts.head = node; continue; }
      // Arms and legs swing from their top.
      const size = new THREE.Box3().setFromObject(node);
      const pivot = new THREE.Group();
      pivot.position.set((size.min.x + size.max.x) / 2, size.max.y, (size.min.z + size.max.z) / 2);
      body.add(pivot);
      pivot.attach(node);
      parts[name] = pivot;
    }
    const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: signs.calm, depthWrite: false, transparent: true }));
    bubble.scale.setScalar(0.24);
    bubble.position.set(0, 2.0, 0);
    bubble.layers.set(DYNAMIC_LAYER);
    bubble.raycast = () => {};
    const holder = new THREE.Group();
    holder.add(body, bubble);
    holder.scale.setScalar(0.94 + Math.random() * 0.1);
    holder.position.set(DOOR[0], 0, DOOR[1]);
    group.add(holder);
    born += 1;
    return { holder, body, parts, bubble, x: DOOR[0], z: DOOR[1], step: Math.random() * 6, t: Math.random() * 10, look: 'calm', hop: 0 };
  }

  new GLTFLoader().loadAsync(new URL('models/customer.glb', document.baseURI).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = toCreasedNormals(o.geometry, Math.PI * 40 / 180);
      o.castShadow = true; o.receiveShadow = true;
      o.layers.set(DYNAMIC_LAYER);
      o.raycast = () => {};       // a click goes through them
    });
    model = g.scene;
  }).catch(() => { /* no customers: the rail still says who waits */ });

  // Walks p towards (x, z). Returns true once there.
  function walk(p, x, z, dt) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.02) return true;
    const move = Math.min(d, WALK * dt);
    p.x += dx / d * move; p.z += dz / d * move;
    p.step += dt * 9;
    p.holder.rotation.y = Math.atan2(dx, dz);
    return false;
  }
  function pose(p, dt, moving, mood) {
    const a = p.parts, swing = moving ? Math.sin(p.step) : 0;
    p.t += dt;
    if (a.leg_l) a.leg_l.rotation.x = swing * 0.5;
    if (a.leg_r) a.leg_r.rotation.x = -swing * 0.5;
    let left = -swing * 0.4, right = swing * 0.4, lean = 0, turn = 0;
    if (!moving && mood === 'tap') {
      // A foot taps, a look at the wrist now and then.
      if (a.leg_r) a.leg_r.rotation.x = -Math.max(0, Math.sin(p.t * 9)) * 0.12;
      right = Math.sin(p.t * 0.9) > 0.6 ? -1.1 : 0;
      turn = Math.sin(p.t * 1.3) * 0.25;
    } else if (!moving && mood === 'cross') {
      // Arms across the chest, the head from side to side.
      left = -0.95; right = -0.95; lean = 0.05;
      turn = Math.sin(p.t * 5) * 0.3;
    } else if (!moving) {
      lean = Math.sin(p.t * 0.8) * 0.015;
      turn = Math.sin(p.t * 0.4) * 0.15;
    }
    if (a.arm_l) { a.arm_l.rotation.x = left; a.arm_l.rotation.z = mood === 'cross' && !moving ? 0.55 : 0; }
    if (a.arm_r) { a.arm_r.rotation.x = right; a.arm_r.rotation.z = mood === 'cross' && !moving ? -0.55 : 0; }
    if (a.head) a.head.rotation.y = turn;
    p.body.rotation.x = lean;
    p.hop = Math.max(0, p.hop - dt * 2.5);
    p.holder.position.set(p.x, Math.abs(Math.sin(p.hop * Math.PI * 2)) * 0.07 * Math.min(1, p.hop * 3), p.z);
  }
  function show(p, look) {
    if (p.look === look) return;
    p.look = look;
    p.bubble.material.map = signs[look];
    p.bubble.material.needsUpdate = true;
  }

  return {
    group,
    // wait: how long the order in hand has waited, in pars (cafe.js › mood). open: there are orders (not free play).
    update(dt, wait, open, count = 3) {
      group.visible = open;
      if (!model || !open) return;
      while (people.length < Math.min(QUEUE.length, count)) people.push(person());
      people.forEach((p, at) => {
        const [x, z] = QUEUE[at];
        const there = walk(p, x, z, dt);
        // Standing, they face the island and whoever brews behind it.
        if (there) p.holder.rotation.y = Math.atan2(-0.2 - p.x, -0.6 - p.z);
        const mood = at > 0 ? 'calm' : wait >= MOOD.cross ? 'cross' : wait >= MOOD.tap ? 'tap' : 'calm';
        show(p, mood);
        p.bubble.visible = there && (at === 0 || mood !== 'calm');
        pose(p, dt, !there, mood);
      });
      for (const p of leaving) {
        p.gone = walk(p, DOOR[0], DOOR[1], dt);
        pose(p, dt, true, 'calm');
        if (p.gone) group.remove(p.holder);
      }
      leaving = leaving.filter((p) => !p.gone);
    },
    // The order in hand was paid: its customer goes, glad if the tip was good (share, 0 to 1).
    served(share) {
      const p = people.shift();
      if (!p) return;
      if (share > 0.5) { show(p, 'glad'); p.hop = 1; } else p.bubble.visible = false;
      leaving.push(p);
    },
    // For the tests: who stands where, and how the first one looks.
    list: () => people.map((p) => ({ x: p.x, z: p.z, look: p.look })),
    leaving: () => leaving.length,
    loaded: () => Boolean(model),
  };
}
