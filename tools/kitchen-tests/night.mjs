// The night shift (config.js › NIGHT; cafe.js › stayOpen): with its upgrade, the till counted offers
// to stay open. Most of the lamps go out, the rail is short, an order gives twice the reputation
// and nobody is at the counter for a while after each one; Inés sits at the bar and the regulars of
// the day have gone home. And the talks of the regulars (story.js › REGULARS.talks): Rosa behind the
// bar, one talk for each share of the market and one a day; Ofelia comes down with her lot.
// Usage: node tools/kitchen-tests/night.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { NIGHT, TALKS, REP } from '../../kitchen/idle/config.js';
import { REGULARS } from '../../kitchen/idle/story.js';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more === '' ? '' : `: ${more}`}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const dbg = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const there = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return Boolean(el) && !el.closest('[hidden]'); }, sel);
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const shot = (name) => (outDir ? p.screenshot({ path: `${outDir}/${name}.png` }) : null);
const who = () => dbg((k) => k.world().cast());
const talking = () => dbg((k, c) => c.talk.peek());
const through = async () => { for (let i = 0; i < 40 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(150); } };
const said = () => p.evaluate(() => document.querySelector('.talk')?.textContent ?? '');
const comes = (id, yes = true) => p.waitForFunction((i, y) => document.querySelector('[data-kitchen]').kitchenDebug.world().cast().some((x) => x.id === i && (x.state === 'sit' || !y)) === y, { timeout: 60000 }, id, yes).then(() => true, () => false);
// Stand in front of somebody, look at them, and press E.
// Closing time waits for the order in hand: serve it, then run the clock to the end of the day.
const dayEnds = async () => { await dbg((k, c) => { if (c.mood() > 0) { c.justTaken(); c.serve(); } }); await wait(400); await dbg((k, c) => c.day(1e6)); await wait(900); };
const ask = async (at, dx, dz) => { await dbg((k, c, l, x, z) => k.standAt(l.x + x, l.z + z, l.x, 1.2, l.z), at, dx, dz); await wait(1500); await dbg((k) => k.use()); await wait(1500); };

// A café with its people back, a clean room and the upgrade «Night shift».
const tidy = Object.fromEntries(['1_SheetA', '1_SheetB', '1_Boxes', '2_Newspapers', '2_SheetTable', '3_Corner', '3_SheetBar'].map((n) => [`tidy:Cafe_Mess_${n}`, 0]));
const game = (more = {}) => ({
  v: 8, savedAt: Date.now(), coins: 1e6, earned: 1e6, lifetime: 100, stars: 0, staff: 2, branches: 0, tech: ['grinder', 'night'], served: 20, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, ...tidy }, logistics: {}, proofs: 0, rep: 0, machine: {}, locals: [],
  rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: { unlocked: true, rig: true, n: 10 } }, ...more,
});
async function start(save) {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('.kitchen.is-playing') && document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
  await wait(3000);
}

