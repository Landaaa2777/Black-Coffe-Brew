// Plays the way a player does, with the keys and the mouse buttons only: WASD to walk, Q to go to
// the next tool, E to use it, 1 to 7 for the grind, the right button to pour. Every other test jumps
// straight to what it aims at, so none of them noticed when the player could no longer walk.
//   1. All fifteen methods from start to finish. The player has to be able to walk, has to arrive at
//      every tool, and never goes through a counter.
//   2. What a player can do to upset a recipe: leave half-way, take a piece away, knock it over,
//      empty it, Alt+Tab with a key held down, put a stool at their own feet, turn the grind dial.
// Runs on a hand-driven clock like methods.mjs, so it reports no frame rate.
// Usage: node walking.mjs <outDir> [w h] [methods | odd | names ...]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { keepMouse } from './keep-mouse.mjs';
import { installPour } from './hand-pour.mjs';

const [out = '.', w = '1600', h = '900', ...only] = process.argv.slice(2);
// All of it takes some five minutes: the methods and the rest go side by side, each in its own kitchen.
if (!only.length) {
  const half = (what) => new Promise((done) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), out, w, h, what], { env: process.env });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', () => { try { done(JSON.parse(text)); } catch { done({ end: { passed: 0, total: 1 }, errors: [`${what}: it did not end`], log: [] }); } });
  });
  const both = await Promise.all(['methods', 'odd'].map(half)), sum = (key) => both.reduce((n, r) => n + r.end[key], 0);
  const passed = sum('passed'), total = sum('total');
  console.log(JSON.stringify({ end: { ok: total > 0 && passed === total, passed, total }, errors: both.flatMap((r) => r.errors), log: both.flatMap((r) => r.log) }, null, 1));
  process.exit(0);
}
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  protocolTimeout: 390_000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, r) => { total++; if (r.ok) passed++; log.push(`${r.ok ? 'ok    ' : 'FAILED'} ${name}: ${r.say}`); };

