// French press flow + carrying a liquid container, with close-ups.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { readFileSync } from 'node:fs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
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
await p.evaluate(() => document.querySelector('[data-method=frenchpress]').click());
await new Promise(r => setTimeout(r, 6000));
const fps = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }));
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const use = (name, at) => p.evaluate((name, at) => { const d = document.querySelector('[data-kitchen]').kitchenDebug; const hit = d.aimAt(name, at); d.use(); return hit; }, name, at);
const state = () => p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
const shot = async (name, off, file) => {
  await p.evaluate((name, off) => {
    const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen();
    const v = k.nodes[name].getWorldPosition(new k.camera.position.constructor());
    window.__freeze = [v.x + off[0], v.y + off[1], v.z + off[2], v.x, v.y + off[3], v.z];
    if (!window.__frz) { window.__frz = true; const f = () => { const z = window.__freeze; if (z) { k.camera.position.set(z[0], z[1], z[2]); k.camera.lookAt(z[3], z[4], z[5]); } requestAnimationFrame(f); }; f(); }
  }, name, off);
  await wait(350);
  await p.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 88 });
  await p.evaluate(() => { window.__freeze = null; });
};
const log = [];
const steps = [['Kettle', 3600], ['BeanJar', 900], ['Grinder', 2800], ['DosingCup', 900], ['Grinder', 1500], ['Grinder_Button', 5200], ['DosingCup', 900], ['FrenchPress', 3600], ['Kettle', 900], ['FrenchPress', 3000, 'pour'], ['', 4600], ['FrenchPress', 6000], ['FrenchPress', 1300, 'plunge'], ['', 2000], ['FrenchPress', 900], ['Mug', 2200, 'serve'], ['', 4500]];
const P = [0.0, 0.16, 0.42, 0.06];
for (const [name, ms, tag] of steps) {
  if (name) { const r = await use(name); const st = await state(); log.push(`${name} -> ${r} step ${st.step} holding ${st.holding}`); }
  await wait(ms);
  if (tag === 'pour') { await shot('FrenchPress', [0.26, 0.1, 0.36, 0.08], 'fp_pour.jpg'); await shot('FrenchPress', [0.0, 0.34, 0.16, 0.0], 'fp_pour_top.jpg'); }
  if (tag === 'plunge') await shot('FrenchPress', P, 'fp_plunge.jpg');
  if (tag === 'serve') await shot('Mug', [0.0, 0.18, 0.40, 0.08], 'fp_serve.jpg');
}
await shot('FrenchPress', [0.12, 0.12, 0.40, 0.06], 'fp_done.jpg');
await shot('Mug', [0.0, 0.3, 0.14, 0.0], 'fp_mug_top.jpg');
await shot('Cup', [0.0, 0.3, 0.14, 0.0], 'cup_top.jpg');
const end = await p.evaluate(() => ({ state: document.querySelector('[data-kitchen]').kitchenDebug.state(), done: document.querySelector('[data-kitchen-again]')?.hidden === false, steps: [...document.querySelectorAll('[data-kitchen-steps] li')].map(li => li.className).join(',') }));
// Carry the mug and the carafe: sway and tilt, then set each down on the counter (turn 18:
// a free spot, and the hand must be empty afterwards; run-all counts it).
const carry = [], carried = [];
for (const name of ['Mug', 'WaterCarafe']) {
  carry.push(`${name} -> ${await use(name)} ${JSON.stringify(await state())}`);
  await wait(800);
  await p.evaluate(() => { const d = document.querySelector('[data-kitchen]').kitchenDebug; d.sway(2.5, 0.6); });
  await wait(160);
  await p.screenshot({ path: `${outDir}/carry_${name}_sway.jpg`, type: 'jpeg', quality: 88 });
  await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.tilt(true));
  await wait(900);
  await p.screenshot({ path: `${outDir}/carry_${name}_tilt.jpg`, type: 'jpeg', quality: 88 });
  await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.tilt(false));
  await wait(500);
  // Set it down on a free part of the counter in front of the grinder: the first
  // point there that the game itself would accept (a pose, not blocked, not open air).
  const spot = await p.evaluate((name) => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), ph = d.phys();
    const V = k.camera.position.constructor, cam = k.camera.position, g = k.nodes.Grinder.getWorldPosition(new V());
    const dx = cam.x - g.x, dz = cam.z - g.z, len = Math.hypot(dx, dz);
    for (const side of [0, .2, -.2, .4, -.4]) for (const out of [.3, .42]) {
      const x = g.x + (dx * out - dz * side) / len, z = g.z + (dz * out + dx * side) / len;
      d.aimAtPoint(x, g.y + .01, z);
      const pose = ph.placement(name, k.camera.getWorldPosition(new V()), k.camera.getWorldDirection(new V()), 2.3, null);
      if (pose?.pos) return [x, z].map((v) => +v.toFixed(3));
    }
    return null;
  }, name);
  await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.use());
  await wait(1200);
  const after = await p.evaluate((name) => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, e = d.phys().entry(name), k = d.kitchen();
    const up = new k.camera.up.constructor(0, 1, 0).applyQuaternion(e.node.getWorldQuaternion(k.camera.quaternion.clone())).y;
    return { hands: d.state().holding, broken: e.broken, upright: +up.toFixed(2), y: +e.node.getWorldPosition(new k.camera.position.constructor()).y.toFixed(3) };
  }, name);
  carry.push(`${name} set down at ${JSON.stringify(spot)}: ${JSON.stringify(after)}`);
  carried.push(!!spot && after.hands === null && !after.broken && after.upright > .8 && after.y > .85);
}
end.carry = carried.every(Boolean);
console.log(JSON.stringify({ fps, log, end, carry, errors }, null, 1));
await b.close();
