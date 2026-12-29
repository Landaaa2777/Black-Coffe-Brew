// Run with Vite: node tools/kitchen-tests/scene-memory.mjs [URL] [rounds] [--report-only].
// Same guest choices every round. Count Three.js resources separately from
// Chrome's collected JS heap. Neither number is a measurement of GPU bytes.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';

const [base='http://127.0.0.1:5180/', rounds='10', option] = process.argv.slice(2);
assert.ok(Number.isInteger(+rounds) && +rounds >= 2);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'],
  protocolTimeout: 360000,
});
try {
  const page = await browser.newPage(), errors = [];
  await keepMouse(page);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/GL_INVALID|THREE.WebGLProgram/.test(m.text())) errors.push(m.text().slice(0,240)); });
  await page.setViewport({ width:1440, height:810, deviceScaleFactor:1 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('black-coffee-brew.graphics','high'));
  await page.goto(new URL('kitchen.html?visita',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => {
    const d = document.querySelector('[data-kitchen].is-playing')?.kitchenDebug;
    return d?.world()?.loaded() && d.customers()?.loaded() && d.phys();
  },{timeout:180000});
  await page.evaluate(async () => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug;
    const k = d.kitchen(), guests = d.customers();
    await k.loadLater();
    k.keepPace = () => {};
    await k.setLevel(0);
    k.resize();
    guests.cover([]);
    guests.back(true);
    const step = guests.update.bind(guests);
    guests.update = () => { guests.group.visible=true; };
    d.standAt(1.1,9.2,1.35,1.18,3.1);
    // Keep only numeric measurements between rounds. Holding a mesh or
    // customer here would defeat the collection this test is checking.
    window.roundOfCoffee = () => {
      const random = Math.random;
      let seed = 1234;
      Math.random = () => (seed=seed*16807%2147483647)/2147483647;
      try {
        for (let i=0;i<2200;i++) step(.1,0,true,22,9);
        const people = guests.seats().filter(s=>s.taken).map(s=>guests.seat(s.name).by);
        const asked = guests.orders().filter(o=>o.asked).length;
        k.update(.016);
        k.render();
        for (let i=0;i<22;i++) guests.served(1,true);
        const cups = new Set(), shapes = new Set();
        for (let i=0;i<2000;i++) {
          step(.1,0,true,0,9);
          if (i%15) continue;
          for (const p of people) if (p.cup && !cups.has(p.cup)) {
            cups.add(p.cup);
            p.cup.traverse(o=>{if (o.isMesh) shapes.add(o.geometry);});
          }
          if (people.some(p=>p.cup)) k.render();
        }
        k.render();
        return { asked, delivered:cups.size, shapes:shapes.size, remaining:guests.others().length,
          seats:guests.seats().filter(s=>s.taken).length, jobs:guests.waiter().jobs };
      } finally { Math.random=random; }
    };
    window.resources = () => {
      const gl = k.renderer.getContext(), info = k.renderer.info;
      let vessels = 0;
      k.scene.traverse(o=>{ if (o.name.startsWith('Overflow ')) vessels++; });
      return { ...info.memory, vessels, programs:info.programs.length, glError:gl.getError() };
    };
    for (let i=0;i<60;i++) await new Promise(done=>requestAnimationFrame(done));
    // The real game gradually profiles each kitchen vessel for overflow
    // (film.js). Finish that finite queue before measuring guest churn.
    // No simulated time elapses and no liquid is added to the scene.
    const films = k.fx.shatter.films;
    for (let i=0;i<2000;i++) films.update(0);
  });
  const session = await page.createCDPSession(), results = [];
  for (let i=1;i<=+rounds;i++) {
    const stats = await page.evaluate(() => window.roundOfCoffee());
    assert.deepEqual([stats.asked,stats.delivered,stats.remaining,stats.seats,stats.jobs],[22,22,0,0,0]);
    // Collect only in this disposable Chrome profile, never in the game.
    await session.send('HeapProfiler.collectGarbage');
    const heap = await session.send('Runtime.getHeapUsage');
    const info = await page.evaluate(() => window.resources());
    assert.equal(info.glError,0);
    results.push({round:i,...stats,...info,jsHeapBytes:heap.usedSize,backingStorageBytes:heap.backingStorageSize});
  }
  assert.deepEqual(errors,[]);
  assert.ok(results.every(r=>r.vessels>0 && r.vessels===results[0].vessels),'Overflow profiles still loading');
  console.log(JSON.stringify({base,chrome:await browser.version(),results},null,2));
  if (option !== '--report-only') {
    assert.ok(results.every(r=>r.shapes===5),'Each delivery needs to reuse the five shared geometries');
    assert.ok(results.at(-1).geometries <= results[0].geometries,'Geometry count kept growing');
  }
} finally { await browser.close(); }
