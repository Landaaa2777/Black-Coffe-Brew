/* ==========================================================================
   BLACK COFFEE BREW · THE RIVAL'S PLANT ON THE CLIFF
   Along the cliff from the café, on a headland of its own (tools/blender/
   vista_build.py › head): the plant where the rival roasts and packs, too big
   to miss. Its outfall runs down the cliff and over the coast road, and stains
   the water; the stain is as wide as the rival's share of the market: the player
   sees from the terrace, and from the window of the room, how the fight goes.

   createShore(k) → { update(dt, power, name), tower, there() }
     power   0 to 1: the rival's share of the market. 0 once it is bought: the
             plant stands still, no smoke, clear water.
     name    the rival's name: its capitals are the sign on the tower.
     tower   where the camera looks to see it (a Vector3).
   Built here, of a few boxes and painted canvases: it is three hundred metres away.
   It shows once the far view is in (render.js › loadLater).
   ========================================================================== */
import * as THREE from 'three';
import { WIDE } from '../fx/coast.js';      // how much wider the sand is than the pipes were drawn for

const AT = { x: 250, z: 138 };           // the middle of its yard, on the headland
const SEA = -62;                         // the height of the water in models/vista.glb
const YARD = -5.9;                       // what the plant is measured from: its yard is 6 m above this, just over the grass
const RIVAL = '#f4f6f8';                 // the rival's white

function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;                    // seen from far and from the side: without it the windows run together
  return map;
}
const dice = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
// The tower's front: `cols` bays by `rows` floors of dark glass, a pane and the band that hides the
// floor in each, the sky in every pane, a blind here and there, and a few offices lit, cold. PANE
// pixels a bay: one picture a face, so no window is cut and no two faces are alike.
const PANE = 48;
const curtain = (cols, rows, seed, lit = 0.07) => canvas(cols * PANE, rows * PANE, (g, w, h) => {
  const rand = dice(seed);
  g.fillStyle = '#0b0f13'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
    const x = c * PANE, y = r * PANE, on = rand() < lit, v = rand();
    const sky = g.createLinearGradient(0, y + 3, 0, y + 34);
    if (on) { sky.addColorStop(0, '#d9efe2'); sky.addColorStop(1, '#7fa596'); }
    else { sky.addColorStop(0, `rgb(${44 + v * 30 | 0},${60 + v * 34 | 0},${74 + v * 36 | 0})`); sky.addColorStop(1, `rgb(${13 + v * 9 | 0},${19 + v * 11 | 0},${26 + v * 13 | 0})`); }
    g.fillStyle = sky; g.fillRect(x + 2, y + 3, PANE - 4, 31);
    if (rand() < 0.22) { g.fillStyle = on ? 'rgba(240,244,236,0.6)' : 'rgba(140,150,156,0.3)'; g.fillRect(x + 2, y + 3, PANE - 4, 5 + rand() * 19); }
    g.fillStyle = `rgb(${17 + v * 7 | 0},${23 + v * 8 | 0},${29 + v * 9 | 0})`; g.fillRect(x + 2, y + 36, PANE - 4, 10);
  }
  // Where the rain has run down it.
  for (let i = 0; i < cols * 3; i += 1) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(rand() * w, 0, 1 + rand() * 2, h * (0.25 + rand() * 0.75)); }
});
// A hall of the plant: ribbed sheet, a long strip of windows under the eaves, doors for the lorries.
const shed = (seed) => canvas(1024, 256, (g, w, h) => {
  const rand = dice(seed);
  for (let x = 0; x < w; x += 4) { const v = 62 + ((x / 4) % 2) * 9 + rand() * 5; g.fillStyle = `rgb(${v | 0},${v + 6 | 0},${v + 11 | 0})`; g.fillRect(x, 0, 4, h); }
  g.fillStyle = '#20262c'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 14, w, 14);
  for (let x = 12; x < w - 12; x += 26) { g.fillStyle = rand() < 0.2 ? '#cfe6da' : '#141b21'; g.fillRect(x, 34, 22, 30); }
  for (let x = 70; x < w - 120; x += 210) { g.fillStyle = '#2b3138'; g.fillRect(x, 130, 96, 112); g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = 136; y < 240; y += 9) g.fillRect(x + 4, y, 88, 2); }
  for (let i = 0; i < 70; i += 1) { g.fillStyle = 'rgba(30,22,14,0.16)'; g.fillRect(rand() * w, 64 + rand() * 30, 2 + rand() * 4, 40 + rand() * 150); }
});
// A soft round blot, for the stain and the smoke.
const blot = (inner, outer) => canvas(128, 128, (g) => {
  const f = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  f.addColorStop(0, inner); f.addColorStop(0.55, outer); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
});

