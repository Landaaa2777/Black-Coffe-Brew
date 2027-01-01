// What floats, rolls and flies off the beach: the breakers, a few boats, surfers, the old pier
// with its restaurant, and the birds.
//
//   createWater() → { group, pools, update(dt, { night, dirty }) }     (kitchen/fx/coast-life.js runs it)
import * as THREE from 'three';
import { HEAD_GLSL, LAMP, LOW, OWN, PANE, SEA, Shape, TOP, WIDE, at, chance, coastTime, lit, seaward, slope, vec } from './coast.js';
import { BRIGHT, HAIRS, SKINS, figure, pool } from './crowd.js';

// The holes and threads of foam.
const LACE = /* glsl */`
  float bkHash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float bkNoise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(bkHash(i), bkHash(i + vec2(1, 0)), f.x), mix(bkHash(i + vec2(0, 1)), bkHash(i + vec2(1, 1)), f.x), f.y); }`;

/* ---- The breakers --------------------------------------------------------- */
// Each one: where along the coast, half its length, its place in the round, and how long a round
// takes. It stands up out at `FAR`, breaks from the middle to the ends and dies on the sand.
const FAR = 184, NEAR = 119;
const WAVES = [];
{
  const rand = chance(77);
  for (let x = -640; x < 96; x += 92) for (let row = 0; row < 2; row += 1) WAVES.push([x + (rand() - 0.5) * 60 + row * 46, 44 + rand() * 34, rand(), 15 + rand() * 5]);
}
const roundOf = ([, , phase, period], t) => { const s = t / period + phase; return s - Math.floor(s); };

