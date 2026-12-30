/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ ECONOMY
   The rules of the incremental game as plain functions over a state object:
   no DOM, no three.js, no clock. The game (cafe.js), the simulator
   (tools/idle-sim.mjs) and the tests (tools/idle-tests.mjs) all run this file.
   Numbers: config.js. Design: docs/features/.
   ========================================================================== */
import { METHODS, MILESTONES, ORDERS, OFFLINE, PRESTIGE, TIER, STAFF, BRANCH, RIVAL, RIVALS, TECH, DAILY, FEAT, FEATS, LOGISTICS, SABOTAGE, SABOTAGES, REP, MACHINES, MACHINE, LOCAL, GUESTS, CITY, PACT, FILE, SOFT, DAY, DIRT, DUEL, BEANS, ENVOY, UPSTAIRS, NIGHT } from './config.js';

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
    // Beto's logistics: the level of each line (config.js › LOGISTICS). They stay for good.
    logistics: { routes: 0, stock: 0, eyes: 0 },
    rep: 0,           // reputation points (config.js › REP): they stay for good; only complaints take any away
    // The coffee machine of the bar (config.js › MACHINES): its model, how many of its fittings
    // are on it, and the best model ever bought. It goes with the player to a new café.
    machine: { model: 0, fittings: 0, best: 0 },
    // The cafés left behind, oldest first: the rent each pays a second (before who is in charge
    // counts), its people, and whether somebody is in charge (config.js › LOCAL). They stay for good.
    locals: [],
    quit: 0,          // customers who came off the rival's coffee with the player's (the file)
    proofs: 0,        // proofs kept from the sabotages answered: they stay for good
    // The day (config.js › DAY): its number, the seconds of it played, and what the till counts at closing.
    shift: newShift(1),
    // The blind tasting of this company: the day of the last try, cups still to pour (0: none on), and whether it is won.
    duel: { day: 0, left: 0, won: false },
    beansAt: 0,       // orders served when the cheap beans were taken
    // What is dirty in the room (config.js › DIRT): the place, and whether it is from a day before.
    dirt: [],
    // The sabotage under way, if any, and the seconds of play until the next. Neither is
    // saved: the rival acts only while the café is being played.
    sabotage: null, sabotageIn: 0,
    methods: M.map((_, i) => ({ unlocked: i === 0, rig: false, n: 0 })),
  };
}

/* ---- The day of the café ----------------------------------------------------- */
// `night`: 1 once the café has stayed open for the night shift of this day.
// `soiled`: places that got dirty today. `sour`: complaints about the dirt of the day before.
export function newShift(day) { return { day, t: 0, served: 0, perfect: 0, lost: 0, coins: 0, tips: 0, soiled: 0, sour: 0, night: 0 }; }
// How long the day is: its three parts and, for a save that stayed open, the night after them.
export const dayLength = (s = null) => DAY.parts.reduce((sum, p) => sum + p.lasts, 0) + (s?.shift.night ? NIGHT.part.lasts : 0);
export const dayOver = (s) => s.shift.t >= dayLength(s);
// The night shift is on: from the moment it is asked for until the till is counted.
export const nightOn = (s) => Boolean(s.shift.night);
// It can be asked for at closing time, once a day, by a café that has the upgrade.
export const canNight = (s) => hasTech(s, 'night') && !nightOn(s) && dayOver(s);
export function startNight(s) {
  if (!canNight(s)) return false;
  s.shift.night = 1;
  return true;
}
// The part of the day it is now: the last one until the till is counted.
export function dayPart(s) {
  let t = s.shift.t;
  for (const p of DAY.parts) { if (t < p.lasts) return p; t -= p.lasts; }
  return nightOn(s) ? NIGHT.part : DAY.parts.at(-1);
}
// Seconds of play pass. True when that takes it to the next part of the day.
export function dayTick(s, dt, rand = Math.random) {
  const was = dayPart(s);
  s.shift.t = Math.min(dayLength(s), s.shift.t + Math.max(0, dt));
  while (s.shift.soiled < Math.floor(s.shift.t / DIRT.every)) soil(s, rand);
  return dayPart(s) !== was;
}
export const dayGoal = (s) => Math.min(DAY.goal.most, DAY.goal.first + Math.floor((s.shift.day - 1) / DAY.goal.every));
export const dayWon = (s) => s.shift.served >= dayGoal(s);
export const dayPrize = (s) => Math.max(DAY.prize.seconds * stationIncome(s), DAY.prize.orders * orderPay(s, s.methods.reduce((last, m, i) => (m.unlocked ? i : last), 0)));
// The complaints of the day, one for each customer who left without the order and those about the
// dirt, and the reputation they cost when the till is counted: never more than there is.
export const complaints = (s) => s.shift.lost + s.shift.sour;
export const complaintCost = (s) => Math.min(s.rep, REP.walkout * complaints(s));
// The till is counted: the complaints are read, then what the day gave, and the next one begins.
export function closeDay(s) {
  const lost = complaintCost(s);
  s.rep -= lost;
  const won = dayWon(s), prize = won ? gain(s, dayPrize(s)) : 0;
  if (won) s.rep += DAY.prize.rep;
  for (const d of s.dirt) d.old = true;
  s.shift = newShift(s.shift.day + 1);
  return { won, prize, lost };
}

