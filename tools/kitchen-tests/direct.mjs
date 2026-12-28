// The game starts by itself, with the first order of the screen (kitchen/game.js), and the orders
// are on a screen on the kitchen wall (idle/world.js): grey while the table is still asking, lit
// once the waiter has it on the tablet.
// Usage: node tools/kitchen-tests/direct.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);

// A café with a waiter and three methods: nothing is pressed.
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate(() => localStorage.setItem('black-coffee-brew.cafe', JSON.stringify({ v: 8, savedAt: Date.now(), coins: 500, earned: 500, lifetime: 5000, served: 30, staff: 2,
  scenes: { opening: 0, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0 }, methods: { espresso: { unlocked: true }, pourover: { unlocked: true }, moka: { unlocked: true } } })));
await p.goto('http://localhost:5180/kitchen.html', { waitUntil: 'domcontentloaded' });
check('while it loads there is no menu of coffees, only a line', await p.evaluate(() => getComputedStyle(document.querySelector('.kitchen__menu')).display === 'none' && getComputedStyle(document.querySelector('[data-kitchen-loading]')).display !== 'none'));
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden);
check('the game starts by itself', await p.evaluate(() => document.querySelector('[data-kitchen-picker]').hidden));
const first = await dbg((k, c) => ({ ticket: c.tickets()[0], recipe: document.querySelector('[data-kitchen-recipe]').textContent }));
check('with the first order of the screen', Boolean(first.ticket) && first.recipe.length > 0, JSON.stringify(first));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
await wait(3000);
const screen = await p.evaluate(() => { const o = document.querySelector('[data-kitchen]').kitchenDebug.kitchen().scene.getObjectByName('Cafe_OrderScreen'); if (!o) return null; o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14], seen: o.visible }; });
check('the order screen hangs in the kitchen', screen?.seen === true, JSON.stringify(screen));
if (screen) { await dbg((k, c, s) => k.standAt(s.x, s.z + 1.5, s.x, s.y, s.z), screen); await wait(3000); if (outDir) await p.screenshot({ path: `${outDir}/d1-screen.png` }); }
const lit = () => p.evaluate(() => { const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen(); const m = k.scene.getObjectByName('Cafe_OrderScreen').children[1].material.map.image; const px = (x, y) => [...m.getContext('2d').getImageData(x, y, 1, 1).data]; return { one: px(60, 300), two: px(60 + 248, 300) }; });
const early = await lit();
check('the order in hand is lit', early.one[0] > 200, JSON.stringify(early));
// The waiter goes to the table with the tablet; then the second card lights up.
const pad = await p.waitForFunction(() => { const s = document.querySelector('[data-kitchen]').kitchenDebug.kitchen().scene; let on = false; s.traverse((o) => { if (o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 0.17 && o.visible) on = true; }); return on; }, { timeout: 200000 }).then(() => true, () => false);
check('the waiter takes an order on the tablet', pad);
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.customers().orders().filter((o) => o.asked).length >= 2, { timeout: 200000 }).catch(() => {});
await wait(1500);
const late = await lit();
check('and it shows on the screen', late.two[0] > 200, JSON.stringify(late));
if (outDir) await p.screenshot({ path: `${outDir}/d2-screen.png` });
// The practice menu is still there for whoever asks for it.
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
await wait(1500);
check('kitchen.html?menu opens on the practice menu', await p.evaluate(() => !document.querySelector('[data-kitchen-picker]').hidden && document.querySelector('[data-kitchen-hud]').hidden && getComputedStyle(document.querySelector('.kitchen__menu')).display !== 'none'));
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
