/* ==========================================================================
   BLACK COFFEE BREW · THE TOWER
   The fight for the rival company: ten office floors in first person, the
   robots that took the place of the people on each one, and the CEO at the
   top. The player throws mugs of coffee and sprays it from the tank on their
   back. The robots wait switched off and wake as the player comes in; on floor
   5 a human, the general manager, drives them with a remote; on floor 8 Beto
   comes up in the goods lift and goes on with the player (historia.md).

   The café state is the same save as the kitchen's (kitchen/idle/save.js):
   the tower opens once the takeover is paid, each floor cleared is saved, and
   the last one buys the company (economy.js › clearFloor).
   Numbers: config.js. Models: models/tower/, made with sculta-3d from
   models/src/tower/. Design: docs/features/tower/.

   It is drawn the way the kitchen is (kitchen/render.js): AgX tone mapping, soft
   shadows, ambient occlusion (GTAO), multisampling and the kitchen's lens
   (kitchen/fx/look.js › LensPass). The surfaces have relief (relief), and the light
   the lamps of each floor send back off the carpet is worked out when the floor is
   laid (bake). The floors get darker on the way up: more of the ceiling is dead,
   the rest flickers, and the player carries a lamp.
   ========================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LensPass } from '../kitchen/fx/look.js';
import { RIVAL } from '../kitchen/idle/config.js';
import * as E from '../kitchen/idle/economy.js';
import { restore, store, secondsAway } from '../kitchen/idle/save.js';
import { tale, TOWER } from '../kitchen/idle/story.js';
import { portrait, NAMES } from '../kitchen/idle/portraits.js';
import { ROOM, PLAYER, CUP, JET, SUIT, CEO, PICKUP, GUARD, CHAIR, PROP, MOOD, PUDDLE, MANAGER, WAKE, SEATED, HUSK, AMBUSH, SURGE, LURK, BETO, SAY, RANK, CREW, PERK, PERKS } from './config.js';
import { createSound } from './sound.js';
import { option, optionsCard, subtitles } from '../kitchen/options.js';
import { loadCast } from './people.js';

const { t } = window.I18N;    // languages (i18n/i18n.js)
const DEV = Boolean(import.meta.env?.DEV);

const root = document.querySelector('[data-tower]');
const $ = (name) => root.querySelector(`[data-tower-${name}]`);
const canvas = $('canvas'), panel = $('panel'), hud = $('hud'), fade = $('fade');
const titleEl = $('title'), storyEl = $('story'), goEl = $('go'), leaveEl = $('leave'), statusEl = $('status');
const floorEl = $('floor'), leftEl = $('left'), hpEl = $('hp'), tankEl = $('tank'), hurtEl = $('hurt');
const bossEl = $('boss'), bossHpEl = $('boss-hp'), memoEl = $('memo'), hintEl = $('hint');

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = ([a, b], k) => a + (b - a) * k;
const sound = createSound();
const HW = ROOM.w / 2, HD = ROOM.d / 2;
const COFFEE = new THREE.Color(0x2e1a0c), TOXIC = new THREE.Color(0x58c81a);
const PALE = new THREE.Color(0xcfe6ff), ALERT = new THREE.Color(0xff2010), SPARK = new THREE.Color(0xfff2a0);

/* ---- The save -------------------------------------------------------------- */
const saved = restore();
const params = new URLSearchParams(location.search);
// In development, ?floor=7 opens that floor to try it: nothing is saved.
const practice = DEV && params.has('floor');
let state = saved?.state ?? E.newState();
if (practice) {
  state = E.newState();
  state.rival.paid = true;
  state.rival.floor = clamp(Math.floor(Number(params.get('floor')) || 1), 1, RIVAL.floors) - 1;
  state.rival.level = Math.max(0, Math.floor(Number(params.get('level')) || 0));   // ?level=2: the third company's tower
}
// How much harder this tower is: the companies bought before it (config.js › RANK).
const rank = Math.min(RANK.max, state.rival.level);
const tough = 1 + RANK.hp * rank, harsh = 1 + RANK.damage * rank;
// What this company did, and what the player finds of it on each floor (story.js).
const story = tale(state.rival.level);
// What Hugo Brandt wears in this company to pass for somebody else (portraits.js).
const guise = [null, 'moustache', 'hat', null][state.rival.level % 4];
// What the player fights with: the plain numbers, what the café brings (people and
// branches) and what was picked between the floors of this tower.
const gear = { hp: 0, tank: 0, cup: 1, jet: 1, quick: 1, heal: 0, boots: 1 };
function equip() {
  Object.assign(gear, {
    hp: PLAYER.hp + Math.min(CREW.hpMax, E.people(state) * CREW.hpPerPerson),
    tank: JET.tank + Math.min(CREW.tankMax, state.branches * CREW.tankPerBranch),
    cup: 1, jet: 1, quick: 1, heal: PICKUP.heal, boots: 1,
  });
  for (const id of state.rival.perks) {
    const d = PERKS.find((x) => x.id === id);
    if (!d) continue;
    gear.hp += d.hp ?? 0; gear.tank += d.tank ?? 0; gear.heal += d.heal ?? 0;
    gear.cup += d.cup ?? 0; gear.jet += d.jet ?? 0;
    gear.quick *= d.quick ?? 1; gear.boots *= d.boots ?? 1;
  }
}
equip();
// The stations keep brewing while the player is in the tower, at the pace of time away.
let paidUntil = saved?.savedAt || Date.now();
function keep() {
  if (practice) return;
  E.away(state, secondsAway(paidUntil));
  paidUntil = Date.now();
  store(state);
}

/* ---- Renderer, the street outside and the office ---------------------------- */
// No antialias on the canvas: only one flat triangle is ever drawn to it. The scene is
// smoothed where it is drawn, in the composer's multisampled target.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = MOOD.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
camera.rotation.order = 'YXZ';

// Something for the steel, the brass and the glass to reflect.
const reflections = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const street = new THREE.Scene();
street.background = new THREE.Color(0x1b1530);
street.fog = new THREE.Fog(0x1b1530, 110, 300);
street.environment = reflections;
street.environmentIntensity = 0.5;
street.add(new THREE.HemisphereLight(0x9c92dc, 0x2a1c2c, 7));
const moon = new THREE.DirectionalLight(0xffd9a8, 12);
moon.position.set(-30, 60, 40);
street.add(moon);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.55 }));
ground.rotation.x = -Math.PI / 2;
street.add(ground);

const office = new THREE.Scene();
office.environment = reflections;
office.background = new THREE.Color(0x05060a);
office.fog = new THREE.FogExp2(0x05060a, MOOD.fog[0]);
const hemi = new THREE.HemisphereLight(0x8f9bb5, 0x2a211b, MOOD.ambient[0]);
office.add(hemi);

// The picture goes through the same passes as the kitchen's: the scene into a
// multisampled half-float target, ambient occlusion over it, then tone mapping.
// What a machine cannot afford is taken away one step at a time (quality.tier). Pixels go
// first, as in the kitchen: a softer picture keeps its light, and a sharp one without
// shadows does not. [share of the pixels along each side, occlusion, shadows, multisampling and lens]
const TIERS = [[1, true, true, true], [0.8, true, true, true], [0.65, true, true, true], [0.65, false, true, true], [0.65, false, false, true], [0.5, false, false, false]];
const QUALITY_KEY = 'black-coffee-brew.tower-quality-2';      // -2: the steps changed, what was stored before means something else
const quality = { tier: 0, ratio: MOOD.pixelRatio, ao: true, shadows: true, frames: 0, spent: 0 };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.renderTarget1.samples = 0;       // the scene is always drawn into the other one (see draw)
const scenePass = new RenderPass(office, camera);
const aoPass = new GTAOPass(office, camera, 1, 1);
aoPass.blendIntensity = 0.83;
aoPass.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1.65, thickness: 0.6, scale: 1.3, samples: 8, screenSpaceRadius: false });
aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 3, radiusExponent: 1, rings: 2, samples: 8 });
composer.addPass(scenePass);
const lensPass = new LensPass(MOOD.shadows);
composer.addPass(aoPass);
composer.addPass(lensPass);
// The lens writes to the screen by itself; without it (tier 3) this pass does.
const outputPass = new OutputPass();
outputPass.enabled = false;
composer.addPass(outputPass);
function draw(scene) {
  scenePass.scene = scene;
  aoPass.scene = scene;
  aoPass.enabled = quality.ao && scene === office;      // the street is too big for it
  // The lens trades the two targets; they are put back for every frame.
  composer.writeBuffer = composer.renderTarget1;
  composer.readBuffer = composer.renderTarget2;
  composer.render();
}
function resize() {
  const w = root.clientWidth || 1, h = root.clientHeight || 1;
  const ratio = Math.min(window.devicePixelRatio || 1, quality.ratio) * (quality.share ?? 1);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  aoPass.setSize(Math.ceil(w * ratio / 2), Math.ceil(h * ratio / 2));   // the occlusion at half the size, as in the kitchen
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function setTier(tier) {
  quality.tier = clamp(Math.floor(Number(tier)) || 0, 0, TIERS.length - 1);
  const [share, ao, shadows, fine] = TIERS[quality.tier];
  quality.ao = ao;
  quality.shadows = shadows;
  quality.ratio = MOOD.pixelRatio;
  quality.share = share;
  renderer.shadowMap.enabled = quality.shadows;
  for (const r of rows) r.light.castShadow = quality.shadows;
  lensPass.enabled = fine;
  outputPass.enabled = !lensPass.enabled;
  const samples = fine ? 4 : 0;
  if (composer.renderTarget2.samples !== samples) { composer.renderTarget2.samples = samples; composer.renderTarget2.dispose(); }
  resize();
}
// A machine that cannot keep up goes down one step, and remembers it for the next visit.
// tower.html?quality=0 asks for everything again.
function measure(seconds) {
  if (mode !== 'play' || seconds > 0.25) return;
  quality.frames++; quality.spent += seconds;
  if (quality.frames < 120) return;
  const slow = quality.spent / quality.frames > MOOD.slowFrame;
  quality.frames = 0; quality.spent = 0;
  if (slow) degrade();
}
function degrade() {
  if (quality.tier >= TIERS.length - 1) return;
  setTier(quality.tier + 1);
  try { localStorage.setItem(QUALITY_KEY, String(quality.tier)); } catch { /* private mode: it is measured again next time */ }
}

// Textures are painted on a canvas: carpet tiles, wall panels with their grime, ceiling
// tiles, the city through the windows.
function paint(w, h, fn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h, seeded(w * 31 + h));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  return tex;
}
const carpetTex = paint(256, 256, (g, w, h, rand) => {
  g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 9000; k++) {
    const v = 120 + Math.floor(rand() * 110);
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
  g.strokeStyle = 'rgba(20,20,20,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
}, ROOM.w, ROOM.d);
const wallPaint = (g, w, h, rand) => {
  g.fillStyle = '#a39c90'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#6b4a30'; g.fillRect(0, h * 0.68, w, h * 0.32);          // the lower panelling, in wood
  for (let k = 0; k < 70; k++) {
    g.strokeStyle = `rgba(${rand() < 0.5 ? '38,22,10' : '150,105,62'},${0.12 + rand() * 0.2})`; g.lineWidth = 0.6 + rand() * 1.4;
    const x = rand() * w, lean = (rand() - 0.5) * 6;
    g.beginPath(); g.moveTo(x, h * 0.68); g.bezierCurveTo(x + lean, h * 0.78, x - lean, h * 0.9, x + lean * 0.5, h); g.stroke();
  }
  g.fillStyle = '#3a2616'; g.fillRect(0, h * 0.67, w, 6); g.fillRect(0, h - 14, w, 14);
  g.fillStyle = 'rgba(25,14,6,0.6)';
  for (const x of [w / 4, w * 3 / 4]) g.fillRect(x, h * 0.68 + 6, 2, h);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (const x of [0, w / 2]) g.fillRect(x, 0, 3, h);
  for (let k = 0; k < 16; k++) {                                           // what ran down from the ceiling
    const x = rand() * w, len = 60 + rand() * 300, wide = 2 + rand() * 7;
    const drip = g.createLinearGradient(0, 0, 0, len);
    drip.addColorStop(0, 'rgba(30,22,14,0.3)'); drip.addColorStop(1, 'rgba(30,22,14,0)');
    g.fillStyle = drip; g.fillRect(x, 0, wide, len);
  }
  const grime = g.createLinearGradient(0, 0, 0, h);
  grime.addColorStop(0, 'rgba(0,0,0,0.3)'); grime.addColorStop(0.25, 'rgba(0,0,0,0)');
  grime.addColorStop(0.7, 'rgba(0,0,0,0.05)'); grime.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = grime; g.fillRect(0, 0, w, h);
};
// Eight tiles by eight (0.6 m each), so that the leaks do not line up.
const ceilingTex = paint(1024, 1024, (g, w, h, rand) => {
  g.fillStyle = '#8d8982'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 30000; k++) { g.fillStyle = 'rgba(40,38,34,0.35)'; g.fillRect(rand() * w, rand() * h, 1.5, 1.5); }
  for (let k = 0; k < 5; k++) {                                            // leaks
    const x = rand() * w, y = rand() * h, r = 50 + rand() * 90;
    const leak = g.createRadialGradient(x, y, 5, x, y, r);
    leak.addColorStop(0, 'rgba(70,45,15,0.5)'); leak.addColorStop(0.8, 'rgba(70,45,15,0.25)'); leak.addColorStop(1, 'rgba(70,45,15,0)');
    g.fillStyle = leak; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = '#2b2925'; g.lineWidth = 4;
  for (let k = 0; k < 8; k++) for (let j = 0; j < 8; j++) g.strokeRect(k * w / 8, j * h / 8, w / 8, h / 8);
}, ROOM.w / 4.8, ROOM.d / 4.8);
const cityTex = paint(512, 256, (g, w, h, rand) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#080d1a'); sky.addColorStop(1, '#22304f');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w;) {
    const bw = 24 + rand() * 50, bh = 50 + rand() * 170;
    g.fillStyle = '#05070d'; g.fillRect(x, h - bh, bw, bh);
    for (let y = h - bh + 6; y < h - 6; y += 9) for (let wx = x + 4; wx < x + bw - 5; wx += 8) {
      if (rand() < 0.22) { g.fillStyle = rand() < 0.85 ? 'rgba(236,196,110,0.8)' : 'rgba(120,200,90,0.8)'; g.fillRect(wx, y, 4, 5); }
    }
    x += bw + 2;
  }
  g.strokeStyle = 'rgba(190,210,255,0.16)'; g.lineWidth = 1;                // rain on the glass
  for (let k = 0; k < 260; k++) { const x = rand() * w, y = rand() * h, l = 8 + rand() * 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.18, y + l); g.stroke(); }
});


// Relief: a height field painted on a canvas (white is high) becomes a normal map, and,
// with `rough` ([where it is low, where it is high]), a roughness map as well.
function relief(w, h, fn, rx = 1, ry = 1, depth = 2, rough = null) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  fn(g, w, h, seeded(w * 17 + h * 5 + 3));
  const src = g.getImageData(0, 0, w, h).data;
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  const texture = (data, colorSpace) => {
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.colorSpace = colorSpace;
    tex.flipY = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };
  const normals = new Uint8Array(w * h * 4), roughness = rough && new Uint8Array(w * h * 4);
  const k = depth * MOOD.relief;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k;
    const l = 1 / Math.hypot(dx, dy, 1);
    normals[i] = (-dx * l * 0.5 + 0.5) * 255; normals[i + 1] = (dy * l * 0.5 + 0.5) * 255; normals[i + 2] = (l * 0.5 + 0.5) * 255; normals[i + 3] = 255;
    if (roughness) { roughness[i + 1] = (rough[0] + (rough[1] - rough[0]) * at(x, y)) * 255; roughness[i + 3] = 255; }
  }
  return { normalMap: texture(normals, THREE.NoColorSpace), ...(roughness ? { roughnessMap: texture(roughness, THREE.NoColorSpace), roughness: 1 } : {}) };
}
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
// The pile of the carpet, and the seam around each tile.
const carpetRelief = relief(256, 256, (g, w, h, rand) => {
  g.fillStyle = grey(140); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 16000; k++) { g.fillStyle = grey(60 + Math.floor(rand() * 190), 0.6); g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
  g.strokeStyle = grey(10); g.lineWidth = 5; g.strokeRect(0, 0, w, h);
}, ROOM.w, ROOM.d, 1.6, [0.98, 0.8]);
// The grain of the paint, the panelling standing proud of it, its joints and the skirting.
const wallHeight = (g, w, h, rand) => {
  g.fillStyle = grey(120); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26000; k++) { g.fillStyle = grey(90 + Math.floor(rand() * 60), 0.5); g.fillRect(rand() * w, rand() * h, 1.5, 1.5); }
  g.fillStyle = grey(190, 0.9); g.fillRect(0, h * 0.68, w, h * 0.32);
  g.fillStyle = grey(235); g.fillRect(0, h * 0.67, w, 6); g.fillRect(0, h - 14, w, 14);
  g.fillStyle = grey(40);
  for (const x of [0, w / 2]) g.fillRect(x, 0, 3, h);
  for (const x of [w / 4, w * 3 / 4]) g.fillRect(x, h * 0.68 + 6, 2, h);
};
// The pits of the acoustic tiles, and the rails they hang from.
const ceilingRelief = relief(1024, 1024, (g, w, h, rand) => {
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 42000; k++) { g.fillStyle = grey(30, 0.7); g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
  g.strokeStyle = grey(250); g.lineWidth = 7;
  for (let k = 0; k < 8; k++) for (let j = 0; j < 8; j++) g.strokeRect(k * w / 8, j * h / 8, w / 8, h / 8);
}, ROOM.w / 4.8, ROOM.d / 4.8, 2.2);

