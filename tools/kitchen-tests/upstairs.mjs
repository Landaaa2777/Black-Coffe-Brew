// The floor upstairs, over the kitchen: the bistro sets on the deck of the lookout, the parasols
// open and shut with the floor, a customer who goes up the stairs, is waited on and served at
// the table and leaves again, nobody sent up while it is shut, and the player among the tables.
// Usage: node tools/kitchen-tests/upstairs.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// CHROME_ARGS replaces the graphics flags where Chrome is not on Windows.
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
// The test takes minutes, and a source file saved meanwhile would reload the page under it:
// Vite's own socket never opens here.
await p.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.WebSocket = class extends EventTarget { constructor(url, protocols) { super(); if (protocols !== 'vite-hmr') return new Real(url, protocols); this.readyState = 0; } send() {} close() {} };
});
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(180000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const until = (fn, timeout, ...a) => p.waitForFunction(fn, { timeout, polling: 150 }, ...a).then(() => true, () => false);
const shot = async (name, ...stand) => { if (!outDir) return; await p.evaluate((a) => D.standAt(...a), stand); await wait(500); await p.screenshot({ path: `${outDir}/upstairs-${name}.jpg`, quality: 85 }); };
const near = (a, c, by = 0.02) => Math.abs(a - c) <= by;

const log = [];
let passed = 0, total = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  total++;
  if (good) passed++; else ok = false;
}

try {
// The second café, with the machine its floor upstairs asks for, and one waiter (Tomás is back).
const rig = (n) => ({ unlocked: true, rig: true, n });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
  v: 8, savedAt: Date.now(), coins: 1e6, earned: 3e8, lifetime: 3e8, stars: 0, staff: 1, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0, 'call:0': -1, 'tomas:back': 0 }, logistics: {}, proofs: 0, rep: 80, machine: { model: 1, fittings: 0, best: 1 }, locals: [{ rent: 0, staff: 0, lead: true }],
  rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: rig(10), moka: rig(2) },
});
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 240000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });
await p.evaluate(() => { window.D = document.querySelector('[data-kitchen]').kitchenDebug; });
await p.waitForFunction(() => D.world()?.loaded() && D.customers().loaded() && D.upstairs()?.loaded() === 5, { timeout: 120000 });
// Everybody is watched from the first frame: the height of whoever is on the lookout's stairs
// against the steps under them, how often the waiter is up there, and with the tray.
await p.evaluate(() => {
  const steps = (z) => 3.36 * Math.min(1, Math.max(0, (9.52 - z) / 5.84));
  const on = (q) => q.x >= -6.35 && q.x <= -4.5 && q.z > 3.68 && q.z < 9.52;
  window.W = { off: 0, up: 0, down: 0, waiter: 0, served: 0, tray: 0, low: 0 };
  setInterval(() => {
    const c = D.customers();
    for (const q of [...c.list(), ...c.others()]) {
      if (on(q)) { W.off = Math.max(W.off, Math.abs(q.y - steps(q.z))); if (q.y > 0.3 && q.y < 3.1) W[q.state === 'out' ? 'down' : 'up'] += 1; }
      else if (!/^seat_Up_/.test(q.seat) && q.y !== 0) W.low += 1;         // nobody of the room leaves its floor
    }
    const man = c.waiter();
    if (!man) return;
    if (on(man)) { W.off = Math.max(W.off, Math.abs(man.y - steps(man.z))); if (man.y > 0.3 && man.y < 3.1) W.waiter += 1; }
    if (man.y > 3.35) { W.served += 1; if (man.tray > man.y + 0.8) W.tray += 1; }
  }, 100);
});

