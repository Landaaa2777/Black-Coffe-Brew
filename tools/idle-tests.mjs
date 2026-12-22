// Tests of the café economy and its save. No browser needed:
//   node tools/idle-tests.mjs
import assert from 'node:assert/strict';
import { METHODS, ORDERS, OFFLINE, PRESTIGE, TIER, STAFF, BRANCH, RIVAL } from '../kitchen/idle/config.js';
import * as E from '../kitchen/idle/economy.js';
import { encode, decode, secondsAway, SAVE_VERSION } from '../kitchen/idle/save.js';

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok   ' + name); } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.message); }
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg ?? ''} ${a} ≠ ${b}`);
const rich = (coins = 1e30) => { const s = E.newState(); s.coins = coins; return s; };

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
  assert.deepEqual(E.serve(s, 1, 10), { pay: 0, tip: 0 });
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
  assert.ok(E.takeover(s));
  assert.equal(E.clearFloor(s, 2), false, 'floor 1 comes first');
  const rate = E.income(s);
  for (let f = 1; f <= RIVAL.floors; f++) {
    assert.equal(s.rival.bought, false);
    assert.ok(E.clearFloor(s, f));
  }
  assert.ok(s.rival.bought);
  near(E.income(s), rate * RIVAL.bonus);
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
  E.takeover(s);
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
  assert.deepEqual(old.state.rival, { age: 0, paid: false, floor: 0, bought: false });
  // A damaged save cannot hold tower floors without the takeover, nor a company bought early.
  const bad = decode(JSON.stringify({ v: SAVE_VERSION, staff: -3, branches: 'x', rival: { age: -1, paid: false, floor: 9, bought: true }, methods: {} }));
  assert.equal(bad.state.staff, 0);
  assert.equal(bad.state.branches, 0);
  assert.deepEqual(bad.state.rival, { age: 0, paid: false, floor: 0, bought: false });
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