/* ---- The dirt of the room -------------------------------------------------------- */
// One more place gets dirty, if there is a clean one left.
function soil(s, rand) {
  s.shift.soiled += 1;
  const clean = Array.from({ length: DIRT.places }, (_, at) => at).filter((at) => !s.dirt.some((d) => d.at === at));
  if (clean.length) s.dirt.push({ at: clean[Math.floor(rand() * clean.length)], old: false });
}
export function cleanUp(s, at) {
  const had = s.dirt.length;
  s.dirt = s.dirt.filter((d) => d.at !== at);
  return s.dirt.length < had;
}
// Places dirty since a day before: what the customers complain about.
export const staleDirt = (s) => s.dirt.filter((d) => d.old).length;
// A customer complains about the dirt of the day before, if it is time. It counts for the closing.
export function dirtComplaint(s) {
  const n = s.shift.sour;
  if (n >= Math.min(DIRT.most, staleDirt(s)) || s.shift.t < DIRT.first + n * DIRT.each) return false;
  s.shift.sour += 1;
  return true;
}

/* ---- The blind tasting --------------------------------------------------------- */
export const duelOpen = (s) => !s.rival.paid && !s.rival.bought && !pact(s) && marketShare(s) >= DUEL.share && !s.duel.won;
export const canDuel = (s) => duelOpen(s) && !s.duel.left && s.duel.day !== s.shift.day;
export function startDuel(s) {
  if (!canDuel(s)) return false;
  s.duel = { day: s.shift.day, left: DUEL.cups, won: false };
  return true;
}
// A cup is judged, or its customer has left. Returns 'cup', 'won', 'lost', or null with no tasting on.
function judge(s, flawless) {
  if (!s.duel.left) return null;
  if (!flawless) { s.duel.left = 0; return 'lost'; }
  s.duel.left -= 1;
  if (s.duel.left) return 'cup';
  s.duel.won = true;
  s.rep += DUEL.rep;
  return 'won';
}

// A brew begun again with a mistake in it: that cup was poured, and judged.
export const dropCup = (s) => judge(s, false);

/* ---- The cheap beans ------------------------------------------------------------ */
export const beansOn = (s) => s.scenes.beans === 1 && s.scenes['beans:gone'] === undefined;
export const beansNoticed = (s) => beansOn(s) && s.served >= s.beansAt + BEANS.after;
export function offerBeans(s, reply) {
  if (reply === 1) s.beansAt = s.served; else s.rep += BEANS.refused;
}
// Out with them: it costs what they had earned in a while, and the street hears of it.
export function throwBeans(s) {
  if (!beansOn(s)) return false;
  s.coins -= Math.min(s.coins, BEANS.seconds * stationIncome(s));
  s.scenes['beans:gone'] = 0;
  s.rep += BEANS.thrown;
  return true;
}
export function keepBeans(s) { s.rep = Math.max(0, s.rep - BEANS.kept); }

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

