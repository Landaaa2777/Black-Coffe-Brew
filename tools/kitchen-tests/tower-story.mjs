// The tower as historia.md tells it: robots that wait switched off and wake, Hugo Brandt
// over the speakers, the general manager on floor 5 and what his fall does, Brandt's
// ambush on floor 8 and Beto, who comes up in the goods lift and goes on with the player.
// Usage: node tools/kitchen-tests/tower-story.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
p.setDefaultNavigationTimeout(120000);
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const tower = (fn, ...a) => p.evaluate(`(${fn})(document.querySelector('[data-tower]').towerDebug, ...${JSON.stringify(a)})`);
const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY);
const text = (sel) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
async function openTower(save, lang = 'en') {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate((key, value, l) => { localStorage.setItem(key, JSON.stringify(value)); localStorage.setItem('black-coffee-brew.lang', l); }, KEY, save, lang);
  await p.goto('http://localhost:5180/tower.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-tower]')?.towerDebug, { timeout: 120000 });
  // The floor is stopped as it starts, and moves only by step(): in real time the robots win between two calls.
  // A stopped floor says so in its hint, so what the hint said before that is what this returns.
  return tower((d) => { d.start(); d.hold(true); return document.querySelector('[data-tower-hint]').textContent; });
}
const save = (floor, more = {}) => ({
  v: 5, savedAt: Date.now(), coins: 0, earned: 0, lifetime: 1e12, stars: 0, staff: 3, branches: 0, tech: [], served: 0, feats: [],
  daily: { day: 0, streak: 0 }, scenes: { opening: 0 }, rival: { age: 1000, paid: true, floor, bought: false, level: 0, perks: [] },
  methods: { espresso: { unlocked: true, rig: true, n: 5 } }, ...more,
});