const carpet = new THREE.MeshStandardMaterial({ map: carpetTex, ...carpetRelief });
const wallMat = (across) => new THREE.MeshStandardMaterial({ map: paint(512, 512, wallPaint, across / 3, 1), roughness: 0.85, ...relief(512, 512, wallHeight, across / 3, 1, 2.4) });
// One material for each wall: each has its own share of the light of the floor (bake).
const walls = { north: wallMat(ROOM.w), south: wallMat(ROOM.w), west: wallMat(ROOM.d), east: wallMat(ROOM.d) };
const ceilingMat = new THREE.MeshStandardMaterial({ map: ceilingTex, roughness: 0.95, ...ceilingRelief });
// Everything solid throws a shadow and takes one, as the kitchen's things do.
const shade = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w, h, d, mat, x, y, z, parent = office) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
};
box(ROOM.w, 0.2, ROOM.d, carpet, 0, -0.1, 0);
box(ROOM.w, 0.2, ROOM.d, ceilingMat, 0, ROOM.h + 0.1, 0);
box(ROOM.w, ROOM.h, 0.2, walls.north, 0, ROOM.h / 2, -HD - 0.1);
box(ROOM.w, ROOM.h, 0.2, walls.south, 0, ROOM.h / 2, HD + 0.1);
box(0.2, ROOM.h, ROOM.d, walls.west, -HW - 0.1, ROOM.h / 2, 0);
box(0.2, ROOM.h, ROOM.d, walls.east, HW + 0.1, ROOM.h / 2, 0);
// Windows on both sides (the city at night, in the rain) and the light panels of the
// ceiling: a row of three every five metres, and one lamp for each row.
const windowMat = new THREE.MeshBasicMaterial({ map: cityTex });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b1a1c, roughness: 0.5, metalness: 0.6 });
const PANEL_ON = new THREE.Color(1.9, 1.75, 1.45), PANEL_RED = new THREE.Color(2.2, 0.5, 0.3), PANEL_OFF = new THREE.Color(0x15140f);
const rows = [];          // { panels: [{ mat, x, lit }], light, power, flickers, phase }
for (let z = -HD + 3; z < HD; z += 5) {
  for (const side of [-1, 1]) {
    box(0.05, 1.5, 3.4, windowMat, side * (HW - 0.04), 1.9, z);
    box(0.03, 1.66, 3.56, frameMat, side * (HW - 0.015), 1.9, z);
    box(0.08, 1.5, 0.06, frameMat, side * (HW - 0.05), 1.9, z);
  }
  const light = new THREE.SpotLight(0xfff0d8, 0, 13, 1.15, 0.9, 2);
  light.position.set(0, ROOM.h - 0.06, z);
  light.target.position.set(0, 0, z);
  light.castShadow = true;
  light.shadow.autoUpdate = false;        // drawn when asked: see frame › shadows
  light.shadow.mapSize.set(512, 512);
  light.shadow.camera.near = 0.3; light.shadow.camera.far = 5;
  light.shadow.bias = -0.002; light.shadow.normalBias = 0.03;
  office.add(light, light.target);
  const panels = [-5, 0, 5].map((x) => {
    const mat = new THREE.MeshBasicMaterial({ color: PANEL_ON });
    box(1.6, 0.04, 0.9, mat, x, ROOM.h - 0.02, z).receiveShadow = false;
    return { mat, x, lit: true };
  });
  rows.push({ panels, light, power: 0, flickers: false, phase: z * 1.7 });
}
{
  let stored = null;
  try { stored = localStorage.getItem(QUALITY_KEY); } catch { /* private mode */ }
  if (params.has('quality')) { stored = params.get('quality'); try { localStorage.setItem(QUALITY_KEY, stored); } catch { /* private mode */ } }
  setTier(stored);
}
// The lamp on the player's head: what the dead panels leave dark, it shows.
const torch = new THREE.SpotLight(0xfff4e0, MOOD.torch, 28, 0.44, 0.7, 1);
torch.position.set(0, 0.1, -0.1);
torch.target.position.set(0, 0.02, -6);
camera.add(torch, torch.target);
// The alarm lamp by the lift, lit from the floor where security comes up.
const beaconMat = new THREE.MeshStandardMaterial({ color: 0x40100c, emissive: 0xff2010, emissiveIntensity: 0 });
const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), beaconMat);
beaconMesh.position.set(1.75, 2.75, -HD + 0.62);
const beacon = new THREE.PointLight(0xff2a12, 0, 12, 1.4);
beacon.position.set(1.75, 2.6, -HD + 1.1);
office.add(beaconMesh, beacon);
// The company on its own walls.
const posterTex = paint(256, 384, (g, w, h, rand) => {
  g.fillStyle = '#3a0d0b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e3b765';
  g.fillRect(84, 150, 88, 96); g.fillRect(74, 246, 108, 10);               // the cup
  g.lineWidth = 12; g.strokeStyle = '#e3b765'; g.beginPath(); g.arc(178, 196, 26, -1.2, 1.2); g.stroke();
  g.fillStyle = '#58c81a'; g.fillRect(92, 158, 72, 14);                    // and what is in it
  g.fillStyle = '#e3b765'; g.font = '900 44px Georgia, serif'; g.textAlign = 'center';
  g.fillText(E.rivalName(state).split(' ')[0], w / 2, 96);
  for (let k = 0; k < 7; k++) {
    const x = rand() * w, len = 80 + rand() * 260;
    const drip = g.createLinearGradient(0, 0, 0, len);
    drip.addColorStop(0, 'rgba(10,6,4,0.55)'); drip.addColorStop(1, 'rgba(10,6,4,0)');
    g.fillStyle = drip; g.fillRect(x, 0, 4 + rand() * 9, len);
  }
});
const posterMat = new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.6 });
for (const [x, z, turn] of [[-5.5, HD - 0.01, Math.PI], [5.5, HD - 0.01, Math.PI], [-5.5, -HD + 0.01, 0], [5.5, -HD + 0.01, 0]]) {
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), posterMat);
  poster.position.set(x, 1.85, z);
  poster.rotation.y = turn;
  poster.receiveShadow = true;
  office.add(poster);
}
// The floor number over the lift, drawn on a canvas.
const plate = document.createElement('canvas');
plate.width = 256; plate.height = 128;
const plateTex = new THREE.CanvasTexture(plate);
plateTex.colorSpace = THREE.SRGBColorSpace;
const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: plateTex }));
plateMesh.position.set(0, 3.02, -HD + 0.52);
office.add(plateMesh);
function drawPlate(n) {
  const g = plate.getContext('2d');
  g.fillStyle = '#120b07'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#e3b765'; g.font = '900 96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 128, 68);
  plateTex.needsUpdate = true;
}
const level = new THREE.Group();      // what changes from floor to floor
office.add(level);

// The light of one floor: the higher, the more panels are dead and the more rows flicker.
const storm = { noise: 0, next: 0, flash: 0, ambient: MOOD.ambient[0], shine: MOOD.reflections[0], beacon: 0, panel: PANEL_ON };
const holeMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
const cableMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.6 });
function dress(n, mood, rand) {
  const top = n === RIVAL.floors, front = n <= MOOD.showcase;
  const fogColor = new THREE.Color(0x05060a).lerp(new THREE.Color(top ? 0x140404 : 0x040a05), mood);
  office.background.copy(fogColor);
  office.fog.color.copy(fogColor);
  office.fog.density = mix(MOOD.fog, mood);
  storm.shine = mix(MOOD.reflections, mood);
  office.environmentIntensity = storm.shine;
  storm.ambient = mix(MOOD.ambient, mood);
  storm.beacon = n >= GUARD.from ? 14 : 0;
  storm.next = time + 3 + rand() * 6;
  storm.noise = time + 5 + Math.random() * 6;       // not from the floor’s seed: the noises do not move its furniture
  storm.flash = 0;
  storm.panel = top ? PANEL_RED : PANEL_ON;
  carpet.color.setHex(0x59636f).lerp(new THREE.Color(0x4a1512), mood);
  for (const m of Object.values(walls)) m.color.setHex(0xffffff).lerp(new THREE.Color(top ? 0x8a5a55 : 0x7d8a78), mood);
  // The CEO keeps his lights on, and red. Below him the ceiling dies floor by floor.
  const lampColor = top ? new THREE.Color(0xff6a48) : new THREE.Color(0xfff0d8).lerp(new THREE.Color(0xc9e6b4), mood);
  rows.forEach((r, k) => {
    let x = 0, lit = 0;
    for (const p of r.panels) {
      p.lit = top || rand() >= mix(MOOD.deadPanels, mood) || front;
      if (p.lit) { x += p.x; lit++; }
    }
    // The row by the lift never dies whole: the way out can always be seen.
    if (!lit && k === 0) { r.panels[1].lit = true; lit = 1; x = 0; }
    r.flickers = lit > 0 && rand() < (top ? 0.4 : mix(MOOD.flicker, mood)) && !front;
    r.power = MOOD.lamp * lit * (top ? 0.7 : 1);
    // A dead row costs nothing: its lamp is not there for the shaders, and it casts no shadow.
    r.light.visible = r.power > 0;
    r.light.shadow.needsUpdate = true;
    r.light.color.copy(lampColor);
    r.light.visible = lit > 0;
    if (lit) { r.light.position.x = x / lit; r.light.target.position.x = x / lit; }
    // Where a panel is dead, sometimes the tile beside it is gone and its cables hang.
    for (const p of r.panels) {
      if (p.lit || rand() > 0.45) continue;
      const hx = p.x + (rand() < 0.5 ? -1.5 : 1.5), hz = r.light.position.z + (rand() - 0.5);
      box(1.2, 0.02, 1.2, holeMat, hx, ROOM.h - 0.005, hz, level).receiveShadow = false;
      for (let c = 0; c < 2; c++) {
        const len = 0.35 + rand() * 0.9;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 5), cableMat);
        cable.position.set(hx + (rand() - 0.5) * 0.8, ROOM.h - len / 2, hz + (rand() - 0.5) * 0.8);
        cable.rotation.z = (rand() - 0.5) * 0.3;
        cable.castShadow = true;
        level.add(cable);
      }
    }
  });
  bake(lampColor);
}
// The light of a floor that has no lamp of its own: what the pools under the lit rows
// send back up to the ceiling and the walls, what the ceiling sends down again, the
// night through the windows, and the dark of the corners. It is worked out once for
// each floor, one small map for each surface, for the room as it stands empty; a row
// that flickers counts for half.
const BAKE = 0.25;        // m for each texel
function bakeMap(across, up) {
  const w = Math.ceil(across / BAKE), h = Math.ceil(up / BAKE);
  const tex = new THREE.DataTexture(new Uint16Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  return tex;
}
// For each surface: its map, the place of (u, v) in the room, and the way it faces.
const baked = [
  { mat: carpet, tex: bakeMap(ROOM.w, ROOM.d), at: (u, v) => [(u - 0.5) * ROOM.w, 0, (0.5 - v) * ROOM.d], n: [0, 1, 0] },
  { mat: ceilingMat, tex: bakeMap(ROOM.w, ROOM.d), at: (u, v) => [(u - 0.5) * ROOM.w, ROOM.h, (v - 0.5) * ROOM.d], n: [0, -1, 0] },
  { mat: walls.north, tex: bakeMap(ROOM.w, ROOM.h), at: (u, v) => [(u - 0.5) * ROOM.w, v * ROOM.h, -HD], n: [0, 0, 1] },
  { mat: walls.south, tex: bakeMap(ROOM.w, ROOM.h), at: (u, v) => [(0.5 - u) * ROOM.w, v * ROOM.h, HD], n: [0, 0, -1] },
  { mat: walls.west, tex: bakeMap(ROOM.d, ROOM.h), at: (u, v) => [-HW, v * ROOM.h, (0.5 - u) * ROOM.d], n: [1, 0, 0] },
  { mat: walls.east, tex: bakeMap(ROOM.d, ROOM.h), at: (u, v) => [HW, v * ROOM.h, (u - 0.5) * ROOM.d], n: [-1, 0, 0] },
];
for (const b of baked) { b.mat.lightMap = b.tex; b.mat.lightMapIntensity = 1; }
const NIGHT = [0.32, 0.42, 0.75];
function bake(lampColor) {
  // Each lit row is a pool on the carpet under it, and a paler one on the ceiling over it.
  const pools = rows.filter((r) => r.power > 0).map((r) => ({ x: r.light.position.x, z: r.light.position.z, power: r.power * (r.flickers ? 0.5 : 1) * MOOD.bounce / MOOD.lamp }));
  const windows = rows.flatMap((r) => [-1, 1].map((side) => ({ x: side * HW, z: r.light.position.z })));
  const toHalf = THREE.DataUtils.toHalfFloat;
  for (const { tex, at, n } of baked) {
    const { width: w, height: h, data } = tex.image;
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
      const [x, y, z] = at((k + 0.5) / w, (j + 0.5) / h);
      let lamp = 0, night = 0;
      for (const p of pools) {
        // From the carpet upwards; and, for the carpet itself, from the ceiling back down.
        const sy = n[1] > 0 ? ROOM.h : 0, up = n[1] > 0 ? -1 : 1;
        const dx = x - p.x, dy = y - sy, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz + 1.5, d = Math.sqrt(d2);
        const leaves = Math.max(0, dy * up) / d, lands = Math.max(0, -(dx * n[0] + dy * n[1] + dz * n[2])) / d;
        lamp += p.power * (n[1] > 0 ? 0.35 : 1) * (leaves * lands * 9 / d2 + 0.06 / (1 + d2 * 0.05));
      }
      for (const win of windows) {
        const dx = x - win.x, dy = y - 1.9, dz = z - win.z, d2 = dx * dx + dy * dy + dz * dz + 1, d = Math.sqrt(d2);
        const leaves = Math.abs(dx) / d, lands = Math.max(0, -(dx * n[0] + dy * n[1] + dz * n[2])) / d;
        night += leaves * lands * 1.6 / d2;
      }
      // The corners: where two surfaces meet, each hides the room from the other.
      const edge = n[1] ? Math.min(HW - Math.abs(x), HD - Math.abs(z)) : Math.min(n[0] ? HD - Math.abs(z) : HW - Math.abs(x), y, ROOM.h - y);
      const open = 1 - 0.6 * Math.exp(-Math.max(0, edge) / 0.45);
      data[i] = toHalf((lamp * lampColor.r + night * NIGHT[0]) * open);
      data[i + 1] = toHalf((lamp * lampColor.g + night * NIGHT[1]) * open);
      data[i + 2] = toHalf((lamp * lampColor.b + night * NIGHT[2]) * open);
      data[i + 3] = toHalf(1);
    }
    tex.needsUpdate = true;
  }
}
// Lightning through the windows, the flicker of the dying rows, the turn of the alarm.
let blackout = 0;         // 0 to 1: how much of the ceiling Brandt has switched off (floor 8)
// The current that fails (config.js › SURGE): `at` is how long it has been out, under 0 with it on.
const surge = { next: Infinity, at: -1, came: false };
let lurkers = 0;          // robots that are not on the floor yet (config.js › LURK)
let lurked = false;       // the player has been told once
// One of them, standing behind the player when the light comes back. With no room there it waits
// for the next failure.
function lurk() {
  if (!lurkers || clearedAt || mode !== 'play') return;
  for (let tries = 0; tries < 40; tries++) {
    // Behind first, then anywhere around.
    const a = player.yaw + (tries < 24 ? (Math.random() - 0.5) * 1.7 : Math.random() * Math.PI * 2), d = mix(LURK.near, Math.random());
    const x = player.x + Math.sin(a) * d, z = player.z + Math.cos(a) * d;
    if (Math.abs(x) > HW - 0.8 || Math.abs(z) > HD - 0.8 || inDesk(x, z, SUIT.radius + 0.1) || enemies.some((e) => !e.dead && Math.hypot(e.x - x, e.z - z) < 1.2)) continue;
    lurkers -= 1;
    const e = spawnSuit(Math.random, false, x, z);
    e.hp = e.max = e.max * LURK.hp;
    e.asleep = false; e.wakeAt = 0; e.red = true; e.lurker = true;
    e.face = Math.atan2(player.x - x, player.z - z);
    e.holder.rotation.y = e.face;
    visor(e);
    sound.sting();
    if (!lurked) { lurked = true; hintEl.textContent = t('That one was not on the floor a moment ago.'); hintUntil = time + 4; }
    return;
  }
}
function ambience(dt) {
  if (time > storm.next) {
    storm.next = time + mix(MOOD.lightning, Math.random());
    storm.flash = 1;
    sound.thunder();
  }
  // Now and then the building is heard by itself.
  if (time > storm.noise) {
    storm.noise = time + mix(MOOD.noises, Math.random());
    if (mode === 'play' && floor < RIVAL.floors) { const heard = floor > MOOD.showcase ? ['printer', 'steps', 'lift', 'knock', 'drag', 'breath'] : ['printer', 'steps', 'lift']; sound[heard[Math.floor(Math.random() * heard.length)]](); }
  }
  storm.flash *= Math.exp(-4 * dt);
  const flash = storm.flash > 0.02 ? storm.flash * (0.55 + 0.45 * Math.sin(time * 50)) : 0;
  // The current fails: out at once, and back in fits that grow longer until it holds.
  if (mode === 'play' && time > surge.next && !(ambush && !ambush.done)) {
    surge.next = time + SURGE.dark + SURGE.back + mix(SURGE.every, Math.random());
    surge.at = 0; surge.came = false;
    sound.cut();
  }
  let cut = 0;
  if (surge.at >= 0) {
    surge.at += dt;
    if (!surge.came && surge.at > SURGE.dark * 0.55) { surge.came = true; lurk(); }
    if (surge.at < SURGE.dark) cut = 1;
    else if (surge.at < SURGE.dark + SURGE.back) cut = Math.sin(surge.at * 61) > 2 * (surge.at - SURGE.dark) / SURGE.back - 1 ? 1 : 0;
    else surge.at = -1;
  }
  torch.intensity = MOOD.torch * (1 - (1 - SURGE.torch) * cut);
  // What the lamps sent back off the floor goes with them (bake), and what shines on things.
  const left = (1 - 0.6 * blackout) * (1 - 0.94 * cut);
  for (const b of baked) b.mat.lightMapIntensity = left;
  office.environmentIntensity = storm.shine * left;
  hemi.intensity = storm.ambient * (1 - 0.75 * blackout) * (1 - 0.92 * cut) + flash * MOOD.lightningPower;
  windowMat.color.setScalar(1 + flash * 7);
  for (const r of rows) {
    let k = 1;
    if (r.flickers) {
      const n = Math.sin(time * 13 + r.phase) + Math.sin(time * 37 + r.phase * 2.3);
      k = Math.sin(time * 0.7 + r.phase) > 0.8 ? 0 : n > -0.7 ? 1 : 0.08;
    }
    k *= (1 - blackout) * (1 - cut);
    r.light.intensity = r.power * k;
    for (const p of r.panels) p.mat.color.copy(p.lit ? storm.panel : PANEL_OFF).multiplyScalar(p.lit ? 0.1 + 0.9 * k : 1);
  }
  const turn = 0.5 + 0.5 * Math.sin(time * 5);
  beacon.intensity = storm.beacon * turn;
  beaconMat.emissiveIntensity = storm.beacon ? 0.3 + 3 * turn : 0;
}

