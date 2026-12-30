// The beach, the boats, the cliff and its road (kitchen/fx/coast-life.js), on a page of their own
// (coast.html): what is there, that everybody stands on something, that nobody runs into anybody, and
// what the hour, the graphics level and the rival's plant change.
// Usage: node tools/kitchen-tests/coast.mjs <outDir>   (dev server on 5180)
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location()?.url ?? '')) errors.push(m.text()); });
await p.setViewport({ width: 1280, height: 720 });
await p.goto('http://localhost:5180/tools/kitchen-tests/coast.html', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.ready, { timeout: 120000 });
const shot = async (name, view, options = {}) => { const r = await p.evaluate((v, o) => window.view(v, o), view, options); if (outDir) writeFileSync(`${outDir}/${name}.png`, Buffer.from(r.url.split(',')[1], 'base64')); return r; };
await p.evaluate(() => {
  window.count = (...names) => life.pools.filter((q) => names.includes(q.mesh.name.slice(6)) && q.mesh.visible).reduce((n, q) => n + q.count, 0);
  window.PEOPLE = ['stand', 'wave', 'walk', 'sit', 'chair', 'lie', 'front', 'wade', 'wadeWave', 'tread', 'swim'];
  window.BOATS = ['fishing', 'sail', 'launch', 'ship'];
  // Where each copy is now, and how far out from the coast's edge.
  window.places = (...names) => life.pools.filter((q) => names.includes(q.mesh.name.slice(6))).flatMap((q) => { const m = new THREE.Matrix4(), out = []; for (let k = 0; k < q.count; k += 1) { q.mesh.getMatrixAt(k, m); const e = m.elements; out.push({ name: q.mesh.name, x: e[12], y: e[13], z: e[14], d: laidAt(e[12], e[14]) }); } return out; });      // d: of the layout (kitchen/fx/coast.js)
});

// 1. A full beach in the afternoon, and a few boats.
await shot('c1-beach', [-150, -52, 160, -240, -59, 150], { t: 1 });
const full = await p.evaluate(() => ({ people: count(...PEOPLE), parasols: count('parasol'), towels: count('towel'), boats: count(...BOATS), cars: count('car', 'bus'), plants: count('mat', 'bush', 'scrub', 'agave') }));
check('the beach is full: people, parasols, towels', full.people > 600 && full.parasols > 150 && full.towels > 250, JSON.stringify(full));
check('and there are a few boats, no more', full.boats >= 4 && full.boats <= 9, String(full.boats));

// 2. Everybody on the sand or in the water, and nobody by the plant's outfall.
const lost = await p.evaluate(() => places(...PEOPLE).filter(({ name, x, y, d }) => {
  const wet = /tread|swim/.test(name), ground = Math.max(level(d), SEA - 1.05);
  return (x > 165 && x < 335) || d < 84 || d > 170 || (wet ? Math.abs(y - SEA) > 0.4 : Math.abs(y - ground) > 0.12 && !(y > ground && y - ground < 1.4 && /walk/.test(name)));
}).slice(0, 4));
check('everybody stands on the sand or floats, none near the outfall', lost.length === 0, JSON.stringify(lost));

// 3. Five minutes of it: the cars keep their lane and their distance; the boats keep clear of each other and of the pier.
const drive = await p.evaluate(() => {
  let gap = Infinity, off = 0, near = Infinity, hits = 0, sunk = 0;
  for (let s = 0; s < 600; s += 1) {
    life.update(0.5);
    const cars = places('car', 'bus');
    for (const c of cars) if (Math.abs(c.y + 60) > 0.1 || ![63.7, 66.7, 75.3, 78.3].some((l) => Math.abs(c.d - l) < 0.05)) off += 1;
    for (let i = 0; i < cars.length; i += 1) for (let j = 0; j < i; j += 1) if (Math.abs(cars[i].d - cars[j].d) < 1) gap = Math.min(gap, Math.hypot(cars[i].x - cars[j].x, cars[i].z - cars[j].z));
    const boats = places('fishing', 'sail', 'launch', 'rowing');
    for (let i = 0; i < boats.length; i += 1) {
      for (let j = 0; j < i; j += 1) near = Math.min(near, Math.hypot(boats[i].x - boats[j].x, boats[i].z - boats[j].z));
      if (Math.abs(boats[i].y - SEA) > 0.6) sunk += 1;
      // The deck is four metres wide, the restaurant at its end thirty; both square to the coast.
      const foot = at(PIER.x, 0), turn = seaward(PIER.x), dx = boats[i].x - foot.x, dz = boats[i].z - foot.z;
      const out = dx * Math.sin(turn) + dz * Math.cos(turn), aside = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn));
      if (out < PIER.to + 36 && aside < (out > PIER.to - 4 ? 19 : 5)) hits += 1;
    }
  }
  return { gap: +gap.toFixed(1), off, near: +near.toFixed(1), hits, sunk };
});
check('the cars keep their lane and never touch', drive.off === 0 && drive.gap > 6, JSON.stringify(drive));
check('the boats float, clear of each other and of the pier', drive.sunk === 0 && drive.near > 6 && drive.hits === 0, JSON.stringify(drive));