// Stars come from the root of what was earned, and they multiply what is earned: counted whole for
// ever, each café doubled the one before and the last methods went by in an afternoon.
export const starsCounted = (n) => (n <= PRESTIGE.full ? n : PRESTIGE.full * (n / PRESTIGE.full) ** PRESTIGE.fade);
export const starMult = (s) => 1 + starsCounted(s.stars) * PRESTIGE.bonusPerStar;
// Share of income each person adds.
export const staffBonus = (s) => STAFF.bonus * tech(s, 'staff');
export const staffMult = (s) => 1 + s.staff * staffBonus(s);
export const branchMult = (s) => BRANCH.mult ** s.branches;
// Companies bought so far, this one included.
export const companies = (s) => s.rival.level + (s.rival.bought ? 1 : 0);
export const rivalMult = (s) => RIVAL.bonus ** companies(s);
export const featMult = (s) => 1 + s.feats.length * FEAT.bonus;
// Everything that multiplies every income: stars, people, branches, companies bought and achievements.
// The contract with the rival, signed in its tower (story.js › summons): it cannot be undone.
export const pact = (s) => s.scenes.summons === 1;
export const mult = (s) => starMult(s) * staffMult(s) * branchMult(s) * rivalMult(s) * featMult(s) * (pact(s) ? PACT.income : 1);
// Each milestone reached halves the method's cycle time.
export const speed = (n) => 2 ** MILESTONES.filter((x) => n >= x).length;
export const nextMilestone = (n) => MILESTONES.find((x) => x > n) ?? null;

// Coins per second from the stations of method i (optionally as if it had n stations).
export function methodRate(s, i, n = s.methods[i].n) {
  if (stopped(s, i)) return 0;
  return n * M[i].value * speed(n) / M[i].cycle * mult(s) * tech(s, 'stations') * routesMult(s) * (beansOn(s) ? BEANS.stations : 1) * (upstairsOpen(s) ? UPSTAIRS.income : 1);
}
// What the stations of this café earn a second.
export const stationIncome = (s) => s.methods.reduce((sum, _, i) => sum + methodRate(s, i), 0);
// Every coin a second: the stations here, and the rent of the cafés left behind.
export const income = (s) => stationIncome(s) + rent(s);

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
  if (active(s, 'prices')) answered(s);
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
export const takeoverPrice = (s) => RIVAL.price * rivalWorth(s) * (s.duel.won ? DUEL.price : 1);
// How dirty the sea is, from 1 to 0: the plant works for the four companies, and each one bought stops a
// quarter of it; before the first is bought, the market taken from it already shows a little.
export const seaDirt = (s) => Math.max(0, 1 - (companies(s) + (s.rival.bought ? 0 : marketShare(s) * 0.5)) / RIVALS.length);
// The contract refused: from here the rival stops being polite, and the file against it begins.
export const refused = (s) => s.scenes.summons === 2;
export const cafes = (s) => s.locals.length + 1;
// The file: what proves what the first company does. Each part, and whether it is there.
export const fileParts = (s) => ({
  proofs: s.proofs >= FILE.proofs, carmen: sawScene(s, 'carmen:list'), beto: sawScene(s, 'beto:count'),
  vidal: sawScene(s, 'vidal:papers'), quit: s.quit >= FILE.quit,
});
export const fileDone = (s) => Object.values(fileParts(s)).every(Boolean);
// What buying the first company takes besides half the market: the companies after it sell as before.
export const takeoverNeeds = (s) => (s.rival.level > 0 ? {} : { cafes: cafes(s) >= FILE.cafes, file: fileDone(s), scandal: sawScene(s, 'scandal') });
export const canTakeover = (s) => !s.rival.paid && marketShare(s) >= RIVAL.share && Object.values(takeoverNeeds(s)).every(Boolean);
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
  s.rep += REP.floor;
  if (floor === RIVAL.floors) s.rival.bought = true;
  return true;
}
// With one company bought, the next one: bigger, its tower harder. It starts from its beginning.
export function nextRival(s) {
  if (!s.rival.bought) return false;
  s.rival = { age: 0, paid: false, floor: 0, bought: false, level: s.rival.level + 1, perks: [] };
  s.duel = { day: 0, left: 0, won: false };
  return true;
}
// The rival's clock. It stops once the takeover is paid. A price war hurries it.
function rivalTick(s, seconds) { if (!s.rival.paid) s.rival.age += seconds * (active(s, 'prices') ? SABOTAGE.prices.speed : 1); }