// The face of who speaks: a still of the model (people.js), or the drawing while there is none.
const face = (who, guise) => { const url = models.photo?.(who, guise); return url ? `<img class="talk__art talk__photo" data-who="${who}" alt="" src="${url}">` : portrait(who, guise); };

/* ---- Models ----------------------------------------------------------------- */
const models = {};
const loader = new GLTFLoader();
const load = (name) => loader.loadAsync(new URL(`models/tower/${name}.glb`, document.baseURI).href).then((g) => { models[name] = finish(g.scene); });

// The models come with plain colours and no texture coordinates. Each face gets the
// coordinates of a box laid over it (1 = 1 m), and each material the relief of what it
// is made of, by its name: cloth, wood, moulded plastic, brushed steel, leaves.
const weave = (g, w, h) => {
  g.fillStyle = grey(110); g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    const over = (x + y) / 8 % 2 === 0;
    g.fillStyle = grey(over ? 215 : 150);
    if (over) g.fillRect(x + 1, y + 2, 6, 4); else g.fillRect(x + 2, y + 1, 4, 6);
  }
};
const grain = (g, w, h, rand) => {
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k++) {
    const y = rand() * h, wave = 2 + rand() * 5, phase = rand() * 6;
    g.strokeStyle = grey(40 + Math.floor(rand() * 90), 0.55); g.lineWidth = 0.6 + rand() * 1.6;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 + phase) * wave);
    g.stroke();
  }
};
const pebble = (g, w, h, rand) => {
  g.fillStyle = grey(128); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 2600; k++) { g.fillStyle = grey(70 + Math.floor(rand() * 130), 0.5); g.beginPath(); g.arc(rand() * w, rand() * h, 0.8 + rand() * 1.6, 0, 6.3); g.fill(); }
};
const brushed = (g, w, h, rand) => {
  g.fillStyle = grey(128); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 700; k++) { g.fillStyle = grey(60 + Math.floor(rand() * 140), 0.35); g.fillRect(0, rand() * h, w, 1); }
};
const veins = (g, w, h, rand) => {
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  g.strokeStyle = grey(40, 0.8); g.lineWidth = 2;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rand() - 0.5) * 6, h); g.stroke(); }
};
// [names, relief, how rough where it is low and where it is high]
const FINISHES = [
  [/suit|uniform|cloth|tie|cap|hair|soil/, relief(128, 128, weave, 55, 55, 1.4, [1, 0.72])],
  [/desk_top|grip|baton/, relief(256, 256, grain, 1.3, 9, 1.6, [0.7, 0.42])],
  [/steel|door|frame|brass|belt|badge|lift_back/, relief(128, 128, brushed, 3, 14, 0.5, [0.5, 0.26])],
  [/leaves|stem/, relief(64, 64, veins, 30, 6, 1.6, [0.75, 0.45])],
  [/skin/, relief(128, 128, pebble, 26, 26, 0.35)],
  [/desk_side|monitor|cooler|pot|shoe|boot|wheel|hose|sprayer|shirt/, relief(128, 128, pebble, 22, 22, 0.8)],
];
function boxUv(geo) {
  if (geo.attributes.uv || !geo.attributes.normal) return;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
    else if (ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
    else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// What is round is shaded round: only edges sharper than 40° stay edges.
const rounded = new Map();
function finish(scene) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (!rounded.has(o.geometry)) rounded.set(o.geometry, toCreasedNormals(o.geometry, Math.PI * 40 / 180));
    o.geometry = rounded.get(o.geometry);
    boxUv(o.geometry);
    const m = o.material;
    if (m.userData.finished || m.emissive?.getHex() || m.transparent) return;
    m.userData.finished = true;
    const found = FINISHES.find(([names]) => names.test(m.name));
    if (!found) return;
    const { normalMap, roughnessMap } = found[1];
    m.normalMap = normalMap;
    if (roughnessMap && m.metalness < 0.5) { m.roughnessMap = roughnessMap; m.roughness = 1; }
    m.needsUpdate = true;
  });
  return scene;
}

// A copy of a character with its own materials (they stain) and its limbs hung from a
// pivot at their top, so they swing from the shoulder and the hip.
function rig(model) {
  const body = model.clone(true);
  const own = new Map();
  body.traverse((o) => {
    if (!o.isMesh) return;
    if (!own.has(o.material)) own.set(o.material, o.material.clone());
    o.material = own.get(o.material);
  });
  shade(body);
  body.updateMatrixWorld(true);
  const parts = {};
  for (const name of ['arm_l', 'arm_r', 'leg_l', 'leg_r', 'head', 'body', 'eyes']) {
    const node = body.getObjectByName(name);
    if (!node) continue;
    if (!/arm|leg/.test(name)) { parts[name] = node; continue; }
    const size = new THREE.Box3().setFromObject(node);
    const pivot = new THREE.Group();
    pivot.position.set((size.min.x + size.max.x) / 2, size.max.y, (size.min.z + size.max.z) / 2);
    body.add(pivot);
    pivot.attach(node);
    parts[name] = pivot;
  }
  const holder = new THREE.Group();      // turns to face; the body inside leans and falls
  holder.add(body);
  const stains = [...own.values()].filter((m) => !m.emissive || m.emissive.getHex() === 0).map((m) => ({ m, base: m.color.clone() }));
  const eyes = [...own.values()].find((m) => /_eyes$/.test(m.name)) ?? null;
  return { holder, body, parts, stains, eyes };
}

// Two mugs to copy: the player's coffee, and the green one of the corporates.
let goodMug, toxicMug;
function mugs() {
  goodMug = models.mug.clone(true);
  toxicMug = models.mug.clone(true);
  toxicMug.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'coffee') return;
    o.material = o.material.clone();
    o.material.color.copy(TOXIC);
    o.material.emissive = TOXIC.clone().multiplyScalar(0.6);
  });
  for (const m of [goodMug, toxicMug]) m.scale.setScalar(1.7);
}

/* ---- The lift ---------------------------------------------------------------- */
let lift = null;       // { doorL, doorR, lampMat, open: 0 to 1 }
function buildLift() {
  const model = models.elevator.clone(true);
  model.position.set(0, 0, -HD + 0.25);
  office.add(shade(model));
  const lampNode = model.getObjectByName('lamp');
  let lampMat = null;
  lampNode.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); lampMat = o.material; } });
  lift = { doorL: model.getObjectByName('door_l'), doorR: model.getObjectByName('door_r'), lampMat, open: 0, x0: 0 };
  lift.xL = lift.doorL.position.x;
  lift.xR = lift.doorR.position.x;
}
function liftLamp(green) {
  const c = green ? 0x2fd35a : 0xe2180c;
  lift.lampMat.color.setHex(c);
  lift.lampMat.emissive.setHex(c);
}

/* ---- The world of one floor --------------------------------------------------- */
let mode = 'loading';     // loading, locked, intro, play, dead, lift (between floors), won
let floor = 1;
let noLock = false;       // tests play without the mouse lock
const keys = new Set();
const player = { x: 0, z: 0, yaw: 0, pitch: 0, hp: gear.hp, tank: gear.tank, cool: 0, spraying: false, kx: 0, kz: 0, hurt: 0 };
let desks = [];           // { x, z, hx, hz }
let enemies = [];
let shots = [];           // mugs in the air
let pickups = [];
let props = [];           // what stands on the floor and on the desks, and falls
let clearedAt = 0, wonAt = 0, time = 0;
let shake = 0;            // of the camera, after something heavy lands
let hintUntil = 0;        // a hint that goes away by itself
const stats = { knocked: 0, thrown: 0, chairHits: 0 };   // of this floor, for the tests
let floorAt = 0;          // `time` when this floor was laid
let ambush = null;        // { t0, done } on floor 8, the first time (config.js › AMBUSH)
let beto = null;          // Beto and his cart, once he is on the floor
let betoAt = 0;           // `time` he comes up at, on a later visit to floor 8
let sacks = [];           // his sacks of coffee in the air
let noticed = false;      // the recorded voice has spoken on this floor

// The same floor is laid out the same way every time.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Keeps a circle inside the room and out of the desks.
function pushOut(p, r, throughDesks = false) {
  p.x = clamp(p.x, -HW + r, HW - r);
  p.z = clamp(p.z, -HD + r, HD - r);
  if (throughDesks) return;
  for (const d of desks) {
    const nx = clamp(p.x, d.x - d.hx, d.x + d.hx), nz = clamp(p.z, d.z - d.hz, d.z + d.hz);
    const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const l = Math.sqrt(d2);
      p.x = nx + dx / l * r; p.z = nz + dz / l * r;
    } else if (d.hx - Math.abs(p.x - d.x) < d.hz - Math.abs(p.z - d.z)) p.x = d.x + (p.x < d.x ? -1 : 1) * (d.hx + r);
    else p.z = d.z + (p.z < d.z ? -1 : 1) * (d.hz + r);
  }
}
const inDesk = (x, z, r) => desks.some((d) => Math.abs(x - d.x) < d.hx + r && Math.abs(z - d.z) < d.hz + r);

/* ---- What falls: chairs, plants, dispensers, monitors, papers -------------------- */
// r: how wide it is to walk into. lie: how high its middle rests once it is down.
const KINDS = {
  chair: { r: 0.3, lie: 0.26 }, plant: { r: 0.22, lie: 0.17 }, cooler: { r: 0.24, lie: 0.17 },
  monitor: { r: 0.2, lie: 0.03 }, papers: { r: 0.16, lie: 0 },
};
const HALF = Math.PI / 2;
const stackGeo = new THREE.BoxGeometry(0.3, 0.035, 0.22);
const paperMat = new THREE.MeshStandardMaterial({ color: 0xe9e5d8, roughness: 0.9, side: THREE.DoubleSide });
const tiltQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), tiltAxis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

