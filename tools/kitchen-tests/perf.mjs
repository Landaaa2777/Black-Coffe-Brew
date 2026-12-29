// What a frame costs: draw calls and triangles from chosen places, and how long the game takes to start.
// Usage: node tools/kitchen-tests/perf.mjs   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 }); p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate(() => { localStorage.setItem('black-coffee-brew.cafe', JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, staff: 9, scenes: { opening: 0 }, methods: { espresso: { unlocked: true } } })); });
const t0 = Date.now();
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-method=espresso]'));
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden);
const ready = Date.now() - t0;
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world?.()?.loaded());
await new Promise((r) => setTimeout(r, 3000));
await p.evaluate(() => { const c = document.querySelector('[data-kitchen]').kitchenDebug.customers(); for (let i = 0; i < 400; i += 1) c.update(0.1, 0, true, 5, 9); });
const out = {};
for (const [name, at] of Object.entries({ kitchen: [0.9, -0.2, 0.9, 1.2, 2.2], kitchenToRoom: [0, 0.5, 0, 1.3, 8], room: [1.1, 8.5, 0, 1.2, 3], terrace: [1.1, 12.5, 1.1, 1.5, 40], storeroom: [3.3, .4, 3.65, 1.24, -1.53] })) {
  out[name] = await p.evaluate(async (at) => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), info = k.renderer.info;
    d.standAt(...at);
    await new Promise((r) => setTimeout(r, 1200));
    // One whole frame: every pass of it.
    const draw = k.render; let got = null;
    info.autoReset = false;
    k.render = () => { info.reset(); draw(); got ??= { calls: info.render.calls, tris: info.render.triangles }; };
    while (!got) await new Promise((r) => setTimeout(r, 50));
    k.render = draw; info.autoReset = true;
    return got;
  }, at);
}
// The far view came in after the game was on: it is there, and the terrace's rail stops the player.
const later = await p.evaluate(async () => {
  const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
  await k.loadLater();
  const sea = k.scene.getObjectByName('Vista_Sea');
  return { sea: !!sea && sea.visible, rail: d.solids().some((b) => b.name.startsWith('col_terrace')) };
});
if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
console.log(JSON.stringify({ ready, out, later, errors }));
await b.close();
