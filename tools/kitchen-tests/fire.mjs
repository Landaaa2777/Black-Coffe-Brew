// Checks the fire (turn 32) and the marks it leaves (turn 39). A flame blackens whatever it touches.
// Then wood catches fire, glass breaks, and paper is alight at once; metal, china and stone stay black.
//   1 the siphon's lamp has a flame, and the wind leans it; without wind it stands up again
//   2 the siphon can be picked up while its lamp is lit, and thrown: the lamp breaks, the alcohol
//     burns on the floor and chars it. It burns while it spills: the drops are alight in the air and
//     the flame runs over the puddle as it spreads
//   3 the torch: a flame only while the button is held; it sets wood alight
//   4 the torch on metal: it goes black, stays black and does not burn. On stone: nothing burns
//   5 glass goes black and then breaks, and its pieces keep the soot; china only goes black
//   6 fire spreads over the wood, more with the wind than against it, burns out and leaves charcoal
//   7 water puts it out, and the wet wood does not catch again at once
//   8 what is burnt stays burnt when the recipe changes
//   9 knocked over, the lit lamp runs out burning, drips burning over the edge of the island and
//     lights a second puddle on the floor; water puts both out
//  10 broken unlit, the alcohol only makes a puddle, until the torch lights it
//  11 the window changes size with a flame in view (Esc leaves full screen): nothing goes black
//  12 the torch lights every wooden surface from where a player stands, within three seconds, and the
//     fire goes on growing by itself
//  13 the torch marks what the crosshair points at, whatever it is made of, once it has been held
//     there for a second; going by, or a short touch, leaves nothing
//  14 paper is alight at once and burns away; it is back when the mode restarts
//  15 pick up the extinguisher, miss, spray a fire, release, empty it, put it down and restart
//  16 water poured by hand onto a burning loose board cools it and costs water
// The clock is driven by hand, so no frame rate is reported.
// Usage: node fire.mjs <outDir> [w h] [part ...]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [out = '.', w = '1600', h = '900', ...parts] = process.argv.slice(2), TOTAL = 16;
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 300000,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [], checks = [];
const check = (name, ok, seen) => { checks.push(!!ok); log.push(`${ok ? 'ok    ' : 'FAILED'} ${name}: ${JSON.stringify(seen)}`); };
const on = (n) => !parts.length || parts.includes(String(n));
async function kitchen() {
  const b = await launch();          // its own browser: a page behind another one never loads
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /kitchen\/fire/.test(m.text())) errors.push(m.text()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), F = d.fire(), V = k.camera.position.constructor;
    let now = performance.now(), idx = 0, raf = [];
    const timers = new Map(), later = window.setTimeout.bind(window), draw = k.render;
    k.render = () => {};
    performance.now = () => now;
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
    const until = (test, secs) => { for (let i = 0; i < secs * 60; i++) { if (test()) return +(i / 60).toFixed(1); step(); } return null; };
    const start = async (key) => {
      document.querySelector(`[data-method="${key}"]`).click();
      // The kitchen may still be loading, slowly if other tests are running: without a game nothing burns.
      for (let i = 0; i < 2500 && !document.querySelectorAll('.kitchen__steps li').length; i++) { await new Promise((r) => later(r, 20)); step(); }
      if (!document.querySelectorAll('.kitchen__steps li').length) throw new Error('the game did not start');
      run(.5);
    };
    const free = async () => { document.querySelector('[data-free]').click(); for (let i = 0; i < 2500 && !document.querySelector('[data-kitchen]').classList.contains('is-playing'); i++) { await new Promise((r) => later(r, 20)); step(); } if (!document.querySelector('[data-kitchen]').classList.contains('is-playing')) throw new Error('the game did not start'); run(1); };
    const leave = () => { document.querySelector('[data-kitchen-leave]').click(); step(); document.querySelector('.kitchen__steps').replaceChildren(); };
    const at = (n) => k.nodes[n].getWorldPosition(new V());
    // A player's eyes are always 1.65 m up: the game takes them back there from anywhere else, and
    // what was aimed at would no longer be in the middle.
    const EYE = 1.65, eye = (x, y, z, tx, ty, tz) => { k.camera.position.set(x, EYE, z); d.aimAtPoint(tx, ty, tz); };
    // Stands where nothing is between the player and a thing, and looks at it.
    const view = (name) => {
      const c = F.burn.grid(name).at.clone(); F.burn.locate(); c.copy(F.burn.grid(name).at);
      for (const r of [.7, .55, .9, 1.05, .4]) for (let a = 0; a < 6.28; a += .39) {
        const from = new V(c.x + r * Math.cos(a), EYE, c.z + r * Math.sin(a)), way = c.clone().sub(from);
        if (Math.abs(from.x) > 2.3 || from.z < -2.7 || from.z > 1.8 || !d.free(from.x, from.z)) continue;
        const hit = F.sight(from, way.clone().normalize(), 2);
        if (hit?.entry?.name === name) { eye(from.x, from.y, from.z, c.x, c.y, c.z); return true; }
      }
      return false;
    };
    const torch = () => { if (d.state().holding === 'Torch') return; const c = at('Torch'); eye(c.x + .5, 1.6, c.z + .4, c.x, c.y, c.z); d.grab('Torch'); run(1); };
    // Water on all that burns, a drop of `ml` a frame.
    // What there is of alcohol in the air: how many drops, and how many of them burn.
    const drops = () => { const all = k.fx.shatter.drops.filter((q) => q.mix.alcohol > .5); return [all.length, all.filter((q) => q.lit).length]; };
    const water = (ml) => { let used = 0; const t = until(() => {
      const all = F.burn.grids.flatMap((g) => g.hot.filter((s) => g.state[s] === 1).map((s) => [g, s])); if (!all.length) return true;
      const [g, s] = all[Math.floor(Math.random() * all.length)]; F.wet(F.burn.world(g, s, new V()), ml * 1e-6); used += ml; return false; }, 40); return [t, used]; };
    Object.assign(window, { water, drops, d, k, F, V, ROOM: F.burn.grids.find((g) => !g.node), step, run, until, start, free, leave, at, eye, view, torch, draw });
    F.wind.fix(0, 0, 0);
  });
  const D = (f, ...a) => p.evaluate(f, ...a);
  // Drawn twice: the flames use the depth of the frame before.
  const shot = async (name) => { await D(() => { draw.call(k); draw.call(k); }); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 }); };
  const size = async (width, height) => { await p.setViewport({ width, height }); await new Promise((r) => setTimeout(r, 250)); };
  return { D, shot, size, end: () => b.close() };
}

