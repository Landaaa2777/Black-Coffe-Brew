// Checks every vessel of the kitchen, whatever the recipe (turn 31):
//   1-6  each bottle (kettle, oat milk carton, milk, water carafe, two syrups) over every open
//        vessel, aimed with the right button: it fills, and not a drop lands outside
//   7    tipped over nothing, each one runs out of its own mouth: the nozzle of the syrups, the
//        neck of the carton, the rim of the bottles, the spout of the kettle. In every frame, at
//        the lowest quality, where the air fills up with drops first
//   8    in a stack of cups, the one on top is filled
//   9    what has its lid on says so, and fills once that is lifted off
//  10    the V60 on its server lets through all that is poured into it
//  11    a full glass is carried without losing a drop, poured into a cup, and tipped out
//  12    thrown full, a glass breaks and everything it held is on the floor (in a kitchen of its
//        own: landing on the milk carton another check left there, it rightly does not break)
//  13    a glass that is full runs over: what does not fit is on the counter
//  14    what was poured into a glass is still there in the next recipe
// The clock is driven by hand (60 steps a second), so no frame rate is reported.
// Usage: node vessels.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [out = '.', w = '1600', h = '900'] = process.argv.slice(2);
const open = [], launch = () => puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 380_000,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], checks = [], loads = [];
const check = (name, ok, seen) => { checks.push(!!ok); log.push(`${ok ? 'ok    ' : 'FAILED'} ${name}: ${JSON.stringify(seen)}`); };

async function kitchen() {
  const b = await launch();          // its own browser: a page behind another one never loads
  open.push(b);
  const p = await b.newPage(), t0 = Date.now();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
  loads.push(Math.round((Date.now() - t0) / 1000));
  await p.evaluate(async () => {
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
      for (const [id, t] of timers) if (t.at <= now) { timers.delete(id); t.f(...t.args); }
      const work = raf; raf = []; for (const f of work) f(now);
      k.scene.updateMatrixWorld(true);
    };
    window.run = (secs) => { for (let i = 0; i < secs * 60; i++) step(); };
    window.d = d; window.k = k; window.V3 = V;
    window.at = (name) => k.nodes[name].getWorldPosition(new V());
    window.ml = (name) => d.pouring().ml(name);
    window.wet = () => k.fx.shatter.puddles().reduce((s, q) => s + q.ml, 0);
    window.label = () => document.querySelector('[data-kitchen-target], .kitchen__target').textContent;
    // Stands in front of a vessel and looks into it.
    window.face = (name, dist = .7, up = .03) => {
      const a = at(name), x = a.x > 1.9 ? -1 : a.x < -1.9 ? 1 : 0, z = x ? 0 : a.z < -1.9 ? 1 : a.z > -.6 ? -1 : 1;
      k.camera.position.set(a.x + x * dist, 1.65, a.z + z * dist); d.aimAtPoint(a.x, a.y + up, a.z); run(.15);
      return label();
    };
    window.floor = (x = .9) => { k.camera.position.set(0, 1.65, -1.45); d.aimAtPoint(x, 0, -1.45); run(.2); };
    window.drop = () => { if (!d.state().holding) return; floor(1.4); d.setDown(); run(.5); if (d.state().holding) d.throwIt(0); run(.8); };
    // What a vessel holds, set from outside: to start each case from the same amount.
    window.hold = (name, amount) => { const q = d.pouring().source(name === 'V60_Dripper' ? 'V60_Server' : name); if (q && Math.abs(q.ml() - amount) > .05) q.take(q.ml() - amount); if (!q) d.pouring().vessels().find((r) => r.name === name)?.tank?.set(amount); };
    window.pour = (from, into, secs, up) => {
      if (d.state().holding !== from) { drop(); d.grab(from); run(.5); }
      const said = face(into, .7, up), held = ml(from), had = ml(into), dry = wet();
      d.tilt(true); run(secs); const seen = d.pouring().state().into; d.tilt(false); run(1.2);
      return { said, into: seen, gave: held - ml(from), got: ml(into) - had, lost: wet() - dry };
    };
    window.begin = async (key) => {
      if (document.querySelector('[data-kitchen]').classList.contains('is-playing')) { document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren(); }
      document.querySelector(`[data-method="${key}"]`).click();
      for (let i = 0; i < 2500 && !document.querySelectorAll('.kitchen__steps li').length; i++) { await real(20); step(); }
      run(.5);
    };
    await begin('espresso');
  });
  return { p, D: (f, ...a) => p.evaluate(f, ...a), shot: async (name) => { await p.evaluate(() => draw.call(k)); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 84 }); } };
}

