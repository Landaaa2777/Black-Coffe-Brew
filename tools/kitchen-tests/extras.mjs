// What the café gained after the tree: the customers who wait, the special of the day, the
// rush hour, the achievements, the upgrades standing in the kitchen and the next company.
// Usage: node tools/kitchen-tests/extras.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
p.on('dialog', (d) => d.accept());
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const both = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const shown = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return Boolean(el) && !el.hidden; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
async function open(pick = '[data-method=espresso]') {
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate((sel) => document.querySelector(sel).click(), pick);
  // Play has started (the café's screen is up) and the model of the till has loaded.
  await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden && document.querySelector('[data-kitchen]').kitchenDebug.till()?.group.children.length >= 3, { timeout: 90000 });
  await wait(1500);
}

try {
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((key) => localStorage.removeItem(key), KEY);
await open();

const rows = () => p.evaluate(() => document.querySelector('.cafe__rows')?.textContent ?? '');
const till = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.hidden ? el.textContent : null; }, sel);

/* ---- Who waits ------------------------------------------------------------------- */
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.customers()?.loaded(), { timeout: 30000 });
await wait(3500);
const queue = await both((d) => d.customers().list());
check('three customers come in, each with a seat of their own', queue.length === 3 && new Set(queue.map((q) => q.seat)).size === 3 && queue.every((q) => q.seat), JSON.stringify(queue));
check('the first one waits calmly at first', queue[0].look === 'calm');
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.customers().list()[0]?.state !== 'in', { timeout: 60000 });
await both((d, c) => c.waited(1e4));
await wait(600);
check('an order that takes too long shows on their face', (await both((d) => d.customers().list()[0].look)) === 'cross' && (await both((d, c) => c.mood())) >= 2);
await both((d, c, at) => d.aimAtPoint(...at), [1.3, 1.3, 1.6]);
await wait(500);
await p.screenshot({ path: `${outDir}/customers.jpg`, type: 'jpeg', quality: 88 });

/* ---- The special of the day -------------------------------------------------------- */
const offer = await till('[data-cafe-special]');
check('the special of the day is offered by the rail', /Special of the day · G: Espresso ×10/.test(offer ?? ''), String(offer));
await both((d, c) => c.serve());
check('a plain order does not use it up', /Special of the day/.test((await till('[data-cafe-special]')) ?? '') && (await both((d, c) => c.state().daily.streak)) === 0);
await p.keyboard.press('Enter');
await wait(400);
const plain = await both((d, c) => c.state().coins);
await p.keyboard.press('KeyG');
await wait(300);
const taken = await p.evaluate(() => ({ tickets: document.querySelectorAll('[data-ticket]').length, special: Boolean(document.querySelector('.cafe__ticket.is-special')), pay: document.querySelector('.cafe__ticket.is-special span')?.textContent }));
check('G takes it: an extra ticket in hand, marked, at ten times the pay', taken.tickets === 4 && taken.special && Number(taken.pay) >= 200 && (await till('[data-cafe-special]')) === null, JSON.stringify(taken));
await both((d, c) => c.serve());
const paid = (await both((d, c) => c.state().coins)) - plain;
const daily = await both((d, c) => ({ ...c.state().daily, today: c.today() }));
check('served, it pays ten orders and starts the streak', paid >= 200 && daily.streak === 1 && daily.day === daily.today, JSON.stringify({ paid, daily }));
check('and it is gone until tomorrow', (await till('[data-cafe-special]')) === null && await p.evaluate(() => document.querySelectorAll('[data-ticket]').length === 3)
  && await p.evaluate((key) => JSON.parse(localStorage.getItem(key)).daily.streak === 1, KEY));
await wait(2500);
const next = await both((d) => ({ list: d.customers().list().length, leaving: d.customers().leaving() }));
check('a customer served leaves and the next steps up', next.list === 3, JSON.stringify(next));

