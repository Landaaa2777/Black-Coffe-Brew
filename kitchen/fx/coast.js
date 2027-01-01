// The shape of the coast below the café, and what its things are made of.
//
// The ground is the one tools/blender/vista_build.py draws (ground, height, head): the same sums
// here put a bather on the sand and a car on its lane. If the coast changes there, it changes here.
// A place is `x` along the coast and `d` metres out to sea from the terrace's old edge (z = 14):
//   d 7 the edge · 57 the foot of the cliff · 59 to 83 the road · 84 the sand · 116 the water's edge
// (The headland is the exception: see softenHead.)
// Those are the numbers of the layout, which beach.js and shorewater.js use. On the ground the sand
// is wider (WIDE): at() puts each place of the layout where it really is.
//
//   level(d) · at(x, d, out) · slope(x) · sandDip(ux, uz, x)
//   cliffFace(root) → { z(x, y), sample(rand) }     the rock itself, read from its triangles
//   Shape                                           builds one mesh out of boxes, limbs, balls…
//   lit(options)                                    their material: the afternoon sun, no lights
//   dressGround(material)                           the cliff and the sand of vista.glb, less alike
//   softenHead(root)                                the turn of its coast towards the headland, rounder
import * as THREE from 'three';

export const SEA = -62.4;
export const SUN = new THREE.Vector3(-0.3, 0.37, 0.88).normalize();
// Where a shadow falls on flat ground, and how long it is for each metre of height.
export const SHADE = { x: -SUN.x / Math.hypot(SUN.x, SUN.z), z: -SUN.z / Math.hypot(SUN.x, SUN.z), reach: Math.hypot(SUN.x, SUN.z) / SUN.y };

const BEND = 0.0009, EDGE = 14, FALL = 0.075;
// The sand was laid out 32 m wide, too narrow to be seen from the terrace over the edge of the
// cliff. Its dry part, between DRY[0] and DRY[1] of the layout, is stretched, and what is further
// out to sea is moved WIDE metres. The same numbers as tools/blender/vista_build.py (WIDE, DRY, laid).
export const WIDE = 80;
const DRY = [92, 108], STRETCH = (DRY[1] - DRY[0] + WIDE) / (DRY[1] - DRY[0]);
// From a place of the layout to metres from the terrace's edge, and back.
export const toWorld = (d) => (d <= DRY[0] ? d : d < DRY[1] ? DRY[0] + (d - DRY[0]) * STRETCH : d + WIDE);
export const toLayout = (w) => (w <= DRY[0] ? w : w < DRY[1] + WIDE ? DRY[0] + (w - DRY[0]) / STRETCH : w - WIDE);
// The headland of the rival's plant. In vista.glb the coast gets there in 45 m (`drawn`): the road, the
// beach and the water's edge folded as if cut with scissors. It takes `ramp` metres since softenHead().
const HEAD = { x: 250, flat: 78, drawn: 45, ramp: 118, out: 130 };
function head(x, ramp = HEAD.ramp) {
  const t = Math.max(0, Math.min(1, (HEAD.flat + ramp - Math.abs(x - HEAD.x)) / ramp));
  return HEAD.out * t * t * (3 - 2 * t);
}
// The same, for a shader.
export const HEAD_GLSL = `float coastHead(float x) { float t = clamp((${(HEAD.flat + HEAD.ramp).toFixed(1)} - abs(x - ${HEAD.x.toFixed(1)})) / ${HEAD.ramp.toFixed(1)}, 0., 1.); return ${HEAD.out.toFixed(1)} * t * t * (3. - 2. * t); }`;
export const level = (d) => (d < 84 ? -60 : -60 - (d - 84) * FALL);
export const at = (x, d, out = new THREE.Vector3()) => out.set(x, level(d), EDGE + toWorld(d) + BEND * x * x + head(x));
// The place of the layout something at (x, z) is on.
export const laidAt = (x, z) => toLayout(z - EDGE - BEND * x * x - head(x));
// How the coast turns: dz/dx of a line that follows it.
export const slope = (x) => (at(x + 0.5, 90).z - at(x - 0.5, 90).z);
// How much the sand goes down towards (ux, uz), at the place `d` of the layout: the stretched part is almost flat.
export const sandDip = (ux, uz, x, d = DRY[1]) => -(d > DRY[0] && d < DRY[1] ? FALL / STRETCH : FALL) * (uz - slope(x) * ux);
// Out to sea, square to the coast: the turn about Y of something that looks that way (+Z of its own).
export const seaward = (x) => Math.atan2(-slope(x), 1);

