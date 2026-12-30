// What a day of customers leaves in the room: coffee on the floor, crumbs, footprints, a cup somebody
// dropped, sand from the beach, a table nobody has wiped. Only the picture: which places are dirty is
// counted by idle/economy.js (config.js › DIRT), and idle/world.js finds the one in front of the eye.
//
//   createDirt(dress) → { group, show(places, dt), near() }
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TABLE = 0.752;          // m: the top of the tables for two
// One of a kind in each place, clear of the furniture and of what the closed years left (cleanup.js).
// The save keeps the number of the place: add new ones at the end.
export const dirtSites = [
  { kind: 'prints', x: 1.3, z: 8.3, turn: 0.12 },
  { kind: 'spill', x: 0.3, z: 7.4, turn: 0.6 },
  { kind: 'crumbs', x: -2.3, z: 4.6, turn: 1.1 },
  { kind: 'cup', x: 2.0, z: 5.0, turn: -0.7 },
  { kind: 'spill', x: 1.5, z: 3.4, turn: 2.4 },
  { kind: 'table', x: 4.58, z: 8.4, y: TABLE, turn: 0.3 },
  { kind: 'crumbs', x: 4.65, z: 5.75, turn: 2.7 },
  { kind: 'sand', x: 0.3, z: 9.25, turn: 0.2 },
  { kind: 'table', x: -3.58, z: 3.3, y: TABLE, turn: 2.1 },
  { kind: 'cup', x: -1.05, z: 7.45, turn: 2.2 },
];
const FADE = 1.6, WIPE = 0.45;     // s: how long one takes to come, and to go

const canvas = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d'); };
// An uneven round: a puddle, a drop.
function blot(g, x, y, r, rand, uneven = 0.18) {
  const n = 18, far = Array.from({ length: n }, () => r * (1 - uneven + 2 * uneven * rand()));
  const at = (k) => [x + Math.cos((k / n) * 2 * Math.PI) * far[k % n], y + Math.sin((k / n) * 2 * Math.PI) * far[k % n]];
  const mid = (k) => { const [a, b] = at(k), [c, d] = at(k + 1); return [(a + c) / 2, (b + d) / 2]; };
  g.beginPath(); g.moveTo(...mid(0));
  for (let k = 1; k <= n; k += 1) g.quadraticCurveTo(...at(k), ...mid(k));
  g.closePath();
}
// Coffee on a surface, in one piece: thin in the middle, a dark rim where it dried first.
// `drops`: [x, y, r] of each round, as shares of the picture.
function coffee(g, px, rand, drops) {
  const paths = drops.map(([x, y, r]) => { const seed = rand() * 1e6; return () => { let s = seed; blot(g, x * px, y * px, r * px, () => (s = (s * 9.7 + 0.31) % 1)); return [x * px, y * px, r * px]; }; });
  g.save();
  g.strokeStyle = 'rgb(20,9,4)';
  for (const path of paths) { const [, , r] = path(); g.lineWidth = Math.max(2, r * 0.09); g.stroke(); }
  for (const path of paths) {
    const [x, y, r] = path(), wash = g.createRadialGradient(x, y, 0, x, y, r * 1.15);
    wash.addColorStop(0, 'rgb(66,35,17)'); wash.addColorStop(0.7, 'rgb(54,28,13)'); wash.addColorStop(1, 'rgb(40,20,9)');
    g.fillStyle = wash; g.fill();
  }
  // The floor shows through all of it alike.
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = 'rgba(0,0,0,.87)'; g.fillRect(0, 0, px, px);
  g.restore();
}

