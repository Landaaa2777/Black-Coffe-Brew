/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ ECONOMY
   The rules of the incremental game as plain functions over a state object:
   no DOM, no three.js, no clock. The game (cafe.js), the simulator
   (tools/idle-sim.mjs) and the tests (tools/idle-tests.mjs) all run this file.
   Numbers: config.js. Design: docs/features/.
   ========================================================================== */
import { METHODS, MILESTONES, ORDERS, OFFLINE, PRESTIGE, TIER, STAFF, BRANCH, RIVAL } from './config.js';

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
    // The rival chain: its clock, whether its takeover is paid, tower floors cleared, bought.
    rival: { age: 0, paid: false, floor: 0, bought: false },
    methods: M.map((_, i) => ({ unlocked: i === 0, rig: false, n: 0 })),
  };
}

export const starMult = (s) => 1 + s.stars * PRESTIGE.bonusPerStar;
export const staffMult = (s) => 1 + s.staff * STAFF.bonus;
export const branchMult = (s) => BRANCH.mult ** s.branches;
export const rivalMult = (s) => (s.rival.bought ? RIVAL.bonus : 1);
// Everything that multiplies every income: stars, people, branches and the rival once bought.
export const mult = (s) => starMult(s) * staffMult(s) * branchMult(s) * rivalMult(s);
// Each milestone reached halves the method's cycle time.
export const speed = (n) => 2 ** MILESTONES.filter((x) => n >= x).length;
export const nextMilestone = (n) => MILESTONES.find((x) => x > n) ?? null;

// Coins per second from the stations of method i (optionally as if it had n stations).
export function methodRate(s, i, n = s.methods[i].n) {
  return n * M[i].value * speed(n) / M[i].cycle * mult(s);
}
export const income = (s) => s.methods.reduce((sum, _, i) => sum + methodRate(s, i), 0);

export const stationCost = (s, i) => M[i].station * TIER.stationGrowth ** s.methods[i].n;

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
export const rivalWorth = (s) => RIVAL.worthPerCafe * rivalCafes(s) ** 2;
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
  return Math.max(cycles, ORDERS.incomeFloor * income(s));
}
// Share of the full tip: 1 at par or faster, 0 at twice par, less 10 % per mistake.
export function tipShare(seconds, parSeconds, mistakes = 0) {
  const fast = 1 - (seconds - parSeconds) / parSeconds;
  return Math.max(0, Math.min(1, fast) - 0.1 * mistakes);
}
// Pays a finished order. Returns { pay, tip } (tip is included in what was paid).
export function serve(s, i, seconds, mistakes = 0) {
  if (!s.methods[i].unlocked) return { pay: 0, tip: 0 };
  const pay = orderPay(s, i);
  const tip = pay * ORDERS.maxTip * tipShare(seconds, par(s, i), mistakes);
  gain(s, pay + tip);
  return { pay, tip };
}

/* ---- Time ---------------------------------------------------------------- */
// Stations brew for dt seconds of play. Returns the coins earned.
export function tick(s, dt) {
  const seconds = Math.max(0, dt);
  rivalTick(s, seconds);
  return gain(s, income(s) * seconds);
}
// Stations brewed while the player was away. Negative or absurd times pay nothing.
export function away(s, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const counted = Math.min(seconds, OFFLINE.capHours * 3600);
  rivalTick(s, counted * OFFLINE.efficiency);
  return gain(s, income(s) * counted * OFFLINE.efficiency);
}

/* ---- New café (prestige) -------------------------------------------------- */
export const starsFor = (s) => Math.floor(Math.sqrt(s.lifetime / PRESTIGE.starScale));
// A new café must bring stars: at least minStars, and more than the player has.
export const canNewCafe = (s) => starsFor(s) >= PRESTIGE.minStars && starsFor(s) > s.stars;
// Coins to earn before the total reaches `stars`.
export const coinsToStars = (s, stars) => Math.max(0, stars ** 2 * PRESTIGE.starScale - s.lifetime);
// Opens a new café: everything but the stars, the lifetime total and the rival starts over.
export function newCafe(s) {
  const fresh = newState(Math.max(s.stars, starsFor(s)));
  fresh.lifetime = s.lifetime;
  fresh.rival = { ...s.rival };
  return fresh;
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