/* ---- Orders -------------------------------------------------------------- */
// Seconds to brew a method (a row of METHODS) by hand: its clicks and what runs after them.
export const handSeconds = (d) => d.runs + d.steps * ORDERS.secondsPerStep;
// Seconds a clean brew should take: the tip is full at or under this.
export const par = (s, i) => (s.methods[i].rig ? ORDERS.rigSeconds : handSeconds(M[i])) * machinePar(s);
// What a hand-brewed order of method i pays before the tip.
export function orderPay(s, i) {
  const cycles = ORDERS.manualValue * M[i].value * speed(s.methods[i].n) * mult(s);
  // The stations of this café: the rent of the cafés left behind does not make an order worth more.
  return Math.max(cycles, ORDERS.incomeFloor * stationIncome(s)) * tech(s, 'orders') * MACHINES[s.machine.model].pay;
}
// Share of the full tip: 1 at par or faster, 0 at twice par, less 10 % per mistake.
// The full tip, as a share of the pay.
export const maxTip = (s) => (active(s, 'reviews') ? 0 : ORDERS.maxTip * tech(s, 'tips'));
export function tipShare(seconds, parSeconds, mistakes = 0) {
  const fast = 1 - (seconds - parSeconds) / parSeconds;
  return Math.max(0, Math.min(1, fast) - 0.1 * mistakes);
}
// Pays a finished order. `times` is what a rush hour or the special of the day multiply it by.
// Returns { pay, tip, full } (the tip is on top of the pay; `full` when it was the whole tip).
// `guest` is who ordered (rollGuest), or nothing for a plain customer.
export function serve(s, i, seconds, mistakes = 0, times = 1, guest = null) {
  if (!s.methods[i].unlocked) return { pay: 0, tip: 0, full: false };
  const cond = condOf(guest);
  const counted = Math.max(0, mistakes - MACHINES[s.machine.model].forgive);
  const share = cond?.strict && counted ? 0 : tipShare(seconds, guestPar(s, i, guest), counted);
  const taste = guest?.kind === 'taste' && share === 1;
  const pay = orderPay(s, i) * times * flamePay(s, i) * (cond?.pay ?? 1) * (taste ? GUESTS.taste.pay : 1);
  const tip = pay * maxTip(s) * share;
  gain(s, pay + tip);
  s.served += 1;
  s.shift.served += 1; s.shift.coins += pay; s.shift.tips += tip;
  if (share === 1) s.shift.perfect += 1;
  const duel = judge(s, share === 1 && !mistakes);
  const honest = !beansOn(s);
  // After the contract is refused, a cup with the full tip is one more who can leave the rival's.
  if (refused(s) && s.rival.level === 0 && share === 1 && honest) s.quit += 1;
  // The critic writes about a perfect cup, and about nothing else.
  if (guest?.kind === 'critic') s.rep += share === 1 ? GUESTS.critic.gain : 0;
  // By night the order itself is worth more of it (NIGHT.rep); what a cup test gives is the same at any hour.
  else s.rep += (REP.order + (share === 1 && honest ? REP.full + (dayPart(s).rep ?? 0) : 0)) * (nightOn(s) ? NIGHT.rep : 1) + (taste ? GUESTS.taste.gain : 0);
  // An infiltrator served went back with what it saw: the rival is that much nearer.
  if (guest?.kind === 'spy' && !s.rival.paid && !s.rival.bought) s.rival.age += GUESTS.spy.ahead;
  // Orders with the full quality bury the fake reviews; one brewed on a flame answers a blackout.
  if (active(s, 'reviews') && share === 1 && (s.sabotage.done += 1) >= SABOTAGE.reviews.orders) answered(s);
  if (active(s, 'blackout') && onFlame(i)) answered(s, false);
  return { pay, tip, full: share === 1, duel };
}

/* ---- Who orders ------------------------------------------------------------ */
// Tickets on the rail: more with reputation, and one for the floor upstairs. By night, a few.
export const queueSize = (s) => (nightOn(s) ? NIGHT.queue : 3 + GUESTS.queue.filter((n) => repLevel(s) >= n).length + (upstairsOpen(s) ? UPSTAIRS.queue : 0));
// Pars of its order a customer waits before leaving without paying; null while nobody leaves
// (the first orders of a save, which are for learning the counter). `early`: the longer wait
// of a café with little reputation counts too.
export const patience = (s, early = true) => (repLevel(s) < GUESTS.patience.rep
  ? (early && s.served >= GUESTS.patience.free ? GUESTS.patience.early : null)
  : Math.max(GUESTS.patience.min, GUESTS.patience.pars - GUESTS.patience.perCafe * s.locals.length));
