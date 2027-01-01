// Drops every loose thing in the kitchen upright and tumbling, then throws each one at the
// tools on the counters, on a fixed clock. Nothing may sink into the floor or a worktop,
// and everything must come to rest. Breaking is switched off so that each piece is tried
// whole (breakage.mjs does the breaking). No frame rate: it does not draw.
// Usage: node collisions.mjs <outDir> [w h]. Prints { end: { ok, passed, total }, errors, log }.
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const errors = [], log = [];
let drops = [], throws = [];
// Millimetres and seconds. `low` is the deepest point below the floor at any moment, `end`
// how far the thing is below it at rest, `rest` when it stopped.
const bad = (r) => r.low < -5 || r.end < -3 || r.rest === null;
try {
  const p = await b.newPage();
  await keepMouse(p);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.setViewport({ width: 640, height: 400 });
  await p.goto('http://localhost:5180/kitchen.html?menu');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await p.evaluate(() => document.querySelector('[data-method="espresso"]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').classList.contains('is-playing'), { timeout: 60000 });
  ({ drops, throws } = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0;           // the game stands still: this script moves time
    const d = document.querySelector('[data-kitchen]').kitchenDebug, k = d.kitchen(), ph = d.phys();
    const V = k.camera.position.constructor, Q = k.camera.quaternion.constructor, up = new V(0, 1, 0);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const names = [];
    k.scene.traverse((o) => { if (o.name && ph.has(o.name) && !names.includes(o.name)) names.push(o.name); });
    for (const n of names) { const e = ph.entry(n); e.mat = { ...e.mat, breaks: 0, crush: 0 }; }
    const v = new V(), q = new Q();
    const lowest = (e) => {
      const t = e.body.translation(), r = e.body.rotation();
      q.set(r.x, r.y, r.z, r.w);
      let y = 9;
      for (let i = 0; i < e.pts.length; i += 3) y = Math.min(y, v.fromArray(e.pts, i).applyQuaternion(q).y);
      return (y + t.y) * 1000;
    };
    const home = (n) => { const o = ph.entry(n).node; return { parent: o.parent, pos: o.position.clone(), quat: o.quaternion.clone() }; };
    const back = (n, h) => { const o = ph.entry(n).node; h.parent.attach(o); o.position.copy(h.pos); o.quaternion.copy(h.quat); ph.follow(n); };
    // Up to fourteen seconds: a stool on its side rolls on its foot ring, right round the island if nothing stops it.
    function watch(list, secs = 14) {
      const rec = list.map((n) => ({ n, e: ph.entry(n), low: 9, rest: 0 }));
      for (let i = 0; i < secs * 60; i++) {
        ph.step(1 / 60);
        for (const r of rec) {
          if (r.e.mode === 'dynamic') { r.rest = null; r.low = Math.min(r.low, lowest(r.e)); } else r.rest ??= i / 60;
        }
        if (i > 60 && rec.every((r) => r.rest !== null)) break;
      }
      return rec.map((r) => ({ n: r.n, low: +r.low.toFixed(1), end: +lowest(r.e).toFixed(1), rest: r.rest }));
    }
    const spot = k.camera.getWorldPosition(new V()), drops = [], throws = [];
    for (const n of names) {
      const h = home(n), e = ph.entry(n);
      for (const [tumbling, height, speed] of [[false, .25, 0], [true, .9, 1.5]]) {
        ph.follow(n, true); k.scene.attach(e.node);
        e.node.position.set(spot.x, height + e.radius, spot.z);
        e.node.quaternion.copy(e.upright);
        if (tumbling) e.node.quaternion.set(rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5).normalize();
        ph.release(n, new V(speed, 0, 0), tumbling ? new V(rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 6 - 3) : null);
        drops.push({ tumbling, ...watch([n])[0] });
      }
      back(n, h);
    }
    for (const n of names) {
      if (/^(Espresso|Grinder|Hob)$/.test(n)) continue;      // nobody throws these
      const h = new Map(names.map((m) => [m, home(m)])), e = ph.entry(n);
      ph.follow(n, true); k.scene.attach(e.node);
      e.node.position.set(spot.x, 1.45, spot.z);
      const goals = ['Cup', 'Kitchen_AeroPress', 'Mug', 'Kitchen_WoodenBowl', 'MokaPot'].filter((m) => m !== n);
      const to = k.nodes[goals[Math.floor(rnd() * goals.length)]].getWorldPosition(new V());
      to.sub(e.node.position).normalize().multiplyScalar(6).addScaledVector(up, .8);
      ph.release(n, to, new V(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4));
      throws.push({ n, all: watch(names).filter((r) => r.rest !== 0) });
      for (const m of names) {
        const o = ph.entry(m);
        if (o.mode === 'dynamic' || o.moved) { if (ph.isProp(m)) ph.putHome(m); else back(m, h.get(m)); }
      }
    }
    return { drops, throws };
  }));
} catch (e) {
  errors.push(String(e?.message || e));
} finally { await b.close(); }
const say = (r) => `${r.n}: deepest ${r.low} mm, ends ${r.end} mm, ${r.rest === null ? 'never rests' : `rests after ${r.rest.toFixed(1)} s`}`;
const badDrops = drops.filter(bad), badThrows = throws.filter((t) => t.all.some(bad));
log.push(`drops ${drops.length}, with trouble ${badDrops.length}`, ...badDrops.map(say));
log.push(`throws ${throws.length}, with trouble ${badThrows.length}`, ...badThrows.map((t) => `${t.n} thrown; ${t.all.filter(bad).map(say).join('; ')}`));
const total = drops.length + throws.length, passed = total - badDrops.length - badThrows.length;
console.log(JSON.stringify({ end: { ok: total > 300 && passed === total, passed, total }, errors, log }, null, 1));
