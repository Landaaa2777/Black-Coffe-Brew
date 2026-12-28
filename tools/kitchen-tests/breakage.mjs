// What breaks stays broken until the player restarts. Every method three times in one go: a tool
// broken just before the step that needs it, a tool broken in the middle of a step, and then to
// the end. A broken tool must not come back on its own, the step must refuse and say how to go
// on, Restart must bring everything back whole, and no shard may ever disappear.
// Runs on a hand-driven clock like methods.mjs, so it reports no frame rate.
// Usage: node breakage.mjs <outDir> [w h [method ...]]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900', ...only] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], results = [];
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  const methods = await p.evaluate(() => [...document.querySelectorAll('[data-method]')].map((el) => el.dataset.method)), wanted = methods.filter((m) => !only.length || only.includes(m));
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
  for (const key of wanted) {
    const r = await p.evaluate(async (key, nth) => {
      const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), phys = d.phys(), fx = k.fx.shatter;
      const kept = fx.stats().pieces, broke = [], restart = document.querySelector('[data-kitchen-restart]');
      document.querySelector(`[data-method="${key}"]`).click();
      const steps = () => document.querySelectorAll('.kitchen__steps li').length, run = (s) => { for (let j = 0; j < s * 30; j++) step(); };
      for (let i = 0; i < 2500 && !steps(); i++) { await real(20); step(); }
      const amount = steps(), can = new Set(phys.breakables().map((q) => q.object.name));
      const hint = () => document.querySelector('[data-kitchen-hint]').textContent, phase = () => document.querySelector('li.is-now')?.textContent || '';
      const whole = (n) => { const e = phys.has(n) && phys.entry(n); return !!e && can.has(n) && !e.broken && !e.guided && e.node.visible && d.state().holding !== n; };
      // What this step cannot do without and can break: the tool it asks for, or a piece of the kit at work.
      const tool = () => { const w = d.state().want; if (whole(w)) return w; return w === 'BrewStation' ? [...can].find((n) => n.startsWith('Kit_') && whole(n) && phys.entry(n).alias === 'BrewStation') : null; };
      const act = async () => {
        const now = d.state();
        if (now.pour && now.holding === now.pour.source) await pourNow(async () => step());
        else if (phase().startsWith('Set the ') && phase().includes(' · ')) { const sel = document.querySelector('.kitchen__dial select'); sel.value = phase().match(/to (\d)/)[1]; sel.dispatchEvent(new Event('change')); }
        else d.use();
      };
      const calm = (most = 600) => { for (let j = 0; j < most; j++) { step(); if (!d.state().busy && j > 14) return; } };
      const pieces = () => fx.stats().pieces, bad = (error) => ({ phase: phase(), error });
      const stays = (name) => { run(5); return phys.entry(name).broken && phys.entry(name).node.visible === false; };
      const again = () => {
        const n = pieces(); restart.click(); run(.4);
        const left = phys.stats().broken, gone = broke.filter((q) => !phys.entry(q).node.visible);
        if (left.length || gone.length) return bad(`after Restart still broken: ${[...left, ...gone].join(', ')}`);
        if (d.state().step !== 0) return bad(`Restart left the recipe at step ${d.state().step}`);
        if (pieces() < n) return bad(`${n - pieces()} pieces disappeared with Restart`);
        return null;
      };
      // Plays on. `breakAt`: how many steps with something to break to let by; `middle`: break it with the step under way.
      const play = async (breakAt, middle) => {
        let count = 0;
        for (let i = 0; i < 40 && d.state().step < amount; i++) {
          const start = d.state(), name = tool();
          if (name && breakAt !== null && count++ >= breakAt) {
            const before = d.state().step; let n = pieces();
            if (middle) { d.focus(); await act(); for (let j = 0; j < 10; j++) step(); if (!whole(name)) { calm(); continue; } }
            n = pieces(); phys.breakIt(name); broke.push(name); step();
            if (pieces() <= n) return bad(`${name} broke into nothing`);
            calm();
            if (!stays(name)) return bad(`${name} came back on its own`);
            if (middle) return again() ?? { broken: name };
            if (d.state().step !== before) return bad(`the recipe went on without ${name}`);
            d.focus(); d.use(); calm(200);
            if (d.state().step !== before) return bad(`the step went on without ${name}`);
            run(8); document.querySelector('.kitchen__dial button').click(); step();   // Q, once the message has gone
            if (!/is broken\. Restart \(Backspace\)/.test(hint())) return bad(`${name} is broken and the hint says "${hint()}"`);
            if (!restart.classList.contains('btn--primary')) return bad('the Restart button does not stand out');
            return again() ?? { broken: name };
          }
          const want = d.state().want, hit = d.focus();
          if (hit !== want) return bad(`aimed at ${hit}, the step wants ${want}`);
          await act(); calm();
          if (d.state().step === start.step && start.holding === d.state().holding && i > 30) return bad('no progress');
        }
        return {};
      };
      let trouble = await play(nth), seen = trouble.broken, middle = null;
      if (!trouble.error && !seen) { restart.click(); run(.4); trouble = await play(0); seen = trouble.broken; }   // it ended before the nth one
      // Their short recipes (game.js › prep and auto) leave nothing of glass or china to handle by name.
      const STURDY = ['espresso', 'switch', 'nel', 'electric', 'siphon', 'phin'];
      if (!trouble.error && !seen && !STURDY.includes(key)) trouble = { error: 'nothing in this method can break' };
      if (!trouble.error) { trouble = await play(0, true); middle = trouble.broken; }
      if (!trouble.error) { restart.click(); run(.4); trouble = await play(null); }
      const done = document.querySelectorAll('.kitchen__steps li.is-done').length;
      document.querySelector('[data-kitchen-leave]').click(); step();
      document.querySelector('.kitchen__steps').replaceChildren();   // so the next start can be told apart
      return { key, sturdy: STURDY.includes(key), ...trouble, done, amount, kept, pieces: pieces(), broke, middle };
    }, key, methods.indexOf(key) % 3);
    results.push(r);
    log.push(`${r.key}: ${r.error ? `at "${r.phase ?? ''}": ${r.error}` : `${r.done}/${r.amount} steps after restarting, ${r.pieces} pieces lying about`}; broke ${r.broke.join(', ') || 'nothing'}`);
  }
  await p.evaluate(() => { for (let i = 0; i < 90; i++) step(); window.draw.call(document.querySelector('[data-kitchen]').kitchenDebug.kitchen()); });
  await p.screenshot({ path: `${out}/breakage.jpg`, quality: 80 });
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = results.filter((r) => !r.error && r.amount > 0 && r.done === r.amount && (r.sturdy || (r.broke.length && r.pieces > r.kept))).length;
const middles = results.filter((r) => r.middle).length;
log.push(`broken in the middle of a step: ${middles} methods`);
console.log(JSON.stringify({ end: { ok: passed === results.length && (only.length > 0 || middles >= 5) && results.length === (only.length || 15), passed, total: only.length || 15 }, errors, log }, null, 1));