const OPEN = ['Cup', 'Mug', 'WaterCarafe', 'V60_Dripper', 'Kitchen_LatteGlass_1', 'Kitchen_LatteGlass_2', 'Kitchen_ShotGlass_1', 'Kitchen_ShotGlass_2',
  'Kitchen_CappuccinoCup_1', 'Kitchen_CappuccinoCup_2', 'Kitchen_WarmerCup_2', 'Kitchen_WarmerCup_4', 'Kitchen_ShelfCup_1', 'Kitchen_MilkPitcher', 'Kitchen_Chemex',
  'Kit_Nel_Pot', 'Kit_Phin_Pot', 'Kit_Switch_Upper', 'Kit_Electric_Pot', 'Kit_Cowboy_Pot', 'Kit_Cowboy_Cup', 'Kit_Cold_Pot', 'Kit_Turkish_Pot', 'Kit_Turkish_Cup',
  'Kit_Percolator_Pot', 'Kit_Percolator_Cup', 'Kit_Napoletana_Pot', 'Kit_Siphon_Pot', 'Kit_Kyoto_Pot'];
// How far from the middle of the jet the mouth may be, and where the mouth is (mm, in the vessel's frame).
const MOUTH = { Kettle: null, Kitchen_OatMilkCarton: [0, 194, 26], MilkBottle: [-21, 200, 0], WaterCarafe: [-44, 216, 0], SyrupCaramel: [0, 232, 32], SyrupVanilla: [0, 232, 32] };

// 1-6
async function everywhere(sources, first) {
  const { p, D, shot } = await kitchen();
  for (const [i, from] of sources.entries()) {
    const wrong = {}; let n = 0, least = 1e9;
    for (const into of OPEN) {
      if (into === from) continue;
      const r = await D((from, into) => { if (ml(from) < 260) hold(from, 300); if (ml(into) > .1) hold(into, 0); return pour(from, into, 1.6, into === 'V60_Dripper' ? .06 : .03); }, from, into);
      n++; least = Math.min(least, r.got);
      if (into === 'Kit_Nel_Pot') await shot('nel-' + from);
      if (!(r.into === into && r.got > 1 && r.lost < .5 && Math.abs(r.gave - r.got) < .5)) wrong[into] = r;
    }
    check(`${first + i} ${from} fills every vessel`, !Object.keys(wrong).length && n >= 28, { vessels: n, least: +least.toFixed(1), wrong });
  }
  await p.close();
}

