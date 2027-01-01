/* ==========================================================================
   BLACK COFFEE BREW · PEOPLE
   Everybody in the café is the same body (models/person.glb, built by
   tools/blender/people_build.py): parts that hang from their joints, recoloured
   by material name, with hair and clothes shown or hidden. A person is posed
   with a few turns of those joints: standing, walking, sitting, sipping.
   Nothing here knows about orders or money: customers.js and staff use it.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dress, SOFT } from '../looks.js';

const DYNAMIC_LAYER = 1;      // render.js: the layer of what moves
const JOINTS = ['hips', 'torso', 'head', 'arm_l', 'arm_r', 'fore_l', 'fore_r', 'leg_l', 'leg_r', 'shin_l', 'shin_r', 'brow_l', 'brow_r', 'opt_apron_skirt'];
const HAIR = ['hair_short', 'hair_long', 'hair_bun', 'hair_side', 'hair_bald', 'hair_curly', 'hair_cap'];
const SKINS = [0xe0b08c, 0xc98f68, 0xa9714b, 0x7d5033, 0xecc7a6, 0x5e3b26];
const HAIRS = [0x1c120c, 0x0c0c0c, 0x4a2c17, 0x7a4a22, 0x9a9288, 0x5c1f12, 0xb48a4a];
const TOPS = [0x8f3a2a, 0x2f4d6e, 0x4f6b45, 0xb8923a, 0x5d4168, 0xd6cfc0, 0x27302f, 0xa85a20, 0x7b8f9c, 0xc47d6d, 0x1f1f24];
const BOTTOMS = [0x1c2230, 0x2a2a2a, 0x4a3b2a, 0x39424e, 0x6b5d49, 0x1f2f2a];
const SHOES = [0x14100c, 0x3a2414, 0xd8d2c4, 0x22252b];

// The people with a name: how each one looks. Anything left out falls to chance, fixed by `seed`.
export const LOOKS = {
  waiter: { seed: 11, top: 0xe6e1d6, long: true, bottom: 0x15161a, shoes: 0x0c0c0c, opts: ['opt_apron'], apron: 0x1a1512, hair: 'hair_side', hairColor: 0x1c120c, skin: 0xc98f68 },
  anselmo: { seed: 23, top: 0x6b5d49, long: true, bottom: 0x39424e, shoes: 0x3a2414, opts: ['opt_open', 'opt_moustache', 'opt_glasses'], accent: 0x4a3b2a, hair: 'hair_bald', hairColor: 0xb9b2a6, skin: 0xc98f68, scale: 0.96, stoop: 0.1 },
  beto: { seed: 37, top: 0x5a5a4c, long: false, bottom: 0x4a4436, shoes: 0x2a2018, opts: ['opt_beard', 'opt_apron'], apron: 0x4b4032, accent: 0x55503f, hair: 'hair_cap', hairColor: 0x2a1c12, skin: 0xa9714b, scale: 0.98, stoop: 0.22 },
  waiter2: { seed: 61, top: 0xe6e1d6, long: true, bottom: 0x15161a, shoes: 0x0c0c0c, opts: ['opt_apron'], apron: 0x1a1512, hair: 'hair_bun', hairColor: 0x2b1a10, skin: 0xa9714b, scale: 0.95 },
  waiter3: { seed: 67, top: 0xe6e1d6, long: true, bottom: 0x15161a, shoes: 0x0c0c0c, opts: ['opt_apron', 'opt_glasses'], apron: 0x1a1512, hair: 'hair_curly', hairColor: 0x3a2414, skin: 0xe0b08c },
  barista: { seed: 71, top: 0x2f3b33, long: false, bottom: 0x1c1d21, shoes: 0x0c0c0c, opts: ['opt_apron'], apron: 0x6b4a2a, hair: 'hair_short', hairColor: 0x1c120c, skin: 0x8a5a3c, scale: 1.0 },
  brandt: { seed: 53, top: 0x1b1d24, long: true, bottom: 0x1b1d24, shoes: 0x0a0a0a, opts: ['opt_suit'], accent: 0x8a1010, hair: 'hair_side', hairColor: 0xd8d4cc, skin: 0xd9a988, scale: 1.02 },
  // Tomás on the day he rides past with somebody else's cups (the waiter, before he is one again).
  tomas: { seed: 11, top: 0xd9541e, long: true, bottom: 0x23252b, shoes: 0x1a1a1a, opts: ['opt_bag'], accent: 0x2b2b2b, hair: 'hair_side', hairColor: 0x1c120c, skin: 0xc98f68 },
  rosa: { seed: 71, top: 0x5b6e8a, long: true, bottom: 0x1c1d21, shoes: 0x0c0c0c, opts: ['opt_bag'], accent: 0x2a2f3a, hair: 'hair_short', hairColor: 0x1c120c, skin: 0x8a5a3c, scale: 1.0 },
  // What the contract sends in place of the café's people, and who stands behind the bar at the end.
  robot: { seed: 5, top: 0xaeb4bc, long: true, bottom: 0x8d939b, shoes: 0x5a5f66, opts: [], accent: 0x39ff7a, hair: 'hair_bald', hairColor: 0xaeb4bc, skin: 0xc4c9cf },
  double: { seed: 97, top: 0xe6e1d6, long: true, bottom: 0x15161a, shoes: 0x0c0c0c, opts: ['opt_apron'], apron: 0x6b4a2a, hair: 'hair_short', hairColor: 0x2b1a10, skin: 0xc98f68 },
  // The regulars (idle/world.js): an old fisherman and a retired teacher.
  lucho: { seed: 83, top: 0x2e4a63, long: true, bottom: 0x3b3a34, shoes: 0x2a2018, opts: ['opt_beard', 'opt_open'], accent: 0x8a8272, hair: 'hair_cap', hairColor: 0xbdb7ab, skin: 0x8a5a3c, scale: 0.97, stoop: 0.05 },
  carmen: { seed: 89, top: 0x7a3f4a, long: true, bottom: 0x2f2b33, shoes: 0x1a1414, opts: ['opt_glasses', 'opt_bag'], accent: 0xc9b89a, hair: 'hair_bun', hairColor: 0xcfcac2, skin: 0xc98f68, scale: 0.9, stoop: 0.04 },
  // A nurse on nights, in her cardigan over the uniform; and a grower down from the valley.
  ines: { seed: 101, top: 0x7fa6a0, long: true, bottom: 0xd8d2c4, shoes: 0xd8d2c4, opts: ['opt_open', 'opt_bag'], accent: 0x3b4a63, hair: 'hair_bun', hairColor: 0x1c120c, skin: 0xa9714b, scale: 0.94 },
  ofelia: { seed: 107, top: 0xb8923a, long: true, bottom: 0x4a3b2a, shoes: 0x3a2414, opts: ['opt_bag'], accent: 0x6b5d49, hair: 'hair_long', hairColor: 0x2b1a10, skin: 0x7d5033, scale: 0.93, stoop: 0.03 },
  envoy: { seed: 41, top: 0x121317, long: true, bottom: 0x121317, shoes: 0x08080a, opts: ['opt_suit', 'opt_shades'], accent: 0x6e1414, hair: 'hair_side', hairColor: 0x0c0c0c, skin: 0xe0b08c, scale: 1.04 },
};

// The shadow at somebody's feet: one soft disc, the same for everybody.
const BLOB_GEO = new THREE.CircleGeometry(0.34, 20);
let blobMat = null;
function blobMaterial() {
  if (blobMat) return blobMat;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)'); fade.addColorStop(0.6, 'rgba(0,0,0,0.2)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, fog: false });
  return blobMat;
}

const SHADE_TURN = Math.atan2(0.59, 0.81);     // the way the shadows fall, from the light of the windows
let softMat = null;
function softMaterial() {
  if (softMat) return softMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const wide = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  wide.addColorStop(0, 'rgba(0,0,0,0.66)'); wide.addColorStop(0.35, 'rgba(0,0,0,0.56)'); wide.addColorStop(0.7, 'rgba(0,0,0,0.2)'); wide.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = wide; g.fillRect(0, 0, 128, 128);
  // Darkest at the feet, which are towards one end of it.
  const core = g.createRadialGradient(64, 86, 1, 64, 86, 22);
  core.addColorStop(0, 'rgba(0,0,0,0.75)'); core.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = core; g.fillRect(0, 0, 128, 128);
  softMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, fog: false });
  return softMat;
}

let loading = null;
// Who plays, when a film or a look down shows them: the player says which (options.js › WHO).
export const OWNERS = {
  woman: { seed: 77, top: 0x8f3a2a, long: true, bottom: 0x39424e, shoes: 0xd8d2c4, opts: [], accent: 0x6b5d49, hair: 'hair_long', hairColor: 0x2b1a10, skin: 0xa9714b, scale: 0.96 },
  man: { seed: 79, top: 0x2f4d6e, long: true, bottom: 0x2a2a2a, shoes: 0x14100c, opts: [], accent: 0x6b5d49, hair: 'hair_short', hairColor: 0x1c120c, skin: 0xa9714b, scale: 1 },
};

export function loadPeople() {
  loading ??= new GLTFLoader().loadAsync(new URL('models/person.glb', document.baseURI).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      // No shadow map for people: they never stand still, and one of them moving made the whole
      // room's shadows be drawn again every frame. A soft dark disc at the feet instead (makePerson).
      o.castShadow = false; o.receiveShadow = true;
      o.layers.set(DYNAMIC_LAYER);
      o.raycast = () => {};       // a click goes through people
      if (o.material) { o.material.envMapIntensity = 0.5; }
    });
    return g.scene;
  });
  return loading;
}

// People keep their original joints, clothes, colours and animations. In a
// crowd, submit a sleeve, shoe etc. once per material instead of once per
// guest (including the normals pass). Cups, signs and cast stay independent.
export function guestBatches(group, camera) {
  const batches = new Map(), outfits = new WeakMap();
  const clip = new THREE.Matrix4(), frustum = new THREE.Frustum();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1.55);
  const limit = 64; // excess guests, e.g. two groups leaving together, draw normally
  function outfit(p) {
    if (outfits.has(p)) return outfits.get(p);
    const parts = [];
    p.body.traverseVisible(o => {
      if (!o.isMesh) return;
      const source = o.material, kind = source.userData.look;
      const key = o.geometry.id + '/' + o.name + '/' + kind;
      let batch = batches.get(key);
      if (!batch) {
        const mat = source.clone();
        mat.color.set(0xffffff);
        delete mat.userData.look;
        dress(mat, kind);
        batch = new THREE.InstancedMesh(o.geometry, mat, limit);
        batch.name = 'Guests_' + o.name;
        batch.count = 0;
        batch.receiveShadow = true;
        batch.frustumCulled = false; // cull entire people below
        batch.layers.set(DYNAMIC_LAYER);
        batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        batch.raycast = () => {};
        group.add(batch);
        batches.set(key, batch);
      }
      parts.push({o, batch});
    });
    outfits.set(p, parts);
    return parts;
  }
  return (queue, others) => {
    if (!group.visible) return;
    for (const b of batches.values()) b.count = 0;
    const crowd = queue.length + others.length >= 4;
    if (crowd) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    let n = 0;
    for (const list of [queue, others]) for (const p of list) {
      if (!crowd || n >= limit) { p.body.visible = true; continue; }
      const parts = outfit(p);
      p.body.visible = false;
      bounds.center.set(p.x, 1, p.z);
      if (!frustum.intersectsSphere(bounds)) continue;
      n++;
      for (const {o, batch} of parts) {
        batch.setMatrixAt(batch.count, o.matrixWorld);
        batch.setColorAt(batch.count++, o.material.color);
      }
    }
    for (const b of batches.values()) {
      b.visible = b.count > 0;
      if (!b.visible) continue;
      b.instanceMatrix.needsUpdate = b.instanceColor.needsUpdate = true;
    }
  };
}

// A small repeatable chance: the same seed gives the same person.
function chance(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makePerson(model, look = {}) {
  const rand = chance(look.seed ?? Math.floor(Math.random() * 1e6));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const skin = look.skin ?? pick(SKINS), top = look.top ?? pick(TOPS);
  const long = look.long ?? rand() < 0.5;
  const colors = {
    skin, top, sleeve: long ? top : skin, bottom: look.bottom ?? pick(BOTTOMS), shoes: look.shoes ?? pick(SHOES),
    hair: look.hairColor ?? pick(HAIRS), accent: look.accent ?? pick(TOPS), apron: look.apron ?? 0x1a1512,
    stubble: new THREE.Color(skin).multiplyScalar(0.55).getHex(),
  };
  const hair = look.hair ?? pick(HAIR.slice(0, 6));
  const chosen = look.opts ?? [rand() < 0.22 ? 'opt_glasses' : '', rand() < 0.14 ? 'opt_moustache' : '', rand() < 0.1 ? 'opt_beard' : '', rand() < 0.16 ? 'opt_open' : '', rand() < 0.12 ? 'opt_bag' : ''];
  const body = model.clone(true);
  const own = new Map();
  const j = {};
  body.traverse((o) => {
    if (o.name.startsWith('hair_')) o.visible = o.name === hair;
    // A piece of two materials is a group, and its parts are called opt_suit_1, _2: those stay as they are.
    if (/^opt_[a-z]+$/.test(o.name)) o.visible = chosen.includes(o.name);
    if (JOINTS.includes(o.name)) j[o.name] = o;
    if (!o.isMesh) return;
    const recolour = (m) => {
      if (!own.has(m)) {
        const c = m.clone();
        if (colors[m.name] !== undefined) c.color.setHex(colors[m.name]);
        // Skin, hair and cloth each take the layers of their kind (looks.js).
        dress(c, /skin|sleeve/.test(m.name) && c.color.getHex() === skin ? 'skin' : /hair|stubble/.test(m.name) ? 'hair' : /shoes|eyes/.test(m.name) ? 'leather' : 'cloth');
        own.set(m, c);
      }
      return own.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(recolour) : recolour(o.material);
  });
  const holder = new THREE.Group();
  holder.add(body);
  const blob = new THREE.Mesh(BLOB_GEO, blobMaterial());
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.016;          // over the rug of the lounge, which is 12 mm thick
  blob.layers.set(DYNAMIC_LAYER);
  blob.raycast = () => {};
  blob.renderOrder = 1;
  holder.add(blob);
  const size = (look.scale ?? 0.95 + rand() * 0.1);
  body.scale.setScalar(size);
  const rest = j.hips.position.y;
  // Only the recoloured materials belong to this person. Meshes, textures
  // and contact shadows can still be in use by the rest of the room.
  const dispose = () => {
    for (const m of own.values()) m.dispose();
    own.clear();
  };
  // Whose voice they have when they say something at a table (customers.js › say).
  const voice = /long|bun/.test(hair) && !chosen.some((o) => /beard|moustache/.test(o)) ? 'woman' : 'man';
  return { holder, body, j, look, voice, size, rest, colors, blob, dispose, soft: false, t: rand() * 10, step: rand() * 6, sit: 0, sip: 0, stoop: look.stoop ?? 0, bag: chosen.includes('opt_bag'), x: 0, z: 0 };
}

const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* The feet and the floor. All in the body's own metres: the leg hangs 0.9 over the sole, 0.4 of it
   the thigh, and the shoe is a long rounded form fixed to the shin. */
