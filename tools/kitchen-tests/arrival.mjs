// The first hour of a new game: the drive down the real street, Don Anselmo at the door with his
// toolbox, the player left outside, a café with no light and no orders, the light board of the
// logistics room, the boards of the front window, and the first order once somebody has asked.
// Usage: node tools/kitchen-tests/arrival.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const shot = async (name) => { if (outDir) await p.screenshot({ path: `${outDir}/arrival-${name}.png` }); };
const talking = () => dbg((k, c) => c.talk.peek());
const caption = () => p.evaluate(() => document.querySelector('[data-film-caption]')?.textContent ?? '');
const eye = () => dbg((k) => { const q = k.kitchen().camera.position; return { x: q.x, y: q.y, z: q.z }; });
// What the card and the line under it say, as the player reads them (not what is hidden).
const card = () => p.evaluate(() => ['.kitchen__card', '[data-kitchen-hint]'].map((q) => document.querySelector(q)?.innerText ?? '').join(' ').replace(/\s+/g, ' ').trim());

await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate(() => localStorage.clear());
await p.goto('http://localhost:5180/kitchen.html', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.world()?.filming(), { timeout: 200000 });

// The night at home is films.mjs: here a key takes them straight to the car.
for (let i = 0; i < 200 && !/out of work/.test(await caption()); i += 1) { if ((await eye()).y < -100) await dbg((k) => k.world().skip()); await wait(500); }
// The drive.
const seen = [], xs = [];
for (let i = 0; i < 120 && !(await talking()); i += 1) {
  const c = await caption(), at = await eye();
  if (c && !seen.includes(c)) { seen.push(c); await shot(`drive-${seen.length}`); }
  if (at.x < -30 && at.y < 3) xs.push(Math.round(at.x));
  if (seen.length >= 5) break;
  await wait(2200);
}
const drive = [/out of work for two years/, /half of these cafés/, /generic franchise coffee/, /one real café left/];
check('the game opens with the drive and its four lines', drive.every((line,i)=>line.test(seen[i])), seen.join(' | '));
check('the aerial shot follows the drive', /above the sea/.test(seen[4]), seen[4]);
check('the drive is down the street of the game', xs.length >= 3 && xs[0] < xs.at(-1) && (await dbg((k) => k.kitchen().hours.lamps)) > 10, JSON.stringify(xs.slice(0, 8)));
await shot('cafe');
for (let i = 0; i < 80 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(1500); }
const first = await talking();
check('Don Anselmo is at the door', first?.name === 'Don Anselmo', JSON.stringify(first).slice(0, 110));
await shot('anselmo');
const said = [];
for (let i = 0; i < 60 && (await talking()); i += 1) { const t = await talking(); if (t?.text && said.at(-1) !== t.text) said.push(t.text); await p.keyboard.press('Enter'); await wait(260); }
check('he hands over the toolbox and never says they will call', said.some((s) => /toolbox/.test(s)) && !said.some((s) => /will call/.test(s)), `${said.length} lines`);
for (let i = 0; i < 240 && (await dbg((k) => k.world().filming())); i += 1) await wait(500);
await wait(600);
const out = await eye(), door = await dbg((k) => { const o = k.kitchen().scene.getObjectByName('anc_door_main'); return o ? o.getWorldPosition(o.position.clone()).z : 10.6; });
check('the film leaves the player outside, in front of the door', !(await dbg((k) => k.world().filming())) && out.z > door + 2 && out.y > 1.2 && out.y < 2.2, JSON.stringify(out));
await shot('outside');

