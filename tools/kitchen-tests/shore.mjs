// The rival's plant on its headland and the window of the room (kitchen/idle/shore.js, world.js):
// the far view comes in after the game is on, the plant stands in it, the shutters open with E
// on a film with nobody speaking, and stay open on another day.
// Usage: node tools/kitchen-tests/shore.mjs <outDir>   (dev server on 5180)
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
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => (outDir ? p.screenshot({ path: `${outDir}/${name}.png` }) : null);
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { if (s) localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
  // The game is on: until then it can still put the player back in the kitchen.
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').classList.contains('is-playing'));
};
const SAVE = JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 100, scenes: { opening: 0 }, methods: { espresso: { unlocked: true } } });
const talking = () => dbg((k, c) => c.talk.peek());

// 1. A game already begun: the kitchen is on before the far view; the plant shows once it is in.
await start(SAVE);
await p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.kitchen().loadLater());
await wait(1500);
const shore = await dbg((k) => k.world().shore());
check('the plant stands on its headland of the cliff once the far view is in', shore.there && shore.x > 200 && shore.y > 20, JSON.stringify(shore));
await dbg((k, c, s) => k.standAt(-3.5, 12.6, s.x, s.y - 40, s.z), shore);
await wait(2500);
await shot('s1-plant-from-terrace');

// 2. The window: shut, E opens it on a film; nobody speaks, the notes say what is seen; it is open after.
const win = await dbg((k) => k.world().window());
check('the room has its shuttered window', win.there === 2 && !win.open, JSON.stringify(win));
const blocked = () => dbg(k => !!k.phys().ray({x:4.72,y:1.61,z:6.34},{x:1,y:0,z:0},1.19));
check('closed shutters block physical objects',await blocked());
await dbg((k,c,w) => k.standAt(w.x-1.1,w.z,w.x,1.6,w.z),win);
check('the player can reach the shutter from the aisle',await dbg((k,c,w)=>k.free(w.x-1.1,w.z),win));
await wait(1500);
await shot('s2-window-shut');
await dbg(k=>{
  window.flight=[];
  const tick=()=>{const {x,y,z}=k.kitchen().camera.position;
    window.flight.push([x,y,z]);
    if (x<10 && window.flight.length<6000) requestAnimationFrame(tick);
  };
  tick();
});
await p.keyboard.press('e');
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 30000 }).catch(() => {});
check('E at the window starts its film', await dbg((k) => k.world().filming()));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().window().u > 0.98, { timeout: 120000 }).catch(() => {});
await wait(4000);
await shot('s3-window-film');
await p.waitForFunction(()=>window.flight.at(-1)[0]>10,{timeout:60000});
const route=await p.evaluate(()=>window.flight.filter(([x])=>x>5.05 && x<8.3));
check('the camera clears the lintel and the canopy',
  route.length>0 && route.every(([x,y,z])=>z<6.95 && (x>5.5 || (y>1.13 && y<2.2))), JSON.stringify(route.at(0)));
check('the dismantled barrier and folded leaves leave the opening free',!(await blocked()));
for (let i = 0; i < 150 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
await wait(1500);
await shot('s4-window-talk');
const said = await talking();
check('nobody speaks: the notes say what is out there', Boolean(said) && !said.name && /shutters/.test(said.text), JSON.stringify(said));
for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(150); }
await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 60000 }).catch(() => {});
check('the film ends and the window stays open', !(await dbg((k) => k.world().filming())) && (await dbg((k) => k.world().window())).open);
await dbg((k, c, w, s) => k.standAt(w.x + 1.2, w.z, s.x, s.y - 60, s.z), win, shore);
await wait(2500);
await shot('s5-window-open');
check('it is kept in the save', await p.evaluate(() => 'window' in (JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes ?? {})));

// 3. Another day: open from the start, and E there does nothing more.
const kept = await p.evaluate(() => localStorage.getItem('black-coffee-brew.cafe'));
await start(kept);
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().window().open, { timeout: 60000 }).catch(() => {});
check('on another day the window is open already', (await dbg((k) => k.world().window())).open);
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