function place(p) {
  tiltAxis.set(p.ax, 0, p.az);
  tiltQ.setFromAxisAngle(tiltAxis, p.tilt);
  yawQ.setFromAxisAngle(UP, p.yaw);
  p.mesh.quaternion.copy(tiltQ).multiply(yawQ);
  p.mesh.position.set(p.x, p.y + Math.abs(Math.sin(p.tilt)) * p.lie, p.z);
}
// base: the height it rests at (the top of a desk, or 0). down: already on its side.
function addProp(kind, x, z, yaw, base = 0, down = false) {
  const mesh = kind === 'papers' ? new THREE.Mesh(stackGeo, paperMat) : models[kind].clone(true);
  const p = { kind, mesh: shade(mesh), ...KINDS[kind], x, y: base, z, base, yaw, vx: 0, vy: 0, vz: 0, tilt: 0, ax: Math.cos(yaw), az: -Math.sin(yaw), down, air: false, held: null, thrown: 0, wait: 0, gone: false };
  if (down) { p.tilt = HALF; p.ax = Math.cos(yaw * 3); p.az = Math.sin(yaw * 3); }
  level.add(mesh);
  place(p);
  props.push(p);
  return p;
}
// Something walked into it, towards (dx, dz), at `force` m/s.
function knock(p, dx, dz, force) {
  if (p.held || p.gone || p.wait > 0) return;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;
  p.wait = PROP.again;
  if (p.kind === 'papers') {
    p.gone = true;
    level.remove(p.mesh);
    for (let k = 0; k < PROP.sheets; k++) sheet(p.x, p.y + 0.05, p.z, dx * force * 0.5 + (Math.random() - 0.5) * 2.5, 1.5 + Math.random() * 2.5, dz * force * 0.5 + (Math.random() - 0.5) * 2.5);
    stats.knocked++;
    sound.paper();
    return;
  }
  p.vx += dx * force; p.vz += dz * force;
  p.vy = Math.max(p.vy, force * (p.down ? 0.15 : 0.4));
  p.base = 0;
  if (p.down) return;
  p.down = true;
  stats.knocked++;
  sound.crash();
  // It tips over the way it was pushed; a monitor only on its face or its back.
  if (p.kind === 'monitor') { const back = -p.az * dx + p.ax * dz < 0; if (back) { p.ax = -p.ax; p.az = -p.az; } }
  else { p.ax = dz; p.az = -dx; }
}
// Whoever walks sends flying what they walk into, and sweeps the desks they brush.
function trample(who, [lo, hi]) {
  for (const p of props) {
    if (p.held || p.gone || p.wait > 0 || p.thrown || p.y > who.h) continue;
    const dx = p.x - who.x, dz = p.z - who.z;
    if (Math.hypot(dx, dz) > who.r + p.r + (p.y > 0.5 ? who.sweep : 0)) continue;
    knock(p, dx + (Math.random() - 0.5) * 0.5, dz + (Math.random() - 0.5) * 0.5, (lo + Math.random() * (hi - lo)) * (p.down ? 0.5 : 1));
  }
  for (const s of sheets) {
    if (!s.on || !s.flat || Math.hypot(s.x - who.x, s.z - who.z) > who.r + 0.1) continue;
    s.flat = false;
    s.vx = (s.x - who.x) * 3 + (Math.random() - 0.5) * 2; s.vz = (s.z - who.z) * 3 + (Math.random() - 0.5) * 2;
    s.vy = 1 + Math.random() * 1.6;
  }
}
function moveProps(dt) {
  for (const p of props) {
    if (p.gone) continue;
    p.wait -= dt;
    if (p.held) {
      // Over the head of whoever picked it up, legs in the air.
      p.x = p.held.x; p.z = p.held.z; p.y = p.held.h + 0.1; p.tilt = Math.PI;
      place(p);
      continue;
    }
    const lying = Math.round((p.tilt - HALF) / Math.PI) * Math.PI + HALF;
    if (p.y <= p.base + 1e-3 && p.vy <= 0 && Math.abs(p.vx) + Math.abs(p.vz) < 0.05 && (!p.down || Math.abs(p.tilt - lying) < 1e-3)) continue;
    p.vy -= PROP.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.air) p.tilt += 9 * dt;
    else if (p.down) p.tilt += clamp(lying - p.tilt, -7 * dt, 7 * dt);
    if (p.y <= p.base) {
      p.y = p.base;
      if (p.vy < -3) { sound.thud(); p.vy *= -0.25; } else p.vy = 0;
      const drag = Math.exp(-6 * dt);
      p.vx *= drag; p.vz *= drag;
      p.thrown = 0; p.air = false;
    }
    if (Math.abs(p.x) > HW - p.r) { p.x = Math.sign(p.x) * (HW - p.r); p.vx *= -0.4; }
    if (Math.abs(p.z) > HD - p.r) { p.z = Math.sign(p.z) * (HD - p.r); p.vz *= -0.4; }
    if (p.base === 0 && p.y < 0.6) pushOut(p, p.r * 0.8);
    if (p.thrown && p.y > 0.2 && p.y < 2.1 && Math.hypot(player.x - p.x, player.z - p.z) < PLAYER.radius + 0.4) {
      hurtPlayer(p.thrown, p.x - p.vx, p.z - p.vz, CHAIR.knock);
      p.thrown = 0;
      p.vx *= -0.3; p.vz *= -0.3;
      stats.chairHits++;
      shake = Math.max(shake, 0.6);
      sound.crash();
    }
    place(p);
  }
}

// Loose sheets of paper: they come out of a stack that was hit, drift down, and lie
// there until someone walks through them.
const SHEETS = 110;
const sheetMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.21, 0.297), paperMat, SHEETS);
sheetMesh.frustumCulled = false;
sheetMesh.receiveShadow = true;
office.add(sheetMesh);
const sheets = Array.from({ length: SHEETS }, () => ({ on: false, flat: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, flip: 0, sway: 0 }));
let sheetAt = 0;
const sheetEuler = new THREE.Euler(0, 0, 0, 'YXZ'), sheetQ = new THREE.Quaternion(), sheetPos = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function sheet(x, y, z, vx = 0, vy = 0, vz = 0, flat = false) {
  const s = sheets[sheetAt++ % SHEETS];
  Object.assign(s, { on: true, flat, x, y, z, vx, vy, vz, turn: Math.random() * 6.3, flip: Math.random() * 6.3, sway: Math.random() * 6.3 });
}
function moveSheets(dt) {
  sheets.forEach((s, k) => {
    if (s.on && !s.flat) {
      s.vy = Math.max(s.vy - 6 * dt, -1.1);
      const drag = Math.exp(-1.6 * dt);
      s.vx *= drag; s.vz *= drag;
      s.x = clamp(s.x + (s.vx + Math.sin(time * 5 + s.sway) * 0.6) * dt, -HW + 0.2, HW - 0.2);
      s.z = clamp(s.z + (s.vz + Math.cos(time * 4 + s.sway) * 0.6) * dt, -HD + 0.2, HD - 0.2);
      s.y += s.vy * dt;
      s.flip += 6 * dt;
      const rest = (inDesk(s.x, s.z, 0) && s.y > 0.5 ? 0.785 : 0.012) + k * 0.0004;
      if (s.y <= rest && s.vy < 0) { s.y = rest; s.flat = true; }
    }
    sheetPos.set(s.x, s.on ? s.y : -50, s.z);
    sheetEuler.set(s.flat ? -HALF : -HALF + Math.sin(s.flip) * 1.1, s.turn, s.flat ? 0 : Math.cos(s.flip) * 0.6);
    sheetMesh.setMatrixAt(k, dropMatrix.compose(sheetPos, sheetQ.setFromEuler(sheetEuler), ONE));
  });
  sheetMesh.instanceMatrix.needsUpdate = true;
}

// What the coffee leaves on the carpet: it stays for the rest of the floor.
const STAINS = 56;
const stainGeo = new THREE.CircleGeometry(0.5, 18);
const stains = Array.from({ length: STAINS }, () => {
  const m = new THREE.Mesh(stainGeo, new THREE.MeshStandardMaterial({ color: COFFEE, roughness: 0.08, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -HALF;
  m.visible = false;
  m.receiveShadow = true;
  office.add(m);
  return m;
});
let stainAt = 0;
function stain(x, z, color, size = 1) {
  const k = stainAt++ % STAINS, m = stains[k];
  m.material.color.copy(color);
  m.material.emissive.copy(color === TOXIC ? TOXIC : COFFEE).multiplyScalar(color === TOXIC ? 0.35 : 0);
  m.position.set(clamp(x, -HW + 0.4, HW - 0.4), 0.004 + k * 0.0002, clamp(z, -HD + 0.4, HD - 0.4));
  m.rotation.z = Math.random() * 6.3;
  m.scale.set(size * (0.7 + Math.random() * 0.6), size * (0.7 + Math.random() * 0.6), 1);
  m.visible = true;
}

// The visor of an office robot: dark while it sleeps, pale once it is on, green high in the
// tower where the company's coffee has run through it for years, red when Brandt takes over.
function visor(e) {
  const m = e.visor;
  if (!m) return;
  const glow = clamp((floor - MOOD.eyesFrom + 1) / 3, 0, 1);
  m.emissive.copy(e.asleep ? COFFEE : e.red ? ALERT : glow ? TOXIC : PALE);
  m.emissiveIntensity = e.asleep ? 0 : e.red ? 2.6 : glow ? glow * 1.6 : 1.1;
}
function wakeUp(e) {
  e.asleep = false;
  if (e.seated) e.rise = SEATED.rise;        // out of the chair first
  visor(e);
  sound.boot();
}
// How a robot sits: `k` from 0 (standing) to 1 (in the chair, hands on the keyboard).
function sitPose(e, k) {
  const p = e.parts;
  e.holder.position.y = -SEATED.drop * k;
  if (p.leg_l) p.leg_l.rotation.x = -HALF * k;
  if (p.leg_r) p.leg_r.rotation.x = -HALF * k;
  if (p.arm_l) p.arm_l.rotation.x = -1.2 * k;
  if (p.arm_r) p.arm_r.rotation.x = -1.2 * k;
  e.body.rotation.x = 0.1 * k;
}
// A robot that never switches on (config.js › HUSK): in a chair like those that sleep, until it is
// walked into. Not one of the enemies: the floor is cleared without it.
let husks = [];
function spawnHusk(seat) {
  const h = { ...rig(models.suit), x: seat.x, z: seat.z, face: seat.yaw, down: 0, side: seat.side };
  const glass = h.stains.find((s) => s.m.name === 'glasses')?.m;
  if (glass) glass.emissiveIntensity = 0;
  h.holder.position.set(h.x, 0, h.z);
  h.holder.rotation.y = h.face;
  sitPose(h, 1);
  level.add(h.holder);
  husks.push(h);
  return h;
}
function moveHusks(dt) {
  for (const h of husks) {
    if (!h.down) {
      if (Math.hypot(player.x - h.x, player.z - h.z) > HUSK.near) continue;
      h.down = 1e-4;
      sound.crash();
    }
    if (h.down >= HUSK.fall) continue;
    h.down = Math.min(HUSK.fall, h.down + dt);
    // Off the chair sideways, stiff as it sat, and onto the carpet.
    const k = h.down / HUSK.fall;
    h.body.rotation.z = -h.side * HALF * k * k;
    h.holder.position.y = -SEATED.drop * (1 - k) + 0.16 * k;
    h.holder.position.x = h.x + Math.cos(h.face) * h.side * 0.45 * k;
    h.holder.position.z = h.z - Math.sin(h.face) * h.side * 0.45 * k;
  }
}
function spawnSuit(rand, ranged, x, z, chairs = false) {
  const r = rig((ranged ? models.barista : chairs ? models.mover : null) ?? models.suit);
  const e = {
    kind: 'suit', ...r, ranged, chairs, carry: null, hold: 0, seek: 0, chairCool: 1 + rand() * 3,
    x, z, r: SUIT.radius, h: SUIT.height, sweep: PROP.sweep, got: 0,
    hp: (SUIT.hp + SUIT.hpPerFloor * floor) * tough, speed: SUIT.speed + SUIT.speedPerFloor * floor,
    cool: 1 + rand() * 1.5, side: rand() < 0.5 ? -1 : 1, step: rand() * 6, wet: 0, swing: 0, dead: 0,
  };
  e.max = e.hp;
  // The throwers wear a lighter suit: the player can tell them apart.
  if (ranged) for (const s of e.stains) if (s.m.name === 'suit') { s.base.setHex(0x5b5f6b); s.m.color.copy(s.base); }
  e.visor = e.stains.find((s) => s.m.name === 'glasses')?.m ?? null;
  visor(e);
  e.holder.position.set(x, 0, z);
  level.add(e.holder);
  enemies.push(e);
  return e;
}
function spawnGuard(rand, x, z) {
  const r = rig(models.guard);
  const e = {
    kind: 'guard', ...r, x, z, r: GUARD.radius, h: GUARD.height, sweep: PROP.sweep, got: 0,
    hp: (GUARD.hp + GUARD.hpPerFloor * floor) * tough, speed: GUARD.speed + GUARD.speedPerFloor * floor,
    state: 'walk', timer: rand() * GUARD.chargeEvery * 0.6, cool: 1 + rand(), dx: 0, dz: 1, hit: false,
    side: rand() < 0.5 ? -1 : 1, step: rand() * 6, wet: 0, swing: 0, dead: 0,
  };
  e.max = e.hp;
  e.holder.position.set(x, 0, z);
  level.add(e.holder);
  enemies.push(e);
  return e;
}
// The general manager (config.js › MANAGER): at the far end of floor 5, behind his robots.
function spawnManager() {
  const r = rig(models.manager);
  const e = {
    kind: 'manager', ...r, x: 0, z: -HD + 2.5, r: MANAGER.radius, h: MANAGER.height, sweep: PROP.sweep, got: 0,
    hp: MANAGER.hp * tough, speed: MANAGER.speed, cool: MANAGER.boostEvery * 0.5, side: 1, step: 0, wet: 0, swing: 0, dead: 0,
  };
  e.max = e.hp;
  e.holder.position.set(e.x, 0, e.z);
  level.add(e.holder);
  enemies.push(e);
  return e;
}
function spawnCeo() {
  const r = rig(models.ceo);
  const e = {
    kind: 'ceo', ...r, x: 0, z: -HD + 5, r: CEO.radius, h: CEO.height, sweep: PROP.sweep, got: 0, hp: CEO.hp * tough, max: CEO.hp * tough, speed: CEO.speed,
    state: 'chase', timer: 0, cool: 1, dx: 0, dz: 1, hit: false, raged: false, step: 0, wet: 0, swing: 0, dead: 0,
  };
  e.holder.position.set(e.x, 0, e.z);
  level.add(e.holder);
  enemies.push(e);
  return e;
}

// What stands on a desk and beside it. (lx, lz) is a place in the desk's own frame:
// the sitter is at +z.
function furnish(d, turn, rand, mood) {
  const at = (lx, lz) => [d.x + lx * Math.cos(turn) + lz * Math.sin(turn), d.z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  const [cx, cz] = at((rand() - 0.5) * 0.5, 0.8 + rand() * 0.25);
  const chair = addProp('chair', cx, cz, turn + Math.PI + (rand() - 0.5) * 1.2, 0, rand() < MOOD.fallen * mood);
  // Where somebody sits at this desk, facing it: nowhere if its chair is down.
  d.seat = chair.down ? null : { x: cx, z: cz, yaw: Math.atan2(d.x - cx, d.z - cz), side: cx < d.x ? -1 : 1 };
  if (rand() < 0.85) { const [x, z] = at(0.2, -0.1); addProp('monitor', x, z, turn + (rand() - 0.5) * 0.3, 0.77); }
  if (rand() < 0.8) { const [x, z] = at(-0.4, 0.08); addProp('papers', x, z, turn + (rand() - 0.5), 0.79); }
}
// What the people who worked here left (historia.md): a mug grown over, a letter of dismissal nobody
// opened, a photograph of a family, a jacket on the edge of the desk. Never on the floors for visitors.
const trace = (() => {
  const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more });
  const photo = paint(64, 48, (g, w, h) => {
    g.fillStyle = '#b9c7cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#7f8f62'; g.fillRect(0, h * 0.7, w, h * 0.3);
    for (const [x, r, c] of [[18, 7, '#6b3f2a'], [33, 8, '#3b2a24'], [46, 5, '#8a5a3c']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 40 - r * 2.6, r * 0.6, 0, 7); g.fill(); g.fillRect(x - r * 0.7, 40 - r * 2, r * 1.4, r * 2); }
  });
  const letter = paint(64, 40, (g, w, h) => { g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8ad96'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.6); g.lineTo(w, 0); g.stroke(); g.fillStyle = '#9b2a20'; g.fillRect(w - 20, h - 14, 14, 8); });
  const cup = new THREE.CylinderGeometry(0.04, 0.034, 0.09, 14, 1, true), mould = new THREE.CircleGeometry(0.037, 14).rotateX(-Math.PI / 2);
  const flat = new THREE.BoxGeometry(0.22, 0.004, 0.13), frame = new THREE.BoxGeometry(0.17, 0.13, 0.012), picture = new THREE.PlaneGeometry(0.15, 0.11);
  const cloth = new THREE.CapsuleGeometry(0.09, 0.34, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.55, 1.5);
  const m = { cup: mat(0xd9d2c4, { side: THREE.DoubleSide }), mould: mat(0x5d7a45), letter: mat(0xffffff, { map: letter }), frame: mat(0x3a2618), photo: mat(0xffffff, { map: photo }), cloth: mat(0x39424f), };
  const part = (geo, material, y = 0, z = 0) => { const x = new THREE.Mesh(geo, material); x.position.set(0, y, z); x.castShadow = x.receiveShadow = true; return x; };
  return {
    cup: () => new THREE.Group().add(part(cup, m.cup, 0.045), part(mould, m.mould, 0.066)),
    letter: () => new THREE.Group().add(part(flat, m.letter, 0.004)),
    photo: () => { const g = new THREE.Group().add(part(frame, m.frame, 0.066), part(picture, m.photo, 0.066, 0.007)); g.children.forEach((x) => { x.rotation.x = -0.16; }); return g; },
    jacket: () => new THREE.Group().add(part(cloth, m.cloth, 0.04)),
  };
})();
function leftBehind(d, turn, rand) {
  const at = (lx, lz) => [d.x + lx * Math.cos(turn) + lz * Math.sin(turn), d.z - lx * Math.sin(turn) + lz * Math.cos(turn)];
  for (const [kind, share, lx, lz] of [['cup', 0.6, 0.58, 0.12], ['letter', 0.45, -0.08, 0.24], ['photo', 0.5, -0.62, -0.18], ['jacket', 0.25, 0.5, -0.24]]) {
    const yes = rand() < share, spin = (rand() - 0.5) * 0.7;
    if (!yes) continue;
    const o = trace[kind](), [x, z] = at(lx, lz);
    o.position.set(x, 0.775, z);
    o.rotation.y = turn + spin;
    level.add(o);
  }
}
// The generator's light, from the first floor that visitors never saw: two green strips that lead to the lift.
const strips = new THREE.Group();
{
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.1, 0.5) });
  for (const side of [-1, 1]) for (let z = -HD + 1.4; z < HD - 1; z += 2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.9), glow);
    dash.position.set(side * (HW - 0.03), 0.16, z);
    strips.add(dash);
  }
  office.add(strips);
}
// Along the walls: plants nobody waters and the dispensers of the company's coffee.
function alongWalls(rand, plants, coolers) {
  for (let k = 0; k < plants + coolers; k++) {
    for (let tries = 0; tries < 12; tries++) {
      const side = rand() < 0.5 ? -1 : 1, x = side * (HW - 0.5), z = -HD + 2.5 + rand() * (ROOM.d - 4);
      if (props.some((p) => Math.hypot(p.x - x, p.z - z) < 1.2)) continue;
      addProp(k < plants ? 'plant' : 'cooler', x, z, side * -HALF + (rand() - 0.5) * 0.4);
      break;
    }
  }
}

