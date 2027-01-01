// Tests of the café economy and its save. No browser needed:
//   node tools/idle-tests.mjs
import assert from 'node:assert/strict';
import { DAY, DIRT, DUEL, BEANS, METHODS, ORDERS, OFFLINE, PRESTIGE, TIER, STAFF, BRANCH, RIVAL, RIVALS, TECH, DAILY, FEAT, FEATS, LOGISTICS, SABOTAGES, REP, MACHINES, MACHINE, LOCAL, GUESTS, CITY, FILE, UPSTAIRS, NIGHT, TALKS } from '../kitchen/idle/config.js';
import { STORY, tale, SCENES, callFor, NOTE, BETO_SAYS, REGULARS } from '../kitchen/idle/story.js';
import * as E from '../kitchen/idle/economy.js';
import { encode, decode, secondsAway, SAVE_VERSION, exportText, importText } from '../kitchen/idle/save.js';

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok   ' + name); } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.message); }
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg ?? ''} ${a} ≠ ${b}`);
const rich = (coins = 1e30) => { const s = E.newState(); s.coins = coins; return s; };
// Everything the first company asks for besides half the market (economy.js › takeoverNeeds).
const filed = (s) => {
  Object.assign(s.scenes, { summons: 2, 'carmen:list': 0, 'beto:count': 0, 'vidal:papers': 0, scandal: 0 });
  s.proofs = Math.max(s.proofs, FILE.proofs); s.quit = FILE.quit;
  while (s.locals.length < FILE.cafes - 1) s.locals.push({ rent: 0, staff: 0, lead: true });
  return s;
};

test('a new café has espresso unlocked and nothing else', () => {
  const s = E.newState();
  assert.equal(s.coins, 0);
  assert.deepEqual(s.methods[0], { unlocked: true, rig: false, n: 0 });
  assert.ok(s.methods.slice(1).every((m) => !m.unlocked && !m.rig && m.n === 0));
  assert.equal(E.income(s), 0);
});

test('a hand-brewed espresso at par pays 20 cycles plus the full tip', () => {
  const s = E.newState();
  const { pay, tip } = E.serve(s, 0, E.par(s, 0));
  assert.equal(pay, ORDERS.manualValue * METHODS[0].value);
  near(tip, pay * ORDERS.maxTip);
  near(s.coins, pay + tip);
  near(s.lifetime, s.coins);
});

test('the tip falls to nothing at twice par and with mistakes', () => {
  assert.equal(E.tipShare(10, 45), 1);
  near(E.tipShare(67.5, 45), 0.5);
  assert.equal(E.tipShare(90, 45), 0);
  assert.equal(E.tipShare(500, 45), 0);
  near(E.tipShare(45, 45, 3), 0.7);
  assert.equal(E.tipShare(45, 45, 20), 0);
});

test('an order of a locked method pays nothing', () => {
  const s = E.newState();
  assert.deepEqual(E.serve(s, 1, 10), { pay: 0, tip: 0, full: false });
  assert.equal(s.coins, 0);
});

test('stations need the rig, the rig needs the method, and nothing is bought on credit', () => {
  const s = E.newState();
  s.coins = METHODS[0].rig - 1;
  assert.equal(E.buyStation(s, 0), false);
  assert.equal(E.buyRig(s, 0), false);
  s.coins = METHODS[0].rig + METHODS[0].station;
  assert.equal(E.buyRig(s, 0), true);
  assert.equal(E.buyRig(s, 0), false, 'the rig is bought once');
  assert.equal(E.buyStation(s, 0), true);
  near(s.coins, 0);
  assert.equal(E.buyStation(s, 0), false);
  assert.equal(E.buyRig(s, 1), false, 'a locked method has no rig');
});

test('each station costs 1.12 times the one before', () => {
  const s = rich();
  E.buyRig(s, 0);
  assert.equal(E.stationCost(s, 0), TIER.stationBase);
  E.buyStation(s, 0);
  near(E.stationCost(s, 0), TIER.stationBase * TIER.stationGrowth);
});

test('methods unlock in order', () => {
  const s = rich();
  assert.equal(E.unlock(s, 2), false);
  assert.equal(E.unlock(s, 1), true);
  assert.equal(E.unlock(s, 1), false);
  assert.equal(E.unlock(s, 2), true);
});

test('one espresso station earns its value every cycle, and a milestone doubles it', () => {
  const s = rich(1e6);          // small enough that one coin still shows in a double
  E.buyRig(s, 0); E.buyStation(s, 0);
  near(E.income(s), METHODS[0].value / METHODS[0].cycle);
  const before = s.coins;
  E.tick(s, METHODS[0].cycle);
  near(s.coins - before, METHODS[0].value);
  for (let n = 1; n < 10; n++) E.buyStation(s, 0);
  near(E.income(s), 10 * 2 * METHODS[0].value / METHODS[0].cycle, 'speed ×2 at 10 stations');
  assert.equal(E.nextMilestone(10), 25);
});

test('an order never pays less than 30 seconds of income', () => {
  const s = rich();
  E.buyRig(s, 0);
  for (let n = 0; n < 100; n++) E.buyStation(s, 0);
  assert.ok(ORDERS.incomeFloor * E.income(s) > ORDERS.manualValue * METHODS[0].value * E.speed(100));
  near(E.orderPay(s, 0), ORDERS.incomeFloor * E.income(s));
});

test('the rig shortens par to the rig time', () => {
  const s = rich();
  assert.equal(E.par(s, 0), METHODS[0].runs + METHODS[0].steps * ORDERS.secondsPerStep);
  E.buyRig(s, 0);
  assert.equal(E.par(s, 0), ORDERS.rigSeconds);
});

test('time away pays half, capped at 8 hours, and never for a bad clock', () => {
  const s = rich(0); s.coins = 1e6;
  E.buyRig(s, 0); E.buyStation(s, 0);
  const rate = E.income(s);
  near(E.away(s, 3600), rate * 3600 * OFFLINE.efficiency);
  near(E.away(s, 30 * 86400), rate * OFFLINE.capHours * 3600 * OFFLINE.efficiency);
  for (const bad of [-50, 0, NaN, Infinity]) assert.equal(E.away(s, bad), 0);
});

test('a new café keeps the stars and the lifetime, and stars raise income', () => {
  const s = rich(0);
  s.lifetime = PRESTIGE.starScale * 36;
  assert.equal(E.starsFor(s), 6);
  const next = E.newCafe(s);
  assert.equal(next.stars, 6);
  assert.equal(next.coins, 0);
  assert.equal(next.lifetime, s.lifetime);
  assert.ok(next.methods.slice(1).every((m) => !m.unlocked));
  near(E.starMult(next), 1 + 6 * PRESTIGE.bonusPerStar);
});

test('a new café opens from 5 stars, and only when it brings more', () => {
  const s = rich(0);
  s.lifetime = PRESTIGE.starScale * PRESTIGE.minStars ** 2 - 1;
  assert.equal(E.canNewCafe(s), false);
  near(E.coinsToStars(s, PRESTIGE.minStars), 1);
  s.lifetime += 1;
  assert.equal(E.canNewCafe(s), true);
  assert.equal(E.coinsToStars(s, PRESTIGE.minStars), 0);
  const next = E.newCafe(s);
  assert.equal(E.canNewCafe(next), false, 'no second café with the same stars');
});

test('numbers read short and never as 1000.0K', () => {
  assert.equal(E.format(0), '0');
  assert.equal(E.format(26.9), '26');
  assert.equal(E.format(999), '999');
  assert.equal(E.format(1000), '1.0K');
  assert.equal(E.format(999950), '999.9K');
  assert.equal(E.format(1e6), '1.0M');
  assert.equal(E.format(2.5e15), '2.5Qa');
  assert.equal(E.format(NaN), '0');
});

test('a save round-trips', () => {
  const s = rich(12345.5);
  E.buyRig(s, 0); E.buyStation(s, 0); E.buyStation(s, 0); E.unlock(s, 1);
  s.coins = 77.25; s.stars = 3;
  const back = decode(encode(s, 1000));
  assert.equal(back.savedAt, 1000);
  assert.deepEqual(back.state.methods, s.methods);
  assert.equal(back.state.coins, 77.25);
  assert.equal(back.state.stars, 3);
});

test('a damaged save is repaired or refused, never trusted', () => {
  assert.equal(decode(''), null);
  assert.equal(decode('{nope'), null);
  assert.equal(decode('null'), null);
  assert.equal(decode(JSON.stringify({ v: SAVE_VERSION + 1 })), null, 'a save from a newer game');
  const bad = decode(JSON.stringify({
    v: SAVE_VERSION, coins: 'NaN', earned: -5, stars: 2.9, savedAt: null,
    methods: { espresso: { unlocked: true, rig: false, n: 40 }, frenchpress: { unlocked: true, rig: true, n: 9 } },
  }));
  assert.equal(bad.state.coins, 0);
  assert.equal(bad.state.earned, 0);
  assert.equal(bad.state.stars, 2);
  assert.equal(bad.state.methods[0].n, 0, 'stations without a rig are dropped');
  const press = METHODS.findIndex((d) => d.id === 'frenchpress');
  assert.equal(bad.state.methods[press].unlocked, false, 'a method cannot be unlocked past a locked one');
  assert.ok(Number.isFinite(E.income(bad.state)));
});

test('a save time in the future pays nothing', () => {
  assert.equal(secondsAway(5000, 3000), 0);
  assert.equal(secondsAway(0, 3000), 0);
  assert.equal(secondsAway(1000, 3000), 2);
});

/* ---- People, branches and the rival chain --------------------------------- */
test('each person hired costs more and adds to every income', () => {
  const s = rich();
  E.buyRig(s, 0); E.buyStation(s, 0);
  const rate = E.income(s), pay = E.orderPay(s, 0);
  assert.equal(E.staffCost(s), STAFF.base);
  assert.ok(E.hire(s));
  near(E.staffCost(s), STAFF.base * STAFF.growth);
  near(E.income(s), rate * (1 + STAFF.bonus));
  near(E.orderPay(s, 0), pay * (1 + STAFF.bonus));
  const poor = E.newState();
  assert.equal(E.hire(poor), false);
  assert.equal(poor.staff, 0);
});
test('a branch needs its people first, then multiplies the income', () => {
  const s = rich();
  E.buyRig(s, 0); E.buyStation(s, 0);
  assert.equal(E.openBranch(s), false, 'no people yet');
  for (let n = 0; n < BRANCH.staffEach; n++) E.hire(s);
  const rate = E.income(s);
  assert.ok(E.canBranch(s));
  assert.ok(E.openBranch(s));
  near(E.income(s), rate * BRANCH.mult);
  near(E.branchCost(s), BRANCH.base * BRANCH.growth);
  assert.equal(E.branchStaff(s), BRANCH.staffEach * 2);
  assert.equal(E.openBranch(s), false, 'the second branch needs more people');
});
test('the rival opens cafés with the clock, at the offline share while away', () => {
  const s = E.newState();
  assert.equal(E.rivalCafes(s), RIVAL.cafes);
  near(E.rivalWorth(s), RIVAL.worthPerCafe * RIVAL.cafes ** 2);
  E.tick(s, RIVAL.every);
  near(E.rivalCafes(s), RIVAL.cafes + 1);
  E.away(s, RIVAL.every * 2);
  near(E.rivalCafes(s), RIVAL.cafes + 1 + 2 * OFFLINE.efficiency);
  assert.equal(E.rivalStaff(s), (RIVAL.cafes + 2) * RIVAL.staffPerCafe);
  assert.equal(E.marketShare(s), 0);
});
test('the takeover opens at half the market, costs coins and stops the rival', () => {
  const s = E.newState();
  s.lifetime = E.rivalWorth(s) * 0.9;
  assert.equal(E.canTakeover(s), false);
  assert.ok(E.coinsToTakeover(s) > 0);
  s.lifetime = E.rivalWorth(s);
  near(E.marketShare(s), 0.5);
  assert.equal(E.canTakeover(s), false, 'half the market is not enough for the first company');
  filed(s);
  assert.ok(E.canTakeover(s));
  assert.equal(E.coinsToTakeover(s), 0);
  assert.equal(E.takeover(s), false, 'no coins');
  s.coins = E.takeoverPrice(s);
  assert.ok(E.takeover(s));
  assert.equal(s.coins, 0);
  const age = s.rival.age;
  E.tick(s, 1000); E.away(s, 1000);
  assert.equal(s.rival.age, age, 'the rival stopped');
  assert.equal(E.takeover(s), false, 'paid only once');
});
test('tower floors go in order and the last one buys the company for good', () => {
  const s = rich();
  E.buyRig(s, 0); E.buyStation(s, 0);
  assert.equal(E.clearFloor(s, 1), false, 'the takeover is not paid');
  s.lifetime = E.rivalWorth(s);
  filed(s); assert.ok(E.takeover(s));
  assert.equal(E.clearFloor(s, 2), false, 'floor 1 comes first');
  const rate = E.income(s);
  for (let f = 1; f <= RIVAL.floors; f++) {
    assert.equal(s.rival.bought, false);
    assert.ok(E.clearFloor(s, f));
  }
  assert.ok(s.rival.bought);
  // The company's bonus, and its robots carrying for Beto: one level of Routes more.
  near(E.income(s), rate * RIVAL.bonus * (1 + LOGISTICS.routes));
  assert.equal(E.marketShare(s), 1);
  assert.equal(E.clearFloor(s, RIVAL.floors + 1), false);
  // A new café lets the people go and closes the branches, but the company stays bought.
  E.hire(s);
  s.lifetime = PRESTIGE.starScale * PRESTIGE.minStars ** 2;
  const fresh = E.newCafe(s);
  assert.equal(fresh.staff, 0);
  assert.equal(fresh.branches, 0);
  assert.deepEqual(fresh.rival, s.rival);
  assert.notEqual(fresh.rival, s.rival);
});
test('people, branches and the rival survive a save; a version 1 save gains them', () => {
  const s = rich();
  for (let n = 0; n < 7; n++) E.hire(s);
  E.openBranch(s);
  s.lifetime = E.rivalWorth(s);
  filed(s); E.takeover(s);
  E.clearFloor(s, 1); E.clearFloor(s, 2);
  E.tick(s, 0);
  const back = decode(encode(s)).state;
  assert.equal(back.staff, 7);
  assert.equal(back.branches, 1);
  assert.deepEqual(back.rival, s.rival);
  const old = decode(JSON.stringify({ v: 1, savedAt: 5, coins: 12, earned: 30, lifetime: 30, stars: 1, methods: { espresso: { unlocked: true, rig: true, n: 3 } } }));
  assert.equal(old.state.coins, 12);
  assert.equal(old.state.methods[0].n, 3);
  assert.equal(old.state.staff, 0);
  assert.deepEqual(old.state.rival, { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] });
  // A damaged save cannot hold tower floors without the takeover, nor a company bought early.
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, staff: -3, branches: 'x', rival: { age: -1, paid: false, floor: 9, bought: true }, methods: {} }));
  assert.equal(bad.state.staff, 0);
  assert.equal(bad.state.branches, 0);
  assert.deepEqual(bad.state.rival, { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] });
});

test('the upgrade tree: each one once, after the one it needs, and never on credit', () => {
  const ids = TECH.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, 'no id twice');
  TECH.forEach((d, i) => assert.ok(!d.needs || ids.indexOf(d.needs) < i, `${d.id} is listed after what it needs`));
  const s = E.newState();
  assert.equal(E.buyTech(s, 'grinder'), false, 'no coins');
  s.coins = 1e9;
  assert.equal(E.canTech(s, 'boilers'), false, 'the grinder comes first');
  assert.equal(E.buyTech(s, 'boilers'), false);
  assert.equal(E.buyTech(s, 'nothing'), false, 'an upgrade that does not exist');
  assert.equal(E.buyTech(s, 'grinder'), true);
  near(s.coins, 1e9 - TECH[0].price);
  assert.equal(E.buyTech(s, 'grinder'), false, 'only once');
  assert.equal(E.buyTech(s, 'boilers'), true);
});

test('what each upgrade gives', () => {
  const s = E.newState();
  s.coins = 1e12;
  E.buyRig(s, 0); E.buyStation(s, 0); E.hire(s);
  const all = (id) => { const d = TECH.find((x) => x.id === id); if (d.needs && !E.hasTech(s, d.needs)) all(d.needs); assert.equal(E.buyTech(s, id), true, id); };
  // What the design says each one multiplies by (docs/features/upgrades/design.md).
  assert.deepEqual(Object.fromEntries(TECH.map((d) => [d.id, d.gives[1]])), { grinder: 1.12, boilers: 1.22, roaster: 1.41, menu: 1.22, loyalty: 1.41, school: 1.41, supplier: 0.92, night: 1.22, safe: 1.41 });
  let rate = E.income(s);
  all('roaster');
  near(E.income(s), rate * 1.12 * 1.22 * 1.41, 'stations');
  const pay = E.orderPay(s, 0);
  all('menu');
  near(E.orderPay(s, 0), pay * 1.22, 'orders');
  all('loyalty');
  near(E.maxTip(s), ORDERS.maxTip * 1.41);
  const { pay: p, tip } = E.serve(s, 0, 1);
  near(tip, p * ORDERS.maxTip * 1.41, 'tips');
  rate = E.income(s);
  const before = E.staffMult(s);
  all('school');
  near(E.staffMult(s), 1 + STAFF.bonus * 1.41, 'people');
  near(E.income(s), rate * E.staffMult(s) / before);
  const price = E.stationCost(s, 0);
  all('supplier');
  near(E.stationCost(s, 0), price * 0.92, 'prices');
  rate = E.income(s);
  all('night');
  near(E.away(s, 3600), rate * 3600 * OFFLINE.efficiency * 1.22, 'away');
  all('safe');
  const r = E.newState().rival.age;
  near(E.away(s, 30 * 86400), rate * OFFLINE.capHours * 1.41 * 3600 * OFFLINE.efficiency * 1.22, 'hours');
  assert.equal(s.tech.length, TECH.length);
  // The rival's clock keeps the plain 8 hours at half speed.
  const fresh = E.newState(); fresh.tech = [...s.tech];
  E.away(fresh, 30 * 86400);
  near(fresh.rival.age, r + OFFLINE.capHours * 3600 * OFFLINE.efficiency);
});

test('upgrades survive a save, an older save has none, and a new café starts the tree again', () => {
  const s = E.newState();
  s.coins = 1e9; s.lifetime = 1e11;
  E.buyTech(s, 'grinder'); E.buyTech(s, 'night');
  const back = decode(encode(s)).state;
  assert.deepEqual(back.tech, ['grinder', 'night']);
  const old = decode(JSON.stringify({ v: 2, coins: 5, methods: {} }));
  assert.deepEqual(old.state.tech, []);
  // A save cannot skip the tree: "safe" without "night", an unknown id, a text where the list goes.
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, tech: ['safe', 'grinder', 'warp', 'grinder'], methods: {} }));
  assert.deepEqual(bad.state.tech, ['grinder']);
  assert.deepEqual(decode(JSON.stringify({ v: SAVE_VERSION, tech: 'grinder', methods: {} })).state.tech, []);
  assert.deepEqual(E.newCafe(s).tech, []);
});

test('after one company, the next: bigger, and each one bought multiplies the income', () => {
  const s = E.newState();
  assert.equal(E.rivalName(s), RIVALS[0]);
  assert.equal(E.nextRival(s), false, 'the first one is not bought yet');
  const worth = E.rivalWorth(s);
  s.rival.paid = true;
  for (let f = 1; f <= RIVAL.floors; f++) E.clearFloor(s, f);
  s.rival.perks = ['hp'];
  near(E.rivalMult(s), RIVAL.bonus);
  assert.equal(E.nextRival(s), true);
  assert.deepEqual(s.rival, { age: 0, paid: false, floor: 0, bought: false, level: 1, perks: [] });
  assert.equal(E.rivalName(s), RIVALS[1]);
  near(E.rivalWorth(s), worth * RIVAL.nextWorth);
  near(E.rivalMult(s), RIVAL.bonus, 'the first company stays bought');
  assert.ok(E.marketShare(s) < 1);
  s.rival.paid = true;
  for (let f = 1; f <= RIVAL.floors; f++) E.clearFloor(s, f);
  near(E.rivalMult(s), RIVAL.bonus ** 2);
  assert.equal(E.rivalName(s, RIVALS.length), RIVALS[0] + ' 2', 'the list starts again with a number');
  const back = decode(encode(s)).state;
  assert.equal(back.rival.level, 1);
  assert.equal(E.newCafe(s).rival.level, 1);
});

test('every company has its story: its news, ten floors, a way in and an end', () => {
  assert.equal(STORY.length, RIVALS.length);
  for (const d of STORY) {
    assert.equal(d.news.length, RIVAL.news.length);
    assert.equal(d.memos.length, RIVAL.floors);
    assert.ok(d.intro && d.won.includes('{x}'));
  }
  assert.equal(tale(RIVALS.length + 1), STORY[1], 'the stories start again with the names');
  assert.deepEqual([...RIVAL.news].sort((x, y) => x - y), RIVAL.news);
  assert.ok(RIVAL.news.at(-1) < RIVAL.share, 'all the news comes before the takeover');
});

test('the special of the day: once a day, many orders, and a streak', () => {
  const s = E.newState();
  s.methods[1].unlocked = true;
  const day = 20000;
  assert.equal(E.dailyOpen(s, day), true);
  assert.notEqual(E.dailyMethod(s, day), E.dailyMethod(s, day + 1), 'another method the next day');
  assert.ok(s.methods[E.dailyMethod(s, day)].unlocked);
  near(E.dailyPay(s, day), DAILY.pay);
  assert.equal(E.serveDaily(s, day), true);
  assert.equal(E.serveDaily(s, day), false, 'only once a day');
  assert.equal(E.dailyOpen(s, day), false);
  near(E.dailyPay(s, day), DAILY.pay, 'what it paid today');
  near(E.dailyPay(s, day + 1), DAILY.pay * (1 + DAILY.streak));
  E.serveDaily(s, day + 1);
  assert.equal(s.daily.streak, 2);
  near(E.dailyPay(s, day + 3), DAILY.pay, 'a day missed: the streak is gone');
  E.serveDaily(s, day + 3);
  assert.equal(s.daily.streak, 1);
  s.daily = { day, streak: 30 };
  near(E.dailyPay(s, day + 1), DAILY.pay * (1 + DAILY.streak * DAILY.maxStreak), 'the streak stops counting');
  const base = E.newState(), busy = E.newState();
  const { pay } = E.serve(base, 0, 1);
  near(E.serve(busy, 0, 1, 0, 10).pay, pay * 10, 'serve pays as many times as it is told');
  assert.deepEqual(decode(encode(s)).state.daily, { day, streak: 30 });
  assert.deepEqual(E.newCafe(s).daily, { day, streak: 30 });
});

test('achievements: reached once, they add to the income and stay in a new café', () => {
  const ids = FEATS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  const s = E.newState();
  assert.deepEqual(E.checkFeats(s), []);
  s.coins = 1e12;
  E.buyRig(s, 0); E.buyStation(s, 0);
  const rate = E.income(s);
  for (let k = 0; k < FEAT.team; k++) E.hire(s);
  const hired = E.income(s);
  assert.deepEqual(E.checkFeats(s), ['team']);
  near(E.income(s), hired * (1 + FEAT.bonus));
  assert.deepEqual(E.checkFeats(s), [], 'only once');
  assert.equal(E.grant(s, 'untouched'), true);
  assert.equal(E.grant(s, 'untouched'), false);
  assert.equal(E.grant(s, 'nothing'), false);
  near(E.featMult(s), 1 + 2 * FEAT.bonus);
  s.served = FEAT.regular;
  assert.deepEqual(E.checkFeats(s), ['regular']);
  assert.ok(rate > 0);
  const back = decode(encode(s)).state;
  assert.deepEqual(back.feats.sort(), ['regular', 'team', 'untouched']);
  assert.equal(back.served, FEAT.regular);
  const fresh = E.newCafe(s);
  assert.deepEqual(fresh.feats, s.feats);
  assert.equal(fresh.served, s.served);
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, feats: ['team', 'warp', 'team'], served: -4, daily: { day: 'x', streak: 3 }, rival: { paid: true, floor: 2, perks: ['hp', 'a b', 7, 'tank', 'cup'], level: 1.7 }, methods: {} })).state;
  assert.deepEqual(bad.feats, ['team']);
  assert.equal(bad.served, 0);
  assert.deepEqual(bad.daily, { day: 0, streak: 0 });
  assert.deepEqual(bad.rival.perks, ['hp', 'tank'], 'no more perks than floors cleared');
  assert.equal(bad.rival.level, 1);
  const old = decode(JSON.stringify({ v: 3, coins: 1, tech: ['grinder'], rival: { age: 9, paid: true, floor: 4 }, methods: {} })).state;
  assert.deepEqual(old.rival, { age: 9, paid: true, floor: 4, bought: false, level: 0, perks: [] });
  assert.deepEqual([old.feats, old.served, old.tech], [[], 0, ['grinder']]);
});

test('the save as a text: out and back in, and what is not a save', () => {
  const s = E.newState();
  s.coins = 1234.5; s.earned = 5000; s.lifetime = 9000; s.staff = 2;
  s.methods[0] = { unlocked: true, rig: true, n: 7 };
  const text = exportText(s, 4000);
  assert.match(text, /^BCB1\.[A-Za-z0-9+/=]+$/, 'one line, safe to paste anywhere');
  const back = importText(`  ${text.slice(0, 20)}\n${text.slice(20)}  `);          // pasted with a line break and spaces
  assert.equal(back.savedAt, 4000);
  assert.equal(back.state.coins, 1234.5);
  assert.equal(back.state.staff, 2);
  assert.equal(back.state.methods[0].n, 7);
  assert.equal(importText(encode(s, 4000)).state.coins, 1234.5, 'the bare JSON of a save is taken too');
  for (const junk of ['', '   ', 'hello', 'BCB1.', 'BCB1.!!!', 'BCB1.aGVsbG8=', null, undefined]) assert.equal(importText(junk), null, String(junk));
});

test('the scenes: well formed, played once, kept in a new café and in the save', () => {
  // Every scene: a title, lines of a face and a text, six at most before the replies (eleven for the
  // opening: the story of the café is told once, without hurry), and an answer to each reply.
  for (const scene of [SCENES.opening, SCENES.envoy, ...SCENES.calls]) {
    assert.ok(scene.title && scene.who, 'a title and somebody');
    assert.ok(scene.lines.length >= 1 && scene.lines.length <= (scene === SCENES.opening ? 11 : 6), `${scene.title}: one to six lines`);
    for (const [face, text] of [...scene.lines, ...(scene.after ?? []).flat()]) assert.ok(['calm', 'worried', 'angry', NOTE].includes(face) && text.length > 3, `${scene.title}: ${face}`);
    if (scene.replies) {
      assert.ok(scene.replies.length >= 2 && scene.replies.length <= 3, 'two or three replies');
      assert.equal(scene.after.length, scene.replies.length, 'each reply is answered');
      assert.ok(scene.quiet >= 1 && scene.quiet <= scene.replies.length, 'one reply is saying nothing');
    }
  }
  assert.equal(SCENES.calls.length, RIVALS.length, 'one call for each company');
  assert.equal(callFor(SCENES.calls.length + 1), SCENES.calls[1], 'past the last company the calls start again');

  const s = E.newState();
  assert.equal(E.sawScene(s, 'opening'), false);
  assert.equal(E.seeScene(s, 'opening'), true);
  assert.equal(E.seeScene(s, 'opening', 2), false, 'a scene counts once');
  assert.equal(s.scenes.opening, 0);
  assert.equal(E.callId(s), 'call:0');
  E.seeScene(s, E.callId(s), 1);
  s.rival.level = 5;
  E.seeScene(s, E.callId(s), -1);
  assert.deepEqual(s.scenes, { opening: 0, 'call:0': 1, 'call:5': -1 });
  s.lifetime = 1e12;
  assert.deepEqual(E.newCafe(s).scenes, s.scenes, 'a new café does not forget what was said');
  assert.deepEqual(decode(encode(s)).state.scenes, s.scenes);

  // A save from before the scenes: one that has earned is past the opening, one that has not is not.
  const old = (lifetime) => JSON.stringify({ v: 4, coins: 0, earned: 0, lifetime, stars: 0, methods: {} });
  assert.deepEqual(decode(old(500)).state.scenes, { opening: 0 });
  assert.deepEqual(decode(old(0)).state.scenes, {});
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, scenes: { opening: 0, 'call:1': 2, 'a b': 1, 'call:2': 9, 'call:3': 1.5, 'call:4': '1', ['x'.repeat(41)]: 0 }, methods: {} })).state;
  assert.deepEqual(bad.scenes, { opening: 0, 'call:1': 2 }, 'only plain names and small whole numbers');
  assert.deepEqual(decode(JSON.stringify({ v: SAVE_VERSION, scenes: ['opening'], methods: {} })).state.scenes, {});
  // What was tidied up has the longest names; cut off at 24 letters, it was back after a reload.
  const tidy = { 'tidy:Cafe_Mess_2_SheetTable': 0 };
  assert.deepEqual(decode(JSON.stringify({ v: SAVE_VERSION, scenes: tidy, methods: {} })).state.scenes, tidy);
});

test('Beto\'s logistics: five levels a line, each dearer, kept in a new café and in the save', () => {
  const s = E.newState();
  assert.equal(E.buyLogistics(s, 'routes'), false, 'nothing on credit');
  s.coins = 1e12;
  assert.equal(E.logisticsCost(s, 'routes'), 2e3);
  assert.equal(E.buyLogistics(s, 'routes'), true);
  assert.equal(E.logisticsCost(s, 'routes'), 2e3 * 40);
  assert.equal(E.buyLogistics(s, 'warp'), false);
  // The second level asks for reputation 1, the fifth for 8.
  assert.equal(E.logisticsRep(s, 'routes'), 1);
  assert.equal(E.buyLogistics(s, 'routes'), false, 'not without the reputation');
  s.rep = E.repFor(7);
  for (let k = 0; k < 9; k++) E.buyLogistics(s, 'routes');
  assert.equal(s.logistics.routes, 4);
  s.rep = E.repFor(8);
  for (let k = 0; k < 9; k++) E.buyLogistics(s, 'routes');
  assert.equal(s.logistics.routes, LOGISTICS.levels, 'no level past the last');
  assert.equal(E.logisticsCost(s, 'routes'), null);
  // Routes: every station earns a tenth more for each level.
  s.methods[0].rig = true; s.methods[0].n = 1;
  const plain = E.newState(); plain.methods[0].rig = true; plain.methods[0].n = 1;
  near(E.income(s), E.income(plain) * 1.5);
  E.buyLogistics(s, 'stock'); E.buyLogistics(s, 'eyes'); E.buyLogistics(s, 'eyes');
  near(E.stockShare(s), 0.85);
  assert.equal(E.warning(s), 35);
  s.lifetime = 1e12; s.proofs = 3;
  assert.deepEqual(E.newCafe(s).logistics, { routes: 5, stock: 1, eyes: 2 }, 'they belong to the chain');
  assert.equal(E.newCafe(s).proofs, 3);
  const back = decode(encode(s)).state;
  assert.deepEqual(back.logistics, s.logistics);
  assert.equal(back.proofs, 3);
  const old = decode(JSON.stringify({ v: 5, coins: 5, methods: {} })).state;
  assert.deepEqual(old.logistics, { routes: 0, stock: 0, eyes: 0 }, 'a save from before has none');
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, logistics: { routes: 99, stock: -2, eyes: 'x', warp: 3 }, proofs: -4, methods: {} })).state;
  assert.deepEqual(bad.logistics, { routes: 5, stock: 0, eyes: 0 });
  assert.equal(bad.proofs, 0);
});

// A café far enough for the rival to act: espresso and moka with stations, a tenth of the market.
function grown() {
  const s = E.newState();
  for (let i = 0; i <= 3; i++) s.methods[i].unlocked = true;
  s.methods[0].rig = true; s.methods[0].n = 10;
  s.methods[3].rig = true; s.methods[3].n = 2;
  s.lifetime = E.rivalWorth(s) * 0.2;
  s.coins = 1e9;
  return s;
}
test('the sabotages: from the first news, never while away, one at a time, sooner near the takeover', () => {
  const s = grown();
  s.lifetime = 0;
  assert.equal(E.sabotageOn(s), false, 'not before the first piece of news');
  assert.equal(E.sabotageTick(s, 1e6), null);
  assert.equal(E.startSabotage(s, () => 0), null);
  s.lifetime = E.rivalWorth(s) / 8.99;     // just past a tenth of the market
  assert.equal(E.sabotageOn(s), true);
  assert.ok(E.sabotageGap(s) > 419 && E.sabotageGap(s) <= 420, String(E.sabotageGap(s)));
  s.lifetime = E.rivalWorth(s);            // half
  near(E.sabotageGap(s), 180);
  assert.equal(E.sabotageTick(s, 0.25), null, 'the first tick only sets the clock');
  assert.equal(s.sabotageIn, 180);
  assert.equal(E.sabotageTick(s, 179), null);
  assert.equal(E.sabotageTick(s, 2, () => 0), 'warned');
  assert.equal(s.sabotage.kind, 'reviews', 'before the contract is refused, only the soft ones');
  s.sabotage = null; s.scenes.summons = 2;
  assert.equal(E.startSabotage(s, () => 0).kind, 'supply', 'refused: MegaBrew cuts supplies most of the time');
  assert.equal(s.sabotage.warn, 15);
  assert.equal(E.startSabotage(s), null, 'one at a time');
  const rate = E.income(s);
  assert.equal(E.sabotageTick(s, 14), null);
  near(E.income(s), rate, 'nothing happens during the warning');
  assert.equal(E.sabotageTick(s, 2), 'began');
  assert.ok(E.income(s) < rate);
  // Time away ends it and pays as if nothing were stopped.
  const before = s.coins;
  E.away(s, 100);
  assert.equal(s.sabotage, null);
  near(s.coins - before, rate * 100 * 0.5);
  // Each company has its favourite; the last one has none.
  for (const [level, kind] of [[1, 'reviews'], [2, 'inspector']]) {
    const x = grown(); x.rival.level = level; x.lifetime = E.rivalWorth(x);
    assert.equal(E.startSabotage(x, () => 0).kind, kind);
  }
  const bought = grown(); bought.rival.paid = true; bought.rival.floor = 10; bought.rival.bought = true;
  assert.equal(E.sabotageOn(bought), false, 'a company bought does nothing');
  // Nothing to hit, nothing comes: no stations, no supply cut; no flame, no blackout.
  const small = E.newState(); small.lifetime = E.rivalWorth(small);
  assert.deepEqual(E.sabotageKinds(small), ['reviews', 'prices']);
  assert.deepEqual(E.sabotageKinds(grown()), SABOTAGES.filter((k) => k !== 'locals'), 'no café left behind, no trouble there');
  assert.equal(decode(encode(s)).state.sabotage, null, 'a sabotage is not saved');
});

test('each sabotage: what it takes, how it is answered, and the proof it leaves', () => {
  const begin = (kind, s = grown()) => { assert.equal(E.startSabotage(s, () => 0, kind).kind, kind); assert.equal(E.sabotageTick(s, 15), 'began'); return s; };
  // Fake reviews: no tip until three flawless orders.
  let s = begin('reviews');
  assert.equal(E.serve(s, 0, 1).tip, 0);
  E.serve(s, 0, 1e6);                                  // a slow one does not count
  assert.equal(s.sabotage.done, 1);
  E.serve(s, 0, 1); E.serve(s, 0, 1);
  assert.equal(s.proofs, 1);
  assert.equal(E.sabotageTick(s, 0.25), 'ended');
  assert.ok(E.serve(s, 0, 1).tip > 0, 'the tips are back');
  assert.equal(s.last.answered, true);
  // ...or they pass by themselves, and leave nothing.
  s = begin('reviews');
  assert.equal(E.sabotageTick(s, 179), null);
  assert.equal(E.sabotageTick(s, 2), 'ended');
  assert.equal(s.proofs, 0);
  assert.equal(s.sabotageIn, E.sabotageGap(s), 'the clock of the next one starts');

  // Supply cut: the method that earns most stops; Beto's other road costs 45 s of the whole income.
  s = grown();
  const whole = E.income(s), moka = E.methodRate(s, 3);
  begin('supply', s);
  assert.equal(s.sabotage.method, 3);
  near(E.income(s), whole - moka);
  near(E.sabotagePrice(s), 45 * whole);
  const had = s.coins;
  assert.equal(E.answerSabotage(s), true);
  near(had - s.coins, 45 * whole);
  near(E.income(s), whole);
  assert.equal(s.proofs, 1);
  const poor = begin('supply'); poor.coins = 0;
  assert.equal(E.answerSabotage(poor), false, 'not on credit');
  // The stockroom shortens it.
  const stocked = grown(); stocked.logistics.stock = 2;
  E.startSabotage(stocked, () => 0, 'supply');
  near(stocked.sabotage.left, 150 * 0.7);

  // Blackout: only the flame brews, and an order on it pays double and leaves a proof, once.
  s = grown();
  const flame = E.methodRate(s, 3), order = E.orderPay(s, 3);
  begin('blackout', s);
  near(E.income(s), flame);
  assert.equal(E.serve(s, 0, 1e6).pay > 0, true);
  assert.equal(s.proofs, 0, 'an espresso is not brewed on a flame');
  near(E.serve(s, 3, 1e6).pay, 2 * order * (E.orderPay(s, 3) / order));
  E.serve(s, 3, 1e6);
  assert.equal(s.proofs, 1);
  assert.ok(E.active(s, 'blackout'), 'it runs its time');

  // The inspector: a fine of 90 s of income when he leaves, never more than the till; a proof stops it and is spent.
  s = grown();
  begin('inspector', s);
  assert.equal(E.canAnswer(s), false, 'no proof to show');
  const fine = E.fine(s), coins = s.coins;
  near(fine, 90 * E.income(s));
  assert.equal(E.sabotageTick(s, 31), 'ended');
  assert.ok(Math.abs(coins + E.income(s) * 0 - s.coins - fine) < 1e-3);
  assert.equal(s.last.fined, fine);
  s = grown(); s.coins = 5;
  begin('inspector', s);
  assert.equal(E.fine(s), 5);
  s = grown(); s.proofs = 2;
  begin('inspector', s);
  const kept = s.coins;
  assert.equal(E.answerSabotage(s), true);
  assert.equal(s.proofs, 1, 'the proof shown is spent, and none is gained');
  assert.equal(E.sabotageTick(s, 0.25), 'ended');
  assert.equal(s.coins, kept);

  // Price war: the rival's clock runs four times faster; a branch or the special ends it.
  s = begin('prices');
  const age = s.rival.age;
  E.tick(s, 10);
  near(s.rival.age - age, 40);
  s.staff = 5; s.coins = 1e12;
  assert.equal(E.openBranch(s), true);
  assert.equal(s.proofs, 1);
  assert.equal(E.sabotageTick(s, 0.25), 'ended');
  s = begin('prices');
  E.serveDaily(s, 20000);
  assert.equal(s.proofs, 1);
  const paid = grown(); paid.rival.paid = true;
  assert.equal(E.startSabotage(paid, () => 0, 'prices'), null, 'no price war once the takeover is paid');
});

test('Beto explains each sabotage once: a scene for each kind', () => {
  assert.deepEqual(Object.keys(BETO_SAYS).sort(), [...SABOTAGES].sort());
  for (const scene of Object.values(BETO_SAYS)) {
    assert.equal(scene.who, 'beto');
    assert.ok(scene.title && scene.lines.length >= 2 && scene.lines.length <= 4);
    for (const [face, text] of scene.lines) assert.ok(['calm', 'worried', 'angry'].includes(face) && text.length > 3);
  }
});

test('reputation: from what is done by hand, in levels, never lost', () => {
  assert.deepEqual([1, 2, 3, 4, 10].map(E.repFor), [25, 75, 150, 250, 1375]);
  const s = E.newState();
  assert.equal(E.repLevel(s), 0);
  E.serve(s, 0, 1);                    // the whole tip: two points
  E.serve(s, 0, 1e6);                  // no tip: one
  assert.equal(s.rep, 3);
  s.methods[0].rig = true; s.methods[0].n = 50;
  E.tick(s, 1e6);
  assert.equal(s.rep, 3, 'the stations give none');
  s.rep = 24; assert.equal(E.repLevel(s), 0);
  s.rep = 25; assert.equal(E.repLevel(s), 1);
  s.rep = 50; near(E.repShare(s), 0.5);
  // A floor of a tower, a sabotage answered, a new café.
  const t = grown(); t.rival.paid = true;
  E.clearFloor(t, 1);
  assert.equal(t.rep, REP.floor);
  assert.equal(E.clearFloor(t, 1), false);
  assert.equal(t.rep, REP.floor, 'a floor counts once');
  const u = grown(); u.staff = 5; u.coins = 1e12;
  E.startSabotage(u, () => 0, 'prices'); E.sabotageTick(u, 15); E.openBranch(u);
  assert.equal(u.rep, REP.sabotage);
  s.lifetime = 1e12;
  assert.equal(E.newCafe(s).rep, 50 + REP.cafe);
  assert.equal(decode(encode(s)).state.rep, 50);
  // A save from before: the reputation of its orders and its floors.
  const old = decode(JSON.stringify({ v: 6, served: 40, rival: { paid: true, floor: 3 }, methods: {} })).state;
  assert.equal(old.rep, 40 + 3 * REP.floor);
  assert.equal(decode(JSON.stringify({ v: SAVE_VERSION, rep: -5, methods: {} })).state.rep, 0);
});

test('the five coffee machines: in order, by reputation, and what each gives', () => {
  assert.equal(MACHINES.length, 5);
  const s = E.newState();
  s.coins = 1e30;
  assert.equal(E.machineOpen(s), false);
  assert.equal(E.buyMachine(s), false, 'not without the reputation');
  s.rep = E.repFor(2);
  const par = E.par(s, 0), pay = E.orderPay(s, 0);
  assert.equal(E.machineCost(s), 5e5);
  assert.equal(E.buyMachine(s), true);
  near(E.par(s, 0), par * 1.25, 'the semi-automatic gives time');
  assert.equal(E.buyMachine(s), false, 'the two groups ask for reputation 4');
  s.rep = E.repFor(7);
  E.buyMachine(s);
  near(E.orderPay(s, 0), pay * 1.5, 'two groups: an order pays half as much again');
  // One mistake costs a tenth of the tip, until the multi-boiler forgives it.
  near(E.serve(s, 0, 1, 1).tip, E.orderPay(s, 0) * E.maxTip(s) * 0.9);
  E.buyMachine(s);
  assert.equal(s.machine.model, 3);
  assert.equal(E.serve(s, 0, 1, 1).full, true);
  assert.equal(E.serve(s, 0, 1, 2).full, false);
  // The last one also asks for a company bought.
  s.rep = E.repFor(10);
  assert.equal(E.buyMachine(s), false);
  s.rival.paid = true; s.rival.floor = 10; s.rival.bought = true;
  assert.equal(E.buyMachine(s), true);
  near(E.orderPay(s, 0) / E.rivalMult(s), pay * 2.5);
  assert.equal(E.machineCost(s), null);
  assert.equal(E.buyMachine(s), false);
  const poor = E.newState(); poor.rep = E.repFor(2);
  assert.equal(E.buyMachine(poor), false, 'nothing on credit');
});

test('the fittings of a machine, and what a new café keeps of it', () => {
  const s = E.newState();
  s.coins = 1e30; s.rep = E.repFor(4);
  assert.deepEqual([0, 1, 2].map(() => { const c = E.fittingCost(s); E.buyFitting(s); return c; }), [2e3, 6e3, 18e3]);
  assert.equal(E.fittingCost(s), null);
  assert.equal(E.buyFitting(s), false);
  near(E.machinePar(s), 1.24);
  E.buyMachine(s);
  assert.equal(s.machine.fittings, 0, 'a new machine comes bare');
  near(E.fittingCost(s), 5e5 * 0.1);
  E.buyFitting(s);
  near(E.machinePar(s), 1.25 * 1.08);
  E.buyMachine(s);
  assert.deepEqual(decode(encode(s)).state.machine, { model: 2, fittings: 0, best: 2 });
  // A new café: the machine goes with the player, fittings and all.
  E.buyFitting(s);
  s.lifetime = 1e12;
  const next = E.newCafe(s);
  assert.deepEqual(next.machine, { model: 2, fittings: 1, best: 2 });
  assert.equal(E.machineCost(next), 1e12, 'and the next one costs what it always did');
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, machine: { model: 99, fittings: 9, best: -1 }, methods: {} })).state;
  assert.deepEqual(bad.machine, { model: 4, fittings: 3, best: 4 });
  assert.deepEqual(decode(JSON.stringify({ v: 6, methods: {} })).state.machine, { model: 0, fittings: 0, best: 0 });
});

test('the floor upstairs: from the second café, open when the machine can keep up', () => {
  const s = E.newState();
  s.methods[0].rig = true; s.methods[0].n = 10;
  assert.equal(E.upstairsNeeds(s), null, 'the first café has none');
  assert.equal(E.upstairsOpen(s), false);
  const plain = E.stationIncome(s), rail = E.queueSize(s);
  s.locals = [{ rent: 0, staff: 0, lead: true }];
  assert.equal(E.upstairsNeeds(s), 1);
  assert.equal(E.upstairsOpen(s), false);
  near(E.stationIncome(s), plain, 'shut, it takes nothing away');
  s.machine.model = 1;
  assert.ok(E.upstairsOpen(s));
  near(E.stationIncome(s), plain * UPSTAIRS.income);
  assert.equal(E.queueSize(s), rail + UPSTAIRS.queue);
  // A bigger chain asks for a better machine, up to the last one.
  for (const [cafes, model] of UPSTAIRS.needs) {
    s.locals = Array.from({ length: cafes - 1 }, () => ({ rent: 0, staff: 0, lead: true }));
    assert.equal(E.upstairsNeeds(s), model);
    s.machine.model = model - 1;
    assert.equal(E.upstairsOpen(s), false);
    s.machine.model = model;
    assert.ok(E.upstairsOpen(s));
  }
  assert.ok(UPSTAIRS.needs.at(-1)[1] === MACHINES.length - 1);
});

test('the cafés left behind stay open: a rent, their people, somebody in charge', () => {
  const s = E.newState();
  s.methods[0].rig = true; s.methods[0].n = 10;
  s.staff = 4; s.lifetime = 1e12;
  const was = E.stationIncome(s);
  near(E.income(s), was, 'no rent with no café left');
  const next = E.newCafe(s);
  assert.equal(next.staff, 0, 'new people are hired in the new café');
  assert.deepEqual(next.locals, [{ rent: LOCAL.rent * was, staff: 4, lead: true }]);
  near(E.income(next), LOCAL.rent * was, 'the rent comes in from the first second');
  assert.equal(E.stationIncome(next), 0);
  near(E.orderPay(next, 0), E.orderPay(Object.assign(E.newState(), { stars: next.stars }), 0), 'the rent does not make an order worth more');
  assert.equal(E.people(next), 4, 'they still work for the chain');
  const before = next.coins;
  E.tick(next, 10);
  near(next.coins - before, 10 * LOCAL.rent * was);
  // Nobody hired, nobody in charge: half the rent, until one of the new people is sent.
  next.methods[0].rig = true; next.methods[0].n = 10;
  const worth = E.stationIncome(next);
  const third = E.newCafe(next);
  assert.equal(third.locals[1].lead, false);
  const half = E.localRent(third, third.locals[1]);
  near(half, third.locals[1].rent * LOCAL.noLead);
  assert.equal(E.sendLead(third, 1), false, 'nobody to send');
  third.staff = 2;
  assert.equal(E.sendLead(third, 0), false, 'that one has somebody');
  assert.equal(E.sendLead(third, 1), true);
  assert.equal(third.staff, 1);
  assert.equal(third.locals[1].staff, 1);
  near(E.localRent(third, third.locals[1]), 2 * half);
  assert.equal(E.sendLead(third, 7), false);
  // The rent of a café is what its own stations earned, not the rents it was collecting.
  near(third.locals[1].rent, LOCAL.rent * worth);
  // Beto's routes raise it.
  const plain = E.rent(third);
  third.logistics.routes = 2;
  near(E.rent(third), plain * 1.2);
  // Saved, repaired, and an older save has none.
  assert.deepEqual(decode(encode(third)).state.locals, third.locals);
  assert.deepEqual(decode(JSON.stringify({ v: 7, methods: {} })).state.locals, []);
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, locals: [{ rent: -4, staff: 2.7, lead: 1 }, null, 'x', { rent: 3 }], methods: {} })).state;
  assert.deepEqual(bad.locals, [{ rent: 0, staff: 2, lead: true }, { rent: 3, staff: 0, lead: false }]);
  // Past forty they are counted together, and nothing is lost.
  let many = E.newState(), total = 0; many.lifetime = 1e12;
  for (let k = 0; k < LOCAL.kept + 5; k++) { many.methods[0].rig = true; many.methods[0].n = 1; many.staff = 1; total += LOCAL.rent * E.stationIncome(many); many = E.newCafe(many); }
  assert.equal(many.locals.length, LOCAL.kept);
  assert.equal(E.people(many), LOCAL.kept + 5);
  near(E.rent(many), total);
});

test('trouble at the cafés left: the rent stops until Beto is sent, and it costs nothing', () => {
  const s = grown();
  assert.equal(E.startSabotage(s, () => 0, 'locals'), null, 'not with no café left');
  s.locals = [{ rent: 100, staff: 3, lead: true }];
  const whole = E.income(s);
  E.startSabotage(s, () => 0, 'locals');
  E.sabotageTick(s, 15);
  near(E.income(s), whole - 100);
  assert.equal(E.canAnswer(s), true);
  const coins = s.coins;
  assert.equal(E.answerSabotage(s), true);
  assert.equal(s.coins, coins);
  near(E.income(s), whole);
  assert.equal(s.proofs, 1);
  assert.deepEqual(s.locals, [{ rent: 100, staff: 3, lead: true }], 'a café is never closed or taken');
});

test('harder customers: a longer queue, patience, conditions', () => {
  const s = E.newState();
  s.methods[0].rig = true; s.methods[0].n = 1;
  assert.equal(E.queueSize(s), 3);
  assert.equal(E.patience(s), null, 'nobody leaves during the first orders');
  s.served = GUESTS.patience.free;
  assert.equal(E.patience(s), GUESTS.patience.early, 'then they wait long, but not for ever');
  assert.equal(E.patience(s, false), null, 'unless the early clock is off');
  // One who leaves takes nothing away there and then: it is a complaint, read when the till is counted.
  s.rep = 10;
  E.walkOut(s); E.walkOut(s);
  assert.equal(s.rep, 10);
  assert.equal(E.complaints(s), 2);
  assert.equal(E.complaintCost(s), 2 * REP.walkout);
  assert.equal(E.closeDay(s).lost, 2 * REP.walkout);
  assert.equal(s.rep, 10 - 2 * REP.walkout);
  assert.equal(E.complaints(s), 0, 'a new day starts with none');
  s.rep = 1;
  E.walkOut(s);
  assert.equal(E.closeDay(s).lost, 1, 'never under none');
  assert.equal(s.rep, 0);
  assert.equal(E.rollGuest(s, () => 0), null, 'and they are all alike');
  s.rep = E.repFor(3);
  assert.equal(E.queueSize(s), 4);
  assert.equal(E.patience(s), 4);
  s.locals = Array.from({ length: 4 }, () => ({ rent: 0, staff: 0, lead: false }));
  near(E.patience(s), 3.4, 'shorter with each café left');
  s.locals = Array.from({ length: 30 }, () => ({ rent: 0, staff: 0, lead: false }));
  assert.equal(E.patience(s), GUESTS.patience.min);
  s.locals = [];
  s.rep = E.repFor(6);
  assert.equal(E.queueSize(s), 5);
  // The conditions: what each changes of the par and the pay.
  const par = E.par(s, 0), plain = E.orderPay(s, 0);
  const pays = (cond, seconds, mistakes = 0) => { const c = E.newState(); Object.assign(c, JSON.parse(JSON.stringify(s))); return E.serve(c, 0, seconds, mistakes, 1, { kind: 'plain', cond, signs: [] }); };
  near(E.guestPar(s, 0, { cond: 'togo' }), 0.7 * par);
  near(E.guestPar(s, 0, null), par);
  near(pays('double', 1).pay, 1.5 * plain);
  assert.equal(pays('double', 0.8 * par).full, true);
  assert.equal(pays('double', par).full, false, 'a double leaves less time');
  assert.equal(pays('togo', 0.75 * par).full, false);
  near(pays('togo', 1).pay, 1.2 * plain);
  assert.equal(pays('perfect', 2 * par).full, true, 'no rush');
  assert.equal(pays('perfect', 1, 1).tip, 0, 'but perfect');
  assert.equal(pays(null, 1, 1).tip > 0, true);
  // One condition at most, and only on plain customers.
  s.rep = E.repFor(1);
  for (let k = 0; k < 200; k++) { const g = E.rollGuest(s); assert.ok(['plain', 'taste'].includes(g.kind)); assert.ok(g.cond === null || GUESTS.conds.some((c) => c.id === g.cond)); }
  assert.equal(E.rollGuest(s, () => 0.99).cond, null);
});

test('the critic: a perfect cup gives a lot of reputation, anything less none', () => {
  const s = E.newState();
  s.methods[0].rig = true; s.methods[0].n = 1;
  s.rep = E.repFor(4);
  const seq = (list) => { let k = 0; return () => list[Math.min(k++, list.length - 1)]; };
  assert.equal(E.rollGuest(s, seq([0.01, 0.99])).kind, 'critic');
  s.rep = E.repFor(3);
  assert.notEqual(E.rollGuest(s, seq([0.01, 0.99])).kind, 'critic', 'not before reputation 4');
  const critic = { kind: 'critic', cond: null, signs: [false, false, false] };
  let had = s.rep;
  assert.equal(E.serve(s, 0, 1, 0, 1, critic).full, true);
  assert.equal(s.rep - had, GUESTS.critic.gain);
  had = s.rep;
  E.serve(s, 0, 1000, 0, 1, critic);
  assert.equal(s.rep, had, 'a bad one gives nothing');
});

test('the infiltrator: its signs, turned away, served, and a person turned away by mistake', () => {
  const s = grown();
  s.rep = E.repFor(2);
  assert.equal(E.spiesOn(s), true);
  const seq = (list) => { let k = 0; return () => list[Math.min(k++, list.length - 1)]; };
  const spy = E.rollGuest(s, seq([0.01, 0.5, 0.9]));
  assert.equal(spy.kind, 'spy');
  assert.deepEqual(spy.signs, [true, true, true]);
  assert.deepEqual(E.rollGuest(s, seq([0.01, 0.5, 0.1])).signs, [true, false, true], 'two odd signs at least');
  for (let k = 0; k < 300; k++) {
    const g = E.rollGuest(s), odd = g.signs.filter(Boolean).length;
    assert.equal(odd >= GUESTS.spy.odd, g.kind === 'spy', 'the signs never lie');
  }
  // No rival that acts, no infiltrators.
  const calm = E.newState(); calm.rep = E.repFor(5);
  assert.equal(E.spiesOn(calm), false);
  for (let k = 0; k < 100; k++) assert.notEqual(E.rollGuest(calm).kind, 'spy');
  // Turned away: a proof and reputation.
  let rep = s.rep;
  assert.equal(E.refuse(s, spy), 'caught');
  assert.equal(s.proofs, 1);
  assert.equal(s.rep - rep, GUESTS.spy.gain);
  // Served: it is paid like anybody, and the rival gets ahead.
  const age = s.rival.age;
  assert.ok(E.serve(s, 0, 1, 0, 1, spy).pay > 0);
  assert.equal(s.rival.age - age, GUESTS.spy.ahead);
  // A person turned away costs reputation, never the level reached.
  s.rep = E.repFor(2) + 25;
  assert.equal(E.refuse(s, { kind: 'plain', cond: null, signs: [true, false, false] }), 'wrong');
  assert.equal(s.rep, E.repFor(2) + 15);
  s.rep = E.repFor(2) + 4;
  E.refuse(s, null);
  assert.equal(s.rep, E.repFor(2));
  assert.equal(E.repLevel(s), 2);
});

test('the city: where each café stands, who runs it, how much of it is yours', () => {
  assert.deepEqual(E.cafePlace(0), { district: 0, number: 1, lead: 'Rosa' });
  assert.deepEqual(E.cafePlace(9), { district: 1, number: 2, lead: 'Yolanda' });
  assert.equal(new Set(CITY.districts.map((d) => d.id)).size, 8);
  const s = E.newState();
  assert.equal(E.cityHeld(s), 0);
  s.lifetime = E.rivalWorth(s);
  near(E.cityHeld(s), 4, 'half the market, half the districts');
  s.rival.bought = true;
  assert.equal(E.cityHeld(s), 8);
});

test('the contract: signed in the tower, every income doubles; refused, nothing changes', () => {
  const s = E.newState();
  s.methods[0] = { unlocked: true, rig: true, n: 3 };
  s.locals.push({ rent: 5, staff: 1, lead: true });
  const before = E.income(s);
  E.seeScene(s, 'summons', 2);
  assert.equal(E.pact(s), false);
  near(E.income(s), before, 'refused');
  const t = E.newState();
  t.methods[0] = { unlocked: true, rig: true, n: 3 };
  t.locals.push({ rent: 5, staff: 1, lead: true });
  E.seeScene(t, 'summons', 1);
  assert.equal(E.pact(t), true);
  near(E.income(t), before * 2, 'signed');
});

test('the file: five parts, and the first company is not bought without it', () => {
  const s = E.newState();
  s.lifetime = E.rivalWorth(s);
  assert.equal(E.fileDone(s), false);
  E.serve(s, 0, 1);
  assert.equal(s.quit, 0, 'nobody quits before the contract is refused');
  s.scenes.summons = 2;
  E.serve(s, 0, 1);
  assert.equal(s.quit, 1, 'a cup with the full tip: one who can leave the rival');
  E.serve(s, 0, 1e6);
  assert.equal(s.quit, 1, 'a late cup: nobody');
  filed(s);
  delete s.scenes.scandal;
  assert.ok(E.fileDone(s));
  assert.equal(E.canTakeover(s), false, 'the story is not out yet');
  s.scenes.scandal = 0;
  assert.ok(E.canTakeover(s));
  s.locals.pop();
  assert.equal(E.canTakeover(s), false, 'nine cafés');
  // The companies after the first sell at half the market, as before.
  const next = E.newState();
  next.rival.level = 1;
  next.lifetime = E.rivalWorth(next);
  assert.ok(E.canTakeover(next));
  // The file survives a save.
  assert.equal(decode(encode(s)).state.quit, s.quit);
});

test('the day: its parts, its closing and its aim', () => {
  const s = E.newState();
  s.methods[0].n = 10;
  assert.equal(E.dayPart(s).id, 'morning');
  assert.equal(E.dayTick(s, 1), false);
  assert.equal(E.dayTick(s, DAY.parts[0].lasts), true);
  assert.equal(E.dayPart(s).id, 'afternoon');
  E.dayTick(s, 1e6);
  assert.ok(E.dayOver(s));
  assert.equal(E.dayPart(s).id, 'evening', 'it waits for the till, however long it takes');
  for (let k = 0; k < E.dayGoal(s); k++) E.serve(s, 0, 0);
  E.walkOut(s);
  assert.equal(s.shift.served, E.dayGoal(s));
  assert.equal(s.shift.lost, 1);
  assert.ok(E.dayWon(s));
  const had = s.coins, rep = s.rep, back = decode(encode(s)).state;
  assert.equal(back.shift.served, s.shift.served, 'a day under way survives a save');
  const { won, prize } = E.closeDay(s);
  assert.ok(won && prize > 0);
  near(s.coins, had + prize);
  assert.equal(s.rep, rep + DAY.prize.rep - REP.walkout, 'the aim of the day, less the complaint of who left');
  assert.deepEqual(s.shift, E.newShift(2));
  assert.deepEqual(E.closeDay(s), { won: false, prize: 0, lost: 0 }, 'an aim missed takes nothing away');
});

test('the room gets dirty with the hours, one place each, and is cleaned by hand', () => {
  const s = E.newState();
  E.dayTick(s, DIRT.every - 1);
  assert.equal(s.dirt.length, 0, 'the day opens clean');
  E.dayTick(s, 1);
  assert.equal(s.dirt.length, 1);
  E.dayTick(s, 1e6);
  assert.equal(s.dirt.length, Math.min(DIRT.places, Math.floor(E.dayLength() / DIRT.every)));
  assert.equal(new Set(s.dirt.map((d) => d.at)).size, s.dirt.length, 'never two in one place');
  E.dayTick(s, 1e6);
  assert.equal(s.shift.soiled, Math.floor(E.dayLength() / DIRT.every), 'nothing more comes while the till waits');
  const { at } = s.dirt[0], n = s.dirt.length;
  assert.ok(E.cleanUp(s, at));
  assert.equal(E.cleanUp(s, at), false, 'only once');
  assert.equal(s.dirt.length, n - 1);
});

test('a room left dirty brings complaints the next day, until it is clean', () => {
  const left = (n) => { const s = E.newState(); s.rep = 50; E.dayTick(s, 1e6); s.dirt = s.dirt.slice(0, n); E.closeDay(s); return s; };
  // A whole day played in steps: how many complain.
  const day = (s, each = () => {}) => { let n = 0; for (let t = 0; t < E.dayLength(); t += 0.5) { E.dayTick(s, 0.5); if (E.dirtComplaint(s)) n += 1; each(s); } return n; };
  assert.equal(day(left(0)), 0, 'a clean room: none, however dirty the day gets');
  assert.equal(day(left(1)), 1);
  assert.equal(day(left(8)), DIRT.most);
  const early = left(8);
  assert.equal(day(early, (s) => { if (s.shift.t > DIRT.first + 1) for (const d of [...s.dirt]) if (d.old) E.cleanUp(s, d.at); }), 1, 'cleaned after the first complaint: no more');
  const quick = left(8);
  for (const d of [...quick.dirt]) E.cleanUp(quick, d.at);
  assert.equal(day(quick), 0, 'cleaned before anybody sat down: none');
  // They cost what a customer who leaves costs, when the till is counted.
  const s = left(8), rep = s.rep;
  day(s);
  assert.equal(E.complaints(s), DIRT.most);
  assert.equal(E.closeDay(s).lost, DIRT.most * REP.walkout);
  assert.equal(s.rep, rep - DIRT.most * REP.walkout);
  assert.equal(E.staleDirt(s), s.dirt.length, 'and what is still there is from a day before again');
  assert.ok(s.dirt.length <= DIRT.places);
});

test('the dirt is in the save, and a damaged one does no harm', () => {
  const s = E.newState();
  E.dayTick(s, 1e6); E.closeDay(s); E.dayTick(s, DIRT.every);
  const back = decode(encode(s)).state;
  assert.deepEqual(back.dirt, s.dirt);
  assert.deepEqual(back.shift, s.shift);
  const data = JSON.parse(encode(s));
  data.dirt = [{ at: 0, old: 1 }, { at: 0 }, { at: -1 }, { at: 1.5 }, { at: DIRT.places }, null, 'x'];
  assert.deepEqual(decode(JSON.stringify(data)).state.dirt, [{ at: 0, old: true }]);
  delete data.dirt; delete data.shift.soiled; delete data.shift.sour;
  const old = decode(JSON.stringify(data)).state;
  assert.deepEqual(old.dirt, [], 'a save from before the dirt: a clean room');
  assert.equal(old.shift.sour, 0);
  assert.deepEqual(E.newCafe(s).dirt, [], 'a new café is clean');
});

test('the evening gives reputation for a whole tip, and only then', () => {
  const day = E.newState(), evening = E.newState();
  E.dayTick(evening, 1e6);
  E.serve(day, 0, 0); E.serve(evening, 0, 0);
  assert.equal(evening.rep, day.rep + 1);
  E.serve(day, 0, 1e6); E.serve(evening, 0, 1e6);
  assert.equal(evening.rep, day.rep + 1);
});

test('the cup test pays only with the whole tip', () => {
  const a = E.newState(), b = E.newState(), taste = { kind: 'taste', cond: null, signs: [] };
  near(E.serve(a, 0, 0, 0, 1, taste).pay, E.serve(b, 0, 0).pay * GUESTS.taste.pay);
  assert.equal(a.rep, b.rep + GUESTS.taste.gain);
  near(E.serve(a, 0, 1e6, 0, 1, taste).pay, E.serve(b, 0, 1e6).pay);
  assert.equal(a.rep, b.rep + GUESTS.taste.gain);
});

test('the blind tasting: one try a day, three flawless cups, a cheaper company', () => {
  const s = E.newState();
  assert.equal(E.startDuel(s), false, 'not without a share of the market');
  s.lifetime = E.rivalWorth(s);
  const price = E.takeoverPrice(s);
  assert.ok(E.startDuel(s));
  assert.equal(E.serve(s, 0, 0).duel, 'cup');
  assert.equal(E.serve(s, 0, 0, 3).duel, 'lost');
  assert.equal(E.serve(s, 0, 0).duel, null);
  assert.equal(E.canDuel(s), false, 'not twice in a day');
  E.closeDay(s);
  assert.ok(E.startDuel(s));
  E.walkOut(s);
  assert.equal(s.duel.left, 0, 'a customer who leaves loses it');
  E.closeDay(s);
  E.startDuel(s);
  E.serve(s, 0, 0); E.serve(s, 0, 0);
  assert.equal(decode(encode(s)).state.duel.left, 1);
  assert.equal(E.serve(s, 0, 0).duel, 'won');
  near(E.takeoverPrice(s), price * DUEL.price);
  assert.equal(E.duelOpen(s), false);
});

test('the cheap beans: more coins, no reputation, and a way out', () => {
  const s = E.newState();
  s.methods[0].n = 10;
  const rate = E.stationIncome(s), rep = s.rep;
  E.seeScene(s, 'beans', 1); E.sceneAnswered(s, 'beans', 1);
  near(E.stationIncome(s), rate * BEANS.stations);
  E.serve(s, 0, 0);
  assert.equal(s.rep, rep + REP.order, 'a perfect cup is only one more order');
  assert.equal(E.beansNoticed(s), false);
  s.served += BEANS.after;
  assert.ok(E.beansNoticed(s));
  assert.ok(E.beansOn(decode(encode(s)).state));
  s.coins = 1;
  assert.ok(E.throwBeans(s));
  assert.equal(s.coins, 0, 'it never leaves a debt');
  near(E.stationIncome(s), rate);
  assert.equal(E.throwBeans(s), false);
  const no = E.newState();
  E.seeScene(no, 'beans', 2); E.sceneAnswered(no, 'beans', 2);
  assert.equal(no.rep, BEANS.refused);
  assert.equal(E.beansOn(no), false);
});

test('what the man from the tower hears moves the sabotages until the summons', () => {
  const s = E.newState(), gap = E.sabotageGap(s);
  s.scenes.envoy = 1; assert.ok(E.sabotageGap(s) < gap);
  s.scenes.envoy = 2; assert.ok(E.sabotageGap(s) > gap);
  s.scenes.summons = 2; near(E.sabotageGap(s), gap);
  s.scenes = { envoy: 0 }; near(E.sabotageGap(s), gap);
});

test('a save from before the day opens on its first morning', () => {
  const old = JSON.parse(encode(rich(50)));
  const data = old.state ?? old;
  delete data.shift; delete data.duel; delete data.beansAt; data.v = 8; old.v = 8;
  const { state } = decode(JSON.stringify(old));
  assert.deepEqual(state.shift, E.newShift(1));
  assert.deepEqual(state.duel, { day: 0, left: 0, won: false });
  assert.equal(state.coins, 50);
});

test('a new café keeps the day; a tasting won stays won, one under way does not', () => {
  const s = E.newState();
  s.shift.day = 4; s.duel = { day: 4, left: 2, won: false };
  const next = E.newCafe(s);
  assert.equal(next.shift.day, 4);
  assert.equal(next.duel.left, 0);
});

test('the upgrades cost what their design says', () => {
  // docs/features/upgrades/design.md, the table of the nine.
  const prices = { grinder: 400, boilers: 3e4, roaster: 5e6, menu: 2e4, loyalty: 2e6, school: 5e4, supplier: 8e6, night: 4e4, safe: 4e6 };
  assert.deepEqual(Object.fromEntries(TECH.map((d) => [d.id, d.price])), prices);
});

test('with every upgrade an order still pays 30 seconds of income at least, and time away never more than all of it', () => {
  const s = rich();
  E.buyRig(s, 0);
  for (let n = 0; n < 100; n++) E.buyStation(s, 0);
  // Each one after the one it needs: the list is gone through until nothing more can be bought.
  for (let round = 0; round < TECH.length; round++) for (const d of TECH) E.buyTech(s, d.id);
  assert.equal(s.tech.length, TECH.length);
  near(E.orderPay(s, 0), ORDERS.incomeFloor * E.stationIncome(s) * E.tech(s, 'orders'));
  assert.ok(E.orderPay(s, 0) >= ORDERS.incomeFloor * E.income(s));
  // The night shift takes the half to 0.61. Were the half ever raised, the share stops at the whole.
  near(E.awayShare(s), 0.61);
  const was = OFFLINE.efficiency;
  OFFLINE.efficiency = 0.9;
  try {
    assert.equal(E.awayShare(s), 1);
    near(E.away(s, 3600), E.income(s) * 3600);
  } finally { OFFLINE.efficiency = was; }
});

test('the robots of a tower that was won carry for Beto: a level of Routes each, and they never brew', () => {
  const s = rich();
  E.buyRig(s, 0); E.buyStation(s, 0);
  assert.equal(E.robotCrews(s), 0);
  near(E.routesMult(s), 1);
  const pay = E.orderPay(s, 0), par = E.par(s, 0);
  s.rival.bought = true;
  assert.equal(E.robotCrews(s), 1);
  near(E.routesMult(s), 1 + LOGISTICS.routes);
  // On top of the levels that were bought, the last one too, and they are not a level to buy.
  s.rep = 1e6;
  for (let k = 0; k < LOGISTICS.levels; k++) assert.equal(E.buyLogistics(s, 'routes'), true);
  assert.equal(E.logisticsLevel(s, 'routes'), LOGISTICS.levels);
  near(E.routesMult(s), 1 + LOGISTICS.routes * (LOGISTICS.levels + 1));
  // The next company: one crew more.
  s.rival.level = 2; s.rival.bought = false;
  assert.equal(E.robotCrews(s), 2);
  // Nothing of theirs is in the cup: the time of a brew is the same, and what an order pays grows only as the stations do.
  assert.equal(E.par(s, 0), par);
  s.rival.level = 0; s.logistics.routes = 0;
  near(E.orderPay(s, 0), pay);
  // A new café and a save keep them: they come from the companies bought.
  s.rival.level = 1; s.lifetime = PRESTIGE.starScale * PRESTIGE.minStars ** 2;
  assert.equal(E.robotCrews(E.newCafe(s)), 1);
  assert.equal(E.robotCrews(decode(encode(s)).state), 1);
});

test('the achievements the café shows by itself: each from its own condition, and no other', () => {
  const only = (id, set) => { const s = E.newState(); set(s); assert.deepEqual(E.checkFeats(s), [id], id); assert.deepEqual(E.checkFeats(s), [], `${id} only once`); };
  only('line', (s) => { s.methods[0].n = FEAT.line - 1; s.methods[1].n = 1; });
  only('chain', (s) => { s.branches = 1; });
  only('menu', (s) => { for (const m of s.methods) m.unlocked = true; });
  only('tree', (s) => { s.tech = TECH.map((d) => d.id); });
  only('week', (s) => { s.daily.streak = FEAT.week; });
  only('star', (s) => { s.stars = 1; });
  only('owner', (s) => { s.rival.bought = true; });
  // One short of each: nothing yet.
  const near1 = E.newState();
  near1.methods[0].n = FEAT.line - 1; near1.daily.streak = FEAT.week - 1; near1.tech = TECH.slice(1).map((d) => d.id);
  for (const m of near1.methods.slice(1)) m.unlocked = true;
  near1.methods[0].unlocked = false;
  assert.deepEqual(E.checkFeats(near1), []);
});

test('the night shift: only with its upgrade, once a day at closing time, and gone with the day', () => {
  const s = rich();
  E.dayTick(s, 1e6);
  assert.ok(E.dayOver(s));
  assert.equal(E.canNight(s), false, 'not without the upgrade');
  assert.equal(E.startNight(s), false);
  assert.ok(E.buyTech(s, 'grinder') && E.buyTech(s, 'night'));
  const early = rich(); early.tech = ['grinder', 'night'];
  assert.equal(E.canNight(early), false, 'not before the evening is over');
  assert.ok(E.canNight(s) && E.startNight(s));
  assert.equal(E.nightOn(s), true);
  assert.equal(E.dayOver(s), false, 'the day goes on');
  assert.equal(E.dayPart(s).id, 'night');
  assert.equal(E.dayLength(s), E.dayLength() + NIGHT.part.lasts);
  assert.equal(E.canNight(s), false, 'once a day');
  const back = decode(encode(s)).state;
  assert.equal(E.nightOn(back), true, 'a night under way survives a save');
  assert.equal(back.shift.t, s.shift.t);
  assert.equal(E.dayTick(s, NIGHT.part.lasts - 1), false);
  assert.equal(E.dayOver(s), false);
  E.dayTick(s, 1e6);
  assert.ok(E.dayOver(s));
  assert.equal(E.dayPart(s).id, 'night', 'it waits for the till');
  assert.equal(E.canNight(s), false);
  E.closeDay(s);
  assert.deepEqual(s.shift, E.newShift(2));
  assert.equal(E.nightOn(s), false);
  assert.equal(E.dayLength(s), E.dayLength());
});

test('by night: a short rail, twice the reputation, more infiltrators and odder people', () => {
  const day = grown(), night = grown();
  for (const s of [day, night]) { s.rep = E.repFor(6); s.tech = ['grinder', 'night']; E.dayTick(s, 1e6); }
  E.startNight(night);
  assert.equal(E.queueSize(night), NIGHT.queue);
  assert.ok(E.queueSize(day) > NIGHT.queue);
  // The reputation of the order itself: the evening's extra point by day, and all of it twice by night.
  let a = day.rep, b = night.rep;
  E.serve(day, 0, 0); E.serve(night, 0, 0);
  assert.equal(day.rep - a, REP.order + REP.full + 1);
  assert.equal(night.rep - b, (REP.order + REP.full) * NIGHT.rep);
  a = day.rep; b = night.rep;
  E.serve(day, 0, 1e6); E.serve(night, 0, 1e6);
  assert.equal(day.rep - a, REP.order);
  assert.equal(night.rep - b, REP.order * NIGHT.rep);
  // What a cup test gives is the same at any hour.
  const taste = { kind: 'taste', cond: null, signs: [] };
  b = night.rep;
  E.serve(night, 0, 0, 0, 1, taste);
  assert.equal(night.rep - b, (REP.order + REP.full) * NIGHT.rep + GUESTS.taste.gain);
  // Who comes: the same dice, another night.
  const seq = (list) => { let k = 0; return () => list[Math.min(k++, list.length - 1)]; };
  const chance = [GUESTS.spy.chance, GUESTS.spy.liked].find((c) => E.rollGuest(day, seq([c - 0.001, 0.9, 0.9])).kind === 'spy' && E.rollGuest(day, seq([c + 0.001, 0.9, 0.9])).kind !== 'spy');
  assert.ok(chance, 'the chance of an infiltrator by day');
  const between = chance * (1 + NIGHT.spy) / 2;
  assert.notEqual(E.rollGuest(day, seq([between, 0.9, 0.9])).kind, 'spy');
  assert.equal(E.rollGuest(night, seq([between, 0.9, 0.9])).kind, 'spy');
  // A plain customer: the condition and the odd habit come more often.
  const cond = (GUESTS.condChance + NIGHT.cond) / 2, quirk = (GUESTS.spy.quirk + NIGHT.quirk) / 2;
  // The dice of a plain customer, in the order they are thrown: infiltrator, critic, cup test, condition; then which sign, and whether it shows.
  assert.equal(E.rollGuest(day, seq([0.999, 0.999, 0.999, cond, 0.1])).cond, null);
  assert.notEqual(E.rollGuest(night, seq([0.999, 0.999, 0.999, cond, 0.1])).cond, null);
  assert.equal(E.rollGuest(day, seq([0.999, 0.999, 0.999, 0.999, 0.1, quirk])).signs.filter(Boolean).length, 0);
  assert.equal(E.rollGuest(night, seq([0.999, 0.999, 0.999, 0.999, 0.1, quirk])).signs.filter(Boolean).length, 1);
  for (let k = 0; k < 300; k++) {
    const g = E.rollGuest(night), odd = g.signs.filter(Boolean).length;
    assert.equal(odd >= GUESTS.spy.odd, g.kind === 'spy', 'by night the signs do not lie either');
  }
});

test('the regulars: a first talk, a line for each water, and a talk for each share of the market', () => {
  const lines = (scene) => { assert.ok(scene.who && scene.title && scene.lines.length, 'a scene has somebody, a title and lines'); return scene.lines.length; };
  for (const [id, r] of Object.entries(REGULARS)) {
    assert.ok(lines(r.first) >= 2, `${id} says hello`);
    for (const water of ['dirty', 'mid', 'clean', 'won']) { assert.ok(r[water]?.length, `${id}: ${water}`); r[water].forEach(lines); }
    if (r.talks) { assert.equal(r.talks.length, TALKS.length, `${id}: one talk for each share`); r.talks.forEach((x) => assert.ok(lines(x) <= 3, 'a talk is short')); }
  }
  assert.deepEqual(Object.keys(REGULARS).filter((id) => REGULARS[id].talks).sort(), ['anselmo', 'ines', 'ofelia', 'rosa']);
  assert.deepEqual([...TALKS].sort((a, b) => a - b), TALKS, 'each talk asks for more of the market than the one before');
  assert.ok(TALKS.at(-1) < RIVAL.share, 'all of them said before the company can be bought');
  const s = E.newState(), had = s.rep;
  assert.equal(E.heard(s), REP.talk);
  assert.equal(s.rep, had + REP.talk, 'a talk heard gives reputation');
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
