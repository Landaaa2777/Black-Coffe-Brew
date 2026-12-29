// Harder customers, over the kitchen: a longer queue with reputation, orders with a condition,
// the critic, Beto on the infiltrators, looking at a customer (V) and turning them away (N),
// an infiltrator served, a person turned away, and the customer who leaves unpaid.
// Usage: node tools/kitchen-tests/guests.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// CHROME_ARGS replaces the graphics flags where Chrome is not on Windows.
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
// Beto's scenes are wanted here: they start by themselves.
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(120000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const text = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.hidden ? el.textContent : ''; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const key = async (code) => { await p.keyboard.press(code); await wait(80); };
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
// Beto's scene, read to its end. Says who spoke.
async function listen() {
  await p.waitForFunction(() => document.querySelector('.talk') && !document.querySelector('.talk').hidden, { timeout: 15000 }).catch(() => {});
  const who = await p.evaluate(() => document.querySelector('.talk [data-who]')?.dataset.who ?? '');
  for (let i = 0; i < 30 && await cafe((c) => Boolean(c.talk.peek())); i++) await key('Enter');
  return who;
}

try {
// A café the rival has noticed (so that it sends infiltrators), with reputation 2.
const rig = (n) => ({ unlocked: true, rig: true, n });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
  v: 8, savedAt: Date.now(), coins: 1e6, earned: 3e8, lifetime: 3e8, stars: 0, staff: 0, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0, 'call:0': -1 }, logistics: {}, proofs: 0, rep: 80, machine: {}, locals: [],
  rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: rig(10), moka: rig(2) },
});
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });

/* ---- Beto, once ---------------------------------------------------------------------- */
check('Beto says by himself how to tell an infiltrator, once', await listen() === 'beto' && (await cafe((c) => c.state().scenes))['beto:spy'] === 0, JSON.stringify(await cafe((c) => c.state().scenes)));
await wait(600);
const plain = (cond = null, signs = [false, false, false], kind = 'plain') => ({ kind, cond, signs });

/* ---- The queue ----------------------------------------------------------------------- */
const rail = () => p.evaluate(() => document.querySelectorAll('[data-ticket]').length);
check('three tickets at reputation 2, each with somebody behind', await rail() === 3 && (await cafe((c) => c.guests())).every((g) => g && g.signs.length === 3), JSON.stringify(await cafe((c) => c.guests())));
await cafe((c) => { c.edit((s) => { s.rep = 150; }); c.refill(); });
check('four at reputation 3', await rail() === 4);
await cafe((c) => { c.edit((s) => { s.rep = 525; }); c.refill(); });
check('five at reputation 6', await rail() === 5 && await cafe((c) => c.tickets().length) === 5);
await wait(300);
await p.screenshot({ path: `${outDir}/guests-rail.png` });
await cafe((c) => { c.edit((s) => { s.rep = 80; }); });

/* ---- An order with a condition -------------------------------------------------------- */
// Served as if just taken, so that the tip is whole whatever the page took to load.
const serve = (g) => cafe((c, g) => { c.guest(g); const s = c.state(), had = { coins: s.coins, rep: s.rep, age: s.rival.age, proofs: s.proofs }; const line = document.querySelector('[data-ticket="0"]').textContent; c.waited(-3600); c.serve(); return { line, coins: s.coins - had.coins, rep: s.rep - had.rep, age: s.rival.age - had.age }; }, g);
const next = async () => { await key('Enter'); await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 60000 }).catch(() => {}); };
const usual = await serve(plain());
await next();
const togo = await serve(plain('togo'));
check('a ticket says its condition, and it pays what the condition says', /To go/.test(togo.line) && !/To go|Double|Critic/.test(usual.line) && Math.abs(togo.coins / usual.coins - 1.2) < 0.05 && togo.rep === 2, JSON.stringify({ usual, togo }));
await next();

/* ---- The critic ------------------------------------------------------------------------ */
const critic = await serve(plain(null, [false, false, false], 'critic'));
check('the critic shows on the ticket; a perfect cup gives fifteen of reputation', /Critic/.test(critic.line) && critic.rep === 15 && /The critic writes about a perfect cup: reputation \+15/.test(await text('[data-cafe-proof]')), JSON.stringify(critic) + await text('[data-cafe-proof]'));
await next();

