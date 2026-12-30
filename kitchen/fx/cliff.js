// The cliff and the coast road below it: plants on the rock, a path that goes down it in zigzag, a
// footbridge over the road, and the traffic.
//
//   createCliff(root) → { group, pools, update(dt, { night }) }     (kitchen/fx/coast-life.js runs it)
//
// The cars of models/vista.glb stand still: they are put away and others drive in their place.
import * as THREE from 'three';
import { LAMP, LOW, OWN, RED, Shape, TOP, at, chance, cliffFace, lit, seaward, slope, vec } from './coast.js';
import { BRIGHT, HAIRS, SKINS, figure, pool } from './crowd.js';

const WHITE = new THREE.Color(1, 1, 1);
const GREENS = [[0.9, 1, 0.8], [1.15, 1.05, 0.7], [0.75, 0.9, 0.9], [1.5, 1.2, 0.8]].map((c) => new THREE.Color(...c));      // ground cover: green, dry, grey, burnt
const PATHS = [{ x: -236, top: -3.2, turns: 7, half: 17 }, { x: -34, top: -3.2, turns: 7, half: 13 }];      // where one can walk down
export const STEPS = PATHS.map(({ x, half }) => x + half);      // and where each one comes down on the promenade

/* ---- Putting the still cars away ------------------------------------------- */
function clearRoad(root) {
  root.traverse((o) => {
    if (/^Vista_VistaCar\d__LM_Vista/.test(o.name)) { o.visible = false; return; }
    if (!/^Vista_VistaIron__LM_Vista/.test(o.name)) return;
    // Their cabs and wheels are in one mesh with the street lamps: low and near the asphalt.
    const g = o.geometry, p = g.attributes.position, ix = g.index.array, kept = [], v = new THREE.Vector3();
    const y = (k) => v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).y;
    for (let i = 0; i < ix.length; i += 3) if (!(y(ix[i]) < -58.4 && y(ix[i + 1]) < -58.4 && y(ix[i + 2]) < -58.4)) kept.push(ix[i], ix[i + 1], ix[i + 2]);
    o.geometry = g.clone();
    o.geometry.setIndex(kept);
  });
}

/* ---- Cars -------------------------------------------------------------------- */
function wheels(s, at_, r, half) {
  s.paint(0x111214);
  for (const z of at_) for (const e of [-1, 1]) s.limb(vec(e * (half - 0.14), r, z), vec(e * (half + 0.03), r, z), r, r, 8);
}
function lights(s, z0, z1, y, half) {
  s.paint(0xf3f0e2, LAMP).box(half - 0.24, y, z1, 0.32, 0.16, 0.08).box(-half + 0.24, y, z1, 0.32, 0.16, 0.08);
  s.paint(0xb5120f, RED).box(half - 0.2, y + 0.06, z0, 0.3, 0.16, 0.08).box(-half + 0.2, y + 0.06, z0, 0.3, 0.16, 0.08);
  return s.paint(0xffffff, OWN);
}
function car() {
  const s = new Shape();
  s.paint(0xffffff, TOP).box(0, 0.58, 0, 1.74, 0.56, 4.2, { top: 0.96 }).paint(0x17202a, OWN).box(0, 1.1, -0.25, 1.58, 0.5, 2.3, { top: 0.78 }).paint(0xffffff, TOP).box(0, 1.37, -0.25, 1.26, 0.06, 1.8);
  wheels(s, [-1.3, 1.32], 0.33, 0.86);
  return lights(s, -2.1, 2.1, 0.62, 0.87);
}
function bus() {              // one of the coloured buses of Lima
  const s = new Shape();
  s.paint(0xffffff, TOP).box(0, 1.0, 0, 2.4, 1.2, 9.4).paint(0x15202a, OWN).box(0, 2.0, 0, 2.38, 0.8, 9.3).paint(0xffffff, LOW).box(0, 2.62, 0, 2.4, 0.44, 9.4, { top: 0.96 }).box(0, 1.52, 0, 2.44, 0.14, 9.44);
  s.paint(0xffffff, LOW);
  for (let z = -3.6; z < 4; z += 1.5) for (const e of [-1, 1]) s.box(e * 1.18, 2.0, z, 0.06, 0.8, 0.12);
  wheels(s, [-2.9, 3], 0.46, 1.2);
  return lights(s, -4.7, 4.7, 0.8, 1.2);
}