function loadFloor(n) {
  floor = n;
  level.clear();
  enemies = []; shots = []; pickups = []; desks = []; props = []; husks = [];
  clearedAt = 0; wonAt = 0; shake = 0; hintUntil = 0;
  for (const p of puddles) { p.life = 0; p.m.visible = false; }
  burn = 0; burnt = false; touched = false;
  floorAt = time; ambush = null; beto = null; betoAt = 0; sacks = []; noticed = false; blackout = 0;
  // The current fails above the floor of the visitors, and not where the CEO keeps his lights on.
  surge.at = -1; surge.came = false;
  surge.next = n > MOOD.showcase && n < RIVAL.floors ? time + mix(SURGE.first, Math.random()) : Infinity;
  lurkers = n === MANAGER.floor || n === RIVAL.floors ? 0 : LURK.count(n);
  betoLamp.intensity = 0;
  said = []; saying = null; sayEl.hidden = true;
  papers = n === MANAGER.floor ? [story.memos[n - 1], TOWER.manager] : [story.memos[n - 1]];
  readUntil = 0;
  sound.speech.stop();
  sound.speech.near(papers);
  Object.assign(stats, { knocked: 0, thrown: 0, chairHits: 0 });
  for (const s of sheets) s.on = false;
  for (const m of stains) m.visible = false;
  // Two sequences: the desks and the corporates keep their places whatever is added
  // to the rest of the floor.
  const rand = seeded(n * 7919), deco = seeded(n * 104729), left = seeded(n * 60013);
  const mood = (n - 1) / (RIVAL.floors - 1);
  dress(n, mood, deco);
  drawPlate(n);
  strips.visible = n > MOOD.showcase;
  liftLamp(false);
  lift.open = 0;

  if (n < RIVAL.floors) {
    // Desks on a loose grid, each turned one way or the other; the two ends stay clear.
    for (const gx of [-5.6, 0, 5.6]) for (const gz of [-6.5, -1.5, 3.5]) {
      if (rand() < 0.3) continue;
      const turned = rand() < 0.4;
      const d = { x: gx + (rand() - 0.5) * 1.6, z: gz + (rand() - 0.5) * 1.4, hx: turned ? 0.4 : 0.8, hz: turned ? 0.8 : 0.4 };
      const mesh = shade(models.desk.clone(true));
      mesh.position.set(d.x, 0, d.z);
      mesh.rotation.y = (turned ? Math.PI / 2 : 0) + (rand() < 0.5 ? Math.PI : 0);
      level.add(mesh);
      desks.push(d);
      furnish(d, mesh.rotation.y, deco, mood);
      if (n > MOOD.showcase) leftBehind(d, mesh.rotation.y, left);
    }
    alongWalls(deco, 2 + Math.floor(deco() * 3), 1 + Math.floor(deco() * 2));
    for (let k = n <= MOOD.showcase ? 0 : Math.round(MOOD.mess * mood); k > 0; k--) sheet((deco() - 0.5) * (ROOM.w - 1), 0.012 + k * 0.0004, (deco() - 0.5) * (ROOM.d - 1), 0, 0, 0, true);

    // Who is on the floor: throwers first, then those who throw chairs, then those who
    // only hit, and security in the place of the last ones.
    const count = SUIT.count(n);
    const throwers = n >= SUIT.rangedFrom ? Math.round(count * (SUIT.rangedShare + SUIT.rangedSharePerFloor * (n - SUIT.rangedFrom))) : 0;
    const guards = n >= GUARD.from ? Math.min(GUARD.count(n), count - throwers) : 0;
    const byHand = count - throwers - guards;
    const chairs = n >= CHAIR.from ? Math.max(1, Math.round(byHand * CHAIR.share)) : 0;
    for (let k = 0; k < count; k++) {
      let x = 0, z = 0;
      for (let tries = 0; tries < 30; tries++) {
        x = (rand() - 0.5) * (ROOM.w - 2); z = -HD + 2 + rand() * (HD + 1);
        if (!inDesk(x, z, SUIT.radius + 0.1) && !enemies.some((e) => Math.hypot(e.x - x, e.z - z) < 1)) break;
      }
      if (k >= count - guards) spawnGuard(rand, x, z);
      else spawnSuit(rand, k < throwers, x, z, k >= throwers && k < throwers + chairs);
    }
  } else {
    // The CEO's floor: no desks to hide behind, only what he will run through.
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) addProp('chair', side * 3.2, -5 + k * 3, side * HALF + (deco() - 0.5) * 0.6);
    alongWalls(deco, 4, 3);
    spawnCeo();
  }
  if (n === MANAGER.floor) spawnManager();
  // The first time on floor 8 Brandt wakes every robot at once, and more than the floor's own.
  const met = E.sawScene(state, 'beto');
  if (n === AMBUSH.floor && !met) {
    ambush = { t0: time, done: false };
    blackout = 1;
    lurkers = 0;
    const more = seeded(n * 4447);
    for (let k = 0; k < AMBUSH.extra; k++) spawnSuit(more, false, (more() - 0.5) * (ROOM.w - 2), -HD + 2 + more() * 7).extra = true;
  }
  // The robots wait switched off, each turned its own way, and wake one after another.
  const wake = seeded(n * 31337);
  for (const e of enemies) {
    if (e.kind !== 'suit' && e.kind !== 'guard') continue;
    e.asleep = true;
    e.wakeAt = ambush ? 0.5 + wake() * 0.6 : WAKE.first + wake() * WAKE.spread;
    e.face = wake() * Math.PI * 2;
    e.red = Boolean(ambush);
    visor(e);
  }
  // Where the people sat: the robot nearest to a desk waits in its chair, and of the chairs left
  // some hold one that will never switch on. Not on the floor of the ambush, where they all stand.
  const sit = seeded(n * 9173);
  let dead = 0;
  if (!ambush) for (const d of desks) {
    if (!d.seat) continue;
    const roll = sit(), free = enemies.filter((e) => e.kind === 'suit' && e.asleep && !e.seated);
    if (roll < SEATED.share && free.length) {
      const e = free.reduce((a, b) => (Math.hypot(a.x - d.x, a.z - d.z) <= Math.hypot(b.x - d.x, b.z - d.z) ? a : b));
      Object.assign(e, { x: d.seat.x, z: d.seat.z, face: d.seat.yaw, seated: true });
    } else if (dead < HUSK.most && sit() < HUSK.share[0] + (HUSK.share[1] - HUSK.share[0]) * mood) { spawnHusk(d.seat); dead++; }
  }

  Object.assign(player, { x: 0, z: HD - 2, yaw: 0, pitch: 0, hp: gear.hp, tank: gear.tank, cool: 0, spraying: false, kx: 0, kz: 0, hurt: 0, moving: false });
  memoEl.textContent = n === MANAGER.floor ? `${t(story.memos[n - 1])} ${t(TOWER.manager)}` : t(story.memos[n - 1]);
  hintEl.textContent = '';
  if (n >= GUARD.from && n < RIVAL.floors) {
    hintEl.textContent = n === MANAGER.floor ? t('The general manager is on this floor. Bring him down and his robots stop.') : t('Security is on this floor.');
    hintUntil = time + (n === MANAGER.floor ? 6 : 4);
    sound.alarm();
  }
  bossEl.hidden = n < RIVAL.floors && n !== MANAGER.floor;
  bossEl.querySelector('span').textContent = n === MANAGER.floor ? t('The general manager') : t('The CEO');
  // Who is heard as the floor starts: Brandt over the speakers, or face to face on the last.
  // On floor 8 of a tower where Beto is expected, what he orders to keep him out.
  if (n === AMBUSH.floor && met && state.rival.level > 0) say('speakers', TOWER.block[(state.rival.level - 1) % TOWER.block.length]);
  else if (n < RIVAL.floors) say('speakers', TOWER.speakers[n - 1]);
  else say('brandt', story.boss);
  // Beto: already with the player above floor 8; on a later visit to it he comes up after a moment.
  if (n > AMBUSH.floor) {
    spawnBeto(player.x + 1.3, player.z + 0.8, false);
    E.seeScene(state, 'beto');
    if (n === RIVAL.floors) say('beto', TOWER.beto.box);
  } else if (n === AMBUSH.floor && met) betoAt = time + AMBUSH.late;
  drawHud();
}

/* ---- Mugs, the jet, splashes --------------------------------------------------- */
function throwMug(from, x, y, z, vx, vy, vz, damage) {
  const mesh = (from === 'player' ? goodMug : toxicMug).clone(true);
  mesh.position.set(x, y, z);
  level.add(mesh);
  shots.push({ from, mesh, x, y, z, vx, vy, vz, damage, spin: 6 + Math.random() * 6 });
}

