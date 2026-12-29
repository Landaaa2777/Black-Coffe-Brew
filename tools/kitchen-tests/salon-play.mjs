// With Vite running: node tools/kitchen-tests/salon-play.mjs [base URL].
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const base = process.argv[2] || 'http://127.0.0.1:5180/';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: process.env.CHROME_ARGS?.split(' ') || ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
});
try {
  const page = await browser.newPage(), errors = [];
  await keepMouse(page);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/GL_INVALID|THREE.WebGLProgram/.test(m.text())) errors.push(m.text().slice(0,240)); });
  await page.setViewport({ width: 1024, height: 576 });
  await page.goto(new URL('kitchen.html?visita', base).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.world()?.loaded(), { timeout: 120000 });
  await page.evaluate(async () => {
    window.d = document.querySelector('[data-kitchen]').kitchenDebug;
    window.k = d.kitchen();
    window.c = d.customers();
    document.querySelector('[data-kitchen-canvas]').requestPointerLock();
    await k.loadLater();
  });
  await page.waitForFunction(() => c.loaded());

  // Test the real player controller, not just a clear centreline on a plan.
  for (const [x, z, u, v] of [[2,4.85,4.5,4.85], [4.62,4.85,4.62,6.82], [2.1,7.2,2.1,4.86], [3.12,2.87,1.9,2.87]]) {
    await page.evaluate((x,z,u,v) => d.standAt(x,z,u,1.65,v), x,z,u,v);
    await page.keyboard.down('w');
    try {
      await page.waitForFunction((u,v) => Math.hypot(k.camera.position.x-u, k.camera.position.z-v) < .16, {}, u,v);
    } finally { await page.keyboard.up('w'); }
  }

  // Each new seat is usable and releases the player onto the original aisle.
  const seats = await page.evaluate(() => c.seats().filter(s => s.name.includes('T4')));
  assert.equal(seats.length, 4);
  for (const seat of seats) {
    const { x, z, fx } = seat;
    const px = fx ? x : 2.1, pz = fx ? 4.85 : z;
    await page.evaluate((x,z,px,pz) => d.standAt(px,pz,x,.49,z), x,z,px,pz);
    await page.keyboard.press('e');
    await page.waitForFunction(s => {
      const p = k.camera.position;
      return c.seat(s.name).by === 'player' && Math.hypot(p.x-s.x+s.fx*.04, p.z-s.z+s.fz*.04, p.y-1.225) < .02;
    }, {}, seat);
    await page.keyboard.press('e');
    await page.waitForFunction((name,px,pz) => {
      const p = k.camera.position;
      return !c.seat(name).by && Math.hypot(p.x-px,p.z-pz,p.y-1.65) < .02 && d.free(p.x,p.z);
    }, {}, seat.name,px,pz);
    const anchors = await page.evaluate(name => {
      const a = c.seat(name), b = k.nodes[name].position;
      return [a.x,a.z,b.x,b.z];
    }, seat.name);
    assert.deepEqual(anchors, [x,z,x,z]);
  }

  // Simulate the customer system only, without changing economy or saves.
  const stats = await page.evaluate(() => {
    c.cover([]);
    c.back(true);
    // A full rail on reopening should not send five bodies through the
    // threshold on the same frame. Check actual poses, including turns.
    let spacing = Infinity;
    const crossed = new Set();
    for (let i=0; i<330; i++) {
      c.update(.02,0,true,5,9);
      const people = c.list().filter(p=>p.z>9.75 && p.z<11.55);
      for (const a of people) {
        crossed.add(a.seat);
        for (const b of people) if (a!==b)
          spacing = Math.min(spacing,Math.hypot(a.x-b.x,a.z-b.z));
      }
    }
    if (crossed.size!==5 || !Number.isFinite(spacing) || spacing<.55)
      throw Error('Bunched arrivals: '+crossed.size+' guests, '+spacing+' m');
    const delivered = new Set(), left = new Set();
    for (let i=0; i<2200; i++) c.update(.1,0,true,22,9);
    const ordered = c.orders().filter(o => o.asked).length;
    const guests = c.seats().map(s => c.seat(s.name).by);
    d.standAt(1.1,9.2,1.35,1.18,3.1);
    k.update(.016);
    k.render();
    const batches = c.group.children.filter(o => o.isInstancedMesh && o.name.startsWith('Guests_'));
    if (!batches.some(b=>b.visible && b.count>1) || guests.some(p=>p.body.visible)) throw Error('Guest batches missing or duplicated');
    const sipped = new Set(), saucers = new Map(), shapes = new Set();
    const retired = new Set();
    for (const p of guests) {
      p.body.getObjectByProperty('isMesh',true).material.addEventListener('dispose', () => retired.add(p));
    }
    for (let i=0; i<22; i++) c.served(1,true);
    for (let i=0; i<4000; i++) {
      c.update(.1,0,true,0,9);
      for (const p of guests) {
        if (!p.cup) continue;
        const plate = p.cup.position;
        if (!saucers.has(p)) {
          saucers.set(p,plate.clone());
          p.cup.traverse(o => { if (o.isMesh) shapes.add(o.geometry); });
        }
        if (!plate.equals(saucers.get(p)) || plate.y!==p.seat.table) throw Error('Moving saucer at '+p.seat.name);
        if (p.sip>.47 && p.sip<.53) {
          const mouth = p.j.head.localToWorld(plate.clone().set(0,.067,.109));
          const rim = p.cup.china.localToWorld(plate.clone().set(0,.06,.032));
          if (rim.distanceTo(mouth)>.05) throw Error(p.seat.name+' drinking gap '+rim.distanceTo(mouth));
          sipped.add(p);
        }
      }
      for (const q of c.others()) {
        if (q.cup) delivered.add(q.seat);
        if (q.state === 'out') left.add(q.seat);
      }
    }
    k.render();
    if (batches.some(b=>b.visible)) throw Error('Guest meshes left after departure');
    if (shapes.size !== 5 || retired.size !== guests.length) throw Error('Per-customer cup geometries or stale outfits');
    // New equipment and staff must not dispose of the shared crockery or
    // keep a waiter, outfit or order pad when switching back to a small team.
    for (const bots of [2, 0]) {
      c.back(true, bots);
      c.update(.1,0,true,0,9);
      k.render();
      if (c.crew().waiters !== 3 || !c.crew().barista) throw Error('Staff change');
      c.update(.1,0,true,0,0);
      k.render();
      if (c.crew().waiters !== 1 || c.crew().barista) throw Error('Extra staff left behind');
    }
    return { ordered, sipped:sipped.size, delivered: delivered.size, left: left.size, remaining: c.others().length,
      occupied: c.seats().filter(s => s.taken).length, jobs: c.waiter()?.jobs };
  });
  assert.deepEqual(stats, { ordered: 22, sipped: 22, delivered: 22, left: 22, remaining: 0, occupied: 0, jobs: 0 });
  assert.deepEqual(errors, []);
  console.log('OK: four aisles, four E seat cycles and service for all 22 seats including shared cups, saucers, outfits and staff rotation.');
} finally { await browser.close(); }