/* ---- Plants ------------------------------------------------------------------- */
// The origin is where they hold on to the rock; +Y is out from it (they lean up a little).
function bush(seed, dark, light) {
  const s = new Shape(), r = chance(seed);
  for (let k = 0; k < 2; k += 1) s.paint(new THREE.Color(dark).lerp(new THREE.Color(light), k)).ball(vec((r() - 0.5) * 0.9, 0.24 + r() * 0.3, (r() - 0.5) * 0.9), 0.44 + r() * 0.22, { sy: 0.8, sides: 5, rings: 3, rough: 0.55, seed: seed + k, low: 0.45 });
  return s;
}
function agave() {
  const s = new Shape();
  for (let k = 0; k < 9; k += 1) {
    const a = k * 2.4, up = 0.35 + (k % 3) * 0.28, long = 0.85 - (k % 3) * 0.12, d = vec(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)), w = vec(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(0.1);
    const mid = d.clone().multiplyScalar(long * 0.5), tip = d.clone().multiplyScalar(long), foot = d.clone().multiplyScalar(0.05);
    s.paint(k % 2 ? 0x7f9a7a : 0x6b8a6c).face([foot.clone().sub(w), foot.clone().add(w), mid.clone().add(w)]).face([foot.clone().sub(w), mid.clone().add(w), mid.clone().sub(w)]).face([mid.clone().sub(w), mid.clone().add(w), tip]);
  }
  return s;
}
function mat() {                      // ground cover: a low cushion, wider than it is tall
  const s = new Shape();
  return s.paint(0x55702f).ball(vec(0, -0.02, 0), 1, { sy: 0.2, sides: 8, rings: 3, to: 0.6, rough: 0.7, seed: 12, low: 0.35 });
}
function creeper(flower) {            // hangs down from its root, in bloom
  const s = new Shape(), r = chance(31);
  for (let k = 0; k < 5; k += 1) s.paint(k % 2 ? flower : 0x4a7a35).ball(vec((r() - 0.5) * 1.3, 0.12, 0.1 - k * 0.42), 0.5 - k * 0.05, { sx: 1.15, sy: 0.34, sides: 5, rings: 3, to: 0.7, rough: 0.6, seed: 60 + k, low: 0.6 });
  return s;
}

