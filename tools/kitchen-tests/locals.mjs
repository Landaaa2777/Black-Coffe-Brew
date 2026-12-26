// The cafés left behind, over the kitchen: opening a new café leaves the old one open, its
// rent comes in, its card, sending somebody to take charge, trouble there stops the rent
// until Beto is sent, and what is saved.
// Usage: node tools/kitchen-tests/locals.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// CHROME_ARGS replaces the graphics flags where Chrome is not on Windows.
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(120000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(a)})`);
const text = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return el && !el.hidden ? el.textContent.replace(/\s+/g, ' ') : ''; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}

try {
// A café with stations and four people, enough earned to open a new one.
const rig = (n) => ({ unlocked: true, rig: true, n });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), KEY, {
  v: 8, savedAt: Date.now(), coins: 1e6, earned: 5e9, lifetime: 5e9, stars: 0, staff: 4, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0, 'call:0': -1, 'beto:locals': 0 }, logistics: {}, proofs: 0, rep: 0, machine: {}, locals: [],
  rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] }, methods: { espresso: rig(20), moka: rig(5) },
});
await p.goto('http://localhost:5180/kitchen.html', { waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });
await wait(1200);

/* ---- Leaving a café ---------------------------------------------------------------- */
await click('[data-cafe-open]');
check('with no café left the shop has no row for them', !/Your cafés/.test(await text('.cafe__shop')));
await p.keyboard.press('Escape');
const was = await cafe((c) => c.rate());
await cafe((c) => c.newCafe());
await wait(600);
const left = await cafe((c) => ({ rate: c.rate(), locals: c.state().locals, staff: c.state().staff, coins: c.state().coins }));
check('the café left stays open: its rent comes in at once, its four people stay there', left.locals.length === 1 && Math.abs(left.rate / was - 0.01) < 1e-6 && left.locals[0].staff === 4 && left.locals[0].lead && left.staff === 0, JSON.stringify(left));
const grew = await p.waitForFunction((had) => document.querySelector('[data-kitchen]').cafeDebug.state().coins > had, { timeout: 30000 }, left.coins).then(() => true, () => false);
check('the coins grow with nothing bought here', grew);

/* ---- Its card, and somebody in charge ------------------------------------------------ */
await cafe((c) => { c.edit((s) => { s.coins = 1e7; s.locals.push({ rent: 50, staff: 0, lead: false }); s.staff = 1; }); });
await click('[data-cafe-open]');
check('the shop has a row for them', /Your cafés ?2 cafés · .* a second of rent · 4 people/.test(await text('.cafe__shop')), (await text('.cafe__shop')).slice(0, 400));
await click('[data-cafe-chain]');
const card = await text('.cafe__chain');
check('the card lists each: its rent, its people, who is in charge', /Café 2.*25\.0 a second of rent · 0 people · nobody in charge: it pays half/.test(card) && /Café 1.*4 people · somebody is in charge/.test(card), card.slice(0, 400));
await click('[data-lead="1"]');
const led = await cafe((c) => ({ x: c.state().locals[1], staff: c.state().staff }));
check('one of your people sent to take charge: it pays whole', led.x.lead && led.x.staff === 1 && led.staff === 0 && /Café 2.*50\.0 a second of rent · 1 person · somebody is in charge/.test(await text('.cafe__chain')), JSON.stringify(led));
await wait(300);
await p.screenshot({ path: `${outDir}/locals-card.png` });
await p.keyboard.press('Escape');

/* ---- Trouble there ------------------------------------------------------------------- */
const whole = await cafe((c) => c.rate());
await cafe((c) => { c.sabotage('locals'); c.sabotageTick(0.25); });
check('Beto warns of trouble at the cafés left', /Beto: trouble at the cafés you left, in \d+ s/.test(await text('[data-cafe-sabotage]')), await text('[data-cafe-sabotage]'));
await cafe((c) => c.sabotageTick(15));
const stopped = await cafe((c) => c.rate());
check('while it lasts no rent comes in', stopped === 0 && /no rent comes in · \d+ s · K: send Beto round/.test(await text('[data-cafe-sabotage]')), `${whole} → ${stopped} · ${await text('[data-cafe-sabotage]')}`);
const coins = await cafe((c) => c.state().coins);
await click('[data-cafe-sabotage]');
await wait(300);
const back = await cafe((c) => ({ rate: c.rate(), coins: c.state().coins, proofs: c.state().proofs, on: c.state().sabotage, n: c.state().locals.length }));
check('Beto sent: the rent is back, it cost nothing, a proof is kept, no café is lost', back.rate === whole && back.coins >= coins && back.proofs === 1 && !back.on && back.n === 2, JSON.stringify(back));

/* ---- The save ------------------------------------------------------------------------- */
await cafe((c) => c.save());
const kept = await saved();
check('the cafés left are saved', kept.v === 8 && kept.locals.length === 2 && kept.locals[1].lead === true && kept.locals[0].staff === 4, JSON.stringify(kept.locals));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
