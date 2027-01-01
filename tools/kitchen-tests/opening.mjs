// The day the café opens: the light board shuts again once there is light, nobody comes in while the
// room is still a mess and every piece of it can be reached, the first order is taken with E wherever
// one looks, and the kitchen can be walked round its island on both sides.
// Usage: node tools/kitchen-tests/opening.mjs [outDir]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', protocolTimeout: 400000, args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 960, height: 540 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const shot = async (name) => { if (outDir) await p.screenshot({ path: `${outDir}/opening-${name}.png` }); };
const card = () => p.evaluate(() => ['.kitchen__card', '[data-kitchen-hint]'].map((q) => document.querySelector(q)?.innerText ?? '').join(' ').replace(/\s+/g, ' ').trim());
const target = () => p.evaluate(() => document.querySelector('[data-kitchen-target]').textContent);
const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 250) { const v = await fn(); if (v) return v; await wait(250); } return null; };

await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate(async () => {
  const { newState } = await import('/kitchen/idle/economy.js');
  const { store } = await import('/kitchen/idle/save.js');
  // A café that opened when only its boards had to go: nobody has been served, so it is cleared first.
  store({ ...newState(), scenes: { opening: 0, 'tidy:Cafe_Mess_22_Boards': 0 } });
});
await p.goto('http://localhost:5180/kitchen.html', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.world()?.loaded());
await wait(4000);

// The keys are for who has the mouse in the game, as a player has after a click in the view.
await p.evaluate(() => { if (!document.pointerLockElement) document.querySelector('[data-kitchen-canvas]').requestPointerLock(); });
await wait(300);

// The light board: three goes, and then its door.
const fuse = await dbg((k) => k.world().board());
await dbg((k, c, x, z) => k.standAt(x - 0.2, z + 1.3, x, 1.4, z), fuse.x, fuse.z);
for (let i = 0; i < 3; i += 1) { await wait(250); await dbg((k) => k.use()); }
await until(() => dbg((k) => k.world().board().open > 0.95));
const on = await dbg((k) => k.world().board());
check('three goes bring the light, and the board is left open', on.power === true && on.lid && on.open > 0.9, JSON.stringify(on));
check('with its door to close', /close the light board/.test(await target()), await target());
await shot('board-open');
await dbg((k) => k.use());
await until(() => dbg((k) => k.world().board().open < 0.05));
const closed = await dbg((k) => k.world().board());
check('E shuts it, and the light stays', !closed.lid && closed.open < 0.1 && closed.power === true, JSON.stringify(closed));
await shot('board-closed');
await dbg((k) => k.use()); await wait(300);
check('and E opens it again', await dbg((k) => k.world().board().lid));
await dbg((k) => k.use());

// The room: shut until the last piece is cleared.
const first = await dbg((k, c) => ({ shut: c.shut(), left: k.world().mess().filter((m) => m.there).length, guests: k.customers().count(), cast: k.world().cast().map((p) => p.id) }));
check('light and no boards are not enough: the café is shut, with nobody in it', first.shut && first.left > 5 && first.guests === 0 && !first.cast.includes('lucho'), JSON.stringify(first));
check('the card counts what is left', new RegExp(`Left: ${first.left}\\b`).test(await card()), (await card()).slice(0, 160));
await p.keyboard.press('q'); await wait(200);
const faced = await dbg((k) => { const { yaw } = k.view(), q = k.kitchen().camera.position, near = k.world().mess().filter((m) => m.there).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; const w = Math.atan2(q.x - near.x, q.z - near.z) - yaw; return Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); });
check('Q looks at the nearest of it', faced < 0.05, String(faced));

// Each piece from where a player can stand, with E, one after another.
const unreached = [];
let asked = 0;
for (let n = first.left; n > 0; n -= 1) {
  const got = await dbg((k) => {
    const seen = k.world().mess().filter((m) => m.there);
    for (const m of seen) for (let r = 0.5; r < 2.3; r += 0.15) for (let a = 0; a < 24; a += 1) {
      const x = m.x + Math.sin(a * Math.PI / 12) * r, z = m.z + Math.cos(a * Math.PI / 12) * r;
      if (!k.free(x, z)) continue;
      const q = k.kitchen().camera.position, d = Math.hypot(m.x - x, m.z - z), pitch = Math.atan2(m.y - q.y, d);
      if (k.world().ahead(x, z, (m.x - x) / d, (m.z - z) / d, pitch)?.tidy !== m.name) continue;
      k.standAt(x, z, m.x, m.y, m.z);
      return m.name;
    }
    return null;
  });
  if (!got) { unreached.push(...await dbg((k) => k.world().mess().filter((m) => m.there).map((m) => m.name))); break; }
  await wait(120);
  const last = n === 1;
  if (last) { const now = await dbg((k, c) => ({ shut: c.shut(), guests: k.customers().count() })); check('with one piece left it is still shut and empty', now.shut && now.guests === 0, JSON.stringify(now)); await shot('last-piece'); }
  await p.keyboard.press('e');
  const gone = await until(() => dbg((k, c, name) => !k.world().mess().find((m) => m.name === name).there, got), 4000);
  if (!gone) { unreached.push(got); break; }
  asked += 1;
}
check('every piece can be reached and cleared with E', !unreached.length && asked === first.left, `${asked} of ${first.left} ${unreached.join(', ')}`);
const open = await dbg((k, c) => ({ shut: c.shut(), quiet: c.quiet() }));
check('the last one opens the café', !open.shut && open.quiet, JSON.stringify(open));
check('and the card says who serves', /on your own/.test(await card()), (await card()).slice(0, 180));

