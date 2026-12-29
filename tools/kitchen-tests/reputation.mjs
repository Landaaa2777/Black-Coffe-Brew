// Reputation and the five coffee machines, over the kitchen: the level under the coins, an
// order served by hand raises it, the card of the machine, a model and a fitting bought,
// the logistics that ask for reputation, and what is saved.
// Usage: node tools/kitchen-tests/reputation.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// CHROME_ARGS replaces the graphics flags where Chrome is not on Windows.
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(120000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const text = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.hidden ? el.textContent.replace(/\s+/g, ' ') : ''; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}

try {
// A café with coins and one point short of reputation 2 (75 points).
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
  v: 7, savedAt: Date.now(), coins: 1e9, earned: 10, lifetime: 10, stars: 0, staff: 0, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0 }, logistics: {}, proofs: 0, rep: 74, machine: {},
  rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: { unlocked: true, rig: true, n: 1 } },
});
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });
await wait(1200);

/* ---- The level under the coins --------------------------------------------------- */
check('the till shows the reputation and how far the next level is', await text('[data-cafe-rep-text]') === 'Reputation 1'
  && await p.evaluate(() => parseFloat(document.querySelector('[data-cafe-rep-bar]').style.width)) > 90, await text('[data-cafe-rep-text]'));
await click('[data-cafe-open]');
check('the shop has a row for the machine', /Coffee machine ?Hand lever · 0 of 3 fittings/.test(await text('.cafe__shop')));
await click('[data-cafe-bar]');
const locked = await text('.cafe__bar');
check('its card lists the five models; the next one asks for reputation 2', /Hand lever/.test(locked) && /On the bar/.test(locked) && /One-group semi-automatic/.test(locked) && /needs reputation 2/.test(locked) && /Competition machine/.test(locked) && /reputation 10/.test(locked), locked.slice(0, 260));
check('and it cannot be bought yet', !(await click('[data-machine]')) && await cafe((c) => c.state().machine.model) === 0);
await p.keyboard.press('Escape');

/* ---- An order served by hand ------------------------------------------------------- */
// The order has waited while the page loaded: served as if just taken, so that the tip is whole.
const before = await cafe((c) => { const had = c.state().rep; c.waited(-3600); c.serve(); return had; });
await wait(600);
const after = await cafe((c) => c.state().rep);
// The till says it with its clock: four ticks a second, fewer on a slow machine.
await p.waitForFunction(() => !document.querySelector('[data-cafe-proof]').hidden, { timeout: 8000 }).catch(() => {});
check('an order served by hand raises it: two points with the whole tip', after - before === 2, `${before} → ${after}`);
check('the level goes up and the till says what it opens', await text('[data-cafe-rep-text]') === 'Reputation 2' && /Reputation 2 · a new coffee machine can be bought/.test(await text('[data-cafe-proof]')), await text('[data-cafe-proof]'));

/* ---- The machine and its fittings ----------------------------------------------------- */
await click('[data-cafe-open]');
await click('[data-cafe-bar]');
const par = await cafe((c) => ({ coins: c.state().coins }));
check('with reputation 2 the semi-automatic is for sale', /Buy · 500\.0K/.test(await text('.cafe__bar')), (await text('.cafe__bar')).slice(0, 300));
await click('[data-fitting]');
await click('[data-machine]');
const got = await cafe((c) => ({ m: c.state().machine, coins: c.state().coins }));
check('bought: it is on the bar, bare, and the coins are spent', got.m.model === 1 && got.m.fittings === 0 && got.m.best === 1 && Math.abs(par.coins - got.coins - 502000) < 200, JSON.stringify(got));
await click('[data-fitting]');
const fit = await text('.cafe__bar');
check('a fitting bought for it; the next model waits for reputation 4', await cafe((c) => c.state().machine.fittings) === 1 && /Fitted grinder/.test(fit) && /needs reputation 4/.test(fit), fit.slice(0, 200));
await wait(300);
await p.screenshot({ path: `${outDir}/reputation-machine.png` });
check('its card says that the first café has no floor upstairs', await p.evaluate(() => document.querySelector('.cafe__bar [data-upstairs]')?.dataset.upstairs) === 'none' && /The floor upstairs/.test(fit), fit.slice(-200));
await p.keyboard.press('Escape');
// The model bought stands on the divider, seen from the kitchen (idle/machines.js).
await wait(900);
const stood = await p.evaluate(() => { const m = document.querySelector('[data-kitchen]').kitchenDebug.machines(); return { shown: m.shown(), loaded: m.loaded() }; });
check('the machine bought stands on the bar, one of five models', stood.shown === 'semi' && stood.loaded === 5, JSON.stringify(stood));
await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.standAt(-1.2, 0.6, -2.08, 1.3, 2.2));
await wait(700);
await p.screenshot({ path: `${outDir}/reputation-on-the-bar.png` });

/* ---- The logistics ask for it too ---------------------------------------------------- */
await click('[data-cafe-open]');
await click('[data-cafe-freight]');
await click('[data-freight=routes]');
await click('[data-freight=routes]');
await click('[data-freight=routes]');
const freight = await text('.cafe__freight');
check('Beto\'s lines stop where the reputation does', await cafe((c) => c.state().logistics.routes) === 2 && /Routes · level 2 of 5.*needs reputation 3/.test(freight), freight.slice(0, 200));
await p.keyboard.press('Escape');

/* ---- The save ------------------------------------------------------------------------- */
await cafe((c) => c.save());
const kept = await saved();
check('the reputation and the machine are saved', kept.v === 9 && kept.rep === after && kept.machine.model === 1 && kept.machine.fittings === 1 && kept.machine.best === 1, JSON.stringify({ rep: kept.rep, m: kept.machine }));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