// Shut, with no light and no orders.
const v0 = await dbg((k, c) => { const v = c.view(); return { shut: c.shut(), lit: c.lit(), orders: v.orders.length, hour: v.hour, power: v.power }; });
check('the café is shut: no light, no orders, no day', v0.shut && !v0.lit && v0.orders === 0 && v0.hour === null, JSON.stringify(v0));
const c0 = await card();
check('the card says what is missing, and shows no recipe', /No light/.test(c0) && !/Espresso|Grind/.test(c0), c0.slice(0, 140));
await dbg((k) => k.standAt(0, 6, 0.5, 1.5, 12));
await wait(700); await shot('room-dark');
const boards = await dbg((k) => { const o = k.kitchen().scene.getObjectByName('Cafe_Mess_22_Boards'); if (!o) return null; const q = o.getWorldPosition(o.position.clone()); return { x: q.x, y: q.y, z: q.z, seen: o.visible }; });
const glass = await dbg((k) => { const o = k.kitchen().scene.getObjectByName('Cafe_Front_Glass_2'); if (!o) return null; o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); return { z: bb.max.z, x: (bb.min.x + bb.max.x) / 2 }; });
check('the boards are on the glass of the front, not in the air before it', boards && glass && boards.seen && Math.abs(boards.z - glass.z) < 0.15, JSON.stringify({ boards, glass }));
if (boards) { await dbg((k, c, x, z) => k.standAt(x + 0.4, z + 3, x, 1.45, z), boards.x, boards.z); await wait(500); await shot('boards'); }

// The light board.
const fuse = await dbg((k) => k.world().board());
check('the light board is in the logistics room, with the light off', fuse.there && fuse.power === false && fuse.step === 0 && fuse.x > 5 && fuse.z < -2, JSON.stringify(fuse));
await dbg((k, c, x, z) => k.standAt(x - 0.2, z + 1.3, x, 1.4, z), fuse.x, fuse.z);
await wait(900); await shot('store-dark');
const steps = [];
for (let i = 0; i < 3; i += 1) { await dbg((k) => k.use()); await wait(900); steps.push((await dbg((k) => k.world().board())).step); if (i === 0) await shot('board-open'); }
for (let i = 0; i < 40 && (await dbg((k) => k.world().board())).glow <= 0.9; i += 1) await wait(400);
const lit = await dbg((k, c) => ({ board: k.world().board(), lit: c.lit(), shut: c.shut() }));
check('three goes at it bring the light back', steps.join() === '1,2,3' && lit.board.power === true && lit.lit && lit.board.glow > 0.9, JSON.stringify({ steps, lit }));
check('with light, the café is still shut until the room is clear', lit.shut && /Clear the room/.test(await card()), (await card()).slice(0, 120));
await shot('store-lit');

// All of it cleared, the boards among it: open, and the first order only when somebody has asked. (Piece by piece, by hand: opening.mjs.)
await dbg((k, c) => { for (const m of k.world().mess()) if (!/Boards/.test(m.name)) c.tidy(m.name); });
check('with the boards still up it is shut', await dbg((k, c) => c.shut()));
await dbg((k, c) => c.tidy('Cafe_Mess_22_Boards'));
await wait(600);
const open = await dbg((k, c) => { const v = c.view(); return { shut: c.shut(), quiet: c.quiet(), orders: v.orders.length, hour: v.hour }; });
check('the café opens, and for a moment nobody has ordered', !open.shut && open.quiet && open.orders === 0 && open.hour !== null, JSON.stringify(open));
check('the card says the first customer is on the way', /first customer/.test(await card()), (await card()).slice(0, 120));
let ordered = null;
for (let i = 0; i < 30; i += 1) { await wait(1000); ordered = await dbg((k, c) => ({ quiet: c.quiet(), orders: c.view().orders.length })); if (!ordered.quiet && ordered.orders) break; }
const c1 = await card();
check('then the first order is on the screen, without its recipe', ordered.orders > 0 && !ordered.quiet && !/Grind|Lock/.test(c1), `${JSON.stringify(ordered)} ${c1.slice(0, 120)}`);
await shot('first-order');
await p.keyboard.press('Enter'); await wait(900);
const st = await dbg((k) => k.state());
check('taken, the recipe comes out', Boolean(st.id), JSON.stringify(st).slice(0, 120));
await shot('recipe');
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
