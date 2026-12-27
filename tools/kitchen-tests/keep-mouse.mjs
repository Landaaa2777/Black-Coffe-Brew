// Headless Chrome on Windows still takes the real cursor when a page asks for pointer
// lock: the game asks for it when a recipe starts, and the person's mouse jumps to a
// corner of the screen while the tests run. This stands in for the lock inside the page
// (pointerLockElement, the change event, exitPointerLock), so the game behaves as if
// locked and the system mouse is never touched.
export async function keepMouse(page) {
  await page.evaluateOnNewDocument(() => {
    // No scene starts by itself (cafe.js › SCENES_OFF): a test that wants them plays them by hand,
    // or takes this away. No storage on the blank page: nothing to do there.
    try { localStorage.setItem('black-coffee-brew.scenes', 'off'); } catch { /* about:blank */ }
    let locked = null;
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => locked });
    const announce = () => document.dispatchEvent(new Event('pointerlockchange'));
    Element.prototype.requestPointerLock = function () {
      locked = this; queueMicrotask(announce);
      return Promise.resolve();
    };
    Document.prototype.exitPointerLock = function () {
      if (!locked) return;
      locked = null; queueMicrotask(announce);
    };
    // Full screen would also act on the real window: keep it inside the page as well.
    Element.prototype.requestFullscreen = function () { return Promise.resolve(); };
  });
}
