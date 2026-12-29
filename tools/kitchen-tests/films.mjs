// Two films of the story (idle/world.js): the drive down the avenue of the closed cafés that opens
// the game (PART=1), and what the laboratory of the first tower held (PART=2).
// Usage: PART=1|2 node tools/kitchen-tests/films.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir] = process.argv.slice(2);
const part = Number(process.env.PART) || 1;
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
const talking = () => dbg((k, c) => c.talk.peek());
const caption = () => p.evaluate(() => document.querySelector('[data-film-caption]')?.textContent ?? '');
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.filming(), { timeout: 200000 });
};
// Watches the film without touching it: the captions it shows, a picture now and then.
const watch = async (name, until, most = 60) => {
  const seen = [];
  for (let i = 0; i < most && !(await until()); i += 1) {
    const c = await caption();
    if (await until()) break;          // the film ended while the caption was read: that line is the next film's
    if (c && !seen.includes(c)) { seen.push(c); if (outDir) await p.screenshot({ path: `${outDir}/${name}-${seen.length}.png` }); }
    await wait(2500);
  }
  return seen;
};
if (part === 1) {
  await start(null);
  // The drive is down the street of the game itself (tools/blender/street.py), not a set.
  const eyeX = () => dbg((k) => k.kitchen().camera.position.x);
  // Before the drive the owner wakes at home (fx/apartment.js): a set far below the café, with
  // the bedroom that used to be upstairs. It has no words, and it is gone once the car is moving.
  const home = () => dbg((k) => {
    const s = k.kitchen(), flat = s.scene.getObjectByName('Owner_Flat');
    return { y: Math.round(s.camera.position.y), shown: Boolean(flat?.visible), pieces: ['sofa', 'table', 'tv', 'cover', 'Flat_door_front'].filter((n) => flat?.getObjectByName(n)).length };
  });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.kitchen().scene.getObjectByName('Owner_Flat')?.visible, { timeout: 60000 }).catch(() => {});
  const woke = await home();
  check('a new game opens with the owner waking at home', woke.shown && woke.y < -100 && woke.pieces === 5 && !(await caption()), JSON.stringify(woke));
  if (outDir) { await wait(1800); await p.screenshot({ path: `${outDir}/wake.png` }); }
  await p.waitForFunction(() => document.querySelector('[data-film-caption]')?.textContent, { timeout: 60000 }).catch(() => {});
  const from = await eyeX();
  check('then the drive, down the street of the game', from < -30 && (await dbg((k) => k.kitchen().hours.lamps)) > 10, String(Math.round(from)));
  check('and the flat is put away', !(await home()).shown);
  const seen = await watch('d', async () => Boolean(await talking()) || (await eyeX()) > -20);
  // drive() now has four captions of its own. The aerial shot after it
  // introduces the cliff; verify that transition separately and in order.
  const lines = [/apron/, /Closed, every one/, /same cup/, /One address left/];
  check('the drive says its four lines', lines.every((line, i) => line.test(seen[i])), seen.join(' | '));
  check('the aerial shot introduces the cliff after the drive', /above the sea/.test(seen[4]), seen[4]);
  check('the car comes up the street towards the café', (await eyeX()) > from + 20, `${Math.round(from)} → ${Math.round(await eyeX())}`);
  for (let i = 0; i < 150 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
  const t = await talking();
  check('and the film goes on to Don Anselmo at his door', t?.name === 'Don Anselmo', JSON.stringify(t).slice(0, 90));
}
if (part === 2) {
  await start(JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 1.2e9, served: 60, staff: 2,
    scenes: { opening: 0, envoy: 0, beans: 2, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, summons: 2, file: 0, 'vidal:papers': 0, window: 0 },
    rival: { paid: true, floor: 7, level: 0, age: 0, perks: [] }, locals: Array(9).fill({ rent: 1, staff: 1, lead: true }), methods: { espresso: { unlocked: true, rig: true, n: 3 } } }));
  const seen = await watch('l', async () => Boolean(await talking()), 120);
  const said = seen.filter(Boolean);
  check('back from floor 7: four captions over the plant', said.length === 4 && /laboratory/.test(said[0]) && /Residue/.test(said[3]), `${said.length}: ${said.map((x) => x.slice(0, 30)).join(' | ')}`);
  const t = await talking();
  check('Rosa closes it', t?.name === 'Rosa', JSON.stringify(t).slice(0, 90));
  for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(200); }
  await wait(3000);
  check('it is kept', 'lab' in (await p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.cafe')).scenes)));
}
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
