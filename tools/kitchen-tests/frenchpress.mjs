// French press flow + carrying a liquid container, with close-ups.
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
await p.evaluate(() => document.querySelector('[data-method=frenchpress]').click());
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
    const v = k.nodes[name].getWorldPosition(new k.camera.position.constructor());
    window.__freeze = [v.x + off[0], v.y + off[1], v.z + off[2], v.x, v.y + off[3], v.z];
    if (!window.__frz) { window.__frz = true; const f = () => { const z = window.__freeze; if (z) { k.camera.position.set(z[0], z[1], z[2]); k.camera.lookAt(z[3], z[4], z[5]); } requestAnimationFrame(f); }; f(); }
  }, name, off);
  await wait(350);
  await p.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 88 });
  await p.evaluate(() => { window.__freeze = null; });
};
const log = [];
await installPour(p);
// 'pour' and 'serve': the step's vessel is in hand. Start pouring, take the pictures, and stop at the amount.
const pour = async (pictures) => {
  await p.evaluate(() => { window.pouredNow = null; pourNow().then((ml) => { window.pouredNow = ml; }); });
  await wait(2300); await pictures();
  await p.waitForFunction(() => window.pouredNow !== null, { timeout: 60000 });
  log.push('poured ' + await p.evaluate(() => window.pouredNow));
};
// The water is hot, the beans are in and the cup is under the chute (game.js › prepare); the plunger goes down by itself.
const steps = [['Grinder_Button', 5200], ['DosingCup', 900], ['FrenchPress', 3600], ['Kettle', 900], ['', 900, 'pour'], ['FrenchPress', 6000], ['', 2600, 'plunge'], ['', 2000], ['FrenchPress', 900], ['', 900, 'serve'], ['', 1500]];
const P = [0.0, 0.16, 0.42, 0.06];
for (const [name, ms, tag] of steps) {
  if (name) { const r = await use(name); const st = await state(); log.push(`${name} -> ${r} step ${st.step} holding ${st.holding}`); }
  await wait(ms);
  // Some steps take as long as they need, such as the beans for 30 g.
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.state().busy, { timeout: 30000 });
  if (tag === 'pour') await pour(() => p.screenshot({ path: `${outDir}/fp_pour.jpg`, type: 'jpeg', quality: 88 }));
  if (tag === 'plunge') await shot('FrenchPress', P, 'fp_plunge.jpg');
  if (tag === 'serve') await pour(() => p.screenshot({ path: `${outDir}/fp_serve.jpg`, type: 'jpeg', quality: 88 }));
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
  // Set it down on a free part of the back counter, the nearest to the player: the first
  // point there that the game itself would accept (a pose, not blocked, not open air) on the
  // counter itself: on top of something else a full carafe may well topple.
  const spot = await p.evaluate((name) => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), ph = d.phys();
    const V = k.camera.position.constructor, cam = k.camera.position, high = [], spots = [];
    for (let x = -1.2; x < 1.7; x += .08) for (const z of [-2.32, -2.4, -2.48]) spots.push([x, z, Math.hypot(x - cam.x, z - cam.z)]);
    for (const [x, z, far] of spots.sort((a, b) => a[2] - b[2])) {
      if (far < .45) continue;
      d.aimAtPoint(x, .92, z);
      const pose = ph.placement(name, k.camera.getWorldPosition(new V()), k.camera.getWorldDirection(new V()), 2.3, null);
      if (pose?.pos && Math.abs(pose.pos.y - .92) < .01 && Math.hypot(pose.pos.x - x, pose.pos.z - z) < .03) return { at: [x, z].map((v) => +v.toFixed(3)), high };
      if (pose?.pos) high.push(+pose.pos.y.toFixed(3));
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