export function createCliff(root) {
  const rand = chance(909), pick = (list) => list[Math.floor(rand() * list.length)], between = (a, b) => a + (b - a) * rand();
  const group = new THREE.Group(), pools = [];
  group.name = 'Coast_Cliff';
  const put = (...a) => { const q = pool(...a); pools.push(q); group.add(q.mesh); if (q.under) group.add(q.under); return q; };
  clearRoad(root);
  const face = cliffFace(root), P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), OUT = new THREE.Vector3();

  /* The path: flights from side to side of the rock, a landing at each end, a handrail. */
  const s = new Shape(), ways = [];
  for (const { x: X, top, turns, half } of PATHS) {
    // It ends at the footbridge, some metres above the road.
    const foot = -54.2, drop = (top - foot) / turns, N_ = 12, line = [];
    // The rock at the outer edge of the path decides how far out it stands.
    const stand = (x, y) => (face.z(x, y - 1.2) ?? at(x, 7 + 50 * (-0.7 - y) / 59.3).z) + 0.35;
    for (let t = 0; t < turns; t += 1) {
      const dir = t % 2 ? -1 : 1, y0 = top - drop * t;
      for (let k = 0; k <= N_; k += 1) {
        const u = k / N_, x = X + dir * half * (u * 2 - 1), y = y0 - drop * u;
        line.push([x, y, stand(x, y)]);
      }
    }
    const last = line.at(-1), WIDE = 1.9;
    for (let k = 0; k < line.length - 1; k += 1) {
      const [x0, y0, z0] = line[k], [x1, y1, z1] = line[k + 1], turnHere = (k + 1) % (N_ + 1) === 0;
      const i0 = vec(x0, y0, z0 - WIDE), o0 = vec(x0, y0, z0 + 0.5), i1 = vec(x1, y1, z1 - WIDE), o1 = vec(x1, y1, z1 + 0.5), right = x1 > x0;
      if (turnHere) {      // the landing between two flights
        const zi = Math.min(z0, z1) - WIDE, zo = Math.max(z0, z1) + 0.5;
        s.paint(0xc7bba6).box(x0 + (x0 > X ? 1 : -1) * 0.9, y0 - 1.1, (zi + zo) / 2, 2.4, 2.2, zo - zi);
        continue;
      }
      const faceUp = right ? [o0, o1, i1, i0] : [o1, o0, i0, i1], down = (p, h) => p.clone().setY(p.y - h);
      s.paint(k % 2 ? 0xcabfac : 0xbfb29c).face(faceUp);
      s.paint(0xa5967e).face(right ? [down(o0, 2.6), down(o1, 2.6), o1, o0] : [down(o1, 2.6), down(o0, 2.6), o0, o1]);
      // White posts and a rail.
      const h = vec(0, 1.0, 0), a = o0.clone().add(h), b = o1.clone().add(h);
      s.paint(0xf1eee4).limb(a, b, 0.05, 0.05, 4, false).limb(o0, a, 0.05, 0.05, 4, false);
    }
    // From its last landing the footbridge goes out over the road, to a tower of steps on the promenade.
    const [bx, by, bz] = last, turn = seaward(bx), far = at(bx, 87.2, P).clone(), long = Math.hypot(far.x - bx, far.z - bz) + 1.5;
    s.move(bx, by, bz, turn);
    s.paint(0xd8d2c4).box(0, -0.25, long / 2 - 1, 2.5, 0.4, long + 2, { bottom: true });
    for (const e of [-1.2, 1.2]) { s.paint(0x2f6f9c).box(e, 1.05, long / 2, 0.09, 0.1, long).box(e, 0.55, long / 2, 0.05, 0.06, long); for (let z = 0; z <= long; z += 2) s.box(e, 0.5, z, 0.08, 1.05, 0.08); }
    const mid = at(bx, 71, P).z - bz;
    s.paint(0xc9c3b4).box(0, (-60 - by) / 2 - 0.2, Math.max(4, mid) + 1.6, 0.9, -60 - by < 0 ? by + 60 : 1, 0.9).box(0, (-60 - by) / 2 - 0.2, long - 1, 0.9, by + 60, 0.9);
    // Two flights down, beside each other, along the promenade.
    const H = by + 60, run = 8.6;
    for (let k = 0; k < 14; k += 1) { const u = (k + 0.5) / 14; s.paint(k % 2 ? 0xd8d2c4 : 0xc6bfae).box(1.2 + run * u, -H * u - 0.16, long - 0.2, run / 14 + 0.02, 0.32, 2); }
    for (const e of [-1, 1]) s.paint(0x2f6f9c).limb(vec(1.2, 1.05, long - 0.2 + e), vec(1.2 + run, 1.05 - H, long - 0.2 + e), 0.06, 0.06, 4, false);
    s.place();
    // The whole way for those who walk it, on the line's middle: from the grass to the sand.
    const way = line.map(([x, y, z]) => vec(x, y, z - 0.5)), c = Math.cos(turn), si = Math.sin(turn), rel = (u, y, v) => vec(bx + u * c + v * si, by + y, bz - u * si + v * c);
    way.push(rel(0, 0, 0), rel(0, 0, long - 0.2), rel(1.2, 0, long - 0.2), rel(1.2 + run, -H, long - 0.2), rel(run + 4, -H + 0.05, long - 0.4));
    const end = way.at(-1), sand = at(end.x + 3, 96).clone();
    way.push(sand);
    const upTo = [0];
    for (let k = 1; k < way.length; k += 1) upTo.push(upTo[k - 1] + way[k].distanceTo(way[k - 1]));
    ways.push({ way, upTo, long: upTo.at(-1) });
  }
  const path = new THREE.Mesh(s.build(), lit({ sheer: true, name: 'CoastPath' }));
  path.name = 'Coast_Path';
  group.add(path);

  // Down with a towel, up with sand in the shoes.
  const walkers = [];
  for (const { way, upTo, long } of ways) for (let k = 0; k < 13; k += 1) {
    const down = k % 2 === 0, v = down ? between(0.85, 1.1) : between(0.6, 0.85), from = rand() * long, off = down ? 0.35 : -0.35;
    walkers.push({ skin: pick(SKINS), hair: pick(HAIRS), top: pick(BRIGHT), low: pick(BRIGHT), stay: 0.05 + 0.6 * rand(), rank: k / 13, pace: [rand() * 6, v / 1.4 * 6.28],
      path(t, out) {
        let d = (from + v * t) % long;
        if (!down) d = long - d;
        let k2 = 1;
        while (k2 < upTo.length - 1 && upTo[k2] < d) k2 += 1;
        const a = way[k2 - 1], b = way[k2], u = (d - upTo[k2 - 1]) / Math.max(1e-4, upTo[k2] - upTo[k2 - 1]);
        out.x = a.x + (b.x - a.x) * u; out.y = a.y + (b.y - a.y) * u; out.z = a.z + (b.z - a.z) * u + off * 0.5; out.scale = 1;
        out.ry = Math.atan2((b.x - a.x) * (down ? 1 : -1), (b.z - a.z) * (down ? 1 : -1));
      } });
  }
  put('pathWalk', figure('walk'), lit({ crowd: true, motion: 'walk', name: 'CoastPathPeople' }), walkers);

  /* The plants, in patches: more on the upper half, where the gardens above are watered. */
  const patches = [];
  for (let k = 0; k < 170; k += 1) { face.sample(rand, P); patches.push([P.x, P.y, between(6, 17)]); }
  const grown = (count, { size, lean = 0.45, high = 0, spread = 1, colour = null }) => {
    const list = [];
    for (let tries = 0; tries < count * 30 && list.length < count; tries += 1) {
      N.copy(face.sample(rand, P));
      if (P.x < -640 || P.x > 330 || P.y < -58.5) continue;
      if ((P.y + 60) / 57 < high * rand()) continue;
      if (rand() < spread && !patches.some(([x, y, r]) => Math.hypot(P.x - x, (P.y - y) * 1.3) < r)) continue;
      if (PATHS.some(({ x, half }) => Math.abs(P.x - x) < half + 3.5) && rand() < 0.85) continue;
      OUT.copy(N).lerp(UP, lean).normalize();
      Q.setFromUnitVectors(UP, OUT).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rand() * 6.28));
      const k = between(...size), tone = between(0.75, 1.2);
      list.push({ m: new THREE.Matrix4().compose(P.clone().addScaledVector(N, -0.08), Q, new THREE.Vector3(k, k * between(0.7, 1.05), k)), color: colour ? colour() : new THREE.Color(tone * between(0.9, 1.15), tone, tone * between(0.8, 1)), rank: list.length / count });
    }
    return list;
  };
  const leaf = lit({ sheer: true, name: 'CoastLeaf' });
  put('mat', mat(), leaf, grown(760, { size: [1.1, 3.3], lean: 0, high: 0.8, colour: () => pick(GREENS).clone().multiplyScalar(between(0.6, 0.95)) }));
  put('bush', bush(5, 0x3c5a26, 0x6f8c3c), leaf, grown(760, { size: [0.7, 2.2], high: 0.7 }));
  put('scrub', bush(17, 0x6a6738, 0x9a9258), leaf, grown(520, { size: [0.5, 1.4], spread: 0.55 }));
  put('agave', agave(), leaf, grown(240, { size: [0.9, 1.9], lean: 0.7, high: 0.6, spread: 0.7 }));
  // In bloom, hanging from the edge: it always hangs down the rock.
  const hanging = [];
  for (let k = 0; k < 170; k += 1) {
    const x = between(-620, 125), y = -2.9 - 12 * rand() ** 2, z = face.z(x, y);
    if (z === null || PATHS.some((q) => Math.abs(q.x - x) < q.half + 3)) continue;
    const below = face.z(x, y - 2) ?? z, down = vec(0, -2, below - z).normalize(), side = vec(1, 0, 0), out = vec(0, 0, 0).crossVectors(down.clone().negate(), side).normalize();
    if (out.z < 0) out.negate();
    const m = new THREE.Matrix4().makeBasis(vec(0, 0, 0).crossVectors(out, down.clone().negate()).normalize(), out, down.clone().negate()), size = between(1.1, 2.5);
    m.scale(vec(size, size, size)).setPosition(x, y, z);
    hanging.push({ m, color: WHITE, rank: rand() });
  }
  put('bougainvillea', creeper(0xc2246e), leaf, hanging.filter((_, k) => k % 3 !== 0));
  put('nasturtium', creeper(0xe8781e), leaf, hanging.filter((_, k) => k % 3 === 0));

  /* The road. Each lane goes at one speed: nobody runs into anybody. */
  const cars = [], buses = [], COATS = [0xd9dadb, 0xf2f2ef, 0x1b1d21, 0x9c1f1c, 0x2a4a78, 0x7b7f84, 0xb9bcc0, 0xf0c21c, 0x2f5a48, 0xc9b99a].map((c) => new THREE.Color(c));
  const LINES = [['#d5342a', '#f3efe2'], ['#2b62b0', '#f3c52a'], ['#2f8a4c', '#f3efe2'], ['#f3efe2', '#c9302a']].map((l) => l.map((c) => new THREE.Color(c)));
  const FROM = -700, TO = 700, PARTS = 256, X = new THREE.Vector3();
  for (const [lane, speed, n] of [[63.7, -15.5, 17], [66.7, -18.5, 12], [75.3, 18.5, 13], [78.3, 15.5, 18]]) {
    const way = [0], a = at(FROM, lane).clone(), b = new THREE.Vector3();
    for (let k = 1; k <= PARTS; k += 1) { at(FROM + (TO - FROM) * k / PARTS, lane, b); way.push(way[k - 1] + b.distanceTo(a)); a.copy(b); }
    const long = way[PARTS];
    let hint = 0;
    const where = (d, out) => {
      let lo = way[hint] <= d ? hint : 0, hi = PARTS;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (way[m] <= d) lo = m; else hi = m; }
      hint = lo;
      const x = FROM + (TO - FROM) * (lo + (d - way[lo]) / (way[hi] - way[lo])) / PARTS, dir = Math.sign(speed);
      at(x, lane, X);
      out.x = x; out.y = -59.99; out.z = X.z; out.scale = 1; out.ry = Math.atan2(dir, dir * slope(x));
    };
    for (let k = 0; k < n; k += 1) {
      // A place of its own in the lane, uneven, never nearer than a third of the gap.
      const from = (k + 0.33 * rand()) * long / n, big = Math.abs(speed) < 16 && k % 7 === 3;
      const it = { stay: 0, rank: (k * 7 % n) / n, path(t, out) { where((((from + speed * t) % long) + long) % long, out); } };
      if (big) { const [top, low] = pick(LINES); buses.push({ ...it, top, low }); }
      else cars.push({ ...it, top: pick(COATS), low: WHITE });
    }
  }
  const paint = lit({ crowd: true, lift: true, name: 'CoastCar', night: true });
  const traffic = [put('car', car(), paint, cars, { shade: { w: 1.5, h: 1.15 }, flat: true }), put('bus', bus(), paint, buses, { shade: { w: 3.4, h: 2.7 }, flat: true })];

  /* The lamps of the road at night: a pool on the asphalt under each, and the lamp itself. */
  const pools_ = [], heads = [];
  for (let x = -540; x < 510; x += 36) { at(x, 71, P); pools_.push({ m: new THREE.Matrix4().makeScale(13, 1, 13).setPosition(P.x, -59.9, P.z), rank: 0 }); for (const e of [-1, 1]) { const t = seaward(x); heads.push({ m: new THREE.Matrix4().makeTranslation(P.x + Math.sin(t) * e * 1.4, -50.95, P.z + Math.cos(t) * e * 1.4), rank: 0 }); } }
  const glow = new THREE.MeshBasicMaterial({ name: 'CoastGlow', color: new THREE.Color(5, 3, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
  glow.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGl;').replace('#include <map_fragment>', 'diffuseColor.a *= pow(max(0., 1. - length(vGl)), 1.6);');
  };
  glow.customProgramCacheKey = () => 'coast-glow';
  const spot = put('glow', { build() { const g = new THREE.CircleGeometry(1, 16); g.rotateX(-Math.PI / 2); return g; } }, glow, pools_);
  const bulb = new Shape();
  bulb.paint(0xffffff, LAMP).ball(vec(0, 0, 0), 0.34, { sy: 0.5, sides: 6, rings: 4 });
  const lampHeads = put('bulb', bulb, lit({ name: 'CoastBulb', night: true }), heads);

  return {
    group, pools,
    update(dt, { night, hour }) {
      // Fewer cars before dawn and late.
      const late = hour === null ? 1 : night > 0.6 ? 0.6 : 1;
      traffic[0].most = Math.round(cars.length * late);
      spot.most = night > 0.02 ? pools_.length : 0;
      lampHeads.most = night > 0.02 ? heads.length : 0;
      glow.opacity = night;
    },
  };
}
