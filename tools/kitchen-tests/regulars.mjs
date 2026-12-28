// The regulars (kitchen/idle/world.js › runRegulars): Don Lucho at the bar from the first day,
// Doña Carmen by the wall once the room is half cleared; each has a first talk and then one
// line that goes with the water.
// Usage: node tools/kitchen-tests/regulars.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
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
  await p.evaluate((s) => localStorage.setItem('black-coffee-brew.cafe', s), save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
};
const game = (scenes) => JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, scenes: { opening: 0, ...scenes }, methods: { espresso: { unlocked: true } } });
const who = () => dbg((k) => k.world().cast());
const talking = () => dbg((k, c) => c.talk.peek());
const through = async () => { for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(150); } };
const said = () => p.evaluate(() => document.querySelector('.talk')?.textContent ?? '');

// 1. A room still under its sheets: Don Lucho is at the bar, Doña Carmen has not come yet.
await start(game({}));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().cast().some((x) => x.id === 'lucho'), { timeout: 120000 }).catch(() => {});
let cast = await who();
const lucho = cast.find((x) => x.id === 'lucho');
check('Don Lucho sits at the bar from the first day', lucho?.state === 'sit', JSON.stringify(lucho));
check('Doña Carmen has not come to a room under sheets', !cast.some((x) => x.id === 'carmen'));
// Walk up to him: E talks. The first time he tells who he is; it is kept.
await dbg((k, c, l) => k.standAt(l.x + 1.3, l.z + 0.2, l.x, 1.2, l.z), lucho);
await wait(2500);
if (outDir) await p.screenshot({ path: `${outDir}/r1-lucho.png` });
await dbg((k) => k.use());
await wait(1500);
check('E in front of him: he tells who he is', /Lucho/.test(await said()) && Boolean(await talking()), (await said()).slice(0, 60));
await through();
check('his first talk is kept', await p.evaluate(() => 'lucho:hello' in JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes));
await wait(600);
await dbg((k) => k.use());
await wait(1500);
const again = await talking();
check('after that, one line about the water', Boolean(again), JSON.stringify(again));
await through();

// 2. The room half cleared: Doña Carmen has her table by the wall.
await start(game({ 'tidy:Cafe_Mess_1_SheetA': 0, 'tidy:Cafe_Mess_1_SheetB': 0, 'tidy:Cafe_Mess_1_Boxes': 0, 'tidy:Cafe_Mess_2_Newspapers': 0, 'tidy:Cafe_Mess_2_SheetTable': 0, 'tidy:Cafe_Mess_3_Corner': 0, 'tidy:Cafe_Mess_3_SheetBar': 0 }));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().cast().some((x) => x.id === 'carmen'), { timeout: 120000 }).catch(() => {});
cast = await who();
const carmen = cast.find((x) => x.id === 'carmen');
check('Doña Carmen sits by the wall in a cleared room', carmen?.state === 'sit', JSON.stringify(carmen));
if (carmen) {
  await dbg((k, c, l) => k.standAt(l.x - 1.3, l.z + 0.9, l.x, 1.2, l.z), carmen);
  await wait(2500);
  if (outDir) await p.screenshot({ path: `${outDir}/r2-carmen.png` });
  await dbg((k) => k.use());
  await wait(1500);
  check('she tells who she is, with her face', /Carmen/.test(await said()) && await p.evaluate(() => Boolean(document.querySelector('.talk__photo')?.src.startsWith('data:image'))), (await said()).slice(0, 60));
  await through();
}
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