export function createShore(k) {
  const scene = k.scene;
  const root = new THREE.Group();
  root.name = 'Shore_Plant';
  root.visible = false;
  scene.add(root);
  const flat = (opts) => new THREE.MeshBasicMaterial({ fog: true, ...opts });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(AT.x + x, YARD + y, AT.z + z);
    m.userData.cafe = true; m.userData.backdrop = true;
    m.raycast = () => {};
    root.add(m);
    return m;
  };
  const concrete = flat({ color: '#8d8a84' }), steel = flat({ color: '#5a6066' }), dark = flat({ color: '#2c3136' });
  const hall = flat({ map: shed(7) });
  // Ten bays by forty floors on each face; two pictures, turn about, and the dark cap for top and foot.
  const BAYS = 10, FLOORS = 40, TOWER = { x: 52, y: 81, z: 22, wide: 30, tall: 150 };
  const frontA = flat({ map: curtain(BAYS, FLOORS, 21) }), frontB = flat({ map: curtain(BAYS, FLOORS, 22) });
  // The yard and the road in from the street.
  add(new THREE.BoxGeometry(150, 8, 104), concrete, 0, 2, 0);
  add(new THREE.BoxGeometry(12, 0.6, 58), dark, -20, 5.72, -80);
  // The halls, the tanks, the tower with the rival's sign, the two stacks.
  add(new THREE.BoxGeometry(96, 26, 46), hall, -18, 19, 18);
  add(new THREE.BoxGeometry(50, 18, 34), hall, 48, 15, -30);
  for (let i = 0; i < 3; i += 1) add(new THREE.CylinderGeometry(9, 9, 22, 20), steel, -62 + i * 22, 17, -36);
  add(new THREE.BoxGeometry(TOWER.wide, TOWER.tall, TOWER.wide), [frontA, frontB, dark, dark, frontB, frontA], TOWER.x, TOWER.y, TOWER.z);
  add(new THREE.BoxGeometry(32, 3, 32), dark, 52, 157.5, 22);
  // Nobody is seen in it, and it is never quite still: offices where the light stutters, on the two
  // faces the café sees, and red lamps on the roof that come and go together.
  const bay = TOWER.wide / BAYS, storey = TOWER.tall / FLOORS, foot = TOWER.y - TOWER.tall / 2, far = TOWER.wide / 2 + 0.08;
  const cold = flat({ color: '#d6f2e4', toneMapped: false }), paneGeo = new THREE.PlaneGeometry(bay * (PANE - 4) / PANE, storey * 31 / PANE);
  const stutter = [], pick = dice(1313);
  for (let i = 0; i < 16; i += 1) {
    const c = Math.floor(pick() * BAYS), r = 4 + Math.floor(pick() * (FLOORS - 6)), west = i % 2 === 0, along = -TOWER.wide / 2 + bay * (c + 0.5);
    const p = add(paneGeo, cold, TOWER.x + (west ? -far : along), foot + storey * (r + 1 - 18.5 / PANE), TOWER.z + (west ? along : -far));
    p.rotation.y = west ? -Math.PI / 2 : Math.PI;
    stutter.push({ mesh: p, on: false, left: pick() * 6 });
  }
  const red = flat({ color: '#ff2a1a', toneMapped: false }), glowMat = new THREE.SpriteMaterial({ map: blot('rgba(255,40,24,0.9)', 'rgba(255,30,20,0.25)'), transparent: true, depthWrite: false, toneMapped: false, fog: true });
  const beacons = [];
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lamp = add(new THREE.BoxGeometry(0.9, 1.4, 0.9), red, TOWER.x + u * 15, 159.7, TOWER.z + v * 15);
    const halo = new THREE.Sprite(glowMat);
    halo.userData.cafe = true; halo.userData.backdrop = true; halo.raycast = () => {};
    halo.position.copy(lamp.position); halo.scale.setScalar(13);
    root.add(halo);
    beacons.push(lamp, halo);
  }
  // The sign at the top: the capitals of the rival's name.
  const signMap = canvas(256, 128, () => {});
  const sign = flat({ map: signMap, toneMapped: false });
  let signed = null;
  function paintSign(name) {
    signed = name;
    const g = signMap.image.getContext('2d');
    g.fillStyle = '#10151a'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = RIVAL; g.font = '800 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText((name.match(/[A-Z]/g) ?? []).slice(0, 2).join(''), 128, 70);
    signMap.needsUpdate = true;
  }
  for (const [x, z, turn] of [[52, 37.2, 0], [36.8, 22, -Math.PI / 2], [67.2, 22, Math.PI / 2], [52, 6.8, Math.PI]]) {
    const s = add(new THREE.PlaneGeometry(26, 13), sign, x, 146, z);
    s.rotation.y = turn;
  }
  const bands = flat({ map: canvas(16, 128, (g, w, h) => { for (let i = 0; i < 8; i += 1) { g.fillStyle = i % 2 ? '#e9e4dc' : '#a53a2a'; g.fillRect(0, i * h / 8, w, h / 8); } }) });
  const stacks = [[-48, 30], [-24, 34]];
  for (const [x, z] of stacks) add(new THREE.CylinderGeometry(3.2, 4.6, 104, 16), bands, x, 58, z);
  // The outfall: two pipes over the edge, and what pours from them.
  const pour = flat({ color: '#5b4a2c', transparent: true, opacity: 0.9 });
  const falls = [];
  // Each pipe leaves the yard, goes down the face of the cliff, and on stilts over the coast road
  // and the sand, out to the water.
  const down = { run: 42, drop: 56.5 }, len = Math.hypot(down.run, down.drop);
  for (const x of [-30, -8]) {
    const out = add(new THREE.CylinderGeometry(1.6, 1.6, 24, 12), dark, x, 7.4, 62);
    out.rotation.x = Math.PI / 2;
    const face = add(new THREE.CylinderGeometry(1.6, 1.6, len + 2, 12), dark, x, 7.4 - down.drop / 2, 74 + down.run / 2);
    face.rotation.x = Math.atan2(down.run, -down.drop);
    const over = add(new THREE.CylinderGeometry(1.6, 1.6, 72 + WIDE, 12), dark, x, 7.4 - down.drop, 151 + WIDE / 2);
    over.rotation.x = Math.PI / 2;
    for (let z = 128; z <= 172 + WIDE; z += 22) add(new THREE.BoxGeometry(1.4, 6, 1.4), steel, x, 7.4 - down.drop - 3.6, z);
    falls.push(add(new THREE.BoxGeometry(2.6, 7.4, 1.6), pour, x, SEA - YARD + 3.4, 187.6 + WIDE));
  }
  // The stain on the water: one blot at the pipes and a long one drifting off with the current.
  const stainMat = flat({ map: blot('rgba(58,44,22,0.95)', 'rgba(74,66,34,0.6)'), transparent: true, depthWrite: false, opacity: 0.8 });
  const stains = [];
  // (It drifts towards the café: that is the side it is seen from.)
  for (const [x, z, w, d] of [[-19, 205, 0.8, 0.8], [-90, 262, 1.8, 1.1], [-215, 318, 2.6, 1.3]]) {
    const s = add(new THREE.PlaneGeometry(120, 120), stainMat, x, SEA - YARD + 0.35 + stains.length * 0.05, z + WIDE);
    s.rotation.x = -Math.PI / 2;
    s.userData.size = [w, d];
    s.renderOrder = 2;
    stains.push(s);
  }
  // The smoke of the stacks: puffs that rise, widen and thin out, over and over.
  const smokeMat = new THREE.SpriteMaterial({ map: blot('rgba(70,66,62,0.9)', 'rgba(96,92,88,0.45)'), transparent: true, depthWrite: false, fog: true });
  const puffs = [];
  for (let i = 0; i < 14; i += 1) {
    const sp = new THREE.Sprite(smokeMat.clone());
    sp.userData.cafe = true; sp.userData.backdrop = true; sp.raycast = () => {};
    sp.userData.t = i / 14; sp.userData.stack = stacks[i % 2];
    root.add(sp);
    puffs.push(sp);
  }

  const tower = new THREE.Vector3(AT.x + 52, YARD + 110, AT.z + 22);
  let time = 0, shown = -1, there = false;
  return {
    tower,
    // Where the outfall pours into the sea.
    outfall: new THREE.Vector3(AT.x - 19, SEA, AT.z + 188 + WIDE),
    there: () => there,
    update(dt, power = 1, name = '') {
      // Nothing to stand in before the sea is there.
      if (!there) { there = Boolean(scene.getObjectByName('Vista_Sea')?.visible); root.visible = there; if (!there) return; }
      time += dt;
      if (name && name !== signed) paintSign(name);
      const p = Math.max(0, Math.min(1, power));
      if (p !== shown) {
        shown = p;
        for (const s of stains) { s.visible = p > 0; s.scale.set(s.userData.size[0] * (0.35 + 1.25 * p), s.userData.size[1] * (0.35 + 1.25 * p), 1); }
        stainMat.opacity = 0.35 + 0.5 * p;
        for (const f of falls) f.visible = p > 0;
      }
      for (const f of falls) f.scale.x = 0.85 + Math.sin(time * 9 + f.position.x) * 0.15;
      // A light that fails: a few quick blinks, then dark for a while, then at it again.
      for (const s of stutter) {
        s.left -= dt;
        if (s.left <= 0) { s.on = !s.on; s.left = s.on ? 0.04 + Math.random() * 0.22 : Math.random() < 0.72 ? 0.03 + Math.random() * 0.2 : 1.5 + Math.random() * 7; }
        s.mesh.visible = s.on;
      }
      const lit = (time % 2.6) < 1.1;
      for (const b of beacons) b.visible = lit;
      for (const sp of puffs) {
        sp.visible = p > 0;
        if (!sp.visible) continue;
        const u = (sp.userData.t + time * 0.045) % 1, [x, z] = sp.userData.stack;
        sp.position.set(AT.x + x - u * u * 120, YARD + 112 + u * 90, AT.z + z - u * 30);
        sp.scale.setScalar(10 + u * (40 + 50 * p));
        sp.material.opacity = (1 - u) * (0.25 + 0.6 * p);
      }
    },
  };
}
