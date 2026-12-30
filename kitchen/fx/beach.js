// The beach below the café and what goes on there: parasols, awnings, people lying, sitting,
// walking and bathing, two ball games, vendors, a promenade with its palms, kiosks, lifeguards.
// West of the café it is full; under the café there are fewer; by the plant's outfall, nobody.
//
//   createBeach() → { group, pools }     (kitchen/fx/coast-life.js runs them)
import * as THREE from 'three';
import { LOW, OWN, PANE, SEA, SHADE, Shape, SUN, TOP, WIDE, at, chance, laidAt, level, lit, seaward, slope, vec } from './coast.js';
import { BRIGHT, HAIRS, SKINS, figure, pool } from './crowd.js';
import { STEPS } from './cliff.js';
import { onPier } from './shorewater.js';

const WEST = -540, EAST = 108;                         // from here to there
const GROYNES = [-385, -222, 34];                      // the piers of rock (x)
const COURTS = { volley: [-262, 95.5], goals: [-318, 96.5] };
const KIOSKS = [-452, -346, -240, -168, -64, 62];
const TOWERS = [-410, -290, -186, -20];
const M4 = (x, y, z, ry = 0, s = 1, tilt = null) => {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
  if (tilt) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(tilt[0], tilt[1], tilt[2]).normalize(), tilt[3]));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
};
// How crowded each stretch is, from 0 to 1.
const busy = (x) => {
  if (x < WEST || x > EAST || GROYNES.some((g) => Math.abs(x - g) < 6)) return 0;
  if (x < -480) return 0.35;
  return x < -130 ? 0.72 + 0.28 * Math.cos((x + 280) / 46) : 0.5;
};

