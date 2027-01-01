// The till and the feel of the café: the cash register on the island opens the shop with
// a click (and does nothing in free play); what is bought and what is paid shows as a
// number by the coins; the drawer and the coins of the till; the steam of a station; and
// the save as a text, out of one café and into another.
// Usage: node tools/kitchen-tests/till.mjs <outDir> [width height]   (dev server on 5180)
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
const TILL = [0, 1.22, 0.1];         // the price window of the till (kitchen/idle/till.js › PLACE)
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

/* ---- The till opens the shop ------------------------------------------------ */
await both((d) => d.aimAtPoint(0, 1.2, -2.5));
check('looking at the counter is not looking at the till', !(await both((d) => d.atTill())));
await both((d, c, at) => d.aimAtPoint(...at), TILL);
await wait(300);
check('the till is under the crosshair, within reach, nothing in front of it', await both((d) => d.atTill()));
await p.screenshot({ path: `${outDir}/till.jpg`, type: 'jpeg', quality: 88 });
await both((d) => d.use());
check('a click on the till opens the shop', await shown('.cafe__shop:not(.cafe__vault)'));

/* ---- What is bought leaves the till as a number ------------------------------ */
await both((d, c) => c.give(5000));
await click('[data-buy=rig]');
await wait(150);
await click('[data-buy=station]');
await wait(150);
const spent = await p.evaluate(() => [...document.querySelectorAll('.cafe__float.is-spend')].map((e) => e.textContent));
check('each purchase shows its price by the coins', spent.length === 2 && spent.every((s) => /^−\d/.test(s)), spent.join(' '));

/* ---- The save as a text ------------------------------------------------------ */
await click('[data-cafe-vault]');
const text = await p.evaluate(() => document.querySelector('[data-cafe-text]').value);
check('the save comes out as one line of text', /^BCB1\.[A-Za-z0-9+/=]+$/.test(text), `${text.length} characters`);
check('the shop gives way to the save', await shown('.cafe__vault') && !(await shown('.cafe__shop:not(.cafe__vault)')));
await p.focus('[data-cafe-text]');
await p.keyboard.press('KeyB');
check('B types a letter there, it does not close anything', await shown('.cafe__vault'));
const before = await both((d, c) => ({ coins: Math.round(c.state().coins), rig: c.state().methods[0].rig, n: c.state().methods[0].n }));
await p.evaluate(() => { document.querySelector('[data-cafe-text]').value = 'not a save'; });
await click('[data-cafe-load]');
check('a text that is no save is refused, and says so', /not a save/.test(await p.evaluate(() => document.querySelector('[data-cafe-said]').textContent))
  && (await both((d, c) => Math.round(c.state().coins))) === before.coins);

// Into a café that starts from nothing: it comes back as it was.
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((key) => localStorage.removeItem(key), KEY);
await open();
check('the new café starts with nothing', (await both((d, c) => c.state().coins)) === 0 && !(await both((d, c) => c.state().methods[0].rig)));
await p.keyboard.press('KeyB');
await click('[data-cafe-vault]');
await p.evaluate((v) => { document.querySelector('[data-cafe-text]').value = `  ${v.slice(0, 30)}\n${v.slice(30)}  `; }, text);
await click('[data-cafe-load]');
await wait(400);
const back = await both((d, c) => ({ coins: Math.round(c.state().coins), rig: c.state().methods[0].rig, n: c.state().methods[0].n }));
check('the text loads the café it was taken from', back.rig === before.rig && back.n === before.n && back.coins >= before.coins && back.coins < before.coins + 60, JSON.stringify({ before, back }));
check('and it is saved at once', await p.evaluate((key) => JSON.parse(localStorage.getItem(key)).methods.espresso.n, KEY) === before.n);
await p.keyboard.press('Escape');

/* ---- The drawer, the coins, the steam ----------------------------------------- */
await both((d) => d.till().pay(9));
await wait(400);
const paid = await both((d) => ({ open: d.till().open(), flying: d.till().flying() }));
check('paid: the drawer slides out and coins jump', paid.open > 0.8 && paid.flying === 9, JSON.stringify(paid));
await both((d, c, at) => d.aimAtPoint(...at), TILL);
await wait(200);
await p.screenshot({ path: `${outDir}/till_paid.jpg`, type: 'jpeg', quality: 88 });
await wait(4500);
const after = await both((d) => ({ open: d.till().open(), flying: d.till().flying() }));
check('then the drawer shuts and the coins are gone', after.open < 0.05 && after.flying === 0, JSON.stringify(after));
check('a station steams each time its cup is full', (await both((d) => d.stations().puffed())) >= 1, String(await both((d) => d.stations().puffed())));

/* ---- Free play has no shop ---------------------------------------------------- */
await open('[data-free]');
await both((d, c, at) => d.aimAtPoint(...at), TILL);
await wait(300);
await both((d) => d.use());
check('in free play a click on the till opens nothing', !(await shown('.cafe__shop:not(.cafe__vault)')));

} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