/* ---- The furniture ------------------------------------------------------------------- */
const deck = await p.evaluate(() => {
  const k = D.kitchen(), node = (name) => k.scene.getObjectByName(name), c = D.customers();
  return { y: node('Cafe_Upstairs').position.y, paving: node('Lookout_Paving').position.y, table: node('Upstairs_table').count, chair: node('Upstairs_chair').count, mast: node('Upstairs_mast').count,
    open: node('Upstairs_canopy_open').count, shut: node('Upstairs_canopy_shut').count, upper: c.upper(), room: c.seats().length, mixed: c.seats().filter((s) => /^seat_Up_/.test(s.name)).length };
});
const lift = deck.paving;
check('six tables, twelve chairs and six parasols stand on the paving of the deck', deck.y === lift && near(lift, 3.36) && deck.table === 6 && deck.chair === 12 && deck.mast === 6 && deck.open === 6 && deck.shut === 6, JSON.stringify({ ...deck, upper: undefined }));
check('twelve seats upstairs, at the height of the deck, apart from those of the room', deck.upper.length === 12 && deck.upper.every((s) => near(s.y, lift, 1e-6) && near(s.top, 0.46) && near(s.table, 0.74)) && deck.room >= 20 && deck.mixed === 0, JSON.stringify({ upper: deck.upper.length, room: deck.room, mixed: deck.mixed }));
const canvas = () => p.evaluate(() => { const k = D.kitchen(); return { spread: D.upstairs().open(), open: k.scene.getObjectByName('Upstairs_canopy_open').visible, shut: k.scene.getObjectByName('Upstairs_canopy_shut').visible, shade: k.scene.getObjectByName('Upstairs_Shade').material.opacity }; });
await until(() => D.upstairs().open() === 1, 5000);
const spread = await canvas();
check('the floor is open: the parasols stand open and shade the paving', spread.spread === 1 && spread.open && !spread.shut && spread.shade > 0.3, JSON.stringify(spread));

/* ---- The player among the tables ------------------------------------------------------- */
const walk = await p.evaluate(() => {
  const c = D.customers(), seats = c.upper(), tables = [];
  for (let i = 0; i < seats.length; i += 2) tables.push([(seats[i].x + seats[i + 1].x) / 2, (seats[i].z + seats[i + 1].z) / 2]);
  // From the top of the stairs, a step of ten centimetres at a time, wherever the game lets the player stand.
  D.standAt(-5.3, 3.5, 0, 0, 0, true);
  const queue = [[-5.3, 3.5]], seen = new Set();
  for (const [x, z] of queue) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = (Math.round(x * 10) + i) / 10, c = (Math.round(z * 10) + j) / 10, id = a * 10000 + c;
    if (seen.has(id) || a < -6.3 || a > 5.4 || c < 1.95 || c > 10.1) continue;
    seen.add(id);
    if (D.free(a, c)) queue.push([a, c]);
  }
  const reach = (x, z, by) => queue.some(([a, c]) => Math.hypot(a - x, c - z) <= by);
  return {
    tables,
    // Next to every table and every chair, at the door of the residence, before and behind each bench.
    lost: [...tables.map(([x, z]) => ['table', x, z, 0.85]), ...seats.map((s) => [s.name, s.x, s.z, 0.75]),
      ['door', -3.9, 2.3, 0.11], ['bench', -1.5, 8.1, 0.11], ['bench', 2, 8.1, 0.11], ['bench', -1.5, 9.5, 0.11], ['bench', 2, 9.5, 0.11]].filter(([, x, z, by]) => !reach(x, z, by)).map(([name]) => name),
    // Through a table, its mast or a chair: never.
    through: [...tables, ...seats.map((s) => [s.x, s.z])].filter(([x, z]) => D.free(x, z)).length,
    cells: queue.length,
  };
});
check('from the top of the stairs the player reaches every table and chair, the door of the residence and both benches', walk.lost.length === 0 && walk.cells > 2000, JSON.stringify({ lost: walk.lost, cells: walk.cells }));
check('and stands inside no table nor chair', walk.through === 0, String(walk.through));