async function rest() {
  const { p, D, shot } = await kitchen();
  const mouths = {};
  await D(() => { window.tier = k.fx.quality; k.fx.setQuality('low'); });
  for (const [name, mouth] of Object.entries(MOUTH)) {
    mouths[name] = await D((name, mouth) => {
      drop(); hold(name, 300); d.grab(name); run(.6); floor(); const held = ml(name), dry = wet(); d.tilt(true); run(1.6);
      const spout = mouth ? new V3(...mouth).divideScalar(1e3) : k.nodes[name].worldToLocal(k.nodes.anc_pour_spout.getWorldPosition(new V3()));
      let off = 0;
      for (let f = 0; f < 60; f++) {
        step(); let first = null;
        k.scene.traverse((o) => { if (o.name.startsWith('Free pour') && o.visible) { const q = o.geometry.attributes.position.array; first = new V3(); for (let i = 0; i < 12; i++) first.add(new V3(q[i * 3], q[i * 3 + 1], q[i * 3 + 2])); first.divideScalar(12); } });
        off = first && off !== null ? Math.max(off, k.nodes[name].worldToLocal(first).distanceTo(spout) * 1e3) : null;
      }
      const r = { off: off === null ? null : +off.toFixed(1), gave: 0, floor: 0 };
      window.shown = name; d.tilt(false); run(2); r.gave = +(held - ml(name)).toFixed(1); r.floor = +(wet() - dry).toFixed(1); hold(name, 0); return r;
    }, name, mouth);
  }
  await shot('tipped');
  await D(() => { k.fx.setQuality(typeof tier === 'string' ? tier : 'high'); });     // not waited for: it waits for a frame, and the clock is ours
  check('7 each runs out of its own mouth', Object.values(mouths).every((m) => m.off !== null && m.off < 4 && m.gave > 10 && Math.abs(m.gave - m.floor) < 1), mouths);

  const stack = await D(() => { const r = pour('Kettle', 'Kitchen_WarmerCup_1', 1.5, .06); return { into: r.into, top: ml('Kitchen_WarmerCup_2'), below: ml('Kitchen_WarmerCup_1') }; });
  check('8 the cup on top of a stack', stack.into === 'Kitchen_WarmerCup_2' && stack.top > 5 && stack.below === 0, stack);

  const lids = await D(() => {
    const seen = {};
    for (const [vessel, tops] of [['FrenchPress', ['FrenchPress_Plunger']], ['MokaPot', ['MokaPot_Top', 'MokaPot_Funnel']]]) {
      drop(); d.grab('Kettle'); run(.5); hold('Kettle', 800); const shut = face(vessel, .7, .06);
      for (const top of tops) { drop(); d.grab(top); run(.5); drop(); }
      const r = pour('Kettle', vessel, 2, .03); seen[vessel] = { shut, into: r.into, got: r.got, lost: r.lost };
    }
    return seen;
  });
  check('9 covered, then open', Object.entries(lids).every(([n, r]) => /covered/.test(r.shut) && r.into === n && r.got > 10 && r.lost < .5), lids);

  const cone = await D(() => { hold('V60_Server', 0); const r = pour('Kettle', 'V60_Dripper', 3, .06); run(12); return { into: r.into, gave: r.gave, server: ml('V60_Server'), lost: r.lost }; });
  check('10 the V60 lets it through', cone.into === 'V60_Dripper' && cone.gave > 40 && Math.abs(cone.server - cone.gave) < .5 && cone.lost < .5, cone);

  const glass = await D(() => {
    const G = 'Kitchen_LatteGlass_1', c = k.camera.position; hold('Kitchen_OatMilkCarton', 500); pour('Kitchen_OatMilkCarton', G, 1.5); hold('Kitchen_OatMilkCarton', 0); drop(); d.grab(G); run(.6);
    const had = ml(G), dry = wet();
    for (let i = 0; i < 240; i++) { c.set(-.6 + i * .005, 1.65, -1.45); d.aimAtPoint(Math.sin(i / 9), .4 + Math.cos(i / 7), -2.9); step(); }
    const walked = { left: ml(G), wet: wet() - dry }, cup = pour(G, 'Mug', 1), left = ml(G);
    floor(); d.tilt(true); run(4); d.tilt(false); run(1.5);
    return { had, walked, cup, left, end: ml(G), wet: wet() - dry };
  });
  check('11 carried, poured on, tipped out', glass.had > 60 && glass.walked.left === glass.had && glass.walked.wet < .01 && glass.cup.into === 'Mug' && glass.cup.got > 10
    && glass.cup.lost < .5 && glass.end < 1 && Math.abs(glass.left - glass.end - glass.wet) < 1, glass);

  const over = await D(() => { const r = pour('Kettle', 'Kitchen_ShotGlass_1', 8); run(3); return { ...r, ml: ml('Kitchen_ShotGlass_1'), full: d.pouring().source('Kitchen_ShotGlass_1').col().volume?.(.041) * 1e6 }; });
  check('13 a full glass runs over', over.into === 'Kitchen_ShotGlass_1' && over.ml > 35 && over.ml < 50 && over.gave > over.got + 5 && over.lost > 5, over);

  const stays = await D(async () => { const G = 'Kitchen_CappuccinoCup_1'; hold('SyrupCaramel', 300); pour('SyrupCaramel', G, 2); drop(); const had = ml(G); await begin('pourover'); return { had, later: ml(G) }; });
  check('14 it stays in the next recipe', stays.had > 5 && stays.later === stays.had, stays);
  await p.close();
}

// 12, with nothing on the floor for the glass to land on
async function thrown() {
  const { p, D, shot } = await kitchen();
  const broken = await D(() => {
    const G = 'Kitchen_LatteGlass_2'; hold('MilkBottle', 400); pour('MilkBottle', G, 1.5); hold('MilkBottle', 0); drop(); const had = ml(G), dry = wet();
    d.grab(G); run(.6); floor(.6); d.throwIt(1); run(6);
    return { had, broken: d.phys().entry(G).broken, left: ml(G), wet: wet() - dry };
  });
  await shot('broken');
  check('12 broken with milk in it', broken.had > 40 && broken.broken && broken.left < .1 && Math.abs(broken.wet - broken.had) < 1, broken);
  await p.close();
}

try {
  // Three pages side by side: they share nothing.
  await Promise.all([everywhere(['Kettle', 'Kitchen_OatMilkCarton', 'MilkBottle'], 1), everywhere(['WaterCarafe', 'SyrupCaramel', 'SyrupVanilla'], 4), rest().then(thrown)]);
} catch (e) { errors.push(String(e.message).slice(0, 400)); } finally { await Promise.all(open.map((b) => b.close())); }
log.sort((x, y) => parseInt(x.slice(7), 10) - parseInt(y.slice(7), 10));
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === checks.length && checks.length === 14, passed, total: checks.length }, loads, errors, log }, null, 1));
