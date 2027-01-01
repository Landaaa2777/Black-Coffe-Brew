// The summons to the tower at eight cafés (world.js › FILMS.summons, cafe.js › pactStep): the
// choice, what the contract takes away, and how it ends.
// Usage: PART=1|2|3 node tools/kitchen-tests/summons.mjs <outDir>   (dev server on 5180)
//   1: refuse. 2: sign, and the three things it takes. 3: the end, and starting again.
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
const shot = async (name) => { if (outDir) await p.screenshot({ path: `${outDir}/${name}.png` }); };
const start = async (save) => {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('black-coffee-brew.cafe', s); }, save);
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-method=espresso]') && document.querySelector('[data-kitchen]')?.kitchenDebug?.phys());
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world()?.loaded());
};
const local = { rent: 1, staff: 1, lead: true };
const game = (scenes = {}) => JSON.stringify({ v: 8, savedAt: Date.now(), coins: 100, earned: 100, lifetime: 5000, served: 60, staff: 2,
  scenes: { opening: 0, envoy: 0, beans: 2, 'tomas:back': 0, 'beto:back': 0, 'rosa:back': 0, 'beto:hello': 0, 'beto:spy': 0, ...scenes },
  locals: Array(7).fill(local), methods: { espresso: { unlocked: true, rig: true, n: 3 } } });
const talking = () => dbg((k, c) => c.talk.peek());
const said = () => p.evaluate(() => document.querySelector('.talk')?.textContent ?? '');
const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.cafe') ?? '{}').scenes ?? {});
const filming = () => dbg((k) => k.world().filming());
// Skips the film on to its scene; a picture on the way, and one at the scene.
const toScene = async (name) => {
  await p.waitForFunction(() => document.querySelector('[data-kitchen]').kitchenDebug.world().filming(), { timeout: 90000 }).catch(() => {});
  for (let i = 0; i < 150 && !(await talking()); i += 1) { if (i === 4) await shot(`${name}-way`); await dbg((k) => k.world().skip()); await wait(2000); }
  await wait(1500);
  await shot(name);
  return said();
};
// Goes on through the lines; answers `reply` when it is asked.
const through = async (reply) => {
  for (let i = 0; i < 80 && await talking(); i += 1) {
    const t = await talking();
    if (t?.asking) { await shot(`s-ask-${reply}`); await p.keyboard.press(`Digit${reply}`); } else await p.keyboard.press('Enter');
    await wait(200);
  }
};
const home = async () => { for (let i = 0; i < 150 && await filming(); i += 1) { await dbg((k) => k.world().skip()); await wait(2000); } };

if (part === 1) {
  await start(game());
  const text = await toScene('s1-room');
  check('eight cafés: the film goes to the tower and ends in a scene of Brandt', /grey suit/.test(text), text.replace(/\s+/g, ' ').slice(0, 80));
  check('the inside of the tower is on the screen', await dbg((k) => Boolean(k.kitchen().scene.getObjectByName('Tower_Inside')?.visible)));
  await through(2);
  await home();
  const s = await stored();
  check('refused: it is kept, and there is no contract', s.summons === 2 && !(await dbg((k, c) => c.state().scenes['pact:1'] !== undefined)), JSON.stringify(s.summons));
  check('back in the café, the tower is put away', !(await dbg((k) => Boolean(k.kitchen().scene.getObjectByName('Tower_Inside')?.visible))) && !(await filming()));
  log.push(`rate refused: ${await dbg((k, c) => c.rate())}`);
}
if (part === 2) {
  await start(game({ summons: 2 }));
  await wait(3000);
  const plain = await dbg((k, c) => c.rate());
  await start(game());
  await toScene('s2-room');
  await through(1);
  await home();
  check('signed: it is kept', (await stored()).summons === 1);
  const rich = await dbg((k, c) => c.rate());
  check('the income doubles', Math.abs(rich / plain - 2) < 0.01, `${plain} -> ${rich}`);
  const titles = ['the money doubled', 'one for the bar in the first crate', 'Lucho doesn’t come'];
  for (let n = 0; n < 3; n += 1) {
    await dbg((k, c) => c.pactOrders(3));
    await p.waitForFunction(() => document.querySelector('[data-kitchen]').cafeDebug.talk.peek(), { timeout: 60000 }).catch(() => {});
    await wait(800);
    const text = await said();
    check(`after three orders, step ${n + 1}: ${titles[n]}`, text.includes(titles[n]), text.replace(/\s+/g, ' ').slice(0, 60));
    await through(1);
    await wait(6000);
  }
  await p.waitForFunction(() => !document.querySelector('[data-kitchen]').kitchenDebug.world().cast().some((x) => x.id === 'lucho' || x.id === 'beto'), { timeout: 120000 }).catch(() => {});
  const s = await stored();
  check('the three are kept', ['pact:1', 'pact:2', 'pact:3'].every((id) => id in s));
  const cast = (await dbg((k) => k.world().cast())).map((x) => x.id);
  check('Beto and the regulars are gone, the bicycle too', !cast.includes('beto') && !cast.includes('lucho') && !(await dbg((k) => Boolean(k.kitchen().scene.getObjectByName('Cafe_Bicycle')?.visible))), cast.join());
  check('machines wait the tables', (await dbg((k) => k.customers().crew())).waiters >= 1);
  await dbg((k) => k.standAt(1.1, 6.0, 1.62, 0, 0));
  await wait(3000);
  await shot('s2-robots');
}
if (part === 3) {
  await start(game({ summons: 1, 'pact:1': 0, 'pact:2': 0, 'pact:3': 0 }));
  await wait(3000);
  await dbg((k, c) => c.pactOrders(3));
  const text = await toScene('s3-message');
  check('the last call: every screen in the café', /Every screen/.test(text), text.replace(/\s+/g, ' ').slice(0, 60));
  await through(1);
  // The tower, the blow, the café that goes on: pictures on the way.
  for (let i = 0; i < 200 && !(await dbg((k, c) => c.ended())); i += 1) { if (i % 12 === 6) await shot(`s3-end-${i}`); await dbg((k) => k.world().skip()); await wait(2000); }
  await wait(1000);
  await shot('s3-card');
  check('it ends on the last card', await dbg((k, c) => c.ended()));
  check('the end is kept', 'pact:end' in (await stored()));
  await p.click('[data-cafe-again]');
  await wait(2500);
  const s = await stored();
  check('starting again: a first day, with nothing signed', !(await dbg((k, c) => c.ended())) && !('summons' in s) && (await dbg((k, c) => c.state().locals.length)) === 0, JSON.stringify(Object.keys(s)));
}
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
