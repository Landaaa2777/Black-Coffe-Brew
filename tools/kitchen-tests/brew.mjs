// Brews the recipe on the card the way a player does, in real time: face what the step
// wants and click, set the grind on the dial, and pour by hand where the step pours.
// Shared by the café tests. Returns the seconds each step took and a log.
import { installPour } from './hand-pour.mjs';

export async function brew(p) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const state = () => p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
  const over = () => p.evaluate(() => !document.querySelector('[data-kitchen-again]').hidden);
  await installPour(p);
  const seconds = [], log = [];
  for (let n = 0; n < 40 && !await over(); n++) {
    const before = await state(), t0 = Date.now();
    let what;
    if (before.pour && before.holding === before.pour.source) {
      what = `poured ${await p.evaluate(() => pourNow())} of ${before.pour.goal}`;
    } else if (before.id === 'dial') {
      await p.evaluate((n) => { const sel = document.querySelector('.kitchen__dial select'); sel.value = n; sel.dispatchEvent(new Event('change')); }, before.grade);
      what = `grind ${before.grade}`;
    } else {
      what = await p.evaluate(() => { const d = document.querySelector('[data-kitchen]').kitchenDebug, on = d.focus(); d.use(); return on; });
    }
    // Wait for the step to move on, or for what is in hand to change.
    let after = before;
    for (;;) {
      await wait(80);
      after = await state();
      if (!after.busy && (after.step !== before.step || after.holding !== before.holding)) break;
      if (Date.now() - t0 > 90000) break;
    }
    seconds.push((Date.now() - t0) / 1000);
    log.push(`${before.want} -> ${what}: step ${before.step} to ${after.step}, ${seconds.at(-1).toFixed(1)} s`);
    if (after.step === before.step && after.holding === before.holding) { log.push('no progress'); break; }
  }
  return { seconds, log };
}
