// Simulates a player of the café economy (kitchen/idle/economy.js with the numbers of
// kitchen/idle/config.js) and prints when each milestone happens, so the numbers can be
// tuned before they are played.
//
//   node tools/idle-sim.mjs [days=7] [--sessions=4] [--minutes=30] [--quality=0.6] [--log] [--no-tech]
//                           [--set=TIER.valueGrowth=6,PRESTIGE.starScale=1e9]
//
// --set tries other values without editing the config; copy the good ones into it.
//
// The player plays `sessions` sessions of `minutes` a day, evenly spaced, and is
// away in between (offline income). While playing they hand-brew the order that
// pays most per second and buy whatever pays itself back soonest: stations, people and
// branches alike. They open a new café (prestige) when it would at least double their
// stars, and buy the rival as soon as they can; its tower is taken as won at once.
// They buy the coffee machine, its fittings and Beto's routes as soon as those cost a third
// of the till. The upgrades of the tree are bought like the stations, by what they pay back; those
// that earn this player nothing a second, once they cost a third of the till. The sabotages are not played.
import * as config from '../kitchen/idle/config.js';
import * as E from '../kitchen/idle/economy.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));
for (const pair of String(args.set ?? '').split(',').filter(Boolean)) {
  const [path, value] = pair.split('=');
  const [group, key] = path.split('.');
  if (!(key in (config[group] ?? {}))) throw new Error(`--set: unknown ${path}`);
  config[group][key] = Number(value);
}
const { MILESTONES, ORDERS, PRESTIGE, STAFF, BRANCH, RIVAL } = config;
const METHODS = config.methodsFrom(config.TIER);
E.useMethods(METHODS);
const DAYS = Number(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 7);
const SESSIONS = Number(args.sessions ?? 4);
const MINUTES = Number(args.minutes ?? 30);
const GAP = 86400 / SESSIONS - MINUTES * 60;     // seconds away between two sessions
const QUALITY = Number(args.quality ?? 0.6);      // share of the full tip the player gets
const LOG = Boolean(args.log);
const TREE = args['no-tech'] ? [] : config.TECH;   // --no-tech: the player the numbers were first measured with

