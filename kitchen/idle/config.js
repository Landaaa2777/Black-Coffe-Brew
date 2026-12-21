/* ==========================================================================
   BLACK COFFEE BREW · CAFÉ ECONOMY CONFIG
   Every number of the incremental economy lives here. The game and the
   simulator (tools/idle-sim.mjs) both import this file, so what the sim
   proves is what the game plays. Design notes: docs/features/.
   ========================================================================== */

// The 15 methods in unlock order. `steps` is how many steps the manual recipe has in
// kitchen/game.js (each one played by hand, pours included); the rig collapses them to one.
// `runs` is how many seconds those steps take to run by themselves, as tools/kitchen-tests/
// measured them before pouring was done by hand: an estimate now.
export const METHOD_ORDER = [
  ['espresso', 'Espresso', 5, 15],
  ['pourover', 'Pour over', 8, 30],
  ['frenchpress', 'French press', 9, 30],
  ['moka', 'Moka pot', 11, 36],
  ['electric', 'Filter machine', 8, 21],
  ['switch', 'Hario Switch', 9, 23],
  ['cowboy', 'Cowboy coffee', 11, 26],
  ['turkish', 'Turkish coffee', 7, 19],
  ['nel', 'Nel drip', 9, 23],
  ['percolator', 'Stovetop percolator', 10, 27],
  ['phin', 'Vietnamese phin', 10, 23],
  ['siphon', 'Japanese siphon', 10, 26],
  ['napoletana', 'Cuccumella', 12, 31],
  ['cold', 'Cold brew', 11, 32],
  ['kyoto', 'Kyoto cold drip', 12, 34],
];

// Tier i is the method's place in METHOD_ORDER (0 to 14).
export const TIER = {
  cycleBase: 3,          // s: a station's first cycle time
  cycleGrowth: 1.5,      // each tier's cycle is this much longer
  valueBase: 1,          // coins one station earns per cycle, tier 0
  valueGrowth: 7,        // each tier's cycle pays this much more
  stationBase: 4,        // coins: first station of tier 0
  stationTierGrowth: 13, // each tier's first station costs this much more
  stationGrowth: 1.12,   // price multiplier per station already owned
  unlockFactor: 30,      // unlock price = this × the tier's first station
  rigFactor: 15,         // rig price = this × the tier's first station
};

// Owning this many stations of one method halves its cycle time, once per entry.
export const MILESTONES = [10, 25, 50, 100, 150, 200, 300, 400];

export const ORDERS = {
  manualValue: 20,       // a hand-brewed order pays this many station cycles of its method
  incomeFloor: 30,       // ...or this many seconds of total income, whichever is more
  maxTip: 0.5,           // a perfect brew adds this share on top
  secondsPerStep: 4,     // s to find and click each manual step, on top of its `runs` (estimate)
  rigSeconds: 15,        // s to brew a method whose rig is bought (pour over, the slowest, takes 13)
};

export const OFFLINE = {
  efficiency: 0.5,       // share of station income earned while away
  capHours: 8,           // no more than this many hours count
};

export const PRESTIGE = {
  starScale: 5e7,        // stars = floor(sqrt(lifetime coins / starScale))
  minStars: 5,           // a new café needs at least this many stars
  bonusPerStar: 0.1,     // each star adds 10 % to all income
};

// One row per method, derived from TIER (a function so the simulator can try other values).
export function methodsFrom(t) {
  return METHOD_ORDER.map(([id, name, steps, runs], i) => {
    const station = t.stationBase * t.stationTierGrowth ** i;
    return {
      id, name, steps, runs, tier: i,
      cycle: t.cycleBase * t.cycleGrowth ** i,
      value: t.valueBase * t.valueGrowth ** i,
      station,
      unlock: i === 0 ? 0 : station * t.unlockFactor,
      rig: station * t.rigFactor,
    };
  });
}

export const METHODS = methodsFrom(TIER);
