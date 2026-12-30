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

// Who orders. With reputation the queue gets harder; the brewing stays the same.
export const GUESTS = {
  queue: [3, 6],          // reputation at which the rail holds a fourth and a fifth ticket
  // A customer leaves without paying after this many pars of the order: fewer with each café left, never under `min`.
  // Before reputation `rep` they wait `early` pars, and the first `free` orders of a save have no clock at all.
  patience: { rep: 3, pars: 4, perCafe: 0.15, min: 2.5, early: 6, free: 3 },
  // Orders with a condition: one at most. `par` and `pay` multiply the order's; `strict`: a mistake, no tip.
  condRep: 1, condChance: 0.3,
  conds: [
    { id: 'double', name: 'Double', text: 'Pays half as much again; a fifth less time.', par: 0.8, pay: 1.5 },
    { id: 'togo', name: 'To go', text: 'In a hurry: a third less time, pays a fifth more.', par: 0.7, pay: 1.2 },
    { id: 'perfect', name: 'No rush, but perfect', text: 'Twice the time; one mistake and there is no tip.', par: 2, pay: 1.2, strict: true },
  ],
  // The critic: the full tip gives `gain` reputation, anything less gives none.
  critic: { rep: 4, chance: 0.06, gain: 15 },
  // The cup test: somebody brings a cup of the rival's and asks for the same method, to drink one beside
  // the other. The full tip wins it: it pays `pay` times and gives `gain` reputation. Lost, it pays as any order.
  taste: { rep: 1, chance: 0.1, pay: 2, gain: 5 },
  // The infiltrator, a robot of the rival: while the rival is not bought. It shows `odd` or more odd
  // signs of the three; a person shows one at most (`quirk`: how often). Turned away it leaves a proof
  // and `gain` reputation; served, the rival gets `ahead` seconds; a person turned away costs `wrong`.
  spy: { rep: 2, chance: 0.07, liked: 0.14, odd: 2, quirk: 0.25, gain: 5, ahead: 120, wrong: 10 },
};

export const OFFLINE = {
  efficiency: 0.5,       // share of station income earned while away
  capHours: 8,           // no more than this many hours count
};

export const PRESTIGE = {
  starScale: 5e7,        // stars = floor(sqrt(lifetime coins / starScale))
  minStars: 5,           // a new café needs at least this many stars
  bonusPerStar: 0.1,     // each star adds 10 % to all income
  full: 100,             // stars that count whole; past them each new one adds a little less...
  fade: 0.5,             // ...as this power of how many times `full` they are (1: never less)
};

// The cafés left behind (a new café, prestige) stay open: each pays a rent, a share of what
// its stations earned a second when it was left, and keeps its people.
export const LOCAL = {
  rent: 0.01,            // share of the café's station income a second, as it was left (0.05 bought the first company an hour sooner in the simulator)
  noLead: 0.5,           // share of its rent that a café with nobody in charge pays
  kept: 40,              // cafés listed one by one; older ones are counted together
};

// The city of the map: its districts, in the order your cafés open in them and your market
// share takes them, and the names of those left in charge of a café.
export const CITY = {
  districts: [
    { id: 'market', name: 'Old Market' },
    { id: 'docks', name: 'The Docks' },
    { id: 'mill', name: 'Mill Hill' },
    { id: 'station', name: 'Station Row' },
    { id: 'river', name: 'Riverside' },
    { id: 'arcades', name: 'The Arcades' },
    { id: 'glass', name: 'Glass Quarter' },
    { id: 'yards', name: 'North Yards' },
  ],
  leads: ['Rosa', 'Lucho', 'Maribel', 'Tomás', 'Inés', 'Chabuca', 'Wilmer', 'Paola', 'Dante', 'Yolanda', 'Ernesto', 'Milagros'],
  rivalDots: 36,         // cafés of the rival drawn at most
};

// People hired for the café. Each one adds to every income; a new café (prestige) lets them go.
export const STAFF = {
  base: 100,             // coins: the first hire
  growth: 1.3,           // price multiplier per person already hired
  bonus: 0.01,           // share of income each person adds
};

