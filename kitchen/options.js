/* ==========================================================================
   BLACK COFFEE BREW · OPTIONS
   What the player sets once for the kitchen and the tower: the volume, the music
   and how fast the view turns. Kept in this browser, apart from the save.
   `optionsCard` is the card that shows them, on either page.
   ========================================================================== */
const KEY = 'black-coffee-brew.options';
// Each one a percentage: [lowest, highest, at the start, step]. `volume` at 100 is as the sounds were recorded.
export const RANGES = { volume: [0, 100, 100, 5], music: [0, 100, 60, 5], look: [30, 250, 100, 10] };

const clean = (raw) => Object.fromEntries(Object.entries(RANGES).map(([k, [lo, hi, start]]) => {
  const n = raw?.[k];
  return [k, typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : start];
}));
let now = clean(null);
try { now = clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { /* private mode, or not ours */ }
const heard = new Set();

// The share of an option: 1 is 100 %.
export const option = (name) => now[name] / 100;
export const onOption = (fn) => { heard.add(fn); };
export function setOption(name, value) {
  if (!(name in RANGES)) return;
  now = clean({ ...now, [name]: Number(value) });
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* it lasts until the page closes */ }
  heard.forEach((fn) => fn(name));
}

// The card. `free` lets the mouse go as it opens; `closed` runs when it closes.
export function optionsCard(host, t, { free, closed } = {}) {
  const card = document.createElement('section');
  card.className = 'options';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  host.append(card);
  const names = () => ({ volume: t('Volume'), music: t('Music'), look: t('Speed of the view') });
  function draw() {
    card.setAttribute('aria-label', t('Options'));
    card.innerHTML = `<h2 class="options__title">${t('Options')}</h2>${Object.entries(names()).map(([k, name]) => {
      const [lo, hi, , step] = RANGES[k];
      return `<label class="options__row"><span>${name}</span><input type="range" data-option="${k}" min="${lo}" max="${hi}" step="${step}" value="${now[k]}"><output>${now[k]} %</output></label>`;
    }).join('')}<button class="options__close" type="button" data-options-close>${t('Close · O')}</button>`;
  }
  function open(on = card.hidden) {
    if (card.hidden === !on) return;
    if (on) { draw(); free?.(); }
    card.hidden = !on;
    if (on) card.querySelector('input').focus(); else closed?.();
  }
  card.addEventListener('input', (e) => {
    const el = e.target.closest('[data-option]');
    if (!el) return;
    setOption(el.dataset.option, el.value);
    el.nextElementSibling.textContent = `${now[el.dataset.option]} %`;
  });
  card.addEventListener('click', (e) => { if (e.target.closest('[data-options-close]')) open(false); });
  // Taking the mouse back is going on with the game.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) card.hidden = true; });
  document.addEventListener('keydown', (e) => {
    if (card.hidden) return;
    if (e.code === 'Escape' || e.code === 'KeyO') { e.preventDefault(); e.stopPropagation(); open(false); }
  }, true);
  return { open, shown: () => !card.hidden, relabel: () => { if (!card.hidden) draw(); } };
}
