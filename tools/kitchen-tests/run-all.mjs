// Plays the four counter methods of kitchen.html from start to finish in headless Chrome,
// then the physics check (pick up, throw, break, set down; physics.mjs) and the eleven
// island methods (methods.mjs, on a hand-driven clock, so no frame rate) and the café loop
// (cafe.mjs: orders, shop, rig, station, save; cafe-methods.mjs: the first four methods,
// stations on the counter, time away; cafe-island.mjs: the eleven island methods with
// their rigs, the shelves, a new café) and the language switch (languages.mjs), and prints one
// line each: steps or checks passed, console errors, frames per second.
// Needs the dev server on port 5180 (npm run dev -- --port 5180, or the "verde-roast-5180"
// launch config) and Chrome. Usage, from the project folder:
//   node tools/kitchen-tests/run-all.mjs [width height]
// Screenshots go to tools/kitchen-tests/out/<method>/. Exit code 1 if any method fails.
// Set CHROME_PATH if Chrome is not in the default Windows location.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [w = '1600', h = '900'] = process.argv.slice(2);
const env = { ...process.env, CHROME_PATH: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' };
const methods = { espresso: 3, pourover: 4, frenchpress: 4, moka: 4, physics: 6, methods: 11, cafe: 14, 'cafe-methods': 22, 'cafe-island': 20, languages: 15 };
const checks = new Set(['physics', 'methods', 'cafe', 'cafe-methods', 'cafe-island', 'languages']);   // report { end: { ok, passed } } instead of recipe steps
let failed = 0;

for (const [name, total] of Object.entries(methods)) {
  const out = join(here, 'out', name);
  mkdirSync(out, { recursive: true });
  const r = spawnSync(process.execPath, [join(here, `${name}.mjs`), out, w, h], { env, encoding: 'utf8', timeout: 400_000 });
  let res = null;
  try { res = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { /* reported below */ }
  if (!res) {
    failed++;
    console.log(`${name.padEnd(12)} FAILED to run: ${(r.stderr || r.stdout || r.error?.message || '').trim().split('\n').slice(-3).join(' | ')}`);
    continue;
  }
  const steps = checks.has(name) ? res.end?.passed ?? 0 : (res.end?.steps || '').split(',').filter((s) => s === 'is-done').length;
  const ok = (checks.has(name) ? res.end?.ok : res.end?.done) && res.end?.carry !== false && steps === total && res.errors.length === 0;
  if (!ok) failed++;
  console.log(`${name.padEnd(12)} ${ok ? 'OK    ' : 'FAILED'} steps ${steps}/${total}  errors ${res.errors.length}  fps ${res.fps ?? '-'}`);
  for (const e of res.errors.slice(0, 5)) console.log(`   ${e}`);
  if (checks.has(name) && !ok) for (const l of res.log || []) console.log(`   ${l}`);
  if (res.end?.carry === false) for (const l of res.carry || []) console.log(`   ${l}`);
}
process.exit(failed ? 1 : 0);