export function chance(seed) {
  let s = seed % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* ---- The turn towards the headland ---------------------------------------- */
// Moves the ground of vista.glb, with its lightmap, from the coast it was drawn with to the one of
// head(). Once, at load, before anything is stood on it. Its slices are up to 40 m wide there: they are
// cut in four first, or the curve would be a few straight pieces.
export function softenHead(root) {
  const near = (x) => { const u = Math.abs(x - HEAD.x); return u > HEAD.flat - 1 && u < HEAD.flat + HEAD.ramp + 1; };
  // How much of the headland there is at a place: none on the city's side of the edge (vista_build.py › ground).
  const share = (x, z) => Math.max(0, Math.min(1, (z - EDGE - BEND * x * x) / (1.2 + head(x, HEAD.drawn))));
  root.traverse((o) => {
    const kind = /^Vista_Vista(Asphalt|Kerb|Sand|Cliff|Grass|Iron|RoadLine)__LM_Vista/.exec(o.name)?.[1];
    if (!kind || o.userData.softened) return;
    o.userData.softened = true;
    const g = o.geometry, names = Object.keys(g.attributes), size = names.map((n) => g.attributes[n].itemSize);
    const data = names.map((n, a) => { const from = g.attributes[n], out = []; for (let k = 0; k < from.count; k += 1) for (let c = 0; c < size[a]; c += 1) out.push(from.getComponent(k, c)); return out; });
    const P = names.indexOf('position'), N = names.indexOf('normal'), pos = data[P];
    let ix = Array.from(g.index.array);
    if (kind === 'RoadLine') {
      // Painted lines, a box each (24 corners): one is laid again between the two places it joins, as wide as it was.
      for (let b = 0; b < pos.length / 3; b += 24) {
        let cx = 0, cz = 0;
        for (let k = b; k < b + 24; k += 1) { cx += pos[k * 3] / 24; cz += pos[k * 3 + 2] / 24; }
        const half = Math.abs(cx / 9 - Math.floor(cx / 9) - 0.5) < 0.1 ? 4.5 : 2.25, xs = [cx - half, cx + half];
        if (!xs.some(near)) continue;
        const was = xs.map((x) => BEND * x * x + head(x, HEAD.drawn)), is = xs.map((x) => BEND * x * x + head(x));
        const a = Math.atan2(was[1] - was[0], half * 2), e = Math.atan2(is[1] - is[0], half * 2), grow = Math.cos(a) / Math.cos(e), zc = cz + (is[0] + is[1] - was[0] - was[1]) / 2;
        for (let k = b; k < b + 24; k += 1) {
          const u = pos[k * 3] - cx, v = pos[k * 3 + 2] - cz, l = (u * Math.cos(a) + v * Math.sin(a)) * grow, w = v * Math.cos(a) - u * Math.sin(a);
          pos[k * 3] = cx + l * Math.cos(e) - w * Math.sin(e); pos[k * 3 + 2] = zc + l * Math.sin(e) + w * Math.cos(e);
        }
      }
    } else {
      const part = [];      // what share of the headland each corner has; the coast without it
      for (let k = 0; k < pos.length / 3; k += 1) { const x = pos[k * 3]; part[k] = share(x, pos[k * 3 + 2]); pos[k * 3 + 2] -= head(x, HEAD.drawn) * part[k]; }
      if (kind !== 'Iron') for (let cut = 0; cut < 2; cut += 1) {
        const made = new Map(), next = [];
        const middle = (a, b) => {
          const key = a < b ? `${a},${b}` : `${b},${a}`;
          if (made.has(key)) return made.get(key);
          const k = part.length;
          data.forEach((d, n) => { for (let c = 0; c < size[n]; c += 1) d.push((d[a * size[n] + c] + d[b * size[n] + c]) / 2); });
          part.push((part[a] + part[b]) / 2);
          made.set(key, k);
          return k;
        };
        for (let i = 0; i < ix.length; i += 3) {
          const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
          if (![a, b, c].some((k) => near(pos[k * 3]))) { next.push(a, b, c); continue; }
          const ab = middle(a, b), bc = middle(b, c), ca = middle(c, a);
          next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        }
        ix = next;
      }
      for (let k = 0; k < pos.length / 3; k += 1) {
        const x = pos[k * 3];
        pos[k * 3 + 2] += head(x) * part[k];
        if (N >= 0 && near(x)) {
          const d = data[N], turn = part[k] * (head(x + 0.5) - head(x - 0.5) - head(x + 0.5, HEAD.drawn) + head(x - 0.5, HEAD.drawn));
          const nx = d[k * 3] - turn * d[k * 3 + 2], l = Math.hypot(nx, d[k * 3 + 1], d[k * 3 + 2]) || 1;
          d[k * 3] = nx / l; d[k * 3 + 1] /= l; d[k * 3 + 2] /= l;
        }
      }
    }
    const made = new THREE.BufferGeometry();
    names.forEach((n, a) => made.setAttribute(n, new THREE.Float32BufferAttribute(data[a], size[a])));
    made.setIndex(ix);
    o.geometry = made;
  });
}

/* ---- The rock ------------------------------------------------------------ */
export function cliffFace(root) {
  const tris = [], cells = new Map(), CELL = 4;
  let area = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !/^Vista_VistaCliff/.test(o.name)) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
      n.crossVectors(b.clone().sub(a), c.clone().sub(a));
      const size = n.length() / 2;
      if (size < 1e-4) continue;
      area += size;
      const t = { v: [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], n: n.clone().normalize(), upTo: area };
      if (t.n.z < 0) t.n.negate();
      tris.push(t);
      for (let k = Math.floor(Math.min(a.x, b.x, c.x) / CELL); k <= Math.floor(Math.max(a.x, b.x, c.x) / CELL); k += 1) (cells.get(k) ?? cells.set(k, []).get(k)).push(t);
    }
  });
  return {
    tris: tris.length,
    // The outermost rock at a height, or null where there is none.
    z(x, y) {
      let best = null;
      for (const { v } of cells.get(Math.floor(x / CELL)) ?? []) {
        const d = (v[3] - v[0]) * (v[7] - v[1]) - (v[6] - v[0]) * (v[4] - v[1]);
        if (Math.abs(d) < 1e-6) continue;
        const u = ((x - v[0]) * (v[7] - v[1]) - (v[6] - v[0]) * (y - v[1])) / d, w = ((v[3] - v[0]) * (y - v[1]) - (x - v[0]) * (v[4] - v[1])) / d;
        if (u < -0.001 || w < -0.001 || u + w > 1.002) continue;
        const z = v[2] + u * (v[5] - v[2]) + w * (v[8] - v[2]);
        if (best === null || z > best) best = z;
      }
      return best;
    },
    // A point anywhere on it, as likely on every square metre.
    sample(rand, out = new THREE.Vector3()) {
      const want = rand() * area;
      let lo = 0, hi = tris.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m].upTo < want) lo = m + 1; else hi = m; }
      const { v, n: normal } = tris[lo];
      let u = rand(), w = rand();
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      out.set(v[0] + u * (v[3] - v[0]) + w * (v[6] - v[0]), v[1] + u * (v[4] - v[1]) + w * (v[7] - v[1]), v[2] + u * (v[5] - v[2]) + w * (v[8] - v[2]));
      return normal;
    },
  };
}

