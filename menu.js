/* ==========================================================================
   BLACK COFFEE BREW · THE GAME'S MENU (index.html)
   Reads the saved game (kitchen/idle/save.js keeps it in this browser) and says
   where the player is: the Play buttons become Continue, each level is done,
   the one in hand or locked, and the four numbers are theirs.
   A plain script, loaded before main.js so the numbers are there when it counts them up.
   ========================================================================== */
(() => {
  'use strict';
  const KEY = 'black-coffee-brew.cafe';
  const t = window.I18N?.t ?? ((text) => text);
  const $$ = (q) => [...document.querySelectorAll(q)];
  const LEVELS = ['The closed café', 'The old crew', 'Three cafés', 'The call from the tower', 'The file', 'The tower'];

  function read() {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && typeof s === 'object' ? s : null; } catch { return null; }
  }
  // How many levels are behind the player: 0 to 6.
  function levelOf(s) {
    if (!s) return 0;
    const scenes = s.scenes ?? {}, cafes = (s.locals?.length ?? 0) + 1, seen = (id) => id in scenes;
    const tidied = Object.keys(scenes).filter((id) => id.startsWith('tidy:')).length;
    const done = [
      tidied >= 7 || cafes >= 2 || (s.rival?.level ?? 0) > 0,
      seen('rosa:back') || cafes >= 3,
      cafes >= 8 || seen('summons'),
      seen('summons') && scenes.summons >= 1,
      seen('scandal'),
      (s.rival?.level ?? 0) > 0,
    ];
    let at = 0;
    done.forEach((ok, n) => { if (ok) at = n + 1; });
    return at;
  }
  const short = (n) => {
    const units = ['', 'K', 'M', 'B', 'T'];
    let u = 0;
    while (n >= 1000 && u < units.length - 1) { n /= 1000; u += 1; }
    return { n: u ? Math.round(n * 10) / 10 : Math.floor(n), unit: units[u], decimals: u && n < 100 ? 1 : 0 };
  };

  let save = read();
  function draw() {
    const at = levelOf(save), now = Math.min(at, LEVELS.length - 1);
    for (const el of $$('[data-play-label]')) el.textContent = t(save ? 'Continue' : 'Play');
    const saved = document.querySelector('[data-menu-saved]');
    if (saved) { saved.hidden = !save; saved.textContent = save ? t('Level {n} of 6: {name}', { n: now + 1, name: t(LEVELS[now]) }) : ''; }
    const where = document.querySelector('[data-menu-where]');
    if (where) where.textContent = save ? t('You are on level {n}: {name}.', { n: now + 1, name: t(LEVELS[now]) }) : t('No game saved yet on this device.');
    const stateOf = (n) => (n < at ? 'done' : n === now ? 'now' : 'locked');
    for (const tab of $$('[data-level]')) tab.dataset.state = stateOf(Number(tab.dataset.level));
    for (const panel of $$('[data-level-panel]')) {
      const el = panel.querySelector('[data-level-state]'), state = stateOf(Number(panel.dataset.levelPanel));
      el.dataset.state = state;
      el.textContent = t(state === 'done' ? 'Done' : state === 'now' ? 'You are here' : 'Locked');
    }
    const coins = short(save?.lifetime ?? 0);
    const stats = { level: now + 1, cafes: (save?.locals?.length ?? 0) + 1, served: Math.floor(save?.served ?? 0), coins: coins.n };
    for (const el of $$('[data-stat]')) {
      const k = el.dataset.stat;
      if (k === 'unit') { el.textContent = coins.unit ? `\u00a0${coins.unit}` : ''; continue; }
      el.dataset.count = stats[k];
      el.dataset.decimals = k === 'coins' ? coins.decimals : 0;
      el.textContent = stats[k];
    }
    const again = document.querySelector('[data-menu-erase]');
    if (again) again.hidden = !save;
  }
  draw();
  window.I18N?.onChange?.(draw);

  // The level in hand is the one open when the page loads.
  const mine = document.querySelector('[data-level][data-state="now"]');
  if (mine && mine.getAttribute('aria-selected') !== 'true') addEventListener('load', () => mine.click(), { once: true });

  // Start over: the saved game goes, after a yes.
  document.querySelector('[data-menu-erase]')?.addEventListener('click', () => {
    if (!confirm(t('Erase the saved game and start from the closed café?'))) return;
    try { localStorage.setItem(KEY, 'null'); } catch { /* private mode */ }
    save = null;
    draw();
  });
})();
