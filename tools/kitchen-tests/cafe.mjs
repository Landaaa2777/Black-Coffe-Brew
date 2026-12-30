// The café loop with espresso (milestone M1 of docs/GDD.md), from a fresh save: three
// espressos brewed by hand, a fourth ground at the wrong setting, the rig and a first station bought in the shop, a one-step
// brew with the rig, station income, and all of it still there after a reload.
// Usage: node tools/kitchen-tests/cafe.mjs <outDir> [width height]   (dev server on 5180)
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
p.on('dialog', (d) => d.accept());
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cafe = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const kitchen = () => p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
const hint = () => p.evaluate(() => document.querySelector('[data-kitchen-hint]').textContent);
const coins = () => cafe((c) => c.state().coins);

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
try {
await open();
check('a fresh save starts with no coins and espresso tickets',
  await coins() === 0 && (await cafe((c) => c.tickets())).every((t) => t === 'espresso'));

// 1. Three espressos by hand.
for (let n = 1; n <= 3; n++) {
  const before = await coins();
  await brew(p);
  const after = await coins(), text = await hint();
  check(`espresso ${n} by hand is paid`, after - before >= 20 && /Espresso served: \+\d+ coins/.test(text), `+${(after - before).toFixed(1)} · ${text}`);
  if (n === 1) await p.screenshot({ path: `${outDir}/cafe_paid.jpg`, type: 'jpeg', quality: 88 });
  if (n < 3) { await p.keyboard.press('Enter'); await wait(2500); }
  if (n < 3) check(`Enter starts order ${n + 1}`, (await kitchen()).step === 0);
}

// 1b. A fourth ground at the wrong setting: the kitchen says which one it should be, and the slip takes a tenth of the full tip.
// What the shift has taken in pay and in tips: the tip over the pay is half for a clean order in good time, and 0.45 with one mistake.
// The clock of this order is put an hour ahead, so a slow machine takes nothing from the tip: only the slip does.
const shift = () => cafe((c) => ({ coins: c.state().shift.coins, tips: c.state().shift.tips }));
const clean = await shift();
await p.keyboard.press('Enter');
await wait(2500);
await cafe((c) => c.tired(-3600));
const slipped = await brew(p, { slip: true });
const after4 = await shift();
const share = (after4.tips - clean.tips) / (after4.coins - clean.coins);
check('grinding at the wrong setting says which one the recipe asks for', /choose \d/.test(slipped.slip?.hint ?? ''), JSON.stringify(slipped.slip));
check('a wrong grind takes a tenth of the full tip', Math.abs(share - 0.45) < 1e-6, `tip over pay ${share.toFixed(4)}`);

// 2. The shop: rig, then a station.
await p.keyboard.press('KeyB');
await wait(300);
check('B opens the shop', await p.evaluate(() => !document.querySelector('.cafe__shop').hidden));
await p.screenshot({ path: `${outDir}/cafe_shop.jpg`, type: 'jpeg', quality: 88 });
// The shop is drawn again when a price comes within reach: a button may go just as it is clicked.
// On a machine too slow to move the mouse between two drawings, the button is clicked where it stands.
const buy = async (what) => {
  for (let i = 0; i < 4; i++) { try { return await p.click(`.cafe__shop [data-buy=${what}]`); } catch (e) { if (!/detached/.test(e.message)) throw e; await wait(100); } }
  return p.evaluate((w) => document.querySelector(`.cafe__shop [data-buy=${w}]`).click(), what);
};
await buy('rig');
await wait(300);
await buy('station');
await wait(300);
const bought = await cafe((c) => c.state().methods[0]);
check('the rig and a first station are bought in the shop', bought.rig && bought.n === 1, JSON.stringify(bought));
await p.screenshot({ path: `${outDir}/cafe_shop_after.jpg`, type: 'jpeg', quality: 88 });
await p.keyboard.press('KeyB');
await wait(300);
check('B closes the shop', await p.evaluate(() => document.querySelector('.cafe__shop').hidden));

// 3. With the rig the espresso is one step.
await p.keyboard.press('Enter');
await wait(2500);
const stepCount = await p.evaluate(() => document.querySelectorAll('[data-kitchen-steps] li').length);
check('the rigged recipe has one step', stepCount === 1, `${stepCount} steps`);
const beforeRig = await coins();
await brew(p);
check('the one-step brew is paid', (await coins()) - beforeRig >= 20 && /Espresso served/.test(await hint()), await hint());
await p.screenshot({ path: `${outDir}/cafe_rig.jpg`, type: 'jpeg', quality: 88 });

// 4. The station earns on its own: one coin every 3 s.
const t0 = await coins();
await wait(6500);
const earned = (await coins()) - t0;
check('the station earns about a coin every 3 seconds', earned > 1.5 && earned < 3, earned.toFixed(2));

// 5. It is all still there after a reload.
await cafe((c) => c.save());
const kept = await coins();
await open();
const back = await cafe((c) => ({ coins: c.state().coins, m: c.state().methods[0] }));
check('a reload keeps the coins, the rig and the station', back.m.rig && back.m.n === 1 && back.coins >= kept, JSON.stringify(back));
check('the rig is still set up after the reload', await p.evaluate(() => document.querySelectorAll('[data-kitchen-steps] li').length) === 1);
await p.screenshot({ path: `${outDir}/cafe_reload.jpg`, type: 'jpeg', quality: 88 });

// 6. The lot of the grower: Beto brings a sack, and the next three orders pay three times.
await cafe((c) => c.lot());
await wait(600);
const lot = await p.evaluate(() => { const el = document.querySelector('[data-cafe-lot]'); return { left: document.querySelector('[data-kitchen]').cafeDebug.lotLeft(), line: el && !el.hidden ? el.textContent : null }; });
check('the lot of the grower: three orders that pay three times, and its line by the coins', lot.left === 3 && /The lot of the grower: 3 more orders pay ×3/.test(lot.line ?? ''), JSON.stringify(lot));

} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
