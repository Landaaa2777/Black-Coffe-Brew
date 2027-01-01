// Checks the kitchen in headless Chrome and prints one line per test: steps or checks passed,
// console errors, frames per second. The target is a PC: 60 fps or more at 1600x900.
//   espresso, pourover, frenchpress, moka   the four counter methods, start to finish
//   physics      pick up, throw, break, set down, stack, the brewing kits
//   methods      the eleven island methods
//   breakage     all fifteen methods with a tool broken: it does not come back, the step refuses,
//                Restart mends it, the recipe finishes and no shard disappears
//   free         the menu with its controls, and the free mode
//   pouring      the player pours, with the right button: measured, centred, spilled, overfilled
//   vessels      each bottle over every glass, cup and pot: it fills, and runs from its own mouth
//   collisions   every loose thing dropped twice and thrown once: nothing sinks, all rest
//   colour       coffee looks like coffee, and water changes colour as coffee or milk mixes in
//   fire         the siphon's lamp in the wind and thrown lit, the torch: a black mark on everything,
//                then wood burns, glass breaks and paper burns away; water and a foam extinguisher
//   ice          the glass of the dispenser, its ice, and what runs over the rim of every vessel
//   walking      all fifteen methods on foot, with the keys alone; then what a player can do to
//                upset a recipe: leave half-way, take a piece away, Alt+Tab, a stool at their feet
//   cafe         the café loop: orders, shop, rig, station, save
//   cafe-methods the first four methods as orders, stations on the counter, time away
//   cafe-island  the eleven island methods with their rigs, the shelves, a new café
//   languages    the language switch
//   menu         the game's menu: with and without a saved game, its panels, the way in, every size
//   till         the cash register opens the shop, prices and pay by the coins, its drawer and coins,
//                the steam of a station, the save as a text out and in
//   extras       customers, the special of the day, rush hour, achievements, upgrades in the kitchen, the next company
//   upgrades     the upgrade tree: bought in order, what it gives, saved, on a narrow screen
//   tower        people, a branch and the takeover in the shop; the rival's tower: furniture, chairs, security, its CEO
//   opening      the first day by hand: the light board opens and shuts, every piece of the mess is cleared with E
//                before anybody comes in, the first order is taken with E, and the way round the island
//   dialogue     the 2D scenes: the opening and the rival's calls
//   voices       a scene said aloud: the letters with the voice, the next line by itself, the subtitles hidden
//   guests       difficult customers and the rival's infiltrators
//   locals       the cafés left behind stay open, and the map of the city
//   reputation   the reputation of the café and the five machines
//   sabotage     the rival's sabotage and the deliveries
//   world        the room beyond the kitchen: the people, the films, the mess to clear, the staff
//   day          the parts of the day, the till counted, the cup test, the blind tasting, the cheap beans, the options
//   arrival      the first hour of a new game: the drive down the street, the light board, the boards, the first order
//   night        the night shift: asked for at closing time, the lamps out, a short rail, twice the reputation, Inés at the bar;
//                and the talks of the regulars: Rosa behind the bar, by the share of the market, and Ofelia with her lot
//   upstairs     the floor upstairs: the tables and parasols on the deck, a customer who goes up, is served and leaves, the floor shut
//   file, films, summons, back, regulars, fixes, direct, shore, tower-truth   the scenes of the story, each as its file says
//   tower-story  the tower's story: robots, announcements, the manager
//   coast        the beach, the boats, the cliff and its road, on a page of their own (coast.html)
//   dirt         the room dirtied by the hours: cleaned by hand, offered at closing, complained about the next day
// The first five are timed, so they run one after the other with nothing else going on. The
// rest run on a hand-driven clock, report no frame rate, and run side by side, four at a
// time: all of them at once are a dozen kitchens, and on a busy graphics card some never finish loading.
// Needs the dev server on port 5180 (npm run dev -- --port 5180, or the "verde-roast-5180"
// launch config) and Chrome. Usage, from the project folder:
//   node tools/kitchen-tests/run-all.mjs [width height [test ...]]   (all of them by default)
// Screenshots go to tools/kitchen-tests/out/<test>/. Exit code 1 if any test fails.
// Set CHROME_PATH if Chrome is not in the default Windows location.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [w = '1600', h = '900', ...only] = process.argv.slice(2);
const chosen = (tests) => Object.entries(tests).filter(([name]) => !only.length || only.includes(name));
const env = { ...process.env, CHROME_PATH: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' };
const timed = { espresso: 4, pourover: 5, frenchpress: 6, moka: 8, physics: 7 };
const untimed = { methods: 11, breakage: 15, free: 9, pouring: 13, vessels: 14, collisions: 342, colour: 7, fire: 16, ice: 15, walking: 38,
  cafe: 17, 'cafe-methods': 22, 'cafe-island': 20, languages: 17, tower: 61, till: 15, upgrades: 15, extras: 23,
  dialogue: 33, guests: 19, locals: 15, reputation: 14, sabotage: 20, 'tower-story': 33, world: 18,
  // null: the test counts its own checks, and all of them have to pass.
  day: null, file: null, films: null, summons: null, regulars: null, fixes: null, direct: null, shore: null, back: null, 'tower-truth': null, menu: null, arrival: null, opening: null, upstairs: null, coast: null, dirt: null, night: null, voices: null };
const checks = new Set(['physics', ...Object.keys(untimed)]);   // report { end: { ok, passed } } instead of recipe steps
let failed = 0;

const run = (name) => new Promise((done) => {
  const t0 = Date.now();
  const out = join(here, 'out', name);
  mkdirSync(out, { recursive: true });
  const child = spawn(process.execPath, [join(here, `${name}.mjs`), out, w, h], { env, timeout: 600_000 });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  child.on('error', (e) => { stderr += e.message; });
  child.on('close', () => done({ stdout, stderr, secs: Math.round((Date.now() - t0) / 1000) }));
});

function report(name, total, r) {
  let res = null;
  try { res = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { /* reported below */ }
  if (!res) {
    failed++;
    console.log(`${name.padEnd(12)} FAILED to run: ${(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ')}`);
    return;
  }
  const steps = checks.has(name) ? res.end?.passed ?? 0 : (res.end?.steps || '').split(',').filter((s) => s === 'is-done').length;
  const ok = (checks.has(name) ? res.end?.ok : res.end?.done) && res.end?.carry !== false && (total === null ? res.end?.passed === res.end?.total : steps === total) && res.errors.length === 0;
  if (!ok) failed++;
  console.log(`${name.padEnd(12)} ${ok ? 'OK    ' : 'FAILED'} steps ${steps}/${total ?? res.end?.total}  errors ${res.errors.length}  fps ${res.fps ?? '-'}  ${r.secs} s`);
  for (const e of res.errors.slice(0, 5)) console.log(`   ${e}`);
  if (checks.has(name) && !ok) for (const l of res.log || []) console.log(`   ${l}`);
  if (res.end?.carry === false) for (const l of res.carry || []) console.log(`   ${l}`);
}

for (const [name, total] of chosen(timed)) report(name, total, await run(name));
// The longest first, so the short ones fit around them.
const LONGEST = ['breakage', 'walking', 'vessels', 'collisions', 'methods', 'pouring', 'fire', 'ice', 'colour', 'cafe-island', 'cafe-methods', 'cafe', 'free', 'languages', 'tower'];
const queue = chosen(untimed).map(([name]) => name).sort((a, c) => LONGEST.indexOf(a) - LONGEST.indexOf(c)), results = {};
// Four kitchens at once and no more; these two open a pair of them each.
const PAIRS = ['walking', 'fire'];
let room = 4;
await new Promise((done) => {
  const fill = () => {
    if (!queue.length && room === 4) { done(); return; }
    for (let i = 0; i < queue.length;) {
      const name = queue[i], needs = PAIRS.includes(name) ? 2 : 1;
      if (needs > room) { i++; continue; }
      queue.splice(i, 1); room -= needs;
      run(name).then((r) => { results[name] = r; room += needs; fill(); });
    }
  };
  fill();
});
for (const [name, total] of chosen(untimed)) report(name, total, results[name]);
process.exit(failed ? 1 : 0);