/* ---- Somebody goes up ------------------------------------------------------------------ */
const people = () => p.evaluate(() => { const c = D.customers(); return { list: c.list(), others: c.others(), upper: c.upper(), waiter: c.waiter() }; });
const first = (await people()).list.find((q) => /^seat_Up_/.test(q.seat));
check('with the floor open, one of the first customers is sent up', Boolean(first), JSON.stringify((await people()).list.map((q) => q.seat)));
const seat = deck.upper.find((s) => s.name === first?.seat);
// From the patio, while they climb.
await until((name) => D.customers().list().some((q) => q.seat === name && q.y > 0.9 && q.y < 2.6), 90000, seat.name);
await shot('stairs', -8.3, 11.3, -5.35, 2.1, 6.6, false);
const sat = await until((name) => D.customers().list().some((q) => q.seat === name && (q.state === 'sit' || q.state === 'asked')), 90000, seat.name);
await wait(700);
const one = (await people()).list.find((q) => q.seat === seat.name);
const climb = await p.evaluate(() => ({ ...W }));
check('they climb the lookout\'s stairs with their feet on the steps', climb.up >= 5 && climb.off < 0.02, JSON.stringify(climb));
check('and sit at their table, at the height of the deck', sat && near(one.y, lift, 1e-6) && Math.hypot(one.x - seat.x, one.z - seat.z) < 0.05, JSON.stringify(one));
const asked = await until((name) => D.customers().list().some((q) => q.seat === name && q.state === 'asked'), 150000, seat.name);
const took = await p.evaluate(() => ({ ...W }));
check('the waiter goes up the same stairs to take the order', asked && took.waiter >= 5 && took.served >= 5 && took.off < 0.02, JSON.stringify(took));

/* ---- Served at the table --------------------------------------------------------------- */
// Theirs is the order in hand: served as if just taken, and the waiter takes the cup up.
const take = async () => { await p.keyboard.press('Enter'); await until(() => document.querySelector('[data-kitchen]').cafeDebug.mood() > 0, 60000); };
await cafe((c) => { c.waited(-3600); c.serve(); });
const cup = await until((name) => D.customers().others().some((q) => q.seat === name && q.cup && q.state === 'has'), 150000, seat.name);
const has = (await people()).others.find((q) => q.seat === seat.name);
const brought = await p.evaluate(() => ({ ...W }));
check('the cup comes up on the tray and is put on the table upstairs', cup && brought.tray >= 5 && near(has.cupY, lift + 0.74, 0.005) && Math.hypot(has.x - seat.x, has.z - seat.z) < 0.05 && near(has.y, lift, 1e-6), JSON.stringify({ has, tray: brought.tray }));
await take();
// The next one up: nobody of those waiting was upstairs any more.
const second = (await people()).list.find((q) => /^seat_Up_/.test(q.seat));
check('once that order is served, the next customer to come goes up', Boolean(second) && second.seat !== seat.name, JSON.stringify((await people()).list.map((q) => q.seat)));
await until((name) => D.customers().list().some((q) => q.seat === name && q.state !== 'in'), 90000, second?.seat);
await wait(1500);
// Seen from the landing and from beside the table: open parasols, people sat with a cup.
await shot('open', -3.75, 2.85, 0.6, lift + 0.7, 6.2, true);
// From the first clear spot round their table, a little to the side they face.
const beside = await p.evaluate((s, y) => {
  for (let n = 0; n < 16; n++) {
    const a = Math.atan2(s.fz, s.fx) + 0.9 + n * Math.PI / 8, x = s.x + s.fx * 0.62 + Math.cos(a) * 1.9, z = s.z + s.fz * 0.62 + Math.sin(a) * 1.9;
    D.standAt(x, z, 0, 0, 0, true);
    if (D.kitchen().camera.position.y > y + 1 && D.free(x, z)) return [x, z];
  }
  return [-3.75, 2.85];
}, seat, lift);
await shot('served', ...beside, seat.x + seat.fx * 0.5, lift + 0.9, seat.z + seat.fz * 0.5, true);
await shot('patio', 0.5, 16.5, 0.5, lift + 1, 6, false);

