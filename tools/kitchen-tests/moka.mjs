// Moka pot flow, with close-ups.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';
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
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 7000));
await p.evaluate(() => document.querySelector('[data-method=moka]').click());
// The kitchen measures the machine before it starts: until then nothing can be used.
await p.waitForFunction(() => document.querySelector('.kitchen.is-playing'), { timeout: 120000 });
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
await installPour(p);
// 'water' and 'serve': the step's vessel is in hand. Pour, with a picture on the way.
const pour = async (file) => {
  await p.evaluate(() => { window.pouredNow = null; pourNow().then((ml) => { window.pouredNow = ml; }); });
  await wait(2300);
  await p.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 88 });
  await p.waitForFunction(() => window.pouredNow !== null, { timeout: 60000 });
  log.push('poured ' + await p.evaluate(() => window.pouredNow));
};
// The water is hot, the beans are in and the cup is under the chute (game.js › prepare); the pot
// opens, goes to the hob and the hob lights by themselves.
const steps = [['Grinder_Button', 5200],
  ['', 3300, 'open'], ['Kettle', 900], ['', 100, 'water'], ['', 900],
  ['DosingCup', 900], ['MokaPot', 3300, 'grounds'], ['MokaPot', 3000, 'closed'], ['', 2600, 'onhob'],
  ['', 4200, 'rise'], ['', 2700, 'blonde'], ['', 2600, 'sputter'], ['MokaPot', 1200], ['', 100, 'serve'], ['', 1500]];
for (const [name, ms, tag] of steps) {
  if (name) await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.state().busy, { timeout: 120000 });
  if (name) { const r = await use(name); const st = await state(); log.push(`${name} -> ${r} step ${st.step} holding ${st.holding}`); if (r !== name) log.push('  hits: ' + JSON.stringify(await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.hits()))); }
  await wait(ms);
  // What the game does by itself takes as long as it needs: the grind, the pot opened, the pot on the hob.
  if (name === 'Grinder_Button') await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.state().id !== 'grind-cup', { timeout: 120000 });
  if (tag === 'open') await p.waitForFunction(() => { const s = document.querySelector('[data-kitchen]').kitchenDebug.state(); return s.id === 'moka-water' && !s.busy; }, { timeout: 120000 });
  if (tag === 'onhob') await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.state().id === 'hob-on', { timeout: 120000 });
  if (tag === 'open') await shot('MokaPot', [-0.2, 0.32, 0.36, 0.0], 'mk_open.jpg');
  if (tag === 'water') await pour('mk_water.jpg');
  if (tag === 'grounds') await shot('MokaPot', [0.0, 0.3, 0.22, 0.0], 'mk_grounds.jpg');
  if (tag === 'closed') await shot('MokaPot', [0.0, 0.14, 0.34, 0.08], 'mk_closed.jpg');
  if (tag === 'onhob') await shot('Hob', [-0.1, 0.25, 0.45, 0.05], 'mk_onhob.jpg');
  if (tag === 'rise') { await shot('MokaPot', [-0.07, 0.3, 0.085, 0.14], 'mk_rise_top.jpg'); await shot('MokaPot', [-0.15, 0.24, 0.18, 0.14], 'mk_rise.jpg'); }
  if (tag === 'blonde') { await shot('MokaPot', [-0.07, 0.3, 0.085, 0.14], 'mk_blonde_top.jpg'); await shot('MokaPot', [-0.15, 0.24, 0.18, 0.14], 'mk_blonde.jpg'); }
  if (tag === 'sputter') { await shot('MokaPot', [-0.07, 0.3, 0.085, 0.14], 'mk_sputter_top.jpg'); await shot('MokaPot', [-0.15, 0.24, 0.18, 0.14], 'mk_sputter.jpg'); await shot('Hob', [-0.35, 0.35, 0.45, 0.05], 'mk_sputter_wide.jpg'); }
  if (tag === 'serve') await pour('mk_serve.jpg');
}
await shot('Mug', [0.0, 0.3, 0.14, 0.0], 'mk_mug_top.jpg');
await shot('MokaPot', [0.0, 0.14, 0.4, 0.08], 'mk_done.jpg');
const end = await p.evaluate(() => ({ state: document.querySelector('[data-kitchen]').kitchenDebug.state(), done: document.querySelector('[data-kitchen-again]')?.hidden === false, steps: [...document.querySelectorAll('[data-kitchen-steps] li')].map(li => li.className).join(',') }));
const carry = [];
console.log(JSON.stringify({ fps, log, end, carry, errors }, null, 1));
await b.close();