const THIGH = 0.4, SHIN = 0.5, HIP = THIGH + SHIN;
// How far under the hip the lowest point of a shoe is, with the thigh and the shin turned this much.
function sole(leg, shin) {
  const b = leg + shin, sin = Math.sin(b), cos = Math.cos(b);
  return THIGH * Math.cos(leg) + 0.453 * cos + 0.04 * sin + Math.hypot(0.118 * sin, 0.047 * cos);
}
// One leg of a stride, `step` along it (a whole one: two pi), `wide` the angle it opens to. On the floor it
// turns evenly from the front to the back, as the body goes over it; then it bends and swings forward.
function stride(step, wide) {
  const u = ((step / Math.PI + 0.5) % 2 + 2) % 2;          // 0 to 1 on the floor, 1 to 2 in the air
  if (u < 1) return [wide * (2 * u - 1), 0];
  const q = u - 1, bend = Math.sin(Math.PI * q ** 0.62) * (0.35 + wide);
  return [wide * (1 - 2 * ease(q)) - bend * 0.46, bend];
}
// What blends in and out instead of jumping: a stride, a mood, a tray. The first time it is there at once.
function blend(p, key, on, dt, rate) {
  const w = p.blends ??= {}, to = on ? 1 : 0, now = w[key] ?? to;
  w[key] = now < to ? Math.min(to, now + dt * rate) : Math.max(to, now - dt * rate);
  return ease(w[key]);
}