const SPLASHES = 28;
const splashes = [];
const splashGeo = new THREE.CircleGeometry(0.5, 14);
for (let k = 0; k < SPLASHES; k++) {
  const m = new THREE.Mesh(splashGeo, new THREE.MeshBasicMaterial({ color: COFFEE, transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  office.add(m);
  splashes.push({ m, life: 0 });
}
let splashAt = 0;
function splash(x, y, z, color, size = 1) {
  const s = splashes[splashAt++ % SPLASHES];
  s.m.material.color.copy(color);
  s.m.position.set(x, Math.max(0.02, y), z);
  // On the floor it lies flat; in the air it faces the player.
  if (y > 0.1) s.m.lookAt(camera.position); else s.m.rotation.set(-Math.PI / 2, 0, 0);
  s.m.visible = true;
  s.life = 1; s.size = size;
  if (y <= 0.1) stain(x, z, color, size * 0.8);
  sound.splash();
}

// Toxic coffee that stays on the carpet for a while (config.js › PUDDLE). Brighter than
// the stain it leaves, and it moves: that is how the two are told apart.
const puddles = [];
const puddleGeo = new THREE.CircleGeometry(1, 28);
for (let k = 0; k < PUDDLE.max; k++) {
  const m = new THREE.Mesh(puddleGeo, new THREE.MeshBasicMaterial({ color: 0x9dff3a, transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.visible = false;
  office.add(m);
  puddles.push({ m, life: 0, age: 0, x: 0, z: 0, r: 0, dps: 0 });
}
let touched = false;      // the player was hurt on this floor
let burn = 0;             // s the player has stood in toxic coffee since its last bite
let burnt = false;        // the hint about it was shown on this floor
function spill(x, z) {
  // A free one, or else the one with the least time left.
  const p = puddles.reduce((a, b) => (b.life < a.life ? b : a));
  Object.assign(p, {
    x: THREE.MathUtils.clamp(x, -HW + 0.2, HW - 0.2), z: THREE.MathUtils.clamp(z, -HD + 0.2, HD - 0.2),
    r: PUDDLE.radius + PUDDLE.radiusPerFloor * floor, life: PUDDLE.life + PUDDLE.lifePerFloor * floor,
    dps: PUDDLE.dps + PUDDLE.dpsPerFloor * floor, age: 0,
  });
  p.m.position.set(p.x, 0.03, p.z);
  p.m.visible = true;
}

const DROPS = 140;
const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0x4a2a12 }), DROPS);
dropMesh.frustumCulled = false;
office.add(dropMesh);
const drops = Array.from({ length: DROPS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
let dropAt = 0;
const dropMatrix = new THREE.Matrix4();

const aim = new THREE.Vector3();
const eye = () => camera.position;

function hurtPlayer(damage, fromX, fromZ, knock = 0) {
  if (mode !== 'play' || damage <= 0) return;
  player.hp -= damage * harsh;
  // The ambush cannot be lost: Beto is on his way up.
  if (ambush && !ambush.done && player.hp < 1) player.hp = 1;
  touched = true;
  player.hurt = 1;
  sound.hurt();
  if (knock) {
    const dx = player.x - fromX, dz = player.z - fromZ, l = Math.hypot(dx, dz) || 1;
    player.kx += dx / l * knock; player.kz += dz / l * knock;
  }
  if (player.hp <= 0) {
    player.hp = 0;
    mode = 'dead';
    hintEl.textContent = t('You are down. Click, or press Enter, to try the floor again.');
  }
}

// The last company: Hugo Brandt falls once, and what gets up is not a man (historia.md, version 3).
const lastOne = state.rival.level % 4 === 3;
function reveal(e) {
  e.second = true;
  e.max *= CEO.second; e.hp = e.max;
  e.state = 'down'; e.timer = 0; e.shut = time + CEO.reveal;
  // The face opens: steel under it, and the eyes of every robot in the building.
  e.parts.head?.traverse((o) => {
    if (!o.isMesh || o.material === e.eyes) return;
    o.material = o.material.clone();
    o.material.color.set(0x8a9099); o.material.metalness = 0.9; o.material.roughness = 0.3;
  });
  e.stains = e.stains.filter((x) => x.m !== e.eyes);
  if (e.eyes) { e.eyes.color.set(0xff2010); e.eyes.emissive?.set(0xff2010); }
  for (const x of e.stains) x.m.color.copy(x.base);
  said = []; saying = null; papers = []; readUntil = 0;
  for (const line of TOWER.truth.up) say('brandt', line);
  hintEl.textContent = t('He gets up. There is nothing behind the face.');
  shake = 1;
  sound.down();
}
function hurtEnemy(e, damage) {
  if (e.dead || e.hp <= 0) return;
  if (e.shut && time < e.shut) return;
  if (e.kind === 'ceo' && e.state === 'tired') damage *= CEO.tiredDamage;
  e.hp -= damage;
  const soaked = 0.75 * (1 - Math.max(0, e.hp) / e.max);
  for (const s of e.stains) s.m.color.copy(s.base).lerp(COFFEE, soaked);
  if (e.hp > 0) return;
  if (e.kind === 'ceo' && lastOne && !e.second) { reveal(e); return; }
  e.dead = 0.001;
  stain(e.x, e.z, COFFEE, 1.8);
  sound.thud();
  if (e.carry) { e.carry.held = null; e.carry.air = true; e.carry = null; }    // the chair comes down with them
  // Security and the manager always leave an espresso; an office robot, sometimes.
  if (e.kind === 'guard' || e.kind === 'manager' || (e.kind === 'suit' && Math.random() < PICKUP.chance)) {
    const mesh = goodMug.clone(true);
    mesh.position.set(e.x, 0.5, e.z);
    level.add(mesh);
    pickups.push({ mesh, x: e.x, z: e.z });
  }
  if (e.kind === 'manager') {
    // Nobody holds the remote: the robots of the floor switch off where they stand.
    for (const o of enemies) if (o !== e && !o.dead) { o.hp = 0; o.dead = 0.001; if (o.carry) { o.carry.held = null; o.carry.air = true; o.carry = null; } }
    sound.down();
  }
  if (e.kind === 'ceo') {
    // The company falls with him: whoever is left gives up.
    for (const o of enemies) if (o !== e && !o.dead) { o.hp = 0; o.dead = 0.001; if (o.carry) { o.carry.held = null; o.carry.air = true; o.carry = null; } }
    if (e.second) {
      // It asks for what it was built to sell, and stops.
      said = []; saying = null;
      for (const line of TOWER.truth.down) say('brandt', line);
      wonAt = time + 6;
      hintEl.textContent = t('It asks for a cup, and shuts down.');
    } else {
      wonAt = time + 2;
      hintEl.textContent = t('The CEO is down.');
    }
  }
}

/* ---- The corporates ------------------------------------------------------------ */
function lob(e, damage, spread = 0) {
  // A mug thrown to land where the player stands now, a little off to the side.
  const T = SUIT.throwTime, y0 = e.h * 0.75;
  const tx = player.x + spread * (player.z - e.z) * 0.25, tz = player.z - spread * (player.x - e.x) * 0.25;
  throwMug('enemy', e.x, y0, e.z, (tx - e.x) / T, (1.2 - y0 + 0.5 * CUP.gravity * T * T) / T, (tz - e.z) / T, damage);
  e.swing = 1;
}

function moveEnemy(e, vx, vz, dt) {
  // Wet, a robot shorts and drags; with the manager's remote pressed, it runs.
  const slow = (e.wet > 0 ? (e.kind === 'guard' ? GUARD.slow : JET.slow) : 1) * (e.boost > 0 ? MANAGER.boost : 1);
  const x0 = e.x, z0 = e.z;
  e.x += vx * slow * dt; e.z += vz * slow * dt;
  pushOut(e, e.r, e.kind === 'ceo');
  const want = Math.hypot(vx, vz) * slow * dt, got = Math.hypot(e.x - x0, e.z - z0);
  // Held by a desk: slide along it.
  if (e.kind !== 'ceo' && e.state !== 'charge' && want > 1e-4 && got < want * 0.4) {
    const l = Math.hypot(vx, vz);
    e.x += -vz / l * e.side * e.speed * dt; e.z += vx / l * e.side * e.speed * dt;
    pushOut(e, e.r);
  }
  e.step += got * 3.2;
  e.got += Math.hypot(e.x - x0, e.z - z0);
  return got;
}

function suitThinks(e, dt, ux, uz, dist) {
  e.cool -= dt;
  if (e.ranged) {
    const [near, far] = SUIT.keep;
    let vx = 0, vz = 0;
    if (dist > far) { vx = ux; vz = uz; }
    else if (dist < near) { vx = -ux; vz = -uz; }
    else { vx = -uz * e.side * 0.6; vz = ux * e.side * 0.6; }
    if (moveEnemy(e, vx * e.speed, vz * e.speed, dt) < 1e-4) e.side = -e.side;
    if (e.cool <= 0 && dist < 16) { e.cool = Math.max(SUIT.throwFastest, SUIT.throwEvery - SUIT.throwFaster * (floor - SUIT.rangedFrom)); lob(e, SUIT.throwDamage + SUIT.throwPerFloor * floor); }
    return;
  }
  if (e.chairs && chairThinks(e, dt, ux, uz, dist)) return;
  if (dist > SUIT.reach) moveEnemy(e, ux * e.speed, uz * e.speed, dt);
  else if (e.cool <= 0) {
    e.cool = SUIT.hitEvery;
    e.swing = 1;
    hurtPlayer(SUIT.hit + SUIT.hitPerFloor * floor, e.x, e.z, 3);
  }
}

// Walks to the nearest chair, lifts it over the head, and throws it to where the player
// stands. Says whether that was this corporate's turn.
function chairThinks(e, dt, ux, uz, dist) {
  if (e.carry) {
    e.hold += dt;
    if (dist > CHAIR.range) moveEnemy(e, ux * e.speed * 0.8, uz * e.speed * 0.8, dt);
    else if (e.hold > CHAIR.windup) hurl(e);
    return true;
  }
  e.chairCool -= dt;
  if (e.chairCool > 0 || dist < CHAIR.far) return false;
  let best = null, near = CHAIR.seek;
  for (const p of props) {
    if (p.kind !== 'chair' || p.held || p.thrown || p.y > 0.05) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < near) { near = d; best = p; }
  }
  e.seek += dt;
  if (!best || e.seek > CHAIR.giveUp) { e.seek = 0; e.chairCool = CHAIR.giveUp; return false; }
  if (near < e.r + best.r + 0.3) {
    Object.assign(best, { held: e, down: true, base: 0, vx: 0, vy: 0, vz: 0, thrown: 0 });
    e.carry = best; e.hold = 0; e.seek = 0;
    return true;
  }
  moveEnemy(e, (best.x - e.x) / near * e.speed, (best.z - e.z) / near * e.speed, dt);
  return true;
}
function hurl(e) {
  const p = e.carry, T = CHAIR.time;
  e.carry = null; e.chairCool = CHAIR.every; e.swing = 1;
  p.held = null; p.air = true; p.wait = PROP.again;
  p.y = e.h + 0.1;
  p.vx = (player.x - e.x) / T; p.vz = (player.z - e.z) / T;
  p.vy = (1 - p.y + 0.5 * PROP.gravity * T * T) / T;
  p.thrown = CHAIR.damage + CHAIR.damagePerFloor * floor;
  stats.thrown++;
  sound.whoosh();
}

// Security walks at the player and hits hard; from a few metres it leans back, then
// charges in a straight line. A desk stops the charge.
function guardThinks(e, dt, ux, uz, dist) {
  e.cool -= dt;
  e.timer += dt;
  if (e.state === 'walk') {
    if (dist > GUARD.reach) moveEnemy(e, ux * e.speed, uz * e.speed, dt);
    else if (e.cool <= 0) {
      e.cool = GUARD.hitEvery; e.swing = 1;
      hurtPlayer(GUARD.hit + GUARD.hitPerFloor * floor, e.x, e.z, GUARD.knock);
      shake = Math.max(shake, 0.5);
    }
    if (e.timer > GUARD.chargeEvery && dist > GUARD.chargeFrom[0] && dist < GUARD.chargeFrom[1]) { e.state = 'windup'; e.timer = 0; sound.roar(); warn(e); }
  } else if (e.state === 'windup') {
    if (e.timer > GUARD.windup) { e.state = 'charge'; e.timer = 0; e.dx = ux; e.dz = uz; e.hit = false; }
  } else {
    const x0 = e.x, z0 = e.z;
    const got = moveEnemy(e, e.dx * GUARD.chargeSpeed, e.dz * GUARD.chargeSpeed, dt);
    if (!e.hit && Math.hypot(player.x - e.x, player.z - e.z) < e.r + PLAYER.radius + 0.2) {
      e.hit = true;
      hurtPlayer(GUARD.chargeDamage, x0, z0, GUARD.chargeKnock);
      shake = Math.max(shake, 0.8);
    }
    const stopped = got < GUARD.chargeSpeed * dt * 0.4;
    if (stopped) { shake = Math.max(shake, 0.4); sound.thud(); }
    if (stopped || e.timer > GUARD.chargeTime) { e.state = 'walk'; e.timer = 0; e.cool = Math.max(e.cool, 0.6); }
  }
}

// The general manager keeps his distance, walks sideways behind his robots and, now and
// then, presses the remote: for a moment every robot awake runs.
function managerThinks(e, dt, ux, uz, dist) {
  const [near, far] = MANAGER.keep;
  let vx = -uz * e.side * 0.5, vz = ux * e.side * 0.5;
  if (dist < near) { vx = -ux; vz = -uz; } else if (dist > far) { vx = ux; vz = uz; }
  if (moveEnemy(e, vx * e.speed, vz * e.speed, dt) < 1e-4) e.side = -e.side;
  if ((e.cool -= dt) > 0) return;
  e.cool = MANAGER.boostEvery;
  e.swing = 1;
  for (const o of enemies) if (o !== e && !o.dead && !o.asleep) o.boost = MANAGER.boostFor;
  sound.boot();
}

function ceoThinks(e, dt, ux, uz, dist) {
  const rage = e.raged ? CEO.rage : 1;
  e.timer += dt;
  e.cool -= dt;
  if (!e.raged && e.hp <= e.max * CEO.phase2) {
    e.raged = true;
    const rand = seeded(Math.floor(time * 1000));
    for (let k = 0; k < CEO.guards; k++) spawnGuard(rand, (k % 2 ? 1 : -1) * (HW - 2), -HD + 2);
    hintEl.textContent = t('Security!');
    sound.alarm();
  }
  if (e.state === 'chase') {
    if (dist > CEO.reach) moveEnemy(e, ux * e.speed * rage, uz * e.speed * rage, dt);
    else if (e.cool <= 0) { e.cool = CEO.slapEvery; e.swing = 1; hurtPlayer(CEO.slap, e.x, e.z, 5); }
    if (e.timer > CEO.chase / rage) { e.state = 'windup'; e.timer = 0; sound.roar(); warn(e); }
  } else if (e.state === 'windup') {
    if (e.timer > CEO.windup / rage) { e.state = 'charge'; e.timer = 0; e.dx = ux; e.dz = uz; e.hit = false; }
  } else if (e.state === 'charge') {
    const x0 = e.x, z0 = e.z;
    const got = moveEnemy(e, e.dx * CEO.chargeSpeed * rage, e.dz * CEO.chargeSpeed * rage, dt);
    if (!e.hit && Math.hypot(player.x - e.x, player.z - e.z) < e.r + PLAYER.radius + 0.25) {
      e.hit = true;
      hurtPlayer(CEO.chargeDamage, x0, z0, 11);
      shake = 1;
    }
    const wall = got < CEO.chargeSpeed * rage * dt * 0.5;
    if (wall || e.timer > CEO.chargeTime) { e.state = 'tired'; e.timer = wall ? -0.6 : 0; if (wall) { splash(e.x, 1.2, e.z, COFFEE, 2.4); shake = Math.max(shake, 0.8); sound.crash(); } }
  } else if (e.state === 'down') {
    if (e.timer > CEO.reveal) { e.state = 'chase'; e.timer = 0; }
  } else if (e.state === 'tired') {
    if (e.timer > CEO.tired / rage) {
      e.timer = 0;
      e.state = 'chase';
      if (e.raged) for (let k = 0; k < CEO.volley; k++) lob(e, CEO.volleyDamage, k - (CEO.volley - 1) / 2);
    }
  }
}

function animate(e, dt) {
  const p = e.parts, walk = Math.sin(e.step);
  e.swing = Math.max(0, e.swing - dt * 3);
  if (e.dead) {
    // Falls back, lies a moment, then sinks through the carpet.
    if (e.seated) { e.seated = false; e.rise = 0; sitPose(e, 0); }
    e.dead += dt;
    e.body.rotation.x = -Math.min(1, e.dead / 0.45) * Math.PI / 2;
    if (e.dead > 1.6) e.holder.position.y = -(e.dead - 1.6) * 0.8;
    return;
  }
  e.holder.position.set(e.x, 0, e.z);
  // Switched off: it stands where it was left, a little bent, looking at nothing.
  if (e.asleep) {
    e.holder.rotation.y = e.face;
    e.body.rotation.x = 0.14;
    if (e.seated) sitPose(e, 1);
    if (e.eyes) e.eyes.emissiveIntensity = 0;
    return;
  }
  // Awake in its chair: it stands up before anything else.
  if (e.rise > 0) { e.holder.rotation.y = e.face; sitPose(e, e.rise / SEATED.rise); return; }
  e.holder.rotation.y = Math.atan2(player.x - e.x, player.z - e.z);
  // Knocked back by a sack of coffee, or upright again.
  if (e.kind === 'suit') e.body.rotation.x = e.stun > 0 ? -0.75 : 0;
  // Its visor stutters while coffee runs through it.
  if (e.visor && e.wet > 0) e.visor.emissiveIntensity = Math.random() < 0.5 ? 0.1 : 2.2; else if (e.visor && e.wet > -0.1) visor(e);
  if (p.leg_l) p.leg_l.rotation.x = walk * 0.55;
  if (p.leg_r) p.leg_r.rotation.x = -walk * 0.55;
  if (p.arm_l) p.arm_l.rotation.x = -walk * 0.45;
  if (p.arm_r) p.arm_r.rotation.x = walk * 0.45 - e.swing * 2.2;
  if (e.carry) { p.arm_l.rotation.x = -2.9; p.arm_r.rotation.x = -2.9; }
  if (e.kind === 'guard') {
    e.body.rotation.x = e.stun > 0 ? -0.6 : e.state === 'windup' ? -0.22 : e.state === 'charge' ? 0.4 : 0;
    if (e.state === 'charge') e.holder.rotation.y = Math.atan2(e.dx, e.dz);
    if (e.eyes) e.eyes.emissiveIntensity = e.state === 'windup' ? 5 : 1.6;
  }
  if (e.kind !== 'ceo') return;
  const shake = e.state === 'windup' ? Math.sin(time * 60) * 0.03 : 0;
  e.body.position.x = shake;
  e.body.rotation.x = e.state === 'charge' ? 0.35 : e.state === 'tired' ? 0.25 + Math.sin(time * 7) * 0.05 : 0;
  if (e.state === 'charge') e.holder.rotation.y = Math.atan2(e.dx, e.dz);
  // The eyes burn brighter before a charge and in the second half.
  if (e.eyes) e.eyes.emissiveIntensity = (e.state === 'windup' ? 4 : e.raged ? 2.4 : 1.4) + Math.sin(time * 12) * 0.5;
}

const THINKS = { suit: suitThinks, guard: guardThinks, manager: managerThinks, ceo: ceoThinks };
// Coffee on the circuits: a spark off the robot. One of the splashes, small and short.
function spark(e) {
  const s = splashes[splashAt++ % SPLASHES];
  s.m.material.color.copy(SPARK);
  s.m.position.set(e.x + (Math.random() - 0.5) * 0.5, e.h * (0.45 + Math.random() * 0.45), e.z + (Math.random() - 0.5) * 0.5);
  s.m.lookAt(camera.position);
  s.m.visible = true;
  s.life = 0.4; s.size = 0.16;
  sound.zap();
}

/* ---- Who speaks: the speakers, Hugo Brandt, Beto ---------------------------------- */
// One line at a time under the middle of the screen, with a small portrait where there is
// somebody to see. A shout goes in front of what was being said.
const sayEl = document.createElement('div');
sayEl.className = 'tower__say';
sayEl.hidden = true;
sayEl.innerHTML = '<div class="talk__portrait" data-say-face></div><div><p class="tower__say-name" data-say-name></p><p class="tower__say-text" data-say-text aria-live="polite"></p></div>';
hud.append(sayEl);
const sayFace = sayEl.querySelector('[data-say-face]'), sayName = sayEl.querySelector('[data-say-name]'), sayText = sayEl.querySelector('[data-say-text]');
const VOICES = {
  speakers: () => [t('Hugo Brandt, over the speakers'), face('brandt', guise)],
  brandt: () => [NAMES.brandt, face('brandt', guise)],
  voice: () => [t('The recorded voice of the building'), ''],
  beto: () => [NAMES.beto, face('beto')],
};
let said = [];            // lines waiting: { who, text, seconds }
let saying = null, sayUntil = 0;
// What the papers of the floor say, still to be read aloud by the narrator: after whoever speaks first.
let papers = [], readUntil = 0;
// How each of them is heard (speech.js): over the speakers, or out of the machine once its face is open.
const MACHINE = new Set([...TOWER.truth.up, ...TOWER.truth.down]);
const heardAs = ({ who, text }) => (who === 'speakers' || who === 'voice' ? 'speakers' : MACHINE.has(text) ? 'machine' : '');
function say(who, text, seconds = SAY.line, shout = false) {
  if (shout) { said.unshift({ who, text, seconds }); saying = null; readUntil = 0; } else said.push({ who, text, seconds });
}
function writeSay() {
  const [name, face] = VOICES[saying.who]();
  sayEl.classList.toggle('has-face', Boolean(face));
  sayEl.classList.toggle('is-speakers', saying.who === 'speakers' || saying.who === 'voice');
  sayFace.innerHTML = face;
  sayFace.dataset.face = saying.who === 'beto' ? 'calm' : 'angry';
  sayName.textContent = name;
  sayText.textContent = t(saying.text);
}
function speak() {
  if (time < (saying ? sayUntil : readUntil)) return;
  saying = said.shift() ?? null;
  sayEl.hidden = !saying;
  if (!saying) {
    // It is on the screen all along (memoEl): with no recording there is nothing to wait for.
    const take = mode === 'play' && papers.length ? sound.speech.say(papers.shift()) : null;
    readUntil = take ? time + take.secs + SAY.breath : 0;
    return;
  }
  writeSay();
  if (saying.who === 'speakers' || saying.who === 'voice') sound.speakers();
  // Said aloud, the line stays for as long as its voice and a breath more.
  const take = sound.speech.say(saying.text, heardAs(saying));
  sayEl.classList.toggle('is-heard', Boolean(take) && !subtitles());
  sayUntil = time + (take ? take.secs + SAY.breath : saying.seconds);
  // It counts from when it sounds: the file may come a moment after the words.
  const line = saying;
  take?.started.then((ok) => {
    if (saying !== line) return;
    if (ok) sayUntil = time + take.secs + SAY.breath; else sayEl.classList.remove('is-heard');
  });
  sound.speech.near(said.map((x) => x.text));
}

/* ---- Beto ------------------------------------------------------------------------ */
// He comes out of the goods lift on the left wall, pushing his cart, and stays behind the
// player's shoulder. Near the cart the tank fills and the player heals; now and then he
// throws a sack of coffee that knocks the robots over; he calls out a charge. Nobody can
// hurt him and nobody tries (config.js › BETO).
const GOODS = { x: -HW + 0.25, z: HD - 7 };
const betoLamp = new THREE.PointLight(0xffd9a0, 0, 11, 1.5);
office.add(betoLamp);
const sackGeo = new THREE.SphereGeometry(0.22, 10, 8);
const sackMat = new THREE.MeshStandardMaterial({ color: 0x9a7d52, roughness: 0.95 });
function spawnBeto(x, z, fromLift) {
  const r = rig(models.beto);
  const cart = shade(models.cart.clone(true));
  cart.position.set(0.1, 0, 0.78);
  r.holder.add(cart);
  beto = { ...r, x, z, r: 0.4, step: 0, face: Math.PI, moving: false, sack: BETO.sackEvery * 0.35, warned: -99 };
  pushOut(beto, beto.r);
  r.holder.position.set(beto.x, 0, beto.z);
  level.add(r.holder);
  betoLamp.intensity = 9;
  if (!fromLift) return;
  // The goods lift he came up in: the same doors as the other one, open, its lamp green.
  const lift2 = shade(models.elevator.clone(true));
  lift2.position.set(GOODS.x, 0, GOODS.z);
  lift2.rotation.y = HALF;
  lift2.getObjectByName('door_l').position.x -= 0.8;
  lift2.getObjectByName('door_r').position.x += 0.8;
  lift2.getObjectByName('lamp').traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(0x2fd35a); o.material.emissive.setHex(0x2fd35a); } });
  level.add(lift2);
}
// Brandt's ambush ends: the lights come half back, the robots that were one too many switch
// off, the rest are knocked over, and the player is on their feet again.
function rescue() {
  ambush.done = true;
  blackout = AMBUSH.dark;
  for (const e of enemies) {
    if (e.dead) continue;
    e.red = false;
    if (e.asleep) wakeUp(e); else visor(e);
    if (e.extra) { e.hp = 0; e.dead = 0.001; } else if (e.kind !== 'ceo') e.stun = BETO.stun * 2;
  }
  player.hp = Math.max(player.hp, gear.hp * AMBUSH.heal);
  spawnBeto(GOODS.x + 1.2, GOODS.z, true);
  said = []; saying = null;
  for (const line of TOWER.beto.arrive) say('beto', line);
  say('beto', TOWER.beto.cart);
  hintUntil = 0; hintEl.textContent = '';
  shake = Math.max(shake, 0.8);
  sound.sack(); sound.ding();
  if (E.seeScene(state, 'beto')) keep();
}
// Where a charge comes from, as the player looks.
function warn(e) {
  if (!beto || time - beto.warned < BETO.warnEvery) return;
  beto.warned = time;
  const dx = e.x - player.x, dz = e.z - player.z, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const ahead = -sin * dx - cos * dz, right = cos * dx - sin * dz;
  const where = Math.abs(right) > Math.abs(ahead) ? (right > 0 ? 'right' : 'left') : ahead > 0 ? 'ahead' : 'behind';
  say('beto', TOWER.beto[where], SAY.shout, true);
}
function betoActs(dt) {
  if (!beto) return;
  // He holds his place with the cart until the player is far, then catches up and stops
  // short: the coffee is where he is, and the player has to step back for it.
  const dx = player.x - beto.x, dz = player.z - beto.z, d = Math.hypot(dx, dz);
  if (d > BETO.leash) beto.moving = true; else if (d < BETO.follow) beto.moving = false;
  if (beto.moving && mode === 'play') {
    const v = BETO.speed * dt;
    beto.x += dx / d * v; beto.z += dz / d * v;
    pushOut(beto, beto.r);
    beto.step += v * 3.2;
    beto.face = Math.atan2(dx, dz);
  } else if (d > 0.5) beto.face = Math.atan2(dx, dz);
  beto.holder.position.set(beto.x, 0, beto.z);
  // Turns the short way round, with the cart in front.
  let turn = beto.face - beto.holder.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  beto.holder.rotation.y += turn * Math.min(1, dt * 8);
  const walk = Math.sin(beto.step), p = beto.parts;
  p.leg_l.rotation.x = walk * 0.5; p.leg_r.rotation.x = -walk * 0.5;
  beto.throwing = Math.max(0, (beto.throwing ?? 0) - dt * 2.5);
  p.arm_l.rotation.x = -1.05; p.arm_r.rotation.x = -1.05 - beto.throwing * 1.8;
  betoLamp.position.set(beto.x, 1.5, beto.z);
  if (mode !== 'play') return;
  if (d < BETO.near) {
    player.hp = Math.min(gear.hp, player.hp + BETO.heal * dt);
    if (!player.spraying) player.tank = Math.min(gear.tank, player.tank + JET.refill * (BETO.refill - 1) * dt);
  }
  // A sack at the robot nearest the player, among those he can reach.
  if ((beto.sack -= dt) > 0) return;
  let target = null, best = 1e9;
  for (const e of enemies) {
    if (e.dead || e.asleep || e.stun > 0 || Math.hypot(e.x - beto.x, e.z - beto.z) > BETO.sackRange) continue;
    const near = Math.hypot(e.x - player.x, e.z - player.z);
    if (near < best) { best = near; target = e; }
  }
  if (!target) return;
  beto.sack = BETO.sackEvery;
  beto.throwing = 1;
  const T = BETO.sackTime, y0 = 1.5, mesh = new THREE.Mesh(sackGeo, sackMat);
  mesh.scale.set(1.2, 0.8, 0.9);
  mesh.castShadow = true;
  level.add(mesh);
  sacks.push({ mesh, x: beto.x, y: y0, z: beto.z, vx: (target.x - beto.x) / T, vy: (0.3 - y0 + 0.5 * CUP.gravity * T * T) / T, vz: (target.z - beto.z) / T });
  sound.whoosh();
}
function moveSacks(dt) {
  for (const k of sacks) {
    k.vy -= CUP.gravity * dt;
    k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
    k.mesh.position.set(k.x, k.y, k.z);
    k.mesh.rotation.x += dt * 5;
    if (k.y > 0.2) continue;
    k.done = true;
    level.remove(k.mesh);
    for (const e of enemies) {
      if (e.dead || Math.hypot(e.x - k.x, e.z - k.z) > BETO.sackRadius + e.r) continue;
      hurtEnemy(e, BETO.sackDamage);
      if (e.kind === 'suit' || e.kind === 'guard') { e.stun = BETO.stun; e.asleep = false; }
    }
    splash(k.x, 0, k.z, COFFEE, 2.4);
    shake = Math.max(shake, 0.5);
    sound.sack();
  }
  sacks = sacks.filter((k) => !k.done);
}

/* ---- One step of the fight ------------------------------------------------------ */
function step(dt) {
  time += dt;
  ambience(dt);
  speak();
  // The recorded voice of the building, once a floor.
  if (!noticed && mode === 'play' && floor < RIVAL.floors && time - floorAt > SAY.notice && !(ambush && !ambush.done)) {
    noticed = true;
    say('voice', TOWER.notices[(floor + state.rival.level) % TOWER.notices.length]);
  }
  if (betoAt && time >= betoAt && mode === 'play') {
    betoAt = 0;
    spawnBeto(GOODS.x + 1.2, GOODS.z, true);
    say('beto', state.rival.level > 0 ? TOWER.beto.again[(state.rival.level - 1) % TOWER.beto.again.length] : TOWER.beto.cart);
    sound.ding();
  }
  shake = Math.max(0, shake - dt * 2.2);
  if (hintUntil && time > hintUntil) { hintUntil = 0; hintEl.textContent = ''; }
  player.moving = false;
  if (mode === 'play') {
    // Walk.
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const l = Math.hypot(f, s) || 1, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    player.x += ((-sin * f + cos * s) / l * PLAYER.speed + player.kx) * dt;
    player.z += ((-cos * f - sin * s) / l * PLAYER.speed + player.kz) * dt;
    player.kx *= Math.exp(-6 * dt); player.kz *= Math.exp(-6 * dt);
    pushOut(player, PLAYER.radius);
    player.moving = Boolean(f || s);

    // The jet: drains the tank, soaks everyone in its cone.
    player.cool -= dt;
    const spray = player.spraying && player.tank > 0;
    sound.jet(spray);
    player.tank = clamp(player.tank + (spray ? -JET.drain : JET.refill) * dt, 0, gear.tank);
    if (spray) {
      for (const e of enemies) {
        if (e.dead) continue;
        const to = new THREE.Vector3(e.x - player.x, e.h * 0.55 - PLAYER.eye, e.z - player.z);
        const dist = to.length();
        if (dist > JET.range + e.r) continue;
        if (to.angleTo(aim) < JET.cone + Math.atan2(e.r, dist)) { hurtEnemy(e, JET.dps * gear.jet * dt); e.wet = 0.25; }
      }
      for (let k = 0; k < 3; k++) {
        const d = drops[dropAt++ % DROPS];
        d.life = JET.range / 16;
        d.x = player.x + aim.x * 0.5; d.y = PLAYER.eye - 0.25 + aim.y * 0.5; d.z = player.z + aim.z * 0.5;
        d.vx = aim.x * 16 + (Math.random() - 0.5) * 1.6; d.vy = aim.y * 16 + (Math.random() - 0.5) * 1.6 + 1; d.vz = aim.z * 16 + (Math.random() - 0.5) * 1.6;
      }
    }

    // Lying on the floor: an espresso heals.
    for (const p of pickups) {
      if (p.taken || Math.hypot(p.x - player.x, p.z - player.z) > 0.9 || player.hp >= gear.hp) continue;
      p.taken = true;
      level.remove(p.mesh);
      player.hp = Math.min(gear.hp, player.hp + gear.heal);
    }
    pickups = pickups.filter((p) => !p.taken);

    // Standing in toxic coffee: it bites every half second, the worst puddle underfoot.
    const under = puddles.reduce((worst, p) => (p.life > 0 && p.dps > worst && Math.hypot(p.x - player.x, p.z - player.z) < p.r ? p.dps : worst), 0);
    if (!under) burn = 0;
    else if ((burn += dt) >= PUDDLE.every) {
      burn -= PUDDLE.every;
      hurtPlayer(under * gear.boots * PUDDLE.every, player.x, player.z);
      if (!burnt && mode === 'play' && !clearedAt) { burnt = true; hintEl.textContent = t('Toxic coffee on the floor burns: step out of it.'); hintUntil = time + 4; }
    }
  }

  // The corporates think only while the player stands.
  for (const e of enemies) {
    e.wet -= dt;
    e.got = 0;
    if (!e.dead && mode === 'play') {
      const dx = player.x - e.x, dz = player.z - e.z, dist = Math.hypot(dx, dz) || 1e-6;
      // Its turn to wake, or the player came close, or coffee hit it.
      if (e.asleep && (time - floorAt > e.wakeAt || dist < WAKE.near || e.hp < e.max)) wakeUp(e);
      if (e.boost > 0) e.boost -= dt;
      if (e.rise > 0) { if ((e.rise -= dt) <= 0) { e.rise = 0; e.seated = false; sitPose(e, 0); } }
      else if (e.stun > 0) {
        e.stun -= dt;
        if (e.kind === 'guard' && e.state !== 'walk') { e.state = 'walk'; e.timer = 0; }
      } else if (!e.asleep) {
        THINKS[e.kind](e, dt, dx / dist, dz / dist, dist);
        // Their way through the office: what they walk into goes flying.
        if (e.got > 1e-4) trample(e, PROP.kick[e.kind]);
      }
      if (e.wet > 0 && (e.kind === 'suit' || e.kind === 'guard') && Math.random() < dt * 9) spark(e);
    }
    animate(e, dt);
  }
  if (player.moving) trample({ x: player.x, z: player.z, r: PLAYER.radius, h: PLAYER.eye, sweep: 0 }, PROP.kick.player);
  moveProps(dt);
  moveSheets(dt);
  moveHusks(dt);
  // Nobody stands inside anybody.
  for (let a = 0; a < enemies.length; a++) for (let b = a + 1; b < enemies.length; b++) {
    const p = enemies[a], q = enemies[b];
    if (p.dead || q.dead) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1e-6, over = p.r + q.r - d;
    if (over <= 0) continue;
    // The CEO is not moved by anybody, and neither is a robot in its chair.
    const sits = (e) => e.seated && (e.asleep || e.rise > 0);
    const fixedP = p.kind === 'ceo' || sits(p), fixedQ = q.kind === 'ceo' || sits(q);
    if (fixedP && fixedQ) continue;
    const pm = fixedP ? 0 : fixedQ ? 1 : 0.5;
    p.x -= dx / d * over * pm; p.z -= dz / d * over * pm;
    q.x += dx / d * over * (1 - pm); q.z += dz / d * over * (1 - pm);
  }
  for (const e of enemies) if (e.dead > 3) level.remove(e.holder);
  enemies = enemies.filter((e) => !(e.dead > 3));

  // Mugs in the air.
  for (const m of shots) {
    m.vy -= CUP.gravity * dt;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    m.mesh.position.set(m.x, m.y, m.z);
    m.mesh.rotation.x += m.spin * dt; m.mesh.rotation.z += m.spin * 0.6 * dt;
    const color = m.from === 'player' ? COFFEE : TOXIC;
    if (m.from === 'player') {
      const e = enemies.find((o) => !o.dead && m.y > 0 && m.y < o.h && Math.hypot(o.x - m.x, o.z - m.z) < o.r + 0.14);
      if (e) { hurtEnemy(e, m.damage); m.done = true; splash(m.x, m.y, m.z, color, 1.2); continue; }
    } else if (m.y > 0.2 && m.y < 1.95 && Math.hypot(player.x - m.x, player.z - m.z) < PLAYER.radius + 0.12) {
      hurtPlayer(m.damage, m.x - m.vx, m.z - m.vz, 2);
      m.done = true;
      continue;
    }
    const wall = Math.abs(m.x) > HW || Math.abs(m.z) > HD;
    if (m.y <= 0.02 || wall || (m.y < 0.8 && inDesk(m.x, m.z, 0))) {
      m.done = true;
      splash(m.x, wall ? m.y : m.y < 0.1 ? 0 : 0.8, m.z, color, m.y <= 0.02 ? 1.6 : 1);
      if (m.from !== 'player' && m.y <= 0.02 && !wall) spill(m.x, m.z);
    }
  }
  for (const m of shots) if (m.done) level.remove(m.mesh);
  shots = shots.filter((m) => !m.done);

  // Drops of the jet, splashes on what was hit.
  drops.forEach((d, k) => {
    if (d.life > 0) {
      d.life -= dt;
      d.vy -= 9 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 0.03 || Math.abs(d.x) > HW || Math.abs(d.z) > HD) d.life = 0;
    }
    dropMatrix.makeTranslation(d.x, d.life > 0 ? d.y : -50, d.z);
    dropMesh.setMatrixAt(k, dropMatrix);
  });
  dropMesh.instanceMatrix.needsUpdate = true;
  for (const s of splashes) {
    if (s.life <= 0) continue;
    s.life -= dt * 0.7;
    s.m.material.opacity = Math.max(0, s.life) * 0.85;
    s.m.scale.setScalar(s.size * (1.6 - s.life * 0.9));
    if (s.life <= 0) s.m.visible = false;
  }
  for (const p of puddles) {
    if (p.life <= 0) continue;
    p.life -= dt; p.age += dt;
    // It spreads as it lands, shimmers while it lasts and sinks into the carpet in its last second.
    p.m.scale.setScalar(p.r * Math.min(1, 0.3 + p.age * 3.5));
    p.m.material.opacity = Math.min(1, Math.max(0, p.life)) * (0.5 + 0.14 * Math.sin(time * 7 + p.x * 3));
    if (p.life <= 0) p.m.visible = false;
  }
  pickups.forEach((p) => { p.mesh.rotation.y += dt * 2; p.mesh.position.y = 0.45 + Math.sin(time * 3) * 0.08; });

  betoActs(dt);
  moveSacks(dt);
  // The floor is cleared: the lift opens, and stepping into it goes up.
  const standing = enemies.some((e) => !e.dead);
  // The ambush of floor 8 ends when the player is nearly down, or held out, or won it anyway.
  if (ambush && !ambush.done && mode === 'play' && (player.hp <= gear.hp * AMBUSH.rescueAt || time - ambush.t0 > AMBUSH.rescueAfter || !standing)) rescue();
  if (mode === 'play' && floor < RIVAL.floors && !standing) {
    if (!clearedAt) { clearedAt = time; liftLamp(true); hintUntil = 0; hintEl.textContent = floor === MANAGER.floor ? t('The general manager is down: his robots stop. Take the lift.') : t('Floor cleared. Take the lift.'); sound.ding(); }
    if (lift.open > 0.9 && Math.abs(player.x) < 0.8 && player.z < -HD + 1.1) goUp();
  }
  lift.open = clamp(lift.open + (clearedAt ? dt : -dt) * 1.4, 0, 1);
  lift.doorL.position.x = lift.xL - lift.open * 0.8;
  lift.doorR.position.x = lift.xR + lift.open * 0.8;
  if (wonAt && time >= wonAt && mode === 'play') win();

  player.hurt = Math.max(0, player.hurt - dt * 1.8);
}