try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  const methods = await p.evaluate(() => [...document.querySelectorAll('[data-method]')].map((el) => el.dataset.method));
  await installPour(p);
  await p.evaluate(() => {
    const root = document.querySelector('[data-kitchen]'), d = root.kitchenDebug, k = d.kitchen(), canvas = root.querySelector('canvas');
    const V = k.camera.position.constructor, eye = k.camera.position;
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window);
    window.draw = k.render; k.render = () => {};
    performance.now = () => now;
    window.real = (ms) => new Promise((r) => later(r, ms));
    window.requestAnimationFrame = (f) => { raf.push(f); return ++idx; };
    window.setTimeout = (f, ms, ...args) => { const id = ++idx; timers.set(id, { at: now + (ms || 0), f, args }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    const step = () => {
      now += 1000 / 30;
      for (const [id, t] of timers) if (t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
    const run = (secs) => { for (let i = 0; i < secs * 30; i++) step(); };
    const calm = () => { for (let i = 0; i < 1200 && d.state().busy; i++) step(); };
    const key = (type, code, o = {}) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...o }));
    const press = (code, o) => { key('keydown', code, o); key('keyup', code, o); };
    const right = (on) => (on ? canvas : document).dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { button: 2, bubbles: true, cancelable: true }));
    const label = () => document.querySelector('.kitchen__target').textContent;
    const hint = () => document.querySelector('[data-kitchen-hint]').textContent;
    const at = (name) => k.nodes[name].getWorldPosition(new V());
    const steps = () => document.querySelectorAll('.kitchen__steps li').length;
    // A new recipe, from the picker, as the player starts it.
    const begin = async (method) => {
      if (root.classList.contains('is-playing')) { document.querySelector('[data-kitchen-leave]').click(); step(); }
      document.querySelector('.kitchen__steps').replaceChildren();
      document.querySelector(`[data-method="${method}"]`).click();
      for (let i = 0; i < 2500 && !steps(); i++) { await real(20); step(); }
      run(.3);
      return steps();
    };
    // Straight to a step, by its name, without walking: for the checks that are about something else.
    // 'end' is after the last one; a number is the place of a step in the recipe.
    const upTo = async (to) => {
      const there = () => (to === 'end' ? d.state().step === steps() : typeof to === 'number' ? d.state().step >= to : d.state().id === to);
      for (let i = 0; i < 60 && !there() && d.state().step < steps(); i++) {
        const s = d.state(); d.focus();
        if (s.pour && s.holding === s.pour.source) await pourNow(async () => step()); else d.use();
        calm(); run(.2);
      }
      return there();
    };
    const useIt = () => { d.focus(); d.use(); };
    // Sets what is in hand down on the counter near a point.
    const putAt = (x, z, y = .92) => {
      const name = d.state().holding;
      for (const r of [0, .1, .2, .3]) for (let a = 0; a < 6.28; a += .785) {
        d.aimAtPoint(x + r * Math.cos(a), y, z + r * Math.sin(a));
        const spot = d.phys().placement(name, eye.clone(), k.camera.getWorldDirection(new V()), 2.3, null);
        if (!spot?.pos || Math.abs(spot.pos.y - y) > .06) continue;
        d.setDown(); run(1);
        return d.state().holding === null;
      }
      return false;
    };
    const spilled = () => Math.round(k.fx.shatter.puddles().reduce((ml, s) => ml + s.ml, 0));
    const upright = (name) => { k.nodes[name].updateWorldMatrix(true, false); return k.nodes[name].matrixWorld.elements[5] / Math.hypot(...k.nodes[name].matrixWorld.elements.slice(4, 7)); };
    const grams = (name) => k.fx.grind.coffeeKg(name) * 1000;
    Object.assign(window, { d, k, V, eye, step, run, calm, key, press, right, label, hint, at, steps, begin, upTo, useIt, putAt, spilled, upright, grams });
  });

  /* ---- 1. Every method, on foot -------------------------------------------- */
  for (const method of methods.filter((m) => only.includes('methods') || only.includes(m))) check(method, await p.evaluate(async (method) => {
    const amount = await begin(method), home = eye.clone(), last = eye.clone();
    let walked = 0, through = '';
    const go = (secs, until) => {
      for (let i = 0; i < secs * 30 && !until?.(); i++) {
        step();
        walked += last.distanceTo(eye); last.copy(eye);
        if (!through && !d.free(eye.x, eye.z)) through = `${eye.x.toFixed(2)}, ${eye.z.toFixed(2)}`;
      }
    };
    // Four keys, four directions: each one has to move the player somewhere.
    const moved = ['KeyW', 'KeyS', 'KeyA', 'KeyD'].map((code) => { const a = eye.clone(); key('keydown', code); go(.5); key('keyup', code); return a.distanceTo(eye); });
    if (Math.min(...moved) < .3) return { ok: false, say: `W S A D moved the player ${moved.map((m) => m.toFixed(2)).join(', ')} m` };
    const wanted = () => document.querySelector('.kitchen__target').classList.contains('is-wanted');
    let presses = 0;
    while (d.state().step < amount && ++presses < 60) {
      // Some steps do themselves (waits, lids, a scale to zero): the player stands and watches.
      const now0 = document.querySelector('li.is-now');
      if (now0?.hidden) {
        go(60, () => !now0.classList.contains('is-now'));
        if (now0.classList.contains('is-now')) return { ok: false, say: `"${now0.textContent}" did not do itself; ${hint()}` };
        go(.1); continue;
      }
      const before = d.state(), text = now0?.textContent || '';
      press('KeyQ'); go(.1); go(2.2, () => d.state().want === null);
      if (!wanted()) return { ok: false, say: `at "${text}" Q did not arrive at the ${before.want}; the label says "${label()}"` };
      if (before.pour && before.holding === before.pour.source) {
        right(true); go(40, () => d.state().step !== before.step || d.state().busy || d.state().pour.got >= before.pour.goal * .975);
        right(false); go(1.2);
      } else if (text.startsWith('Set the ') && text.includes(' · ')) press('Digit' + text.match(/to (\d)/)[1]);
      else press('KeyE');
      go(40, () => !d.state().busy); go(.1);
      const now = d.state();
      if (now.step === before.step && now.holding === before.holding && !(before.pour && now.pour?.got > before.pour.got)) return { ok: false, say: `stuck at "${text}"; ${hint()}` };
    }
    const done = document.querySelectorAll('.kitchen__steps li.is-done').length;
    const ok = done === amount && !through && walked > 1;
    return { ok, say: `${done}/${amount} steps, ${walked.toFixed(1)} m on foot${through ? `, through something solid at ${through}` : ''}${spilled() ? `, ${spilled()} ml spilled so far` : ''}` };
  }, method));

  /* ---- 2. What a player can do to upset it --------------------------------- */
  const odd = {
    // All the way round the island: both sides, the back, and the aisle beside the dining room.
    'round the island': async () => {
      await begin('espresso');
      const ends = [];
      for (const [x, z] of [[1.42, -1.3], [1.42, 1.5], [-1.42, 1.5], [-1.42, -1.3], [0, -1.3], [-1.42, -1.3], [-1.42, 1.5], [1.42, 1.5], [1.42, -1.3]]) {
        d.aimAtPoint(x, 1.65, z); key('keydown', 'KeyW');
        for (let i = 0; i < 200 && Math.hypot(eye.x - x, eye.z - z) > .08; i++) { d.aimAtPoint(x, 1.65, z); step(); }
        key('keyup', 'KeyW');
        ends.push(Math.hypot(eye.x - x, eye.z - z));
      }
      return { ok: Math.max(...ends) < .1, say: `stopped ${ends.map((e) => e.toFixed(2)).join(', ')} m short` };
    },
    // Nothing of the old recipe may finish a step of the new one.
    ...Object.fromEntries([['grinding into the cup', 'pourover', 'grind-cup'], ['grinding', 'espresso', 'grind'], ['brewing', 'espresso', 'brew'], ['steeping', 'frenchpress', 'steep'], ['the moka on the hob', 'moka', 'hob-on']]
      .map(([what, from, n]) => [`leaving while ${what}`, [from, n]])),
    'portafilter taken away before grinding': async () => {
      await begin('espresso'); await upTo('grind');
      d.grab('Portafilter'); run(1);
      const g = at('Grinder'), put = putAt(g.x + .3, g.z + .3); useIt(); calm(); run(.5);
      return { ok: put && grams('Portafilter') > 17, say: `${grams('Portafilter').toFixed(1)} g in the basket` };
    },
    'cup taken away before the shot': async () => {
      await begin('espresso'); await upTo('brew');
      const home = at('Cup'), dry = spilled(); d.grab('Cup'); run(1);
      const m = at('Espresso'), put = putAt(m.x - .7, m.z + .25); useIt(); calm(); run(.5);
      const off = at('Cup').distanceTo(home), fill = k.fx.liquid.getFill('Cup_Coffee');
      return { ok: put && off < .003 && fill > .8 && spilled() === dry, say: `${(off * 1000).toFixed(0)} mm from its place, ${Math.round(fill * 100)} % full, ${spilled() - dry} ml spilled` };
    },
    // The counter is clear between the mug and the moka pot, at x 1.3 to 1.7.
    'V60 cone lying on the counter': async () => {
      await begin('pourover'); await upTo('bloom');
      const n = k.nodes.V60_Dripper, dry = spilled();
      // Some ways up it rolls until it stands again: try until it stays on its side.
      const lay = () => {
        for (const turn of [0, 1, 2, 3, 4, 5]) {
          k.scene.attach(n); n.position.set(1.5, .985, -2.5); n.rotation.set(Math.PI / 2, 0, turn); d.phys().release('V60_Dripper'); run(2);
          if (at('V60_Dripper').y > .85 && upright('V60_Dripper') < .7) break;
        }
        return upright('V60_Dripper');
      };
      const a = lay(); useIt(); calm(); run(1);                       // picks up the kettle: the cone stands up again
      const b = upright('V60_Dripper');
      const c = lay(); d.focus(); run(.1); const said = label(); d.use(); calm(); run(.3);   // with the kettle in hand
      const e = upright('V60_Dripper');
      d.focus(); await pourNow(async () => step());
      const got = d.pouring().got('V60_Dripper');
      return { ok: a < .7 && b > .99 && c < .7 && /put it right/.test(said) && e > .99 && got > 45 && spilled() - dry < 3,
        say: `upright ${[a, b, c, e].map((v) => v.toFixed(2)).join(' → ')}, "${said}", ${Math.round(got)} g in the cone, ${spilled() - dry} ml spilled` };
    },
    'V60 cone taken off its server before the pour': async () => {
      await begin('pourover'); await upTo('pour');
      const free = putAt(1.4, -2.5); d.grab('V60_Dripper'); run(1);
      const put = free && d.state().holding === 'V60_Dripper' && putAt(1.65, -2.4); const over = await upTo('end');
      const gap = at('V60_Dripper').setY(0).distanceTo(at('V60_Server').setY(0)), fill = k.fx.liquid.getFill('Server_Coffee');
      return { ok: put && over && gap < .02 && fill > .3, say: `${(gap * 1000).toFixed(0)} mm apart, server ${Math.round(fill * 100)} % full` };
    },
    'grounds tipped out of the dosing cup': async () => {
      await begin('pourover'); await upTo('grounds');
      d.grab('DosingCup'); run(1); d.aimAtPoint(eye.x, 0, eye.z - .6); d.tilt(true); run(8); d.tilt(false); run(1);
      const left = grams('DosingCup'); await upTo('bloom'); run(1);
      return { ok: left < 5 && grams('V60_Dripper') > 12, say: `${left.toFixed(1)} g left in the cup, ${grams('V60_Dripper').toFixed(1)} g in the filter` };
    },
    'portafilter taken with Shift+E': async () => {
      await begin('espresso'); d.focus(); step();
      press('KeyE', { shiftKey: true }); run(1);
      const held = d.state().holding; press('KeyQ'); run(2);
      const said = label(); press('KeyE'); calm();
      return { ok: held === 'Portafilter' && /under the grinder/.test(said) && d.state().step === 1, say: `"${said}", step ${d.state().step}` };
    },
    'moka pot taken off the hob with Shift+E': async () => {
      await begin('moka');
      const ring = () => { let e = 0; k.nodes.Hob.traverse((o) => { for (const m of [o.material].flat()) if (o.visible && m?.emissive) e = Math.max(e, (m.emissive.r + m.emissive.g) * m.emissiveIntensity); }); return e; };
      const lid = () => Math.abs(k.nodes.MokaPot_Lid.rotation.z), cold = [ring(), lid()];
      await upTo('moka-serve'); run(1);
      const lit = lid(); d.aimAt('MokaPot_Top'); step();
      press('KeyE', { shiftKey: true }); run(3);
      const held = d.state().holding, open = lid(), over = await upTo('end'); run(2);
      return { ok: lit > 1 && held === 'MokaPot' && open < .05 && Math.abs(ring() - cold[0]) < .05 && over,
        say: `in hand: ${held}; lid ${lit.toFixed(2)} → ${open.toFixed(2)} rad; ring ${cold[0].toFixed(2)} → ${ring().toFixed(2)}; step ${d.state().step}` };
    },
    'brewer carried to the island': async () => {
      await begin('electric'); await upTo(1);
      const n = k.nodes.Kit_Electric_Pot; k.scene.attach(n); n.position.set(.46, .95, -.3); n.rotation.set(0, 0, 0); d.phys().release('Kit_Electric_Pot'); run(2);
      press('KeyQ'); run(2); const said = label(), over = await upTo('end');
      return { ok: /grounds/.test(said) && over, say: `Q shows "${said}", step ${d.state().step}` };
    },
    'leaving with the plunger of a broken press in hand': async () => {
      await begin('frenchpress'); d.grab('FrenchPress_Plunger'); run(1);
      const held = d.state().holding; d.phys().breakIt('FrenchPress'); run(.5);
      const alone = d.phys().entry('FrenchPress').broken;
      await begin('espresso'); run(2); const whole = () => k.nodes.FrenchPress_Plunger.parent === k.nodes.FrenchPress && !d.phys().entry('FrenchPress').broken, there = whole();
      await begin('frenchpress'); const back = whole();
      return { ok: held === 'FrenchPress_Plunger' && alone && there && back, say: `the press was ${alone ? 'broken' : 'whole'}; ${there && back ? 'whole, with its plunger on,' : 'not mended'} in the next modes` };
    },
    'another tab while grinding': async () => {
      await begin('espresso'); await upTo('grind'); useIt(); run(1); key('keydown', 'KeyS'); run(.2);
      const a = eye.clone(), tab = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); };
      tab(true); run(.1); const on = a.distanceTo(eye), busy = d.state().busy && d.state().id === 'grind'; tab(false); delete document.hidden; calm(); run(.1);
      return { ok: on < .01 && busy && d.state().id === 'pf-machine', say: `${on.toFixed(2)} m more; it goes on to step ${d.state().step}` };
    },
    'Alt+Tab while walking': async () => {
      await begin('espresso'); d.aimAtPoint(eye.x + 1, 1.65, eye.z); key('keydown', 'KeyW'); run(.2);
      const a = eye.clone(); window.dispatchEvent(new Event('blur')); run(.5);
      const on = a.distanceTo(eye); key('keydown', 'KeyW'); run(.2); const again = a.distanceTo(eye); key('keyup', 'KeyW');
      return { ok: on < .01 && again > .2, say: `${on.toFixed(2)} m more; walks again: ${again.toFixed(2)} m` };
    },
    'Alt+Tab while pouring': async () => {
      await begin('espresso'); d.grab('Kettle'); run(1); d.aimAtPoint(eye.x, 0, eye.z - .6); right(true); run(1);
      const a = d.pouring().state().left; window.dispatchEvent(new Event('blur')); run(.6);
      const b = d.pouring().state().left; run(2); const c = d.pouring().state().left; right(false);
      return { ok: a < 1000 && b - c < 1, say: `${Math.round(a)} ml at that moment, then ${Math.round(b)}, ${Math.round(c)}` };
    },
    ...Object.fromEntries([35, 45, 55].map((cm) => [`bar stool set down ${cm} cm away`, cm / 100])),
    'grind dial turned while grinding': async () => {
      await begin('espresso'); await upTo('grind'); useIt(); run(1);
      const sel = document.querySelector('.kitchen__dial select'), busy = d.state().busy;
      press('Digit7'); const keyed = sel.value; sel.value = '6'; sel.dispatchEvent(new Event('change')); const chosen = sel.value, off = sel.disabled;
      calm(); run(.2); await upTo('pf-machine');
      return { ok: busy && keyed === '2' && chosen === '2' && off, say: `it shows ${keyed}, ${chosen}; the list is ${off ? 'off' : 'on'}` };
    },
    'empty kettle over the V60': async () => {
      await begin('pourover'); await upTo('bloom'); useIt(); calm(); run(1);
      d.aimAtPoint(eye.x, 0, eye.z - .6); right(true); run(25); right(false); run(1);
      d.focus(); run(.1); const said = label(); d.use(); calm(); run(.2); d.focus(); d.use(); calm(); run(1);
      const left = d.pouring().state().left;
      return { ok: /empty/.test(said) && left === 1000, say: `"${said}"; picked up again: ${Math.round(left)} ml` };
    },
  };
  const leaving = async ([from, n]) => {
    await begin(from); const there = await upTo(n); useIt(); run(1.5);
    const busy = d.state().busy, next = from === 'espresso' ? 'pourover' : 'espresso';
    await begin(next); run(1); const said = hint(); run(9);
    return { ok: there && busy && d.state().step === 0 && !d.state().busy && !said, say: `the new recipe is at step ${d.state().step}${said ? `, and says "${said}"` : ''}` };
  };
  const stool = async (off) => {
    await begin('espresso'); eye.set(0, 1.65, -1.4); d.grab('Kitchen_BarStool_1'); run(1);
    d.aimAtPoint(off, 0, -1.4); d.setDown(); run(1.5);
    const a = eye.clone(), away = at('Kitchen_BarStool_1').setY(1.65).distanceTo(a), moves = ['KeyW', 'KeyS', 'KeyA', 'KeyD'].map((code) => {
      eye.copy(a); key('keydown', code); run(.6); key('keyup', code); return eye.distanceTo(a);
    });
    const deeper = (() => { eye.copy(a); const s = at('Kitchen_BarStool_1'); d.aimAtPoint(s.x, 1.65, s.z); key('keydown', 'KeyW'); run(.6); key('keyup', 'KeyW'); return eye.distanceTo(a); })();
    return { ok: d.state().holding === null && Math.max(...moves) > .5 && deeper < .05, say: `${away.toFixed(2)} m from it: walks ${Math.max(...moves).toFixed(2)} m away, ${deeper.toFixed(2)} m into it` };
  };
  for (const [name, what] of Object.entries(odd)) {
    if (!only.includes('odd') && !only.some((o) => name.includes(o))) continue;
    const f = typeof what === 'function' ? what : typeof what === 'number' ? stool : leaving;
    try { check(name, await p.evaluate(f, typeof what === 'function' ? undefined : what)); } catch (e) { check(name, { ok: false, say: String(e?.message || e).split('\n')[0] }); }
  }
  await p.evaluate(async () => { await begin('pourover'); await upTo('bloom'); eye.set(1.42, 1.65, 0.3); d.aimAtPoint(0, 1, -2.4); run(.1); draw.call(k); });
  await p.screenshot({ path: `${out}/walking.jpg`, quality: 80 });
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
console.log(JSON.stringify({ end: { ok: total > 0 && passed === total, passed, total }, errors, log }, null, 1));