// More cafés of the same chain. Each one multiplies every income; a new café (prestige) closes them.
export const BRANCH = {
  base: 1e7,             // coins: the first branch
  growth: 1000,          // price multiplier per branch already open
  mult: 1.5,             // income multiplier per branch
  staffEach: 5,          // people the chain needs for each branch, hired before it opens
};

// The rival chain. It opens cafés at a steady pace (a straight line), so a player whose
// income multiplies always catches it. Its clock runs with the stations: full speed while
// playing, at the offline share while away.
export const RIVAL = {
  cafes: 5,              // cafés it has when the player starts
  every: 620,            // s for it to open one more café (cafes / every a second)
  staffPerCafe: 8,       // people it employs in each café
  worthPerCafe: 4e7,     // its worth is this × cafés²: 10⁹ coins at the start
  share: 0.5,            // market share the player needs before the company can be bought
  news: [0.1, 0.25, 0.4], // market shares at which word of the rival reaches the kitchen (story.js)
  face: 0.18,            // market share at which a regular tells what the company did to somebody of theirs (story.js › SCENES.faces)
  price: 0.02,           // the takeover costs this share of the rival's worth, in coins
  floors: 10,            // floors of its tower; the last one is the CEO's
  bonus: 1.5,            // income multiplier for good once the company is bought
  nextWorth: 1e4,        // each company after the first is worth this many times the one before
};

// The phone of the bar: Hugo Brandt calls once for each company (story.js › SCENES.calls),
// when the news of RIVAL.news at `news` has arrived.
export const PHONE = {
  news: 1,               // which piece of news he calls after (0 is the first)
  rings: 30,             // s it rings before he gives up
  every: 3,              // s between two rings
};

// Reputation: the experience of the game. It is never spent, and a new café keeps it. It comes
// from what is done by hand, never from the stations; the complaints of a day take a little away.
export const REP = {
  step: 25,              // level n is reached at step × n × (n + 1) / 2 points: 25, 75, 150, 250...
  order: 1,              // points for an order served by hand
  full: 1,               // ...and these more when it earned the whole tip
  cafe: 10,              // a new café opened
  sabotage: 5,           // a sabotage answered
  floor: 5,              // a floor of a tower cleared
  talk: 3,               // a talk of a regular, heard (story.js › REGULARS.talks)
  walkout: 2,            // lost for each complaint when the till is counted: one for every customer who left without the order
};

// The coffee machine of the bar: five models, bought in order with coins once the
// reputation allows. Each one keeps what the ones before it give.
//   par      how much longer an order may take before its tip starts to fall
//   pay      what an order brewed by hand pays more
//   forgive  mistakes that do not take from the tip
// The machine and its fittings go with the player to a new café (UPSTAIRS is what that café asks of it).
export const MACHINES = [
  { id: 'lever', name: 'Hand lever', text: 'The one Don Anselmo left. Slow and demanding.', rep: 0, price: 0, par: 1, pay: 1, forgive: 0 },
  { id: 'semi', name: 'One-group semi-automatic', text: 'It pulls the shot by itself: more time for the rest.', rep: 2, price: 5e5, par: 1.25, pay: 1, forgive: 0 },
  { id: 'twin', name: 'Two groups, twin boilers', text: 'Two cups at a time, and the steam does not wait.', rep: 4, price: 5e8, par: 1.25, pay: 1.5, forgive: 0 },
  { id: 'multi', name: 'Multi-boiler with temperature control', text: 'It forgives a mistake.', rep: 7, price: 1e12, par: 1.25, pay: 1.5, forgive: 1 },
  { id: 'pro', name: 'Competition machine with pressure profiling', text: 'The fastest one. Needs a company bought.', rep: 10, price: 1e15, par: 1.5, pay: 2.5, forgive: 1, companies: 1 },
];
// Three fittings for the machine on the bar, the same for every model: each gives a little
// more time before the tip falls. A new machine starts without them.
export const MACHINE = {
  fittings: [
    { id: 'grinder', name: 'Fitted grinder' },
    { id: 'wand', name: 'Second steam wand' },
    { id: 'preheat', name: 'Preheated cups' },
  ],
  fitPar: 0.08,          // share longer that an order may take, for each fitting
  fitPrice: [0.1, 0.3, 0.9],   // price of each fitting, as a share of the model's price...
  fitBase: 2e3,          // ...and never less than this (the lever costs nothing)
  fitGrowth: 3,          // ...times this for each one after the first, on the lever
};

