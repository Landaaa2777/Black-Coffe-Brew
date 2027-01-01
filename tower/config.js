/* ==========================================================================
   BLACK COFFEE BREW · THE TOWER CONFIG
   Every number of the fight up the rival's tower lives here. The number of floors
   is RIVAL.floors in kitchen/idle/config.js, with the rest of the economy.
   Design notes: docs/features/tower/.
   ========================================================================== */

export const ROOM = {
  w: 18, d: 26, h: 3.4,  // m: one office floor
};

export const PLAYER = {
  hp: 100,
  speed: 5.5,            // m/s
  radius: 0.4,           // m
  eye: 1.65,             // m: height of the camera
};

// A mug of coffee, thrown with the left button.
export const CUP = {
  damage: 35,
  cooldown: 0.45,        // s between two throws
  speed: 20,             // m/s along the aim
  lift: 3,               // m/s upwards on top of it
  gravity: 14,           // m/s²
};

// The jet from the tank on the player's back, held with the right button.
export const JET = {
  dps: 45,               // damage a second to everyone in the cone
  range: 8,              // m
  cone: 0.14,            // rad: half the angle of the cone
  tank: 100,
  drain: 30,             // tank units a second while spraying
  refill: 14,            // tank units a second while not
  slow: 0.55,            // speed of a corporate being sprayed, as a share of their own
};

// The office robots of floors 1 to 9 (they were corporates once, and the code still calls
// them suits). Some hit with the briefcase hand, some throw toxic mugs.
export const SUIT = {
  count: (floor) => 2 + floor,
  hp: 50, hpPerFloor: 10,
  speed: 2.3, speedPerFloor: 0.12,
  radius: 0.38, height: 1.8,
  reach: 1.35,           // m: a hit lands within this
  hit: 8, hitPerFloor: 1, hitEvery: 1.1,
  rangedFrom: 2,         // first floor with throwers
  rangedShare: 0.4,      // share of the floor that throws, on the first floor with throwers
  rangedSharePerFloor: 0.02,   // ...and how much it grows each floor after it
  keep: [6, 10],         // m: a thrower stays this far
  throwEvery: 2.4,       // s between two mugs, on the first floor with throwers
  throwFaster: 0.12,     // s less each floor after it
  throwFastest: 1.4,     // s: never less than this
  throwDamage: 7, throwPerFloor: 1,
  throwTime: 0.9,        // s a toxic mug takes to land where the player stood
};

// Toxic coffee on the carpet, where a mug of the corporates lands: standing in it hurts.
// Each floor up it is wider, lasts longer and burns more.
export const PUDDLE = {
  radius: 0.8, radiusPerFloor: 0.05,   // m
  life: 4, lifePerFloor: 0.6,          // s
  dps: 6, dpsPerFloor: 1.2,            // damage a second to a player standing in it
  every: 0.5,                          // s between two bites
  max: 24,                             // at once: the oldest goes first
};

// Floor 10. He runs faster than the player: the way out of a charge is sideways.
export const CEO = {
  hp: 1500,
  radius: 0.85, height: 2.2,
  speed: 6.5,            // m/s while chasing
  chase: 2.2,            // s of chase before a charge
  reach: 1.7,
  slap: 14, slapEvery: 1,
  windup: 0.75,          // s standing still before the charge: the warning
  chargeSpeed: 15, chargeTime: 1.3, chargeDamage: 30,
  tired: 1.8,            // s out of breath after a charge
  tiredDamage: 2,        // damage multiplier while out of breath
  // The last company only: he falls once and gets up as what he is. Share of his health he gets up with, and s he takes.
  second: 0.6, reveal: 4,
  phase2: 0.5,           // share of his health where the second half starts
  rage: 1.2,             // speed multiplier in the second half
  guards: 2,             // corporates he calls in at that moment
  volley: 3, volleyDamage: 14,
};

