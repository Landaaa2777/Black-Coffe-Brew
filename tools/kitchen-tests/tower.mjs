// The rival and its tower, end to end: people, a branch and the takeover bought in the
// kitchen shop; then the tower page: shut without the takeover, a floor fought with mugs
// and the jet, the lift, the save, what the robots knock over, the chairs they throw,
// security from floor 5, and the CEO on floor 10 down to the company bought.
// The story of the tower (asleep robots, the manager, Beto) is in tower-story.mjs.
// Usage: node tools/kitchen-tests/tower.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
p.on('dialog', (d) => d.accept());
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(120000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const tower = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-tower]').towerDebug, ...${JSON.stringify(args)})`);
const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY);
const text = (sel) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel);

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
async function openTower(save) {
  if (save !== undefined) {
    // Written from a page with no game on it: the tower saves as it is left, and would write over this.
    await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
    await p.evaluate((key, value) => { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); }, KEY, save);
  }
  await p.goto('http://localhost:5180/tower.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('[data-tower]')?.towerDebug, { timeout: 60000 });
}
const save = (floor) => ({
  v: 2, savedAt: Date.now(), coins: 0, earned: 0, lifetime: 1e12, stars: 0, staff: 3, branches: 0,
  rival: { age: 1000, paid: true, floor, bought: false }, methods: { espresso: { unlocked: true, rig: true, n: 5 } },
});

// The floor goes on in real time between two calls: it is stopped while a picture is taken, or the robots win.
const pause = (on) => tower((d, stop) => d.hold(stop), on);
try {
/* ---- The kitchen shop: people, a branch, the takeover ----------------------- */
await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
await p.evaluate((key) => localStorage.removeItem(key), KEY);
await p.reload({ waitUntil: 'networkidle2' });
await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
await p.waitForFunction(() => document.querySelectorAll('[data-kitchen-steps] li').length > 0, { timeout: 90000 });
await wait(1000);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
check('the till shows the market and the rival', /Market 0 % · MegaBrew Corp\.: 5 cafés/.test(await text('[data-cafe-rival]')), await text('[data-cafe-rival]'));
await click('[data-cafe-open]');
check('with no coins nobody can be hired, no branch opened, the rival not bought',
  !(await click('[data-cafe-hire]')) && !(await click('[data-cafe-branch]')) && !(await click('[data-cafe-takeover]')));
await cafe((c) => c.give(1e9));
for (let n = 0; n < 5; n++) await click('[data-cafe-hire]');
check('five people hired from the shop', await cafe((c) => c.state().staff) === 5);
check('the branch opens with its five people', await click('[data-cafe-branch]') && await cafe((c) => c.state().branches) === 1);
check('the second branch asks for ten people', /needs 10 people/.test(await text('.cafe__shop')) && !(await click('[data-cafe-branch]')));
check('the rival cannot be bought under half the market', !(await click('[data-cafe-takeover]')));
await cafe((c) => c.edit((s, E) => { s.lifetime = E.rivalWorth(s) * 1.5; }));
check('half the market is not enough for the first company', !(await click('[data-cafe-takeover]')));
// The story's side of it (tools/kitchen-tests/file.mjs): ten cafés, the file complete, the news out.
await cafe((c) => c.edit((s) => {
  Object.assign(s.scenes, { summons: 2, file: 0, 'carmen:list': 0, 'beto:count': 0, 'vidal:papers': 0, scandal: 0 });
  s.proofs = 3; s.quit = 12;
  while (s.locals.length < 9) s.locals.push({ rent: 0, staff: 0, lead: true });
}));
check('with the file and ten cafés the takeover is bought', await click('[data-cafe-takeover]') && await cafe((c) => c.state().rival.paid));
check('the shop then offers the tower', /The MegaBrew Corp\. tower/.test(await text('.cafe__shop')));
await p.screenshot({ path: `${outDir}/tower-shop.png` });
await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }), click('[data-cafe-tower]')]);
check('its button leads to the tower page', p.url().endsWith('/tower.html'), p.url());
await p.waitForFunction(() => document.querySelector('[data-tower]')?.towerDebug, { timeout: 60000 });
check('the tower is open with the takeover saved', await tower((d) => d.mode()) === 'intro' && (await saved()).rival.paid === true);

