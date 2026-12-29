// What was left of the story's version 3 (idle/world.js): more to clear away (grime, dead bulbs,
// boards across the door), the file on its cork board, the report on the television, and the
// customers who shake.
// Usage: node tools/kitchen-tests/fixes.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);          // no scenes by themselves: only what is asked for here
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const shot = async (name) => { if (outDir) await p.screenshot({ path: `${outDir}/${name}.png` }); };
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  // Loaded is not playing yet: the kitchen still measures the machine before its first frame.
  await p.waitForFunction(() => document.querySelector('.kitchen.is-playing') && document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
  await wait(4000);
};
const where = (name) => p.evaluate((n) => { const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen(); const o = k.scene.getObjectByName(n); if (!o) return null; o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]), seen: o.visible }; }, name);

if (process.env.ONLY !== '2') {
// 1. The first day: more to clear away.
await start(JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, scenes: { opening: 0 }, methods: { espresso: { unlocked: true } } }));
const mess = await dbg((k) => k.world().mess());
const made = mess.filter((m) => /Grime|Bulb|Boards/.test(m.name));
check('grime in four places, two dead bulbs and the boards across the door', made.filter((m) => /Grime/.test(m.name)).length === 4 && made.filter((m) => /Bulb/.test(m.name)).length === 2 && made.some((m) => /Boards/.test(m.name)) && made.every((m) => m.there), made.map((m) => m.name).join());
const boards = made.find((m) => /Boards/.test(m.name));
await dbg((k, c, m) => k.standAt(m.x + 0.8, m.z - 2.6, m.x + 0.6, 1.2, m.z), boards);
await wait(2500);
await shot('x1-boards');
const grime = made.find((m) => /Grime_1/.test(m.name));
await dbg((k, c, m) => k.standAt(m.x + 1.1, m.z + 1.1, m.x, 0, m.z), grime);
await wait(2500);
await shot('x2-grime');
check('a dead bulb hides the lit one', (await where('Cafe_Pendant_0_bulb'))?.seen === false);
await dbg((k, c) => { c.tidy('Cafe_Mess_21_Bulb_0'); c.tidy('Cafe_Mess_22_Boards'); });
await wait(2500);
const after = await dbg((k) => k.world().mess());
check('changed and pulled off: the bulb is lit, the boards are gone, and it is kept', (await where('Cafe_Pendant_0_bulb'))?.seen === true && !after.find((m) => /Boards/.test(m.name)).there
  && await p.evaluate(() => 'tidy:Cafe_Mess_22_Boards' in JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes));

}
if (process.env.ONLY !== '1') {
// 2. The contract refused, the file half made: the board beside Beto, and customers who shake.
const scenes = { opening: 0, envoy: 0, beans: 2, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, summons: 2, file: 0, 'carmen:list': 0, 'vidal:papers': 0 };
const game = (more, proofs, quit) => JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 1.2e9, served: 60, staff: 2, proofs, quit, scenes: { ...scenes, ...more },
  locals: Array(9).fill({ rent: 1, staff: 1, lead: true }), methods: { espresso: { unlocked: true, rig: true, n: 3 } } });
await start(game({}, 2, 7));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.kitchen().scene.getObjectByName('Cafe_FileBoard')?.visible, { timeout: 120000 }).catch(() => {});
const board = await where('Cafe_FileBoard');
check('the cork board stands by the storeroom', board?.seen === true, JSON.stringify(board));
if (board) { await dbg((k, c, b) => k.standAt(b.x + Math.sin(b.yaw) * 1.5, b.z + Math.cos(b.yaw) * 1.5, b.x, 1.4, b.z), board); await wait(3000); await shot('x3-board'); }
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.customers().shaking() > 0, { timeout: 200000 }).catch(() => {});
check('some of the customers shake', (await dbg((k) => k.customers().shaking())) > 0);

if (process.env.ONLY !== '2') {
// 3. The story is out: the television has nothing else.
await start(game({ 'beto:count': 0, scandal: 0 }, 3, 12));
const tv = await where('Cafe_TV_Picture');
if (tv) { await dbg((k, c, t) => k.standAt(t.x + Math.sin(t.yaw) * 2.2, t.z + Math.cos(t.yaw) * 2.2, t.x, t.y, t.z), tv); await wait(5000); await shot('x4-tv'); }
const red = await p.evaluate(() => { const k = document.querySelector('[data-kitchen]').kitchenDebug.kitchen(); const m = k.scene.getObjectByName('Cafe_TV_Picture')?.material?.map?.image; if (!m) return null; const d = m.getContext('2d').getImageData(20, 210, 1, 1).data; return [...d]; });
check('the report is on the television (its red band)', red && red[0] > 150 && red[1] < 80, JSON.stringify(red));
}
}
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