function breakers() {
  const ALONG = 40, ACROSS = 7, g = new THREE.InstancedBufferGeometry(), p = [], ix = [];
  for (let j = 0; j <= ACROSS; j += 1) for (let i = 0; i <= ALONG; i += 1) p.push(i / ALONG * 2 - 1, 0, j / ACROSS);
  for (let j = 0; j < ACROSS; j += 1) for (let i = 0; i < ALONG; i += 1) { const a = j * (ALONG + 1) + i, b = a + ALONG + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.setAttribute('aWave', new THREE.InstancedBufferAttribute(new Float32Array(WAVES.flat()), 4));
  g.instanceCount = WAVES.length;
  const m = new THREE.MeshBasicMaterial({ name: 'CoastBreaker', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = coastTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float coastTime; attribute vec4 aWave; varying vec4 vWave; varying vec2 vFoamAt;\n' + HEAD_GLSL)
      .replace('#include <begin_vertex>', /* glsl */`
        float s = fract(coastTime / aWave.w + aWave.z), u = position.x, v = position.z;
        float x = aWave.x + u * aWave.y;
        float broke = smoothstep(0., .16, s - .30 - .26 * abs(u) - .05 * sin(x * .13));
        float ends = 1. - smoothstep(.62, 1., abs(u));
        float grow = smoothstep(.02, .34, s) * (1. - smoothstep(.70, 1., s));
        float up = v < .2 ? smoothstep(0., .2, v) : 1. - smoothstep(.2, .85, v);
        float d = mix(${FAR}., ${NEAR}., s) + 2.6 * sin(x * .045 + aWave.z * 9.) + v * mix(6., 15., broke * smoothstep(.3, .8, s));
        vec3 transformed = vec3(x, ${SEA.toFixed(1)} + .10 + 1.45 * up * grow * ends * mix(1., .55, broke), ${(14 + WIDE).toFixed(1)} + d + .0009 * x * x + coastHead(x));
        vWave = vec4(v, broke, grow * ends, s); vFoamAt = vec2(x, d - s * 26.);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec4 vWave; varying vec2 vFoamAt; ${LACE}`)
      .replace('#include <map_fragment>', /* glsl */`
        float v = vWave.x, lace = .40 * bkNoise(vFoamAt * vec2(.35, .7)) + .34 * bkNoise(vFoamAt * vec2(1.3, 2.1)) + .26 * bkNoise(vFoamAt * vec2(4.1, 5.7));
        // The face is clear green with the sun behind it; the foam is thick at the front and torn behind.
        float crest = smoothstep(.05, .2, v) * (1. - smoothstep(.24, .5, v));
        float torn = smoothstep(.15, 1., v), foam = vWave.y * smoothstep(mix(.02, .56, torn), mix(.22, .74, torn), lace + .3 * crest);
        foam = max(foam, .75 * crest * smoothstep(.2, .34, vWave.w) * smoothstep(.45, .8, lace));
        float face = (1. - smoothstep(.1, .75, v)) * mix(.5, .8, vWave.y);
        vec3 water = mix(vec3(.035, .12, .15), vec3(.08, .27, .27), crest);
        diffuseColor.rgb = mix(water, vec3(1.75, 1.66, 1.5) * (.62 + .55 * lace), foam);
        float front = smoothstep(0., .05 + .13 * vWave.y, v - .16 * vWave.y * (1. - lace) * smoothstep(.3, .6, lace + .1));
        diffuseColor.a = max(face * smoothstep(.10, .40, vWave.w), foam) * smoothstep(0., .5, vWave.z) * front;`);
  };
  m.customProgramCacheKey = () => 'coast-breaker';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'Coast_Breakers';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;      // its shader is what puts it in its place
  return mesh;
}

/* ---- The wash -------------------------------------------------------------- */
// Where the sea meets the sand there is no line: a thin sheet of water runs up, lace at its edge,
// goes back, and leaves the sand dark.
function wash() {
  const g = new THREE.BufferGeometry(), p = [], uv = [], ix = [], ROWS = [109, 112, 114, 116, 118, 121, 126], q = new THREE.Vector3();
  let n = 0;
  for (let x = -716; x <= 700; x += 8, n += 1) for (const d of ROWS) { at(x, d, q); p.push(q.x, Math.max(q.y, SEA) + 0.04, q.z); uv.push(x, d); }
  for (let i = 0; i < n - 1; i += 1) for (let j = 0; j < ROWS.length - 1; j += 1) { const a = i * ROWS.length + j, b = a + ROWS.length; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.MeshBasicMaterial({ name: 'CoastWash', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = coastTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShore;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float coastTime; varying vec2 vShore; ${LACE}`)
      .replace('#include <map_fragment>', /* glsl */`
        float x = vShore.x, d = vShore.y, T = coastTime;
        float turn = T * .62 + x * .035 + 2.2 * sin(x * .017), reach = .5 + .5 * sin(turn + .45 * sin(turn));
        float scallop = 1.5 * bkNoise(vec2(x * .16, 3.)) + .5 * bkNoise(vec2(x * .8, T * .25));
        float edge = 116.6 - 3.9 * reach - scallop, top = 111.9 + .9 * bkNoise(vec2(x * .16, 3.));
        float lace = .5 * bkNoise(vec2(x * .9, d * 1.3 - reach * 3.)) + .5 * bkNoise(vec2(x * 2.6, d * 3.4 - reach * 6.));
        float past = d - edge, wet = smoothstep(top - .6, top + .8, d) * .42;
        float foam = smoothstep(-.12, .12, past) * max(1. - smoothstep(.35, .9, past), smoothstep(.42 + .09 * past, .56 + .09 * past, lace) * (1. - smoothstep(3., 8., past)));
        float film = smoothstep(-.1, .3, past) * mix(.55, .92, smoothstep(.5, 3.5, past)) * (1. - smoothstep(116.6, 125., d));
        diffuseColor.rgb = mix(mix(vec3(.035, .028, .022), mix(vec3(.19, .33, .31), vec3(.10, .30, .35), smoothstep(1., 6., past)), step(0., past)), vec3(1.6, 1.52, 1.4) * (.7 + .4 * lace), foam);
        diffuseColor.a = max(foam * .95, past > 0. ? max(film, wet * (1. - smoothstep(0., 3., past))) : wet);`);
  };
  m.customProgramCacheKey = () => 'coast-wash';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'Coast_Wash';
  mesh.renderOrder = 1;
  return mesh;
}

/* ---- Hulls ----------------------------------------------------------------- */
// Stations from the stern to the bow: how far along, half the width at the deck and at the water,
// the height of the deck. The origin is the water line, +Z the bow.
function hull(s, stations, { low = -0.35, side = [TOP, 0xffffff], strake = [LOW, 0xffffff], deck = 0xb89a6c, sunk = 0.12 } = {}) {
  const ring = ([z, w, b, h]) => ({ r: [vec(b, low, z), vec(b + (w - b) * 0.72, h * 0.62, z), vec(w, h, z)], l: [vec(-b, low, z), vec(-(b + (w - b) * 0.72), h * 0.62, z), vec(-w, h, z)], in: [vec(w * 0.86, h - sunk, z), vec(-w * 0.86, h - sunk, z)] });
  for (let k = 0; k < stations.length - 1; k += 1) {
    const a = ring(stations[k]), b = ring(stations[k + 1]);
    s.paint(side[1], side[0]).face([a.r[1], a.r[0], b.r[0], b.r[1]]).face([a.l[0], a.l[1], b.l[1], b.l[0]]);
    s.paint(strake[1], strake[0]).face([a.r[2], a.r[1], b.r[1], b.r[2]]).face([a.l[1], a.l[2], b.l[2], b.l[1]]);
    s.paint(0xeae4d6).face([a.r[2], b.r[2], b.in[0], a.in[0]]).face([b.l[2], a.l[2], a.in[1], b.in[1]]);
    s.paint(deck).face([a.in[1], a.in[0], b.in[0], b.in[1]]);
  }
  const t = ring(stations[0]);
  s.paint(side[1], side[0]).face([t.r[0], t.r[1], t.l[1], t.l[0]]);
  return s.paint(strake[1], strake[0]).face([t.r[1], t.r[2], t.l[2], t.l[1]]);
}
// A sitting or standing sailor, painted for good: hardly more than a mark.
const sailor = (s, x, y, z, coat, skin = 0x9a6a48) => s.paint(coat).limb(vec(x, y, z), vec(x, y + 0.95, z), 0.17, 0.2, 5).paint(skin).ball(vec(x, y + 1.25, z), 0.14, { sides: 5, rings: 4 });

function fishingBoat() {      // a wooden boat from Chorrillos, some eleven metres
  const s = new Shape();
  hull(s, [[-5.2, 1.35, 0.9, 1.0], [-3, 1.7, 1.25, 0.95], [0, 1.8, 1.35, 1.05], [2.8, 1.45, 0.9, 1.35], [4.6, 0.7, 0.25, 1.85], [5.7, 0.05, 0.02, 2.3]]);
  s.paint(0xf4f1e8).box(0, 1.85, -1.4, 2.1, 1.9, 2.4).paint(0x18222b, PANE).box(0, 2.25, -1.4, 2.14, 0.62, 2.0).box(0, 2.25, -1.4, 1.7, 0.62, 2.44).paint(0xffffff, LOW).box(0, 2.88, -1.4, 2.5, 0.16, 2.9);
  s.paint(0x6a4a2c).limb(vec(0, 1, 1.5), vec(0, 6.2, 1.5), 0.09, 0.06, 5).limb(vec(0, 2, 1.5), vec(0, 4.4, -3.9), 0.06, 0.05, 4);
  s.paint(0x2a2a2a).limb(vec(0, 6.1, 1.5), vec(0, 2.3, 5.5), 0.02, 0.02, 3, false).limb(vec(0, 6.1, 1.5), vec(0, 3, -2.6), 0.02, 0.02, 3, false);
  s.paint(0xe88a1e).ball(vec(0.8, 1.15, 3), 0.3, { sides: 6, rings: 4 }).ball(vec(-0.5, 1.2, 3.3), 0.3, { sides: 6, rings: 4 }).paint(0x2f6b58).ball(vec(0, 1, -3.9), 0.9, { sy: 0.5, sides: 7, rings: 4, rough: 0.3 });
  sailor(s, 0.9, 0.95, 0.9, 0xd9b52a); sailor(s, -0.6, 0.95, 2.4, 0x2d6fae);
  return s.paint(0xffffff, LAMP).ball(vec(0, 6.3, 1.5), 0.16, { sides: 5, rings: 4 }).paint(0xffffff, OWN);
}
function sailBoat() {
  const s = new Shape();
  hull(s, [[-4.2, 1.1, 0.8, 0.95], [-2, 1.45, 1.1, 0.9], [1, 1.35, 0.95, 0.95], [3.2, 0.7, 0.35, 1.1], [4.7, 0.04, 0.02, 1.3]], { side: [OWN, 0xfafafa], strake: [LOW, 0xffffff], deck: 0xd9c39a });
  s.paint(0xf2f2ee).box(0, 1.2, 0.6, 1.5, 0.55, 2.7, { top: 0.8 }).paint(0x20303c).box(0, 1.24, 0.6, 1.52, 0.2, 2.2);
  s.paint(0xd8d8d8).limb(vec(0, 1, 0.9), vec(0, 12.6, 0.7), 0.08, 0.05, 5).limb(vec(0, 1.9, 0.8), vec(0.9, 1.85, -4), 0.06, 0.05, 4);
  // The mainsail and the jib, filled by the breeze to one side.
  const belly = (a, b, c, out, tint, role) => { const N = 6, q = (i, j) => { const v = j / N, u = i / N * (1 - v), p = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); p.x += out * 4 * u * (1 - u - v) + out * 2 * v * (1 - v) * u; return p; }; s.paint(tint, role); for (let j = 0; j < N; j += 1) { s.face([q(0, j), q(N, j), q(N, j + 1), q(0, j + 1)]); } };
  belly(vec(0, 2.05, 0.75), vec(0.9, 2, -4), vec(0, 12.3, 0.68), 0.9, 0xfdfbf4, OWN);
  belly(vec(0.1, 1.5, 4.5), vec(0.75, 1.7, 0.6), vec(0, 10.6, 0.75), 0.8, 0xffffff, TOP);
  sailor(s, 0, 0.8, -2.5, 0xe8e8e8); sailor(s, -0.7, 0.8, -1.8, 0xc8372c);
  return s;
}
function launch() {
  const s = new Shape();
  hull(s, [[-2.9, 1.05, 0.85, 0.75], [-1, 1.2, 0.95, 0.75], [1, 1.1, 0.7, 0.9], [2.4, 0.6, 0.25, 1.1], [3.3, 0.04, 0.02, 1.25]], { side: [OWN, 0xf7f7f4], deck: 0xe6e2d6 });
  s.paint(0x9fc3d6).box(0, 1.25, 0.6, 1.5, 0.5, 0.12, { top: 0.8 }).paint(0x16191c).box(0, 0.75, -3.1, 0.5, 0.9, 0.5);
  sailor(s, 0.3, 0.6, -0.3, 0x1f6fd1); sailor(s, -0.4, 0.55, -1.3, 0xf26a1b);
  return s;
}
function rowBoat() {
  const s = new Shape();
  hull(s, [[-2, 0.6, 0.4, 0.42], [-0.6, 0.78, 0.55, 0.38], [0.8, 0.66, 0.4, 0.44], [2.1, 0.04, 0.02, 0.66]], { sunk: 0.2 });
  return s.paint(0x8a6a44).box(0, 0.32, -0.7, 1.2, 0.05, 0.25).box(0, 0.32, 0.6, 1.1, 0.05, 0.25);
}
function ship() {            // a coaster, far out in the haze
  const s = new Shape();
  hull(s, [[-52, 7.5, 6, 8.5], [-30, 9, 8, 7.5], [20, 9, 8, 7.5], [42, 6, 3.5, 9], [56, 0.3, 0.1, 11.5]], { low: -1, side: [OWN, 0x5a2620], strake: [OWN, 0x23303c], deck: 0x6b5a4a, sunk: 1 });
  s.paint(0xe9e7e0).box(0, 14, -42, 15, 14, 11).box(0, 23, -42, 12, 4, 8).paint(0x20303a).box(0, 23.4, -41.8, 12.3, 1.3, 8).paint(0xc23b26).limb(vec(0, 21, -48), vec(0, 31, -48.8), 2, 1.8, 7);
  const rows = [0x2f6f9f, 0xb4472e, 0x4f8a5c, 0xd0a040, 0x7a7f86];
  for (let k = 0; k < 6; k += 1) for (let j = 0; j < 2 + (k * 5) % 2; j += 1) s.paint(rows[(k * 3 + j * 2) % 5]).box(0, 9.2 + j * 3, -27 + k * 10.6, 15.5, 2.9, 9.8);
  return s.paint(0xffffff, LAMP).box(0, 29, -40, 1.6, 1.6, 1.6).paint(0xffffff, OWN);
}
// The white a hull leaves on the water. +Z the bow, one metre of hull; scaled to the boat.
function wakeMaterial() {
  const m = new THREE.MeshBasicMaterial({ name: 'CoastWake', transparent: true, depthWrite: false, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = coastTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWk = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWk; uniform float coastTime;' + LACE)
      .replace('#include <map_fragment>', `
        float back = vWk.y, side = abs(vWk.x), n = bkNoise(vec2(vWk.x * 9., back * 26. - coastTime * 2.2));
        float arm = 1. - smoothstep(0., .22, abs(side - (.12 + .84 * back)));
        diffuseColor.a = clamp(max(arm * .8, .9 * (1. - smoothstep(0., .34, side)) * (1. - back)) * (.35 + .9 * n), 0., 1.) * (1. - back) * (1. - back);`);
  };
  m.customProgramCacheKey = () => 'coast-wake';
  return m;
}
const wakeShape = () => ({ build() { const g = new THREE.PlaneGeometry(2, 1, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5); const uv = g.attributes.uv, p = g.attributes.position; for (let k = 0; k < 4; k += 1) uv.setXY(k, p.getX(k), -p.getZ(k)); return g; } });

/* ---- The pier ---------------------------------------------------------------- */
// The one of the postcards: a long wooden deck on piles, and at its end a restaurant of white
// boards and green roofs over the waves.
// `from` and `to`: metres from the terrace's edge, as they are on the ground (not of the layout).
export const PIER = { x: -118, from: 88, to: 214 + WIDE, deck: -58.1 };
function pier() {
  const s = new Shape(), y = PIER.deck, o = at(PIER.x, 0).clone(), turn = seaward(PIER.x);
  s.move(o.x, 0, o.z, turn);
  const wood = 0xa98a62, dark = 0x5d4a36, white = 0xf3f0e6, green = 0x2f8f83, roof = 0x3d6f66;
  const { from, to } = PIER;
  s.paint(wood).face([vec(-1.9, -59.95, from), vec(1.9, -59.95, from), vec(1.9, y, from + 9), vec(-1.9, y, from + 9)].reverse());
  s.box(0, y - 0.14, (from + 9 + to) / 2, 3.8, 0.28, to - from - 9);
  for (let z = from + 12; z < to; z += 7) for (const e of [-1.6, 1.6]) s.paint(dark).limb(vec(e * 1.12, -66, z), vec(e, y - 0.2, z), 0.2, 0.18, 5, false);
  for (const e of [-1.85, 1.85]) {
    s.paint(white).box(e, y + 1.02, (from + 9 + to) / 2, 0.09, 0.08, to - from - 9).box(e, y + 0.55, (from + 9 + to) / 2, 0.05, 0.05, to - from - 9);
    for (let z = from + 9; z <= to; z += 3.5) s.box(e, y + 0.5, z, 0.09, 1.05, 0.09);
  }
  for (let z = from + 15; z < to - 4; z += 14) s.paint(0x22382f).limb(vec(1.85, y, z), vec(1.85, y + 3.5, z), 0.06, 0.05, 4, false).paint(0xfff2d0, LAMP).ball(vec(1.85, y + 3.65, z), 0.24, { sides: 6, rings: 4 }).paint(0xffffff, OWN);
  // The platform and its houses: one long, a cross wing, and an eight-sided tower.
  const c = to + 15;
  s.paint(wood).box(0, y - 0.2, c, 30, 0.4, 32);
  for (let u = -13; u <= 13; u += 6.5) for (let v = -14; v <= 14; v += 7) s.paint(dark).limb(vec(u, -66, c + v), vec(u, y - 0.3, c + v), 0.26, 0.24, 5, false);
  for (const [u, v, w, d] of [[-14.8, 0, 0.09, 32], [14.8, 0, 0.09, 32], [0, 15.8, 30, 0.09]]) s.paint(white).box(u, y + 1, c + v, w, 0.09, d).box(u, y + 0.55, c + v, w, 0.05, d);
  const house = (u, v, w, d, h, rise, along) => {
    s.paint(white).box(u, y + h / 2, c + v, w, h, d);
    // A band of windows, lit at night, with white posts between them.
    s.paint(0x33525c, PANE).box(u, y + h * 0.56, c + v, w + 0.08, h * 0.42, d - 0.8).box(u, y + h * 0.56, c + v, w - 0.8, h * 0.42, d + 0.08);
    s.paint(green, OWN).box(u, y + 0.35, c + v, w + 0.12, 0.7, d + 0.12).paint(white);
    for (let k = -w / 2 + 0.5; k < w / 2; k += 1.6) for (const e of [-1, 1]) s.box(u + k, y + h * 0.56, c + v + e * (d / 2 + 0.05), 0.2, h * 0.44, 0.1);
    for (let k = -d / 2 + 0.5; k < d / 2; k += 1.6) for (const e of [-1, 1]) s.box(u + e * (w / 2 + 0.05), y + h * 0.56, c + v + k, 0.1, h * 0.44, 0.2);
    const W = w / 2 + 0.7, D = d / 2 + 0.7, Y = y + h, R = Y + rise, q = (a, b, e) => vec(u + a, b, c + v + e);
    s.paint(roof);
    if (along) {
      s.face([q(W, Y, D), q(W, Y, -D), q(0, R, -D + 0.5), q(0, R, D - 0.5)]).face([q(-W, Y, -D), q(-W, Y, D), q(0, R, D - 0.5), q(0, R, -D + 0.5)]);
      s.paint(white).face([q(-W, Y, D), q(W, Y, D), q(0, R, D - 0.5)]).face([q(W, Y, -D), q(-W, Y, -D), q(0, R, -D + 0.5)]);
    } else {
      s.face([q(-W, Y, D), q(W, Y, D), q(W - 0.5, R, 0), q(-W + 0.5, R, 0)]).face([q(W, Y, -D), q(-W, Y, -D), q(-W + 0.5, R, 0), q(W - 0.5, R, 0)]);
      s.paint(white).face([q(W, Y, D), q(W, Y, -D), q(W - 0.5, R, 0)]).face([q(-W, Y, -D), q(-W, Y, D), q(-W + 0.5, R, 0)]);
    }
  };
  house(0, 1, 9, 24, 4.4, 3.4, true);
  house(0, -3, 24, 8, 4, 2.8, false);
  house(-8.6, 8.5, 7, 8, 3.7, 2.4, true);
  // The tower.
  s.paint(white).limb(vec(0, y, c - 3), vec(0, y + 9.6, c - 3), 3, 3, 8, false).paint(0x33525c, PANE).limb(vec(0, y + 7.6, c - 3), vec(0, y + 9, c - 3), 3.06, 3.06, 8, false);
  s.paint(roof, OWN).limb(vec(0, y + 9.6, c - 3), vec(0, y + 13.6, c - 3), 3.8, 0.12, 8).paint(white).limb(vec(0, y + 13.4, c - 3), vec(0, y + 16.4, c - 3), 0.07, 0.05, 4);
  s.paint(0xd31f1f).face([vec(0, y + 16.2, c - 3), vec(0, y + 15.1, c - 3), vec(2, y + 15.1, c - 3), vec(2, y + 16.2, c - 3)]).face([vec(0, y + 15.1, c - 3), vec(0, y + 16.2, c - 3), vec(2, y + 16.2, c - 3), vec(2, y + 15.1, c - 3)]);
  s.paint(0xffffff).face([vec(0.67, y + 16.2, c - 2.98), vec(0.67, y + 15.1, c - 2.98), vec(1.33, y + 15.1, c - 2.98), vec(1.33, y + 16.2, c - 2.98)]).face([vec(0.67, y + 15.1, c - 3.02), vec(0.67, y + 16.2, c - 3.02), vec(1.33, y + 16.2, c - 3.02), vec(1.33, y + 15.1, c - 3.02)]);
  // Tables outside, under white parasols.
  for (const [u, v] of [[8, 6], [12, 9], [8, 12.5], [12.4, 2.5], [2, 14.4]]) { s.paint(0xe8e2d2).limb(vec(u, y, c + v), vec(u, y + 2.4, c + v), 0.04, 0.04, 4, false).limb(vec(u, y + 2, c + v), vec(u, y + 2.6, c + v), 1.4, 0.05, 8, false).paint(0xffffff).box(u, y + 0.72, c + v, 1, 0.06, 1); }
  return s.place();
}
// A place on the pier: metres out from the coast's edge, and to the side.
export function onPier(d, aside, out = new THREE.Vector3()) {
  const o = at(PIER.x, 0, out), t = seaward(PIER.x), x = o.x + Math.sin(t) * d + Math.cos(t) * aside, z = o.z + Math.cos(t) * d - Math.sin(t) * aside;
  return out.set(x, PIER.deck, z);
}

/* ---- Birds --------------------------------------------------------------------- */
function bird(span, body, wing, tip, bill, long) {
  const s = new Shape(), h = span / 2;
  s.paint(body).ball(vec(0, 0, 0), span * 0.075, { sx: 0.8, sy: 0.75, sz: long, sides: 6, rings: 5 }).ball(vec(0, span * 0.03, span * 0.075 * long), span * 0.04, { sides: 5, rings: 4 });
  s.paint(bill).limb(vec(0, span * 0.03, span * 0.08 * long), vec(0, span * 0.005, span * (0.08 * long + 0.12)), span * 0.016, 0.004, 4, false);
  s.swing = [0.9, 0];
  for (const e of [-1, 1]) {
    const q = (x, z) => vec(e * x * h, 0.01, z * span);
    const tri = (a, b, c, d) => (e > 0 ? s.face([a, b, c, d]) : s.face([d, c, b, a]));
    s.paint(wing); tri(q(0.05, -0.07), q(0.5, -0.05), q(0.52, 0.09), q(0.05, 0.06));
    s.paint(tip); tri(q(0.5, -0.05), q(1, -0.06), q(0.99, -0.03), q(0.52, 0.09));
  }
  s.swing = [0, 0];
  return s.paint(tip).face([vec(-0.05 * span, 0, -0.16 * span), vec(0.05 * span, 0, -0.16 * span), vec(0.02 * span, 0, -0.05 * span), vec(-0.02 * span, 0, -0.05 * span)]);
}

export function createWater() {
  const rand = chance(411), pick = (list) => list[Math.floor(rand() * list.length)], between = (a, b) => a + (b - a) * rand();
  const group = new THREE.Group(), pools = [];
  group.name = 'Coast_Water';
  const put = (...a) => { const q = pool(...a); pools.push(q); group.add(q.mesh); if (q.under) group.add(q.under); return q; };
  group.add(breakers(), wash());

  /* The pier, those who stroll along it, and those who fish from it. */
  const wharf = new THREE.Mesh(pier().build(), lit({ name: 'CoastPier', night: true }));
  wharf.name = 'Coast_Pier';
  group.add(wharf);
  const dressed = () => ({ skin: pick(SKINS), hair: pick(HAIRS), top: pick(BRIGHT), low: pick(BRIGHT) });
  const people = lit({ crowd: true, motion: 'walk', name: 'CoastPierPeople' }), P = new THREE.Vector3(), Q = new THREE.Vector3();
  const strollers = [];
  for (let k = 0; k < 18; k += 1) {
    const v = between(0.8, 1.2), long = PIER.to - PIER.from - 12, phase = rand() * long * 2, side = k % 2 ? 0.8 : -0.8;
    strollers.push({ ...dressed(), stay: 0.02 + 0.6 * rand(), rank: k / 18, pace: [rand() * 6, v / 1.52 * 6.28],
      path(t, out) { let s = (phase + v * t) % (long * 2), back = s > long; if (back) s = 2 * long - s; onPier(PIER.from + 10 + s, back ? side : -side, P); out.x = P.x; out.y = P.y; out.z = P.z; out.ry = seaward(PIER.x) + (back ? Math.PI : 0); out.scale = 1; } });
  }
  put('pierWalk', figure('walk'), people, strollers);
  const anglers = [];
  for (let k = 0; k < 13; k += 1) {
    const e = k % 3 ? -1 : 1, turn = seaward(PIER.x) + e * Math.PI / 2 + between(-0.3, 0.3);
    onPier(PIER.from + 42 + WIDE + k * 6.4 + between(-1, 1), e * 1.45, P);      // over the water
    anglers.push({ m: new THREE.Matrix4().makeRotationY(turn).setPosition(P), ...dressed(), top: pick([BRIGHT[7], BRIGHT[10], BRIGHT[1], BRIGHT[3], BRIGHT[6]]), stay: 0.03 + 0.7 * rand(), rank: k / 13 });
  }
  const rod = figure('stand');
  rod.paint(0x3a2a1c).limb(vec(0.12, 1.02, 0.18), vec(0.1, 3.1, 2.5), 0.02, 0.012, 4, false).paint(0xffffff, LOW).box(-0.45, 0.16, -0.2, 0.32, 0.32, 0.32).paint(0xffffff, OWN);
  put('angler', rod, people, anglers);

  /* Surfers: some wait beyond the line, some are on a wave. */
  const boards = lit({ crowd: true, motion: 'none', name: 'CoastSurf' });
  const suit = () => ({ skin: pick(SKINS), hair: pick(HAIRS), top: pick([BRIGHT[10], BRIGHT[7], BRIGHT[10], BRIGHT[1]]), low: pick([BRIGHT[6], BRIGHT[2], BRIGHT[6], BRIGHT[0], BRIGHT[8]]), pace: [rand() * 6, 1] });
  const float = (x, d, turn, extra) => { const f = rand() * 6.28; return { ...suit(), stay: 0.05 + 0.8 * rand(), rank: rand(), ...extra, path(t, out) { at(x + Math.sin(t * 0.05 + f) * 3, d + Math.sin(t * 0.07 + f) * 2, P); out.x = P.x; out.y = SEA + 0.14 + Math.sin(t * 0.9 + f) * 0.22; out.z = P.z; out.ry = turn + Math.sin(t * 0.11 + f) * 0.35; out.pitch = Math.cos(t * 0.9 + f) * 0.06; out.scale = 1; } }; };
  const waiting = [], riding = [], paddling = [];
  for (let k = 0; k < 14; k += 1) { const x = k < 9 ? between(-205, -135) : between(-370, -330); waiting.push(float(x, between(184, 200), seaward(x) + between(-0.6, 0.6))); }
  for (const w of WAVES.filter(([x]) => x > -420 && x < 60)) {
    const dir = rand() < 0.5 ? -1 : 1, start = between(-0.15, 0.15);
    riding.push({ ...suit(), stay: 0.05 + 0.75 * rand(), rank: riding.length / 12,
      path(t, out) {
        // Along the clean part of the wave, just ahead of where it breaks.
        const s = roundOf(w, t), on = s > 0.26 && s < 0.66, u = dir * (start * dir + (s - 0.22) * 1.55), x = w[0] + u * w[1];
        const d = FAR + (NEAR - FAR) * s + 2.6 * Math.sin(x * 0.045 + w[2] * 9) + 0.75;
        at(x, d, P);
        out.x = P.x; out.y = on ? SEA + 0.62 + Math.sin(t * 2.3) * 0.12 : -80; out.z = P.z; out.scale = 1.05;
        out.ry = Math.atan2(dir * 0.86, -0.5 + dir * 0.86 * slope(x)); out.pitch = 0.1; out.roll = dir * 0.2;
      } });
  }
  for (let k = 0; k < 7; k += 1) {
    const x0 = between(-330, 60), d = between(196, 236), v = between(0.6, 1) * (k % 2 ? 1 : -1), f = rand() * 6.28;
    paddling.push({ ...suit(), top: pick(SKINS), stay: 0.1 + 0.7 * rand(), rank: k / 7,
      path(t, out) { const a = t * v / 45 + f, x = x0 + Math.sin(a) * 45; at(x, d, P); out.x = P.x; out.y = SEA + 0.1 + Math.sin(t + f) * 0.12; out.z = P.z; out.ry = Math.atan2(Math.cos(a) * v, Math.cos(a) * v * slope(x)); out.roll = Math.sin(t * 1.7 + f) * 0.05; out.scale = 1; } });
  }
  put('wait', figure('wait'), boards, waiting);
  put('ride', figure('ride'), boards, riding);
  put('paddle', figure('paddle'), boards, paddling);

  /* The boats. Few: the eye goes to each. */
  const boat = lit({ crowd: true, sheer: true, name: 'CoastBoat', night: true }), C = (h) => new THREE.Color(h);
  const moored = (x, d, turn, top, low, scale = 1, wide = 1) => { const f = rand() * 6.28; at(x, d, Q); const { x: X, z: Z } = Q.clone(); return { top: C(top), low: C(low), stay: 0, rank: 0, path(t, out) { out.x = X + Math.sin(t * 0.06 + f) * 1.6; out.z = Z + Math.cos(t * 0.05 + f) * 1.6; out.y = SEA + Math.sin(t * 0.8 + f) * 0.14 * wide; out.ry = turn + Math.sin(t * 0.045 + f) * 0.3; out.roll = Math.sin(t * 0.95 + f) * 0.07 * wide; out.pitch = Math.sin(t * 0.7 + f * 2) * 0.035 * wide; out.scale = scale; } }; };
  put('fishing', fishingBoat(), boat, [
    moored(-34, 226, -1.1, 0x1c6bb0, 0xf2c230), moored(-172, 268, 1.7, 0xf0ede2, 0xc7362a), moored(-286, 232, -0.5, 0x1f8a70, 0xf4f1e8), moored(18, 362, 2.3, 0xc23a2c, 0xf4f1e8, 1.08),
  ], { shade: { r: 3.4, h: 0.6 }, flat: true });
  put('rowing', rowBoat(), boat, [[-96, 172, 0.6, 0x2a7fc0, 0xf4f1e8], [-103, 181, 1.3, 0xd8452f, 0xf2c230], [-94, 190, 0.2, 0x2f9a6a, 0xf4f1e8], [-139, 186, -1, 0xf2c230, 0x1c4f86]].map(([x, d, r, a, b], k) => ({ ...moored(x, d, r, a, b, 1.1, 0.8), rank: k * 0.25 })));
  // Under way: along a long loop, the bow always where it goes.
  const wakes = [];
  const sailing = (loop, speed, { top = 0xffffff, low = 0x1d3f73, heel = 0, scale = 1, wake = null, lift = 0, stay = 0, rank = 0 }) => {
    const path = (t, out) => {
      const [x, z] = loop(t * speed), [x2, z2] = loop(t * speed + 0.01);
      out.x = x; out.z = z; out.y = SEA + lift + Math.sin(t * 0.9 + scale) * 0.12; out.ry = Math.atan2(x2 - x, z2 - z);
      out.roll = heel + Math.sin(t * 0.8) * 0.03; out.pitch = Math.sin(t * 1.1) * 0.02 - lift * 0.12; out.scale = scale;
    };
    if (wake) wakes.push({ stay, rank, wide: wake[0], long: wake[1], path(t, out) { path(t, out); out.x += Math.sin(out.ry) * wake[2]; out.z += Math.cos(out.ry) * wake[2]; out.y = SEA + 0.16; out.roll = out.pitch = 0; out.scale = 1; out.wide = wake[0]; out.long = wake[1]; } });
    return { top: C(top), low: C(low), stay, rank, path };
  };
  // `cz`: metres from the old water's edge, as the loops were drawn; the sea starts WIDE further out.
  const oval = (cx, cz, a, b, f = 0) => (s) => [cx + Math.cos(s + f) * a, cz + WIDE + Math.sin(s + f) * b];
  put('sail', sailBoat(), boat, [
    sailing(oval(-120, 470, 330, 90, 1.1), 0.0085, { heel: -0.2, low: 0x1d3f73, wake: [2.6, 16, 2] }),
    sailing(oval(60, 640, 380, 120, 4.2), -0.0062, { heel: 0.17, top: 0xf0592a, low: 0xb52a20, wake: [2.6, 16, 2], scale: 1.1 }),
  ], { shade: { r: 2.6, h: 0.5 }, flat: true });
  put('launch', launch(), boat, [sailing(oval(-190, 352, 250, 78, 2.5), 0.041, { low: 0xd8352a, wake: [8, 58, 1.5], lift: 0.12, stay: 0.12 })]);
  put('ship', ship(), boat, [sailing((s) => [((s + 900) % 2400) - 1500, 960], 2.6, { scale: 1 })]);
  put('wake', wakeShape(), wakeMaterial(), wakes).mesh.renderOrder = 2;

  /* Birds. A line of pelicans low over the water, gulls about, vultures on the warm air of the cliff. */
  const feather = lit({ crowd: true, motion: 'flap', sheer: true, name: 'CoastBird' }), flock = [], gulls = [], soaring = [];
  for (let k = 0; k < 11; k += 1) {
    const arm = k < 6 ? k : k - 5, side = k < 6 ? 1 : -1;
    flock.push({ top: WHITE, stay: 0, rank: k / 14, pace: [k * 0.5, 5.2],
      path(t, out) { const x = 380 - ((t * 11 + 330) % 1500), z = 252 + WIDE + 26 * Math.sin(x * 0.008) + side * arm * 1.5; out.x = x + arm * 2.7; out.z = z; out.y = SEA + 5.5 + 2 * Math.sin(x * 0.02) + arm * 0.12; out.ry = -Math.PI / 2 - 0.2 * Math.cos(x * 0.008); out.scale = 1; } });
  }
  const turning = (list, cx, y, cz, r, v, f, bank, extra) => list.push({ top: WHITE, stay: 0, pace: [f * 3, 7.5], ...extra, path(t, out) { const a = t * v / r + f; out.x = cx + Math.cos(a) * r; out.z = cz + Math.sin(a) * r * 0.7; out.y = y + Math.sin(a * 1.7 + f) * 3.5; out.ry = Math.atan2(-Math.sin(a) * Math.sign(v), Math.cos(a) * 0.7 * Math.sign(v)); out.roll = bank * Math.sign(v); out.scale = 1; } });
  for (let k = 0; k < 20; k += 1) { const x = k < 7 ? between(-70, 60) : between(-420, -60); at(x, between(112, 230), P); turning(gulls, x, SEA + between(9, 42), P.z, between(9, 30), between(6, 9) * (k % 2 ? 1 : -1), rand() * 6.28, 0.28, { rank: k / 20 }); }
  for (let k = 0; k < 7; k += 1) { const x = [-250, -190, -120, -330, -60, 40, 95][k]; at(x, between(24, 62), P); turning(soaring, x, between(-26, 6), P.z, between(16, 34), between(7, 9) * (k % 2 ? 1 : -1), rand() * 6.28, 0.22, { rank: k / 7, pace: [k, 0.6] }); }
  const pelicans = put('pelican', bird(2.3, 0x8b8378, 0x6f675d, 0x2e2b28, 0xd9a441, 1.7), feather, flock);
  const small = put('gull', bird(1.25, 0xf4f4f2, 0xc9ced3, 0x2b2d30, 0xe2b02a, 1.6), feather, gulls);
  const vultures = put('vulture', bird(1.8, 0x1b1816, 0x24201d, 0x3a3531, 0x8a3b34, 1.5), feather, soaring);

  return {
    group, pools,
    update(dt, { night, dirty, share }) {
      // Nothing to fish where the plant's stain is wide (shore.js), and nobody flies in the dark.
      const birds = night > 0.5 ? 0 : 1;
      pelicans.most = birds * Math.round(flock.length * (1 - 0.75 * Math.min(1, dirty * 1.2)));
      small.most = birds * gulls.length;
      vultures.most = birds * soaring.length;
    },
  };
}
const WHITE = new THREE.Color(1, 1, 1);
