// The day of the café, over the kitchen: its parts and their light, the till counted at closing time,
// the cup test, the blind tasting, the cheap beans, what the envoy hears, and the options card.
// Usage: node tools/kitchen-tests/day.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);          // no scene starts by itself: each is asked for
const errors = [], log = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(180000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const text = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.closest('[hidden]') ? el.textContent : ''; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const until = async (fn, ms = 20000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await fn()) return true; await wait(150); } return false; };
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.png` });
const phase = () => p.evaluate(() => document.querySelector('[data-kitchen]').dataset.phase);
let passed = 0, total = 0;
const check = (name, good, detail = '') => { total++; if (good) passed++; log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` · ${detail}`}`); };
// A scene read to its end, answered with `reply`.
async function read(reply) {
  for (let i = 0; i < 60; i++) {
    const at = await cafe((c) => c.talk.peek());
    if (!at) return;
    await p.keyboard.press(at.asking ? `Digit${reply}` : 'Enter');
    await wait(90);
  }
}
const order = async () => { await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 40000 }); };

try {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
    v: 8, savedAt: Date.now(), coins: 1e6, earned: 4e11, lifetime: 4e11, stars: 0, staff: 0, branches: 0, tech: [], served: 20, feats: [],
    daily: { day: 0, streak: 0 }, scenes: { opening: 0 }, logistics: {}, proofs: 0, rep: 0, machine: {}, locals: [],
    rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: { unlocked: true, rig: true, n: 10 } },
  });
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 240000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('.kitchen.is-playing') && document.querySelector('[data-cafe-rail] .is-now') && document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded(), { timeout: 240000 });
  await wait(3000);

  // The options.
  await p.keyboard.press('KeyO'); await wait(400);
  check('O opens the options: volume, music, voices, speed of the view', await p.evaluate(() => document.querySelectorAll('.options:not([hidden]) input[type=range]').length) === 4);
  await p.evaluate(() => { const el = document.querySelector('[data-option=music]'); el.value = 20; el.dispatchEvent(new Event('input', { bubbles: true })); });
  check('what is set is kept', (await p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.options')).music)) === 20);
  await shot('day-options');
  await p.keyboard.press('KeyO'); await wait(300);
  check('O closes them', await p.evaluate(() => document.querySelector('.options').hidden));

  // The parts of the day.
  check('the day starts in the morning', await cafe((c) => c.day(0)) === 'morning'); await wait(4600);
  check('the till says the day', /Day 1 · Morning · 0 of 4 orders/.test(await text('[data-cafe-day]')), await text('[data-cafe-day]'));
  check('the light is the morning’s', await phase() === 'morning');
  await shot('day-morning');
  check('then the afternoon', await cafe((c) => c.day(240)) === 'afternoon'); await wait(4600);
  await shot('day-afternoon');
  check('then the evening', await cafe((c) => c.day(240)) === 'evening'); await wait(4600);
  check('the light is the evening’s', await phase() === 'evening');
  await shot('day-evening');

  // The cup test.
  await cafe((c) => c.guest({ kind: 'taste', cond: null, signs: [false, false, false] }));
  check('the ticket says it is a cup test', /Cup test/.test(await text('[data-cafe-rail] .is-now')));
  await cafe((c) => { c.justTaken(); c.serve(); });
  check('won: it says so', /push the other cup away/.test(await text('[data-cafe-proof]')), await text('[data-cafe-proof]'));

  // Closing time waits for the order in hand.
  await order();
  // What the day left is cleaned by hand (dirt.mjs): the card comes with nothing to clean.
  await cafe((c) => { c.day(1000); for (const d of c.dirt()) c.wipe(d.at); }); await wait(500);
  check('it does not close with an order in hand', !(await cafe((c) => c.closing())));
  await cafe((c) => { c.justTaken(); c.serve(); });
  // The Enter meant for the next order arrives as the card opens, and does not skip it.
  await p.evaluate(async () => {
    const c = document.querySelector('[data-kitchen]').cafeDebug;
    for (const t0 = performance.now(); !c.closing() && performance.now() - t0 < 20000;) await new Promise((r) => setTimeout(r, 10));
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true }));
  });
  await wait(900);
  check('closing time: the till is counted', await cafe((c) => c.closing()) && /Day 1: the till is counted/.test(await text('.cafe__books')), (await text('.cafe__books')).replace(/\s+/g, ' ').slice(0, 220));
  await shot('day-closing');
  await p.keyboard.press('Enter');
  await until(async () => /Day 2/.test(await text('[data-cafe-day]')));
  check('Enter opens the next day', /Day 2 · Morning · 0 of 4/.test(await text('[data-cafe-day]')), await text('[data-cafe-day]'));
  check('and it is in the save', (await saved()).shift.day === 2);

  // The blind tasting.
  await p.keyboard.press('KeyB'); await wait(400);
  await p.evaluate(() => document.querySelector('[data-cafe-duel-ask]')?.scrollIntoView({ block: 'center' }));
  await shot('day-shop-duel');
  check('the shop has the challenge', await click('[data-cafe-duel-ask]')); await wait(300);
  await shot('day-duel-scene');
  await read(1); await wait(300);
  check('it waits for the next order', /next order/.test(await text('[data-cafe-duel]')), await text('[data-cafe-duel]'));
  for (let k = 0; k < 3; k++) { await order(); await cafe((c) => { c.guest(null); c.justTaken(); c.serve(); }); await until(async () => (await saved()).duel.left === 2 - k); }
  check('three flawless cups win it', (await saved()).duel.won, JSON.stringify((await saved()).duel));

  // The cheap beans, and the envoy's answer.
  const before = await cafe((c) => c.rate());
  await cafe((c) => c.story('beans')); await read(1); await wait(300);
  check('the beans taken: the stations earn more', await cafe((c) => c.rate()) > before * 1.2);
  await p.keyboard.press('KeyB'); await wait(300);
  check('the shop offers to throw them away', await click('[data-cafe-beans]'));
  await p.keyboard.press('KeyB'); await wait(300);
  check('thrown away: as before', Math.abs(await cafe((c) => c.rate()) / before - 1) < 0.05);
  await cafe((c) => c.story('envoy')); await read(1); await wait(300);
  check('what the envoy heard is in the save', (await saved()).scenes.envoy === 1);
} catch (err) { check('the run reached its end', false, String(err.message).slice(0, 200)); }
console.log(JSON.stringify({ end: { ok: passed === total && !errors.length, passed, total }, errors: errors.slice(0, 6), log }, null, 1));
await b.close();
process.exit(passed === total && !errors.length ? 0 : 1);
