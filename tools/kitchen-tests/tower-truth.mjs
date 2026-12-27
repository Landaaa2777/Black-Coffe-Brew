// The last tower (tower/game.js › reveal): Hugo Brandt falls once, gets up as what he is, and only
// then is down for good. In the other three he falls once, as before.
// Usage: node tools/kitchen-tests/tower-truth.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
const [outDir] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
p.on('pageerror', (e) => errors.push(String(e.message)));
await p.setViewport({ width: 1280, height: 720 });
p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(240000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tower = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-tower]').towerDebug, ...${JSON.stringify(a)})`);
const open = async (level) => {
  await p.goto(`http://localhost:5180/tower.html?floor=10&level=${level}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-tower]')?.towerDebug?.mode() === 'intro');
  await tower((d) => { d.start(); d.alone(); d.move(0, 11); });
};
// The last company.
await open(3);
const first = await tower((d) => { const max = d.enemies()[0].hp; d.hit(0, 1e9); d.step(0.1); const e = d.enemies()[0]; return { max, hp: e?.hp, state: e?.state, mode: d.mode(), said: d.said() }; });
check('his health runs out, and he is not down: he gets up with part of it', first.hp > 0 && Math.abs(first.hp / first.max - 0.6) < 0.01 && first.state === 'down' && first.mode === 'play', JSON.stringify({ hp: first.hp, max: first.max, state: first.state }));
const safe = await tower((d) => { d.hit(0, 1e9); d.step(0.1); return d.enemies()[0]?.hp; });
check('nothing hurts him while he gets up', safe === first.hp, String(safe));
const spoke = await tower((d) => { const seen = []; for (let k = 0; k < 300; k += 1) { d.step(1 / 60); const s = d.said().now?.text; if (s && !seen.includes(s)) seen.push(s); } return { seen, state: d.enemies()[0]?.state }; });
check('he speaks with the voice of the ads', spoke.seen.some((s) => /taste that never changes/.test(s)), spoke.seen.join(' | '));
check('and then he fights again', spoke.state && spoke.state !== 'down', String(spoke.state));
await wait(500);
if (outDir) { await tower((d) => { const e = d.enemies()[0]; d.move(e.x, e.z + 4); d.look(e.x, e.z, 1.9); d.step(0.02); }); await wait(1500); await p.screenshot({ path: `${outDir}/t-metal.png` }); }
const last = await tower((d) => { d.heal(); d.hit(0, 1e9); d.step(0.1); const left = d.enemies().length; const seen = []; for (let k = 0; k < 420 && d.mode() === 'play'; k += 1) { d.heal(); d.step(1 / 60); const s = d.said().now?.text; if (s && !seen.includes(s)) seen.push(s); } return { left, seen, mode: d.mode() }; });
check('the second time he is down for good, asking for a cup', last.left === 0 && last.seen.some((s) => /A cup/.test(s)) && last.mode === 'won', JSON.stringify(last));
// The first company: once, as before.
await open(0);
const plain = await tower((d) => { d.hit(0, 1e9); d.step(2.5); return { left: d.enemies().length, mode: d.mode() }; });
check('in the other towers he falls once', plain.left === 0 && plain.mode === 'won', JSON.stringify(plain));
check('nothing went wrong on the page', !errors.length, errors.slice(0, 2).join(' | '));
console.log(JSON.stringify({ end: { ok: passed === total, passed, total }, errors: errors.slice(0, 5), log }, null, 1));
await b.close();
