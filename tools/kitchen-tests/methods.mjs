// Plays the eleven island methods of turn 21 (cowboy to Kyoto) from start to finish,
// pouring by hand where the recipe asks for it, and checks the amount that landed.
// Based on Codex's codex/v21/metodos.mjs. The game's frame callbacks and timers are
// advanced by hand (30 steps a second) so a 24-hour cold brew ends in seconds, which
// also means this check reports no frame rate. Usage: node methods.mjs <outDir> [w h]
// Prints one JSON object: { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [];
let results = [];
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.screenshot({ path: `${out}/picker.jpg`, quality: 80 });
  const methods = await p.evaluate(() => [...document.querySelectorAll('[data-method]')].map((el) => el.dataset.method));
  log.push(`methods in the picker: ${methods.length}`);
  await installPour(p);
  await p.evaluate(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map();
    k.render = () => {};
    const later = window.setTimeout.bind(window);
    window.real = (ms) => new Promise((r) => later(r, ms));
    window.requestAnimationFrame = (f) => { raf.push(f); return ++idx; };
    window.setTimeout = (f, ms, ...args) => { const id = ++idx; timers.set(id, { at: now + (ms || 0), f, args }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    window.step = () => {
      now += 1000 / 30;
      for (const [id, t] of timers) if (t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
  });
  for (const key of methods.slice(4)) {
    const r = await p.evaluate(async (key) => {
      const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
      document.querySelector(`[data-method="${key}"]`).click();
      const steps = () => document.querySelectorAll('.kitchen__steps li').length;
      for (let i = 0; i < 2500 && !steps(); i++) { await real(20); step(); }
      const amount = steps(), poured = [];
      for (let i = 0; i < 30 && d.state().step < amount; i++) {
        const before = d.state(), hit = d.focus(), phase = document.querySelector('li.is-now')?.textContent || '';
        if (hit !== before.want) return { key, phase, error: `aimed at ${hit}, the step wants ${before.want}` };
        if (before.pour && before.holding === before.pour.source) {
          const { goal } = before.pour, ml = await pourNow(async () => step());
          poured.push(`${ml}/${goal}`);
          if (ml < goal * .9 || ml > goal * 1.15) return { key, phase, error: `poured ${ml}, the recipe wants ${goal}` };
        } else if (phase.startsWith('Set the ') && phase.includes(' · ')) {
          const sel = document.querySelector('.kitchen__dial select');
          sel.value = phase.match(/to (\d)/)[1]; sel.dispatchEvent(new Event('change'));
        } else d.use();
        for (let j = 0; j < 400; j++) { step(); if (!d.state().busy) break; }
        if (d.state().step === before.step && before.holding === d.state().holding) return { key, phase, error: 'no progress' };
      }
      const done = document.querySelectorAll('.kitchen__steps li.is-done').length;
      document.querySelector('[data-kitchen-leave]').click(); step();
      document.querySelector('.kitchen__steps').replaceChildren();   // so the next start can be told apart
      return { key, done, amount, poured };
    }, key);
    results.push(r);
    log.push(`${r.key}: ${r.error ? `stuck at "${r.phase}" (${r.error})` : `${r.done}/${r.amount} steps, poured ${r.poured.join(', ')}`}`);
  }
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = results.filter((r) => !r.error && r.amount > 0 && r.done === r.amount).length;
console.log(JSON.stringify({ end: { ok: passed === 11 && results.length === 11, passed, total: 11 }, errors, log }));
