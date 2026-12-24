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
//                then wood burns, glass breaks and paper burns away; water puts it out
//   ice          the glass of the dispenser, its ice, and what runs over the rim of every vessel
//   walking      all fifteen methods on foot, with the keys alone; then what a player can do to
//                upset a recipe: leave half-way, take a piece away, Alt+Tab, a stool at their feet
//   cafe         the café loop: orders, shop, rig, station, save
//   cafe-methods the first four methods as orders, stations on the counter, time away
//   cafe-island  the eleven island methods with their rigs, the shelves, a new café
//   languages    the language switch
//   till         the cash register opens the shop, prices and pay by the coins, its drawer and coins,
//                the steam of a station, the save as a text out and in
//   extras       customers, the special of the day, rush hour, achievements, upgrades in the kitchen, the next company
//   upgrades     the upgrade tree: bought in order, what it gives, saved, on a narrow screen
//   tower        people, a branch and the takeover in the shop; the rival's tower: furniture, chairs, security, its CEO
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
const timed = { espresso: 5, pourover: 8, frenchpress: 9, moka: 11, physics: 7 };
<<<<<<< HEAD
const untimed = { methods: 11, breakage: 15, free: 9, pouring: 12, vessels: 14, collisions: 336, colour: 7, fire: 12, walking: 38,
  cafe: 14, 'cafe-methods': 22, 'cafe-island': 20, languages: 15, tower: 60, till: 15, upgrades: 15, extras: 21 };
const checks = new Set(['physics', 'methods', 'breakage', 'free', 'pouring', 'vessels', 'collisions', 'colour', 'fire', 'walking', 'cafe', 'cafe-methods', 'cafe-island', 'languages', 'tower', 'till', 'upgrades', 'extras']);   // report { end: { ok, passed } } instead of recipe steps
=======
const untimed = { methods: 11, breakage: 15, free: 9, pouring: 13, vessels: 14, collisions: 339, colour: 7, fire: 14, ice: 15, walking: 38,
  cafe: 14, 'cafe-methods': 22, 'cafe-island': 20, languages: 15, tower: 46 };
const checks = new Set(['physics', 'methods', 'breakage', 'free', 'pouring', 'vessels', 'collisions', 'colour', 'fire', 'ice', 'walking', 'cafe', 'cafe-methods', 'cafe-island', 'languages', 'tower']);   // report { end: { ok, passed } } instead of recipe steps
>>>>>>> 8dfb4f115e5547dd8c7d4984fd837e077f49c03f
let failed = 0;

const run = (name) => new Promise((done) => {
  const t0 = Date.now();
  const out = join(here, 'out', name);
  mkdirSync(out, { recursive: true });
  const child = spawn(process.execPath, [join(here, `${name}.mjs`), out, w, h], { env, timeout: 400_000 });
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
  const ok = (checks.has(name) ? res.end?.ok : res.end?.done) && res.end?.carry !== false && steps === total && res.errors.length === 0;
  if (!ok) failed++;
  console.log(`${name.padEnd(12)} ${ok ? 'OK    ' : 'FAILED'} steps ${steps}/${total}  errors ${res.errors.length}  fps ${res.fps ?? '-'}  ${r.secs} s`);
  for (const e of res.errors.slice(0, 5)) console.log(`   ${e}`);
  if (checks.has(name) && !ok) for (const l of res.log || []) console.log(`   ${l}`);
  if (res.end?.carry === false) for (const l of res.carry || []) console.log(`   ${l}`);
}

for (const [name, total] of chosen(timed)) report(name, total, await run(name));
// The longest first, so the short ones fit around them.
const LONGEST = ['breakage', 'walking', 'vessels', 'collisions', 'methods', 'pouring', 'fire', 'ice', 'colour', 'cafe-island', 'cafe-methods', 'cafe', 'free', 'languages', 'tower'];
const queue = chosen(untimed).map(([name]) => name).sort((a, c) => LONGEST.indexOf(a) - LONGEST.indexOf(c)), results = {};
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const name = queue.shift(); results[name] = await run(name); } }));
for (const [name, total] of chosen(untimed)) report(name, total, results[name]);
process.exit(failed ? 1 : 0);