/* ---- Between two floors: one of three ------------------------------------------------ */
const perksEl = document.createElement('div');
perksEl.className = 'tower__perks';
perksEl.hidden = true;
hud.append(perksEl);
let offer = [];
// The lift waits while the player picks. Nothing is saved until then: leaving now repeats the floor.
function goUp() {
  if (mode !== 'play') return;
  mode = 'perk';
  player.spraying = false;
  const rand = seeded(floor * 31 + state.rival.level * 977 + 5);
  const pool = [...PERKS];
  offer = [];
  while (offer.length < PERK.offer && pool.length) offer.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  drawPerks();
  perksEl.hidden = false;
  document.exitPointerLock?.();
}
function drawPerks() {
  perksEl.innerHTML = `<p class="tower__perks-title">${t('Floor cleared. Pick one for the way up: 1, 2 or 3.')}</p>`
    + offer.map((d, k) => `<button type="button" class="tower__perk" data-perk="${k}"><b>${k + 1} · ${t(d.name)}</b><span>${t(d.text)}</span></button>`).join('');
}
function pick(k) {
  if (mode !== 'perk' || !offer[k]) return false;
  state.rival.perks.push(offer[k].id);
  perksEl.hidden = true;
  equip();
  if (!noLock) canvas.requestPointerLock?.();
  rise();
  return true;
}
perksEl.addEventListener('click', (e) => { const b = e.target.closest('[data-perk]'); if (b) pick(Number(b.dataset.perk)); });
function rise() {
  mode = 'lift';
  if (floor === MANAGER.floor && !touched) E.grant(state, 'untouched');
  E.clearFloor(state, floor);
  keep();
  fade.classList.add('is-on');
  setTimeout(() => {
    loadFloor(floor + 1);
    mode = 'play';
    fade.classList.remove('is-on');
  }, 450);
}