// The floor upstairs. From the second café on, each café has a room above the bar that the one before
// did not. It opens when the machine on the bar can keep up with it, and the bigger the chain, the
// better the machine it asks for. Shut, it takes nothing away.
export const UPSTAIRS = {
  needs: [[2, 1], [5, 2], [8, 3], [11, 4]],   // [cafés, counting the one in play; the model of MACHINES it asks for from then on]
  income: 1.2,           // what every station of the café earns with it open
  queue: 1,              // tickets more on the rail with it open
};

// Beto's logistics: three lines, bought level by level with coins. They belong to the
// chain, not to one café: a new café (prestige) keeps them.
export const LOGISTICS = {
  levels: 5,
  rep: [0, 1, 3, 5, 8],  // reputation that each level asks for, from the first
  growth: 40,            // price multiplier for each level already bought
  lines: [
    { id: 'routes', name: 'Routes', base: 2e3 },     // the van, then two, then a warehouse
    { id: 'stock', name: 'Stockroom', base: 1e4 },   // product put by
    { id: 'eyes', name: 'Eyes', base: 5e3 },         // Beto's people on the loading docks
  ],
  routes: 0.1,           // share more that every station earns, for each level
  stock: 0.15,           // share shorter that a supply cut and a blackout last, for each level
  eyes: 10,              // s more of warning before a sabotage, for each level
};

// What the rival does to the café once its first piece of news has come, and until its
// company is bought. Only while the café is being played: never while away. One at a time.
// A sabotage answered leaves a proof; nothing is ever lost for good.
export const SABOTAGE = {
  every: [420, 180],     // s of play between two: at the first piece of news, and at RIVAL.share
  warn: 15,              // s Beto warns before one (LOGISTICS.eyes adds to it)
  // Fake reviews: no tips. Orders with the full quality bury them.
  reviews: { lasts: 180, orders: 3 },
  // Supply cut: the stations of the method that earns most stop. Beto finds another road, for a price.
  supply: { lasts: 150, bribe: 45 },                 // bribe: s of the café's whole income
  // Blackout: only what brews on a flame goes on, and an order brewed on it pays more.
  blackout: { lasts: 120, pay: 2, flame: ['moka', 'cowboy', 'turkish', 'percolator', 'napoletana'] },
  // A bought inspector: a fine when his visit ends, unless a proof is shown.
  inspector: { lasts: 30, fine: 90 },                // fine: s of the café's whole income, never more than the coins in the till
  // Price war: the rival opens cafés faster. A branch opened or the special of the day served ends it.
  prices: { lasts: 180, speed: 4 },
  // Trouble at the cafés left behind: their rent stops until Beto is sent (free, with K).
  locals: { lasts: 240 },
  // The sabotage each company likes best, and how often it picks it. The last one uses them all.
  prefer: ['supply', 'reviews', 'inspector', null],
  preferShare: 0.6,
};
export const SABOTAGES = ['reviews', 'supply', 'blackout', 'inspector', 'prices', 'locals'];

// The companies to buy, in order. After the last the list starts again with a number.
// The same names in every language.
export const RIVALS = ['MegaBrew Corp.', 'Kolossal Kaffee AG', 'Grupo Tueste Negro', 'Bean Empire Ltd.'];