try {
/* ---- Floor 1: robots asleep, Brandt over the speakers ----------------------------- */
await openTower(save(0));
const first = await tower((d) => ({ enemies: d.enemies(), said: d.said() }));
check('the robots of floor 1 wait switched off', first.enemies.length === 3 && first.enemies.every((e) => e.asleep), JSON.stringify(first.enemies.map((e) => e.asleep)));
await tower((d) => d.step(0.1));
const pa = await tower((d) => d.said());
check('Hugo Brandt speaks over the speakers as the floor starts', pa.now?.who === 'speakers' && /over the speakers/.test(pa.shown?.name) && /no appointment/.test(pa.shown?.text), JSON.stringify(pa));
check('with his picture beside the line', await p.evaluate(() => Boolean(document.querySelector('.tower__say [data-who=brandt]'))));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-story-asleep.png` });
const woke = await tower((d) => {
  d.move(0, 12);
  const still = d.enemies().map((e) => [e.x, e.z]);
  d.step(0.3);          // the first one wakes at 0.6 s (config.js › WAKE)
  const held = d.enemies().every((e, k) => e.asleep && e.x === still[k][0] && e.z === still[k][1]);
  d.step(3);
  return { held, awake: d.enemies().filter((e) => !e.asleep).length, moved: d.enemies().some((e, k) => Math.hypot(e.x - still[k][0], e.z - still[k][1]) > 0.5) };
});
check('asleep they do not move; they wake one after another and come', woke.held && woke.awake === 3 && woke.moved, JSON.stringify(woke));
await openTower(save(0));
const near = await tower((d) => {
  const e = d.enemies()[0];
  d.move(e.x, e.z + 3); d.step(1 / 30);
  return d.enemies().filter((o) => !o.asleep).length;
});
check('walking up to one wakes it at once', near >= 1, String(near));
await openTower(save(0));
const hit = await tower((d) => { d.hit(1, 10); d.step(1 / 30); return d.enemies().map((e) => e.asleep); });
check('and so does coffee', hit[1] === false && hit[0] === true, JSON.stringify(hit));
const notice = await tower((d) => { d.wake(); for (let k = 0; k < 22 * 30; k++) { d.heal(); d.step(1 / 30); } return d.said(); });
check('the recorded voice of the building speaks once a floor', notice.now?.who === 'voice' || notice.waiting.includes('voice'), JSON.stringify(notice));

/* ---- Floor 2: the current fails, and one that was not there ----------------------- */
check('on the floor of the visitors the current holds', await tower((d) => Number.isFinite(d.surge().in)) === false);
await openTower(save(1));
const before = await tower((d) => ({ ...d.surge(), n: d.enemies().length }));
check('above it the current will fail, and one robot is not on the floor yet', before.in >= 8 && before.in <= 16 && before.lurkers === 1 && before.n === 4 && before.torch === 24, JSON.stringify(before));
const dark = await tower((d) => {
  d.wake(); d.move(0, 0); d.look(0, -10);
  d.fail(); d.step(0.5);
  const out = d.surge();
  d.step(0.7);
  return { out, lights: d.inside().rows.map((r) => r.light.intensity), all: d.enemies(), left: d.surge().lurkers, hint: document.querySelector('[data-tower-hint]')?.textContent ?? '' };
});
const came = dark.all.filter((e) => e.lurker);
check('every light goes out, the lamp on the head nearly with them', dark.out.at > 0 && dark.out.torch < 4 && dark.lights.every((v) => v === 0), JSON.stringify({ ...dark.out, lights: dark.lights }));
check('in the dark one stands near, switched on, weaker than the floor\'s own', dark.all.length === 5 && came.length === 1 && !came[0].asleep && Math.hypot(came[0].x, came[0].z) < 6.6 && Math.abs(came[0].hp - 42) < 0.01 && dark.left === 0 && /not on the floor/.test(dark.hint), JSON.stringify({ came, hint: dark.hint }));
await p.screenshot({ path: `${outDir}/tower-story-lurker.png` });
const back = await tower((d) => { d.heal(); d.step(2); return d.surge(); });
check('the light comes back and holds until the next time', back.at === -1 && back.torch === 24 && back.in > 14, JSON.stringify(back));

/* ---- Floor 5: the general manager ------------------------------------------------- */
const hint = await openTower(save(4));
check('no robot comes out of the dark where a boss is', await tower((d) => d.surge().lurkers) === 0);
const fifth = await tower((d) => d.enemies());
const boss = fifth.find((e) => e.kind === 'manager');
check('floor 5 has a human among the robots: the general manager', fifth.length === 8 && Boolean(boss) && boss.hp === 350 && !boss.asleep, JSON.stringify(fifth.map((e) => e.kind + e.hp)));
check('with a health bar of his own and a hint', /general manager/i.test(await text('[data-tower-boss]')) && /general manager is on this floor/.test(hint));
const kept = await tower((d) => {
  let boosted = false, closest = 99;
  d.move(0, 11);
  for (let k = 0; k < 20 * 30; k++) {
    d.heal(); d.step(1 / 30);
    const m = d.enemies().find((e) => e.kind === 'manager');
    closest = Math.min(closest, Math.hypot(m.x - d.player().x, m.z - d.player().z));
    if (d.enemies().some((e) => e.boosted)) boosted = true;
  }
  return { boosted, closest };
});
check('he keeps away and presses the remote: the robots run', kept.boosted && kept.closest > 6, JSON.stringify(kept));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-story-manager.png` });
const fall = await tower((d) => {
  const was = d.mode(); d.heal();
  const before = d.enemies().length;
  d.hit(d.enemies().findIndex((e) => e.kind === 'manager'), 1e9);
  d.step(0.1);
  d.step(0.2);
  return { was, before, after: d.enemies().length, hint: document.querySelector('[data-tower-hint]').textContent };
});
check('the manager down, every robot of the floor stops', fall.before > 1 && fall.after === 0, JSON.stringify(fall));
check('and the hint says so', /his robots stop/.test(fall.hint), `${fall.was} · ${fall.hint}`);