// A customer left without the order, and without paying: a complaint for the closing of the day
// (closeDay), which is when the reputation feels it.
export function walkOut(s) {
  s.shift.lost += 1;
  judge(s, false);
}
const condOf = (guest) => GUESTS.conds.find((c) => c.id === guest?.cond) ?? null;
// The par of an order for who ordered it.
export const guestPar = (s, i, guest) => par(s, i) * (condOf(guest)?.par ?? 1);
// The infiltrators come while there is a rival that acts.
export const spiesOn = (s) => repLevel(s) >= GUESTS.spy.rep && sabotageOn(s);
// Who is behind a new ticket: { kind: 'plain' | 'critic' | 'spy', cond: an id of GUESTS.conds or null,
// signs: three of them, true where something is odd }. Null while the customers are all alike.
export function rollGuest(s, rand = Math.random) {
  const level = repLevel(s);
  if (level < GUESTS.condRep) return null;
  const likes = SABOTAGE.prefer[s.rival.level % SABOTAGE.prefer.length] === null;
  // By night more of them are machines, and the people are odder and ask for more.
  const night = nightOn(s);
  let kind = 'plain';
  if (spiesOn(s) && rand() < (likes ? GUESTS.spy.liked : GUESTS.spy.chance) * (night ? NIGHT.spy : 1)) kind = 'spy';
  else if (level >= GUESTS.critic.rep && rand() < GUESTS.critic.chance) kind = 'critic';
  else if (!s.rival.bought && level >= GUESTS.taste.rep && rand() < GUESTS.taste.chance) kind = 'taste';
  const cond = kind === 'plain' && rand() < (night ? NIGHT.cond : GUESTS.condChance) ? GUESTS.conds[Math.min(GUESTS.conds.length - 1, Math.floor(rand() * GUESTS.conds.length))].id : null;
  // A robot shows two or three odd signs; a person one at most.
  const signs = [false, false, false];
  const at = Math.min(2, Math.floor(rand() * 3));
  if (kind === 'spy') { signs.fill(true); if (rand() < 0.5) signs[at] = false; }
  else if (rand() < (night ? NIGHT.quirk : GUESTS.spy.quirk)) signs[at] = true;
  return { kind, cond, signs };
}
// One of the talks of a regular was heard (story.js › REGULARS.talks): the café is a little more theirs.
export function heard(s) { s.rep += REP.talk; return REP.talk; }
// The customer in front is turned away. 'caught': it was an infiltrator, a proof is kept.
// 'wrong': it was a person, and the word gets around (never under the level already reached).
export function refuse(s, guest) {
  if (guest?.kind === 'spy') { s.proofs += 1; s.rep += GUESTS.spy.gain; return 'caught'; }
  s.rep = Math.max(repFor(repLevel(s)), s.rep - GUESTS.spy.wrong);
  return 'wrong';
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
  if (active(s, 'prices')) answered(s);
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
  // Nothing of the rival's goes on while away: a sabotage under way is over.
  s.sabotage = null;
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
  fresh.logistics = { ...s.logistics };
  fresh.proofs = s.proofs;
  fresh.quit = s.quit;
  fresh.shift = { ...s.shift };
  fresh.duel = { ...s.duel, left: 0 };
  fresh.beansAt = s.beansAt;
  // The café left stays open: its rent, its people, and one of them in charge if there is anybody.
  fresh.locals = [...s.locals.map((x) => ({ ...x })), { rent: LOCAL.rent * plainStations(s), staff: s.staff, lead: s.staff > 0 }];
  // Past LOCAL.kept the two oldest are counted as one.
  while (fresh.locals.length > LOCAL.kept) {
    const [a, b] = fresh.locals.splice(0, 2);
    const paid = (x) => x.rent * (x.lead ? 1 : LOCAL.noLead);
    fresh.locals.unshift({ rent: paid(a) + paid(b), staff: a.staff + b.staff, lead: true });
  }
  fresh.rep = s.rep + REP.cafe;
  // The machine of the bar and its fittings go to the new café: what is new there is the floor upstairs.
  fresh.machine = { ...s.machine };
  return fresh;
}

