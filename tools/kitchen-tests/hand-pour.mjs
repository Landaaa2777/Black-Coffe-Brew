// Pours the way a player does: with the step's vessel in hand, look at the one it goes into,
// hold the right button until the recipe's amount has landed, let go. Nothing in the kitchen
// pours on its own, so every test that brews needs this.
//   await installPour(page);                       once the kitchen is loaded
//   await page.evaluate(() => pourNow(tick))       inside the page; tick() is one frame
// Returns the millilitres that landed. `share` is how much of the goal to wait for.
export const installPour = (p) => p.evaluate(() => {
  window.frame = () => new Promise((r) => requestAnimationFrame(r));
  window.pourNow = async (tick = frame, share = .975) => {
    const d = document.querySelector('[data-kitchen]').kitchenDebug, first = d.state(), { target, goal } = first.pour;
    const open = () => d.state().step === first.step && !d.state().busy;
    d.focus(); d.tilt(true);
    for (let i = 0; i < 6000 && open() && d.state().pour.got < goal * share; i++) await tick();
    d.tilt(false);
    for (let i = 0; i < 600 && open() && (d.state().pour.blend > 0 || i < 3); i++) await tick();
    return Math.round(d.pouring().got(target));
  };
});