/* ---- Looking, and turning away --------------------------------------------------------- */
await cafe((c) => c.guest({ kind: 'spy', cond: null, signs: [true, false, true] }));
check('an infiltrator does not show on its ticket; the till offers to look', !/Critic|infiltrator/i.test(await text('[data-ticket="0"]')) && /V: look at the customer in front/.test(await text('[data-cafe-look-hint]')), await text('[data-ticket="0"]'));
await key('KeyN');
check('N does nothing before looking', await cafe((c) => c.state().proofs) === 0);
await key('KeyV');
const seen = await text('[data-cafe-look]');
check('V shows the three signs: two of them odd', /Has not blinked once\./.test(seen) && /Asks for the usual, not too hot\./.test(seen) && /Holds the exact coins before hearing the price\./.test(seen) && /N: turn away · V: close/.test(seen), seen);
await wait(300);
await p.screenshot({ path: `${outDir}/guests-look.png` });
const before = await cafe((c) => ({ rep: c.state().rep, served: c.state().served, coins: c.state().coins, first: c.tickets().length }));
await key('KeyN');
const caught = await cafe((c) => ({ rep: c.state().rep, proofs: c.state().proofs, served: c.state().served, looking: c.looking() }));
check('turned away: a proof, reputation, nothing served, the next steps up', caught.proofs === 1 && caught.rep - before.rep === 5 && caught.served === before.served && !caught.looking && await rail() === 3 && /An infiltrator of MegaBrew Corp\.: Beto keeps the proof\./.test(await text('[data-cafe-proof]')), JSON.stringify(caught) + await text('[data-cafe-proof]'));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 60000 }).catch(() => {});

// A person with one odd habit, turned away by mistake.
await cafe((c) => { c.edit((s) => { s.rep = 100; }); c.guest({ kind: 'plain', cond: null, signs: [false, true, false] }); });
await key('KeyV');
check('a person can have one odd habit', /Blinks\./.test(await text('[data-cafe-look]')) && /Asks for exactly 36 millilitres\./.test(await text('[data-cafe-look]')));
await key('KeyV');
check('V closes it again', await text('[data-cafe-look]') === '');
await key('KeyV');
await key('KeyN');
const wrong = await cafe((c) => ({ rep: c.state().rep, proofs: c.state().proofs }));
check('a person turned away costs reputation', wrong.rep === 90 && wrong.proofs === 1 && /That was a real customer/.test(await text('[data-cafe-proof]')), JSON.stringify(wrong));
await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 60000 }).catch(() => {});

// An infiltrator served.
const spy = await serve({ kind: 'spy', cond: null, signs: [true, true, true] });
check('an infiltrator served pays, and the rival gets two minutes ahead', spy.coins > 0 && Math.abs(spy.age - 120) < 5 && /You served an infiltrator of MegaBrew Corp\.: it left/.test(await text('[data-cafe-proof]')), JSON.stringify(spy));
await next();

/* ---- The customer who leaves ------------------------------------------------------------ */
await cafe((c) => { c.guest(null); c.justTaken(); c.tired(20); });
check('at reputation 2 they wait too, for longer', await cafe((c) => c.mood()) > 0);
await cafe((c) => { c.edit((s) => { s.rep = 160; }); c.guest(null); c.justTaken(); });
const had = await cafe((c) => ({ coins: c.state().coins, served: c.state().served, rep: c.state().rep }));
check('at reputation 3 they wait at first', await cafe((c) => { c.tired(20); return c.mood(); }) > 0);
await cafe((c) => c.tired(3600));
const left = await cafe((c) => ({ coins: c.state().coins, served: c.state().served, rep: c.state().rep, lost: c.state().shift.lost }));
// Nothing is taken there and then: it is a complaint, and the reputation feels it when the till is counted.
check('past four pars the customer leaves without paying: a complaint for the closing', left.served === had.served && left.rep === had.rep && left.lost === 1 && left.coins - had.coins < 5000 && /left without paying.*complaint/.test(await text('[data-cafe-proof]')), JSON.stringify({ had, left }) + await text('[data-cafe-proof]'));
// The next order stays on the screen until it is taken: no clock runs meanwhile.
const held = await cafe((c) => c.mood()) === 0;
await key('Enter');
const back = await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, { timeout: 60000 }).then(() => true, () => false);
check('and the next order waits to be taken', held && back && await rail() === 4);
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