/* ---- The tower page -------------------------------------------------------- */
await openTower(null);
check('without the takeover the tower is shut', await tower((d) => d.mode()) === 'locked' && /doors are shut/.test(await text('[data-tower-story]')));
await openTower(save(0));
check('with it, the panel invites up', await tower((d) => d.mode()) === 'intro' && await text('[data-tower-go]') === 'Go up');
await wait(600);
await p.screenshot({ path: `${outDir}/tower-street.png` });
await tower((d) => d.start());
const first = await tower((d) => ({ mode: d.mode(), floor: d.floor(), enemies: d.enemies() }));
check('floor 1 starts with three corporates, none of them a thrower',
  first.mode === 'play' && first.floor === 1 && first.enemies.length === 3 && first.enemies.every((e) => e.kind === 'suit' && !e.ranged), JSON.stringify(first.enemies.map((e) => e.hp)));
check('the HUD names the floor and its story', /Floor 1 of 10/.test(await text('[data-tower-floor]')) && /reception/.test(await text('[data-tower-memo]')));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-floor1.png` });

// A mug thrown at a corporate hits them.
const mug = await tower((d) => {
  const e = d.enemies()[0];
  d.move(e.x, e.z + 3);
  d.look(e.x, e.z, 1.1);
  d.fire();
  const flying = d.shots();
  d.step(0.4);
  return { flying, before: e.hp, after: d.enemies().find((o) => Math.hypot(o.x - e.x, o.z - e.z) < 1.5)?.hp ?? 0 };
});
check('a mug thrown at a corporate takes 35 of their health', mug.flying === 1 && mug.before - mug.after === 35, JSON.stringify(mug));
// The jet soaks whoever is in front and drains the tank.
const jet = await tower((d) => {
  const e = d.enemies()[0];
  d.move(e.x, e.z + 3);
  d.look(e.x, e.z, 1);
  d.spray(true);
  d.step(0.5);
  d.spray(false);
  return { before: e.hp, after: d.enemies()[0]?.hp ?? 0, tank: d.player().tank, full: d.gear().tank };
});
check('the jet hurts and uses the tank', jet.after < jet.before && jet.tank < jet.full && jet.tank > jet.full - 30, JSON.stringify(jet));
check('the tank fills again', await tower((d) => { d.move(0, 11); d.step(1); return d.player().tank; }) > jet.tank);
// Left alone, the corporates reach the player and bring them down; the floor starts again.
const down = await tower((d) => { d.step(60); return { mode: d.mode(), hp: d.player().hp }; });
check('left alone, the corporates bring the player down', down.mode === 'dead' && down.hp === 0, JSON.stringify(down));
const mess = await tower((d) => d.stats());
check('on their way the corporates knock things over', mess.knocked > 0, JSON.stringify(mess));
check('the hint says how to try again', /try the floor again/.test(await text('[data-tower-hint]')));
const again = await tower((d) => { d.retry(); return { mode: d.mode(), hp: d.player().hp, gear: d.gear(), staff: d.state().staff, branches: d.state().branches, enemies: d.enemies().length, props: d.props(), knocked: d.stats().knocked }; });
check('trying again resets the floor', again.mode === 'play' && again.hp === again.gear.hp && again.enemies === 3);
// The café comes along: each person hired is a point of health, each branch ten of tank.
check('people add health and branches add tank', again.staff > 0 && again.gear.hp === 100 + again.staff && again.gear.tank === 100 + 10 * again.branches, JSON.stringify(again));
check('a branch more is a bigger tank', await tower((d) => { d.state().branches += 1; d.equip(); const tank = d.gear().tank; d.state().branches -= 1; d.equip(); return tank; }) === again.gear.tank + 10);
check('and stands its furniture up again: chairs, monitors, plants, a dispenser',
  again.knocked === 0 && ['chair', 'monitor', 'plant', 'cooler'].every((k) => again.props.some((q) => q.kind === k && !q.down)), JSON.stringify(again.props.map((q) => q.kind + (q.down ? '↓' : ''))));
// Cleared: the lift opens and takes the player up; the floor is saved.
check('the lift stays shut while they stand', await tower((d) => { d.move(0, -12.4); d.step(0.5); return d.mode() + d.floor(); }) === 'play1');
await tower((d) => { d.move(0, 11); d.killAll(); d.step(1.5); });
check('the floor cleared, the hint points to the lift', /Take the lift/.test(await text('[data-tower-hint]')));
await tower((d) => { d.move(0, -12.4); d.step(0.2); });
// The lift waits: one of three for the way up, and nothing saved until it is picked.
const offered = await tower((d) => ({ mode: d.mode(), offer: d.offer(), floor: d.floor() }));
check('in the lift, three different things to pick from', offered.mode === 'perk' && offered.floor === 1 && new Set(offered.offer).size === 3
  && await p.evaluate(() => document.querySelectorAll('.tower__perks [data-perk]').length === 3 && !document.querySelector('.tower__perks').hidden), JSON.stringify(offered));
check('nothing is saved while the lift waits', (await saved()).rival.floor === 0);
await p.screenshot({ path: `${outDir}/tower-perks.png` });
const before = await tower((d) => d.gear());
await p.keyboard.press('Digit2');
await wait(900);
const picked = await tower((d) => ({ gear: d.gear(), perks: d.state().rival.perks }));
check('a key picks one: it is kept and it changes the gear', picked.perks.length === 1 && picked.perks[0] === offered.offer[1] && JSON.stringify(picked.gear) !== JSON.stringify(before)
  && (await saved()).rival.perks.join() === picked.perks.join(), JSON.stringify({ before, picked }));
const second = await tower((d) => ({ mode: d.mode(), floor: d.floor(), enemies: d.enemies() }));
check('the lift goes up to floor 2: four corporates, two of them throwers',
  second.mode === 'play' && second.floor === 2 && second.enemies.length === 4 && second.enemies.filter((e) => e.ranged).length === 2, JSON.stringify(second.enemies.map((e) => e.ranged)));
check('floor 1 is in the save', (await saved()).rival.floor === 1);
// Six seconds: one of them may be sitting at a desk, and stands up before it throws.
const lobbed = await tower((d) => { d.move(0, 11); d.step(6); return d.player().hp; });
check('the throwers hit from far', lobbed < 100, String(lobbed));
// A mug that misses leaves toxic coffee on the carpet: the player keeps moving, so they miss.
const missed = await tower((d) => {
  for (let k = 0; k < 16 && !d.puddles().length; k++) { d.heal(); d.move(k % 2 ? 6 : -6, 11); d.step(0.5); }
  return d.puddles();
});
check('a toxic mug that misses leaves a puddle where it lands', missed.length > 0 && missed.every((q) => Math.abs(q.x) <= 9 && Math.abs(q.z) <= 13), JSON.stringify(missed));
const low = await tower((d) => { d.spill(-8, 12); return d.puddles().find((q) => q.x === -8 && q.z === 12); });
await tower((d) => { d.heal(); d.move(-8, 12); d.step(0.55); });
check('the first burn of a floor says to step out', /step out of it/.test(await text('[data-tower-hint]')), await text('[data-tower-hint]'));

/* ---- Floor 5: security, chairs in the air, a darker floor ------------------- */
await openTower(save(4));
await tower((d) => d.start());
const fifth = await tower((d) => ({ floor: d.floor(), enemies: d.enemies(), lights: d.lights() }));
check('floor 5 brings one guard among seven robots, stronger than the others',
  fifth.floor === 5 && fifth.enemies.filter((e) => e.kind !== 'manager').length === 7 && fifth.enemies.filter((e) => e.kind === 'guard').length === 1
  && fifth.enemies.find((e) => e.kind === 'guard').hp > 2 * fifth.enemies.find((e) => e.kind === 'suit').hp, JSON.stringify(fifth.enemies.map((e) => e.kind + e.hp)));
const chief = fifth.enemies.find((e) => e.kind === 'manager');
check('and the general manager, with a health bar of his own', Boolean(chief) && chief.hp === 350
  && await p.evaluate(() => !document.querySelector('[data-tower-boss]').hidden && /general manager/i.test(document.querySelector('[data-tower-boss]').textContent)), JSON.stringify(chief));
check('and corporates who throw chairs', fifth.enemies.some((e) => e.chairs && !e.ranged));
check('the hint warns of him', /general manager is on this floor/.test(await text('[data-tower-hint]')));
check('part of its ceiling is dead', fifth.lights.reduce((n, r) => n + r.lit, 0) < 15 && fifth.lights.some((r) => r.lit > 0), JSON.stringify(fifth.lights));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-floor5.png` });
// The player holds the far end and is kept standing: what matters is what the floor does.
const fight = await tower((d) => {
  const states = new Set();
  let carried = false;
  for (let k = 0; k < 40 * 30 && d.mode() === 'play'; k++) {
    if (k % 30 === 0) { d.heal(); d.move(k % 600 < 300 ? 6 : -6, 11); }
    d.step(1 / 30, 1 / 30);
    for (const e of d.enemies()) { if (e.kind === 'guard') states.add(e.state); if (e.carrying) carried = true; }
  }
  d.heal();
  return { states: [...states], carried, stats: d.stats(), mode: d.mode() };
});
check('a corporate lifts a chair and throws it', fight.carried && fight.stats.thrown > 0, JSON.stringify(fight.stats));
check('the guard walks, leans back and charges', ['walk', 'windup', 'charge'].every((s) => fight.states.includes(s)), JSON.stringify(fight.states));
check('the floor ends in a mess: things down, coffee and paper on the carpet', fight.stats.knocked > 3 && fight.stats.sheets > 0, JSON.stringify(fight.stats));
await pause(true);
await wait(300);
await p.screenshot({ path: `${outDir}/tower-floor5-after.png` });
// The corporates go first, with the cups they may leave and what they had in the air: next to the
// guard, two of their punches would take away what his espresso gives.
const cup = await tower((d) => {
  const guard = () => d.enemies().findIndex((e) => e.kind === 'guard');
  // The manager stays up: with him down the guard would stop by itself, and leave nothing.
  const office = (e) => e.kind === 'suit';
  const left = d.enemies().filter(office);
  for (let k; (k = d.enemies().findIndex(office)) >= 0;) d.hit(k, 1e9);
  for (const e of left) for (let n = 0; n < 6; n++) { d.heal(); d.hurt(1); d.move(e.x, e.z); d.step(1 / 60); }
  for (let k = 0; k < 300 && d.shots(); k++) { d.heal(); d.step(1 / 60); }
  const g = d.enemies()[guard()];
  d.heal(); d.hurt(30);
  const before = d.player().hp;
  d.hit(guard(), 1e9);
  d.move(g.x, g.z); d.step(0.1);
  return { alone: d.enemies().every((e) => e.kind === 'manager') && !d.shots(), before, after: d.player().hp };
});
await pause(false);
check('a guard down always leaves an espresso', cup.alone && cup.after - cup.before === 25, JSON.stringify(cup));
await openTower(save(8));
await tower((d) => d.start());
const ninth = await tower((d) => ({ guards: d.enemies().filter((e) => e.kind === 'guard').length, all: d.enemies().length, lit: d.lights().reduce((n, r) => n + r.lit, 0) }));
check('floor 9: three guards among eleven, and a ceiling darker than floor 5',
  ninth.guards === 3 && ninth.all === 11 && ninth.lit < fifth.lights.reduce((n, r) => n + r.lit, 0), JSON.stringify(ninth));