// 4. The hour: it fills in the morning, empties by dusk, and the lamps come on.
const at_ = (hour, night) => p.evaluate((h, n) => { life.update(0.1, { hour: h, night: n }); return { people: count(...PEOPLE), lamps: count('glow'), parasols: count('parasol'), birds: count('pelican') + count('gull') + count('vulture') }; }, hour, night);
const dawn = await at_(0.02, 0), noon = await at_(0.45, 0), dusk = await at_(0.78, 0.1), night = await at_(1, 1);
await shot('c2-night', [-60, -20, 260, -150, -60, 170], { t: 0.1, hour: 1, night: 1 });
check('it fills in the morning and empties by dusk', dawn.people < noon.people * 0.25 && noon.people > full.people * 0.95 && dusk.people < noon.people * 0.5 && night.people < noon.people * 0.06 && night.parasols < 5, JSON.stringify({ dawn, noon, dusk, night }));
check('the lamps of the road are on only at night', noon.lamps === 0 && night.lamps > 20);
check('no bird flies in the dark', noon.birds > 30 && night.birds === 0, `${noon.birds} → ${night.birds}`);

// 5. A light graphics level draws fewer, not none; the whole of it is a bounded number of draws.
const light = await p.evaluate(() => { life.detail(0.35); life.update(0.1); const n = count(...PEOPLE), boats = count(...BOATS); life.detail(1); life.update(0.1); return { n, boats }; });
check('a light level has a third of the people and all the boats', light.n > full.people * 0.2 && light.n < full.people * 0.5 && light.boats === full.boats, JSON.stringify(light));
const cost = await p.evaluate(() => { let draws = 0, triangles = 0; life.group.traverse((o) => { if (!o.isMesh || !o.visible) return; draws += 1; triangles += (o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : o.geometry.instanceCount !== Infinity && o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); }); return { draws, triangles: Math.round(triangles) }; });
check('it costs at most 75 draws and 420 thousand triangles', cost.draws <= 75 && cost.triangles <= 420000, JSON.stringify(cost));

// 6. Nothing of it is drawn with the back to the sea.
const seen = await p.evaluate(() => { const to = (z) => { cam.position.set(0, 1.65, 10); cam.lookAt(0, 1.5, z); cam.updateMatrixWorld(true); life.look(cam); return life.group.visible; }; return [to(40), to(-40)]; });
check('it is put away when the camera looks at the café', seen[0] && !seen[1], JSON.stringify(seen));

// 7. The rival's stain on the water sends the pelicans away (kitchen/idle/shore.js).
const birds = await p.evaluate(() => { const n = (d) => { life.dirty = d; life.update(0.1); return count('pelican'); }; const r = [n(0), n(1)]; life.dirty = 0; return r; });
check('fewer pelicans over a dirty sea', birds[0] > birds[1] && birds[1] > 0, JSON.stringify(birds));
const still = await p.evaluate(() => { let n = 0; root.traverse((o) => { if (/^Vista_VistaCar\d/.test(o.name) && o.visible) n += 1; }); return n; });
check('the still cars of the model are put away', still === 0);

console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, log, errors, cost }, null, 1));
await b.close();
