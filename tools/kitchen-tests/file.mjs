// The file against the first company (cafe.js, economy.js › fileParts): after the contract is
// refused its parts come one by one, the story goes out, and only then the company can be bought.
// Usage: node tools/kitchen-tests/file.mjs <outDir>   (dev server on 5180)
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
const talking = () => dbg((k, c) => c.talk.peek());
const said = () => p.evaluate(() => document.querySelector('.talk')?.textContent ?? '');
const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.cafe') ?? '{}').scenes ?? {});
const through = async () => { for (let i = 0; i < 80 && await talking(); i += 1) { await p.keyboard.press('Enter'); await wait(200); } };
const scene = async (words, name, shot) => {
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.talk.peek(), { timeout: 240000 }).catch(() => {});
  await wait(800);
  let text = await said();
  // Something else may be said first (a sabotage, a call): it is heard out, and the scene comes after.
  for (let i = 0; i < 3 && !words.test(text); i += 1) {
    await through();
    await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.talk.peek(), { timeout: 240000 }).catch(() => {});
    await wait(800);
    text = await said();
  }
  if (shot && outDir) await p.screenshot({ path: `${outDir}/${shot}.png` });
  check(name, words.test(text), text.replace(/\s+/g, ' ').slice(0, 70));
  await through();
};
// Talks to somebody. They do not answer while another scene is on (a sabotage that Beto warns of): that one is heard out first.
const talkTo = async (who) => { for (let i = 0; i < 20 && !(await dbg((k, c, w) => !k.world().filming() && c.talkTo(w), who)); i += 1) { await through(); await wait(500); } };
const can = () => dbg((k, c) => { let ok; c.edit((s, E) => { ok = E.canTakeover(s); }); return ok; });

// Ten cafés, half the market, the contract refused: nothing of the file yet.
const save = JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 1.2e9, served: 60, staff: 2,
  scenes: { opening: 0, envoy: 0, beans: 2, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, 'carmen:hello': 0, 'lucho:hello': 0, summons: 2 },
  locals: Array(9).fill({ rent: 1, staff: 1, lead: true }), methods: { espresso: { unlocked: true, rig: true, n: 3 } } });
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('black-coffee-brew.cafe', s); }, save);
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());

await scene(/you told him no/, 'refused: Beto starts the file');
check('half the market and ten cafés are not enough', (await can()) === false);
// Mr. Vidal comes back with his papers, on a film of his own.
await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 90000 }).catch(() => {});
for (let i = 0; i < 150 && !(await talking()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
await wait(1200);
if (outDir) await p.screenshot({ path: `${outDir}/f1-vidal.png` });
const vidal = await said();
check('Mr. Vidal comes back with his papers', /I wasn’t here/.test(vidal), vidal.replace(/\s+/g, ' ').slice(0, 70));
await through();
for (let i = 0; i < 150 && await dbg((k) => k.world().filming()); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); }
// Beto and Doña Carmen give theirs when they are talked to.
await talkTo('beto');
await scene(/I count sacks/, 'Beto gives his counts');
await talkTo('carmen');
await scene(/collecting proof against those people/, 'Doña Carmen gives her list');
const s1 = await stored();
check('the three are kept', ['vidal:papers', 'beto:count', 'carmen:list'].every((id) => id in s1), Object.keys(s1).join());
check('the story is not out before the file is complete', !('scandal' in s1) && (await can()) === false);
// The shop shows the file.
await dbg((k, c) => c.edit((s) => { s.proofs = 2; s.quit = 5; }));
await p.keyboard.press('KeyB');
await wait(1500);
const shop = await p.evaluate(() => document.body.textContent);
check('the shop shows the file and what the purchase needs', /The file/.test(shop) && /10 of 10 cafés/.test(shop) && /2 of 3/.test(shop) && /5 of 12/.test(shop), (shop.match(/The file.{0,160}/) ?? [''])[0]);
if (outDir) await p.screenshot({ path: `${outDir}/f2-shop.png` });
await p.keyboard.press('KeyB');
await wait(800);
// The last proofs and the last customers: the story goes out, and the company can be bought.
await dbg((k, c) => c.edit((s) => { s.proofs = 3; s.quit = 12; }));
await scene(/holding a school notebook up to the camera/, 'the file complete: the story is on television', 'f3-news');
await wait(1500);
// On a slow machine the rival has grown meanwhile: the market is put back, the file is what is tested.
const share = await dbg((k, c) => { let v; c.edit((s, E) => { v = E.marketShare(s); s.lifetime = Math.max(s.lifetime, E.rivalWorth(s) * 10); }); return v; });
const kept = 'scandal' in (await stored()), buy = await can();
check('it is kept, and now the company can be bought', kept && buy === true, JSON.stringify({ kept, buy, share }));
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