await wait(300);
await p.screenshot({ path: `${outDir}/tower-floor9.png` });
// Toxic coffee on the carpet, with nobody left to get in the way.
const pool = await tower((d) => {
  d.alone();      // Beto's cart heals: not here
  d.killAll(); d.step(0.1); d.heal(); d.move(0, 11);
  d.spill(0, 11);
  const made = d.puddles().find((q) => q.x === 0 && q.z === 11);
  d.step(1.05);
  const inside = d.player().hp;
  d.move(4, 11); d.step(1.05);
  const outside = d.player().hp;
  d.step(made.life);
  return { made, inside, outside, left: d.puddles().length, full: d.gear().hp };
});
check('standing in toxic coffee burns, twice a second', Math.abs(pool.inside - (pool.full - 2 * pool.made.dps * 0.5)) < 1e-6, JSON.stringify(pool));
check('stepping out of it stops the burn, and it dries by itself', pool.outside === pool.inside && pool.left === 0, JSON.stringify(pool));
check('on floor 9 it is wider, lasts longer and burns more than on floor 2', pool.made.r > low.r && pool.made.life > low.life && pool.made.dps > low.dps, JSON.stringify({ low, high: pool.made }));
await tower((d) => { d.heal(); d.spill(1.5, 8); d.spill(-1, 7); d.step(0.4); d.look(0.5, 7, 0); });
await wait(300);
await p.screenshot({ path: `${outDir}/tower-puddles.png` });

