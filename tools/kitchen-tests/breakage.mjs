// Plays every method while breaking the tools it needs: the one each step asks for just before
// the step, and another one in the middle of every second step. The recipe must still finish
// with replacements, and nothing that broke may disappear, not even when the next recipe
// starts. Runs on a hand-driven clock like methods.mjs, so it reports no frame rate.
// Usage: node breakage.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], results = [];
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  const methods = await p.evaluate(() => [...document.querySelectorAll('[data-method]')].map((el) => el.dataset.method));
  await p.evaluate(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map();
    window.draw = k.render;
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
  await installPour(p);
  for (const key of methods) {
    const r = await p.evaluate(async (key) => {
      const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), phys = d.phys(), fx = k.fx.shatter;
      const before = fx.stats().pieces;
      document.querySelector(`[data-method="${key}"]`).click();
      const steps = () => document.querySelectorAll('.kitchen__steps li').length;
      for (let i = 0; i < 200 && !steps(); i++) { await real(20); step(); }
      const kept = fx.stats().pieces, broke = [];
      const can = new Set(phys.breakables().map((q) => q.object.name));
      const smash = (name) => {
        const e = phys.has(name) && phys.entry(name);
        if (!e || !can.has(name) || e.broken || e.guided || d.state().holding === name) return false;
        phys.breakIt(name); broke.push(name); return true;
      };
      const tools = ['Cup', 'Mug', 'V60_Server', 'V60_Dripper', 'FrenchPress', 'BeanJar', 'WaterCarafe'];
      const amount = steps();
      const play = async () => {
        let pieces = kept;
        for (let i = 0; i < 40 && d.state().step < amount; i++) {
          const start = d.state(), phase = document.querySelector('li.is-now')?.textContent || '';
          const kit = [...can].filter((n) => n.startsWith('Kit_') && phys.entry(n)?.node.visible && k.nodes[start.want]?.name.split('_')[1] === n.split('_')[1]);
          smash(start.want);
          // The hands stay empty for up to five seconds while the new one arrives.
          const missing = () => (phys.has(d.state().want) && phys.entry(d.state().want).broken) || (d.state().want === 'BrewStation' && broke.some((n) => n.startsWith('Kit_') && phys.entry(n).broken));
          for (let j = 0; j < 150 && missing(); j++) step();
          for (let j = 0; j < 30; j++) step();
          const want = d.state().want, hit = d.focus();
          if (phys.has(want) && phys.entry(want).broken) return { phase, error: `${want} never came back` };
          if (hit !== want) return { phase, error: `aimed at ${hit}, the step wants ${want}` };
          const now = d.state();
          if (now.pour && now.holding === now.pour.source) await pourNow(async () => step());
          else if (phase.startsWith('Set the ') && phase.includes(' · ')) {
            const sel = document.querySelector('.kitchen__dial select');
            sel.value = phase.match(/to (\d)/)[1]; sel.dispatchEvent(new Event('change'));
          } else d.use();
          for (let j = 0; j < 600; j++) {
            step();
            if (j === 12 && i % 2) [...tools, ...kit].find(smash);
            if (!d.state().busy && j > 14) break;
          }
          const n = fx.stats().pieces;
          if (n < pieces) return { phase, error: `${pieces - n} pieces disappeared` };
          pieces = n;
          if (d.state().step === start.step && start.holding === d.state().holding && i > 30) return { phase, error: 'no progress' };
        }
      };
      const trouble = await play();
      const done = document.querySelectorAll('.kitchen__steps li.is-done').length;
      document.querySelector('[data-kitchen-leave]').click(); step();
      document.querySelector('.kitchen__steps').replaceChildren();   // so the next start can be told apart
      return { key, ...trouble, done, amount, lost: before - kept, pieces: fx.stats().pieces, broke };
    }, key);
    results.push(r);
    log.push(`${r.key}: ${r.error ? `stuck at "${r.phase}" (${r.error})` : `${r.done}/${r.amount} steps, ${r.pieces} pieces lying about`}; broke ${r.broke.join(', ') || 'nothing'}`);
  }
  await p.evaluate(() => { for (let i = 0; i < 90; i++) step(); window.draw.call(document.querySelector('[data-kitchen]').kitchenDebug.kitchen()); });
  await p.screenshot({ path: `${out}/breakage.jpg`, quality: 80 });
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = results.filter((r) => !r.error && r.amount > 0 && r.done === r.amount && r.lost <= 0).length;
console.log(JSON.stringify({ end: { ok: passed === results.length && results.length === 15, passed, total: 15 }, errors, log }, null, 1));