// What lies flat, painted on `size` metres of it; what stands up goes in `parts`.
const KINDS = {
  spill: { size: 1.1, wet: true, paint(g, px, rand) {
    const drops = [[0.5, 0.48, 0.2], [0.65, 0.59, 0.1], [0.37, 0.58, 0.08]];
    for (let k = 0; k < 14; k += 1) { const a = rand() * 6.28, r = 0.27 + 0.18 * rand(); drops.push([0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a), 0.006 + 0.02 * rand() * rand()]); }
    coffee(g, px, rand, drops);
  } },
  crumbs: { size: 0.9, paint(g, px, rand) { dust(g, px, rand, '214,172,112', 1500, 0.16, 3.4); }, parts(put, rand) { scatter(put, rand, 90, 0.32, 1.5); napkin(put, rand, 0.16, -0.1, 1.35); napkin(put, rand, -0.2, 0.13, 1.1); } },
  // Somebody came in from the cliff with earth on their shoes: left, right, each print fainter than the last.
  prints: { size: 1.9, paint(g, px, rand) {
    const m = px / 1.9;
    for (let k = 0; k < 7; k += 1) {
      const side = k % 2 ? 1 : -1, x = 0.5 * px + side * 0.105 * m, y = (0.93 - k * 0.135) * px, ink = `rgba(176,152,118,${(0.8 - k * 0.09).toFixed(2)})`;
      g.save(); g.translate(x, y); g.rotate(side * 0.13 + 0.05 * (rand() - 0.5)); g.fillStyle = ink;
      g.beginPath(); g.ellipse(0, -0.052 * m, 0.047 * m, 0.088 * m, 0, 0, 6.283); g.fill();
      g.beginPath(); g.ellipse(0, 0.098 * m, 0.036 * m, 0.042 * m, 0, 0, 6.283); g.fill();
      // The tread: the lines of the sole left the floor clean.
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.72)';
      for (let j = -5; j <= 5; j += 1) g.fillRect(-0.05 * m, (j * 0.0165 - 0.052) * m, 0.1 * m, 0.005 * m);
      g.fillRect(-0.05 * m, 0.09 * m, 0.1 * m, 0.006 * m);
      g.restore();
    }
    dust(g, px, rand, '176,152,118', 420, 0.2);
  } },
  cup: { size: 0.8, wet: true, paint(g, px, rand) {
    coffee(g, px, rand, [[0.33, 0.52, 0.13], [0.24, 0.63, 0.06], ...Array.from({ length: 6 }, () => [0.1 + 0.3 * rand(), 0.35 + 0.4 * rand(), 0.006 + 0.012 * rand()])]);
  }, parts(put) {
    // A paper cup on its side, its sleeve, and the lid a step away.
    const over = (geo) => geo.rotateZ(Math.PI / 2 - 0.09);
    put(over(new T.CylinderGeometry(0.043, 0.031, 0.115, 22, 1, true)), 0xf1ebdf, 0.035, 0.04, 0, 0.3);
    put(over(new T.CylinderGeometry(0.0405, 0.0358, 0.045, 22, 1, true).translate(0, 0.004, 0)).scale(1, 1.03, 1.03), 0x8a5a34, 0.035, 0.04, 0, 0.3);
    put(new T.CylinderGeometry(0.045, 0.047, 0.012, 22), 0x2b2622, -0.02, 0.0065, 0.23, 0);
    put(new T.CylinderGeometry(0.035, 0.041, 0.008, 22), 0x2b2622, -0.02, 0.016, 0.23, 0);
  } },
  // From the beach, on somebody's sandals.
  sand: { size: 1.1, paint(g, px, rand) { dust(g, px, rand, '214,184,134', 5200, 0.15, 2.1); dust(g, px, rand, '176,142,94', 1500, 0.13, 1.8); }, parts(put, rand) {
    for (let k = 0; k < 9; k += 1) { const a = rand() * 6.28, r = 0.3 * rand(); put(new T.IcosahedronGeometry(0.006 + 0.007 * rand(), 0).scale(1, 0.6, 1.2), k % 3 ? 0xb9a27c : 0xe9e2d3, r * Math.cos(a), 0.004, r * Math.sin(a), rand() * 3); }
  } },
  table: { size: 0.56, wet: true, paint(g, px, rand) {
    // The tables are nearly black: what shows on them is the milk.
    g.fillStyle = 'rgba(190,150,108,.72)';
    for (const [x, y, r] of [[0.62, 0.34, 0.06], [0.70, 0.38, 0.026], [0.55, 0.28, 0.014]]) { blot(g, x * px, y * px, r * px, rand); g.fill(); }
    for (const [x, y, r] of [[0.38, 0.36, 0.072], [0.44, 0.42, 0.072], [0.66, 0.62, 0.066]]) {
      g.beginPath(); g.arc(x * px, y * px, r * px, rand() * 3, rand() * 3 + 5.1); g.lineWidth = 0.011 * px; g.strokeStyle = 'rgba(190,150,108,.72)'; g.stroke();
    }
    dust(g, px, rand, '214,172,112', 420, 0.17);
  }, parts(put, rand) {
    scatter(put, rand, 24, 0.19); napkin(put, rand, -0.13, 0.12, 0.85);
    // The cup somebody finished, with what was left dry at the bottom.
    put(new T.LatheGeometry([[0, 0.004], [0.024, 0.002], [0.036, 0.055], [0.033, 0.055], [0.022, 0.009], [0, 0.009]].map(([r, h]) => new T.Vector2(r, h)), 22), 0xece6d8, 0.09, 0, 0.07, 0);
    put(new T.CircleGeometry(0.0225, 18).rotateX(-Math.PI / 2), 0x3a2012, 0.09, 0.0105, 0.07, 0);
    put(new T.TorusGeometry(0.015, 0.0042, 7, 14), 0xece6d8, 0.129, 0.031, 0.07, 0);
  } },
};
// Grains thrown about, thick in the middle.
function dust(g, px, rand, color, many, wide, grain = 2.6) {
  for (let k = 0; k < many; k += 1) {
    const a = rand() * 6.283, r = Math.sqrt(-2 * Math.log(1 - 0.94 * rand())) * wide * px, s = 0.8 + grain * rand();
    g.fillStyle = `rgba(${color},${(0.35 + 0.5 * rand()).toFixed(2)})`;
    g.fillRect(0.5 * px + r * Math.cos(a), 0.5 * px + 0.86 * r * Math.sin(a), s, s);
  }
}
const CRUST = [0xc88d4b, 0xa8692f, 0xe0b577, 0x8a5426];
function scatter(put, rand, many, wide, size = 1) {
  for (let k = 0; k < many; k += 1) {
    const a = rand() * 6.283, r = wide * Math.sqrt(rand()), s = size * (0.003 + 0.009 * rand() * rand());
    put(new T.IcosahedronGeometry(s, 0).scale(1, 0.7, 1.4), CRUST[k % 4], r * Math.cos(a), s * 0.6, r * Math.sin(a), rand() * 6);
  }
}
// A paper napkin somebody rolled into a ball.
function napkin(put, rand, x, z, size = 1) {
  const geo = new T.IcosahedronGeometry(0.036 * size, 2), p = geo.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
    if (!seen.has(key)) seen.set(key, 0.68 + 0.5 * rand());
    const s = seen.get(key); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
  }
  geo.computeVertexNormals();
  put(geo, 0xefe9dd, x, 0.024 * size, z, rand() * 6);
}