/* Poses the body. `p.sit` (0 standing, 1 seated) and `p.sip` (0 to 1, a hand to the mouth) blend
   in; `moving` swings arms and legs; `mood`: calm, tap, cross. `seat` is the height sat at. */
export function pose(p, dt, { moving = false, mood = 'calm', seat = 0.49, carry = false, talk = false } = {}) {
  const j = p.j, s = ease(p.sit);
  const gait = blend(p, 'gait', moving, dt, 6), still = 1 - gait, cross = blend(p, 'cross', mood === 'cross', dt, 3.5), tap = blend(p, 'tap', mood === 'tap', dt, 3.5);
  p.t += dt;
  // Soft shadows (looks.js): a dark contact under the feet inside a wide penumbra, drawn away from the light.
  if (p.blob && p.soft !== SOFT.on) {
    p.soft = SOFT.on;
    p.blob.material = SOFT.on ? softMaterial() : blobMaterial();
    p.blob.scale.set(SOFT.on ? 1.9 : 1, SOFT.on ? 3.4 : 1, 1);
    if (!SOFT.on) { p.blob.position.set(0, 0.016, 0); p.blob.rotation.z = 0; }
  }
  // It lies away from the light of the windows wherever the body turns, longer for who stands.
  if (p.soft) {
    const yaw = p.holder.rotation.y, reach = 0.5 - 0.3 * s, wx = -0.59 * reach, wz = -0.81 * reach;
    p.blob.position.set(wx * Math.cos(yaw) - wz * Math.sin(yaw), 0.016, wx * Math.sin(yaw) + wz * Math.cos(yaw));
    p.blob.rotation.z = SHADE_TURN - yaw;
    p.blob.scale.y = 3.4 - 1.2 * s;
  }
  // The stride follows the ground that was covered, so that the foot on the floor stays where it is:
  // longer and quicker the faster they go.
  const went = Math.hypot(p.x - (p.wasX ?? p.x), p.z - (p.wasZ ?? p.z));
  p.wasX = p.x; p.wasZ = p.z;
  const pace = dt > 0 && went > 0 && went / dt < 6 ? went / dt : 1.25;
  p.pace = (p.pace ?? pace) + (pace - (p.pace ?? pace)) * Math.min(1, dt * 8);
  const wide = Math.min(0.62, Math.max(0.2, 0.4 * Math.sqrt(p.pace / 1.25)));
  if (moving) p.step += Math.PI / 2 / wide * pace * dt / (HIP * 0.97 * p.size);
  // Legs: a stride, or thighs forward and shins down when seated (bent back a little on a high stool).
  const high = seat > 0.6 ? 0.35 : 0;
  const [ll, sl] = stride(p.step, wide), [lr, sr] = stride(p.step + Math.PI, wide), walk = Math.sin(p.step) * wide * gait;
  // Seated, the thighs slope as far as it takes for the soles to rest on the floor.
  const slope = high ? 0.06 : Math.asin(Math.min(0.24, Math.max(-0.14, ((seat + 0.075) / p.size - 0.02 - SHIN) / THIGH)));
  j.leg_l.rotation.x = mix(ll * gait, -Math.PI / 2 + slope, s);
  j.leg_r.rotation.x = mix(lr * gait, -Math.PI / 2 + slope, s);
  j.shin_l.rotation.x = mix(sl * gait, Math.PI / 2 - (high ? 0 : slope) + high, s);
  j.shin_r.rotation.x = mix(sr * gait, Math.PI / 2 - (high ? 0 : slope) + high, s);
  j.leg_l.rotation.z = j.leg_r.rotation.z = 0;
  // Arms. The one over a bag hangs clear of it.
  let al = -walk, ar = walk, fl = mix(-0.08, -0.25, gait), fr = fl, zl = 0.05, zr = p.bag ? mix(-0.2, -0.05, s) : -0.05, turn = 0, nod = 0, lean = p.stoop * 0.5;
  const load = blend(p, 'carry', carry, dt, 5);
  if (load) { ar = mix(ar, -0.35, load); fr = mix(fr, -1.25, load); }
  if (s > 0) {
    // Allow the sleeve and palm to rest above the actual surface. The
    // island stools, dining chairs and sofas have different seat heights.
    const restLean = .06 + p.stoop * .4;
    const table = p.seat?.table;
    let arm = -.42, fore = -1;
    if (table && table > seat) {
      const shoulder = seat + .075 + p.size * (j.torso.position.y + j.arm_r.position.y * Math.cos(restLean));
      const length = -p.size * j.fore_r.position.y;
      const angle = -Math.acos(THREE.MathUtils.clamp((shoulder-table-.048)/length,0,1));
      arm = angle-restLean;
      fore = -Math.PI/2-angle;
    }
    // Bend before reaching over the edge, including on the way back up.
    const fold = table > seat ? Math.sin(Math.PI*s) : 0;
    al = mix(al, arm, s) + .35*fold; ar = mix(ar, arm, s) + .35*fold;
    fl = mix(fl, fore, s) - 1.16*fold; fr = mix(fr, fore, s) - 1.16*fold;
    lean = mix(lean, restLean, s);
  }
  if (still > 0) {
    if (tap > 0) {
      const beat = Math.max(0, Math.sin(p.t * 9)) * tap * still;
      if (s < 0.5) j.shin_r.rotation.x += beat * 0.16;
      else fl -= beat * 0.12;           // fingers drum on the table
    }
    if (cross > 0) {
      const w = cross * still;
      al = mix(al, -0.5, w); ar = mix(ar, -0.5, w); fl = mix(fl, -1.75, w); fr = mix(fr, -1.75, w); zl = mix(zl, -0.5, w); zr = mix(zr, 0.5, w);
    }
    const calm = Math.max(0, 1 - tap - cross);
    turn = still * (tap * Math.sin(p.t * 1.3) * 0.3 + cross * Math.sin(p.t * 4.5) * 0.3 + calm * Math.sin(p.t * 0.4) * 0.22);
    nod = still * calm * Math.sin(p.t * 0.7) * 0.04;
  }
  const words = blend(p, 'talk', talk, dt, 4) * still;
  if (words > 0) { const wave = (0.5 + 0.5 * Math.sin(p.t * 2.2)) * words; nod += Math.sin(p.t * 6) * 0.05 * words; al = mix(al, -0.6, wave); fl = mix(fl, -1.4, wave); }
  // Reach for the handle before lifting. From the sofa the cup sits on a
  // lower table, so lean forward first and straighten during the sip.
  const sip = Math.sin(Math.min(1, p.sip) * Math.PI);
  const sp = THREE.MathUtils.smoothstep(sip, .34, 1);
  const reach = p.seat?.sofa ? THREE.MathUtils.smoothstep(sip, 0, .34) : 0;
  if (reach > 0) {
    lean = mix(lean, .84, reach * (1-sp));
    nod = mix(nod, -.37, reach);
    ar = mix(ar, -1.32 + 4 * (p.size - 1), reach);
    fr = mix(fr, -.53 - 6.24 * (p.size - 1), reach);
    zr = mix(zr, .055, reach);
  }
  if (sp > 0) {
    ar = mix(ar, -1.325, sp); fr = mix(fr, -2.30, sp); zr = mix(zr, 0, sp);
    nod = mix(nod, -.16, sp); turn = mix(turn, 0, sp);
  }
  j.arm_l.rotation.set(al, 0, zl); j.arm_r.rotation.set(ar, 0, zr);
  j.fore_l.rotation.x = fl; j.fore_r.rotation.set(fr, 0, sp * .595);
  j.torso.rotation.x = lean + gait * 0.03 + still * Math.sin(p.t * 1.1) * 0.008;
  j.torso.rotation.y = walk * 0.11;
  // The skirt of an apron hangs from the string: pushed by the thigh that goes forward, and over both of who sits.
  const skirt = j.opt_apron_skirt;
  if (skirt) skirt.rotation.x = mix(0.85 * Math.min(0, j.leg_l.rotation.x, j.leg_r.rotation.x), -Math.PI / 2 + slope + 0.1, s) - j.torso.rotation.x;
  j.head.rotation.set(p.stoop * 0.5 + nod, turn, 0);
  const frown = cross * 0.35 + tap * 0.15;
  if (j.brow_l) { j.brow_l.rotation.z = frown; j.brow_r.rotation.z = -frown; }
  // Height: as high as the lower of the two feet needs to stand on the floor, or the hips on the seat.
  const stand = p.rest - HIP + Math.max(sole(j.leg_l.rotation.x, j.shin_l.rotation.x), sole(j.leg_r.rotation.x, j.shin_r.rotation.x));
  // Onto a high stool one climbs: the feet leave the floor, and the hands stay over the bar.
  const from = high ? mix(stand, p.rest, still * Math.min(1, s * 8)) : stand;
  j.hips.position.y = Math.max(mix(from, (seat + 0.075) / p.size, s), s < 1 ? stand : 0);
  j.hips.position.z = mix(0, -.06 + .086 * reach * (1-sp), s);
}

