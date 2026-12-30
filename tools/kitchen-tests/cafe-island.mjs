// The café with the eleven island methods (milestone M3 of docs/GDD.md): each is unlocked,
// gets its rig and first station, and is brewed in one step from a ticket; one is also
// brewed by hand; the stations stand on the shelves; a new café starts over with its stars.
// Usage: node tools/kitchen-tests/cafe-island.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { brew } from './brew.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [], asked = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
p.on('dialog', (d) => { asked.push(d.message()); d.accept(); });
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cafe = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const kitchen = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, ...${JSON.stringify(args)})`);
const text = (sel) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel);
const stepCount = () => p.evaluate(() => document.querySelectorAll('[data-kitchen-steps] li').length);
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 88 });

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
const byClicks = async (mid) => (await brew(p, mid ? [[0, 2000, () => shot(mid)]] : [])).seconds.reduce((a, s) => a + s, 0);
const ticket = (name) => p.evaluate((name) => { const t = [...document.querySelectorAll('[data-ticket]')].find((x) => x.textContent.startsWith(name)); t?.click(); return !!t; }, name);

const ISLAND = [['electric', 'Filter machine'], ['switch', 'Hario Switch'], ['cowboy', 'Cowboy coffee'], ['turkish', 'Turkish coffee'],
  ['nel', 'Nel drip'], ['percolator', 'Stovetop percolator'], ['phin', 'Vietnamese phin'], ['siphon', 'Japanese siphon'],
  ['napoletana', 'Cuccumella'], ['cold', 'Cold brew'], ['kyoto', 'Kyoto cold drip']];

try {
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelectorAll('[data-kitchen-steps] li').length > 0, { timeout: 90000 });
  await wait(1500);
  await cafe((c) => { c.give(1e24); for (const id of ['pourover', 'frenchpress', 'moka']) c.buy('unlock', id); });

  for (const [id, name] of ISLAND) {
    await cafe((c, id) => c.buy('unlock', id), id);
    await p.evaluate(() => document.querySelector('[data-cafe-open]').click());      // the shop must offer it
    const listed = (await text('.cafe__rows')).includes(`${name} rig`) && !(await text('.cafe__rows')).includes('coming soon');
    await p.evaluate(() => document.querySelector('[data-cafe-close]').click());
    if (id === 'turkish') {
      await cafe((c) => c.refill());                   // put a ticket of the newest method on the rail
      await ticket(name);
      await wait(800);
      const steps = await stepCount(), s = await byClicks();
      check('Turkish coffee: brewed by hand from a ticket and paid', steps === 6 && (await text('[data-kitchen-hint]')).startsWith(`${name} served`), `${steps} steps, ${s.toFixed(0)} s`);
    }
    const bought = await cafe((c, id) => c.buy('rig', id) && c.buy('station', id), id);
    await cafe((c) => c.refill());
    const there = await ticket(name);
    await wait(900);
    const one = await text('[data-kitchen-recipe]') === name && await stepCount() === 1;
    await shot(`rig_${id}`);
    const s = await byClicks(`rig_${id}_mid`);
    const hint = await text('[data-kitchen-hint]');
    check(`${name}: in the shop, and one step with its rig is paid`, listed && bought && there && one && hint.startsWith(`${name} served`) && hint.includes('tip'), `${s.toFixed(0)} s · ${hint.split('.')[0]}`);
    await shot(`rig_${id}_done`);
  }

  await cafe((c) => { for (const id of ['espresso', 'pourover', 'frenchpress', 'moka']) { c.buy('rig', id); c.buy('station', id); } });
  await wait(600);
  const shown = await kitchen((d) => d.stations().shown());
  check('all fifteen stations stand in the kitchen', shown.length === 15, `${await kitchen((d) => d.stations().meshes())} meshes`);
  await kitchen((d) => { d.kitchen().camera.position.set(0, 1.65, -0.5); d.aimAtPoint(-0.5, 1.5, 2); });
  await wait(2500);
  await shot('shelves');

  // A new café.
  await cafe((c) => { c.state().lifetime = 5e7 * 144; });
  await p.evaluate(() => document.querySelector('[data-cafe-open]').click());
  await wait(300);
  check('the shop offers the next branch with 12 stars', /The next branch.*12 stars: \+120 % income/.test(await text('.cafe__row.is-cafe')), await text('.cafe__row.is-cafe'));
  await shot('new_cafe_offer');
  await kitchen((d) => { d.focus(); });
  await p.evaluate(() => document.querySelector('[data-cafe-new]').click());
  await wait(1500);
  const s = await cafe((c) => ({ ...c.state(), open: c.state().methods.filter((m) => m.unlocked).length, n: c.state().methods.reduce((a, m) => a + m.n, 0), tickets: c.tickets() }));
  check('it asks first, then keeps only the stars', asked.length === 1 && s.stars === 12 && s.coins < 60 * s.locals[0].rent && s.open === 1 && s.n === 0, `${asked[0]} · ${s.stars} stars, ${s.open} method`);
  check('the first order of the new café is a full espresso', await text('[data-kitchen-recipe]') === 'Espresso' && await stepCount() === 4 && s.tickets.every((t) => t === 'espresso'));
  check('the shelves are empty again', (await kitchen((d) => d.stations().shown())).length === 0);
  check('the till shows the stars', /12 stars · \+120 % income/.test(await text('[data-cafe-stars]')), await text('[data-cafe-stars]'));
  // The café left behind pays a rent all the while (locals.mjs): without it, only the order counts.
  await cafe((c) => { c.state().locals.length = 0; c.state().coins = 0; });
  await byClicks();
  const coins = await cafe((c) => c.state().coins);
  // Each achievement reached on the way here adds 2 % on top, and a customer who asks for a double pays half more.
  const feats = 1 + 0.02 * await cafe((c) => c.state().feats.length);
  check('an order in the new café pays with the stars', coins >= 44 * feats - 0.01 && coins <= 66 * 1.5 * feats + 1, `${coins.toFixed(1)} coins for 20 × 2.2 × ${feats.toFixed(2)} plus tip`);
  await shot('new_cafe');

  // Opening one while an action runs: that order is dropped, the new one starts after it.
  await cafe((c) => { c.give(1e6); c.buy('rig', 'espresso'); c.state().lifetime = 5e7 * 400; });
  await p.keyboard.press('Enter');
  await wait(800);
  await kitchen((d) => { d.focus(); d.use(); });
  const busy = (await kitchen((d) => d.state())).busy;
  await p.evaluate(() => { document.querySelector('[data-cafe-open]').click(); document.querySelector('[data-cafe-new]').click(); });
  for (let i = 0; i < 160 && await stepCount() !== 4; i++) await wait(250);
  await wait(500);
  const again = await cafe((c) => ({ stars: c.state().stars, coins: c.state().coins }));
  check('a new café opened in mid-brew drops that order and starts a new one', busy && again.stars === 20 && again.coins < 1e-3 * (await cafe((c) => c.state().lifetime)) && await stepCount() === 4 && (await kitchen((d) => d.state())).step === 0, `busy ${busy}, ${again.stars} stars, ${again.coins} coins`);
} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
