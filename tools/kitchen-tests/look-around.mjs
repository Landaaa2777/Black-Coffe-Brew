// Pictures of the café from chosen places, to look at the rooms as the game draws them.
// Usage: node tools/kitchen-tests/look-around.mjs <outDir> <name:x,z,lookX,lookY,lookZ> ...   (dev server on 5180)
// x and z are the game's (z is minus Blender's y). Size from VIEW_W and VIEW_H (1280 by 720).
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, ...views] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setViewport({ width: Number(process.env.VIEW_W ?? 1280), height: Number(process.env.VIEW_H ?? 720) });
p.setDefaultNavigationTimeout(180000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((save) => { localStorage.setItem('black-coffee-brew.cafe', save); localStorage.setItem('black-coffee-brew.scenes', 'off'); },
  process.env.SAVE ?? JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, scenes: { opening: 0 }, methods: { espresso: { unlocked: true } } }));
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 240000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 240000 });
await wait(2500);
if (process.env.HIDE_HUD !== '0') await p.addStyleTag({ content: '[data-kitchen-hud] > *, .kitchen__panel, .cafe { visibility: hidden !important; }' });
// FAST: seconds of café life to run at once before the pictures (people come in, sit, are served).
if (process.env.FAST) await p.evaluate((n) => { const c = document.querySelector('[data-kitchen]').kitchenDebug.customers(); for (let i = 0; i < n * 10; i += 1) { c.update(0.1, 0, true, 4); if (i === n * 6) { c.served(1, true); c.served(0.2, true); } } }, Number(process.env.FAST));
for (const v of views) {
  const [name, rest] = v.split(':');
  const n = rest.split(',').map(Number);
  await p.evaluate((n) => document.querySelector('[data-kitchen]').kitchenDebug.standAt(...n), n);
  await wait(Number(process.env.SETTLE ?? 2500));
  await p.screenshot({ path: `${outDir}/${name}.png` });
}
console.log(JSON.stringify({ errors: errors.slice(0, 8) }));
await b.close();