// Security units, from floor 5 up: wide, slow to stop, and they shoulder-charge. They take
// the place of that many office robots, and the CEO calls two of them.
export const GUARD = {
  from: 5,
  count: (floor) => Math.floor((floor - 3) / 2),   // 1, 1, 2, 2, 3 on floors 5 to 9
  hp: 150, hpPerFloor: 15,
  speed: 2.0, speedPerFloor: 0.08,
  radius: 0.5, height: 2.0,
  reach: 1.6,
  hit: 16, hitPerFloor: 1, hitEvery: 1.4, knock: 8,
  slow: 0.8,             // the jet hardly slows them
  chargeEvery: 5,        // s of walking between two charges
  chargeFrom: [3, 9],    // m: they charge from this far
  windup: 0.6,           // s leaning back: the warning
  chargeSpeed: 10, chargeTime: 0.7, chargeDamage: 22, chargeKnock: 10,
};

// The general manager, on floor 5: the one human below the CEO. He does not fight: he keeps
// away and drives the robots of the floor with a remote. With him down, they stop.
export const MANAGER = {
  floor: 5,
  hp: 350,
  speed: 3.2,
  radius: 0.38, height: 1.8,
  keep: [9, 13],         // m: he stays this far from the player
  boostEvery: 8,         // s between two presses of the remote
  boostFor: 2.5,         // s the robots run faster after one
  boost: 1.5,            // ...and how much faster
};

// The robots wait switched off, and wake one after another once the player is on the floor.
export const WAKE = {
  first: 0.6,            // s before the first one wakes
  spread: 2.2,           // s between the first and the last
  near: 5,               // m: one that the player walks up to wakes at once
};
// Where the people sat (historia.md): some of the robots wait in the chair of a desk, hands on the
// keyboard, and stand up as they wake. Others never switch on: nobody can tell which until they do not.
export const SEATED = {
  share: 0.6,            // share of the desks with a chair standing where a sleeping robot sits
  drop: 0.4,             // m the body sits lower than it stands
  rise: 0.7,             // s to stand up, once awake
};
export const HUSK = {
  share: [0.1, 0.6],     // share of the desks left with a chair that hold one, on the first floor and on floor 9
  most: 3,               // on one floor
  near: 0.75,            // m: walked into, it slides off its chair
  fall: 0.6,             // s to reach the carpet
};

// Floor 8, the first time: Brandt cuts the lights and wakes more robots than the floor holds.
// It cannot be won, and it cannot be lost: Beto comes up in the goods lift.
export const AMBUSH = {
  floor: 8,
  extra: 5,              // robots on top of the floor's own
  rescueAt: 0.25,        // Beto arrives when the player is down to this share of their health...
  rescueAfter: 22,       // ...or after this many seconds
  heal: 0.6,             // share of the health the player has again when he does
  dark: 0.45,            // how much of the light stays off afterwards (1 during the ambush)
  late: 4,               // s into the floor he arrives on a later visit
};

// The current fails, above the floor kept for the visitors: every light goes out at once, the lamp
// on the player's head nearly with them, and comes back in fits. The windows and the alarm stay.
export const SURGE = {
  first: [8, 16],        // s into the floor before the first one
  every: [15, 28],       // s between two
  dark: 1.6,             // s with nothing lit
  back: 1.1,             // s the light takes to hold again
  torch: 0.12,           // share of the head lamp left while it lasts
};
// Robots that were not on the floor: in the dark of a failure one is standing behind the player,
// switched on, its visor red. None on a floor with a boss, nor on floor 8 the first time, and none
// once the floor is cleared.
export const LURK = {
  count: (floor) => (floor < 2 ? 0 : floor < 6 ? 1 : 2),
  near: [3.2, 6],        // m from the player it stands
  hp: 0.6,               // share of the health of one of the floor's own
};

// Beto, from floor 8 up. He cannot be hurt and nobody goes for him: he is not an escort.
export const BETO = {
  speed: 5.2,            // m/s
  leash: 9,              // m: with the player this far he starts after them...
  follow: 4.5,           // ...and stops this close
  near: 3.2,             // m: this close to his cart...
  heal: 5,               // ...the player gains this much health a second
  refill: 3,             // ...and the tank fills this many times faster
  sackEvery: 9,          // s between two sacks of coffee
  sackRange: 13,         // m: he throws at robots this close to him
  sackTime: 0.8,         // s a sack flies
  sackRadius: 3.2,       // m: who it knocks over
  sackDamage: 45,
  stun: 2.5,             // s a robot stays down
  warnEvery: 3,          // s at least between two shouts
};