/* ---- Building things ----------------------------------------------------- */
// What a part of an instanced thing is painted with: its own colour, or one of the four that
// each copy brings (skin, top, bottom and hair of a person; the two colours of a parasol).
export const OWN = 0, SKIN = 1, TOP = 2, LOW = 3, HAIR = 4;
// And what shines at night (lit({ night: true })): a lamp, the red one behind a car, a window.
export const LAMP = 9, RED = 10, PANE = 11;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Shape {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.r = []; this.s = []; this.i = [];
    this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3();
    this.tint = new THREE.Color(1, 1, 1); this.role = OWN; this.swing = [0, 0];
  }
  paint(color, role = OWN) { this.tint.set(color); this.role = role; return this; }
  // What follows is placed by this matrix (none: as it is).
  place(m = null) { if (m) this.m.copy(m); else this.m.identity(); this.nm.getNormalMatrix(this.m); return this; }
  move(x, y, z, ry = 0, scale = 1) { return this.place(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(scale, scale, scale))); }
  vertex(p, n, shade = 1) {
    const q = p.clone().applyMatrix4(this.m), m = n.clone().applyMatrix3(this.nm).normalize();
    this.p.push(q.x, q.y, q.z); this.n.push(m.x, m.y, m.z);
    this.c.push(this.tint.r * shade, this.tint.g * shade, this.tint.b * shade);
    this.r.push(this.role); this.s.push(...this.swing);
    return this.p.length / 3 - 1;
  }
  // A flat face, its corners against the clock.
  face(points, shade = 1) {
    const n = V(0, 0, 0).crossVectors(points[1].clone().sub(points[0]), points.at(-1).clone().sub(points[0])).normalize();
    const f = points.map((p) => this.vertex(p, n, shade));
    for (let k = 1; k < f.length - 1; k += 1) this.i.push(f[0], f[k], f[k + 1]);
    return this;
  }
  // A box round a point; `top`: how wide its upper end is, against the lower.
  box(x, y, z, w, h, d, { top = 1, ry = 0, bottom = false } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const q = (a, b, e) => { const k = b > 0 ? top : 1, u = a * w / 2 * k, v = e * d / 2 * k; return V(x + u * c + v * s, y + b * h / 2, z - u * s + v * c); };
    this.face([q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)]).face([q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)]);
    this.face([q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)]).face([q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)]);
    this.face([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)]);
    if (bottom) this.face([q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)]);
    return this;
  }
  // A round bar from one point to another.
  limb(a, b, ra, rb = ra, sides = 5, cap = true) {
    const axis = b.clone().sub(a).normalize(), u = V(0, 0, 0).crossVectors(axis, Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), v = V(0, 0, 0).crossVectors(axis, u);
    const ring = (at, r) => Array.from({ length: sides }, (_, k) => { const t = k / sides * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); return this.vertex(at.clone().addScaledVector(n, r), n); });
    const p = ring(a, ra), q = ring(b, rb);
    for (let k = 0; k < sides; k += 1) { const l = (k + 1) % sides; this.i.push(p[k], p[l], q[l], p[k], q[l], q[k]); }
    if (cap && rb > 0.001) { const e = this.vertex(b.clone().addScaledVector(axis, rb * 0.35), axis); for (let k = 0; k < sides; k += 1) this.i.push(q[k], q[(k + 1) % sides], e); }
    return this;
  }
  // A ball, squashed by (sx, sy, sz). `from` and `to` cut it, from the top (0) to the bottom (1).
  ball(c, r, { sx = 1, sy = 1, sz = 1, sides = 7, rings = 5, from = 0, to = 1, rough = 0, seed = 1, low = 1 } = {}) {
    const rand = chance(seed * 7919 + 3), rows = [];
    for (let j = 0; j <= rings; j += 1) {
      const t = (from + (to - from) * j / rings) * Math.PI, row = [];
      for (let k = 0; k < sides; k += 1) {
        const f = k / sides * Math.PI * 2, n = V(Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)), g = 1 + (rand() - 0.5) * rough;
        row.push(this.vertex(V(c.x + n.x * r * sx * g, c.y + n.y * r * sy * g, c.z + n.z * r * sz * g), V(n.x / sx, n.y / sy, n.z / sz), low + (1 - low) * (0.5 + 0.5 * n.y)));
      }
      rows.push(row);
    }
    for (let j = 0; j < rings; j += 1) for (let k = 0; k < sides; k += 1) {
      const l = (k + 1) % sides;
      if (j < rings - 1 || to < 1) this.i.push(rows[j][k], rows[j + 1][k], rows[j + 1][l]);      // at a pole one of the two is nothing
      if (j > 0 || from > 0) this.i.push(rows[j][k], rows[j + 1][l], rows[j][l]);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aRole', new THREE.Float32BufferAttribute(this.r, 1));
    g.setAttribute('aSwing', new THREE.Float32BufferAttribute(this.s, 2));
    g.setIndex(this.i);
    return g;
  }
}
export const vec = V;

