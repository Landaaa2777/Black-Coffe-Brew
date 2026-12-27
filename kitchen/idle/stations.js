/* ==========================================================================
   BLACK COFFEE BREW · STATIONS IN THE KITCHEN
   The first station of a method stands in the kitchen: a copy of the method's own
   tools, its vessel filling once per cycle, with the number owned on a small card in
   front of it. All fifteen stand on two shelves on the wall behind the island: the left
   end of the counter, where the first four stood, now holds the filter machine's kit. Scenery only: nothing here earns coins (economy.js does)
   or can be picked up.

   Each copy is merged into one mesh per material, so a station costs a handful of
   draw calls instead of the 94 of the espresso machine's parts.
   ========================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildKit } from '../fx/kit.js';
import { box, shade } from '../fx/wares.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
const MIN_CYCLE = 1.2;        // s: faster cycles are drawn at this pace, or they flicker
const COFFEE = 0x2a1409;
const PUFFS = 24;             // puffs of steam in the air at once, over all the stations
const PUFF = { life: 1.7, rise: 0.16, from: 0.05, to: 0.15, opacity: 0.3 };   // s, m/s, m, m

// The counter methods' stations: which nodes each copies, how far it is turned (it faces
// the room from the shelf), how far from the wall it stands, and where its coffee collects:
// the node that holds it, with the column's radius, base height and full height in metres.
// `card` is where its count card stands, [right, front] of the station's middle.
const PLACES = {
  espresso: { nodes: ['Espresso'], z: 2.08, yaw: Math.PI, card: [0, 0.2], fill: { in: 'Cup', r: 0.027, y: 0.018, h: 0.034 } },
  pourover: { nodes: ['Scale'], yaw: Math.PI, card: [0.12, 0.1], fill: { in: 'V60_Server', r: 0.038, y: 0.008, h: 0.045 } },
  frenchpress: { nodes: ['FrenchPress'], yaw: Math.PI, card: [0.1, 0.06], fill: { in: 'FrenchPress', r: 0.041, y: 0.02, h: 0.11 } },
  moka: { nodes: ['MokaPot'], yaw: Math.PI, card: [0.1, 0.06], fill: null },
};
// Where they stand, seen from the island (+x is on the player's left there): the lower row on the
// counter that divides the kitchen from the room (models/cafe.glb), the upper one on a board
// that hangs over it from the beam, above the eyes: the room is seen between the two.
const SHELF = { z: 2.12, depth: 0.31, from: -2.36, to: 1.0, thick: 0.03, heights: [1.09, 1.93], beam: 2.37 };
// Unlock order reads left to right, the lower shelf first. The tall kits stand above.
const ROWS = [
  { ids: ['espresso', 'pourover', 'frenchpress', 'moka', 'electric', 'switch', 'cowboy', 'turkish'], x: 0.78, gap: 0.42 },
  { ids: ['nel', 'percolator', 'phin', 'siphon', 'napoletana', 'cold', 'kyoto'], x: 0.72, gap: 0.48 },
];
// Parts of a kit that are out while it works (the rest start hidden: spoons, flames, strainers).
const OUT = { percolator: ['upper', 'cap'], napoletana: ['upper', 'cap'], siphon: ['upper'], phin: ['upper', 'cap'],
  cold: ['cap'], electric: ['paper'], switch: ['paper'], nel: ['paper'], kyoto: ['paper'] };
// Liquids, grounds and effects are drawn by their own controllers: never copied.
const SKIP = /(_Coffee|_Water|_Slurry|_Grounds|_HopperBeans)$|^(Granular|FX_)/;

export function createStations(k, M) {
  const group = new THREE.Group();
  group.name = 'Cafe_Stations';
  k.scene.add(group);
  const made = new Map();

  // The visible meshes under `root`, in world space, joined by material and layer.
  function copy(root) {
    const sets = new Map();
    (function visit(o) {
      if (!o.visible || SKIP.test(o.name)) return;
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material)) {
        const key = `${o.material.uuid}:${o.layers.mask}`;
        if (!sets.has(key)) sets.set(key, { like: o, parts: [] });
        sets.get(key).parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
      }
      o.children.forEach(visit);
    })(root);
    const out = [];
    for (const { like, parts } of sets.values()) {
      // Only what every part has can be merged; mixed indexed and plain parts are unrolled.
      const shared = Object.keys(parts[0].attributes).filter((a) => parts.every((g) => g.attributes[a]));
      const indexed = parts.every((g) => g.index);
      const ready = parts.map((g) => {
        const flat = !indexed && g.index ? g.toNonIndexed() : g;
        for (const a of Object.keys(flat.attributes)) if (!shared.includes(a)) flat.deleteAttribute(a);
        flat.morphAttributes = {};
        return flat;
      });
      const merged = ready.length > 1 ? mergeGeometries(ready) : ready[0];
      for (const g of merged ? [merged] : ready) {
        const mesh = new THREE.Mesh(g, like.material);
        mesh.layers.mask = like.layers.mask;
        mesh.renderOrder = like.renderOrder;
        mesh.castShadow = like.castShadow; mesh.receiveShadow = like.receiveShadow;
        mesh.raycast = () => {};          // scenery: the crosshair looks past it
        out.push(mesh);
      }
    }
    return out;
  }

  // "×12" on a paper card that stands on the counter, leaning back a little.
  function tag() {
    const canvas = document.createElement('canvas');
    canvas.width = 192; canvas.height = 112;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.049).translate(0, 0.0245, 0),
      new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide }));
    card.rotation.set(-0.3, 0.25, 0, 'YXZ');
    card.layers.set(DYNAMIC_LAYER);
    card.raycast = () => {};
    let shown = null;
    function write(n) {
      if (n === shown) return;
      shown = n;
      const c = canvas.getContext('2d');
      c.fillStyle = '#F3EADB'; c.fillRect(0, 0, 192, 112);
      c.fillStyle = '#A9792A'; c.fillRect(0, 0, 192, 12);
      c.fillStyle = '#2A1A10';
      c.font = '700 68px Inter, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('×' + n, 96, 66);
      map.needsUpdate = true;
    }
    return { card, write };
  }

  function build(id, x, y) {
    const place = { z: SHELF.z, ...PLACES[id], x, y };
    const roots = place.nodes.map((n) => k.nodes[n]).filter(Boolean);
    if (!roots.length) return null;
    k.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const r of roots) box.expandByObject(r);
    const centre = box.getCenter(new THREE.Vector3());
    const body = new THREE.Group();
    for (const r of roots) body.add(...copy(r));

    // The coffee stands where the real vessel stands in the original.
    let coffee = null;
    const vessel = place.fill && k.nodes[place.fill.in];
    if (vessel) {
      const { r, y, h } = place.fill;
      const vb = new THREE.Box3();
      const inner = k.nodes[{ Cup: 'Cup_Coffee', V60_Server: 'Server_Coffee', FrenchPress: 'FrenchPress_Coffee' }[place.fill.in]];
      vb.setFromObject(inner ?? vessel);
      const c = vb.getCenter(new THREE.Vector3());
      const base = new THREE.Box3().setFromObject(vessel).min.y + y;
      coffee = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, 1, 28).translate(0, 0.5, 0),
        new THREE.MeshStandardMaterial({ color: COFFEE, roughness: 0.18 }));
      coffee.position.set(c.x, base, c.z);
      coffee.userData.full = h;
      coffee.layers.set(DYNAMIC_LAYER);
      coffee.raycast = () => {};
      body.add(coffee);
    }
    // Stand the copy on its spot: centre it on the origin, then place and turn the holder.
    body.position.set(-centre.x, -box.min.y, -centre.z);
    return stand(id, body, coffee, place);
  }

  // Puts a copy on its spot with its count card.
  function stand(id, body, coffee, place) {
    const holder = new THREE.Group();
    holder.name = 'Station_' + id;
    holder.position.set(place.x, place.y, place.z);
    holder.rotation.y = place.yaw;
    const label = tag();
    label.card.position.set(place.card[0], 0.001, place.card[1]);
    holder.add(body, label.card);
    group.add(holder);
    return { holder, coffee, label, t: 0 };
  }

  // An island method's station: its kit, built for the shelf. The cups are glass here, so the
  // coffee shows; on the island they are enamel.
  function buildShelved(id, x, y) {
    const root = new THREE.Group();
    const kit = buildKit(root, id, { ...M, enamel: M.glass });
    for (const part of OUT[id] ?? []) if (kit[part]) kit[part].visible = true;
    if (id === 'napoletana') { kit.pot.rotation.z = Math.PI; kit.pot.position.y = 0.296; }      // turned over, serving
    root.updateMatrixWorld(true);
    const body = new THREE.Group();
    body.add(...copy(root));
    // Where the coffee collects: the cup or server, or the vessel itself (cold brew, siphon).
    const at = kit.output ?? kit.tank;
    const r = kit.output ? kit.outRadius : kit.radius, h = (kit.output ? kit.outHeight : kit.height) * 0.92;
    const stove = kit.cup ? (v) => r * (0.88 + 0.2 * v / h) : null;        // the cups widen upwards
    const wall = (kit.output ? kit.outProfile : kit.profile) ?? stove ?? (() => r);
    const side = Array.from({ length: 13 }, (_, n) => new THREE.Vector2(1, n / 12));
    const coffee = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...side, new THREE.Vector2(0, 1)], 28),
      new THREE.MeshStandardMaterial({ color: COFFEE, roughness: 0.18 }));
    at.getWorldPosition(coffee.position);
    coffee.userData.full = h;
    // The vessel's wall is curved: each level gets the radius of its own height.
    const points = coffee.geometry.attributes.position, rest = points.clone();
    coffee.userData.shape = (height) => {
      for (let n = 0; n < points.count; n++) {
        const radius = Math.max(0.0005, wall(height * rest.getY(n)) * 0.97);
        points.setX(n, rest.getX(n) * radius); points.setZ(n, rest.getZ(n) * radius);
      }
      points.needsUpdate = true;
    };
    coffee.userData.shape(h);
    coffee.geometry.computeVertexNormals();
    coffee.geometry.computeBoundingSphere();
    coffee.layers.set(DYNAMIC_LAYER);
    coffee.raycast = () => {};
    body.add(coffee);
    return stand(id, body, coffee, { x, y, z: SHELF.z, yaw: Math.PI, card: kit.cup ? [-0.06, 0.118] : [0.13, 0.1] });
  }

  // The hanging board and its rods. It hangs from the start: empty places are goals.
  function buildShelves() {
    const shelves = new THREE.Group();
    const length = SHELF.to - SHELF.from, middle = (SHELF.to + SHELF.from) / 2;
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a2114, roughness: 0.55, name: 'Station shelf' });
    const y = SHELF.heights[1];
    box(shelves, wood, length, SHELF.thick, SHELF.depth, middle, y - SHELF.thick / 2, SHELF.z, 0.004);
    for (const at of [0.03, 0.34, 0.66, 0.97]) {
      const x = SHELF.from + length * at;
      for (const z of [SHELF.z - SHELF.depth / 2 + 0.02, SHELF.z + SHELF.depth / 2 - 0.02]) box(shelves, M.brass, 0.012, SHELF.beam - y, 0.012, x, (SHELF.beam + y) / 2, z);
    }
    shelves.traverse((o) => { o.raycast = () => {}; });
    shelves.updateMatrixWorld(true);
    group.add(...copy(shelves));
  }

  // Steam: a puff over a station each time its cup is full. Soft round sprites, shared.
  const mist = document.createElement('canvas');
  mist.width = mist.height = 64;
  {
    const c = mist.getContext('2d'), fade = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, 'rgba(255,255,255,0.9)'); fade.addColorStop(0.45, 'rgba(255,255,255,0.35)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fade; c.fillRect(0, 0, 64, 64);
  }
  const mistMap = new THREE.CanvasTexture(mist);
  const puffs = Array.from({ length: PUFFS }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, transparent: true, opacity: 0, depthWrite: false }));
    sprite.layers.set(DYNAMIC_LAYER);
    sprite.raycast = () => {};
    sprite.visible = false;
    group.add(sprite);
    return { sprite, life: 0, drift: 0 };
  });
  let puffAt = 0, puffed = 0;
  const steamFrom = new THREE.Vector3();
  function puff(s) {
    if (s.coffee) { s.coffee.getWorldPosition(steamFrom); steamFrom.y += s.coffee.userData.full; }
    else { s.holder.getWorldPosition(steamFrom); steamFrom.y += 0.2; }
    for (let n = 0; n < 2; n++) {
      const p = puffs[puffAt++ % PUFFS];
      p.life = PUFF.life * (1 - n * 0.25);
      p.drift = (Math.random() - 0.5) * 0.04;
      p.sprite.position.copy(steamFrom);
      p.sprite.position.x += (Math.random() - 0.5) * 0.02;
      p.sprite.visible = true;
    }
    puffed++;
  }
  function movePuffs(dt) {
    for (const p of puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const age = 1 - Math.max(0, p.life) / PUFF.life;
      p.sprite.position.y += PUFF.rise * dt;
      p.sprite.position.x += p.drift * dt;
      p.sprite.scale.setScalar(PUFF.from + (PUFF.to - PUFF.from) * age);
      p.sprite.material.opacity = PUFF.opacity * Math.sin(Math.PI * Math.min(1, age * 1.05)) ** 0.7;
      if (p.life <= 0) p.sprite.visible = false;
    }
  }

  return {
    // Copy a method's tools while they are clean and in their places (before any brew).
    prepare() {
      const keep = (id, s) => { if (s) { s.holder.visible = false; made.set(id, s); } };
      buildShelves();
      ROWS.forEach((row, n) => row.ids.forEach((id, i) => {
        const x = row.x - i * row.gap, y = SHELF.heights[n];
        keep(id, PLACES[id] ? build(id, x, y) : buildShelved(id, x, y));
      }));
    },
    // `list`: { id, n, cycle } per method with stations in play; cycle in seconds.
    update(dt, list) {
      for (const { id, n, cycle } of list) {
        const s = made.get(id);
        if (!s) continue;
        s.holder.visible = n > 0;
        if (!n) continue;
        s.label.write(n);
        const before = s.t;
        s.t = (s.t + dt / Math.max(MIN_CYCLE, cycle)) % 1;
        // Full at 0.85 of the cycle: that is when it steams.
        if (before < 0.85 && s.t >= 0.85) puff(s);
        // Fills for most of the cycle, then is served: empty at the start of the next.
        if (s.coffee) {
          s.coffee.scale.y = s.coffee.userData.full * Math.max(0.02, Math.min(1, s.t / 0.85));
          s.coffee.userData.shape?.(s.coffee.scale.y);
        }
      }
      movePuffs(dt);
    },
    puffed: () => puffed,
    shown: () => [...made].filter(([, s]) => s.holder.visible).map(([id]) => id),
    meshes: () => { let n = 0; group.traverse((o) => { if (o.isMesh) n++; }); return n; },
  };
}
