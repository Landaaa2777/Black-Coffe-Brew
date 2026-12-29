// The twelve layers of the picture (kitchen/looks.js): the same frame of the room with each of
// them, at the highest graphics level, with nothing over the picture. People are held still, so a
// layer is the only thing that changes from one still to the next.
// Usage: node tools/kitchen-tests/looks.mjs <outDir>   (dev server on 5180)
//   <outDir>/room-<n>.png   n = 0 (none) to 12 (all)
//   <outDir>/face-<n>.png   n = 5 to 8 (skin and rim)
import puppeteer from 'puppeteer-core';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' && /shader|program|WebGL/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(300000); p.setDefaultTimeout(300000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const save = JSON.stringify({ v: 9, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 1.2e9, served: 60, staff: 2,
  scenes: { opening: 0, envoy: 0, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, 'carmen:hello': 0, 'lucho:hello': 0, window: 0 },
  methods: { espresso: { unlocked: true, rig: true, n: 3 } } });
await p.evaluateOnNewDocument(() => { localStorage.setItem('black-coffee-brew.scenes', 'off'); });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((s) => { localStorage.setItem('black-coffee-brew.cafe', s); }, save);
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
await wait(4000);
await p.addStyleTag({ content: '.kitchen > :not(canvas) { visibility: hidden !important; }' });
// A clean, full room; then everybody is held where they are.
await dbg((k, c) => {
  k.kitchen().fx.quality = 'high';
  for (const m of k.world().mess()) c.tidy(m.name);
  const cu = k.customers();
  for (let i = 0; i < 500; i += 1) { cu.update(0.1, 0, true, 4); if (i === 300) { cu.served(1, true); cu.served(1, true); } }
  setTimeout(() => { const u = cu.update.bind(cu); cu.update = (dt, ...rest) => u(0, ...rest); }, 2500);
  k.kitchen().looks.film(true);        // depth of field is for the films: asked for here
});
await wait(3500);
// What loads late is shown for a moment, colliders and all, to be compiled: wait until that is over.
for (let i = 0, calm = 0; i < 60 && calm < 3; i += 1) {
  const shown = await dbg((k) => { let n = 0; k.kitchen().scene.traverse((o) => { if (o.name.startsWith('col_') && o.visible) n += 1; }); return n; });
  calm = shown ? 0 : calm + 1;
  await wait(2000);
}
// The room is dressed a little after it loads: wait for it.
for (let i = 0; i < 30; i += 1) {
  if ((await dbg((k) => Object.keys(k.kitchen().looks.census()).filter((x) => /\|(plaster|floor|wood|seat|stone)\|/.test(x)).length)) >= 8) break;
  await wait(2000);
}
const looks = await dbg((k) => { const l = k.kitchen().looks; return { level: l.level, census: Object.keys(l.census()).filter((x) => /\|(plaster|floor|wood|seat|stone)\|/.test(x)).length }; });
check('all twelve layers are on from the start', looks.level === 12, String(looks.level));
check('the plaster, the floor, the wood and the seats of the room are dressed', looks.census >= 8, String(looks.census));
const stills = async (name, at, levels) => {
  for (const n of levels) {
    await dbg((k, c, ...a) => k.standAt(...a), ...at);
    const set = await dbg((k, c, m) => k.kitchen().looks.set(m), n);
    await wait(4000);
    if (outDir) await p.screenshot({ path: `${outDir}/${name}-${n}.png` });
    if (set !== n) check(`level ${n} is taken`, false, String(set));
  }
};
await stills('room', [1.1, 9.3, -1.5, 1.0, 3.0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
await stills('face', [0.25, 6.1, 0, 1.4, 4.4], [5, 6, 7, 8]);
await dbg((k) => { k.kitchen().looks.set(12); k.kitchen().looks.film(false); });
check('every level was drawn, and the last one is left on', (await dbg((k) => k.kitchen().looks.level)) === 12);
check('nothing went wrong on the page', !errors.length, errors.slice(0, 3).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
