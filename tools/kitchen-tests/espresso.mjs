import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 6000));
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
// The kitchen measures the machine before it starts: until then nothing can be used.
await p.waitForFunction(() => document.querySelector('.kitchen.is-playing'), { timeout: 120000 });
await new Promise(r => setTimeout(r, 6000));
const fps = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }));
// The beans are in the hopper already (game.js › prepare): four steps.
const steps = [['Portafilter', 900, 'origin'], ['Grinder', 1500], ['Grinder_Button', 5200], ['Portafilter', 1000, 'origin'], ['Espresso', 1500], ['Espresso_Button', 3500]];
const log = [];
for (const [name, ms, at] of steps) {
  const r = await p.evaluate((name, at) => { const d = document.querySelector('[data-kitchen]').kitchenDebug; const hit = d.aimAt(name, at); d.use(); return hit; }, name, at);
  await new Promise(res => setTimeout(res, ms));
  // Grinding and brewing take as long as they need.
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.state().busy, { timeout: 120000 });
  const st = await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
  log.push(`${name} -> ${r} step ${st.step}`);
  if (name === 'Espresso_Button') await p.screenshot({ path: `${outDir}/flow_brewing.jpg`, type: 'jpeg', quality: 88 });
}
await new Promise(r => setTimeout(r, 5000));
const end = await p.evaluate(() => ({ state: document.querySelector('[data-kitchen]').kitchenDebug.state(), done: document.querySelector('[data-kitchen-again]')?.hidden === false, steps: [...document.querySelectorAll('[data-kitchen-steps] li')].map(li => li.className).join(',') }));
await p.screenshot({ path: `${outDir}/flow_done.jpg`, type: 'jpeg', quality: 88 });
console.log(JSON.stringify({ fps, log, end, errors }, null, 1));
await b.close();