function build(at) {
  const { kind, x, y = 0, z, turn } = dirtSites[at], d = KINDS[kind], group = new T.Group();
  let seed = 911 + at * 577;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const px = 512, g = canvas(px), parts = [];
  d.paint(g, px, rand);
  const map = new T.CanvasTexture(g.canvas);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const stain = new T.Mesh(new T.PlaneGeometry(d.size, d.size).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: d.wet ? 0.16 : 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  stain.position.y = 0.0012;
  group.add(stain);
  d.parts?.((geo, color, px_, py, pz, angle) => {
    const flat = geo.index ? geo.toNonIndexed() : geo, tint = new T.Color(color), n = flat.attributes.position.count, colors = new Float32Array(3 * n);
    for (let i = 0; i < n; i += 1) tint.toArray(colors, 3 * i);
    flat.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(flat.rotateY(angle).translate(px_, py, pz));
  }, rand);
  if (parts.length) group.add(new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide, transparent: true })));
  group.position.set(x, y, z);
  group.rotation.y = turn;
  return group;
}

// `dress(node)`: what the room does to whatever it holds (its layer, no clicks).
export function createDirt(dress) {
  const group = new T.Group(), made = new Map();      // place → { node, seen: 0 to 1, on }
  group.name = 'Cafe_Dirt';
  let started = false;
  return {
    group,
    // The places dirty now. One that is new comes little by little; one just cleaned is wiped off.
    show(places, dt) {
      for (const at of places) {
        if (made.has(at) || !dirtSites[at]) continue;
        const node = build(at);
        dress(node); group.add(node);
        made.set(at, { node, seen: started ? 0 : 1, on: true });      // what was there when the game began is there
      }
      if (dt > 0) started = true;
      for (const [at, d] of made) {
        d.on = places.includes(at);
        d.seen = Math.max(0, Math.min(1, d.seen + (d.on ? dt / FADE : -dt / WIPE)));
        if (!d.on && d.seen === 0) {
          group.remove(d.node); made.delete(at);
          d.node.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
          continue;
        }
        d.node.traverse((o) => { if (o.isMesh) o.material.opacity = d.seen; });
      }
    },
    // Where each one is, for the eye to find it.
    near: () => [...made].filter(([, d]) => d.on).map(([at]) => ({ at, kind: dirtSites[at].kind, x: dirtSites[at].x, y: dirtSites[at].y ?? 0, z: dirtSites[at].z })),
  };
}
