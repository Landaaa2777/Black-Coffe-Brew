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

// The corporates of floors 1 to 9. Some hit with the briefcase hand, some throw toxic mugs.
export const SUIT = {
  count: (floor) => 2 + floor,
  hp: 50, hpPerFloor: 10,
  speed: 2.3, speedPerFloor: 0.12,
  radius: 0.38, height: 1.8,
  reach: 1.35,           // m: a hit lands within this
  hit: 8, hitPerFloor: 1, hitEvery: 1.1,
  rangedFrom: 2,         // first floor with throwers
  rangedShare: 0.4,      // share of the floor that throws
  keep: [6, 10],         // m: a thrower stays this far
  throwEvery: 2.4,       // s
  throwDamage: 7, throwPerFloor: 1,
  throwTime: 0.9,        // s a toxic mug takes to land where the player stood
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
  phase2: 0.5,           // share of his health where the second half starts
  rage: 1.2,             // speed multiplier in the second half
  guards: 2,             // corporates he calls in at that moment
  volley: 3, volleyDamage: 14,
};

// Security, from floor 5 up: wide, slow to stop, and they shoulder-charge. They take
// the place of that many corporates, and the CEO calls two of them.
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
  kick: { suit: [2.5, 4.5], guard: [5, 8], ceo: [8, 12], player: [1.5, 2.5] },
  sheets: 7,             // sheets a stack of papers bursts into
};

// How the floors look. Where there are two numbers they are floor 1 and floor 9.
export const MOOD = {
  exposure: 1.0,         // tone mapping, as in the kitchen (AgX)
  pixelRatio: 1.5,
  ambient: [0.9, 0.3],   // the light with no source
  reflections: [0.3, 0.12],
  fog: [0.022, 0.05],
  lamp: 30,              // cd of one ceiling panel still alive
  deadPanels: [0.1, 0.7],     // share of the ceiling panels that are dead
  flicker: [0.15, 0.55],      // share of the rows of panels that flicker
  torch: 15,             // cd of the lamp on the player's head
  lightning: [7, 18],    // s between two flashes, shortest and longest
  lightningPower: 5,
  eyesFrom: 6,           // first floor where the glasses of the corporates glow
  mess: 30,              // sheets already on the floor on floor 9
  fallen: 0.5,           // share of the chairs already down on floor 9
  slowFrame: 1 / 40,     // s: with frames slower than this on average the picture gets cheaper (game.js › setTier)
};

// An espresso left behind by a corporate: walking over it heals.
export const PICKUP = {
  chance: 0.35,
  heal: 25,
};
