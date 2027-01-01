// Checks that the player does the pouring, and that it is measured (turn 27):
//   1 nothing pours without the right button, however long the kettle is held over the filter
//   2 letting go early keeps the step open and the amount; a second pour finishes it
//   3 what leaves the kettle is what the vessel gets
//   4 the jet lands in the middle of the vessel
//   5 tipped over the bare counter it counts for nothing and leaves a puddle
//   6 a vessel that is full runs over: it never holds more than it can
//   7 the kettle runs dry, and is full again when it is picked up again
//   8 it can pour into things the recipe does not ask for, and they mix
//   9 the real buttons do it: left click picks the kettle up, holding the right one pours
//     (events sent to the page itself: the computer's mouse is never touched)
//  10 what comes out is what is inside: water from the kettle, coffee from the press and the moka
//  11 a full vessel that is carried loses nothing, wherever the player looks or walks (turn 29)
//  12 what is spilled on the floor is all there, in one rounded puddle with loose drops around it
//  13 filling is quick (turn 42): a cup or a shot glass in some 2 s from the first of the jet, 800 ml of a
//     jug in 3, a press on the dispenser in .8; a short touch is still a few ml, and it can be stopped at 100
// The clock is driven by hand (60 steps a second), so no frame rate is reported.
// Usage: node pouring.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [];
const checks = [];
const check = (name, ok, seen) => { checks.push(!!ok); log.push(`${ok ? 'ok    ' : 'FAILED'} ${name}: ${JSON.stringify(seen)}`); };
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await installPour(p);
  await p.evaluate(() => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window);
    window.draw = k.render; k.render = () => {};
    window.real = (ms) => new Promise((r) => later(r, ms));
    window.requestAnimationFrame = (f) => { raf.push(f); return ++idx; };
    window.setTimeout = (f, ms, ...args) => { const id = ++idx; timers.set(id, { at: now + (ms || 0), f, args }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    window.step = () => {
      now += 1000 / 60;
      for (const [id, t] of timers) if (t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
    window.run = (secs) => { for (let i = 0; i < secs * 60; i++) step(); };
    window.d = d; window.k = k;
    const V = k.camera.position.constructor;
    window.at = (name) => k.nodes[name].getWorldPosition(new V());
    window.spilled = (kind) => k.fx.shatter.puddles().reduce((t, s) => t + (kind === 'water' ? s.ml - s.coffee - s.milk : s[kind]), 0);
    window.puddle = (kind) => spilled(kind) > .5;
    // Plays the recipe up to its next pour and picks up what it pours from.
    window.toPour = () => {
      for (let i = 0; i < 30 && !d.state().pour; i++) { d.focus(); d.use(); for (let j = 0; j < 900; j++) { step(); if (!d.state().busy) break; } }
      run(.5); d.focus(); d.use(); run(1); d.focus();
    };
    // Looks at a bare part of the counter in front of the grinder, where `name` would stand.
    window.bareSpot = (name) => {
      const g = at('Grinder'), c = k.camera.position, n = Math.hypot(c.x - g.x, c.z - g.z), dx = (c.x - g.x) / n, dz = (c.z - g.z) / n;
      for (const side of [0, .2, -.2, .4, -.4]) for (const out of [.3, .42, .36]) {
        d.aimAtPoint(g.x + dx * out - dz * side, g.y + .01, g.z + dz * out + dx * side);
        if (d.phys().placement(name, k.camera.getWorldPosition(new V()), k.camera.getWorldDirection(new V()), 2.3, null)?.pos) return true;
      }
      return false;
    };
  });
  const D = (f, ...a) => p.evaluate(f, ...a);
  const start = (key) => D(async (key) => {
    document.querySelector(`[data-method="${key}"]`).click();
    for (let i = 0; i < 2500 && !document.querySelectorAll('.kitchen__steps li').length; i++) { await real(20); step(); }
  }, key);
  const shot = async (name) => { await D(() => draw.call(k)); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 84 }); };

  await start('pourover');
  // Up to the bloom: the first step that wants the kettle once the scale is at zero.
  const still = await D(() => {
    toPour();
    const before = d.state(); run(6); const s = d.state();
    return { holding: s.holding, want: s.want, step: s.step - before.step, got: s.pour?.got, flowing: s.pour?.flowing, left: s.pour?.left, scale: document.querySelector('.kitchen__target, [data-kitchen-target]').textContent };
  });
  check('1 nothing pours by itself', still.holding === 'Kettle' && still.want === 'V60_Dripper' && still.step === 0 && still.got === 0 && !still.flowing && still.left === 1000, still);

  const half = await D(async () => {
    const tick = async () => step(), at = d.state().step;
    const first = await pourNow(tick, .4); run(2);
    const s = d.state(), open = { step: s.step - at, got: +s.pour.got.toFixed(1), left: +s.pour.left.toFixed(1), holding: s.holding, into: s.pour.into };
    const all = await pourNow(tick); const done = { step: d.state().step - at, busy: d.state().busy, hint: document.querySelector('[data-kitchen-hint]').textContent };
    return { first, open, all, done };
  });
  check('2 letting go early keeps the step open', half.open.step === 0 && half.open.got > 12 && half.open.got < 40 && half.open.holding === 'Kettle' && !half.open.into && half.all >= 46 && half.all < 60 && (half.done.busy || half.done.step === 1), half);
  check('3 what leaves is what arrives', Math.abs(1000 - half.open.left - half.open.got) < .1, { left: 1000 - half.open.left, got: half.open.got });

  // The press has a liquid surface to land on: its middle, from start to end.
  await D(() => { for (let i = 0; i < 600 && d.state().busy; i++) step(); document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren(); });
  await start('frenchpress');
  const centre = await D(async () => {
    toPour();
    let crown; k.scene.traverse((o) => { if (o.name === 'Pour splash') crown = o; });
    const middle = at('FrenchPress'); let far = 0, seen = 0, tipped = 0;
    const got = await pourNow(async () => {
      step();
      if (crown.visible) { seen++; far = Math.max(far, Math.hypot(crown.position.x - middle.x, crown.position.z - middle.z)); }
      tipped = Math.max(tipped, d.state().pour?.tilt ?? 0);
      if (seen === 60) draw.call(k);
    });
    return { got, seen, far: +(far * 1000).toFixed(1) + ' mm', mm: far * 1000, tipped: +tipped.toFixed(2) };
  });
  check('4 it lands in the middle', centre.seen > 100 && centre.mm < 9 && centre.tipped > .5 && Math.abs(centre.got - 500) < 40, centre);

  // A bare stretch of the counter, in front of the grinder.
  const bare = await D(() => {
    for (let i = 0; i < 900 && d.state().busy; i++) step();
    run(1);
    const had = { mug: k.fx.liquid.getFill('Mug_Coffee') };
    bareSpot('Kettle');
    const s0 = d.state(), from = d.pouring().state().left, wet = puddle('water');
    d.tilt(true); run(3); const into = d.pouring().state().into; d.tilt(false); run(1.5);
    return { holding: s0.holding, into, from, left: d.pouring().state().left, wet, after: puddle('water'), mug: k.fx.liquid.getFill('Mug_Coffee') - had.mug, step: d.state().step - s0.step };
  });
  await shot('spilled');
  check('5 off target it is spilled', bare.holding === 'Kettle' && !bare.into && bare.from - bare.left > 20 && !bare.wet && bare.after && bare.mug === 0 && bare.step === 0, bare);

  const full = await D(() => {
    k.fx.shatter.reset(); d.pouring().restock('Kettle');
    const step0 = d.state().step;
    d.aimAt('Cup'); d.tilt(true); run(.2);
    const into = d.pouring().state().into, from = d.pouring().state().left;
    let i = 0; for (; i < 60 * 30 && d.pouring().state().left > from - 330; i++) step();
    d.tilt(false); run(1.5);
    return { into, poured: from - d.pouring().state().left, fill: k.fx.liquid.getFill('Cup_Coffee'), wet: puddle('water'), step: d.state().step - step0 };
  });
  await shot('overflow');
  check('6 a full cup runs over', full.into === 'Cup' && full.poured >= 320 && full.fill <= 1 && full.fill > .97 && full.wet && full.step === 0, full);

  const dry = await D(() => {
    bareSpot('Kettle');
    d.tilt(true); for (let i = 0; i < 60 * 60 && d.pouring().state().left > .5; i++) step();
    const left = d.pouring().state().left; run(1); d.tilt(false); run(1);
    const spot = bareSpot('Kettle'); d.setDown(); run(1.5); const put = d.state().holding;
    d.grab('Kettle'); run(1);
    return { left, spot, put, holding: d.state().holding, again: d.pouring().state().left };
  });
  check('7 an empty kettle is refilled', dry.left <= .5 && dry.put === null && dry.holding === 'Kettle' && dry.again === 1000, dry);

  const milk = await D(() => {
    bareSpot('Kettle'); d.setDown(); run(1.5);
    k.fx.liquid.setFill('Mug_Coffee', .3); k.fx.liquid.setFill('MilkBottle_Milk', .8);
    d.grab('MilkBottle'); run(1);
    const from = k.fx.liquid.getFill('MilkBottle_Milk') * 524, had = k.fx.liquid.getFill('Mug_Coffee') * 319;
    d.aimAt('Mug'); d.tilt(true); run(.2); const into = d.pouring().state().into; run(1); d.tilt(false); run(3.5);
    return { into, out: from - k.fx.liquid.getFill('MilkBottle_Milk') * 524, came: k.fx.liquid.getFill('Mug_Coffee') * 319 - had, holding: d.state().holding };
  });
  await shot('milk');
  check('8 milk into the coffee', milk.into === 'Mug' && milk.out > 20 && Math.abs(milk.out - milk.came) < .5 && milk.holding === 'MilkBottle', milk);

  // Carried full: looking down at the floor, swinging the view, walking. Only tipping it spills it.
  const carried = await D(() => {
    const out = { wet: 0, level: 1 }, outside = () => spilled('ml') + k.fx.shatter.films.total() + k.fx.shatter.aloft();   // what ran over before may still drip from the cup
    bareSpot('MilkBottle'); d.setDown(); run(1.5);
    for (const [name, id] of [['Cup', 'Cup_Coffee'], ['Mug', 'Mug_Coffee'], ['Kettle']]) {
      if (id) k.fx.liquid.receive(id, 'coffee', 1);
      const stood = at(name), left = () => id ? k.fx.liquid.getFill(id) : d.pouring().state().left;
      d.grab(name); run(1);
      const had = left(), wet = outside(), c = k.camera.position, home = c.clone(), q = k.camera.quaternion.clone();
      for (let i = 0; i < 240; i++) {
        const a = i / 120 * Math.PI * 2;
        c.x = home.x + Math.sin(a) * .05;
        d.aimAtPoint(c.x + Math.sin(a), i % 60 < 40 ? 0 : 1.3, c.z - .12 - Math.abs(Math.cos(a)) * .2);
        d.sway(Math.sin(i) * 1.2, Math.cos(i * 1.3) * 1.2); step();
        out.level = Math.min(out.level, new c.constructor(0, 1, 0).applyQuaternion(k.nodes[name].getWorldQuaternion(q)).y);
      }
      c.copy(home);
      out[name] = { held: d.state().holding === name, lost: had - left() };
      out.wet += outside() - wet;
      d.aimAtPoint(stood.x, stood.y, stood.z); d.setDown(); run(1.5);     // back where it stood
    }
    return out;
  });
  check('11 carried, it loses nothing', ['Cup', 'Mug', 'Kettle'].every((n) => carried[n].held && carried[n].lost === 0) && carried.wet < .01 && carried.level > .97, carried);

  // A spill on the floor: nothing is lost, and it lies there as a round puddle.
  const lies = await D(() => {
    k.fx.shatter.reset();
    const V = k.camera.position.constructor, from = new V(.1, .9, -1.45), push = new V(.05, -.1, .03);
    for (let i = 0; i < 60; i++) { k.fx.shatter.stream('test', 'coffee', from, push, 1e-6, 1 / 60, false, { coffee: 1 }); step(); }
    d.aimAtPoint(.1, 0, -1.4); run(8);
    const f = k.fx.shatter.puddles().at(-1);
    return { ml: f.ml, coffee: f.coffee, cm2: f.cm2, across: f.across, full: f.cm2 / (f.across[0] * f.across[1]), drops: f.drops };
  });
  await shot('puddle');
  check('12 a natural puddle', Math.abs(lies.ml - 60) < .6 && lies.coffee > .95 * lies.ml && lies.cm2 > 250 && lies.cm2 < 1200 && lies.drops > 3
    && lies.across[0] / lies.across[1] > .55 && lies.across[0] / lies.across[1] < 1.8 && lies.full > .6 && lies.full < .95, lies);

  const quick = await D(() => {
    const P = d.pouring(), secs = {}, V = k.camera.position.constructor, said = () => +(P.readout(null).match(/: (\d+) ml/)?.[1] ?? 0);
    const empty = (r) => r.tank ? r.tank.set(0) : k.fx.liquid.setFill(r.jet.to, 0);
    // Pours into a vessel until `enough` says so, and lets go. Seconds are from the first of the jet.
    const fill = (name, enough) => {
      const r = P.vessels().find((q) => q.name === name), a = r.mouth(new V()), back = a.z < -1.9 ? .7 : -.7;
      empty(r); P.restock('Kettle'); k.camera.position.set(a.x, 1.65, a.z + back); d.aimAtPoint(a.x, a.y - .05, a.z); run(.15);
      let t = 0; d.tilt(true);
      for (let i = 0; i < 60 * 40; i++) { step(); if (t || P.state().flowing) t += 1 / 60; if (enough(r, t)) break; }
      const into = P.state().into; d.tilt(false); run(1.2);
      const got = +r.ml().toFixed(1); empty(r); return { into, t: +t.toFixed(2), got };
    };
    d.grab('Kettle'); run(1);
    for (const [name, ml] of [['Cup', 210], ['Kitchen_ShotGlass_1', 40], ['WaterCarafe', 800]]) { const f = fill(name, (r) => r.ml() >= ml); secs[name] = f.into === name ? f.t : null; }
    const touch = [fill('Cup', (r, t) => t >= .3).got, fill('WaterCarafe', (r, t) => t >= .3).got], stop = [fill('Mug', () => said() >= 100).got, fill('WaterCarafe', () => said() >= 100).got];
    const cold = k.fx.cooler; cold.reset(); cold.run('ColdWater');
    let tap = 0; while (tap < 5 && cold.stats().ml < 200) { step(); tap += 1 / 60; }
    run(1); const glass = cold.stats().ml; cold.reset();
    return { secs, touch, stop, tap: +tap.toFixed(2), glass };
  });
  check('13 filling is quick, and can be measured', quick.secs.Cup > 1.4 && quick.secs.Cup < 2.6 && quick.secs.Kitchen_ShotGlass_1 > 1.4 && quick.secs.Kitchen_ShotGlass_1 < 2.6 && quick.secs.WaterCarafe && quick.secs.WaterCarafe < 3.5
    && quick.touch.every((v) => v > 5 && v < 30) && quick.stop.every((v) => v >= 98 && v < 120) && quick.tap < 1.2 && Math.abs(quick.glass - 215) < 1, quick);

  await D(() => { document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren(); });
  await start('moka');
  const buttons = await D(() => {
    for (let i = 0; i < 30 && !d.state().pour; i++) { d.focus(); d.use(); for (let j = 0; j < 900; j++) { step(); if (!d.state().busy) break; } }
    run(.5); d.focus();
    const canvas = [...document.querySelectorAll('canvas')].find((c) => c === document.pointerLockElement);
    if (!canvas) return { error: 'the mouse is not locked to the kitchen' };
    const press = (type, button) => canvas.dispatchEvent(new MouseEvent(type, { button, bubbles: true, cancelable: true }));
    press('mousedown', 0); run(.05); press('mouseup', 0); press('click', 0); run(1);
    const held = d.state().holding; d.focus();
    const at0 = d.state().step, before = d.state().pour.got;
    press('mousedown', 2); run(2.2); const half = d.state().pour.got, flowing = d.state().pour.flowing;
    press('mouseup', 2); run(1.2); const stopped = d.state().pour, kept = d.pouring().got('MokaPot');
    run(1); const still = d.pouring().got('MokaPot');
    return { held, before, half: Math.round(half), flowing, stopped: stopped?.flowing, kept: Math.round(kept), still: Math.round(still), step: d.state().step - at0 };
  });
  check('9 the real mouse buttons', buttons.held === 'Kettle' && buttons.before === 0 && buttons.half > 10 && buttons.flowing && buttons.stopped === false && buttons.kept === buttons.still && buttons.step === 0, buttons);

  // The moka recipe goes on from its first pour; the press is played again from the start.
  const recipe = () => D(async () => {
    const start = k.fx.pour.start, kinds = [], total = document.querySelectorAll('.kitchen__steps li').length;
    let kind = null;
    k.fx.pour.start = (o, ...rest) => { kind = o.kind; return start(o, ...rest); };
    for (let i = 0; i < 30 && d.state().step < total; i++) {
      const s = d.state(); d.focus();
      if (s.pour && s.holding === s.pour.source) { kind = null; await pourNow(async () => step()); kinds.push(`${s.pour.source}: ${kind}`); } else d.use();
      for (let j = 0; j < 900; j++) { step(); if (!d.state().busy) break; }
      run(.3);
    }
    k.fx.pour.start = start;
    const done = document.querySelectorAll('.kitchen__steps li.is-done').length === total;
    document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren();
    return { done, kinds: kinds.join(', ') };
  });
  const moka = await recipe(); await start('frenchpress'); const press = await recipe();
  check('10 what comes out is what is inside', moka.done && press.done && moka.kinds === 'Kettle: water, MokaPot: coffee' && press.kinds === 'Kettle: water, FrenchPress: coffee', { moka, press });
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === 13 && checks.length === 13, passed, total: 13 }, errors, log }, null, 1));