// The radio of the kitchen: the news of the rival come out of it, and between them the
// adverts of the company, more desperate at each market share of `tiers` (story.js › ads).
export const RADIO = {
  every: [70, 130],      // s of play between two adverts, shortest and longest
  shown: 12,             // s a piece of news or an advert stays on the screen
  tiers: [0.2, 0.4],     // market shares of the player at which the adverts change
};

// The special of the day: one extra order a day, of one method, that pays many orders.
// Serving it on days in a row builds a streak.
export const DAILY = {
  pay: 10,               // it pays this many orders of its method
  streak: 0.1,           // ...and this share more for each day of the streak before today
  maxStreak: 7,          // days of streak that count
};

// Rush hour: now and then, for a short while, every order pays more.
export const RUSH = {
  every: [300, 600],     // s of play between two, shortest and longest
  lasts: 60,             // s
  pay: 2,                // orders pay this many times more
};

// The grower's lot: now and then Beto brings in a sack out of the ordinary, and the next orders brewed
// by hand pay much more. The rare prize: it is not saved, and nothing of it happens while away.
export const LOT = {
  every: [600, 1200],    // s of play between two, shortest and longest
  orders: 3,             // orders brewed from it
  pay: 3,                // they pay this many times more
};

// Achievements. Each one adds to every income, for good: a new café keeps them.
export const FEAT = {
  bonus: 0.02,           // share of income each one adds
  regular: 50,           // orders served
  line: 100,             // stations owned at once
  team: 10,              // people hired at once
  week: 7,               // days of streak
};
export const FEATS = [
  { id: 'perfect', name: 'Perfect espresso', text: 'Serve an espresso with the full tip and no mistakes' },
  { id: 'regular', name: 'Regulars', text: 'Serve 50 orders' },
  { id: 'rush', name: 'Rush hour', text: 'Serve an order during a rush hour' },
  { id: 'line', name: 'Production line', text: 'Own 100 stations at once' },
  { id: 'team', name: 'A team', text: 'Have 10 people hired at once' },
  { id: 'chain', name: 'A chain', text: 'Buy a closed café' },
  { id: 'menu', name: 'The whole menu', text: 'Unlock all fifteen methods' },
  { id: 'tree', name: 'Fully equipped', text: 'Buy every upgrade' },
  { id: 'week', name: 'A week of specials', text: 'Serve the special of the day seven days in a row' },
  { id: 'star', name: 'The next branch', text: 'Open the next branch' },
  { id: 'untouched', name: 'Untouched', text: 'Clear floor 5 of a tower without being hit' },
  { id: 'owner', name: 'Takeover', text: 'Buy a rival company' },
  { id: 'sold', name: 'Sold', text: 'Say yes to an offer on the phone' },
];

// The upgrade tree. Each upgrade is bought once, with coins, after the one it `needs`
// (the first needs none). `gives` is what it multiplies and by how much:
//   stations  what every station earns       orders  what a hand-brewed order pays
//   tips      the full tip                   staff   what each person hired adds
//   prices    what a station costs           away    the share of income earned while away
//   hours     how many hours away count
// A new café (prestige) starts the tree again.
// The multipliers are the square roots of the first ones (1.25, 1.5, 2; 0.85): with those the simulator
// bought the first company three times sooner than without the tree (docs/features/upgrades/design.md).
export const TECH = [
  { id: 'grinder', name: 'Burr grinder', needs: null, price: 400, gives: ['stations', 1.12] },
  { id: 'boilers', name: 'Twin boilers', needs: 'grinder', price: 3e4, gives: ['stations', 1.22] },
  { id: 'roaster', name: 'House roaster', needs: 'boilers', price: 5e6, gives: ['stations', 1.41] },
  { id: 'menu', name: 'Printed menu', needs: 'grinder', price: 2e4, gives: ['orders', 1.22] },
  { id: 'loyalty', name: 'Loyalty card', needs: 'menu', price: 2e6, gives: ['tips', 1.41] },
  { id: 'school', name: 'Barista school', needs: 'grinder', price: 5e4, gives: ['staff', 1.41] },
  { id: 'supplier', name: 'Wholesale supplier', needs: 'school', price: 8e6, gives: ['prices', 0.92] },
  { id: 'night', name: 'Night shift', needs: 'grinder', price: 4e4, gives: ['away', 1.22] },
  { id: 'safe', name: 'Bigger safe', needs: 'night', price: 4e6, gives: ['hours', 1.41] },
];

