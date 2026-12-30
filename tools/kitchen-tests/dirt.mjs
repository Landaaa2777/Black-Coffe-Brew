// The room gets dirty with the hours and is cleaned by hand: every place can be reached and cleaned, the
// till card offers to clean first, and a room opened dirty brings complaints until it is clean.
// Usage: node tools/kitchen-tests/dirt.mjs <outDir> [width height]   (dev server on 5180)
// PART=1 the day, the places and the closing; PART=2 the room left dirty. Without it, both.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const part = Number(process.env.PART) || 0;
const [outDir, w = '1280', h = '720'] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [], log = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(180000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const game = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, ...${JSON.stringify(a)})`);
const text = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.closest('[hidden]') ? el.textContent.replace(/\s+/g, ' ') : ''; }, sel);
const until = async (fn, ms = 20000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await fn()) return true; await wait(150); } return false; };
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.png` });
let passed = 0, total = 0;
const check = (name, good, detail = '') => { total++; if (good) passed++; log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` · ${detail}`}`); };
const dirt = () => cafe((c) => c.dirt());
const closing = () => cafe((c) => c.closing());
// Stand where the floor is free, look at the place and press E. True when it is gone.
const face = (at) => game((d, n) => {
  const x = d.world().dirt().find((o) => o.at === n), free = d.customers().routes().free;
  for (const far of [1.1, 1.4, 0.8, 1.8]) for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * 2 * Math.PI, ex = x.x + far * Math.sin(a), ez = x.z + far * Math.cos(a);
    if (!free(ex, ez) || !d.free(ex, ez)) continue;
    d.standAt(ex, ez, x.x, x.y, x.z);
    const dx = (x.x - ex) / far, dz = (x.z - ez) / far, near = d.world().ahead(ex, ez, dx, dz, Math.atan2(x.y - d.kitchen().camera.position.y, far));
    if (near?.dirt?.at === n) return x.kind;
  }
  return null;
}, at);
let why = '';                 // what was under the eye when E did not clean it
const frames = (n) => p.evaluate((k) => new Promise((done) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : done()); step(); }), n);
const clean = async (at) => {
  if (!await face(at)) { why = `${at}: out of reach`; return false; }
  // What the hand would touch is worked out once a frame: three of them see the new view.
  await frames(3); await p.keyboard.press('KeyE');
  if (await until(async () => !(await dirt()).some((x) => x.at === at), 4000)) return true;
  why = `${at}: ${await p.evaluate(() => `${document.querySelector('[data-kitchen-target]').textContent} · ${document.activeElement?.tagName}`)} · ${JSON.stringify(await game((d) => ({ at: d.kitchen().camera.position.toArray().map((v) => +v.toFixed(2)), hit: d.hits()[0] })))}`;
  return false;
};
// The people of the room live `secs` seconds at once. On a slow machine they walk behind the clock of
// the day: a frame moves them 0.05 s at most.
const live = (secs) => game((d, n) => { for (let t = 0; t < n; t += 0.05) d.customers().update(0.05, 1, true, 3, 0, false); return d.customers().list().filter((x) => x.state === 'asked' || x.state === 'sit').length; }, secs);
// The day jumps to its end and the order in hand is served.
const toClosing = async () => {
  await cafe((c) => c.day(1000));
  await cafe((c) => { if (c.mood() > 0) { c.justTaken(); c.serve(); } });
  return until(closing);
};

try {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
    v: 9, savedAt: Date.now(), coins: 100, earned: 1e5, lifetime: 1e5, staff: 0, served: 20, scenes: { opening: 0, 'tomas:back': 0, 'beto:back': 0 }, rep: 60, methods: { espresso: { unlocked: true, rig: true, n: 3 } },
  });
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 240000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('.kitchen.is-playing') && document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded() && document.querySelector('[data-kitchen]').kitchenDebug.customers()?.routes(), { timeout: 240000 });
  // E is for whoever has the mouse held in the view; the game does not ask for it where there is no mouse (a server).
  await p.evaluate(() => { if (!document.pointerLockElement) document.querySelector('[data-kitchen] canvas').requestPointerLock(); });
  await cafe((c) => c.day(0)); await wait(600);

  if (part !== 2) {
  // The hours.
  check('the day opens clean', (await dirt()).length === 0 && (await game((d) => d.world().dirt())).length === 0);
  await cafe((c) => c.day(260)); await wait(2500);
  check('three things by the afternoon, and they are in the room', (await dirt()).length === 3 && (await game((d) => d.world().dirt())).length === 3);
  check('the till says how many', /3 to clean/.test(await text('[data-cafe-day]')), await text('[data-cafe-day]'));
  const first = (await dirt())[0].at;
  await face(first); await wait(700);
  check('what is under the eye says E', /^E: /.test(await p.evaluate(() => document.querySelector('[data-kitchen-target]')?.textContent ?? '')), await p.evaluate(() => document.querySelector('[data-kitchen-target]')?.textContent ?? ''));
  await shot('dirt-1-near');
  check('E cleans it', await clean(first), why);
  check('and it goes from the room', await until(async () => !(await game((d) => d.world().dirt())).some((x) => x.at === first)));
  const next = (await dirt())[0].at;
  await face(next); await frames(3);
  await p.evaluate(() => document.querySelector('[data-kitchen-use]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  check('and so does the button of a phone', !(await dirt()).some((x) => x.at === next));
  check('and nobody complains of the dirt of today', (await cafe((c) => c.state().shift.sour)) === 0);

  // Every place there is, all at once.
  await cafe((c) => c.edit((s) => { s.dirt = Array.from({ length: 10 }, (_, at) => ({ at, old: false })); })); await wait(2500);
  await game((d) => d.standAt(-3.6, 9.3, 2.6, 0.4, 4)); await wait(500); await shot('dirt-2-room');
  const missed = [];
  for (let at = 0; at < 10; at += 1) { const kind = await face(at); if (!kind) missed.push(at); else if (at < 9) { await wait(500); await shot(`dirt-3-${at}-${kind}`); } }
  check('the ten places can be reached and looked at', !missed.length, missed.join());

  // Closing with the room dirty.
  check('closing time: the card comes', await toClosing());
  check('and says what is left and what it costs', /Left to clean ?10/.test(await text('.cafe__books')) && /3 complaints/.test(await text('.cafe__books')), (await text('.cafe__books')).slice(-190));
  await shot('dirt-4-card');
  await wait(1000); await p.keyboard.press('Enter');
  check('Enter goes back to clean, it does not skip it', await until(async () => !(await closing()) && await cafe((c) => c.cleaning())) && (await cafe((c) => c.state().shift.day)) === 1);
  await wait(400);
  check('no orders meanwhile', await p.evaluate(() => document.querySelector('[data-cafe-rail]').hidden) && (await cafe((c) => c.mood())) === 0);
  await p.keyboard.press('Backspace'); await wait(300);
  check('not even by starting the recipe again', (await cafe((c) => c.mood())) === 0);
  check('the customers go home', await until(async () => (await game((d) => d.customers().count())) === 0, 60000), String(await game((d) => d.customers().count())));
  await shot('dirt-5-cleaning');
  await p.keyboard.press('Enter');
  check('Enter counts the till as it is, if asked', await until(closing, 5000));
  await p.evaluate(() => document.querySelector('[data-cafe-clean]').click());
  await until(async () => cafe((c) => c.cleaning()));
  const stuck = [];
  for (let at = 0; at < 10; at += 1) if (!await clean(at)) stuck.push(at);
  check('all ten are cleaned by hand', !stuck.length, stuck.length ? why : '');
  check('and then the card comes back by itself', await until(closing, 8000) && !(await p.evaluate(() => Boolean(document.querySelector('[data-cafe-clean]')))));
  await wait(1000); await p.keyboard.press('Enter');
  check('the next day opens', await until(async () => /Day 2 · Morning/.test(await text('[data-cafe-day]'))), await text('[data-cafe-day]'));
  await cafe((c) => c.day(80));
  check('clean: nobody complains', (await cafe((c) => c.state().shift.sour)) === 0);
  check('the customers come in again', await until(async () => (await game((d) => d.customers().count())) > 0, 15000));

  }
  if (part !== 1) {
  // Left dirty.
  const seated = await live(20);
  check('twenty seconds after opening somebody is sitting', seated > 0, String(seated));
  const day = await cafe((c) => c.state().shift.day);
  check('a day ends', await toClosing());
  await p.evaluate(() => document.querySelector('[data-cafe-tomorrow]').click());
  check('the button leaves it as it is', await until(async () => (await text('[data-cafe-day]')).startsWith(`Day ${day + 1} · Morning`)), await text('[data-cafe-day]'));
  const kept = await dirt();
  check('and it is still there in the morning, and in the save', kept.length >= 7 && kept.every((x) => x.old) && (await saved()).dirt.length === kept.length, String(kept.length));
  // The first one comes by itself, some seconds after opening: the room is looked at as it happens.
  await until(async () => (await cafe((c) => c.state().shift.sour)) === 1, 60000);
  const said = await text('[data-cafe-proof]'), at = await game((d) => d.customers().saying()), when = await cafe((c) => Math.round(c.state().shift.t));
  check('a customer complains', (await cafe((c) => c.state().shift.sour)) === 1 && /complains/.test(said), `${when} s · ${said}`);
  check('aloud, over the head of somebody sitting', Boolean(at));
  if (at) { await game((d, s) => { const free = d.customers().routes().free; for (let k = 0; k < 16; k += 1) { const x = s.x + 2 * Math.sin(k * 0.4), z = s.z + 2 * Math.cos(k * 0.4); if (free(x, z)) { d.standAt(x, z, s.x, 1.4, s.z); return; } } }, at); await wait(500); await shot('dirt-6-complaint'); }
  for (const { at: n } of kept) await clean(n);
  check('cleaned, they stop', !(await dirt()).some((x) => x.old) && await cafe((c) => { c.day(200); return c.state().shift.sour === 1; }));
  await toClosing();
  const rep = await cafe((c) => c.state().rep);
  check('it is on the card of the day', /Complaints about the dirt ?1/.test(await text('.cafe__books')) && /1 · reputation −2/.test(await text('.cafe__books')));
  await p.evaluate(() => document.querySelector('[data-cafe-tomorrow]').click());
  await until(async () => (await cafe((c) => c.state().shift.day)) === day + 2);
  check('and it cost reputation', (await cafe((c) => c.state().rep)) === rep - 2, `${rep} → ${await cafe((c) => c.state().rep)}`);
  }
} catch (err) { check('the run reached its end', false, String(err.message).slice(0, 200)); }
console.log(JSON.stringify({ end: { ok: passed === total && !errors.length, passed, total }, errors: errors.slice(0, 6), log }, null, 1));
await b.close();
process.exit(passed === total && !errors.length ? 0 : 1);
