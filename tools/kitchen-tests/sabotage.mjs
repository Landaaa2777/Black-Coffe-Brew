// The sabotages of the rival and Beto's logistics, over the kitchen: the card of the shop,
// Beto's warning and his scene the first time, a supply cut paid off with K, the inspector
// sent away with a proof, a blackout, and what is saved.
// Usage: node tools/kitchen-tests/sabotage.mjs <outDir> [width height]   (dev server on 5180)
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
// A café a quarter of the way to the takeover: espresso and moka with stations, coins to spend.
const rig = (n) => ({ unlocked: true, rig: true, n });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
  v: 6, savedAt: Date.now(), coins: 1e9, earned: 3e8, lifetime: 3e8, stars: 0, staff: 0, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0, 'call:0': -1 }, logistics: {}, proofs: 0, rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] },
  methods: { espresso: rig(10), pourover: { unlocked: true }, frenchpress: { unlocked: true }, moka: rig(2) },
});
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });
await wait(1200);

/* ---- Beto's logistics ------------------------------------------------------------- */
await click('[data-cafe-open]');
check('the shop has a row for the logistics', /0 of 15 levels · 0 proofs kept/.test(await text('.cafe__shop')), '');
await click('[data-cafe-freight]');
const card = await text('.cafe__freight');
check('its card lists the three lines', /Routes · level 0 of 5/.test(card) && /Stockroom/.test(card) && /Eyes/.test(card) && /15 s of warning/.test(card), card.replace(/\s+/g, ' ').slice(0, 200));
const before = await cafe((c) => c.rate());
await click('[data-freight=routes]');
await click('[data-freight=eyes]');
const after = await cafe((c) => ({ rate: c.rate(), l: c.state().logistics, coins: c.state().coins }));
check('a level of routes: every station earns a tenth more', Math.abs(after.rate / before - 1.1) < 1e-9 && after.l.routes === 1 && after.l.eyes === 1, JSON.stringify(after));
check('and the card says so', /Routes · level 1 of 5/.test(await text('.cafe__freight')) && /Stations earn \+10 %/.test(await text('.cafe__freight')) && /25 s of warning/.test(await text('.cafe__freight')));
await wait(300);
await p.screenshot({ path: `${outDir}/sabotage-logistics.png` });
await key('Escape');
// With the card put away Don Anselmo has a word about the first level bought (cafe.js › advice): it is heard
// out here, since only one scene plays at a time and Beto's comes next.
await listen();

/* ---- A supply cut: Beto warns, explains once, and takes the other road --------------- */
await cafe((c) => { c.sabotage('supply'); c.sabotageTick(0.25); });
// The clock of the café plays his scene as it sees the warning; here it is started by hand.
const kind = await cafe((c) => c.state().sabotage?.kind);
check('a supply cut is announced', kind === 'supply');
await cafe((c) => c.tellBeto('supply'));
check('the first time Beto explains it, with his picture', await listen() === 'beto' && (await cafe((c) => c.state().scenes))['beto:supply'] === 0, JSON.stringify(await cafe((c) => c.state().scenes)));
const warn = await text('[data-cafe-sabotage]');
check('then he warns in one line, with the seconds his eyes give', /^Beto: they cut the supply of Moka pot in \d+ s$/.test(warn), warn);
const calm = await cafe((c) => c.rate());
check('nothing stops during the warning', Math.abs(calm - after.rate) < 1e-9);
await cafe((c) => c.sabotageTick(30));
const cut = await cafe((c) => ({ rate: c.rate(), line: document.querySelector('[data-cafe-sabotage]').textContent }));
check('the stations of the best method stop, and the line says how to answer', cut.rate < calm * 0.5 && /Supply cut: the Moka pot stations are stopped/.test(cut.line) && /K: Beto takes the other road for/.test(cut.line), JSON.stringify(cut));
await wait(300);
await p.screenshot({ path: `${outDir}/sabotage-supply.png` });
const coins = await cafe((c) => c.state().coins);
await key('KeyK');
const paid = await cafe((c) => ({ rate: c.rate(), coins: c.state().coins, proofs: c.state().proofs, on: c.state().sabotage }));
check('K pays Beto: the stations go on and a proof is kept', Math.abs(paid.rate - calm) < 1e-9 && paid.coins < coins && paid.proofs === 1 && !paid.on, JSON.stringify(paid));
check('and it says so', /Sabotage answered: a proof for the file · 1 kept/.test(await text('[data-cafe-proof]')), await text('[data-cafe-proof]'));

/* ---- The inspector --------------------------------------------------------------- */
await cafe((c) => { c.state().scenes['beto:inspector'] = 0; c.sabotage('inspector'); c.sabotageTick(30); });
const visit = await text('[data-cafe-sabotage]');
check('the inspector writes a fine, and a proof can be shown', /The inspector is writing a fine of .+ · K: show him a proof/.test(visit), visit);
const till = await cafe((c) => c.state().coins);
await key('KeyK');
const gone = await cafe((c) => ({ proofs: c.state().proofs, lost: 0, on: c.state().sabotage }));
check('K shows it: no fine, and the proof is spent', gone.proofs === 0 && !gone.on && await cafe((c) => c.state().coins) >= till && /left without his fine/.test(await text('[data-cafe-proof]')), JSON.stringify(gone));
await cafe((c) => { c.sabotage('inspector'); c.sabotageTick(30); });
check('with no proof there is nothing to show', /no proof to show him/.test(await text('[data-cafe-sabotage]')));
await key('KeyK');
const fined = await cafe((c) => { const had = c.state().coins; c.sabotageTick(31); return { lost: had - c.state().coins, on: c.state().sabotage }; });
check('and the fine is paid when he leaves', fined.lost > 0 && !fined.on && /fined the café/.test(await text('[data-cafe-proof]')), JSON.stringify(fined));

/* ---- A blackout -------------------------------------------------------------------- */
await cafe((c) => { c.state().scenes['beto:blackout'] = 0; c.sabotage('blackout'); c.sabotageTick(30); });
const dark = await cafe((c) => ({ rate: c.rate(), line: document.querySelector('[data-cafe-sabotage]').textContent }));
check('in a blackout only the flame brews', dark.rate > 0 && dark.rate < calm && /Blackout: only the flame brews, and its orders pay ×2/.test(dark.line), JSON.stringify(dark));
await wait(300);
await p.screenshot({ path: `${outDir}/sabotage-blackout.png` });
await cafe((c) => c.sabotageTick(200));
check('it passes by itself', await cafe((c) => !c.state().sabotage) && Math.abs(await cafe((c) => c.rate()) - calm) < 1e-9 && /The sabotage is over/.test(await text('[data-cafe-proof]')));

/* ---- The save ---------------------------------------------------------------------- */
await cafe((c) => c.save());
const kept = await saved();
check('the logistics and the proofs are saved; the sabotage is not', kept.v === 9 && kept.logistics.routes === 1 && kept.logistics.eyes === 1 && kept.proofs === 0 && !('sabotage' in kept), JSON.stringify({ l: kept.logistics, p: kept.proofs }));
await click('[data-cafe-open]');
await click('[data-cafe-tales]');
check('the story card keeps what Beto said', /Beto: the supply cut/.test(await text('.cafe__tales')), (await text('.cafe__tales')).replace(/\s+/g, ' ').slice(0, 200));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