/* ---- Floor 8: the ambush and Beto ------------------------------------------------- */
await openTower(save(7));
const eighth = await tower((d) => ({ n: d.enemies().length, extra: d.enemies().filter((e) => e.extra).length, ambush: d.ambush(), dark: d.blackout(), beto: d.beto() }));
check('floor 8, the first time: the lights go out and more robots than the floor holds', eighth.n === 15 && eighth.extra === 5 && eighth.dark === 1 && !eighth.beto && eighth.ambush && !eighth.ambush.done, JSON.stringify(eighth));
await tower((d) => d.step(1.5));
check('all of them awake at once', await tower((d) => d.enemies().every((e) => !e.asleep)));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-story-ambush.png` });
const held = await tower((d) => { d.hurt(1e9); d.step(1 / 30); return { mode: d.mode(), hp: d.player().hp, beto: d.beto(), n: d.enemies().length, extra: d.enemies().filter((e) => e.extra).length, stunned: d.enemies().filter((e) => e.stunned).length, dark: d.blackout(), full: d.gear().hp, said: d.said() }; });
check('it cannot be lost: at the end of their health, Beto comes up', held.mode === 'play' && Boolean(held.beto) && held.hp >= held.full * 0.6 - 1, JSON.stringify({ mode: held.mode, hp: held.hp }));
check('the robots that were too many are off, the rest knocked over, some light back', held.extra === 0 && held.n === 10 && held.stunned === 10 && held.dark < 1, JSON.stringify(held));
await tower((d) => d.step(0.1));
const line = await tower((d) => d.said());
check('Beto says his line, with his picture', line.now?.who === 'beto' && /twenty years/.test(line.shown?.text) && line.shown?.name === 'Beto' && await p.evaluate(() => Boolean(document.querySelector('.tower__say [data-who=beto]'))), JSON.stringify(line));
check('meeting him is saved', (await saved()).scenes.beto === 0, JSON.stringify((await saved()).scenes));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-story-beto.png` });
const help = await tower((d) => {
  let thrown = false;
  const all = d.enemies().reduce((n, e) => n + e.hp, 0);
  for (let k = 0; k < 14 * 30; k++) { d.heal(); d.step(1 / 30); if (d.sacks()) thrown = true; }
  const lost = all - d.enemies().reduce((n, e) => n + e.hp, 0);
  d.killAll(); d.step(0.1);
  const at = d.beto();
  d.move(at.x + 1.5, at.z); d.heal(); d.hurt(30); d.fire(); d.step(1 / 30);
  d.heal(); d.hurt(50);
  const low = d.player().hp, dry = d.player().tank;
  d.step(2);
  return { thrown, lost, low, hp: d.player().hp, dry, tank: d.player().tank, mode: d.mode() };
});
check('he throws sacks of coffee that hurt the robots', help.thrown && help.lost > 0, JSON.stringify(help));
check('by his cart the player heals', help.mode === 'play' && help.hp - help.low > 8, JSON.stringify(help));
const follow = await tower((d) => { d.move(8, -8); for (let k = 0; k < 6 * 30; k++) d.step(1 / 30); const q = d.beto(); return Math.hypot(q.x - 8, q.z + 8); });
check('he follows the player across the floor and stops short', follow < 6 && follow > 2, String(follow));
await openTower(await saved());
const again = await tower((d) => { const start = { n: d.enemies().length, ambush: d.ambush(), beto: d.beto() }; d.wake(); for (let k = 0; k < 5 * 30; k++) { d.heal(); d.step(1 / 30); } return { start, beto: Boolean(d.beto()) }; });
check('floor 8 again: no ambush, and Beto comes up after a moment', again.start.n === 10 && !again.start.ambush && !again.start.beto && again.beto, JSON.stringify(again));

/* ---- Floors 9 and 10 with Beto, and Brandt in person ------------------------------- */
await openTower(save(8));
check('on floor 9 Beto is there from the start', await tower((d) => Boolean(d.beto())));
const warned = await tower((d) => {
  d.move(0, 11);
  for (let k = 0; k < 40 * 30; k++) {
    d.heal(); d.step(1 / 30);
    const s = d.said();
    if (s.now?.who === 'beto' && /!$/.test(s.now.text)) return s.now.text;
  }
  return null;
});
check('he calls out where a charge comes from', Boolean(warned), String(warned));
await openTower(save(9));
await tower((d) => d.step(0.1));
const top = await tower((d) => ({ said: d.said(), beto: Boolean(d.beto()), n: d.enemies().length }));
check('on floor 10 Hugo Brandt speaks in person, and Beto is beside the player', top.said.now?.who === 'brandt' && top.said.shown?.name === 'Hugo Brandt' && /cost less than a barista/.test(top.said.shown?.text) && top.beto && top.n === 1, JSON.stringify(top));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-story-brandt.png` });
await openTower(save(9), 'es');
await tower((d) => d.step(0.1));
const es = await tower((d) => d.said().shown);
check('the lines are translated', /robot/.test(es?.text ?? '') && !/thrown coffee/.test(es?.text ?? ''), JSON.stringify(es));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