function win() {
  mode = 'won';
  E.clearFloor(state, RIVAL.floors);
  keep();
  document.exitPointerLock?.();
  showPanel();
  sound.speech.say(story.won);
}

/* ---- Screen ---------------------------------------------------------------------- */
// Called every frame: the page is written to only when what it shows has changed.
const shown = new Map();
function show(el, key, value) {
  if (shown.get(el) === value) return;
  shown.set(el, value);
  if (key === 'text') el.textContent = value; else el.style[key] = value;
}
function drawHud() {
  show(floorEl, 'text', t('Floor {n} of {floors}', { n: floor, floors: RIVAL.floors }));
  let left = 0;
  for (const e of enemies) if (!e.dead) left++;
  show(leftEl, 'text', left ? t('{n} left', { n: left }) : '');
  show(hpEl, 'transform', `scaleX(${(player.hp / gear.hp).toFixed(3)})`);
  show(tankEl, 'transform', `scaleX(${(player.tank / gear.tank).toFixed(3)})`);
  show(hurtEl, 'opacity', Math.max(player.hurt, player.hp < 30 ? 0.35 : 0).toFixed(2));
  const ceo = enemies.find((e) => e.kind === 'ceo' || e.kind === 'manager');
  if (ceo) show(bossHpEl, 'transform', `scaleX(${(Math.max(0, ceo.hp) / ceo.max).toFixed(3)})`);
}

// The panel over the game: before the first floor, when the tower is closed, at the end.
function showPanel() {
  const texts = {
    loading: ['The {name} tower', 'Loading the tower…'],
    locked: ['The {name} tower', 'The doors are shut. The tower opens once you buy {name} in the shop of the kitchen.'],
    intro: ['The {name} tower', story.intro],
    won: ['{name} is yours', story.won],
  }[mode];
  panel.hidden = !texts;
  hud.hidden = Boolean(texts);
  root.classList.toggle('is-playing', !texts);
  if (!texts) return;
  titleEl.textContent = t(texts[0], { name: E.rivalName(state) });
  storyEl.textContent = t(texts[1], { name: E.rivalName(state), x: RIVAL.bonus });
  goEl.hidden = mode !== 'intro';
  goEl.textContent = floor > 1 ? t('Go up to floor {n}', { n: floor }) : t('Go up');
  leaveEl.hidden = mode === 'intro' || mode === 'loading';
}
window.I18N.onChange(() => {
  showPanel();
  settings.relabel();
  if (!hud.hidden) { memoEl.textContent = t(story.memos[floor - 1]); drawHud(); if (saying) writeSay(); }
  if (!perksEl.hidden) drawPerks();
});

function start() {
  if (mode !== 'intro') return;
  street.remove(camera);
  office.add(camera);
  camera.remove(kit);
  camera.add(hands);
  loadFloor(floor);
  mode = 'play';
  showPanel();
}
function retry() {
  if (mode !== 'dead') return;
  loadFloor(floor);
  mode = 'play';
}

/* ---- Hands: the sprayer on the right, the next mug on the left -------------------- */
const hands = new THREE.Group();
const kit = new THREE.Group();        // on the panel: the tower behind, the gear in front
let handMug = null, handSprayer = null;
function buildHands() {
  handSprayer = models.sprayer.clone(true);
  handSprayer.rotation.y = Math.PI;                 // the model points to +Z, the camera looks to -Z
  handSprayer.scale.setScalar(0.8);
  handSprayer.position.set(0.3, -0.32, -0.5);
  handMug = goodMug.clone(true);
  handMug.scale.setScalar(1);
  handMug.position.set(-0.34, -0.3, -0.6);
  hands.add(handSprayer, handMug);
  const tank = models.tank.clone(true), spr = models.sprayer.clone(true), mug = goodMug.clone(true);
  tank.position.set(0, -0.35, 0); tank.rotation.y = Math.PI;
  spr.position.set(0.55, 0, 0.1); spr.rotation.y = Math.PI * 0.75;
  mug.position.set(-0.5, -0.3, 0.15);
  kit.add(tank, spr, mug);
  kit.position.set(1.15, -0.55, -2.2);
}

/* ---- Input ------------------------------------------------------------------------ */
let held = false;            // the tests stop the floor between two calls (towerDebug.hold)
const locked = () => noLock || document.pointerLockElement === canvas;
goEl.addEventListener('click', () => { sound.wake(); start(); canvas.requestPointerLock?.(); });
canvas.addEventListener('click', () => {
  sound.wake();
  if (mode === 'dead') retry();
  if (!locked() && (mode === 'play' || mode === 'dead')) canvas.requestPointerLock?.();
});
// Freeing the mouse is the pause of this page: the fight waits while the card is open.
const settings = optionsCard(root, t, { free: () => document.exitPointerLock?.(), closed: () => { if (mode === 'play') canvas.requestPointerLock?.()?.catch?.(() => {}); } });
$('options').addEventListener('click', () => { sound.wake(); settings.open(true); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function fire() {
  if (mode !== 'play' || player.cool > 0) return;
  player.cool = CUP.cooldown * gear.quick;
  const e3 = eye();
  throwMug('player', e3.x + aim.x * 0.5, e3.y - 0.15 + aim.y * 0.5, e3.z + aim.z * 0.5, aim.x * CUP.speed, aim.y * CUP.speed + CUP.lift, aim.z * CUP.speed, CUP.damage * gear.cup);
}
canvas.addEventListener('mousedown', (e) => {
  if (!locked()) return;
  if (e.button === 0) fire();
  if (e.button === 2) player.spraying = true;
});
window.addEventListener('mouseup', (e) => { if (e.button === 2) player.spraying = false; });
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || mode !== 'play') return;
  player.yaw -= e.movementX * 0.0022 * option('look');
  player.pitch = clamp(player.pitch - e.movementY * 0.0022 * option('look'), -1.4, 1.4);
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Enter' && mode === 'dead') { retry(); return; }
  if (mode === 'perk' && /^(Digit|Numpad)[1-9]$/.test(e.code)) { pick(Number(e.code.slice(-1)) - 1); return; }
  if (e.code === 'KeyR') player.spraying = true;
  if (e.code === 'KeyM' && !e.repeat) sound.toggle();
  if (e.code === 'KeyO' && !e.repeat) settings.open(true);
  keys.add(e.code);
});
document.addEventListener('keyup', (e) => {
  if (e.code === 'KeyR') player.spraying = false;
  keys.delete(e.code);
});
window.addEventListener('blur', () => { keys.clear(); player.spraying = false; });
document.addEventListener('visibilitychange', () => {
  sound.hush(document.hidden);
  if (document.hidden && mode !== 'loading' && mode !== 'locked') keep();
});

/* ---- The loop ---------------------------------------------------------------------- */
let last = performance.now();
let shadowTurn = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  measure((now - last) / 1000);
  last = now;
  lensPass.update(dt);
  if (mode === 'loading' || mode === 'locked' || mode === 'intro' || mode === 'won') {
    // The tower from the street, the camera walking slowly around it.
    const a = now / 9000;
    camera.position.set(Math.sin(a) * 62, 9, Math.cos(a) * 62);
    camera.lookAt(0, 21, 0);
    sound.music(mode === 'won' ? null : 'tower');
    draw(street);
    return;
  }
  camera.position.set(player.x, PLAYER.eye, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.getWorldDirection(aim);
  // The game waits while the mouse is free: Esc is the pause.
  const paused = mode === 'play' && (held || !locked() || settings.shown());
  sound.music(enemies.some((e) => !e.dead && (e.kind === 'ceo' || e.kind === 'manager')) ? 'boss' : 'tower');
  if (!paused) step(dt);
  if (paused) sound.jet(false);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake * 0.14;
    camera.position.y += (Math.random() - 0.5) * shake * 0.14;
    camera.rotation.z = (Math.random() - 0.5) * shake * 0.03;
  }
  if (mode === 'play') {
    if (paused) hintEl.textContent = t('Paused. Click to go on.');
    else if (hintEl.textContent === t('Paused. Click to go on.')) hintEl.textContent = '';
  }
  handMug.visible = player.cool <= 0.15;
  handSprayer.position.z = -0.5 + (player.spraying && player.tank > 0 ? Math.sin(now / 30) * 0.006 : 0);
  // Shadows: the row over the player every frame, and one of the others in turn. What
  // moves far away has its shadow a few frames late, where nobody can tell.
  let near = null;
  for (const r of rows) if (r.light.visible && (!near || Math.abs(r.light.position.z - player.z) < Math.abs(near.light.position.z - player.z))) near = r;
  if (near) near.light.shadow.needsUpdate = true;
  rows[shadowTurn++ % rows.length].light.shadow.needsUpdate = true;
  drawHud();
  draw(office);
}

/* ---- Start -------------------------------------------------------------------------- */
showPanel();
requestAnimationFrame(frame);
// The people are the café's (people.js): one body, dressed for each part.
Promise.all([loadCast(guise).then((cast) => Object.assign(models, cast)), ...['cart', 'mug', 'sprayer', 'tank', 'desk', 'chair', 'monitor', 'plant', 'cooler', 'elevator', 'tower'].map(load)]).then(() => {
  street.add(models.tower, camera);
  mugs();
  buildLift();
  buildHands();
  camera.add(kit);
  floor = Math.min(RIVAL.floors, state.rival.floor + 1);
  mode = state.rival.bought ? 'won' : state.rival.paid ? 'intro' : 'locked';
  showPanel();
  // The first time at its doors, the narrator says what this tower is.
  if (mode === 'intro' && floor === 1) {
    sound.wake();
    Promise.all([sound.running(), sound.speech.ready]).then(() => { if (mode === 'intro') sound.speech.say(story.intro); });
  }
  if (DEV) {
    // Tests and tuning: document.querySelector('[data-tower]').towerDebug
    root.towerDebug = {
      mode: () => mode, floor: () => floor, state: () => state,
      player: () => ({ ...player }),
      husks: () => husks.map((h) => ({ x: h.x, z: h.z, down: h.down > 0 })),
      enemies: () => enemies.filter((e) => !e.dead).map((e) => ({ kind: e.kind, asleep: Boolean(e.asleep), seated: Boolean(e.seated), stunned: e.stun > 0, boosted: e.boost > 0, extra: Boolean(e.extra), lurker: Boolean(e.lurker), ranged: Boolean(e.ranged), chairs: Boolean(e.chairs), carrying: Boolean(e.carry), hp: e.hp, x: e.x, z: e.z, state: e.state })),
      shots: () => shots.length,
      puddles: () => puddles.filter((p) => p.life > 0).map((p) => ({ x: p.x, z: p.z, r: p.r, life: p.life, dps: p.dps })),
      spill,
      props: () => props.filter((p) => !p.gone).map((p) => ({ kind: p.kind, down: p.down, held: Boolean(p.held), x: p.x, y: p.y, z: p.z })),
      stats: () => ({ ...stats, sheets: sheets.filter((s) => s.on).length, stains: stains.filter((m) => m.visible).length }),
      lights: () => rows.map((r) => ({ lit: r.panels.filter((q) => q.lit).length, flickers: r.flickers })),
      quality: () => ({ ...quality }), degrade, setTier,
      inside: () => ({ THREE, renderer, composer, office, rows, torch, beacon, hemi, aoPass, lensPass, camera }),
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
      heal() { player.hp = gear.hp; },
      beto: () => (beto ? { x: beto.x, z: beto.z, sack: beto.sack } : null), ambush: () => (ambush ? { ...ambush } : null), blackout: () => blackout,
      said: () => ({ now: saying ? { who: saying.who, text: saying.text } : null, waiting: said.map((x) => x.who), shown: sayEl.hidden ? null : { name: sayName.textContent, text: sayText.textContent } }),
      sacks: () => sacks.length, alone() { if (beto) level.remove(beto.holder); beto = null; betoAt = 0; betoLamp.intensity = 0; }, wake() { for (const e of enemies) if (e.asleep) wakeUp(e); },
      gear: () => ({ ...gear }), equip, rank: () => rank, offer: () => offer.map((d) => d.id), pick, touched: () => touched,
      surge: () => ({ in: surge.next - time, at: surge.at, lurkers, torch: torch.intensity, ambient: hemi.intensity }), fail(seconds = 0) { surge.next = time + seconds; },
      start() { noLock = true; start(); }, hold(on) { held = on; },
      retry,
      step(seconds, dt = 1 / 60) { for (let s = 0; s < seconds; s += dt) step(dt); drawHud(); },
      look(x, z, y = 1) { player.yaw = Math.atan2(-(x - player.x), -(z - player.z)); player.pitch = Math.atan2(y - PLAYER.eye, Math.hypot(x - player.x, z - player.z)); camera.position.set(player.x, PLAYER.eye, player.z); camera.rotation.set(player.pitch, player.yaw, 0); camera.getWorldDirection(aim); },
      move(x, z) { player.x = x; player.z = z; },
      fire, spray(on) { player.spraying = on; },
      hurt: (n) => hurtPlayer(n, player.x, player.z + 1),
      hit(index, damage) { const e = enemies.filter((o) => !o.dead)[index]; if (e) hurtEnemy(e, damage); },
      killAll() { for (const e of enemies) hurtEnemy(e, 1e9); },
    };
  }
}).catch((err) => {
  statusEl.textContent = t('The tower could not load.');
  console.error(err);
});