/* ---- Floor 10: the CEO ------------------------------------------------------ */
await openTower(save(9));
check('the panel resumes at floor 10', await text('[data-tower-go]') === 'Go up to floor 10');
await tower((d) => { d.start(); d.alone(); });
const boss = await tower((d) => d.enemies());
check('the CEO waits alone on floor 10', boss.length === 1 && boss[0].kind === 'ceo' && boss[0].hp === 1500);
const seen = await tower((d) => {
  const states = new Set();
  let hp = 100;
  for (let k = 0; k < 600 && d.mode() === 'play'; k++) { d.step(1 / 60); states.add(d.enemies()[0]?.state); hp = d.player().hp; }
  return { states: [...states], hp, mode: d.mode() };
});
check('he chases, winds up, charges and tires', ['chase', 'windup', 'charge', 'tired'].every((s) => seen.states.includes(s)), JSON.stringify(seen));
check('and he hurts a player who stands still', seen.hp < 100, String(seen.hp));
await tower((d) => { if (d.mode() === 'play') d.hurt(1e9); d.retry(); d.alone(); d.move(0, 11); });
await wait(300);
await p.screenshot({ path: `${outDir}/tower-ceo.png` });
const half = await tower((d) => { d.hit(0, 400); d.step(0.1); const calm = d.enemies().length; d.hit(0, 400); d.step(0.1); return { calm, enemies: d.enemies().map((e) => e.kind) }; });
check('at half his health he calls two guards', half.calm === 1 && half.enemies.length === 3 && half.enemies.filter((k) => k === 'guard').length === 2, JSON.stringify(half));
await tower((d) => { d.hit(0, 1e9); d.step(2.5); });
const end = await tower((d) => ({ mode: d.mode(), bought: d.state().rival.bought }));
check('the CEO down, the company is bought', end.mode === 'won' && end.bought === true, JSON.stringify(end));
check('and saved', (await saved()).rival.bought === true && (await saved()).rival.floor === 10);
check('the panel says so and leads back to the kitchen',
  /MegaBrew Corp\. is yours/.test(await text('[data-tower-title]')) && /×1\.5/.test(await text('[data-tower-story]')) && await p.evaluate(() => !document.querySelector('[data-tower-leave]').hidden));