export function createBeach() {
  const rand = chance(2027), pick = (list) => list[Math.floor(rand() * list.length)], between = (a, b) => a + (b - a) * rand();
  const group = new THREE.Group();
  group.name = 'Coast_Beach';
  const p = new THREE.Vector3();
  const lists = Object.fromEntries(['stand', 'wave', 'walk', 'sit', 'chair', 'lie', 'front', 'swim', 'tread', 'wade', 'wadeWave', 'parasol', 'awning', 'towel', 'cooler', 'cart'].map((k) => [k, []]));

  // What somebody has on: trunks and a bare chest, a one-piece, two pieces, or a shirt.
  function clothes(shade = 1, dressed = false) {
    const skin = pick(SKINS).clone(), low = pick(BRIGHT).clone(), kind = rand();
    const top = dressed || kind > 0.86 ? pick(BRIGHT).clone() : kind < 0.46 ? skin.clone() : kind < 0.72 ? low.clone() : skin.clone().lerp(low, 0.45);
    return { skin: skin.multiplyScalar(shade), top: top.multiplyScalar(shade), low: low.multiplyScalar(shade), hair: pick(HAIRS).clone().multiplyScalar(shade), pace: [rand() * 6.28, 1] };
  }
  function person(pose, x, z, turn, { stay, rank, shade = 1, dressed = false, y = 0, child = false, scale = 0 }) {
    const size = scale || (child ? between(0.58, 0.78) : between(0.93, 1.06));
    const d = laidAt(x, z), ground = level(d);
    lists[pose].push({ m: M4(x, ground + y, z, turn, size), stay, rank, ...clothes(shade, dressed) });
  }

  /* ---- Who came together: a parasol, its shade and those in it ------------- */
  const taken = [];
  const clear = (x, z, room) => taken.every(([u, v, r]) => Math.hypot(u - x, v - z) > room + r);
  const keep = (x, d, r) => { at(x, d, p); taken.push([p.x, p.z, r]); };
  keep(...COURTS.volley, 10); keep(...COURTS.goals, 15);
  for (const x of TOWERS) keep(x, 103, 4);
  for (const x of KIOSKS) keep(x, 91, 5.5);
  for (const x of STEPS) keep(x + 9, 91, 3.5);
  for (let d = 90; d < 112 + WIDE; d += 4) { onPier(d, 0, p); taken.push([p.x, p.z, 2.4]); }      // nobody under the pier
  for (let tries = 0, made = 0; tries < 16000 && made < 385; tries += 1) {      // a wider sand takes more of them
    const x = between(WEST, EAST);
    if (rand() > busy(x)) continue;
    const d = 90.5 + 20 * Math.sqrt(rand());               // the nearer the water, the fuller
    at(x, d, p);
    const { x: gx, z: gz } = p.clone();
    if (!clear(gx, gz, 1.9)) continue;
    taken.push([gx, gz, 1.9]);
    made += 1;
    const stay = Math.min(0.985, 0.08 + 0.9 * rand()), rank = rand(), look = seaward(gx), who = { stay, rank }, kind = rand();
    const spot = (ahead, aside) => [gx + Math.sin(look) * ahead + Math.cos(look) * aside, gz + Math.cos(look) * ahead - Math.sin(look) * aside];
    const towel = (ax, az, turn) => { const dd = laidAt(ax, az); lists.towel.push({ m: M4(ax, level(dd) + 0.03, az, turn), color: pick(BRIGHT).clone().lerp(new THREE.Color(1, 1, 1), 0.25), ...who }); };
    if (kind < 0.72) {
      // The parasol leans towards the sun; its shade falls behind it, long at this hour.
      const a = pick(BRIGHT), plain = rand() < 0.3, b = plain ? a : rand() < 0.65 ? BRIGHT[6] : pick(BRIGHT);
      lists.parasol.push({ m: M4(gx, level(d), gz, rand() * 6.28, between(0.92, 1.1), [SUN.z, 0, -SUN.x, 0.3]), top: a, low: b, ...who });
      const back = 1.95 * SHADE.reach - 1.2, sx = gx + SHADE.x * back, sz = gz + SHADE.z * back;
      const n = Math.floor(rand() * 3.4);
      for (let k = 0; k < n; k += 1) {
        const ox = sx + (k - (n - 1) / 2) * 0.95, oz = sz + between(-0.35, 0.35), r = rand();
        if (r < 0.55) person('chair', ox, oz, look + between(-0.3, 0.3), { ...who, shade: 0.62 });
        else { towel(ox, oz, look); person(r < 0.8 ? 'sit' : 'lie', ox, oz, look + between(-0.2, 0.2), { ...who, shade: 0.62, child: r > 0.7 && r < 0.8 }); }
      }
      if (rand() < 0.5) { const [cx, cz] = spot(-0.5, 0.7); lists.cooler.push({ m: M4(cx, level(d), cz, rand() * 3), color: pick([BRIGHT[1], BRIGHT[0], BRIGHT[6], BRIGHT[3]]), ...who }); }
      if (rand() < 0.62) { const [ax, az] = spot(between(0.6, 1.6), between(-1.2, 1.2)), turn = look + between(-0.5, 0.5); towel(ax, az, turn); person(pick(['lie', 'front', 'sit']), ax, az, turn, who); }
      if (rand() < 0.3) { const [ax, az] = spot(between(0.8, 1.6), between(-1.6, 1.6)); person(pick(['stand', 'wave']), ax, az, rand() * 6.28, who); }
    } else {
      const n = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k += 1) { const [ax, az] = spot(between(-0.3, 0.3), (k - (n - 1) / 2) * 1.05), turn = look + between(-0.25, 0.25); towel(ax, az, turn); person(pick(['lie', 'front', 'sit', 'sit']), ax, az, turn, who); }
    }
  }
  // Rows of awnings to rent, each with its own chairs.
  for (const [x0, n] of [[-478, 5], [-366, 7], [-206, 6], [-108, 5], [84, 3]]) {
    const colour = pick([BRIGHT[1], BRIGHT[0], BRIGHT[3]]);
    for (let k = 0; k < n; k += 1) {
      const x = x0 + k * 3.7;
      at(x, 92.2, p);
      const c = p.clone(), look = seaward(x), who = { stay: 0.05 + 0.1 * rand(), rank: k / n };
      lists.awning.push({ m: M4(c.x, c.y, c.z, look), top: k % 2 ? BRIGHT[6] : colour, low: colour, ...who });
      for (const e of [-0.7, 0.5]) if (rand() < 0.75) person('chair', c.x + Math.cos(look) * e, c.z - Math.sin(look) * e, look + between(-0.2, 0.2), { ...who, stay: between(0.1, 0.9), shade: 0.66 });
    }
  }

  /* ---- The water's edge and the bathers ------------------------------------ */
  for (let k = 0; k < 330; k += 1) {
    const x = between(WEST + 20, EAST - 10), full = busy(x);
    if (rand() > full) continue;
    const who = { stay: 0.2 + 0.79 * rand(), rank: rand() }, r = rand();
    if (r < 0.24) { at(x, between(111, 117), p); person(rand() < 0.5 ? 'stand' : 'wave', p.x, p.z, seaward(x) + between(-1.6, 1.6), { ...who, child: rand() < 0.5 }); }
    else if (r < 0.74) {
      // Up to the waist or the chest: the sheet of the sea hides the rest.
      const d = between(119, 131), child = rand() < 0.25 && d < 123;
      at(x, d, p);
      const ground = Math.max(level(d), SEA - 1.05), pose = rand() < 0.55 ? 'wade' : 'wadeWave';
      lists[pose].push({ m: M4(p.x, ground, p.z, seaward(x) + between(-2.4, 2.4), child ? 0.68 : between(0.94, 1.05)), ...who, ...clothes() });
    } else { const pose = r < 0.9 ? 'tread' : 'swim'; at(x, between(130, pose === 'swim' ? 162 : 142), p); lists[pose].push({ m: M4(p.x, SEA + 0.02, p.z, seaward(x) + between(-1.9, 1.9), 1), ...who, ...clothes(), pace: [rand() * 6.28, between(2.2, 3)] }); }
  }

  /* ---- Those who walk ------------------------------------------------------ */
  // Along a line of the coast, from one end of the beach to the other and on from the start: the
  // ends are far in the haze or under the café, where nobody sees them turn up.
  const walker = (d, speed, { from = WEST, to = EAST, phase = rand(), wobble = 0.5, stride = 1.52, scale = between(0.93, 1.05), ...rest }) => {
    const dir = speed > 0 ? 1 : -1, span = to - from, seed = rand() * 9;
    // By the metre walked, not by the metre of x: the coast bends.
    const way = [0];
    for (let k = 1; k <= 64; k += 1) { const x = from + span * (k - 0.5) / 64, s = slope(x); way.push(way[k - 1] + span / 64 * Math.sqrt(1 + s * s)); }
    const long = way[64], q = new THREE.Vector3();
    const xAt = (s) => { let lo = 0, hi = 64; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (way[m] <= s) lo = m; else hi = m; } return from + span * (lo + (s - way[lo]) / (way[hi] - way[lo])) / 64; };
    return {
      ...clothes(1, true), pace: [rand() * 6.28, Math.abs(speed) / stride * 6.28], ...rest,
      path(t, out) {
        const s = (((phase * long + speed * t) % long) + long) % long, x = xAt(s), dd = d + wobble * Math.sin(s * 0.11 + seed), m = slope(x);
        at(x, dd, q);
        out.x = q.x; out.y = q.y; out.z = q.z; out.scale = scale;
        out.ry = Math.atan2(dir, dir * m);
      },
    };
  };
  const strollers = [], runners = [];
  for (let k = 0; k < 34; k += 1) strollers.push(walker(between(112.2, 115.6), (rand() < 0.5 ? -1 : 1) * between(0.9, 1.35), { stay: between(0.1, 0.95), rank: k / 34, ...clothes(1, rand() < 0.35), wobble: 0.9 }));
  for (let k = 0; k < 30; k += 1) strollers.push(walker(between(85.2, 87.4), (rand() < 0.5 ? -1 : 1) * between(1, 1.4), { stay: 0.02 + 0.5 * rand(), rank: k / 30, wobble: 0.2 }));
  // Children run at the edge of the wash, back and forth.
  for (let k = 0; k < 26; k += 1) {
    const x0 = between(-450, 70), d0 = between(112, 117), r = between(1.5, 4), w = between(0.5, 0.9), f = rand() * 6.28, q = new THREE.Vector3();
    if (!busy(x0)) continue;
    strollers.push({ ...clothes(), stay: between(0.35, 0.95), rank: rand(), pace: [f, 11],
      path(t, out) { const a = t * w + f; at(x0 + Math.cos(a) * r, d0 + Math.sin(a * 1.31) * r * 0.45, q); out.x = q.x; out.y = q.y; out.z = q.z; out.scale = 0.64; out.ry = Math.atan2(-Math.sin(a), Math.cos(a * 1.31) * 0.6); } });
  }
  for (let k = 0; k < 11; k += 1) runners.push(walker(between(84.9, 87.6), (rand() < 0.5 ? -1 : 1) * between(2.7, 3.5), { stay: 0.01 + 0.2 * rand(), rank: k / 11, stride: 2.3, wobble: 0.15 }));
  // Whoever sells ice cream pushes a yellow cart; the others carry a white box on the shoulder.
  const carts = [];
  for (let k = 0; k < 5; k += 1) {
    const phase = k / 5 + 0.03, speed = k % 2 ? 0.62 : -0.62, coat = { top: new THREE.Color(0xf7f4ea), low: new THREE.Color(0x24406e) };
    const w = walker(k % 2 ? 99.5 : 110.8, speed, { stay: 0.16 + k * 0.04, rank: k * 0.16, phase, wobble: 0.6, scale: 1, ...coat });
    strollers.push(w);
    carts.push({ stay: w.stay, rank: w.rank, top: k % 2 ? new THREE.Color(0xf6c21a) : new THREE.Color(0xfafafa), low: k % 2 ? new THREE.Color(0xd32f22) : new THREE.Color(0x2b7fd0),
      path(t, out) { w.path(t, out); out.x += Math.sin(out.ry) * 0.85; out.z += Math.cos(out.ry) * 0.85; } });
  }

  /* ---- Two games ----------------------------------------------------------- */
  const players = [], balls = [];
  const frame = ([x, d]) => { const o = at(x, d).clone(), look = seaward(x); return (u, v) => { const X = o.x + Math.cos(look) * u + Math.sin(look) * v, Z = o.z - Math.sin(look) * u + Math.cos(look) * v; return [X, level(laidAt(X, Z)), Z]; }; };
  const inVolley = frame(COURTS.volley), inGoals = frame(COURTS.goals);
  const volleyAt = [[-5.6, -2.4], [-2.2, 0.2], [-5.2, 2.6], [5.6, -2.3], [2.3, 0.1], [5.1, 2.5]];
  const jump = (t, k) => Math.max(0, Math.sin(t * 2.1 + k * 2.4) - 0.72) * 1.7;
  volleyAt.forEach(([u, v], k) => players.push({ ...clothes(), stay: 0.3, rank: 0.1, pace: [k, 7],
    path(t, out) { const [x, y, z] = inVolley(u + Math.sin(t * 0.9 + k) * 0.7, v + Math.cos(t * 1.1 + k * 2) * 0.6); out.x = x; out.y = y + jump(t, k); out.z = z; out.scale = 1; out.ry = seaward(x) + (u < 0 ? Math.PI / 2 : -Math.PI / 2); }, ground: inVolley(u, v)[1] }));
  const teams = [new THREE.Color(0xe23b2e), new THREE.Color(0xf4f4f0)];
  const kick = (t) => [Math.sin(t * 0.53) * 9 + Math.sin(t * 1.3) * 2.5, Math.sin(t * 0.79 + 1) * 4.4];
  for (let k = 0; k < 10; k += 1) {
    const side = k % 2 ? 1 : -1, home = [side * (2 + (k >> 1) * 2.6), ((k * 2.7) % 8) - 4], keeper = k > 7;
    const where = (t) => { const [bu, bv] = kick(t); return keeper ? [side * 12.6, bv * 0.3] : [home[0] * 0.62 + bu * 0.5 + Math.sin(t * 0.7 + k) * 1.4, home[1] * 0.7 + bv * 0.5 + Math.cos(t * 0.9 + k * 1.7) * 1.2]; };
    players.push({ ...clothes(), top: teams[k % 2], low: new THREE.Color(0x1b2230), stay: 0.42, rank: 0.15, pace: [k, keeper ? 3 : 10],
      path(t, out) { const [u, v] = where(t), [u2, v2] = where(t + 0.12), [x, y, z] = inGoals(u, v), [x2, , z2] = inGoals(u2, v2); out.x = x; out.y = y; out.z = z; out.scale = 1; out.ry = Math.atan2(x2 - x, z2 - z); } });
  }
  balls.push({ color: new THREE.Color(0xfff6c8), stay: 0.3, rank: 0.1, path(t, out) { const a = t * 0.62, u = Math.cos(a * Math.PI) * 4.4, [x, y, z] = inVolley(u, Math.sin(t * 0.8) * 1.8); out.x = x; out.y = y + 1.7 + Math.abs(Math.sin(a * Math.PI)) * 2.7; out.z = z; out.ry = 0; out.scale = 1; } });
  balls.push({ color: new THREE.Color(0xffffff), stay: 0.42, rank: 0.15, path(t, out) { const [u, v] = kick(t + 0.25), [x, y, z] = inGoals(u, v); out.x = x; out.y = y + 0.12 + Math.max(0, Math.sin(t * 1.9)) * 0.5; out.z = z; out.ry = 0; out.scale = 1; } });

  /* ---- The shapes ----------------------------------------------------------- */
  const onSand = lit({ crowd: true, motion: 'walk', lift: true, name: 'CoastPeople' }), inSea = lit({ crowd: true, motion: 'swim', name: 'CoastSwimmers' }), wading = lit({ crowd: true, motion: 'walk', name: 'CoastWaders' });
  const cloth = lit({ crowd: true, sheer: true, lift: true, name: 'CoastCloth' }), plain = lit({ lift: true, name: 'CoastThings' });
  const parasol = new Shape();
  parasol.paint(0xeeeae0).limb(vec(0, 0, 0), vec(0, 2.3, 0), 0.026, 0.02, 5);
  for (let k = 0; k < 8; k += 1) {
    const a = k / 8 * Math.PI * 2, b = (k + 1) / 8 * Math.PI * 2, r = 1.18;
    const A = vec(Math.sin(a) * r, 1.9, Math.cos(a) * r), B = vec(Math.sin(b) * r, 1.9, Math.cos(b) * r), A2 = vec(Math.sin(a) * r * 0.55, 2.14, Math.cos(a) * r * 0.55), B2 = vec(Math.sin(b) * r * 0.55, 2.14, Math.cos(b) * r * 0.55);
    parasol.paint(0xffffff, k % 2 ? TOP : LOW).face([A, B, B2, A2]).face([A2, B2, vec(0, 2.26, 0)]).face([A.clone().add(vec(0, -0.16, 0)), B.clone().add(vec(0, -0.16, 0)), B, A], 0.9);
  }
  const awning = new Shape();
  awning.paint(0xdedad0);
  for (const [u, v] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) awning.limb(vec(u, 0, v), vec(u, 2.15, v), 0.035, 0.035, 4, false);
  const crest = [vec(-0.7, 2.75, 0), vec(0.7, 2.75, 0)], eave = [vec(-1.6, 2.15, 1.4), vec(1.6, 2.15, 1.4), vec(1.6, 2.15, -1.4), vec(-1.6, 2.15, -1.4)];
  awning.paint(0xffffff, TOP).face([eave[0], eave[1], crest[1], crest[0]]).face([eave[2], eave[3], crest[0], crest[1]]);
  awning.paint(0xffffff, LOW).face([eave[1], eave[2], crest[1]]).face([eave[3], eave[0], crest[0]]);
  for (let k = 0; k < 4; k += 1) { const a = eave[k], b = eave[(k + 1) % 4]; awning.face([a.clone().add(vec(0, -0.28, 0)), b.clone().add(vec(0, -0.28, 0)), b, a], 0.9); }
  const towel = new Shape();
  towel.paint(0xffffff).face([vec(-0.42, 0, 0.92), vec(0.42, 0, 0.92), vec(0.42, 0, -0.92), vec(-0.42, 0, -0.92)]).paint(0xb9b9b9).face([vec(-0.42, 0.006, 0.7), vec(0.42, 0.006, 0.7), vec(0.42, 0.006, 0.56), vec(-0.42, 0.006, 0.56)]).face([vec(-0.42, 0.006, -0.56), vec(0.42, 0.006, -0.56), vec(0.42, 0.006, -0.7), vec(-0.42, 0.006, -0.7)]);
  const cooler = new Shape();
  cooler.paint(0xffffff).box(0, 0.17, 0, 0.55, 0.34, 0.36).paint(0xf4f4f4).box(0, 0.37, 0, 0.58, 0.07, 0.39);
  const cart = new Shape();
  cart.paint(0xffffff, TOP).box(0, 0.72, 0, 0.62, 0.6, 0.95).paint(0xffffff, LOW).box(0, 1.05, 0, 0.66, 0.08, 1).box(0, 0.6, 0, 0.64, 0.14, 0.97);
  cart.paint(0x1b1b1b).limb(vec(-0.34, 0.24, 0.1), vec(-0.28, 0.24, 0.1), 0.24, 0.24, 9).limb(vec(0.28, 0.24, 0.1), vec(0.34, 0.24, 0.1), 0.24, 0.24, 9);
  const ball = new Shape();
  ball.paint(0xffffff).ball(vec(0, 0, 0), 0.17, { sides: 7, rings: 5 });

  const pools = [], put = (...a) => { const q = pool(...a); pools.push(q); group.add(q.mesh); if (q.under) group.add(q.under); return q; };
  put('stand', figure('stand'), onSand, lists.stand, { shade: { w: 0.42, h: 1.7 } });
  put('wave', figure('wave'), onSand, lists.wave, { shade: { w: 0.5, h: 1.7 } });
  put('walk', figure('walk'), onSand, [...strollers, ...runners, ...players], { shade: { w: 0.42, h: 1.7 } });
  put('sit', figure('sit'), onSand, lists.sit, { shade: { w: 0.45, h: 0.8 } });
  put('chair', figure('chair'), onSand, lists.chair, { shade: { w: 0.45, h: 0.95 } });
  put('lie', figure('lie'), onSand, lists.lie);
  put('front', figure('front'), onSand, lists.front);
  put('wade', figure('stand'), wading, lists.wade);
  put('wadeWave', figure('wave'), wading, lists.wadeWave);
  put('tread', figure('tread'), inSea, lists.tread);
  put('swim', figure('swim'), inSea, lists.swim);
  put('parasol', parasol, cloth, lists.parasol, { shade: { r: 1.22, h: 1.95, lean: 0.75 } });
  put('awning', awning, cloth, lists.awning, { shade: { r: 1.75, h: 2.3 } });
  put('towel', towel, plain, lists.towel);
  put('cooler', cooler, plain, lists.cooler);
  put('cart', cart, onSand, carts, { shade: { w: 0.5, h: 1.05 } });
  put('ball', ball, plain, balls);

  /* ---- What stays when everybody has gone ----------------------------------- */
  const s = new Shape();
  // The promenade between the road and the sand: a pale floor with darker bands, and its step down.
  for (let x = WEST - 60; x < 122; x += 3) {
    const q = (u, d, y) => at(u, d).clone().setY(y), a = q(x, 84.1, -59.94), b = q(x + 3, 84.1, -59.94), c = q(x + 3, 88.4, -59.94), e = q(x, 88.4, -59.94);
    s.paint(Math.round((x - WEST) / 3) % 4 ? 0xcfc3ad : 0xb08d6c).face([e, c, b, a]);
    s.paint(0xd9d2c2).face([e.clone().setY(-60.6), c.clone().setY(-60.6), c, e]);
  }
  const place = (x, d, y = null) => { at(x, d, p); s.move(p.x, y ?? p.y, p.z, seaward(x)); };
  KIOSKS.forEach((x, k) => {
    place(x, 90.6, -60.35);
    s.paint(k % 2 ? 0xf2efe6 : 0x2c6fb3).box(0, 1.25, 0, 5, 2.5, 3).paint(0x10181f, PANE).box(0, 1.65, 1.42, 3.8, 1, 0.24).paint(0xc9a06a, OWN).box(0, 1.08, 1.7, 4.2, 0.09, 0.62);
    s.paint(k % 2 ? 0xd8452f : 0xf4f1e8).box(0, 2.62, 0.35, 5.9, 0.16, 4.2).paint(k % 2 ? 0xf4f1e8 : 0xd8452f).box(0, 2.95, 0, 3.4, 0.55, 0.14);
    for (const u of [-1.6, 0.1, 1.7]) s.paint(0xf0ede4).box(u, 0.72, 3.4, 0.7, 0.05, 0.7).limb(vec(u, 0, 3.4), vec(u, 0.7, 3.4), 0.03, 0.03, 4, false);
  });
  for (const x of TOWERS) {
    place(x, 103);
    s.paint(0xd9d4c8);
    for (const [u, v] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) s.limb(vec(u * 1.25, -0.2, v * 1.25), vec(u, 3.1, v), 0.07, 0.06, 4, false);
    s.paint(0xe9502d).box(0, 2.5, 0, 2.2, 0.12, 2.2, { bottom: true }).paint(0xf6f2e8).box(0, 2.95, -1.02, 2.1, 0.8, 0.08).box(-1.02, 2.95, 0, 0.08, 0.8, 2.1).box(1.02, 2.95, 0, 0.08, 0.8, 2.1);
    s.paint(0xf6f2e8);
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.limb(vec(u, 2.5, v), vec(u, 4.4, v), 0.05, 0.05, 4, false);
    s.paint(0xe9502d).box(0, 4.6, 0, 2.9, 0.42, 2.9, { top: 0.2, bottom: true });
    s.paint(0xe6e2d8).limb(vec(1.5, -0.1, 1.5), vec(1.5, 5.6, 1.5), 0.035, 0.03, 4).paint(0xd31f1f).face([vec(1.5, 5.5, 1.5), vec(1.5, 4.9, 1.5), vec(2.4, 4.95, 1.42), vec(2.4, 5.45, 1.42)]).face([vec(1.5, 4.9, 1.5), vec(1.5, 5.5, 1.5), vec(2.4, 5.45, 1.42), vec(2.4, 4.95, 1.42)]);
    s.paint(0xc9c3b5).limb(vec(-0.4, 0, 2.3), vec(-0.4, 2.5, 1.1), 0.04, 0.04, 4, false).limb(vec(0.4, 0, 2.3), vec(0.4, 2.5, 1.1), 0.04, 0.04, 4, false);
  }
  { // The net, and the two goals.
    const [x, d] = COURTS.volley;
    place(x, d);
    s.paint(0xe8e4da).limb(vec(0, -0.1, -4.2), vec(0, 2.5, -4.2), 0.05, 0.05, 5).limb(vec(0, -0.1, 4.2), vec(0, 2.2, 4.2), 0.05, 0.05, 5);
    s.paint(0xf6f4ee).box(0, 2.35, 0, 0.03, 0.08, 8.4, { bottom: true }).box(0, 1.5, 0, 0.03, 0.06, 8.4, { bottom: true });
    for (let k = 0; k < 13; k += 1) s.box(0, 1.92, -4.2 + k * 0.7, 0.02, 0.8, 0.03);
    place(...COURTS.goals);
    for (const u of [-13.4, 13.4]) s.paint(0xf6f4ee).limb(vec(u, -0.1, -2), vec(u, 2, -2), 0.05, 0.05, 5).limb(vec(u, -0.1, 2), vec(u, 2, 2), 0.05, 0.05, 5).limb(vec(u, 2, -2), vec(u, 2, 2), 0.05, 0.05, 5);
  }
  s.place();
  const still = new THREE.Mesh(s.build(), lit({ lift: true, name: 'CoastStill', night: true }));
  still.name = 'Coast_Still';
  group.add(still);

  // Palms along the promenade.
  const palm = new Shape(), top = vec(0.5, 7.2, 0);
  palm.paint(0x8d7a60).limb(vec(0, -0.4, 0), vec(0.14, 2.6, 0), 0.24, 0.18, 6, false).limb(vec(0.14, 2.6, 0), vec(0.32, 5.2, 0), 0.18, 0.15, 6, false).limb(vec(0.32, 5.2, 0), top, 0.15, 0.13, 6);
  for (let k = 0; k < 11; k += 1) {
    const a = k / 11 * Math.PI * 2 + (k % 3) * 0.2, long = 2.5 + (k % 4) * 0.25, drop = 0.6 + (k % 3) * 0.5, out = (t) => top.clone().add(vec(Math.sin(a) * long * t, Math.sin(t * 1.9) * 0.75 - drop * t * t * 1.7, Math.cos(a) * long * t)), side = vec(Math.cos(a), 0, -Math.sin(a));
    for (let j = 0; j < 4; j += 1) {
      const t0 = j / 4, t1 = (j + 1) / 4, w = (t) => 0.36 * Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI) + 0.02, m0 = out(t0), m1 = out(t1);
      for (const e of [-1, 1]) {
        const a0 = m0.clone().addScaledVector(side, e * w(t0)).add(vec(0, -w(t0) * 0.5, 0)), a1 = m1.clone().addScaledVector(side, e * w(t1)).add(vec(0, -w(t1) * 0.5, 0));
        palm.paint(j % 2 ? 0x4f7a2f : 0x3f6a28).face(e > 0 ? [m0, a0, a1, m1] : [m0, m1, a1, a0]);
      }
    }
  }
  const palms = [];
  for (let x = WEST; x < 118; x += 15.5) {
    if (STEPS.some((e) => x > e - 3 && x < e + 13)) continue;
    at(x, 88, p); palms.push({ m: M4(p.x, -60, p.z, rand() * 6.28, between(0.85, 1.2)), rank: rand() * 0.6 });
  }
  put('palm', palm, lit({ motion: 'none', sheer: true, name: 'CoastPalm' }), palms, { shade: { r: 2.1, h: 6.6 }, flat: false });

  // The groynes: rocks tipped into the sea to hold the sand.
  const rock = new Shape();
  rock.paint(0x8a8178).ball(vec(0, 0, 0), 1, { sides: 6, rings: 4, rough: 0.55, seed: 5, low: 0.55 });
  const rocks = [];
  for (const x of GROYNES) for (let k = 0; k < 78; k += 1) {
    const d = 108 + 51 * (k / 78) + between(-1.5, 1.5), wide = 3.6 + 1.6 * (k / 78), q = at(x, d).clone(), turn = seaward(x), off = between(-1, 1) * wide;
    const y = Math.max(level(d) + 0.2, SEA - 0.2) + (1 - Math.abs(off) / wide) * 1.5, grey = between(0.6, 1.1);
    rocks.push({ m: M4(q.x + Math.cos(turn) * off, y, q.z - Math.sin(turn) * off, rand() * 6.28, between(0.8, 1.7)), color: new THREE.Color(grey, grey * 0.97, grey * 0.93), rank: 0 });
  }
  put('rock', rock, lit({ name: 'CoastRock' }), rocks);

  return { group, pools };
}