/* ---- Their light ---------------------------------------------------------- */
// The far view is lit in Blender and not again (docs: «La hora»): what is added to it by code
// takes the same afternoon from here, worked out at each corner. fx/hours.js darkens it later.
const clock = { value: 0 }, dark = { value: 0 };
export const setClock = (t, night) => { clock.value = t; dark.value = night; };
export const coastTime = clock, coastNight = dark;

// `crowd`: each copy brings its four colours and a pace (aSkin, aTop, aLow, aHair, aPace).
// `night`: its lamps and windows shine in the dark. The hour darkens the whole picture later, to a
// tenth of it, so they are painted that much stronger.
// `motion`: walk (legs and arms from the joints), flap (wings), sway (plants), swim, none.
export function lit({ crowd = false, motion = 'none', sheer = false, lift = false, name = 'Coast', night = false } = {}) {
  const m = new THREE.MeshBasicMaterial({ name, vertexColors: true, side: sheer ? THREE.DoubleSide : THREE.FrontSide });
  // Far away the depth of the picture is coarse (a hand at four hundred metres): what lies on
  // the ground is pulled towards the eye.
  if (lift) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -8; }
  const MOVE = {
    none: '',
    walk: `{ float a = aSwing.x * sin(coastTime * aPace.y + aPace.x), s = sin(a), c = cos(a); vec2 q = vec2(transformed.y - aSwing.y, transformed.z);
      if (aSwing.x != 0.) transformed.yz = vec2(q.x * c - q.y * s + aSwing.y, q.x * s + q.y * c); }`,
    swim: `{ float a = aSwing.x * (coastTime * aPace.y + aPace.x), s = sin(a), c = cos(a); vec2 q = vec2(transformed.y - aSwing.y, transformed.z);
      if (aSwing.x != 0.) transformed.yz = vec2(q.x * c - q.y * s + aSwing.y, q.x * s + q.y * c);
      transformed.y += sin(coastTime * 1.1 + aPace.x) * .1; }`,
    flap: `{ float beat = sin(coastTime * aPace.y + aPace.x), rest = smoothstep(-.3, .5, sin(coastTime * .37 + aPace.x));
      transformed.y += abs(transformed.x) * aSwing.x * (beat * rest * .75 + .12); }`,
    sway: `{ float w = sin(coastTime * 1.3 + instanceMatrix[3].x * .31 + instanceMatrix[3].y * .17) + .5 * sin(coastTime * 2.9 + instanceMatrix[3].x);
      transformed.xz += vec2(.045, .02) * w * max(transformed.y, 0.); }`,
  }[motion];
  m.onBeforeCompile = (shader) => {
    shader.uniforms.coastTime = clock; shader.uniforms.coastNight = dark;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float coastTime, coastNight;
        attribute float aRole; attribute vec2 aSwing;
        ${crowd ? 'attribute vec3 aSkin, aTop, aLow, aHair; attribute vec2 aPace;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        ${crowd ? 'vColor.rgb *= aRole < .5 ? vec3(1.) : aRole < 1.5 ? aSkin : aRole < 2.5 ? aTop : aRole < 3.5 ? aLow : aHair;' : ''}
        {
          vec3 way = normal;
          #ifdef USE_INSTANCING
            way = mat3(instanceMatrix) * way;
          #endif
          way = normalize(mat3(modelMatrix) * way);
          float toSun = dot(way, vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)}));
          vec3 light = vec3(.40, .46, .56) * (.68 + .32 * way.y) + vec3(1.32, 1.06, .78) * ${sheer ? 'max(toSun, -.6 * toSun)' : 'max(toSun, 0.)'};
          vColor.rgb *= light;
          ${night ? 'if (aRole > 8.5) vColor.rgb = mix(vColor.rgb, aRole < 9.5 ? vec3(34., 17., 4.2) : aRole < 10.5 ? vec3(16., .5, .15) : vec3(12., 5.6, 1.1), coastNight);' : ''}
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`);
  };
  m.customProgramCacheKey = () => `coast-${crowd}-${motion}-${sheer}-${night}`;
  return m;
}

/* ---- The ground of vista.glb ---------------------------------------------- */
const NOISE = /* glsl */`
  float ctHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ctNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(ctHash(i), ctHash(i + vec3(1,0,0)), f.x), mix(ctHash(i + vec3(0,1,0)), ctHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(ctHash(i + vec3(0,0,1)), ctHash(i + vec3(1,0,1)), f.x), mix(ctHash(i + vec3(0,1,1)), ctHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // Soft heaps a stride wide, and the ripples of the wind between them.
  float ctSand(vec2 p) { return .62 * ctNoise(vec3(p.x * .8, 3., p.y * .8)) + .5 * ctNoise(vec3(p.x * 2.1, 7., p.y * 2.1)) + .16 * ctNoise(vec3(p.x * 1.1 + p.y * .5, 1., p.y * 5.5)); }
  // Footprints: one hollow in each half metre, longer than wide, turned its own way, missing here and there.
  float ctSteps(vec2 p) {
    float deep = 0.; vec2 cell = floor(p / .55);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell + vec2(i, j); float a = ctHash(vec3(c, 1.)), b = ctHash(vec3(c, 5.)), turn = 6.28 * ctNoise(vec3(c.x * .16, 2., c.y * .16)) + .5 * a;
      vec2 d = p - (c + .25 + .5 * vec2(a, b)) * .55; d = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d / vec2(.075, .15);
      if (ctNoise(vec3(c.x * .11, 6., c.y * .11)) + .3 * b > .48) deep = max(deep, 1. - smoothstep(.35, 1.15, length(d)));
    }
    return -deep;
  }
  varying vec3 vCoastAt;`;
const GROUND = {
  // The rock: the picture's scrub, the same every eleven metres, goes back to earth (the plants are
  // real ones: fx/cliff.js); beds of pebbles across it, gullies down it, and a damp foot.
  VistaCliff: /* glsl */`{
    vec3 P = vCoastAt;
    float wide = ctNoise(P * vec3(.035, .05, .035)), mid = ctNoise(P * vec3(.16, .22, .16) + 9.), fine = ctNoise(P * 1.7);
    float scrub = smoothstep(-.004, .035, diffuseColor.g - diffuseColor.r);
    vec3 earth = mix(vec3(.20, .145, .095), vec3(.42, .33, .235), .5 * mid + .5 * fine);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, earth, .78), earth, scrub);
    float bed = ctNoise(vec3(P.x * .012, P.y * .62 + wide * 5., P.z * .012)), ledge = smoothstep(.62, .74, bed);
    float gully = ctNoise(vec3(P.x * .42 + wide * 3., P.y * .045, 4.));
    float cut = ctNoise(vec3(P.x * 1.5 + mid * 2., P.y * .11, 8.)), pebble = ctNoise(P * 3.6);
    diffuseColor.rgb *= (.62 + .55 * wide) * (.72 + .46 * bed) * (.62 + .56 * smoothstep(.22, .7, gully)) * (.80 + .34 * smoothstep(.15, .7, cut)) * (.86 + .28 * pebble);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .60, .60), ledge * .75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .135, .05) * (.7 + .8 * fine), smoothstep(.56, .78, .55 * mid + .45 * wide) * .62);
  }`,
  // The sand: heaps and hollows, footprints where people go, a line of weed where the last tide
  // stopped, firm and dark where the wash reaches. `relief` is how much nearer the sun the ground is
  // than a step further on: what makes a hollow show. It goes where a pixel is too wide to hold it.
  VistaSand: /* glsl */`{
    vec3 P = vCoastAt;
    float wide = ctNoise(P * vec3(.05, 0., .05)), mid = ctNoise(vec3(P.x * .5, 0., P.z * .5)), fine = ctNoise(vec3(P.x * 2.6, 0., P.z * 2.6));
    float up = P.y + .16 * (wide - .5) + .05 * mid, across = length(fwidth(P.xz));
    float damp = 1. - smoothstep(-62.12, -61.72, up), dry = 1. - damp;
    diffuseColor.rgb *= mix(vec3(1.36, 1.22, 1.02), vec3(1.44, 1.31, 1.13), smoothstep(.3, .7, wide)) * (.80 + .26 * wide + .16 * mid + .12 * fine);
    float relief = across < 1.1 ? (ctSand(P.xz) - ctSand(P.xz + vec2(-.32, .95) * .22)) * (1. - smoothstep(.35, 1.1, across)) : 0.;
    if (across < .34) relief += .8 * (ctSteps(P.xz) - ctSteps(P.xz + vec2(-.32, .95) * .09)) * (1. - smoothstep(.10, .34, across));
    diffuseColor.rgb *= 1. + clamp(relief, -.5, .42) * (.25 + .75 * dry);
    diffuseColor.rgb *= .93 + .14 * ctHash(floor(vec3(P.x * 34., 0., P.z * 34.))) * (1. - smoothstep(.02, .07, across));
    float weed = (1. - smoothstep(0., ${(0.1 / STRETCH).toFixed(3)}, abs(up + 61.55))) * smoothstep(.45, .8, mid);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .075, .05), weed * .7);
    // Wet, it is darker and smooth, and the last metre holds some of the sky.
    vec3 wet = diffuseColor.rgb * vec3(.50, .48, .49);
    wet = mix(wet, vec3(.42, .47, .52), .38 * (1. - smoothstep(-62.36, -62.08, up)));
    diffuseColor.rgb = mix(diffuseColor.rgb, wet, damp);
  }`,
};
export function dressGround(material) {
  const kind = Object.keys(GROUND).find((k) => material?.name?.startsWith(k));
  if (!kind || material.userData.coast) return;
  material.userData.coast = kind;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoastAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoastAt = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${GROUND[kind]}`);
  };
  material.customProgramCacheKey = () => `coast-ground-${kind}`;
  material.needsUpdate = true;
}
