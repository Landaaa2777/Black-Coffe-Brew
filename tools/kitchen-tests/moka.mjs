// Moka pot flow, with close-ups.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { brew } from './brew.mjs';
import { readFileSync } from 'node:fs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
// GLB_OVERRIDE: serve a test model (and no lightmaps) instead of models/kitchen.glb
if (process.env.GLB_OVERRIDE) {
  const glb = readFileSync(process.env.GLB_OVERRIDE);
  await p.setRequestInterception(true);
  p.on('request', (r) => {
    const u = r.url();
    if (/models\/kitchen\.glb/.test(u)) return r.respond({ status: 200, contentType: 'model/gltf-binary', body: glb });
    if (/kitchen_lightmaps\.json/.test(u)) return r.respond({ status: 404, body: '' });
    r.continue();
  });
}
await p.goto('http://localhost:5180/kitchen.html', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 7000));
await p.evaluate(() => document.querySelector('[data-method=moka]').click());
await new Promise(r => setTimeout(r, 6000));
const fps = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }));
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const use = (name, at) => p.evaluate((name, at) => { const d = document.querySelector('[data-kitchen]').kitchenDebug; const hit = d.aimAt(name, at); d.use(); return hit; }, name, at);
const state = () => p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
const shot = async (name, off, file) => {
  await p.evaluate((name, off) => {
    const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen();
    window.__home = [k.camera.position.clone(), k.camera.quaternion.clone()];
    const v = k.nodes[name].getWorldPosition(new k.camera.position.constructor());
    window.__freeze = [v.x + off[0], v.y + off[1], v.z + off[2], v.x, v.y + off[3], v.z];
    if (!window.__frz) { window.__frz = true; const f = () => { const z = window.__freeze; if (z) { k.camera.position.set(z[0], z[1], z[2]); k.camera.lookAt(z[3], z[4], z[5]); } requestAnimationFrame(f); }; f(); }
  }, name, off);
  await wait(350);
  await p.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 88 });
  await p.evaluate(() => { window.__freeze = null; const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen(); k.camera.position.copy(window.__home[0]); k.camera.quaternion.copy(window.__home[1]); });
};
const log = [];
const where = await p.evaluate(() => { const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen(); const c = k.camera.position; const V = c.constructor; const d = (n) => +c.distanceTo(k.nodes[n].getWorldPosition(new V())).toFixed(2); return { cam: c.toArray().map(x => +x.toFixed(2)), grinder: d('Grinder'), moka: d('MokaPot'), hob: d('Hob'), mug: d('Mug'), kettle: d('Kettle') }; });
log.push(JSON.stringify(where));
const { log: steps } = await brew(p, [
  [5, 0, () => shot('MokaPot', [-0.2, 0.32, 0.36, 0.0], 'mk_open.jpg')],
  [5, 2700, () => shot('MokaPot', [-0.22, 0.14, 0.32, 0.06], 'mk_water.jpg')],
  [6, 2600, () => shot('MokaPot', [0.0, 0.3, 0.22, 0.0], 'mk_grounds.jpg')],
  [9, 0, () => shot('Hob', [-0.1, 0.25, 0.45, 0.05], 'mk_onhob.jpg')],
  [9, 4200, async () => { await shot('MokaPot', [-0.07, 0.3, 0.085, 0.14], 'mk_rise_top.jpg'); await shot('MokaPot', [-0.15, 0.24, 0.18, 0.14], 'mk_rise.jpg'); }],
  [9, 7300, () => shot('MokaPot', [-0.07, 0.3, 0.085, 0.14], 'mk_blonde_top.jpg')],
  [10, 0, () => shot('Hob', [-0.35, 0.35, 0.45, 0.05], 'mk_sputter_wide.jpg')],
  [10, 2600, () => shot('Mug', [0.1, 0.18, 0.40, 0.08], 'mk_serve.jpg')],
]);
log.push(...steps);
await shot('Mug', [0.0, 0.3, 0.14, 0.0], 'mk_mug_top.jpg');
await shot('MokaPot', [0.0, 0.14, 0.4, 0.08], 'mk_done.jpg');
const end = await p.evaluate(() => ({ state: document.querySelector('[data-kitchen]').kitchenDebug.state(), done: document.querySelector('[data-kitchen-again]')?.hidden === false, steps: [...document.querySelectorAll('[data-kitchen-steps] li')].map(li => li.className).join(',') }));
const carry = [];
console.log(JSON.stringify({ fps, log, end, carry, errors }, null, 1));
await b.close();
