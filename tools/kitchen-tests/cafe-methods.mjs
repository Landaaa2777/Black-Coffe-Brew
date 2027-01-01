// The café with its first four methods (milestone M2 of docs/GDD.md): pour over, French
// press and moka are unlocked in the shop, brewed by hand from a ticket, then brewed in one
// step with their rig; each first station appears on the counter; an hour away pays half.
// Usage: node tools/kitchen-tests/cafe-methods.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { brew } from './brew.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cafe = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const kitchen = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, ...${JSON.stringify(args)})`);
const text = (sel) => p.evaluate((s) => document.querySelector(s).textContent, sel);
const stepCount = () => p.evaluate(() => document.querySelectorAll('[data-kitchen-steps] li').length);
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 88 });

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
async function open() {
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelectorAll('[data-kitchen-steps] li').length > 0, { timeout: 90000 });
  await wait(1500);
}
const byClicks = async () => (await brew(p)).seconds.reduce((a, s) => a + s, 0);
async function buy(kind) {
  await p.keyboard.press('KeyB');
  await wait(200);
  // The method being bought is the last one listed that still has this button.
  const done = await p.evaluate((kind) => { const all = [...document.querySelectorAll(`.cafe__shop [data-buy=${kind}]`)]; const last = all.at(-1); if (!last || last.disabled) return false; last.click(); return true; }, kind);
  await wait(200);
  await p.keyboard.press('KeyB');
  await wait(200);
  return done;
}
// Click the ticket of a method on the rail (it may already be the one in hand).
const ticket = (name) => p.evaluate((name) => { const t = [...document.querySelectorAll('[data-ticket]')].find((x) => x.textContent.startsWith(name)); t?.click(); return !!t; }, name);

try {
  await open();
  await cafe((c) => { c.give(1e7); c.buy('rig', 'espresso'); c.buy('station', 'espresso'); });

  for (const [id, name, steps] of [['pourover', 'Pour over', 5], ['frenchpress', 'French press', 6], ['moka', 'Moka pot', 8]]) {
    check(`${name}: unlocked in the shop, with a ticket on the rail`, await buy('unlock') && (await cafe((c) => c.tickets())).includes(id));
    await ticket(name);
    await wait(800);
    check(`${name}: its ticket starts the full recipe`, await text('[data-kitchen-recipe]') === name && await stepCount() === steps, `${await stepCount()} steps`);
    const hand = await byClicks();
    check(`${name}: brewed by hand and paid`, (await text('[data-kitchen-hint]')).startsWith(`${name} served`), `${hand.toFixed(0)} s · ${await text('[data-kitchen-hint]')}`);
    check(`${name}: rig and first station bought`, await buy('rig') && await buy('station'));
    await ticket(name);
    await wait(800);
    check(`${name}: one step with the rig`, await text('[data-kitchen-recipe]') === name && await stepCount() === 1, `${await text('[data-kitchen-recipe]')}, ${await stepCount()} steps`);
    await shot(`rig_${id}`);
    const rig = await byClicks();
    check(`${name}: the one-step brew is paid`, (await text('[data-kitchen-hint]')).startsWith(`${name} served`), `${rig.toFixed(0)} s · ${await text('[data-kitchen-hint]')}`);
    await shot(`rig_${id}_done`);
  }

  await ticket('Espresso');
  await p.keyboard.press('Enter');
  await wait(500);
  const before = await cafe((c) => c.tickets());
  await p.keyboard.press('KeyT');
  await wait(500);
  const after = await cafe((c) => c.tickets());
  const other = before.find((t) => t !== before[0]);       // the newest method always has a ticket
  check('T takes a ticket of another method and keeps the rest', !!other && after[0] === other && [...after].sort().join() === [...before].sort().join(), `${before} > ${after}`);

  const shown = await kitchen((d) => d.stations().shown());
  check('the four stations stand on the shelves', shown.length === 4, `${shown} · ${await kitchen((d) => d.stations().meshes())} meshes`);
  await cafe((c) => { for (let n = 0; n < 11; n++) c.buy('station', 'espresso'); });
  await kitchen((d) => { d.kitchen().camera.position.set(0.3, 1.65, 0.9); d.aimAtPoint(0.2, 1.2, 2); });
  await wait(1500);
  await shot('stations');
  await kitchen((d) => { d.kitchen().camera.position.set(0, 1.65, -1.2); d.aimAtPoint(-0.5, 1.5, 2); });
  await wait(800);
  await shot('stations_far');

  // An hour away: move the save's clock back from another page of the site, then return.
  await p.goto('http://localhost:5180/index.html', { waitUntil: 'domcontentloaded' });
  const was = await p.evaluate(() => {
    const key = 'black-coffee-brew.cafe', s = JSON.parse(localStorage.getItem(key));
    s.savedAt = Date.now() - 3600e3; localStorage.setItem(key, JSON.stringify(s));
    return s.coins;
  });
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug, { timeout: 20000 });
  const now = await cafe((c) => ({ coins: c.state().coins, rate: c.rate() }));
  const share = (now.coins - was) / (now.rate * 3600);
  check('an hour away pays half an hour of station income', share > 0.499 && share < 0.51, share.toFixed(4));
  await wait(14000);
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await wait(2500);
  const note = await p.evaluate(() => { const n = document.querySelector('[data-cafe-away]'); return n.hidden ? '' : n.textContent; });
  check('the note about time away is still up when play starts', /While you were away/.test(note), note);
  await shot('away');
} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
