// People seen from far, and whatever else there are many of along the coast.
//
//   figure(pose)                       a body of some 170 triangles: stand, wave, walk, sit, chair,
//                                      lie, front, swim, tread, wait, ride, paddle
//   pool(name, shape, material, items) every copy of one thing in one draw
//
// An item is { m } (a matrix) or { path } (path(t, out) → { x, y, z, ry, roll, pitch, scale }, asked
// every frame), with skin, top, low, hair (colours), pace [phase, speed], `stay` (0 to 1: how empty the
// beach has to be before it goes; 0 leaves last) and `rank` (0 to 1: on a light graphics level
// only the low ones are there). People and their parasol share both, so a group comes and goes whole.
import * as THREE from 'three';
import { HAIR, LOW, SHADE, SKIN, Shape, TOP, laidAt, sandDip, vec } from './coast.js';

export const SKINS = [0xc98f68, 0xa9714b, 0x8a5a3c, 0xe0b08c, 0x7d5033, 0xb98055, 0xd9a27c].map((c) => new THREE.Color(c));
export const HAIRS = [0x15100d, 0x0c0c0c, 0x2a1a10, 0x4a2c17, 0x1c120c, 0x6b4526, 0x8d8a86].map((c) => new THREE.Color(c));
export const BRIGHT = [0xe23b2e, 0x1f6fd1, 0xf5c518, 0x18a572, 0xf26a1b, 0xd6337c, 0xffffff, 0x14233f, 0x17b3c1, 0x7b3fa0, 0x111317, 0xff8fa3].map((c) => new THREE.Color(c));

function body(s, { hip, chest, head, legs, arms, shorts = true, wide = 1 }) {
  // Legs: hip, knee, foot. Arms: shoulder, elbow, hand. Each may swing from its joint.
  for (const { at: [a, b, c], swing = [0, 0] } of legs) {
    s.swing = swing;
    s.paint(0xffffff, SKIN).limb(b, c, 0.066, 0.046, 3).limb(a, b, 0.09, 0.066, 3, false);
    if (shorts) s.paint(0xffffff, LOW).limb(a, a.clone().lerp(b, 0.55), 0.11, 0.1, 4, false);
  }
  for (const { at: [a, b, c], swing = [0, 0] } of arms) {
    s.swing = swing;
    s.paint(0xffffff, SKIN).limb(a, b, 0.056, 0.046, 3, false).limb(b, c, 0.046, 0.04, 3);
  }
  s.swing = [0, 0];
  const mid = hip.clone().lerp(chest, 0.5);
  s.paint(0xffffff, LOW).ball(hip, 0.15, { sx: 1.1 * wide, sy: 0.85, sz: 0.8, sides: 5, rings: 3 });
  s.paint(0xffffff, TOP).limb(hip, mid, 0.135 * wide, 0.14 * wide, 5, false).limb(mid, chest, 0.14 * wide, 0.17 * wide, 5);
  const neck = chest.clone().lerp(head, 0.45);
  s.paint(0xffffff, SKIN).limb(chest, neck, 0.065, 0.055, 3, false).ball(head, 0.108, { sy: 1.18, sides: 5, rings: 4 });
  const back = chest.clone().sub(head).normalize();
  s.paint(0xffffff, HAIR).ball(head.clone().addScaledVector(back, -0.022).add(vec(0, 0.006, -0.018)), 0.12, { sy: 1.16, sides: 5, rings: 2, to: 0.56 });
  return s;
}
const pair = (f) => [f(-1), f(1)];

