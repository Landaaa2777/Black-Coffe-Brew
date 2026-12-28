// The menu and the free mode: the controls are in the menu and nowhere else, free play has no
// steps, no orders and no end, coffee can be made in any order, and what breaks is gone until
// the player restarts. Runs on a hand-driven clock, so it reports no frame rate.
// Usage: node free.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2), TOTAL = 9;
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], checks = [];
const check = (name, ok, say) => { checks.push(!!ok); log.push(`${ok ? 'ok    ' : 'FAILED'} ${name}: ${JSON.stringify(say)}`); };
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });

  const menu = () => p.evaluate(() => {
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; };
    const rows = [...document.querySelectorAll('.kitchen__menu .keys dl > div')];
    return { methods: document.querySelectorAll('[data-method]').length, free: seen(document.querySelector('[data-free]')), rows: rows.length, hidden: rows.filter((r) => !seen(r)).map((r) => r.textContent.trim()) };
  });
  const big = await menu();
  await p.screenshot({ path: `${out}/menu.jpg`, type: 'jpeg', quality: 85 });
  await p.setViewport({ width: 1280, height: 720 });
  const small = await menu();
  await p.setViewport({ width: +w, height: +h });
  check('1 the menu has the methods, Free and every control, without scrolling', [big, small].every((m) => m.methods === 15 && m.free && m.rows >= 12 && !m.hidden.length), { big, small });

  await installPour(p);
  await p.evaluate(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), V = k.camera.position.constructor;
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window);
    window.draw = k.render; k.render = () => {};
    window.real = (ms) => new Promise((r) => later(r, ms));
    window.requestAnimationFrame = (f) => { raf.push(f); return ++idx; };
    window.setTimeout = (f, ms, ...args) => { const id = ++idx; timers.set(id, { at: now + (ms || 0), f, args }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    window.step = () => {
      now += 1000 / 60;
      for (const [id, t] of [...timers]) if (timers.has(id) && t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
    window.run = (s) => { for (let i = 0; i < s * 60; i++) step(); };
    window.calm = (s = 40) => { for (let i = 0; i < s * 60 && d.state().busy; i++) step(); };
    window.hint = () => document.querySelector('[data-kitchen-hint]').textContent;
    window.d = d; window.k = k;
    window.grams = (n) => +(k.fx.grind.coffeeKg(n) * 1000).toFixed(1); window.fill = (n) => +k.fx.liquid.getFill(n).toFixed(2);
    // Stands where the thing can be reached and looks at it, as a player would.
    window.go = (n) => {
      const c = k.nodes[n].getWorldPosition(new V()), eye = k.camera.position;
      for (const r of [.7, .9, 1.1, 1.3]) for (let a = 0; a < 6.3; a += .26) {
        const x = c.x + r * Math.sin(a), z = c.z + r * Math.cos(a);
        if (!d.free(x, z)) continue;
        eye.set(x, 1.65, z);
        for (const m of ['centre', 'origin']) if (d.aimAt(n, m) === n) return true;
      }
      window.missed.push(n); return false;
    };
    window.missed = [];
    window.click = (n) => { go(n); run(.05); d.use(); calm(); run(.3); };
    window.take = (n) => { d.grab(n); run(1); };
    window.put = () => { if (d.state().holding) { d.throwIt(.05); run(1.2); } };
    window.pour = (from, into, s) => { take(from); go(into); run(.1); d.tilt(true); run(s); d.tilt(false); run(1); put(); };
    window.begin = async (sel) => { document.querySelector(sel).click(); for (let i = 0; i < 2500 && !document.querySelector('[data-kitchen]').classList.contains('is-playing'); i++) { await real(20); step(); } run(.5); };
  });
  const D = (f, ...a) => p.evaluate(f, ...a);

  const start = await D(async () => {
    await begin('[data-free]');
    const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const hud = document.querySelector('[data-kitchen-hud]');
    return { title: document.querySelector('[data-kitchen-recipe]').textContent, about: shown(document.querySelector('[data-kitchen-about]')), steps: document.querySelectorAll('.kitchen__steps li').length,
      cafe: shown(document.querySelector('.cafe')), keys: [...hud.querySelectorAll('kbd')].filter(shown).length + (/WASD/.test(hud.innerText) ? 1 : 0), corner: !!document.querySelector('.kitchen__keys') };
  });
  check('2 free play: no steps, no orders', start.title === 'Free play' && start.about && start.steps === 0 && !start.cafe, start);
  check('3 no list of keys on the screen while playing', !start.keys && !start.corner, { keys: start.keys, corner: start.corner });

  const shot = await D(() => {
    click('BeanJar'); click('Grinder'); const hopper = grams('Grinder'); put();
    click('Portafilter'); click('Grinder'); click('Grinder_Button'); const dose = grams('Portafilter');
    take('Portafilter'); click('Espresso'); click('Espresso_Button'); run(2);
    return { hopper, dose, cup: fill('Cup_Coffee') };
  });
  check('4 an espresso', shot.hopper > 10 && shot.dose > 10 && shot.cup > .5, shot);

  const press = await D(() => {
    click('DosingCup'); click('Grinder'); click('BeanJar'); click('Grinder'); put(); click('Grinder_Button'); const dose = grams('DosingCup');
    take('DosingCup'); click('FrenchPress'); put(); const into = grams('FrenchPress');
    pour('Kettle', 'FrenchPress', 9);
    return { dose, into, fill: fill('FrenchPress_Coffee'), kind: k.fx.liquid.content('FrenchPress_Coffee') };
  });
  check('5 a French press, in any order', press.into > 5 && press.fill > .2 && press.kind === 'coffee', press);

  const moka = await D(() => {
    click('MokaPot'); pour('Kettle', 'MokaPot', 5); const water = fill('MokaPot_Water');
    click('DosingCup'); click('Grinder'); click('BeanJar'); click('Grinder'); put(); click('Grinder_Button');
    take('DosingCup'); click('MokaPot_Funnel'); put(); const dose = grams('MokaPot_Funnel');
    click('MokaPot'); click('MokaPot'); click('Hob'); click('Hob_Button'); run(2);
    return { water, dose, coffee: fill('MokaPot_Coffee') };
  });
  check('6 a moka pot', moka.water > .2 && moka.dose > 5 && moka.coffee > .2, moka);
  await D(() => draw.call(k)); await p.screenshot({ path: `${out}/free.jpg`, type: 'jpeg', quality: 85 });

  const BREAK = ['Cup', 'Mug', 'Kitchen_CappuccinoCup_1', 'Kit_Siphon_Upper', 'FrenchPress'];
  const gone = await D((names) => { for (const n of names) d.phys().breakIt(n); run(25); return { broken: d.phys().stats().broken, shown: names.filter((n) => k.nodes[n].visible), pieces: k.fx.shatter.stats().pieces, steps: d.state().step, over: !document.querySelector('[data-kitchen-again]').hidden }; }, BREAK);
  check('7 what breaks does not come back, and free play has no end', gone.broken.length === 5 && !gone.shown.length && !gone.over, gone);

  const back = await D((names) => {
    const canvas = document.querySelector('[data-kitchen] canvas');
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => canvas });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backspace', bubbles: true, cancelable: true })); run(.5);
    delete document.pointerLockElement;
    return { broken: d.phys().stats().broken, whole: names.filter((n) => k.nodes[n].visible && !d.phys().entry(n).broken).length, pieces: k.fx.shatter.stats().pieces, title: document.querySelector('[data-kitchen-recipe]').textContent, cup: fill('Cup_Coffee') };
  }, BREAK);
  check('8 Backspace brings everything back whole and leaves the shards', !back.broken.length && back.whole === 5 && back.pieces >= gone.pieces && back.title === 'Free play' && back.cup === 0, back);

  const after = await D(async () => {
    document.querySelector('[data-kitchen-leave]').click(); step(); await begin('[data-method="espresso"]');
    const n = document.querySelectorAll('.kitchen__steps li').length;
    for (let i = 0; i < 20 && d.state().step < n; i++) { const s = d.state(); d.focus(); if (s.pour && s.holding === s.pour.source) await pourNow(async () => step()); else d.use(); calm(); run(.3); }
    return { step: d.state().step, of: n, cafe: getComputedStyle(document.querySelector('.cafe')).display !== 'none', missed };
  });
  check('9 then a recipe, with its steps and its orders', after.of === 4 && after.step === 4 && after.cafe, after);
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === TOTAL && checks.length === TOTAL, passed, total: TOTAL }, errors, log }, null, 1));
