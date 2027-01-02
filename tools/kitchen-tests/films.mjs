// Two films of the story (idle/world.js): the night at home, the job that was lost and the drive
// down the avenue of the closed cafés that open the game (PART=1, with the mouse and the pause of a film), and what the laboratory of the first tower held (PART=2).
// Usage: PART=1|2 node tools/kitchen-tests/films.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const part = Number(process.env.PART) || 1;
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const talking = () => dbg((k, c) => c.talk.peek());
const caption = () => p.evaluate(() => document.querySelector('[data-film-caption]')?.textContent ?? '');
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.filming(), { timeout: 200000 });
};
// Watches the film without touching it: the captions it shows, a picture now and then.
const watch = async (name, until, most = 60) => {
  const seen = [];
  for (let i = 0; i < most && !(await until()); i += 1) {
    const c = await caption();
    if (await until()) break;          // the film ended while the caption was read: that line is the next film's
    if (c && !seen.includes(c)) { seen.push(c); if (outDir) await p.screenshot({ path: `${outDir}/${name}-${seen.length}.png` }); }
    await wait(2500);
  }
  return seen;
};
if (part === 1) {
  await start(null);
  // The drive is down the street of the game itself (tools/blender/street.py), not a set.
  const eyeX = () => dbg((k) => k.kitchen().camera.position.x);
  // Before the drive the owner wakes at home (fx/apartment.js): a set far below the café, with
  // the bedroom that used to be upstairs. They go back to the job they lost and say what they do with
  // the severance; the flat is gone once the car is moving.
  const home = () => dbg((k) => {
    const s = k.kitchen(), flat = s.scene.getObjectByName('Owner_Flat');
    return { y: Math.round(s.camera.position.y), shown: Boolean(flat?.visible), pieces: ['sofa', 'table', 'tv', 'cover', 'Flat_door_front'].filter((n) => flat?.getObjectByName(n)).length };
  });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.kitchen().scene.getObjectByName('Owner_Flat')?.visible, { timeout: 60000 }).catch(() => {});
  const woke = await home();
  check('a new game opens with the owner waking at home', woke.shown && woke.y < -100 && woke.pieces === 5, JSON.stringify(woke));
  if (outDir) { await wait(1800); await p.screenshot({ path: `${outDir}/wake.png` }); }
  const mouse = () => p.evaluate(() => { const c = document.querySelector('[data-kitchen-canvas]'); return { taken: document.pointerLockElement === c, cursor: getComputedStyle(c).cursor }; });
  check('the mouse is the game\'s and there is no pointer over the film', JSON.stringify(await mouse()) === '{"taken":true,"cursor":"none"}', JSON.stringify(await mouse()));
  // Space stops all of it, and goes on from the same place.
  const menu = () => p.evaluate(() => { const m = document.querySelector('[data-kitchen-menu]'); return !m.hidden && getComputedStyle(m).visibility === 'visible' && getComputedStyle(m).cursor === 'auto'; });
  const now = () => dbg((k) => JSON.stringify([...k.kitchen().camera.position.toArray(), document.querySelector('[data-film-caption]').textContent]));
  const halt = async () => { await p.keyboard.press('Space'); await wait(300); const up = await menu(), then = await now(); await wait(4000); return up && then === await now(); };
  check('Space pauses it: the menu, and nothing moves', await halt());
  const still = await now();
  await p.keyboard.press('Space');
  await p.waitForFunction((was) => { const k = document.querySelector('[data-kitchen]').kitchenDebug; return JSON.stringify([...k.kitchen().camera.position.toArray(), document.querySelector('[data-film-caption]').textContent]) !== was; }, { timeout: 30000 }, still).catch(() => {});
  check('Space again and it goes on', !(await menu()) && still !== await now() && (await dbg((k) => k.world().filming())) && (await mouse()).taken);
  const told = await watch('w', async () => (await dbg((k) => k.kitchen().camera.position.y)) > -100, 120);
  const night = [/can’t sleep/, /eight years in the last one/, /MegaBrew bought/, /envelope with my severance/, /nobody hires me/, /all of it into a café/, /everything I have/];
  check('what they lost and what they do today, in seven lines', night.every((line, i) => line.test(told[i])), told.map((x) => x.slice(0, 24)).join(' | '));
  await p.waitForFunction(() => /out of work/.test(document.querySelector('[data-film-caption]')?.textContent), { timeout: 60000 }).catch(() => {});
  const from = await eyeX();
  check('then the drive, down the street of the game', from < -30 && (await dbg((k) => k.kitchen().hours.lamps)) > 10, String(Math.round(from)));
  check('and the flat is put away', !(await home()).shown);
  // Every frame of the drive: how far the bonnet (1.9 m wide, up to 3.2 m ahead) is from the car parked
  // at the near kerb at x = -33, and whether the owner's own old car is still at the kerb (fx/old-car.js).
  await dbg((k) => {
    const s = k.kitchen(), old = s.scene.children.length && [], out = { near: 99, last: -999, parked: 0, frames: 0 };
    s.scene.traverse((o) => { if (/^Vista_StreetOldCar/.test(o.name)) old.push(o); });
    window.__drive = out;
    const look = () => {
      const c = s.camera.position;
      if (c.y > 0 && c.y < 2 && !document.querySelector('[data-talk]:not([hidden])')) {
        out.frames += 1;
        out.last = Math.max(out.last, c.x);
        if (c.x + 3.2 > -35.1 && c.x - 1 < -30.9) out.near = Math.min(out.near, (-11 - 0.86 + 0.0009 * 33 * 33) - (c.z + 0.95));
        if (old.some((o) => o.visible)) out.parked += 1;
      } else if (out.frames) { out.back = old.length > 0 && old.every((o) => o.visible); if (out.back) return; }
      requestAnimationFrame(look);
    };
    look();
  });
  // The drive ends behind the café, and the aerial shot starts up the street again.
  const aloft = async () => (await dbg((k) => k.kitchen().camera.position.y)) > 3;
  const seen = await watch('d', async () => Boolean(await talking()) || ((await aloft()) && (await eyeX()) > -20));
  // drive() now has four captions of its own. The aerial shot after it
  // introduces the cliff; verify that transition separately and in order.
  const lines = [/out of work for two years/, /half of these cafés/, /generic franchise coffee/, /one real café left/];
  check('the drive says its four lines', lines.every((line, i) => line.test(seen[i])), seen.join(' | '));
  check('the aerial shot introduces the cliff after the drive', /above the sea/.test(seen[4]), seen[4]);
  const way = await p.evaluate(() => window.__drive);
  check('the car goes round the one that is parked, and takes its own place', way.near > 0.3 && way.near < 90 && way.last > -16.5 && way.parked === 0, JSON.stringify(way));
  check('the car comes up the street towards the café', (await eyeX()) > from + 20, `${Math.round(from)} → ${Math.round(await eyeX())}`);
  for (let i = 0; i < 150 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
  const t = await talking();
  check('and the film goes on to Don Anselmo at his door', t?.name === 'Don Anselmo', JSON.stringify(t).slice(0, 90));
  await p.keyboard.press('Space'); await wait(300);
  const held = JSON.stringify(await talking()), up = await menu();
  await wait(3000);
  check('what he says is paused too', up && held === JSON.stringify(await talking()), held.slice(0, 90));
  await p.keyboard.press('Space'); await wait(300);
  const line = (await talking())?.line;
  for (let i = 0; i < 4 && (await talking())?.line === line; i += 1) { await p.mouse.click(400, 200); await wait(200); }
  check('and goes on, with a click too', !(await menu()) && (await talking())?.line > line, JSON.stringify(await talking()).slice(0, 90));
}
if (part === 2) {
  await start(JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 1.2e9, served: 60, staff: 2,
    scenes: { opening: 0, envoy: 0, beans: 2, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, summons: 2, file: 0, 'vidal:papers': 0, window: 0 },
    rival: { paid: true, floor: 7, level: 0, age: 0, perks: [] }, locals: Array(9).fill({ rent: 1, staff: 1, lead: true }), methods: { espresso: { unlocked: true, rig: true, n: 3 } } }));
  const seen = await watch('l', async () => Boolean(await talking()), 120);
  const said = seen.filter(Boolean);
  check('back from floor 7: four captions over the plant', said.length === 4 && /laboratory/.test(said[0]) && /the residue goes into the sea/.test(said[3]), `${said.length}: ${said.map((x) => x.slice(0, 30)).join(' | ')}`);
  const t = await talking();
  check('Rosa closes it', t?.name === 'Rosa', JSON.stringify(t).slice(0, 90));
  for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(200); }
  await wait(3000);
  check('it is kept', 'lab' in (await p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes)));
}
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