export function figure(pose) {
  const s = new Shape();
  const up = { hip: vec(0, 0.92, 0), chest: vec(0, 1.36, 0), head: vec(0, 1.61, 0.015) };
  const straight = pair((k) => ({ at: [vec(k * 0.095, 0.9, 0), vec(k * 0.105, 0.48, 0.02), vec(k * 0.11, 0.03, 0)] }));
  const hanging = (k) => ({ at: [vec(k * 0.2, 1.36, 0), vec(k * 0.27, 1.08, 0), vec(k * 0.25, 0.84, 0.08)] });
  if (pose === 'stand') return body(s, { ...up, legs: straight, arms: [hanging(-1), { at: [vec(0.2, 1.36, 0), vec(0.38, 1.14, -0.04), vec(0.2, 0.96, 0.05)] }] });
  if (pose === 'wave') return body(s, { ...up, legs: straight, arms: [{ at: [vec(-0.2, 1.36, 0), vec(-0.42, 1.5, 0.05), vec(-0.36, 1.8, 0.08)], swing: [0.3, 1.36] }, { at: [vec(0.2, 1.36, 0), vec(0.44, 1.26, 0.06), vec(0.66, 1.3, 0.1)] }] });
  if (pose === 'walk') {
    return body(s, { ...up, legs: straight.map((l, k) => ({ ...l, swing: [k ? 0.55 : -0.55, 0.9] })),
      arms: pair((k) => ({ at: [vec(k * 0.2, 1.36, 0), vec(k * 0.25, 1.09, -0.02), vec(k * 0.22, 0.9, 0.14)], swing: [k > 0 ? -0.6 : 0.6, 1.36] })) });
  }
  if (pose === 'sit') {
    return body(s, { hip: vec(0, 0.13, 0), chest: vec(0, 0.55, -0.1), head: vec(0, 0.8, -0.08),
      legs: [{ at: [vec(-0.09, 0.13, 0.03), vec(-0.13, 0.43, 0.36), vec(-0.11, 0.03, 0.62)] }, { at: [vec(0.09, 0.13, 0.03), vec(0.13, 0.17, 0.46), vec(0.13, 0.04, 0.88)] }],
      arms: pair((k) => ({ at: [vec(k * 0.2, 0.54, -0.1), vec(k * 0.29, 0.3, -0.22), vec(k * 0.27, 0.03, -0.34)] })) });
  }
  if (pose === 'chair') {
    body(s, { hip: vec(0, 0.36, 0), chest: vec(0, 0.76, -0.22), head: vec(0, 1, -0.24),
      legs: pair((k) => ({ at: [vec(k * 0.09, 0.36, 0.04), vec(k * 0.12, 0.44, 0.44), vec(k * 0.11, 0.03, 0.62)] })),
      arms: pair((k) => ({ at: [vec(k * 0.2, 0.74, -0.2), vec(k * 0.3, 0.5, -0.06), vec(k * 0.27, 0.52, 0.2)] })) });
    // The low beach chair under them: canvas on a pale frame.
    const seat = (y, z) => [vec(-0.27, y, z), vec(0.27, y, z)];
    const [a, b] = seat(0.24, 0.3), [c, d] = seat(0.2, -0.12), [e, f] = seat(0.86, -0.42);
    s.paint(0xffffff, TOP).face([a, b, d, c]).face([c, d, f, e]).face([e, f, d, c]);
    s.paint(0xe8e4da);
    for (const k of [-0.28, 0.28]) s.limb(vec(k, 0.02, 0.28), vec(k, 0.88, -0.43), 0.018, 0.018, 4, false).limb(vec(k, 0.02, -0.3), vec(k, 0.46, 0.26), 0.018, 0.018, 4, false);
    return s;
  }
  if (pose === 'lie' || pose === 'front') {
    const bent = pose === 'lie' ? vec(-0.13, 0.36, 0.42) : vec(-0.11, 0.07, 0.42), foot = pose === 'lie' ? vec(-0.12, 0.04, 0.62) : vec(-0.12, 0.42, 0.55);
    return body(s, { hip: vec(0, 0.13, 0), chest: vec(0, 0.14, -0.45), head: vec(0, 0.17, -0.71),
      legs: [{ at: [vec(-0.09, 0.12, 0.02), bent, foot] }, { at: [vec(0.09, 0.12, 0.02), vec(0.11, 0.08, 0.44), vec(0.13, 0.05, 0.86)] }],
      arms: pose === 'lie' ? pair((k) => ({ at: [vec(k * 0.19, 0.13, -0.45), vec(k * 0.33, 0.07, -0.24), vec(k * 0.3, 0.05, 0.02)] }))
        : pair((k) => ({ at: [vec(k * 0.19, 0.13, -0.45), vec(k * 0.36, 0.06, -0.62), vec(k * 0.14, 0.06, -0.78)] })) });
  }
  // In the water the origin is the surface.
  if (pose === 'swim') {
    s.paint(0xffffff, TOP).limb(vec(0, -0.02, 0), vec(0, -0.08, -0.6), 0.16, 0.12, 7);
    s.paint(0xffffff, SKIN).ball(vec(0, 0.07, 0.24), 0.105, { sides: 7, rings: 4 }).paint(0xffffff, HAIR).ball(vec(0, 0.085, 0.23), 0.114, { sides: 7, rings: 3, to: 0.55 });
    s.paint(0xffffff, SKIN);
    for (const k of [-1, 1]) { s.swing = [1, 0]; s.limb(vec(k * 0.19, 0, 0), vec(k * 0.25, k * 0.34, 0.06), 0.05, 0.042, 5, false).limb(vec(k * 0.25, k * 0.34, 0.06), vec(k * 0.2, k * 0.62, 0), 0.042, 0.034, 5); }
    s.swing = [0, 0];
    return s.paint(0xf4f8f8).ball(vec(0, -0.03, -1.0), 0.2, { sx: 1.1, sy: 0.6, sides: 6, rings: 3, rough: 0.5 });      // the feet throw up some foam
  }
  if (pose === 'tread') {
    s.paint(0xffffff, TOP).limb(vec(0, -0.3, 0), vec(0, -0.02, 0), 0.16, 0.17, 7);
    s.paint(0xffffff, SKIN).ball(vec(0, 0.24, 0.01), 0.105, { sy: 1.18, sides: 7, rings: 5 }).limb(vec(0, -0.02, 0), vec(0, 0.14, 0), 0.06, 0.05, 5, false);
    s.paint(0xffffff, HAIR).ball(vec(0, 0.255, -0.012), 0.115, { sy: 1.16, sides: 7, rings: 3, to: 0.56 });
    s.paint(0xffffff, SKIN);
    for (const k of [-1, 1]) s.limb(vec(k * 0.19, -0.02, 0), vec(k * 0.44, 0.02, 0.16), 0.05, 0.04, 5).limb(vec(k * 0.44, 0.02, 0.16), vec(k * 0.36, -0.06, 0.42), 0.04, 0.034, 5);
    return s;
  }
  // On a board: sitting to wait for a wave, crouched on it, or standing with a paddle.
  const long = pose === 'paddle' ? 3.1 : 2.1;
  const deck = [[-1, 0.1], [-0.6, 0.86], [0, 1], [0.55, 0.8], [0.88, 0.36], [1, 0.04]].map(([z, w]) => [z * long / 2, w * 0.28, 0.05 + 0.1 * Math.max(0, z) ** 3]);
  s.paint(0xffffff, LOW);
  for (let k = 0; k < deck.length - 1; k += 1) {
    const [z0, w0, y0] = deck[k], [z1, w1, y1] = deck[k + 1];
    s.face([vec(-w0, y0, z0), vec(-w1, y1, z1), vec(w1, y1, z1), vec(w0, y0, z0)]);
    for (const e of [-1, 1]) s.face(e > 0 ? [vec(w0, y0, z0), vec(w1, y1, z1), vec(w1 * 0.8, y1 - 0.07, z1), vec(w0 * 0.8, y0 - 0.07, z0)] : [vec(-w1, y1, z1), vec(-w0, y0, z0), vec(-w0 * 0.8, y0 - 0.07, z0), vec(-w1 * 0.8, y1 - 0.07, z1)], 0.8);
  }
  if (pose === 'wait') {
    return body(s, { hip: vec(0, 0.17, -0.25), chest: vec(0, 0.6, -0.2), head: vec(0, 0.85, -0.17),
      legs: pair((k) => ({ at: [vec(k * 0.1, 0.16, -0.22), vec(k * 0.3, 0.1, 0.1), vec(k * 0.32, -0.3, 0.12)] })),
      arms: pair((k) => ({ at: [vec(k * 0.2, 0.58, -0.2), vec(k * 0.27, 0.34, -0.06), vec(k * 0.13, 0.17, 0.14)] })) });
  }
  if (pose === 'ride') {
    return body(s, { hip: vec(0.08, 0.6, -0.1), chest: vec(0.02, 0.92, 0.16), head: vec(0.02, 1.13, 0.27),
      legs: [{ at: [vec(-0.02, 0.58, -0.02), vec(-0.12, 0.42, 0.32), vec(-0.02, 0.08, 0.38)] }, { at: [vec(0.12, 0.58, -0.16), vec(0.24, 0.36, -0.36), vec(0.04, 0.08, -0.5)] }],
      arms: [{ at: [vec(-0.14, 0.92, 0.2), vec(-0.42, 0.98, 0.34), vec(-0.68, 1.06, 0.44)] }, { at: [vec(0.2, 0.92, 0.1), vec(0.46, 1, -0.06), vec(0.7, 1.12, -0.16)] }] });
  }
  s.place(new THREE.Matrix4().makeTranslation(0, 0.05, 0));
  body(s, { ...up, legs: pair((k) => ({ at: [vec(k * 0.1, 0.9, 0), vec(k * 0.15, 0.5, 0.08), vec(k * 0.17, 0.03, 0)] })),
    arms: [{ at: [vec(-0.2, 1.36, 0), vec(-0.05, 1.2, 0.26), vec(0.24, 1.3, 0.3)] }, { at: [vec(0.2, 1.36, 0), vec(0.36, 1.08, 0.12), vec(0.38, 0.84, 0.3)] }] });
  s.paint(0x23272b).limb(vec(0.2, 1.42, 0.3), vec(0.47, 0.1, 0.32), 0.018, 0.018, 4, false).box(0.5, -0.06, 0.32, 0.06, 0.4, 0.2);
  return s.place();
}

