// The café's people come back one by one (cafe.js › BACK, world.js › arrive): alone at first,
// then Tomás on his bicycle, then Beto; a game from before has them all.
// Usage: node tools/kitchen-tests/back.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
// The scenes that start by themselves are what this is about: take keepMouse's switch away again.
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
};
const game = (more, scenes = {}) => JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, scenes: { opening: 0, ...scenes }, methods: { espresso: { unlocked: true } }, ...more });
const talking = () => dbg((k, c) => c.talk.peek());
const said = () => p.evaluate(() => document.querySelector('.talk')?.textContent ?? '');
const film = async (name) => {
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 90000 }).catch(() => {});
  const on = await dbg((k) => k.world().filming());
  for (let i = 0; i < 150 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
  await wait(1200);
  if (outDir) await p.screenshot({ path: `${outDir}/${name}.png` });
  const text = await said();
  for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(150); }
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 90000 }).catch(() => {});
  return { on, text };
};
const who = async () => ({ crew: await dbg((k) => k.customers().crew()), cast: (await dbg((k) => k.world().cast())).map((x) => x.id), bike: await dbg((k) => Boolean(k.kitchen().scene.getObjectByName('Cafe_Bicycle')?.visible)) });

// 1. The first day, after the opening: nobody but the owner.
await start(game({}));
await wait(8000);
let now = await who();
check('alone at first: no waiter, nobody in the storeroom, no bicycle', now.crew.waiters === 0 && !now.cast.includes('beto') && !now.bike, JSON.stringify(now));

if (!process.env.LAST) {
// 2. A few cups served and something cleared: Tomás brakes at the door, and stays to wait the tables.
await start(game({ served: 3 }, { 'tidy:Cafe_Mess_1_Boxes': 0 }));
const t1 = await film('b1-tomas');
check('Tomás comes back on a film of his own', t1.on && /delivery rider/.test(t1.text), t1.text.replace(/\s+/g, ' ').slice(0, 70));
await wait(4000);
now = await who();
check('after it he waits the tables, and his bicycle is by the door', now.crew.waiters === 1 && now.bike, JSON.stringify(now));
check('it is kept', await p.evaluate(() => 'tomas:back' in JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes));

// 3. More of both: Beto walks in and goes to the storeroom.
await start(game({ served: 8 }, { 'tomas:back': 0, 'tidy:Cafe_Mess_1_Boxes': 0, 'tidy:Cafe_Mess_1_SheetA': 0, 'tidy:Cafe_Mess_1_SheetB': 0 }));
const t2 = await film('b2-beto');
check('Beto comes back, and does not say his name', t2.on && /storeroom/.test(t2.text), t2.text.replace(/\s+/g, ' ').slice(0, 70));
await wait(4000);
now = await who();
check('after it he is in the storeroom', now.cast.includes('beto'), JSON.stringify(now));

}
// 4. A game from before all this: everybody is where they were, with no film.
await start(game({ served: 40 }, { 'beto:hello': 0 }));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.customers().crew().waiters === 1, { timeout: 200000 }).catch(() => {});
now = await who();
check('an older game keeps its waiter and its Beto', now.crew.waiters === 1 && now.cast.includes('beto') && !(await dbg((k) => k.world().filming())), JSON.stringify(now));
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