// What the speakers and the people say on a floor (game.js › say).
export const SAY = {
  line: 6.5,             // s a line stays on the screen
  shout: 1.8,            // s for a warning
  breath: 0.6,           // s after a line said aloud, before the next
  notice: 20,            // s into a floor the recorded voice speaks
};

// Each company after the first has a harder tower: for each company already bought,
// everybody there has this much more health and hits this much harder.
export const RANK = {
  hp: 0.35,
  damage: 0.25,
  max: 8,                // companies that count
};

// What the café brings to the fight.
export const CREW = {
  hpPerPerson: 1, hpMax: 40,        // health for each person hired, and the most they add
  tankPerBranch: 10, tankMax: 40,   // tank for each branch open
};

// Between two floors the player picks one of three of these. The same one can come again.
export const PERK = { offer: 3 };
export const PERKS = [
  { id: 'hp', name: 'A double shot', text: '+25 health', hp: 25 },
  { id: 'tank', name: 'A bigger tank', text: '+30 tank', tank: 30 },
  { id: 'cup', name: 'Heavier mugs', text: 'Mugs hit 25 % harder', cup: 0.25 },
  { id: 'jet', name: 'A finer nozzle', text: 'The jet hits 25 % harder', jet: 0.25 },
  { id: 'quick', name: 'Quick hands', text: 'Throw mugs 15 % more often', quick: 0.85 },
  { id: 'heal', name: 'Stronger espresso', text: 'An espresso heals 15 more', heal: 15 },
  { id: 'boots', name: 'Rubber boots', text: 'Toxic coffee burns 40 % less', boots: 0.6 },
];

// Some corporates who hit by hand pick up the nearest chair and throw it.
export const CHAIR = {
  from: 3,               // first floor with them
  share: 0.34,           // share of those who hit by hand
  seek: 10,              // m: how far they walk for a chair
  far: 3.5,              // m: with the player closer than this they just hit
  giveUp: 4,             // s walking to a chair before they forget it
  windup: 0.6,           // s with the chair over the head
  range: 12,             // m: they throw from this far or closer
  time: 0.85,            // s the chair flies to where the player stood
  damage: 12, damagePerFloor: 1, knock: 7,
  every: 6,              // s before the same corporate looks for another
};

// What stands on a floor and falls: chairs, plants, dispensers, monitors, papers.
export const PROP = {
  gravity: 12,           // m/s²
  sweep: 0.35,           // m: an arm reaches this far over a desk
  again: 0.3,            // s before the same thing is kicked again
  // m/s it flies off with, lowest and highest, by who walked into it
  kick: { suit: [2.5, 4.5], manager: [2.5, 4.5], guard: [5, 8], ceo: [8, 12], player: [1.5, 2.5] },
  sheets: 7,             // sheets a stack of papers bursts into
};

// How the floors look. Where there are two numbers they are floor 1 and floor 9.
export const MOOD = {
  exposure: 1.0,         // tone mapping, as in the kitchen (AgX)
  pixelRatio: 2,
  ambient: [0.5, 0.16],  // the light with no source
  reflections: [0.42, 0.16],
  fog: [0.014, 0.04],
  lamp: 60,              // cd of one ceiling panel still alive
  bounce: 0.8,           // how much of the lamps' light comes back off the floor (game.js › bake)
  relief: 1,             // depth of the weave, the grooves and the grain (game.js › relief)
  shadows: 0.66,         // how dark the lens leaves the darkest parts: the kitchen's is 0.56
  deadPanels: [0.15, 0.62],   // share of the ceiling panels that are dead
  flicker: [0.35, 0.8],       // share of the rows of panels that flicker
  torch: 24,             // cd of the lamp on the player's head
  lightning: [7, 18],    // s between two flashes, shortest and longest
  lightningPower: 5,
  eyesFrom: 6,           // first floor where the visors of the robots glow green: years of the company's coffee
  showcase: 1,           // floors kept clean for the visitors: above them, what the people left behind
  noises: [7, 16],       // s between two sounds of the empty building
  mess: 30,              // sheets already on the floor on floor 9
  fallen: 0.5,           // share of the chairs already down on floor 9
  slowFrame: 1 / 40,     // s: with frames slower than this on average the picture gets cheaper (game.js › setTier)
};

// An espresso left behind by a corporate: walking over it heals.
export const PICKUP = {
  chance: 0.35,
  heal: 25,
};
