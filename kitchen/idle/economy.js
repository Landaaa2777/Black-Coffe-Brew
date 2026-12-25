/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ ECONOMY
   The rules of the incremental game as plain functions over a state object:
   no DOM, no three.js, no clock. The game (cafe.js), the simulator
   (tools/idle-sim.mjs) and the tests (tools/idle-tests.mjs) all run this file.
   Numbers: config.js. Design: docs/features/.
   ========================================================================== */
import { METHODS, MILESTONES, ORDERS, OFFLINE, PRESTIGE, TIER, STAFF, BRANCH, RIVAL, RIVALS, TECH, DAILY, FEAT, FEATS } from './config.js';

let M = METHODS;
// The simulator tries other tier values: it swaps the method table here.
export function useMethods(table) { M = table; }
export const methods = () => M;

export function newState(stars = 0) {
  return {
    coins: 0,
    earned: 0,        // coins earned in this café
    lifetime: 0,      // coins earned in every café (stars come from it)
    stars,
    staff: 0,         // people hired in this café
    branches: 0,      // more cafés of the chain, on top of this one
    tech: [],         // ids of the upgrades bought in this café (config.js › TECH)
    served: 0,        // orders served in every café
    feats: [],        // ids of the achievements reached (config.js › FEATS): they stay for good
    // The special of the day: the last day it was served (days since 1970, local) and the streak then.
    daily: { day: 0, streak: 0 },
    // The rival chain: its clock, whether its takeover is paid, tower floors cleared, bought.
    // `level` is how many companies were bought before this one; `perks` is what was
    // picked between the floors of its tower (tower/config.js › PERKS).
    rival: { age: 0, paid: false, floor: 0, bought: false, level: 0, perks: [] },
    // The scenes already played (story.js › SCENES), each with what was answered: 0 for a scene
    // with nothing to answer, 1 and up for a reply, -1 for a call that rang out. They stay for good.
    scenes: {},
    methods: M.map((_, i) => ({ unlocked: i === 0, rig: false, n: 0 })),
  };
}

/* ---- Upgrades (the tree) -------------------------------------------------- */
export const hasTech = (s, id) => s.tech.includes(id);
// Every upgrade of one kind that is bought, multiplied together: 1 with none.
export const tech = (s, kind) => TECH.reduce((x, d) => (d.gives[0] === kind && hasTech(s, d.id) ? x * d.gives[1] : x), 1);
// An upgrade can be bought once, and only after the one it needs.
export function canTech(s, id) {
  const d = TECH.find((x) => x.id === id);
  return Boolean(d) && !hasTech(s, id) && (!d.needs || hasTech(s, d.needs));
}
export function buyTech(s, id) {
  if (!canTech(s, id) || !spend(s, TECH.find((x) => x.id === id).price)) return false;
  s.tech.push(id);
  return true;
}

export const starMult = (s) => 1 + s.stars * PRESTIGE.bonusPerStar;
// Share of income each person adds.
export const staffBonus = (s) => STAFF.bonus * tech(s, 'staff');
export const staffMult = (s) => 1 + s.staff * staffBonus(s);
export const branchMult = (s) => BRANCH.mult ** s.branches;
// Companies bought so far, this one included.
export const companies = (s) => s.rival.level + (s.rival.bought ? 1 : 0);
export const rivalMult = (s) => RIVAL.bonus ** companies(s);
export const featMult = (s) => 1 + s.feats.length * FEAT.bonus;
// Everything that multiplies every income: stars, people, branches, companies bought and achievements.
export const mult = (s) => starMult(s) * staffMult(s) * branchMult(s) * rivalMult(s) * featMult(s);
// Each milestone reached halves the method's cycle time.
export const speed = (n) => 2 ** MILESTONES.filter((x) => n >= x).length;
export const nextMilestone = (n) => MILESTONES.find((x) => x > n) ?? null;