check('with nobody at the tables there is no murmur of people', await dbg((k) => k.customers().sat()) === 0);

// The first order, with E while looking at a tool of the kitchen.
await until(() => dbg((k, c) => !c.quiet() && c.view().orders.length), 40000);
await wait(500);
const held = await card();
check('the first order says who asks and how to take it', /(Table \d+|The bar) asks for: /.test(held) && /Press E/.test(held) && /· E/.test(held), held.slice(0, 200));
await dbg((k) => { k.standAt(-0.36, -1.1, -0.36, 1.05, -2.5); k.aimAt('Grinder'); });
await wait(300); await shot('first-order');
await p.keyboard.press('e'); await wait(500);
const taken = await p.evaluate(() => ({ waiting: document.querySelector('.kitchen__card').classList.contains('is-waiting'), steps: document.querySelectorAll('[data-kitchen-steps] li').length, lock: Boolean(document.pointerLockElement) }));
check('E takes it with no need to free the mouse', !taken.waiting && taken.steps > 1 && taken.lock, JSON.stringify(taken));

// The kitchen: round the island on both sides, with the stools in their place.
const ring = await dbg((k) => {
  const top = k.kitchen().nodes.Kitchen_IslandTop, V = top.position.constructor;
  top.geometry.computeBoundingBox();
  const box = top.geometry.boundingBox.clone().applyMatrix4(top.matrixWorld), step = 0.1, cells = new Map(), key = (i, j) => `${i},${j}`;
  const at = (i, j) => [i * step, j * step];
  for (let i = -25; i <= 25; i += 1) for (let j = -29; j <= 19; j += 1) if (k.free(...at(i, j))) cells.set(key(i, j), [i, j]);
  const widest = (x0, x1, z0, z1, along) => {          // the narrowest free width across a passage
    let least = Infinity;
    const [u0, u1, v0, v1] = along === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    for (let u = u0; u <= u1; u += 0.05) { let run = 0, best = 0; for (let v = v0; v <= v1; v += 0.02) { if (k.free(...(along === 'x' ? [u, v] : [v, u]))) { run += 0.02; best = Math.max(best, run); } else run = 0; } least = Math.min(least, best); }
    return +least.toFixed(2);
  };
  void V;
  return { island: [box.min.x, box.max.x, box.min.z, box.max.z].map((n) => +n.toFixed(2)),
    front: widest(box.min.x, box.max.x, box.max.z, 2, 'x'), rear: widest(box.min.x, box.max.x, -2.9, box.min.z, 'x'),
    left: widest(-2.5, box.min.x, box.min.z, box.max.z, 'z'), right: widest(box.max.x, 2.5, box.min.z, box.max.z, 'z'), cells: cells.size };
});
check('there is a way round the island on its four sides', Math.min(ring.front, ring.rear, ring.left, ring.right) > 0.25, JSON.stringify(ring));
// And it is walked: along the side of the dining room, past the stools.
const lane = await dbg((k) => { for (let z = 1.9; z > 0.3; z -= 0.04) { let ok = true; for (let x = -1.3; x <= 1.3; x += 0.05) if (!k.free(x, z)) { ok = false; break; } if (ok) return z; } return null; });
if (lane !== null) {
  await dbg((k, c, z) => k.standAt(1.3, z, -2, 1.3, z), lane);
  await p.keyboard.down('w');
  const across = await until(() => dbg((k) => k.kitchen().camera.position.x < -1.1), 15000);
  await p.keyboard.up('w');
  check('the player walks between the island and the dining room', Boolean(across), `z ${lane.toFixed(2)}, x ${await dbg((k) => k.kitchen().camera.position.x.toFixed(2))}`);
} else check('the player walks between the island and the dining room', false, 'no straight way');
await shot('kitchen');
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