try {
  /* ---- 1. The night shift ------------------------------------------------ */
  await start(game());
  await dbg((k, c) => c.day(0));
  check('Don Lucho is at the bar by day', await comes('lucho'));
  check('by day the lamps are on', await dbg((k) => k.world().shade()) < 0.01);
  await shot('night-0-day');
  await dayEnds();
  check('the till is counted, and it offers the night shift', await there('.cafe__books [data-cafe-tomorrow]') && await there('.cafe__books [data-cafe-night]'));
  await shot('night-1-till');
  const rail = await dbg((k, c) => c.tickets().length);
  check('the button keeps the café open: it is night', await click('[data-cafe-night]') && await dbg((k, c) => c.state().shift.night === 1 && !c.closing()));
  await wait(800);
  check('the part of the day is the night', await p.evaluate(() => document.querySelector('[data-kitchen]').dataset.phase) === 'night' && /Night/.test(await p.evaluate(() => document.querySelector('.cafe__day')?.textContent ?? '')));
  const now = await dbg((k, c) => c.tickets().length);
  check(`the rail is short: ${NIGHT.queue} tickets`, now === NIGHT.queue && rail > NIGHT.queue, `${rail} → ${now}`);
  check('a night under way is saved', (await saved()).shift.night === 1);
  // They go down little by little, and by frames: a slow machine needs longer.
  let shade = 0;
  for (let i = 0; i < 60 && Math.abs(shade - NIGHT.dark) >= 0.03; i += 1) { await wait(500); shade = await dbg((k) => k.world().shade()); }
  check('most of the lamps are out', Math.abs(shade - NIGHT.dark) < 0.03, shade);
  await shot('night-2-kitchen');
  check('Inés comes in and sits at the bar', await comes('ines'));
  check('Don Lucho has gone home', await comes('lucho', false));
  const ines = (await who()).find((x) => x.id === 'ines');
  if (ines) {
    await ask(ines, 1.3, 0.2);
    await shot('night-3-ines');
    check('E in front of her: she tells who she is, with her face', /Inés/.test(await said()) && await p.evaluate(() => Boolean(document.querySelector('.talk__photo')?.src.startsWith('data:image'))), (await said()).slice(0, 60));
    await through();
    check('her first talk is kept', 'ines:hello' in (await saved()).scenes);
  }
  // An order by night: twice the reputation, and then nobody for a while.
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 40000 }).catch(() => {});
  const rep = await dbg((k, c) => c.state().rep);
  await dbg((k, c) => { c.justTaken(); c.serve(); });
  await wait(400);
  const gave = (await dbg((k, c) => c.state().rep)) - rep;
  check('an order served by night gives twice the reputation', gave === (REP.order + REP.full) * NIGHT.rep, gave);
  check('nobody is at the counter for a while', await dbg((k, c) => c.quiet() && c.lull()));
  await p.keyboard.press('Enter'); await wait(500);
  check('and the card says so', /Nobody at the counter/.test(await p.evaluate(() => document.querySelector('[data-kitchen]').textContent)));
  await shot('night-4-lull');
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').cafeDebug.quiet(), { timeout: (NIGHT.gap + 20) * 1000 }).catch(() => {});
  check('then the next one comes', await dbg((k, c) => !c.quiet() && !c.lull()));
  // The night ends as a day does: the till, with no second night, and the morning.
  await dayEnds();
  check('the night over, the till is counted again, with no other night to ask for', await there('.cafe__books [data-cafe-tomorrow]') && !(await there('.cafe__books [data-cafe-night]')));
  await click('[data-cafe-tomorrow]');
  await wait(800);
  check('the next day opens in the morning, by day', await dbg((k, c) => c.state().shift.day === 2 && c.state().shift.night === 0 && c.view().night === 0) && await p.evaluate(() => document.querySelector('[data-kitchen]').dataset.phase) === 'morning');
  check('Don Lucho is back, and Inés has gone', await comes('lucho') && await comes('ines', false));
  await wait(3000);
  check('the lamps are on again', await dbg((k) => k.world().shade()) < 0.05);

  /* ---- 2. The talks of the regulars --------------------------------------- */
  await start(game());
  await dbg((k, c) => c.day(0));
  const rosa = await dbg((k) => k.customers().baristaAt());
  check('Rosa is behind the bar of the room', Boolean(rosa), JSON.stringify(rosa));
  const talk = async () => { await dbg((k, c, l) => k.standAt(l.x + Math.sin(l.yaw) * 1.5, l.z + Math.cos(l.yaw) * 1.5, l.x, 1.4, l.z), rosa); await wait(1200); await dbg((k) => k.use()); await wait(1500); const at = await talking(); const text = await said(); await through(); await wait(500); return at ? text : ''; };
  if (rosa) {
    check('E in front of her: a word from Rosa', (await talk()).includes(REGULARS.rosa.first.lines[0][1]));
    await shot('night-5-rosa');
    check('with little of the market, she has only a line about the water', (await talk()).includes(REGULARS.rosa.dirty[0].lines[0][1]) && !('rosa:talk:0' in (await saved()).scenes), await dbg((k, c) => c.share()));
    await dbg((k, c, f) => c.edit((s, E) => { s.lifetime = E.rivalWorth(s) * f / (1 - f); }), (TALKS[0] + TALKS[1]) / 2);
    const before = await dbg((k, c) => c.state().rep);
    check('past the first share of the market, the first talk', (await talk()).includes(REGULARS.rosa.talks[0].lines[0][1]) && 'rosa:talk:0' in (await saved()).scenes);
    check('a talk heard gives reputation', (await dbg((k, c) => c.state().rep)) - before === REP.talk, REP.talk);
    await dbg((k, c, f) => c.edit((s, E) => { s.lifetime = E.rivalWorth(s) * f / (1 - f); }), (TALKS[1] + TALKS[2]) / 2);
    check('one talk a day: the next one waits', !(await talk()).includes(REGULARS.rosa.talks[1].lines[0][1]) && !('rosa:talk:1' in (await saved()).scenes));
    await dbg((k, c) => c.edit((s) => { s.shift.day += 1; }));
    check('the next day, the second talk', (await talk()).includes(REGULARS.rosa.talks[1].lines[0][1]) && 'rosa:talk:1' in (await saved()).scenes);
    await dbg((k, c) => c.edit((s) => { s.shift.day += 1; }));
    check('the third asks for more of the market', !(await talk()).includes(REGULARS.rosa.talks[2].lines[0][1]));
  }
  // Ofelia comes down with her lot, and goes when the day is over.
  check('before the lot, Ofelia is not in the room', !(await who()).some((x) => x.id === 'ofelia'));
  await dbg((k, c) => c.lot());
  check('the lot comes, and Ofelia with it', await dbg((k, c) => c.grower()) && await comes('ofelia'));
  const ofelia = (await who()).find((x) => x.id === 'ofelia');
  if (ofelia) {
    await ask(ofelia, -1.3, 0.9);
    await shot('night-6-ofelia');
    check('she tells who she is', (await said()).includes(REGULARS.ofelia.first.lines[0][1]) && Boolean(await talking()), (await said()).trim().slice(0, 60));
    await through();
  }
  await dayEnds();
  await click('[data-cafe-tomorrow]');
  check('the day over, she has gone back up the valley', await comes('ofelia', false) && !(await dbg((k, c) => c.grower())));
} catch (err) { check('the test ran to its end', false, String(err.message).slice(0, 200)); }
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