const clock = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}m${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

let s = E.newState();
let cafes = 1;
let active = 0, wall = 0;       // seconds played, seconds on the calendar
const seen = new Set();
const events = [];
const note = (key, text) => {
  if (seen.has(key)) return;
  seen.add(key);
  events.push([wall, active, text]);
};

// The order that pays most per second of play, at the player's usual tip.
function bestOrder() {
  let best = null;
  s.methods.forEach((m, i) => {
    if (!m.unlocked) return;
    const time = E.par(s, i);
    // Brewing at this pace earns QUALITY of the full tip.
    const seconds = time * (2 - QUALITY);
    const pay = E.orderPay(s, i) * (1 + E.maxTip(s) * QUALITY);
    if (!best || pay / time > best.pay / best.time) best = { i, pay, time, seconds };
  });
  return best;
}

// Coins per second of play as the café stands: the stations, the orders brewed by hand, and
// what the time between two sessions pays, spread over the session before it.
function earning() {
  const order = bestOrder();
  const awaySeconds = Math.min(GAP, E.awayHours(s) * 3600);
  return E.income(s) * (1 + E.awayShare(s) * awaySeconds / (MINUTES * 60)) + order.pay / order.time;
}

// What an upgrade of the tree adds to that: the café is tried with it and put back.
function techGain(id) {
  const before = earning();
  s.tech.push(id);
  const after = earning();
  s.tech.pop();
  return after - before;
}

// What to buy next: the purchase whose income gain pays it back soonest. An unlock or a
// rig earns nothing alone, so it is priced together with the first station it leads to.
function bestBuy() {
  let best = null;
  const order = bestOrder();
  const manualRate = order.pay / order.time;
  s.methods.forEach((m, i) => {
    const d = METHODS[i];
    let cost, due, gain, kind;
    if (!m.unlocked) {
      if (!E.canUnlock(s, i)) return;
      // A new method also makes hand-brewing pay more; count that gain too.
      const pay = ORDERS.manualValue * d.value * E.mult(s) * (1 + ORDERS.maxTip * QUALITY);
      const manualGain = Math.max(0, pay / E.handSeconds(d) - manualRate);
      cost = due = d.unlock; gain = E.methodRate(s, i, 1) + manualGain; kind = 'unlock';
    } else if (!m.rig) {
      cost = d.rig + d.station; due = d.rig; gain = E.methodRate(s, i, 1); kind = 'rig';
    } else {
      cost = due = E.stationCost(s, i); gain = E.methodRate(s, i, m.n + 1) - E.methodRate(s, i); kind = 'station';
    }
    const payback = cost / gain;
    if (!best || payback < best.payback) best = { i, due, kind, payback };
  });
  // People and branches multiply everything: the stations and the orders brewed by hand.
  const all = E.income(s) + manualRate;
  const hire = E.staffCost(s) / (all * STAFF.bonus / E.staffMult(s));
  if (hire < best.payback) best = { due: E.staffCost(s), kind: 'hire', payback: hire };
  // A branch is priced with the people it still needs; they are hired first.
  let people = 0;
  for (let n = s.staff; n < E.branchStaff(s); n++) people += STAFF.base * STAFF.growth ** n;
  const branch = (E.branchCost(s) + people) / (all * (BRANCH.mult - 1));
  if (branch < best.payback) best = people ? { due: E.staffCost(s), kind: 'hire', payback: branch } : { due: E.branchCost(s), kind: 'branch', payback: branch };
  // The upgrades of the tree that earn something: priced like the rest, by what they pay back.
  for (const d of TREE) {
    if (!E.canTech(s, d.id)) continue;
    const gain = techGain(d.id);
    if (gain > 0 && d.price / gain < best.payback) best = { due: d.price, kind: 'tech', id: d.id, payback: d.price / gain };
  }
  return best;
}

function buy(b) {
  if (b.kind === 'tech') { E.buyTech(s, b.id); note(`t-${b.id}`, `upgrade ${config.TECH.find((d) => d.id === b.id).name}`); return; }
  if (b.kind === 'hire') { E.hire(s); note('hire', 'first person hired'); return; }
  if (b.kind === 'branch') { E.openBranch(s); note('branch' + cafes + '-' + s.branches, `branch #${s.branches} (${s.staff} people)`); return; }
  const d = METHODS[b.i];
  if (b.kind === 'unlock') { E.unlock(s, b.i); note('u' + b.i, `unlock ${d.name}`); return; }
  if (b.kind === 'rig') { E.buyRig(s, b.i); note('r' + b.i, `rig ${d.name}`); return; }
  E.buyStation(s, b.i);
  const n = s.methods[b.i].n;
  if (n === 1) note('s' + b.i, `first ${d.name} station`);
  if (MILESTONES.includes(n)) note(`ms${b.i}-${n}`, `${d.name} ×${n} (speed ×${E.speed(n)})`);
}

function play(seconds) {
  let order = null, left = 0;
  for (let t = 0; t < seconds; t++) {
    E.tick(s, 1);
    if (!order) { order = bestOrder(); left = order.time; }
    left -= 1;
    if (left <= 0) {
      const { pay } = E.serve(s, order.i, order.seconds);
      if (!(pay > 0)) throw new Error('an order paid nothing');
      order = null;
    }
    for (let k = 0; k < 50; k++) {          // buy all that is due this second
      const b = bestBuy();
      if (s.coins < b.due) break;
      buy(b);
    }
    // The machine of the bar, its fittings and Beto's routes: bought once they cost a third of the till.
    if (E.machineOpen(s) && s.coins >= 3 * E.machineCost(s) && E.buyMachine(s)) note(`m${cafes}-${s.machine.model}`, `machine ${s.machine.model + 1}: ${config.MACHINES[s.machine.model].name} (reputation ${E.repLevel(s)}, café #${cafes})`);
    if (E.fittingCost(s) !== null && s.coins >= 3 * E.fittingCost(s)) E.buyFitting(s);
    if (E.logisticsCost(s, 'routes') !== null && s.coins >= 3 * E.logisticsCost(s, 'routes') && E.buyLogistics(s, 'routes')) note(`l${s.logistics.routes}`, `routes level ${s.logistics.routes} (reputation ${E.repLevel(s)})`);
    // The upgrades that earn nothing a second for this player (cheaper stations, longer hours away
    // than they are ever away): bought the same way, so the tree gets finished.
    for (const d of TREE) {
      if (E.canTech(s, d.id) && s.coins >= 3 * d.price && !(techGain(d.id) > 0) && E.buyTech(s, d.id)) note(`t-${d.id}`, `upgrade ${d.name}`);
    }
    // The story's side of the takeover (the file, the news) is taken as done once half the market is held
    // and the player has the cafés it asks for.
    if (s.rival.level === 0 && !s.rival.paid && E.marketShare(s) >= RIVAL.share) note('cafes', `half the market with ${E.cafes(s)} cafés: the story asks for ${config.FILE.cafes}`);
    if (s.rival.level === 0 && !s.rival.paid && E.marketShare(s) >= RIVAL.share && E.cafes(s) >= config.FILE.cafes && !E.canTakeover(s)) {
      Object.assign(s.scenes, { summons: 2, 'carmen:list': 0, 'beto:count': 0, 'vidal:papers': 0, scandal: 0 });
      s.proofs = Math.max(s.proofs, config.FILE.proofs); s.quit = config.FILE.quit;
    }
    if (E.canTakeover(s)) {
      note('share', `half the market: the rival has ${Math.floor(E.rivalCafes(s))} cafés, its takeover costs ${E.format(E.takeoverPrice(s))}`);
      if (E.takeover(s)) {
        for (let f = 1; f <= RIVAL.floors; f++) E.clearFloor(s, f);
        note('bought', `── the rival is bought (income ×${RIVAL.bonus} for good)`);
      }
    }
    const stars = E.starsFor(s);
    if (stars >= Math.max(PRESTIGE.minStars, 2 * s.stars)) {
      events.push([wall, active, `── new café #${++cafes}: ${stars} stars (+${Math.round(E.starsCounted(stars) * PRESTIGE.bonusPerStar * 100)} % income), had ${E.format(E.income(s))}/s`]);
      s = E.newCafe(s);
      order = null;                         // the order in hand was for the old café
    }
    active += 1; wall += 1;
  }
}

const daily = [];
for (let day = 1; day <= DAYS; day++) {
  for (let k = 0; k < SESSIONS; k++) { play(MINUTES * 60); E.away(s, GAP); wall += GAP; }
  const unlocked = s.methods.filter((m) => m.unlocked).length;
  daily.push(`day ${day}: café #${cafes}, ${s.stars} stars, ${unlocked}/15 methods, ${E.format(E.income(s))}/s, ${s.methods.reduce((a, m) => a + m.n, 0)} stations, ${s.staff} people, ${s.branches} branches, market ${Math.round(E.marketShare(s) * 100)} %`);
}

console.log(`\n${SESSIONS} sessions × ${MINUTES} min a day, tip share ${QUALITY}\n`);
console.log('played   calendar  event');
for (const [w, a, text] of events) {
  if (!LOG && !/^(unlock|──|half the market|first person|branch #1 |machine|routes|upgrade)|Espresso station|rig Espresso/.test(text)) continue;
  console.log(`${clock(a).padStart(6)}   ${('d' + (1 + Math.floor(w / 86400)) + ' ' + clock(w % 86400)).padEnd(9)} ${text}`);
}
console.log('\n' + daily.join('\n'));