// Where a hand is, in the world: to put a cup in it.
const tmp = new THREE.Vector3();
export function handAt(p, side = 'r') {
  p.holder.updateMatrixWorld(true);
  return p.j[`fore_${side}`].localToWorld(tmp.set(0, -0.3, 0.05)).clone();
}

/* A still of somebody's face for the talks (dialogue.js, tower/game.js): taken once from the
   model on a small canvas of its own, and kept. `who` is a name of LOOKS; `guise` is what
   Hugo Brandt wears to pass for somebody else. Returns a data URL, or '' when it cannot. */
const FACES = { calm: [0, 0], worried: [-0.3, 0.07], angry: [0.34, -0.03] };   // brows: the frown of pose(), and the head's nod
const BACKS = { brandt: 0x1c1416, envoy: 0x24262b, beto: 0x3a3128 };
const photos = new Map();
let booth = null;
export function snap(model, who, face = 'calm', guise = '') {
  const key = `${who}:${face}:${guise}`;
  if (photos.has(key)) return photos.get(key);
  const base = LOOKS[who];
  if (!model || !base) return '';
  try {
    if (!booth) {
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
      renderer.setSize(300, 360, false);
      const room = new THREE.Scene();
      room.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1c12, 1.5));
      const key1 = new THREE.DirectionalLight(0xffe2b8, 2.6);
      key1.position.set(-1.4, 1.2, 2.2);
      const rim = new THREE.DirectionalLight(0x9db4d8, 1.1);
      rim.position.set(1.8, 0.8, -1.6);
      room.add(key1, rim);
      const cam = new THREE.PerspectiveCamera(24, 300 / 360, 0.1, 10);
      cam.layers.enableAll();
      booth = { renderer, room, cam };
    }
    const look = { ...base, opts: [...(base.opts ?? [])] };
    if (guise === 'moustache') look.opts.push('opt_moustache');
    if (guise === 'hat') look.hair = 'hair_cap';
    const p = makePerson(model, look);
    pose(p, 0.016, {});
    const [tilt, nod] = FACES[face] ?? FACES.calm;
    if (p.j.brow_l) p.j.brow_l.rotation.z = tilt;
    if (p.j.brow_r) p.j.brow_r.rotation.z = -tilt;
    if (p.j.head) p.j.head.rotation.x += nod;
    p.holder.rotation.y = -0.32;
    booth.room.background = new THREE.Color(BACKS[who] ?? 0x4b3a2c);
    booth.room.add(p.holder);
    p.holder.updateMatrixWorld(true);
    const head = (p.j.head ?? p.holder).getWorldPosition(new THREE.Vector3());
    booth.cam.position.set(head.x + 0.1, head.y + 0.1, head.z + 1.45);
    booth.cam.lookAt(head.x, head.y + 0.06, head.z);
    booth.renderer.render(booth.room, booth.cam);
    const url = booth.renderer.domElement.toDataURL('image/jpeg', 0.86);
    booth.room.remove(p.holder);
    photos.set(key, url);
    return url;
  } catch { return ''; }
}