/* ---- The cafés left behind ------------------------------------------------------- */
// What the stations earn with nothing stopped: what a café is worth as it is left.
function plainStations(s) {
  const held = s.sabotage;
  s.sabotage = null;
  const all = stationIncome(s);
  s.sabotage = held;
  return all;
}
// What one of them pays a second: less with nobody in charge, more with Beto's routes.
export const localRent = (s, x) => x.rent * (x.lead ? 1 : LOCAL.noLead) * routesMult(s);
// The rent of them all. Trouble at the cafés (a sabotage) stops it.
export const rent = (s) => (active(s, 'locals') ? 0 : s.locals.reduce((sum, x) => sum + localRent(s, x), 0) * (pact(s) ? PACT.income : 1));
// Everybody who works for the chain: those hired here and those who stayed in the cafés left.
export const people = (s) => s.staff + s.locals.reduce((n, x) => n + x.staff, 0);
// One of the people hired here goes to take charge of a café that has nobody.
export function sendLead(s, at) {
  const x = s.locals[at];
  if (!x || x.lead || s.staff < 1) return false;
  s.staff -= 1;
  x.staff += 1;
  x.lead = true;
  return true;
}

/* ---- The city ---------------------------------------------------------------- */
// Where the café number k (0 the first you had) stands: its district, which of yours it is
// there (1 the first), and who is left in charge of it.
export const cafePlace = (k) => ({
  district: k % CITY.districts.length,
  number: Math.floor(k / CITY.districts.length) + 1,
  lead: CITY.leads[k % CITY.leads.length],
});
// Districts that are yours, in their order: the market share, drawn. The last can be held in part.
export const cityHeld = (s) => marketShare(s) * CITY.districts.length;

/* ---- Reputation ---------------------------------------------------------------- */
// Points to reach level n: REP.step × n × (n + 1) / 2.
export const repFor = (n) => REP.step * n * (n + 1) / 2;
export function repLevel(s) {
  let n = 0;
  while (s.rep >= repFor(n + 1)) n++;
  return n;
}
// How far the next level is, 0 to 1.
export function repShare(s) {
  const n = repLevel(s);
  return (s.rep - repFor(n)) / (repFor(n + 1) - repFor(n));
}

/* ---- The coffee machine ---------------------------------------------------------- */
// How much longer an order may take before its tip falls: the model, and its fittings.
export const machinePar = (s) => MACHINES[s.machine.model].par * (1 + MACHINE.fitPar * s.machine.fittings);
// The next model is allowed: the reputation it asks for, and the companies bought.
export function machineOpen(s) {
  const d = MACHINES[s.machine.model + 1];
  return Boolean(d) && repLevel(s) >= d.rep && companies(s) >= (d.companies ?? 0);
}
// Its price, or null with no model left.
export const machineCost = (s) => MACHINES[s.machine.model + 1]?.price ?? null;
export function buyMachine(s) {
  if (!machineOpen(s) || !spend(s, machineCost(s))) return false;
  s.machine.model += 1;
  s.machine.fittings = 0;
  s.machine.best = Math.max(s.machine.best, s.machine.model);
  return true;
}
// The price of the next fitting of the machine on the bar, or null when it has them all.
export function fittingCost(s) {
  const n = s.machine.fittings;
  if (n >= MACHINE.fittings.length) return null;
  return Math.max(MACHINES[s.machine.model].price * MACHINE.fitPrice[n], MACHINE.fitBase * MACHINE.fitGrowth ** n);
}
export function buyFitting(s) {
  const price = fittingCost(s);
  if (price === null || !spend(s, price)) return false;
  s.machine.fittings += 1;
  return true;
}

/* ---- The floor upstairs ------------------------------------------------------------ */
// The model of MACHINES that the floor upstairs of this café asks for; null in a café that has none.
export function upstairsNeeds(s) {
  const n = cafes(s);
  return UPSTAIRS.needs.reduce((model, [from, needs]) => (n >= from ? needs : model), null);
}
export const upstairsOpen = (s) => upstairsNeeds(s) !== null && s.machine.model >= upstairsNeeds(s);

