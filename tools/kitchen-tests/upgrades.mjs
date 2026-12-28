// The upgrade tree: it opens from a row of the shop; an upgrade is bought once, after the
// one above it; what it gives shows in the income; it is saved, and it fits a small screen.
// Usage: node tools/kitchen-tests/upgrades.mjs <outDir> [width height]   (dev server on 5180)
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

/* ---- The tree opens from the shop ---------------------------------------------- */
await p.keyboard.press('KeyB');
check('the shop has a row for the upgrades', /0 of 9 bought/.test(await p.evaluate(() => document.querySelector('.cafe__rows').textContent)));
await click('[data-cafe-lab]');
check('it opens the tree, and the shop gives way', await shown('.cafe__lab') && !(await shown('.cafe__shop:not(.cafe__vault):not(.cafe__lab)')));
const nodes = () => p.evaluate(() => [...document.querySelectorAll('.cafe__lab [data-tech]')].map((b) => ({ id: b.dataset.tech, off: b.disabled, locked: b.classList.contains('is-locked'), owned: b.classList.contains('is-owned'), depth: b.closest('li').parentElement.closest('li') ? (b.closest('li').parentElement.closest('li').parentElement.closest('li') ? 2 : 1) : 0 })));
let tree = await nodes();
check('nine upgrades: one at the top, four under it, one more under each', tree.length === 9 && [1, 4, 4].every((n, d) => tree.filter((x) => x.depth === d).length === n), tree.map((x) => x.id + x.depth).join(' '));
check('with no coins nothing can be bought, and only the first is in reach', tree.every((x) => x.off) && tree.filter((x) => !x.locked).map((x) => x.id).join() === 'grinder');

/* ---- Buying ------------------------------------------------------------------- */
await both((d, c) => { c.give(1000); c.buy('rig', 'espresso'); c.buy('station', 'espresso'); });
await wait(300);
const rate = await both((d, c) => c.rate());
const coins = await both((d, c) => c.state().coins);
check('a locked upgrade does not answer a click', !(await click('[data-tech=boilers]')) && !(await both((d, c) => c.state().tech.length)));
check('the first one is bought with a click', await click('[data-tech=grinder]') && (await both((d, c) => c.state().tech.join())) === 'grinder');
await wait(300);
const now = await both((d, c) => ({ rate: c.rate(), coins: c.state().coins }));
check('it costs its 400 coins and the stations earn a quarter more', Math.abs(coins - now.coins - 400) < 5 && Math.abs(now.rate / rate - 1.25) < 1e-6, JSON.stringify({ rate, coins, now }));
check('the price shows by the coins', (await p.evaluate(() => [...document.querySelectorAll('.cafe__float.is-spend')].map((e) => e.textContent))).includes('−400'));
tree = await nodes();
check('it reads as bought and the four under it come in reach', tree[0].owned && tree[0].off && tree.filter((x) => x.depth === 1).every((x) => !x.locked) && tree.filter((x) => x.depth === 2).every((x) => x.locked));
check('and it is saved at once', (await p.evaluate((key) => JSON.parse(localStorage.getItem(key)).tech.join(), KEY)) === 'grinder');
await both((d, c) => { c.give(1e7); c.tech('boilers'); c.tech('night'); });
await wait(400);
await p.screenshot({ path: `${outDir}/upgrades.jpg`, type: 'jpeg', quality: 88 });
const wide = await p.evaluate(() => { const r = document.querySelector('.cafe__lab').getBoundingClientRect(); return [...document.querySelectorAll('.cafe__lab [data-tech]')].every((b) => { const q = b.getBoundingClientRect(); return q.left >= r.left && q.right <= r.right && b.scrollWidth <= b.clientWidth + 1; }); });
check('every upgrade fits in the card', wide);

/* ---- Back, the keys, and a return ------------------------------------------------ */
await click('.cafe__lab [data-cafe-back]');
check('back goes to the shop, which counts them', await shown('.cafe__shop:not(.cafe__vault):not(.cafe__lab)') && !(await shown('.cafe__lab')) && /3 of 9 bought/.test(await p.evaluate(() => document.querySelector('.cafe__rows').textContent)));
await click('[data-cafe-lab]');
await p.keyboard.press('KeyB');
check('B closes the tree', !(await shown('.cafe__lab')) && !(await shown('.cafe__shop:not(.cafe__vault):not(.cafe__lab)')));
await both((d, c) => c.save());
await open();
check('the upgrades are there on a return', (await both((d, c) => c.state().tech.join())) === 'grinder,boilers,night');

/* ---- Small screens ---------------------------------------------------------------- */
await p.setViewport({ width: 420, height: 800 });
await p.keyboard.press('KeyB');
await click('[data-cafe-lab]');
await wait(300);
await p.screenshot({ path: `${outDir}/upgrades_narrow.jpg`, type: 'jpeg', quality: 88 });
check('on a narrow screen the tree still fits', await p.evaluate(() => { const r = document.querySelector('.cafe__lab').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && [...document.querySelectorAll('.cafe__lab [data-tech]')].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= r.right); }));

} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