// The summons to the tower: with this many cafés (counting the one in play) the rival offers a contract.
export const SUMMONS = { at: 8 };
// The day of the café: it runs only while the café is played, and waits at closing time for the till
// to be counted. Each part of it pays in its own way, and none takes anything away.
export const DAY = {
  parts: [
    { id: 'morning', name: 'Morning', lasts: 240, pay: 1.2 },        // orders pay this much more
    { id: 'afternoon', name: 'Afternoon', lasts: 240, wait: 1.3 },   // customers wait this much longer
    { id: 'evening', name: 'Evening', lasts: 240, rep: 1 },          // an order with the whole tip gives this much more reputation
  ],
  // The aim of the day: this many orders served, one more every `every` days, up to `most`.
  goal: { first: 4, every: 3, most: 9 },
  // What reaching it gives: seconds of the stations' income, or this many orders, whichever is more; and reputation.
  prize: { seconds: 60, orders: 3, rep: 5 },
};
// The market share at which each regular who has them says the next of their talks (story.js › REGULARS).
export const TALKS = [0.1, 0.25, 0.4];
// The night shift (the upgrade «Night shift»): once the evening is over the café can stay open for
// one more part of the day, with most of its lamps out. Few come in, and they are a stranger lot.
export const NIGHT = {
  part: { id: 'night', name: 'Night', lasts: 240 },
  queue: 2,              // tickets on the rail at most
  gap: 12,               // seconds with nobody at the counter after an order is served
  cond: 0.6,             // how often an order comes with a condition (GUESTS.condChance by day)
  quirk: 0.5,            // how often a person has an odd habit (GUESTS.spy.quirk by day)
  spy: 2.5,              // the infiltrators come this many times more often
  rep: 2,                // the reputation an order gives, times this
  dark: 0.55,            // how much of the light of the rooms is put out
};
// The dirt of the room: it comes with the hours of the day, one place after another, and is
// cleaned by hand at any time. What is left when the till is counted is still there in the
// morning, and the customers complain about it until it is gone.
export const DIRT = {
  every: 85,             // s of the day between two: eight in a whole day
  places: 10,            // where it can be (fx/dirt.js): never more than one in each
  first: 20,             // s into the day of the first complaint about yesterday's dirt: somebody is sitting by then
  each: 75,              // ...and between two
  most: 3,               // complaints in a day: never more than there are places left dirty
};
// The blind tasting: the rival's cup against the player's, before its company can be bought. So many
// flawless orders one after another; won, the company costs `price` of what it did. One try a day.
export const DUEL = { share: 0.3, cups: 3, price: 0.7, rep: 20 };
// What the man from the tower hears (story.js › envoy), until the tower sends for the player: the sabotages
// come this much sooner or later, and saying no to his face gives reputation.
export const ENVOY = { no: 0.8, maybe: 1.3, rep: 5 };
// The cheap beans: offered with `at` cafés. While they are used every station earns `stations` times, but a
// perfect cup gives no reputation and wins nobody from the rival. After `after` orders somebody notices.
export const BEANS = { at: 4, stations: 1.25, after: 8, refused: 10, thrown: 15, kept: 15, seconds: 60 };

// The contract, signed: what every income is multiplied by, and the orders served between one
// thing it takes away and the next.
export const PACT = { income: 2, every: 3 };

// The file against the first company (historia.md, version 3): what it takes to be complete, the cafés
// at which Mr. Vidal comes back with his papers, and the cafés the company cannot be bought without.
export const FILE = { proofs: 3, quit: 12, vidal: 9, cafes: 10 };
// Before the contract is refused the rival only does these: the rest come after.
export const SOFT = ['reviews', 'prices'];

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