// Coins per second from the stations of method i (optionally as if it had n stations).
export function methodRate(s, i, n = s.methods[i].n) {
  return n * M[i].value * speed(n) / M[i].cycle * mult(s) * tech(s, 'stations');
}
export const income = (s) => s.methods.reduce((sum, _, i) => sum + methodRate(s, i), 0);

export const stationCost = (s, i) => M[i].station * TIER.stationGrowth ** s.methods[i].n * tech(s, 'prices');

function gain(s, coins) {
  if (!Number.isFinite(coins) || coins <= 0) return 0;
  s.coins += coins; s.earned += coins; s.lifetime += coins;
  return coins;
}
function spend(s, coins) {
  if (!Number.isFinite(coins) || coins < 0 || s.coins < coins) return false;
  s.coins -= coins;
  return true;
}

/* ---- Buying: each returns true when the purchase happened ---------------- */
export const canUnlock = (s, i) => !s.methods[i].unlocked && (i === 0 || s.methods[i - 1].unlocked);
export function unlock(s, i) {
  if (!canUnlock(s, i) || !spend(s, M[i].unlock)) return false;
  s.methods[i].unlocked = true;
  return true;
}
export function buyRig(s, i) {
  const m = s.methods[i];
  if (!m.unlocked || m.rig || !spend(s, M[i].rig)) return false;
  m.rig = true;
  return true;
}
export function buyStation(s, i) {
  const m = s.methods[i];
  if (!m.rig || !spend(s, stationCost(s, i))) return false;
  m.n += 1;
  return true;
}

/* ---- People and branches -------------------------------------------------- */
export const staffCost = (s) => STAFF.base * STAFF.growth ** s.staff;
export function hire(s) {
  if (!spend(s, staffCost(s))) return false;
  s.staff += 1;
  return true;
}
export const branchCost = (s) => BRANCH.base * BRANCH.growth ** s.branches;
// People the chain needs before its next branch can open.
export const branchStaff = (s) => BRANCH.staffEach * (s.branches + 1);
export const canBranch = (s) => s.staff >= branchStaff(s) && s.coins >= branchCost(s);
export function openBranch(s) {
  if (s.staff < branchStaff(s) || !spend(s, branchCost(s))) return false;
  s.branches += 1;
  return true;
}

/* ---- The rival chain ------------------------------------------------------ */
export const rivalCafes = (s) => RIVAL.cafes * (1 + s.rival.age / (RIVAL.cafes * RIVAL.every));
export const rivalStaff = (s) => Math.floor(rivalCafes(s)) * RIVAL.staffPerCafe;
export const rivalWorth = (s) => RIVAL.worthPerCafe * rivalCafes(s) ** 2 * RIVAL.nextWorth ** s.rival.level;
// Its name: the list in order, then again with a number.
export function rivalName(s, level = s.rival.level) {
  const round = Math.floor(level / RIVALS.length);
  return RIVALS[level % RIVALS.length] + (round ? ` ${round + 1}` : '');
}
// The player's part of the market, 0 to 1: coins earned in every café against the rival's worth.
export const marketShare = (s) => (s.rival.bought ? 1 : s.lifetime / (s.lifetime + rivalWorth(s)));
export const takeoverPrice = (s) => RIVAL.price * rivalWorth(s);
export const canTakeover = (s) => !s.rival.paid && marketShare(s) >= RIVAL.share;
// Coins to earn before the market share reaches what a takeover needs (as the rival stands now).
export const coinsToTakeover = (s) => Math.max(0, rivalWorth(s) * RIVAL.share / (1 - RIVAL.share) - s.lifetime);
// Pays the takeover: the rival stops growing and its tower opens.
export function takeover(s) {
  if (!canTakeover(s) || !spend(s, takeoverPrice(s))) return false;
  s.rival.paid = true;
  return true;
}
// A floor of the tower is cleared. Floors go in order; the last one buys the company.
export function clearFloor(s, floor) {
  if (!s.rival.paid || s.rival.bought || floor !== s.rival.floor + 1 || floor > RIVAL.floors) return false;
  s.rival.floor = floor;
  if (floor === RIVAL.floors) s.rival.bought = true;
  return true;
}
// With one company bought, the next one: bigger, its tower harder. It starts from its beginning.
export function nextRival(s) {
  if (!s.rival.bought) return false;
  s.rival = { age: 0, paid: false, floor: 0, bought: false, level: s.rival.level + 1, perks: [] };
  return true;
}
// The rival's clock. It stops once the takeover is paid.
function rivalTick(s, seconds) { if (!s.rival.paid) s.rival.age += seconds; }

