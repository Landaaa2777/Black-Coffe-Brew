// The world round the kitchen (kitchen/idle/world.js): the opening film and its scene, Beto in the
// storeroom, the mess cleared away, the television and what is said after its ad, the envoy.
// Usage: [PART=1|2] node tools/kitchen-tests/world.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
// This test is about the scenes that start by themselves: take keepMouse's switch away again.
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(180000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.png` });
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 240000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded(), { timeout: 240000 });
};
const talking = () => dbg((k, c) => c.talk.peek());
const through = async () => { for (let i = 0, at; i < 40 && (at = await talking()); i += 1) { await p.keyboard.press(at.asking ? 'Digit1' : 'Enter'); await wait(120); } };

// PART=1: a new game, up to the television. PART=2: the third café. Both without it.
const part = process.env.PART;
if (part !== '2') {
// 1. A new game: the film from the sea, the sign, Don Anselmo at the door, then his scene.
await start(null);
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 180000 });
await wait(3000);
await shot('w1-opening-far');
check('the opening: the film runs and the rest of the screen is gone', await p.evaluate(() => document.querySelector('[data-kitchen]').classList.contains('is-film') && !document.querySelector('.film').hidden));
// The film opens at home and then on the drive down the avenue (films.mjs): past both, the café.
for (let i = 0; i < 60 && !(await dbg((k) => k.world().cast())).some((x) => x.id === 'anselmo'); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
check('the opening: Don Anselmo is at the door', (await dbg((k) => k.world().cast())).some((x) => x.id === 'anselmo'));
await dbg((k) => k.world().skip());
await wait(2500);
await shot('w2-opening-sign');
await dbg((k) => k.world().skip());
await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.talk.peek(), { timeout: 60000 });
await wait(2500);
await shot('w3-opening-talk');
const first = await talking();
check('the opening: he speaks, with a still of his face', first?.name === 'Don Anselmo' && await p.evaluate(() => Boolean(document.querySelector('.talk__photo')?.src.startsWith('data:image'))), JSON.stringify(first));
await through();
await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 180000 });
check('the opening: over, the sign is down and he is gone', !(await dbg((k) => k.world().cast())).some((x) => x.id === 'anselmo') && !(await p.evaluate(() => document.querySelector('[data-kitchen]').classList.contains('is-film'))));
await wait(1500);
// The owner's own body, for a look down (D-053): the one of the film, without the head.
const me = await dbg((k) => k.world().self());
check('the owner has a body under the eye, and no head on it', me?.shown === true && me.head === false && me.who === 'woman', JSON.stringify(me));

// 2. The room as it was left: dim, with sheets and boxes. Each thing is cleared with E.
const mess = await dbg((k) => k.world().mess());
check('the mess: seven things from the model and seven made here (grime, bulbs, the boards on the door)', mess.length === 14 && mess.every((m) => m.there), String(mess.length));
const dim = await dbg((k) => k.world().life());
await dbg((k) => k.standAt(1.1, 9.3, -1.5, 1.0, 3.0));
await wait(2000);
await shot('w4-room-abandoned');
for (const m of mess) {
  // Stand a step away on the side nearer the middle of the room, look at it, press E.
  // A regular who sits nearer answers instead: hear them out and try from another side.
  const dx = m.x < 0.5 ? 1.2 : -1.2, dz = m.z > 6 ? -0.9 : 0.9;
  for (const [ax, az] of [[dx, dz], [-dx, dz], [dx, -dz], [-dx, -dz]]) {
    await dbg((k, c, sx, sz, x, y, z) => k.standAt(sx, sz, x, y, z), m.x + ax, m.z + az, m.x, m.y, m.z);
    await wait(300);
    await p.keyboard.press('KeyE');
    await wait(300);
    await through();
    if (!(await dbg((k) => k.world().mess())).find((x) => x.name === m.name).there) break;
  }
}
const after = await dbg((k) => k.world().mess());
check('the mess: all of it cleared with E', after.every((m) => !m.there), after.filter((m) => m.there).map((m) => m.name).join(' '));
check('the room has its light back', dim === 0 && await dbg((k) => k.world().life()) === 1, `${dim}`);
check('what was cleared is in the save', await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes).filter((x) => x.startsWith('tidy:')).length) === 14);
await dbg((k) => k.standAt(1.1, 9.3, -1.5, 1.0, 3.0));
await wait(2000);
await shot('w5-room-clean');

// 3. Beto, in the storeroom. (He comes back on a day of his own: tools/kitchen-tests/back.mjs. Here he is back already.)
await dbg((k, c) => c.edit((s) => { s.scenes['tomas:back'] = 0; s.scenes['beto:back'] = 0; }));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().cast().some((x) => x.id === 'beto'), { timeout: 120000 }).catch(() => {});
const clerk = await dbg((k) => k.world().cast().find(p=>p.id==='beto'));
check('Beto is seated behind his desk, with a free approach', clerk.state==='sit' && await dbg((k,c,x,z) => k.free(x,z+1.74) && !k.free(x,z),clerk.x,clerk.z));
await dbg((k,c,x,z) => k.standAt(3.21, 1.54, x, 1.24, z),clerk.x,clerk.z);
await wait(2500);
await shot('w6-storeroom');
await dbg((k,c,x,z) => k.standAt(x+.16, z+1.74, x, 1.24, z),clerk.x,clerk.z);
await wait(400);
await p.keyboard.press('KeyE');
await wait(1500);
const beto = await talking();
check('Beto: E starts his scene', beto?.name === 'Beto', JSON.stringify(beto));
await shot('w7-beto');
await through();
await wait(400);
await p.keyboard.press('KeyE');
await wait(1200);
check('Beto: again, a line of his', (await talking())?.name === 'Beto');
await through();

// The café has no light yet, so nobody comes: the light board of the logistics room, in three goes.
{
  const fuse = await dbg((k) => k.world().board());
  await dbg((k, c, x, z) => k.standAt(x - 0.2, z + 1.3, x, 1.4, z), fuse.x, fuse.z);
  await wait(900);
  for (let i = 0; i < 3; i += 1) { await dbg((k) => k.use()); await wait(900); }
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').cafeDebug.shut(), { timeout: 20000 }).catch(() => {});
}
// 4. The television: programmes, then the rival's ad, then somebody says something about it.
await dbg((k) => { const c = k.customers(); for (let i = 0; i < 500; i += 1) { c.update(0.1, 0, true, 4); if (i === 300) { c.served(1, true); c.served(1, true); } } });
await dbg((k) => k.standAt(2.6, 5.2, 4.38, 1.9, 2.0));
await wait(1500);
await shot('w8-tv');
// The first ad may already be playing by the time the player comes
// back from the fuse box. Only advance the clock between programmes.
await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().tv().ad, { timeout: 60000 });
await dbg((k) => k.world().airAd());
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().tv().ad, { timeout: 60000 });
await wait(1500);
await shot('w9-tv-ad');
check('the television: the rival has its ad', (await dbg((k) => k.world().tv())).ad);
await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().tv().ad, { timeout: 120000 });
await wait(800);
check('after the ad, somebody at a table talks about it', await dbg((k) => k.customers().saying()));
await dbg((k) => k.standAt(1.2, 7.4, 2.4, 1.0, 5.0));
await wait(1200);
await shot('w10-gossip');

}
if (part !== '1') {
// 5. The third café, with the three staff reunions already seen (back.mjs).
// Otherwise Rosa has a scene before Vidal because there are nine employees.
await start(JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 5000, stars: 2, staff: 9,
  scenes: { opening: 0, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0 },
  locals: [{ rent: 1, staff: 1, lead: true }, { rent: 1, staff: 1, lead: true }], methods: { espresso: { unlocked: true } } }));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 180000 });
check('the envoy: comes in with the third café', (await dbg((k) => k.world().cast())).some((x) => x.id === 'envoy'));
await wait(6000);
await shot('w11-envoy-walks');
await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.talk.peek(), { timeout: 180000 });
await wait(2500);
await shot('w12-envoy-talk');
await p.keyboard.press('Enter'); await wait(150); await p.keyboard.press('Enter'); await wait(150);
await p.keyboard.press('Enter'); await wait(400);
check('the envoy: he speaks', (await talking())?.name === 'Vidal', JSON.stringify(await talking()));
await through();
await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 180000 });
check('the envoy: gone, and what he was told is in the save', await p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes.envoy > 0));
check('the staff shows: three to wait the tables, one at the bar', JSON.stringify(await dbg((k) => k.customers().crew())) === '{"waiters":3,"barista":true}', JSON.stringify(await dbg((k) => k.customers().crew())));
await dbg((k) => k.standAt(1.1, 9.0, 0, 1.0, 4.5));
await wait(2500);
await shot('w13-staff');
}

console.log(JSON.stringify({ end: { ok: passed === total && !errors.length, passed, total }, errors: errors.slice(0, 6), log }));
await b.close();