/* ---- Rush hour, achievements --------------------------------------------------------- */
await p.keyboard.press('Enter');
await wait(400);
const calm = await p.evaluate(() => Number(document.querySelector('[data-ticket="0"] span').textContent));
await both((d, c) => c.rush(60));
await wait(400);
const busy = await p.evaluate(() => Number(document.querySelector('[data-ticket="0"] span').textContent));
check('rush hour: the till says so and every ticket pays double', /Rush hour: orders pay ×2 · \d+ s/.test((await till('[data-cafe-rush]')) ?? '') && busy === calm * 2, JSON.stringify({ calm, busy }));
await both((d, c) => c.serve());
await wait(300);
const feat = await both((d, c) => c.state().feats);
check('an order served in it is an achievement, shown by the coins', feat.includes('rush') && /Achievement: Rush hour · \+2 % income/.test((await till('[data-cafe-feat]')) ?? ''), JSON.stringify(feat));
await both((d, c) => c.rush(0.2));
await wait(900);
check('the rush ends by itself', (await till('[data-cafe-rush]')) === null && (await both((d, c) => c.rushing())) === 0);
await p.keyboard.press('KeyB');
check('the shop counts the achievements and what they add', new RegExp(`Achievements${feat.length} of 13 reached · \\+${feat.length * 2} % income`).test(await rows()), await rows());
await click('[data-cafe-hall]');
const hall = await p.evaluate(() => ({ shown: !document.querySelector('.cafe__hall').hidden, rows: document.querySelectorAll('.cafe__hall .cafe__row').length, done: document.querySelectorAll('.cafe__hall .cafe__row.is-done').length }));
check('their card lists the thirteen, those reached marked', hall.shown && hall.rows === 13 && hall.done === feat.length, JSON.stringify(hall));
await p.screenshot({ path: `${outDir}/achievements.jpg`, type: 'jpeg', quality: 88 });
await click('.cafe__hall [data-cafe-back]');

/* ---- The upgrades, in the kitchen ---------------------------------------------------- */
check('nothing of the tree stands in the kitchen yet', (await both((d) => d.upgrades().loaded())) === 9 && (await both((d) => d.upgrades().shown().length)) === 0);
await both((d, c) => { c.give(1e9); for (const id of ['grinder', 'boilers', 'roaster', 'menu', 'loyalty', 'school', 'supplier', 'night', 'safe']) c.tech(id); });
await p.keyboard.press('Escape');
await wait(1200);
check('each upgrade bought appears in the kitchen', (await both((d) => d.upgrades().shown().length)) === 9);
for (const [name, at] of [['island', [0, 1.05, 0.15]], ['wall', [2.4, 1.8, -0.1]], ['floor', [-1.6, 0.4, 1.7]]]) {
  await both((d, c, to) => d.aimAtPoint(...to), at);
  await wait(500);
  await p.screenshot({ path: `${outDir}/upgrades_${name}.jpg`, type: 'jpeg', quality: 88 });
}
check('a click still goes through them to the till', await both((d, c) => { d.aimAtPoint(0, 1.22, 0.1); return d.atTill(); }));

/* ---- The radio ------------------------------------------------------------------------- */
// Between the news of the rival, its adverts: read by the coins, out of the set on the island.
const ad = await both((d, c) => ({ said: c.advert(), text: c.radio(), set: d.radio().loaded() }));
check('the radio reads an advert of the rival between the news', ad.said && /^On the radio: MegaBrew: /.test(ad.text) && await shown('[data-cafe-news]'), JSON.stringify(ad));
await wait(900);
check('its set stands on the brew bar, lit while it speaks', ad.set && await both((d) => d.radio().group.visible && d.radio().speaking()));
await both((d) => d.standAt?.(1.35, 0.1, 2.3, 1.0, 0.825));
await p.screenshot({ path: `${outDir}/radio.jpg`, type: 'jpeg', quality: 88 });

/* ---- The next company ------------------------------------------------------------------ */
const before = await both((d, c) => { c.edit((s, E) => { s.rival.paid = true; for (let f = 1; f <= 10; f++) E.clearFloor(s, f); window.__mult = E.rivalMult(s); }); return window.__mult; });
await p.keyboard.press('KeyB');
check('with the company bought the shop names the next one', /Next: Kolossal Kaffee AG, a bigger company/.test(await rows()), await rows());
await click('[data-cafe-next]');
await wait(300);
const company = await both((d, c) => { c.edit((s, E) => { window.__mult = E.rivalMult(s); }); return { rival: c.state().rival, rate: window.__mult }; });
check('taking it on starts it from nothing, and keeps what the first one gave', company.rival.level === 1 && !company.rival.paid && !company.rival.bought && company.rival.floor === 0
  && before === 1.5 && company.rate === 1.5 && /Buy Kolossal Kaffee AG/.test(await rows()), JSON.stringify(company));
check('the till follows the new rival', /Kolossal Kaffee AG: 5 cafés/.test((await till('[data-cafe-rival]')) ?? ''), String(await till('[data-cafe-rival]')));

/* ---- Free play has none of it ------------------------------------------------------------- */
await open('[data-free]');
await wait(800);
check('in free play nobody queues and nothing of the tree shows', await both((d) => !d.customers().group.visible && !d.upgrades().group.visible));

} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