/* ---- Orders -------------------------------------------------------------- */
// Seconds to brew a method (a row of METHODS) by hand: its clicks and what runs after them.
export const handSeconds = (d) => d.runs + d.steps * ORDERS.secondsPerStep;
// Seconds a clean brew should take: the tip is full at or under this.
export const par = (s, i) => (s.methods[i].rig ? ORDERS.rigSeconds : handSeconds(M[i]));
// What a hand-brewed order of method i pays before the tip.
export function orderPay(s, i) {
  const cycles = ORDERS.manualValue * M[i].value * speed(s.methods[i].n) * mult(s);
  return Math.max(cycles, ORDERS.incomeFloor * income(s)) * tech(s, 'orders');
}
// Share of the full tip: 1 at par or faster, 0 at twice par, less 10 % per mistake.
// The full tip, as a share of the pay.
export const maxTip = (s) => ORDERS.maxTip * tech(s, 'tips');
export function tipShare(seconds, parSeconds, mistakes = 0) {
  const fast = 1 - (seconds - parSeconds) / parSeconds;
  return Math.max(0, Math.min(1, fast) - 0.1 * mistakes);
}
// Pays a finished order. `times` is what a rush hour or the special of the day multiply it by.
// Returns { pay, tip, full } (the tip is on top of the pay; `full` when it was the whole tip).
export function serve(s, i, seconds, mistakes = 0, times = 1) {
  if (!s.methods[i].unlocked) return { pay: 0, tip: 0, full: false };
  const pay = orderPay(s, i) * times;
  const share = tipShare(seconds, par(s, i), mistakes);
  const tip = pay * maxTip(s) * share;
  gain(s, pay + tip);
  s.served += 1;
  return { pay, tip, full: share === 1 };
}

/* ---- The special of the day ------------------------------------------------ */
// `day` is a whole number of days (cafe.js counts them in local time): the rules stay without a clock.
export const dailyOpen = (s, day) => s.daily.day !== day;
// Its method: one of those unlocked, a different one each day.
export function dailyMethod(s, day) {
  const open = s.methods.map((m, i) => (m.unlocked ? i : -1)).filter((i) => i >= 0);
  return open[day % open.length];
}
// Days in a row it was served before today: yesterday's streak, or none if a day was missed.
export const dailyStreak = (s, day) => (s.daily.day === day - 1 || s.daily.day === day ? s.daily.streak : 0);
// How many orders of its method it pays today.
export const dailyPay = (s, day) => DAILY.pay * (1 + DAILY.streak * Math.min(DAILY.maxStreak, dailyOpen(s, day) ? dailyStreak(s, day) : s.daily.streak - 1));
// Today's special was served. False when it already was.
export function serveDaily(s, day) {
  if (!dailyOpen(s, day)) return false;
  s.daily = { day, streak: dailyStreak(s, day) + 1 };
  return true;
}