/* ---- Beto's logistics ------------------------------------------------------- */
const line = (id) => LOGISTICS.lines.find((d) => d.id === id);
export const logisticsLevel = (s, id) => s.logistics[id] ?? 0;
// The price of the next level of a line, or null when it is at its last.
export function logisticsCost(s, id) {
  const d = line(id), level = logisticsLevel(s, id);
  return d && level < LOGISTICS.levels ? d.base * LOGISTICS.growth ** level : null;
}
// The reputation that the next level of a line asks for (none past the last).
export const logisticsRep = (s, id) => LOGISTICS.rep[logisticsLevel(s, id)] ?? 0;
export function buyLogistics(s, id) {
  const price = logisticsCost(s, id);
  if (price === null || repLevel(s) < logisticsRep(s, id) || !spend(s, price)) return false;
  s.logistics[id] += 1;
  return true;
}
// The robots of a tower that was won carry boxes for Beto: each company bought is a crew of them, and a crew
// counts as one more level of Routes, past the last one too. They never brew: that is the rule of the whole game.
export const robotCrews = (s) => companies(s);
// Routes: what every station earns more.
export const routesMult = (s) => 1 + LOGISTICS.routes * (logisticsLevel(s, 'routes') + robotCrews(s));
// Stockroom: the share of its time that a supply cut or a blackout lasts.
export const stockShare = (s) => 1 - LOGISTICS.stock * logisticsLevel(s, 'stock');
// Eyes: the seconds Beto warns before a sabotage.
export const warning = (s) => SABOTAGE.warn + LOGISTICS.eyes * logisticsLevel(s, 'eyes');

