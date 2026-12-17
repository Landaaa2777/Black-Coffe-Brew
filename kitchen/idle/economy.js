/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ ECONOMY
   The rules of the incremental game as plain functions over a state object:
   no DOM, no three.js, no clock. The game (cafe.js), the simulator
   (tools/idle-sim.mjs) and the tests (tools/idle-tests.mjs) all run this file.
   Numbers: config.js. Design: docs/features/.
   ========================================================================== */
import { METHODS, MILESTONES, ORDERS, OFFLINE, PRESTIGE, TIER } from './config.js';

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
    methods: M.map((_, i) => ({ unlocked: i === 0, rig: false, n: 0 })),
  };
}

export const starMult = (s) => 1 + s.stars * PRESTIGE.bonusPerStar;
// Each milestone reached halves the method's cycle time.
export const speed = (n) => 2 ** MILESTONES.filter((x) => n >= x).length;
export const nextMilestone = (n) => MILESTONES.find((x) => x > n) ?? null;

// Coins per second from the stations of method i (optionally as if it had n stations).
export function methodRate(s, i, n = s.methods[i].n) {
  return n * M[i].value * speed(n) / M[i].cycle * starMult(s);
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

/* ---- Orders -------------------------------------------------------------- */
// Seconds to brew a method (a row of METHODS) by hand: its clicks and what runs after them.
export const handSeconds = (d) => d.runs + d.steps * ORDERS.secondsPerStep;
// Seconds a clean brew should take: the tip is full at or under this.
export const par = (s, i) => (s.methods[i].rig ? ORDERS.rigSeconds : handSeconds(M[i]));
// What a hand-brewed order of method i pays before the tip.
export function orderPay(s, i) {
  const cycles = ORDERS.manualValue * M[i].value * speed(s.methods[i].n) * starMult(s);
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
export const tick = (s, dt) => gain(s, income(s) * Math.max(0, dt));
// Stations brewed while the player was away. Negative or absurd times pay nothing.
export function away(s, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const counted = Math.min(seconds, OFFLINE.capHours * 3600);
  return gain(s, income(s) * counted * OFFLINE.efficiency);
}

/* ---- New café (prestige) -------------------------------------------------- */
export const starsFor = (s) => Math.floor(Math.sqrt(s.lifetime / PRESTIGE.starScale));
// A new café must bring stars: at least minStars, and more than the player has.
export const canNewCafe = (s) => starsFor(s) >= PRESTIGE.minStars && starsFor(s) > s.stars;
// Coins to earn before the total reaches `stars`.
export const coinsToStars = (s, stars) => Math.max(0, stars ** 2 * PRESTIGE.starScale - s.lifetime);
// Opens a new café: everything but the stars and the lifetime total starts over.
export function newCafe(s) {
  const fresh = newState(Math.max(s.stars, starsFor(s)));
  fresh.lifetime = s.lifetime;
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