// Two kitchens side by side: the siphon and the torch, and the fires that take their time.
async function siphon() {
  const { D, shot, end } = await kitchen();
  try {
  await D(() => start('siphon'));
  if (on(1)) {
    const r = await D(() => {
      k.fx.lab.lamp().flame.visible = true;
      const c = at('Kit_Siphon_Lamp'); eye(c.x + .55, 1.1, c.z + .15, c.x, c.y + .06, c.z);
      run(1.5); const still = F.stats().lamp;
      F.wind.fix(.5, 0, 0); run(1.5); const blown = F.stats().lamp;
      return { still: still.lean, tall: still.tall, blown: blown.lean };
    });
    await shot('1-lamp-wind');
    r.back = await D(() => { F.wind.fix(0, 0, 0); run(1.5); return F.stats().lamp.lean; });
    const size = (l) => Math.hypot(...l);
    check('1 the wind leans the flame of the lamp', size(r.still) < .12 && r.tall > .04 && r.blown[0] > .4 && size(r.back) < .12, r);
  }
  if (on(3)) {
    const r = await D(() => {
      torch(); view('Kitchen_CuttingBoard'); run(.6);
      const off = F.jet().power, before = F.state('Kitchen_CuttingBoard').burning;
      d.tilt(true); const lit = until(() => F.state('Kitchen_CuttingBoard').burning > 3, 15); run(1.5);
      return { off, before, lit, jet: F.jet().power, entry: F.jet().entry, burning: F.state('Kitchen_CuttingBoard').burning };
    });
    await shot('3-torch-wood');
    r.after = await D(() => { d.tilt(false); run(.5); return [F.firing, F.jet().power]; });
    check('3 the torch burns only while held, and lights wood', r.off < .01 && !r.before && r.lit > .4 && r.lit < 12 && r.jet > .9 && !r.after[0] && r.after[1] < .05, r);
  }
  if (on(4)) {
    const r = await D(() => {
      water(6); run(1);                 // the board of part 3
      const names = ['MokaPot', 'Kitchen_CocoaTin', 'Kitchen_KnockBox', 'Kit_Turkish_Pot'], seen = {};
      torch();
      for (const n of names) {
        if (!F.burn.grid(n) || !view(n)) { seen[n] = null; continue; }
        run(.5); d.tilt(true); run(2.2); const soon = F.state(n).black; run(12); const s = F.state(n), hit = F.jet().entry; d.tilt(false); run(.4);
        seen[n] = { hit, soon, black: s.black, broken: d.phys().entry(n).broken, wood: s.wood, burning: s.burning, peak: Math.round(s.peak), hottest: Math.round(s.hottest) };
        if (hit === n && !window.black) window.black = n;
      }
      water(6);
      const wood = ROOM.burning, fires = F.burn.grids.filter((g) => g.burning).map((g) => [g.name, g.burning]);
      eye(-1.5, 1.6, -1.8, -2.05, .92, -1.65); run(.4); d.tilt(true); run(8); d.tilt(false); run(.4);
      return { seen, fires, black: window.black, stone: ROOM.burning - wood };
    });
    await D(() => { if (window.black) { view(window.black); run(6); } }); await shot('4-metal');
    const m = Object.values(r.seen);
    check('4 metal goes black and does not burn', m.every((s) => s?.hit && (s.wood || !s.burning) && s.soon > 0 && s.black >= s.soon && !s.broken) && r.stone <= 0, r);
  }
  if (on(5)) {
    const r = await D(() => {
      torch(); const seen = {};
      for (const n of ['Mug', 'V60_Server', 'WaterCarafe']) {
        if (!view(n)) { seen[n] = null; continue; }
        run(.4); d.tilt(true); const black = until(() => F.state(n).black > 0, 5), broke = until(() => d.phys().entry(n)?.broken, n === 'Mug' ? 8 : 15); d.tilt(false); run(1);
        seen[n] = { black, broke: broke && +(black + broke).toFixed(1), cells: F.state(n).black };
      }
      let sooty = 0, pieces = 0; k.scene.traverse((o) => { const a = o.geometry?.attributes?.burnt; if (!a || !o.visible) return; pieces++; for (let i = 0; i < a.count; i++) if (a.getX(i) > .5) { sooty++; break; } });
      return { seen, pieces, sooty, cracked: F.stats().cracked, burning: F.stats().burning };
    });
    await shot('5-glass');
    const { Mug, ...glass } = r.seen;
    check('5 glass goes black and breaks, china only goes black', Mug?.black > 1 && Mug.black < 2.5 && !Mug.broke && Mug.cells > 20 && Object.values(glass).every((s) => s?.black > 1 && s.black < 2.5 && s.broke > s.black && s.broke < 8) && r.sooty > 0 && r.sooty <= r.pieces, r);
  }
  if (on(2)) {
    const r = await D(() => {
      if (d.state().holding) { eye(.2, 1.6, -1.3, 1.4, 1.2, -1.3); d.throwIt(.1); run(1.5); }
      k.fx.lab.lamp().flame.visible = true; const ml = k.fx.lab.lamp().tank.ml; run(.3);
      const c = at('Kit_Siphon_Pot'); eye(c.x + 1, 1.6, c.z + .2, c.x, c.y + .1, c.z); d.grab('Kit_Siphon_Pot'); run(1);
      const carried = [d.state().holding, F.lit];
      eye(-.9, 1.6, -1.5, .4, .3, -1.4); run(.3); const moving = F.stats().lamp.lean; d.throwIt(.35);
      const broke = until(() => d.phys().entry('Kit_Siphon_Lamp').broken, 3), spill = [];
      let flash = 0, air = [0, 0]; for (let i = 0; i < 60; i++) { step(); flash = Math.max(flash, F.stats().flash); const q = drops(); if (q[0] > air[0]) air = q; if (i % 10 === 3) { const s = F.stats(); spill.push([...drops(), s.pools, s.poolLit]); } }
      const s = F.stats(); eye(-.9, 1.6, -1.8, .6, 0, -1.45); step();
      return { ml, carried, moving, broke, flash, air, spill, pools: s.poolLit, alcohol: s.alcohol, kw: s.kw, list: F.list().slice(0, 4).map((f) => [f.x, f.y, f.z, f.tall, f.power, f.clean].map((v) => +v.toFixed(2))) };
    });
    await shot('2-thrown-lit');
    r.floor = await D(() => { let charred = 0; const g = ROOM; r = until(() => !F.stats().poolLit, 60); for (let s = 0; s < g.n; s++) if (g.kind[s] === 1 && g.pos[s * 3 + 1] < .02 && g.char[s] > .1) charred++; return { out: r, charred }; });
    check('2 the lit siphon is thrown and its alcohol burns', r.carried[0] === 'Kit_Siphon_Pot' && r.carried[1] && r.broke !== null && r.flash > 0 && r.air[0] > 10 && r.air[1] > r.air[0] * .8
      && r.spill.at(-1)[3] > 40 && r.spill.at(-1)[3] > r.spill[1][3] && r.alcohol > 25 && r.kw > 3 && r.floor.out > 4 && r.floor.charred > 20, r);
  }
  } finally { await end(); }
}
async function wood() {
  const { D, shot, end } = await kitchen();
  try {
  await D(() => start('pourover'));
  if (on(6)) {
    const r = await D(() => {
      // The top of the island, with the wind along it.
      F.wind.fix(.6, 0, 0); const y = .915, from = new V(.1, y, -.55), g = ROOM;
      const lit = F.light(from, .05), n = g.state.filter((q) => q === 1).length, spread = () => { let a = 0, c = 0; for (let s = 0; s < g.n; s++) if (g.state[s] && Math.abs(g.pos[s * 3 + 1] - y) < .04) { a = Math.max(a, g.pos[s * 3] - from.x); c = Math.max(c, from.x - g.pos[s * 3]); } return [a, c].map((q) => +q.toFixed(2)); };
      eye(.1, 1.7, -1.8, .3, 1, -.55); run(12); const early = [g.burning, spread()]; run(16);
      return { lit, n, early, late: [g.burning, spread()], kw: F.stats().kw, char: +g.char.reduce((a, q) => Math.max(a, q), 0).toFixed(2),
        // How far the foot of each flame is from the nearest burning wood.
        off: +Math.max(...F.list().map((f) => { let m = 9; for (const s of g.hot) if (g.state[s] === 1) m = Math.min(m, Math.hypot(g.pos[s * 3] - f.x, g.pos[s * 3 + 1] - f.y, g.pos[s * 3 + 2] - f.z)); return m; })).toFixed(3) };
    });
    await shot('6-spread');
    check('6 the fire spreads with the wind', r.n > 2 && r.early[0] > r.n && r.late[0] > r.early[0] && r.late[1][0] > r.late[1][1] && r.late[1][0] < 1.2 && r.off < .12, r);
  }
  if (on(7)) {
    const r = await D(() => {
      F.wind.fix(0, 0, 0); const before = F.stats().burning, [t, ml] = water(1);
      run(6); return { before, seconds: t, ml, after: F.stats().burning, doused: F.stats().doused };
    });
    // The same with the kettle in the player's hand, on the parquet.
    r.kettle = await D(() => {
      const c = new V(.1, .01, -1.35), n = F.light(c, .05); run(2); const at0 = F.stats().burning, had = d.pouring().ml('Kettle');
      eye(.1, 1.6, -1.85, 1.4, 1.5, -1.3); d.grab('Kettle'); run(1); eye(.1, 1.6, -1.85, c.x, c.y, c.z); run(.4); d.tilt(true);
      const t = until(() => !F.stats().burning, 14); d.tilt(false); run(.5); const ml = had - d.pouring().ml('Kettle');
      return { n, burning: at0, seconds: t, ml: Math.round(ml) };
    });
    await shot('7-put-out');
    check('7 water puts it out and it stays out', r.before > 20 && r.seconds !== null && r.after === 0 && r.kettle.burning > 2 && r.kettle.seconds !== null, r);
  }
  if (on(8)) {
    const r = await D(async () => {
      const g = ROOM, black = () => { let n = F.state('Kitchen_CuttingBoard').charred; for (let s = 0; s < g.n; s++) if (g.kind[s] === 1 && g.char[s] > .3) n++; return n; };
      F.light(at('Kitchen_CuttingBoard'), .06); run(9);
      const before = [black(), F.state('Kitchen_CuttingBoard').burning]; leave(); await start('espresso'); run(1);
      return { before, after: [black(), F.state('Kitchen_CuttingBoard').burning] };
    });
    check('8 what is burnt stays burnt in the next recipe', r.before[0] > 10 && r.after[0] >= r.before[0] && r.before[1] > 0 && r.after[1] > 0, r);
  }
  } finally { await end(); }
}
async function spill() {
  const { D, shot, end } = await kitchen();
  try {
  await D(() => start('siphon'));
  if (on(9)) {
    const r = await D(() => {
      // Lying on its side, six centimetres from the corner of the island.
      k.fx.lab.lamp().flame.visible = true; run(.3); const n = k.nodes.Kit_Siphon_Lamp, had = k.fx.lab.lamp().tank.ml;
      k.scene.attach(n); n.position.set(-.84, .965, -.54); n.rotation.set(1.45, 0, 0); n.updateMatrixWorld(true); d.phys().release('Kit_Siphon_Lamp');
      eye(-1.5, 1.5, -1.4, -.9, .6, -.55); let air = 0, lit = 0;
      const seen = (secs) => { for (let i = 0; i < secs * 60; i++) { step(); const [a, b] = drops(); air += a; lit += b; } const s = F.stats(), P = k.fx.shatter.puddles(); return { island: +P[1].ml.toFixed(1), floor: +P.at(-1).ml.toFixed(1), pools: s.pools, lit: s.poolLit, tank: +k.fx.lab.lamp().tank.ml.toFixed(1) }; };
      return { had, start: seen(.7), end: seen(6), air, lit };
    });
    await shot('9-over-the-edge');
    r.water = await D(() => {
      const A = k.fx.shatter.alcohol; let ml = 0, n = 0; const t = until(() => { const c = A.cells().filter((q) => q.lit); if (!c.length) return true;
        const q = c[n++ % c.length]; k.fx.shatter.stream('Kettle', 'water', new V(q.x, q.y + .25, q.z), new V(0, -.2, 0), 1e-6, 1 / 60, false); ml++; return false; }, 30);
      run(3); return { seconds: t, ml, lit: F.stats().poolLit, left: F.stats().alcohol }; });
    check('9 the lamp runs out burning, over the edge, and water puts it out', r.start.lit > 5 && r.end.pools > r.start.pools && r.end.floor > .5 && r.lit > 20 && r.lit > r.air * .8 && r.water.seconds !== null && r.water.lit === 0, r);
  }
  if (on(10)) {
    const r = await D(() => {
      leave(); return start('siphon').then(() => {
        const l = k.fx.lab.lamp(); l.flame.visible = false; run(2); const full = [l.tank.ml, F.lit]; const c = at('Kit_Siphon_Lamp'); eye(c.x + .9, 1.6, c.z + .2, c.x, c.y, c.z); d.grab('Kit_Siphon_Lamp'); run(.8);
        eye(1.0, 1.6, -1.6, -.1, 0, -1.65); run(.2); d.throwIt(.3); const broke = until(() => d.phys().entry('Kit_Siphon_Lamp').broken, 3); let lit = 0; for (let i = 0; i < 90; i++) { step(); lit += drops()[1]; }
        const cold = F.stats(); torch(); // A place of the puddle that the player can stand next to and see.
        const sees = (q) => { const e = new V(q.x + .35, 1.65, q.z + .1), w = new V(q.x, q.y, q.z).sub(e), L = w.length(), hit = d.phys().ray(e, w.normalize(), 2, 'Torch'); return d.free(e.x, e.z) && hit && Math.abs(hit.distance - L) < .02; };
        const cells = k.fx.shatter.alcohol.cells().filter((q) => q.y < .1 && q.share > .8 && sees(q)), near = (q) => cells.reduce((n, o) => n + (Math.hypot(o.x - q.x, o.z - q.z) < .1), 0), q = cells.reduce((a, b) => (near(b) > near(a) ? b : a));   // the big puddle, not a drop on its own
        eye(q.x + .35, 1.0, q.z + .1, q.x, q.y, q.z); run(.3); d.tilt(true); const caught = until(() => F.stats().poolLit > 20, 6); d.tilt(false); run(.4);
        return { full, broke, airborne: lit, cold: [cold.pools, cold.poolLit, +cold.alcohol.toFixed(1)], caught, hot: F.stats().poolLit };
      });
    });
    await shot('10-lit-by-the-torch');
    check('10 broken unlit it only burns when it is lit', r.full[0] > 40 && !r.full[1] && r.airborne === 0 && r.cold[0] > 40 && r.cold[1] === 0 && r.caught !== null, r);
  }
  } finally { await end(); }
}
async function cupboards() {
  const { D, shot, size, end } = await kitchen();
  try {
  await D(() => start('siphon'));
  if (on(11)) {
    await D(() => {
      // The share of the picture that is black, and what WebGL complains of.
      window.look = () => { const gl = k.renderer.getContext(); step(); draw.call(k); while (gl.getError()); step(); draw.call(k); const error = gl.getError(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] === 0) n++; return { size: [W, H], black: +(n / (W * H)).toFixed(3), error }; };
      torch(); eye(-.2, 1.5, -1.2, -.9, 1.05, -2.44); run(.4); d.tilt(true); run(.5);
    });
    const r = [await D(() => look())];
    for (const [a, b] of [[1280, 720], [1920, 1040], [+w, +h]]) { await size(a, b); r.push(await D(() => look())); }
    await shot('11-resized'); await D(() => { d.tilt(false); run(.4); });
    check('11 nothing goes black when the window changes size', r[1].size[0] !== r[0].size[0] && r.every((q) => q.black < .02 && !q.error), r);
  }
  if (on(12)) {
    const r = await D(() => {
      const seen = {}, all = () => F.burn.stats().burning; torch(); F.wind.fix(0, 0, 0);
      for (const [name, s] of Object.entries({ drawer: [-1, 1.6, -1.45, -1, .6, -2.32], cupboard: [-1.6, 1.6, -1.45, -1.6, .5, -2.32], island: [0, 1.6, -1.35, .02, .92, -.5], side: [-.2, 1.6, -1.35, -.2, .6, -.6], floor: [.9, 1.6, -1.6, .9, 0, -1.25], shelf: [.4, 1.6, -1.9, .4, 1.52, -2.77] })) {
        eye(...s); run(.8); const had = all(); d.tilt(true); const lit = until(() => all() > had, 6); run(1.5); d.tilt(false); run(3); const early = all(); run(12); seen[name] = { had, lit, early, late: all() };
        if (name !== 'shelf') { for (let i = 0; i < 4 && (!i || all()); i++) { water(6); run(.5); } }   // until nothing is left of it
      }
      return seen;
    });
    await shot('12-shelf');
    check('12 the torch lights every wooden surface and the fire grows', Object.values(r).every((q) => !q.had && q.lit !== null && q.lit < 3 && q.late > q.early * 1.4), r);
  }
  } finally { await end(); }
}
async function marks() {
  const { D, shot, end } = await kitchen();
  try {
  await D(async () => { await free(); torch(); F.wind.fix(0, 0, 0); });
  if (on(13)) {
    const r = await D(() => {
      const seen = {}, black = (g) => { let n = 0; for (let s = 0; s < g.n; s++) if (g.soot[s] > .6) n++; return n; };
      const mark = (g, name) => { run(.6); const had = black(g); d.tilt(true); const secs = until(() => black(g) > had, 4), hit = F.jet().entry; d.tilt(false); run(.4); return { secs, hit: name ? hit === name : !hit }; };
      for (const [name, s] of Object.entries({ wall: [.9, 1.6, -1.8, .9, 1.95, -2.95], worktop: [-.45, 1.6, -1.9, -.5, .92, -2.26], window: [-1.4, 1.6, -1.1, -2.5, 1.5, -1.25], tiles: [-.45, 1.6, -1.8, -.45, 1.25, -2.9] })) { eye(...s); seen[name] = mark(ROOM); }
      // A flame that goes along the wall, or touches it for a moment, leaves nothing.
      const sum = () => ROOM.soot.reduce((a, q) => a + q, 0), clean = sum();
      eye(.1, 1.6, -1.8, .1, 1.75, -2.95); run(.5); d.tilt(true); for (let i = 0; i < 120; i++) { d.aimAtPoint(.1 + i / 240, 1.75, -2.95); step(); } d.tilt(false); run(.6);
      for (let i = 0; i < 3; i++) { d.tilt(true); run(.7); d.tilt(false); run(1); } window.passing = sum() - clean;
      // The lamp stands between the foot and the globe of the siphon, one block for the physics.
      for (const n of ['Kit_Siphon_Lamp', 'Kettle', 'Espresso', 'Cup', 'Kitchen_CeramicVase', 'Kitchen_LatteGlass_1', 'Kitchen_AeroPress', 'Kitchen_Apple_1', 'Kitchen_PottedPlant', 'Kitchen_MicrofiberCloth']) seen[n] = view(n) ? mark(F.burn.grid(n), n) : null;
      return seen;
    });
    await shot('13-marks');
    const passing = await D(() => window.passing);
    check('13 the torch leaves a black mark on every surface it is held on for a second', passing < .01 && Object.values(r).every((s) => s && s.hit && s.secs >= 1 && s.secs <= 2.5), { passing, ...r });
  }
  if (on(14)) {
    const r = await D(() => {
      const seen = {}; water(6);
      for (const n of ['Kitchen_FilterBox', 'Kitchen_CoffeeBag', 'Kitchen_OatMilkCarton', 'Filter_Paper']) {
        if (!view(n)) { seen[n] = null; continue; }
        run(.6); d.tilt(true); const lit = until(() => F.state(n).burning > 0, 4); run(.2); d.tilt(false);
        const gone = until(() => d.phys().entry(n).broken, 20); seen[n] = { lit, gone, shown: k.nodes[n].visible };
      }
      const said = document.querySelector('[data-kitchen-hint]').textContent;
      water(6); document.querySelector('[data-kitchen-restart]').click(); run(1);
      return { seen, said, back: ['Kitchen_FilterBox', 'Filter_Paper'].map((n) => [!d.phys().entry(n).broken, k.nodes[n].visible, F.state(n).black]) };
    });
    await shot('14-paper');
    check('14 paper is alight at once and burns away until the restart', Object.values(r.seen).every((s) => s && s.lit !== null && s.lit <= 1 && s.gone !== null && !s.shown) && /burnt away/.test(r.said) && r.back.every(([ok, shown, black]) => ok && shown && !black), r);
  }
  } finally { await end(); }
}
async function suppression() {
  const { D, shot, end } = await kitchen();
  try {
    await D(() => free());
    if (on(15)) {
      const seen = await D(() => {
        const x = k.fx.extinguisher;
        eye(-1.11, 1.62, -1.6, -1.8, 1.2, -2.41);
        const aimed = d.aimAt('Extinguisher');
        d.use(); run(1.5);
        const held = d.state().holding;
        eye(.1, 1.65, -1.75, .7, .92, -.55);
        F.light(new V(.1, .915, -.55), .045); run(2);
        const start = x.ml;
        document.querySelector('[data-kitchen-canvas]').dispatchEvent(new MouseEvent('mousedown', {button:2}));
        run(.6);
        const miss = F.stats().burning;
        d.aimAtPoint(.1, .92, -.55); run(.3);
        return {aimed, held, start, miss, spraying:x.firing, up:x.node.matrixWorld.elements[5]};
      });
      await shot('15-foam');
      const r = await D(() => {
        const x = k.fx.extinguisher;
        run(1); document.dispatchEvent(new MouseEvent('mouseup', {button:2})); run(.1);
        const left = x.ml; run(4);
        const stopped = !x.firing && left === x.ml, burning = F.stats().burning;
        d.tilt(true); run(15);
        const empty = !x.firing && !x.ml;
        d.tilt(false); d.aimAtPoint(.1, 0, -1.27); run(.8); d.setDown(); run(1);
        const free = !d.state().holding;
        const again = d.aimAt('Extinguisher');
        d.use(); run(1);
        const picked = d.state().holding === 'Extinguisher' && !x.ml;
        document.querySelector('[data-kitchen-restart]').click(); run(1);
        return {left, stopped, burning, empty, free, again, picked, refill:x.ml};
      });
      check('15 extinguisher only smothers where aimed and uses its charge',
        seen.aimed === 'Extinguisher' && seen.held === seen.aimed && seen.miss > 0 && seen.spraying && seen.up > .94 &&
        r.left > 0 && r.left < seen.start && r.stopped && !r.burning && r.empty && r.free && r.picked && r.refill === seen.start, {...seen, ...r});
    }
    if (on(16)) {
      const r = await D(() => {
        const board = 'Kitchen_CuttingBoard', water = 'WaterCarafe';
        const n = k.nodes[board]; d.phys().follow(board, true);
        k.scene.attach(n); n.position.set(.1, .04, -1.32); n.rotation.set(0, 0, 0);
        d.phys().release(board); run(2);
        eye(.1, 1.6, -1.9, 1.4, 1.5, -1.3); d.grab(water); run(1);
        const c = F.burn.grid(board).at.clone();
        F.light(c, .035); run(1.5); d.aimAtPoint(c.x, c.y, c.z); run(.5);
        const before = F.state(board).burning, had = d.pouring().ml(water);
        d.tilt(true); const seconds = until(() => !F.state(board).burning, 5);
        d.tilt(false); run(3);
        return {before, seconds, used:Math.round(had - d.pouring().ml(water)), after:F.state(board).burning};
      });
      check('16 water on a loose board goes through the hand and the stream', r.before > 0 && r.seconds !== null && r.used > 0 && !r.after, r);
    }
  } finally { await end(); }
}
try {
  const go = [];
  if ([1, 2, 3, 4, 5, 11, 12].some(on)) go.push((async () => { if ([1, 2, 3, 4, 5].some(on)) await siphon(); if ([11, 12].some(on)) await cupboards(); })());
  // The spill waits for the slow fires: no more than two kitchens are open at once. So do the cupboards for the siphon.
  if ([6, 7, 8, 9, 10, 13, 14].some(on)) go.push((async () => { if ([6, 7, 8].some(on)) await wood(); if ([9, 10].some(on)) await spill(); if ([13, 14].some(on)) await marks(); })());
  for (const r of await Promise.allSettled(go)) if (r.reason) errors.push(String(r.reason.message).slice(0, 500));
  if ([15, 16].some(on)) await suppression();
} catch (e) { errors.push(e.message.slice(0, 500)); }
log.sort((x, y) => parseInt(x.slice(7)) - parseInt(y.slice(7)));
const passed = checks.filter(Boolean).length;
console.log(JSON.stringify({ end: { ok: passed === TOTAL && checks.length === TOTAL, passed, total: TOTAL }, errors, log }, null, 1));