/* ---- The floor shuts ------------------------------------------------------------------- */
await cafe((c) => c.edit((s) => { s.machine.model = 0; }));
await until(() => D.upstairs().open() === 0, 5000);
const folded = await canvas();
check('the machine no longer keeps up: the parasols are tied down, the furniture stays', folded.spread === 0 && !folded.open && folded.shut && (await people()).upper.length === 12, JSON.stringify(folded));
await wait(400);
await shot('shut', -3.75, 2.85, 0.6, lift + 0.7, 6.2, true);
// Orders go on; the one who went up before it shut is still served up there, and nobody follows.
const were = new Set((await people()).list.map((q) => q.seat));
const strays = [];
for (let i = 0; i < 8 && (await people()).list.some((q) => q.seat === second.seat); i++) {
  await cafe((c) => { c.waited(-3600); c.serve(); });
  await take();
  for (const q of (await people()).list) if (!were.has(q.seat)) { were.add(q.seat); if (/^seat_Up_/.test(q.seat)) strays.push(q.seat); }
}
const late = await until((name) => D.customers().others().some((q) => q.seat === name && q.cup && q.state === 'has'), 150000, second.seat);
const lateCup = (await people()).others.find((q) => q.seat === second.seat);
check('shut with somebody up there: they are still waited on and served at their table', late && near(lateCup.cupY, lift + 0.74, 0.005), JSON.stringify(lateCup));
// The first one finishes the cup and goes down the stairs and away.
const gone = await until((name) => !D.customers().others().some((q) => q.seat === name) && !D.customers().upper().find((s) => s.name === name).taken, 200000, seat.name);
const left = await p.evaluate(() => ({ ...W }));
check('whoever was drinking finishes, and leaves by the stairs, on the steps', gone && left.down >= 5 && left.off < 0.02, JSON.stringify(left));
for (let i = 0; i < 2; i++) {
  await cafe((c) => { c.waited(-3600); c.serve(); });
  await take();
  for (const q of (await people()).list) if (!were.has(q.seat)) { were.add(q.seat); if (/^seat_Up_/.test(q.seat)) strays.push(q.seat); }
}
check('while it is shut nobody is sent up', strays.length === 0 && were.size >= 6, JSON.stringify({ strays, came: were.size }));
check('and nobody of the room ever leaves its floor', left.low === 0, String(left.low));

/* ---- And opens again -------------------------------------------------------------------- */
await cafe((c) => { c.edit((s) => { s.machine.model = 1; }); c.refill(); });
await until(() => D.upstairs().open() === 1, 5000);
await cafe((c) => { c.waited(-3600); c.serve(); });
await take();
await wait(500);
const again = await canvas();
check('the machine bought again: the parasols open and the next customer goes up', again.spread === 1 && again.open && (await people()).list.some((q) => /^seat_Up_/.test(q.seat) && !were.has(q.seat)), JSON.stringify({ again, list: (await people()).list.map((q) => q.seat) }));

/* ---- On foot ---------------------------------------------------------------------------- */
// With the key, straight at a table: held at its edge. Last, because the keys want the mouse.
const [tx, tz] = walk.tables[1];
await p.evaluate((x, z, y) => { D.standAt(x + 1.9, z + 0.75, x, y, z, true); document.querySelector('[data-kitchen-canvas]').requestPointerLock(); }, tx, tz, lift + 1.2);
await wait(300);
await p.keyboard.down('KeyW'); await wait(2500); await p.keyboard.up('KeyW');
const stood = await p.evaluate((x, z) => { const c = D.kitchen().camera.position; return { from: Math.hypot(c.x - x, c.z - z), y: c.y }; }, tx, tz);
check('walking straight at a table stops at its edge, still on the deck', stood.from > 0.6 && stood.from < 1.1 && stood.y > lift + 1, JSON.stringify(stood));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed, total }, errors }, null, 1));
await b.close();