await openTower();
check('coming back, the tower stays won', await tower((d) => d.mode()) === 'won');

/* ---- Floor 5 untouched, and the next company -------------------------------------- */
await openTower(save(4));
await tower((d) => d.start());
await tower((d) => { d.killAll(); d.step(1.5); d.move(0, -12.4); d.step(0.2); d.pick(0); });
await wait(900);
check('floor 5 cleared without a scratch is an achievement', (await saved()).feats.includes('untouched') && (await saved()).rival.floor === 5, JSON.stringify((await saved()).feats));
await openTower({ ...save(9), v: 4, tech: [], served: 0, feats: [], daily: { day: 0, streak: 0 }, rival: { age: 0, paid: true, floor: 9, bought: false, level: 1, perks: [] } });
check('the next company has its own name', /Kolossal Kaffee AG/.test(await text('[data-tower-title]')), await text('[data-tower-title]'));
await tower((d) => d.start());
const harder = await tower((d) => { const hp = d.enemies()[0].hp; d.heal(); const full = d.player().hp; d.hurt(10); return { hp, lost: full - d.player().hp, rank: d.rank() }; });
check('and a harder tower: its CEO has more health and everything hits harder', harder.rank === 1 && harder.hp === 1500 * 1.35 && Math.abs(harder.lost - 12.5) < 1e-9, JSON.stringify(harder));
} catch (err) {
  check('the test ran to its end', false, String(err.stack ?? err).slice(0, 600));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
