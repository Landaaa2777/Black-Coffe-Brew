// Checks the colour of what is in the vessels, read from the finished picture (turn 28):
//   1 coffee has a body: dark brown through the glass of the server and the press, not see-through
//   2 coffee poured into water darkens it, step by step, in every open vessel and in the carafe
//   3 water on ground coffee changes colour by itself: in the press, and in a kit (Hario Switch)
//   4 ground coffee dropped into a mug of water darkens it too
//   5 milk lightens the coffee
//   6 what is poured on keeps its mixture: weak coffee stays weak in the next vessel
//   7 no two materials with different shader patches share a program key (that made coffee clear)
// The clock is driven by hand, so no frame rate is reported.
// Usage: node colour.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2), TOTAL = 7;
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], checks = [];
const check = (name, ok, seen) => { checks.push(!!ok); log.push(`${ok ? 'ok    ' : 'FAILED'} ${name}: ${JSON.stringify(seen)}`); };
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), L = k.fx.liquid, V = k.camera.position.constructor;
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window), draw = k.render;
    k.render = () => {};
    window.requestAnimationFrame = (f) => { raf.push(f); return ++idx; };
    window.setTimeout = (f, ms, ...args) => { const id = ++idx; timers.set(id, { at: now + (ms || 0), f, args }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    const step = () => {
      now += 1000 / 60;
      for (const [id, t] of timers) if (t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
    const run = (secs) => { for (let i = 0; i < secs * 60; i++) step(); };
    const start = async (key) => {
      document.querySelector(`[data-method="${key}"]`).click();
      for (let i = 0; i < 2500 && !document.querySelectorAll('.kitchen__steps li').length; i++) { await new Promise((r) => later(r, 20)); step(); }
      run(.5);
    };
    // The colour on screen of a point of a vessel (in its own metres), seen from `from` metres
    // away: the mean of 9 x 9 pixels, 0 to 255.
    const gl = k.renderer.getContext();
    const look = (node, point, from = [.1, .2, .3]) => {
      const c = k.camera, at = node.localToWorld(new V(...point)), P = c.position.clone(), Q = c.quaternion.clone(), parent = c.parent;
      c.position.set(at.x + from[0], at.y + from[1], at.z + from[2]); c.lookAt(at); c.updateMatrixWorld(true);
      draw.call(k); k.renderer.setRenderTarget(null);
      const px = new Uint8Array(9 * 9 * 4), size = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      gl.readPixels(Math.round(size[0] / 2) - 4, Math.round(size[1] / 2) - 4, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, px);
      c.position.copy(P); c.quaternion.copy(Q); c.updateMatrixWorld(true);
      const rgb = [0, 1, 2].map((i) => { let s = 0; for (let j = i; j < px.length; j += 4) s += px[j]; return Math.round(s / 81); });
      return { rgb, light: Math.round(.2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]) };
    };
    Object.assign(window, { d, k, L, step, run, start, look, draw, N: k.nodes });
    // Where to look at each one: through the glass, or at the surface from above.
    window.SEE = {
      Server_Coffee: () => look(N.Server_Coffee, [.005, .016, .035], [.04, .05, .36]), FrenchPress_Coffee: () => look(N.FrenchPress_Coffee, [.012, .03, .035]),
      WaterCarafe_Water: () => look(N.WaterCarafe_Water, [.015, .04, .035]),
      Mug_Coffee: () => look(N.Mug_Coffee, [0, L.getFill('Mug_Coffee') * .072, 0], [.03, .3, .12]), Cup_Coffee: () => look(N.Cup_Coffee, [0, L.getFill('Cup_Coffee') * .052, 0], [.03, .3, .12]),
    };
  });
  const D = (f, ...a) => p.evaluate(f, ...a);
  await D(() => start('pourover'));

  const body = await D(() => {
    const r = {};
    for (const [n, f] of [['Server_Coffee', .45], ['FrenchPress_Coffee', .5]]) {
      L.setFill(n, 0); run(.2); const empty = SEE[n]().light; L.setFill(n, f); run(2.5); r[n] = { empty, ...SEE[n]() }; }
    return r;
  });
  check('1 coffee is dark brown through the glass', Object.values(body).every(({ empty, light, rgb }) => light < 75 && light < empty * .55 && rgb[0] > rgb[1] && rgb[1] > rgb[2]), body);

  const mixing = await D(() => {
    const r = {};
    for (const n of Object.keys(SEE)) {
      L.setFill(n, 0); L.receive(n, 'water', .4); run(2.5);
      r[n] = [SEE[n]().light];
      for (const ml of [.02, .04, .1, .3]) { L.receive(n, 'coffee', ml); run(5); r[n].push(SEE[n]().light); }
    }
    return r;
  });
  check('2 coffee darkens water step by step', Object.values(mixing).every((l) => l.every((v, i) => !i || v < l[i - 1] * .97) && l.at(-1) < l[0] * .55), mixing);

  // A recipe as far as its first pour, with the grounds in place.
  const steeping = await D(async () => {
    const r = {};
    document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren();
    await start('frenchpress');
    for (let i = 0; i < 30 && !d.state().pour; i++) { d.focus(); d.use(); for (let j = 0; j < 900; j++) { step(); if (!d.state().busy) break; } }
    run(.5);
    r.grams = Math.round(k.fx.grind.coffeeKg('FrenchPress') * 1000);
    // From above the bed of grounds is dark already: what the water holds is what counts.
    L.receive('FrenchPress_Coffee', 'water', .5); r.strength = [L.mixture('FrenchPress_Coffee').coffee];
    for (const t of [.6, 1.2, 2, 5]) { run(t); r.strength.push(+L.mixture('FrenchPress_Coffee').coffee.toFixed(2)); }
    r.dark = SEE.FrenchPress_Coffee();
    return r;
  });
  check('3 water on grounds turns to coffee by itself', steeping.strength[0] === 0 && steeping.strength.every((v, i, a) => !i || v > a[i - 1]) && steeping.strength.at(-1) > .6 && steeping.dark.light < 90, steeping);

  const dropped = await D(() => {
    L.setFill('Mug_Coffee', 0); L.receive('Mug_Coffee', 'water', .6); run(2.5);
    const before = SEE.Mug_Coffee(), V = k.camera.position.constructor;
    const top = N.Mug.localToWorld(new V(0, .11, 0)), low = N.Mug.localToWorld(new V(0, .01, 0));
    let kept = 0, missed = 0;
    for (let i = 0; i < 40; i++) if (L.swallow(top, low, .25)) kept++;
    if (L.swallow(top.clone().add(new V(.2, 0, 0)), low.clone().add(new V(.2, 0, 0)), .25)) missed++;
    run(8);
    return { before, after: SEE.Mug_Coffee(), kept, missed };
  });
  check('4 ground coffee dropped into water', dropped.kept === 40 && !dropped.missed && dropped.after.light < dropped.before.light * .6, dropped);

  const milk = await D(() => {
    L.setFill('Mug_Coffee', 0); L.setFill('Mug_Coffee', .5); run(2.5);
    const black = SEE.Mug_Coffee().light; L.receive('Mug_Coffee', 'milk', .08); run(5);
    const dash = SEE.Mug_Coffee().light; L.receive('Mug_Coffee', 'milk', .3); run(5);
    return { black, dash, latte: SEE.Mug_Coffee() };
  });
  check('5 milk lightens the coffee', milk.dash > milk.black * 1.25 && milk.latte.light > milk.dash * 1.1 && milk.latte.rgb[0] > milk.latte.rgb[2], milk);

  const carried = await D(() => {
    L.setFill('Mug_Coffee', 0); L.receive('Mug_Coffee', 'water', .6); L.receive('Mug_Coffee', 'coffee', .2);
    L.setFill('Cup_Coffee', 0);
    const from = d.pouring().mixture?.('Mug') ?? L.mixture('Mug_Coffee'), weak = from.coffee;
    d.grab('Mug'); run(1); d.aimAt('Cup'); d.tilt(true); run(4); d.tilt(false); run(2);
    return { weak: +weak.toFixed(3), cup: +L.mixture('Cup_Coffee').coffee.toFixed(3), filled: +L.getFill('Cup_Coffee').toFixed(2), kind: L.content('Cup_Coffee') };
  });
  check('6 weak coffee stays weak in the next vessel', carried.filled > .08 && Math.abs(carried.weak - carried.cup) < .01, carried);

  const keys = await D(() => {
    const by = new Map(), seen = new Set();
    k.scene.traverse((o) => { for (const m of [o.material].flat()) {
      if (!m || seen.has(m) || !Object.hasOwn(m, 'onBeforeCompile')) continue;
      seen.add(m); const key = m.customProgramCacheKey();
      (by.get(key) || by.set(key, new Set()).get(key)).add(m); } });
    // A shared wrapper says nothing of what it wraps: such a key is the fault.
    const blind = [...by].filter(([key, set]) => set.size > 1 && /prev\?\.call/.test(key)).map(([, set]) => set.size);
    return { patched: seen.size, keys: by.size, blind };
  });
  check('7 every shader patch has its own key', keys.patched > 40 && !keys.blind.length, keys);
  await D(() => { L.setFill('Server_Coffee', .45); run(2); look(N.Server_Coffee, [0, .05, 0], [.06, .2, .34]); });
  await p.screenshot({ path: `${out}/colour.jpg`, quality: 85 });
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === TOTAL && checks.length === TOTAL, passed, total: TOTAL }, errors, log }, null, 1));