/* ---- Achievements ---------------------------------------------------------- */
// Those the state shows by itself. The others are granted where they happen (`grant`).
const FEAT_TEST = {
  regular: (s) => s.served >= FEAT.regular,
  line: (s) => s.methods.reduce((n, m) => n + m.n, 0) >= FEAT.line,
  team: (s) => s.staff >= FEAT.team,
  chain: (s) => s.branches >= 1,
  menu: (s) => s.methods.every((m) => m.unlocked),
  tree: (s) => s.tech.length === TECH.length,
  week: (s) => s.daily.streak >= FEAT.week,
  star: (s) => s.stars >= 1,
  owner: (s) => companies(s) >= 1,
};
// Grants what the state has reached. Returns the ids that are new.
export function checkFeats(s) {
  const got = [];
  for (const d of FEATS) if (!s.feats.includes(d.id) && FEAT_TEST[d.id]?.(s)) { s.feats.push(d.id); got.push(d.id); }
  return got;
}
export function grant(s, id) {
  if (!FEATS.some((d) => d.id === id) || s.feats.includes(id)) return false;
  s.feats.push(id);
  return true;
}

/* ---- Time ---------------------------------------------------------------- */
// Stations brew for dt seconds of play. Returns the coins earned.
export function tick(s, dt) {
  const seconds = Math.max(0, dt);
  rivalTick(s, seconds);
  return gain(s, income(s) * seconds);
}
// Share of the station income earned while away (never more than all of it), and the hours that count.
export const awayShare = (s) => Math.min(1, OFFLINE.efficiency * tech(s, 'away'));
export const awayHours = (s) => OFFLINE.capHours * tech(s, 'hours');
// Stations brewed while the player was away. Negative or absurd times pay nothing.
export function away(s, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const counted = Math.min(seconds, awayHours(s) * 3600);
  // The rival's clock keeps its own pace: an upgrade does not hurry it.
  rivalTick(s, Math.min(seconds, OFFLINE.capHours * 3600) * OFFLINE.efficiency);
  return gain(s, income(s) * counted * awayShare(s));
}

/* ---- New café (prestige) -------------------------------------------------- */
export const starsFor = (s) => Math.floor(Math.sqrt(s.lifetime / PRESTIGE.starScale));
// A new café must bring stars: at least minStars, and more than the player has.
export const canNewCafe = (s) => starsFor(s) >= PRESTIGE.minStars && starsFor(s) > s.stars;
// Coins to earn before the total reaches `stars`.
export const coinsToStars = (s, stars) => Math.max(0, stars ** 2 * PRESTIGE.starScale - s.lifetime);
// Opens a new café: everything starts over but the stars, the lifetime total, the rival,
// the achievements, the orders served and the streak of specials.
export function newCafe(s) {
  const fresh = newState(Math.max(s.stars, starsFor(s)));
  fresh.lifetime = s.lifetime;
  fresh.served = s.served;
  fresh.feats = [...s.feats];
  fresh.daily = { ...s.daily };
  fresh.rival = { ...s.rival, perks: [...s.rival.perks] };
  fresh.scenes = { ...s.scenes };
  return fresh;
}

/* ---- Scenes ---------------------------------------------------------------- */
// The call of each company is its own scene: the same four calls come again past the last.
export const callId = (s, level = s.rival.level) => `call:${level}`;
export const sawScene = (s, id) => Object.hasOwn(s.scenes, id);
// A scene was played (or a call rang out): once, and the first answer is the one that counts.
export function seeScene(s, id, reply = 0) {
  if (sawScene(s, id)) return false;
  s.scenes[id] = reply;
  return true;
}

/* ---- Display ------------------------------------------------------------- */
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
// 950 → "950", 1234 → "1.2K". Rounds down first, so 999 950 reads "999.9K", never "1000.0K".
export function format(n) {
  if (!Number.isFinite(n)) return '0';
  let i = 0;
  let x = Math.abs(n);
  while (x >= 1000 && i < UNITS.length - 1) { x /= 1000; i++; }
  if (i === 0) return String(Math.floor(n));
  if (x >= 1000) return n.toExponential(2);
  return (n < 0 ? '-' : '') + (Math.floor(x * 10) / 10).toFixed(1) + UNITS[i];
}
