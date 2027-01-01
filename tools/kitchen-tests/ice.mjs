// Checks the glass of the dispenser, its ice, and what runs over the rim of a full vessel (turn 41):
//   1 the glass is a loose piece: it is picked up from the bay, put on the island and comes back with a restart
//   2 the tap does not stop for a full glass: it never holds more than it can, and the rest runs down
//     its outside onto the tray; no water is lost on the way
//   3 with no glass under the nozzle, water and ice land on the tray
//   4 ice floats: cubes in water stand half out of it, and they raise it
//   5 too much ice does not fit: it slides over the rim
//   6 a glass with ice in it is carried without losing any, wherever the player looks
//   7 tipped, the ice slides out with the water
//   8 ice that falls to the floor breaks, and all of it is still there in its pieces
//   9 from a hand's height onto the counter it does not break
//  10 poured into another glass, the ice goes in too, and stays when the first one leaves
//  11 the glass breaks full: the ice goes on by itself, the water is on the floor
//  12 loose ice melts, and leaves its water where it lies
//  13 every open vessel runs over down its outside: nothing is lost, and nothing stays in the air
//  14 heaps of 32 cubes on the floor come to rest and do not tremble, nor while they melt: as drawn,
//     none sinks into the floor or jumps, and nearly all of the time nothing moves
//  15 ice in a glass that stands still lies still too, dry and in water
// The clock is driven by hand (60 steps a second), so no frame rate is reported.
// Usage: node ice.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2);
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
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.fire()?.stats().cells > 1000 && !document.querySelector('[data-kitchen-status]').textContent, { timeout: 90000 });
  const D = (f, ...a) => p.evaluate(f, ...a);
  const shot = async (name) => { await D(() => { for (let i = 0; i < 12; i++) { k.composer.passes.forEach((q) => { if (q.exposure) q.dt = .1; }); draw.call(k); } }); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 }); };
  await D(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen();
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window);
    window.draw = k.render; k.render = () => {};
    window.real = (ms) => new Promise((r) => later(r, ms));
    performance.now = () => now;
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
    const V = k.camera.position.constructor, cold = k.fx.cooler, ice = cold.ice;
    Object.assign(window, { d, k, cold, ice, V });
    window.at = (name) => k.nodes[name].getWorldPosition(new V());
    window.hint = () => document.querySelector('[data-kitchen-hint]')?.textContent ?? '';
    window.stand = (x, z) => k.camera.position.set(x, 1.62, z);
    window.press = (name, times = 1, gap = 1.8) => { stand(1.05, -1.25); for (let i = 0; i < times; i++) { d.aimAt(name); d.use(); run(gap); } };
    // ml of water on the outside of vessels and lying on every surface.
    window.wet = () => k.fx.shatter.puddles().reduce((s, q) => s + q.ml, 0);
    window.spilt = () => wet() + k.fx.shatter.films.total() + k.fx.shatter.aloft();
    window.all = () => wet() + d.pouring().total() + k.fx.shatter.aloft();
    window.where = () => { const by = {}; for (const c of ice.list()) by[c.in ?? 'loose'] = (by[c.in ?? 'loose'] ?? 0) + 1; return by; };
    // Sets down what is in hand on a free spot of a surface near (x, z).
    window.putAt = (x, y, z) => {
      const name = d.state().holding; stand(x, z + .75);
      for (const r of [0, .1, .2, .3]) for (let a = 0; a < 6.28; a += .785) {
        d.aimAtPoint(x + r * Math.cos(a), y, z + r * Math.sin(a));
        const q = d.phys().placement(name, k.camera.getWorldPosition(new V()), k.camera.getWorldDirection(new V()), 2.3, null);
        if (q?.pos && Math.abs(q.pos.y - y) < .06) { d.setDown(); run(1.2); return !d.state().holding; }
        if (!r) break;
      }
      return false;
    };
    window.look = (x, y, z, to) => { const c = k.camera; c.position.set(x, y, z); c.lookAt(...to); c.updateMatrixWorld(true); };
    // Follows the cubes as they are drawn for some seconds: how many times one moved between two frames
    // (more than .05 mm or .1 degrees), how many times it jumped (3 mm), the lowest centre and the mean way (mm).
    window.follow = (secs) => {
      const mesh = k.scene.getObjectByName('Ice cubes'), m = new k.camera.matrix.constructor(), Q = k.camera.quaternion.constructor;
      const seen = () => Array.from({ length: mesh.count }, (_, i) => { const p = new V(), q = new Q(); mesh.getMatrixAt(i, m); m.decompose(p, q, new V()); return { p, q }; });
      const out = { moved: 0, jumps: 0, lowest: 1e9, mean: 0 }, frames = secs * 60; let prev = seen();
      for (let i = 0; i < frames; i++) {
        step(); const now = seen();
        for (const c of now) {
          const o = prev.reduce((a, b) => (b.p.distanceToSquared(c.p) < a.p.distanceToSquared(c.p) ? b : a)), s = Math.sign(o.q.dot(c.q)) || 1;
          const mm = 1000 * o.p.distanceTo(c.p), deg = 114.6 * Math.hypot(o.q.x - s * c.q.x, o.q.y - s * c.q.y, o.q.z - s * c.q.z, o.q.w - s * c.q.w);
          if (mm > .05 || deg > .1) out.moved++; if (mm > 3) out.jumps++;
          out.mean += mm / now.length / frames; out.lowest = Math.min(out.lowest, 1000 * c.p.y);
        }
        prev = now;
      }
      for (const key in out) out[key] = +out[key].toFixed(4);
      return out;
    };
    // Whole pieces, the glass in its bay and no ice anywhere.
    window.again = () => { run(1); ice.clear(); document.querySelector('[data-kitchen-restart]').click(); run(2.5); };
    document.querySelector('[data-free]').click();
    for (let i = 0; i < 2500 && !document.querySelector('[data-kitchen]').classList.contains('is-playing'); i++) { await real(20); step(); }
    run(.5);
  });

  // A bare place on the island, where the glass can stand and be tipped.
  await D(() => { const xs = [.3, 0, -.2, .15, .45, .6, -.4, .75, -.6]; window.BARE = [xs.find((x) => { stand(x, .45); d.aimAtPoint(x, .92, -.28); const q = d.phys().placement('Kitchen_Chemex', k.camera.getWorldPosition(new V()), k.camera.getWorldDirection(new V()), 2.3, null); return q?.pos && Math.abs(q.pos.y - .92) < .01; }) ?? .3, -.28]; });
  const lifted = await D(() => { const home = at('IceGlass').toArray(); stand(1.05, -1.25); d.aimAt('IceGlass'); d.use(); run(.8); const held = d.state().holding, put = putAt(.3, .92, -.4), there = at('IceGlass').toArray(); again(); return { held, put, there: there.map((v) => +v.toFixed(2)), back: at('IceGlass').distanceTo(new V(...home)) }; });
  check('the glass is picked up, put on the island, and a restart brings it back', lifted.held === 'IceGlass' && lifted.put && Math.abs(lifted.there[1] - .92) < .01 && lifted.back < .004, lifted);

  const over = await D(() => { const before = spilt(); press('ColdWater', 4, 1.7); const s = cold.stats(), wall = k.fx.shatter.films.total(); run(5); return { asked: 860, inside: s.ml, level: s.level, wall, outside: spilt() - before, floor: k.fx.shatter.puddles().at(-1).ml }; });
  await D(() => { press('ColdWater', 1, .9); look(1.2, 1.33, -1.15, [1.86, 1.05, -1.272]); }); await shot('over');
  check('the tap goes on and the glass runs over, and no water is lost', over.level < .1262 && over.inside > 440 && over.wall > 5 && Math.abs(over.inside + over.outside - over.asked) < 26, over);

  const bare = await D(() => { again(); stand(1.05, -1.25); d.aimAt('IceGlass'); d.use(); run(.8); const put = putAt(.3, .92, -.4), before = spilt(); press('ColdWater', 1, 4); const water = spilt() - before; press('CubedIce', 1, 2.6); return { put, bare: BARE, water, ice: where(), broken: ice.stats().pieces, high: ice.list().map((c) => c.at.map((v) => +v.toFixed(2))), glass: cold.stats().ml }; });
  check('with no glass there, water and ice land on the tray', bare.put && Math.abs(bare.water - 215) < 10 && bare.ice.loose + bare.broken / 7 === 5 && bare.high.length >= 3 && bare.high.every(([, y]) => y > .94 && y < 1.0) && !bare.glass, bare);

  const floats = await D(() => { again(); cold.unit.add(260, 'water'); run(.2); const low = cold.stats().level; press('CubedIce', 1, 3.5); const s = cold.stats(); return { low, level: s.level, ml: s.ml, under: s.heights.map((y) => +(s.level - y).toFixed(4)) }; });
  check('ice floats and raises the water', floats.under.length === 5 && floats.level - floats.low > .012 && floats.under.some((v) => Math.abs(v) < .012), floats);

  const heap = await D(() => { press('CubedIce', 5, 2); run(1); const s = where(), y = cold.stats().heights; return { ...s, top: Math.max(...y) }; });
  await D(() => look(1.2, 1.33, -1.15, [1.86, 1.05, -1.272])); await shot('heap');
  check('too much ice slides over the rim', heap.loose >= 2 && heap.IceGlass >= 14 && heap.top < .165, heap);

  const carried = await D(() => { again(); cold.unit.add(230, 'water'); for (let i = 0; i < 6; i++) { cold.unit.drop(); run(.25); } run(1); stand(1.05, -1.25); d.aimAt('IceGlass'); d.use(); run(.8);
    const a = { ...where(), ml: cold.stats().ml }, before = spilt(); for (let i = 0; i < 90; i++) { stand(1.05 - .012 * i, -1.25 + .3 * Math.sin(i * .2)); d.aimAtPoint(-1 + .03 * i, [0, 2.4, 1][i % 3], -.3); run(.1); } return { a, b: { ...where(), ml: cold.stats().ml }, lost: spilt() - before }; });
  check('carried about, it loses neither water nor ice', carried.a.IceGlass === 6 && carried.b.IceGlass === 6 && !carried.b.loose && carried.lost < .5, carried);

  const tipped = await D(() => { stand(1.0, 0.1); k.camera.position.set(1.0, 1.62, -.7); d.aimAtPoint(1.25, 0, 0.1); run(.5); const g0 = ice.stats().grams, before = spilt(); d.tilt(true); run(1.1); window.mid = where(); run(3); d.tilt(false); run(2); const s = ice.stats(); return { mid, end: where(), ml: cold.stats().ml, pieces: s.pieces, grams: [g0, s.grams], water: spilt() - before }; });
  check('tipped, the ice slides out with the water', !tipped.end.IceGlass && tipped.ml < 3 && tipped.water > 200, tipped);
  check('on the floor it breaks, and all of it is there', tipped.pieces >= 14 && Math.abs(tipped.grams[0] - tipped.grams[1]) < 4, tipped);
  await D(() => { const q = ice.pieces(), c = q[q.length >> 1].at; k.camera.position.set(c[0] - .45, .7, c[2] - .35); d.aimAtPoint(...c); }); await shot('pieces');

  const gentle = await D(() => { again(); const n = ice.stats().pieces, was = new Set(ice.list().map((c) => c.mass)); cold.unit.drop(); cold.unit.drop(); run(.6); d.grab('IceGlass'); run(.8); stand(BARE[0], .45); d.aimAtPoint(BARE[0], .92, -.28); run(.4); d.tilt(true); run(3.5); d.tilt(false); run(1); const on = ice.list().filter((c) => !c.in && Math.abs(c.at[1] - .933) < .03 && c.at[0] < 1); return { more: ice.stats().pieces - n, on: on.length, all: where() }; });
  check('on the counter it does not break', gentle.on === 2 && gentle.more <= 0, gentle);

  const other = await D(() => { again(); d.grab('Kitchen_LatteGlass_1'); run(.8); const set = putAt(...[BARE[0], .92, BARE[1]]), g = at('Kitchen_LatteGlass_1'); cold.unit.add(110, 'water'); for (let i = 0; i < 5; i++) { cold.unit.drop(); run(.25); } run(1); d.grab('IceGlass'); run(.8); stand(g.x, .45); d.aimAt('Kitchen_LatteGlass_1'); run(.3); d.tilt(true); run(4); d.tilt(false); run(.8);
    const got = d.pouring().vessels().find((r) => r.name === 'Kitchen_LatteGlass_1'), a = where(), ml = got.ml(); document.querySelector('[data-kitchen-restart]').click(); run(2.5); return { set, a, ml, later: where() }; });
  check('poured into another glass, the ice goes in and stays', other.set && other.a.Kitchen_LatteGlass_1 >= 3 && other.ml > 95 && other.later.Kitchen_LatteGlass_1 === other.a.Kitchen_LatteGlass_1, other);

  const broken = await D(() => { again(); cold.unit.add(200, 'water'); for (let i = 0; i < 5; i++) { cold.unit.drop(); run(.25); } run(1); d.grab('IceGlass'); run(.8); k.camera.position.set(1.0, 1.62, -.7); d.aimAtPoint(1.3, 0, 0.1); const g0 = ice.stats().grams, before = spilt(); const held = d.state().holding; d.throwIt(.4); run(2.5); return { held, at: at('IceGlass').toArray().map((v) => +v.toFixed(2)), breaks: d.phys().stats().breaks.length, inside: where().IceGlass ?? 0, grams: [g0, ice.stats().grams], water: spilt() - before, hidden: !k.nodes.IceGlass.visible }; });
  check('it breaks full: the ice goes on by itself', broken.breaks > 0 && broken.hidden && !broken.inside && Math.abs(broken.grams[0] - broken.grams[1]) < 5 && broken.water > 185, broken);

  const thaw = await D(() => { const g0 = ice.stats().grams, before = spilt(); run(60); return { less: g0 - ice.stats().grams, water: spilt() - before, left: ice.stats().grams }; });
  check('loose ice melts and leaves its water', thaw.less > 8 && Math.abs(thaw.water - thaw.less) < 4 + .1 * thaw.less && thaw.left > 0, thaw);

  const every = await D(() => { again(); const bad = [], seen = []; for (const r of d.pouring().vessels()) { if (r.open && !r.open()) continue; r.add(5000, 'water'); run(.5); const before = all(), ml = 60 + r.radius ** 2 * 9e4; d.pouring().overflow(r, ml, cold.unit.mix); let most = 0; for (let i = 0; i < 24; i++) { run(.05); most = Math.max(most, k.fx.shatter.films.list().find((q) => q.name === r.name)?.wall ?? 0); } run(2.6); const q = k.fx.shatter.films.list().find((q) => q.name === r.name), lost = ml - (all() - before); seen.push([r.name, +ml.toFixed(0), +lost.toFixed(1), +most.toFixed(1), q && +q.gap.toFixed(4)]); if (Math.abs(lost) > 4 + .02 * ml || most < .4) bad.push(seen.at(-1)); } return { tried: seen.length, bad }; });
  check('every vessel runs over down its outside, and nothing is lost', every.tried > 30 && !every.bad.length, every);

  const quiet = await D(() => { const out = []; for (let n = 0; n < 2; n++) { again(); stand(1.2, 0.8); for (let i = 0; i < 32; i++) { const a = Math.random() * 6.283, r = .07 * Math.sqrt(Math.random()); ice.fall(new V(1 + r * Math.cos(a), .05 + .012 * i, .1 + r * Math.sin(a))); } run(3); out.push({ cubes: where().loose, ...follow(16) }); } const l = ice.list().map((c) => c.at), mid = l.reduce((s, q) => s.add(new V(...q)), new V()).divideScalar(l.length); look(mid.x - .15, .42, mid.z + .4, mid.toArray()); return out; });
  await shot('quiet');
  check('a heap on the floor comes to rest and does not tremble', quiet.every((q) => q.cubes === 32 && q.lowest > 9 && q.jumps <= 6 && q.moved < 32 * 960 * .03), quiet);

  const glass = await D(() => { const out = []; for (const ml of [0, 120]) { again(); if (ml) cold.unit.add(ml, 'water'); for (let i = 0; i < 12; i++) { cold.unit.drop(); run(.3); } run(1.5); out.push({ ml, cubes: where().IceGlass, ...follow(8) }); } return out; });
  check('ice in a glass that stands still lies still', glass.every((q) => q.cubes >= 9 && !q.jumps && q.mean < .05), glass);
} catch (e) { errors.push(`THREW ${e.message}`); }
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === checks.length && passed > 0, passed, total: checks.length }, errors, log }, null, 1));
await b.close();
