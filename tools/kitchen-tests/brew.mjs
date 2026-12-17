// Brews the recipe on the card the way a player does: face what the step wants, click once,
// wait until the step has run by itself. Shared by the kitchen tests.
// `shots` are photos taken on the way: [index of the action (kitchenDebug.state().action),
// ms after it starts, function]. Returns the seconds each step took and a log.
export async function brew(p, shots = []) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const state = () => p.evaluate(() => document.querySelector('[data-kitchen]').kitchenDebug.state());
  const over = () => p.evaluate(() => !document.querySelector('[data-kitchen-again]').hidden);
  const left = [...shots], seconds = [], log = [];
  for (let n = 0; n < 12 && !await over(); n++) {
    const before = await state();
    const hit = await p.evaluate(() => { const d = document.querySelector('[data-kitchen]').kitchenDebug, on = d.focus(); d.use(); return on; });
    const t0 = Date.now();
    let action = -1, since = 0;
    for (;;) {
      const s = await state();
      if (s.action !== action) { action = s.action; since = Date.now(); }
      if (left.length && left[0][0] === action && Date.now() - since >= left[0][1]) await left.shift()[2]();
      if (!s.busy || Date.now() - t0 > 90000) break;
      await wait(60);
    }
    const after = await state();
    seconds.push((Date.now() - t0) / 1000);
    log.push(`${before.want} -> ${hit}: step ${before.step} to ${after.step}, ${seconds.at(-1).toFixed(1)} s`);
    if (after.step !== before.step + 1) { log.push('one click did not finish the step'); break; }
    await wait(250);
  }
  return { seconds, log };
}