/* ---- Sabotages --------------------------------------------------------------- */
// s.sabotage: { kind, warn, left, method, done, answered }. `warn` seconds of warning run
// first, then `left` seconds of the sabotage itself. `method` is the one a supply cut stops.
const onFlame = (i) => SABOTAGE.blackout.flame.includes(M[i].id);
// The sabotage of `kind` is past its warning and still on.
export const active = (s, kind) => Boolean(s.sabotage) && s.sabotage.kind === kind && s.sabotage.warn <= 0 && s.sabotage.left > 0;
// The stations of method i are stopped just now.
export const stopped = (s, i) => (active(s, 'supply') && s.sabotage.method === i) || (active(s, 'blackout') && !onFlame(i));
// What an order of method i pays more during a blackout.
export const flamePay = (s, i) => (active(s, 'blackout') && onFlame(i) ? SABOTAGE.blackout.pay : 1);
// The café's whole income as if nothing were stopped: what a bribe and a fine are counted in.
export function fullIncome(s) {
  const held = s.sabotage;
  s.sabotage = null;
  const all = income(s);
  s.sabotage = held;
  return all;
}
// The rival acts from its first piece of news until its company is bought.
export const sabotageOn = (s) => !s.rival.bought && !pact(s) && (s.rival.paid || marketShare(s) >= RIVAL.news[0]);
// The hard ones come once the contract is refused (or, in the companies after the first, always).
export const sabotageHard = (s) => refused(s) || s.rival.paid || s.rival.level > 0;
// Seconds of play between two: fewer as the market share nears what a takeover needs.
export function sabotageGap(s) {
  const near = s.rival.paid ? 1 : Math.min(1, Math.max(0, (marketShare(s) - RIVAL.news[0]) / (RIVAL.share - RIVAL.news[0])));
  const said = sawScene(s, 'summons') ? 0 : s.scenes.envoy;       // 1: not for sale. 2: thinking about it
  return (SABOTAGE.every[0] + (SABOTAGE.every[1] - SABOTAGE.every[0]) * near) * (said === 1 ? ENVOY.no : said === 2 ? ENVOY.maybe : 1);
}
// The kinds that can come now: each needs something to hit, and a way to answer it.
export function sabotageKinds(s) {
  const can = {
    reviews: true,
    supply: s.methods.some((m) => m.n > 0),
    blackout: s.methods.some((m, i) => m.unlocked && onFlame(i)) && s.methods.some((m, i) => m.n > 0 && !onFlame(i)),
    inspector: s.coins > 0,
    prices: !s.rival.paid,
    locals: s.locals.length > 0,
  };
  return SABOTAGES.filter((k) => can[k]);
}
// Starts the warning of a sabotage. `rand` is a number from 0 to 1 (the game: Math.random).
// The company's favourite comes most of the time. Returns it, or null when none can come.
export function startSabotage(s, rand = Math.random, kind = null) {
  const kinds = kind || sabotageHard(s) ? sabotageKinds(s) : sabotageKinds(s).filter((k) => SOFT.includes(k));
  if (s.sabotage || !sabotageOn(s) || !kinds.length || (kind && !kinds.includes(kind))) return null;
  const liked = SABOTAGE.prefer[s.rival.level % SABOTAGE.prefer.length];
  const picked = kind ?? (kinds.includes(liked) && rand() < SABOTAGE.preferShare ? liked : kinds[Math.min(kinds.length - 1, Math.floor(rand() * kinds.length))]);
  const lasts = SABOTAGE[picked].lasts * (picked === 'supply' || picked === 'blackout' ? stockShare(s) : 1);
  // A supply cut goes for the method that earns most.
  const method = picked === 'supply' ? s.methods.reduce((best, _, i) => (methodRate(s, i) > methodRate(s, best) ? i : best), 0) : -1;
  s.sabotage = { kind: picked, warn: warning(s), left: lasts, method, done: 0, answered: false };
  return s.sabotage;
}
// It was answered: a proof, once. It ends here unless `ends` is false (a blackout runs its time).
function answered(s, ends = true) {
  if (!s.sabotage.answered) { s.sabotage.answered = true; s.proofs += 1; s.rep += REP.sabotage; }
  if (ends) s.sabotage.left = 0;
}
// What answering it by hand costs: Beto's other road for a supply cut, a proof for the inspector.
export const sabotagePrice = (s) => (s.sabotage?.kind === 'supply' ? SABOTAGE.supply.bribe * fullIncome(s) : 0);
export const canAnswer = (s) => (active(s, 'supply') && s.coins >= sabotagePrice(s)) || (active(s, 'inspector') && s.proofs > 0) || active(s, 'locals');
export function answerSabotage(s) {
  if (!canAnswer(s)) return false;
  if (s.sabotage.kind === 'supply') { spend(s, sabotagePrice(s)); answered(s); return true; }
  if (s.sabotage.kind === 'locals') { answered(s); return true; }
  // The inspector leaves without his fine. The proof shown is spent, and none is gained.
  s.proofs -= 1;
  if (!s.sabotage.answered) s.rep += REP.sabotage;
  s.sabotage.answered = true;
  s.sabotage.left = 0;
  return true;
}
// The fine of the inspector: never more than what is in the till.
export const fine = (s) => Math.min(s.coins, SABOTAGE.inspector.fine * fullIncome(s));
// The clock of the sabotages, for dt seconds of play (never of time away). Returns what
// happened, for the screen: 'warned' (a new one is announced), 'began', 'ended', or null.
// `fined` is set on the sabotage when the inspector took his fine.
export function sabotageTick(s, dt, rand = Math.random) {
  if (!sabotageOn(s)) { s.sabotage = null; s.sabotageIn = 0; return null; }
  const now = s.sabotage;
  if (!now) {
    if (s.sabotageIn <= 0) { s.sabotageIn = sabotageGap(s); return null; }
    if ((s.sabotageIn -= dt) > 0) return null;
    s.sabotageIn = 0;
    return startSabotage(s, rand) ? 'warned' : null;
  }
  if (now.warn > 0) { now.warn -= dt; return now.warn <= 0 ? 'began' : null; }
  if ((now.left -= dt) > 0) return null;
  if (now.kind === 'inspector' && !now.answered) { now.fined = fine(s); spend(s, now.fined); }
  s.sabotage = null;
  s.sabotageIn = sabotageGap(s);
  s.last = now;                // what just ended, for the screen to say
  return 'ended';
}

/* ---- Scenes ---------------------------------------------------------------- */
// The call of each company is its own scene: the same four calls come again past the last.
export const callId = (s, level = s.rival.level) => `call:${level}`;
export const sawScene = (s, id) => Object.hasOwn(s.scenes, id);
// A scene was played (or a call rang out): once, and the first answer is the one that counts.
// What an answer changes, once: the man from the tower, and the cheap beans.
export function sceneAnswered(s, id, reply) {
  if (id === 'envoy' && reply === 1) s.rep += ENVOY.rep;
  if (id === 'beans') offerBeans(s, reply);
  if (id === 'beans:talk') { if (reply === 1) throwBeans(s); else keepBeans(s); }
}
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