/* ---- One draw for all the copies ------------------------------------------ */
let discs = null;
// Two soft shadows in one picture: left, somebody standing (from the feet up); right, a parasol.
function shadeMap() {
  if (discs) return discs;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d'), px = g.createImageData(128, 64), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 128; x += 1) {
    const v = 1 - (y + 0.5) / 64, u = ((x % 64) + 0.5) / 32 - 1;
    const edge = 0.10 + 0.5 * v;
    const a = x < 64 ? (1 - smooth(0.42 - edge * 0.2, 0.5 + edge * 0.7, Math.abs(u))) * smooth(0, 0.05, v) * (1 - smooth(0.55, 1, v)) : 1 - smooth(0.72, 1, Math.hypot(u, v * 2 - 1));
    px.data[(y * 128 + x) * 4 + 3] = 255 * a;
  }
  g.putImageData(px, 0, 0);
  discs = new THREE.CanvasTexture(c);
  return discs;
}
let shadeMat = null;
const shadeGeo = {};
function shadeOf(kind) {
  shadeMat ??= new THREE.MeshBasicMaterial({ name: 'CoastShade', map: shadeMap(), color: 0x0b0d14, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -5 });
  if (!shadeGeo[kind]) {
    const u0 = kind === 'disc' ? 0.5 : 0, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(kind === 'disc' ? [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1] : [-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u0 + 0.5, 0, u0 + 0.5, 1, u0, 1], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    shadeGeo[kind] = g;
  }
  return shadeGeo[kind];
}
// How strong the shadows are: `sun` from 1, the afternoon, to 0, when it has set.
export const setShade = (sun) => { if (shadeMat) shadeMat.opacity = 0.5 * sun; };
const EVERYWHERE = new THREE.Sphere(new THREE.Vector3(-150, -40, 260), 1100);
const WHITE = new THREE.Color(1, 1, 1);

// `shade`: { w, h } half width and height of what throws it, or { r, h } for a round top at a
// height. It lies on the sand, away from the sun. `flat`: the ground there does not slope.
export function pool(name, shape, material, items, { shade = null, flat = false } = {}) {
  const geo = shape.build(), room = Math.max(1, items.length), crowd = items.some((i) => i.top);
  const mesh = new THREE.InstancedMesh(geo, material, room);
  mesh.name = `Coast_${name}`;
  const moving = items.some((i) => i.path);
  if (moving) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.boundingSphere = EVERYWHERE.clone();
  const paint = {};
  if (crowd) for (const key of ['aSkin', 'aTop', 'aLow', 'aHair']) geo.setAttribute(key, paint[key] = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3));
  if (crowd) geo.setAttribute('aPace', paint.aPace = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2));
  let under = null;
  if (shade) {
    under = new THREE.InstancedMesh(shadeOf(shade.r ? 'disc' : 'body'), null, room);
    under.material = shadeMat;
    under.name = `Coast_${name}_shade`;
    under.renderOrder = 1;
    under.boundingSphere = EVERYWHERE.clone();
    if (moving) under.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  function lay(k, p, size) {
    const d = flat ? 0 : laidAt(p.x, p.z), dip = (x, z) => (flat ? 0 : sandDip(x, z, p.x, d));
    const long = shade.r ? shade.r * size : shade.h * size * SHADE.reach, wide = (shade.r ?? shade.w) * size, off = shade.r ? shade.h * size * SHADE.reach - (shade.lean ?? 0) : 0;
    Z.set(SHADE.x, dip(SHADE.x, SHADE.z), SHADE.z);
    X.set(SHADE.z, dip(SHADE.z, -SHADE.x), -SHADE.x);
    Y.crossVectors(Z, X).normalize();
    P.copy(p).addScaledVector(Z, off); P.y += 0.03;
    M.makeBasis(X.multiplyScalar(wide), Y, Z.multiplyScalar(long)).setPosition(P);
    under.setMatrixAt(k, M);
  }
  let shown = [], share = -1, now = -1, limit = -1;
  const place = { x: 0, y: 0, z: 0, ry: 0, roll: 0, pitch: 0, scale: 1 }, tilt = new THREE.Euler();
  function move(k, i, t) {
    i.path(t, place);
    Q.setFromEuler(tilt.set(place.pitch, place.ry, place.roll, 'YXZ'));
    S.setScalar(place.scale);
    if (i.wide) S.set(i.wide, 1, i.long);
    M.compose(P.set(place.x, place.y, place.z), Q, S);
    mesh.setMatrixAt(k, M);
    if (under) lay(k, P.set(place.x, i.ground ?? place.y, place.z), place.scale);
  }
  function write() {
    shown = items.filter((i) => (i.rank ?? 0) < share).sort((a, b) => (a.stay ?? 0) - (b.stay ?? 0));
    shown.forEach((i, k) => {
      if (i.m) { mesh.setMatrixAt(k, i.m); if (under) { P.setFromMatrixPosition(i.m); const e = i.m.elements; lay(k, P.clone(), Math.hypot(e[0], e[1], e[2])); } }
      if (crowd) {
        (i.skin ?? WHITE).toArray(paint.aSkin.array, k * 3); (i.top ?? WHITE).toArray(paint.aTop.array, k * 3);
        (i.low ?? WHITE).toArray(paint.aLow.array, k * 3); (i.hair ?? WHITE).toArray(paint.aHair.array, k * 3);
        paint.aPace.array.set(i.pace ?? [0, 1], k * 2);
      } else if (i.color) mesh.setColorAt(k, i.color);
    });
    for (const a of [...Object.values(paint), mesh.instanceMatrix, mesh.instanceColor, under?.instanceMatrix]) if (a) a.needsUpdate = true;
  }
  const self = {
    mesh, under, items,
    most: Infinity,                // no more than these, whatever the hour
    get count() { return mesh.count; },
    // How full the coast is (0 to 1), and how much of it this graphics level can take.
    set(presence, part) {
      if (part !== share) { share = part; now = -1; write(); if (under) under.userData.off = part < 0.4; }
      if (presence === now && self.most === limit) return;
      now = presence; limit = self.most;
      let n = 0;
      while (n < shown.length && ((shown[n].stay ?? 0) < presence || !shown[n].stay)) n += 1;
      n = Math.min(n, limit);
      mesh.count = n; mesh.visible = n > 0;
      if (under) { under.count = n; under.visible = n > 0 && !under.userData.off; }
    },
    update(t) {
      if (!moving || !mesh.visible) return;
      for (let k = 0; k < mesh.count; k += 1) if (shown[k].path) move(k, shown[k], t);
      mesh.instanceMatrix.needsUpdate = true;
      if (under) under.instanceMatrix.needsUpdate = true;
    },
  };
  return self;
}
