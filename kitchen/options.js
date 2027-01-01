/* ==========================================================================
   BLACK COFFEE BREW · OPTIONS
   What the player sets once for the kitchen and the tower: the volume, the music, the
   voices and whether what they say is also written,
   how fast the view turns, and who they are when the game shows them. Kept in this browser, apart from the save.
   `optionsCard` is the card that shows them, on either page.
   ========================================================================== */
const KEY = 'black-coffee-brew.options';
// Each one a percentage: [lowest, highest, at the start, step]. `volume` at 100 is as the sounds were recorded.
export const RANGES = { volume: [0, 100, 100, 5], music: [0, 100, 60, 5], voice: [0, 100, 100, 5], look: [30, 250, 100, 10] };

// Who plays, where a film or a look down shows them (idle/people.js › OWNERS). The first is who it
// is until the player says.
export const WHO = ['woman', 'man'];

const clean = (raw) => ({
  ...Object.fromEntries(Object.entries(RANGES).map(([k, [lo, hi, start]]) => {
    const n = raw?.[k];
    return [k, typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : start];
  })),
  who: WHO.includes(raw?.who) ? raw.who : WHO[0],
  subs: raw?.subs !== false,
});
let now = clean(null);
try { now = clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { /* private mode, or not ours */ }
const heard = new Set();

// The share of an option: 1 is 100 %.
export const option = (name) => now[name] / 100;
export const onOption = (fn) => { heard.add(fn); };
export const who = () => now.who;
// Whether a line said aloud is also written. One that has no recording always is.
export const subtitles = () => now.subs;
export function setOption(name, value) {
  if (!(name in now)) return;
  if (name === 'who' && !WHO.includes(value)) return;
  now = clean({ ...now, [name]: name in RANGES ? Number(value) : value });
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* it lasts until the page closes */ }
  heard.forEach((fn) => fn(name));
}
// The two buttons of who plays, for the card here and for the menu (menu.js).
export const whoRow = (t) => `<div class="options__row options__who" role="group" aria-label="${t('Who runs the café')}"><span>${t('Who runs the café')}</span><span class="options__pick">${WHO.map((w) => `<button type="button" data-who="${w}" aria-pressed="${now.who === w}">${t(w === 'woman' ? 'A woman' : 'A man')}</button>`).join('')}</span></div>`;

// ...and the two of the subtitles.
export const subsRow = (t) => `<div class="options__row options__who" role="group" aria-label="${t('Subtitles')}"><span>${t('Subtitles')}</span><span class="options__pick">${[true, false].map((on) => `<button type="button" data-subs="${on ? 'on' : 'off'}" aria-pressed="${now.subs === on}">${t(on ? 'Shown' : 'Hidden')}</button>`).join('')}</span></div>`;
// A click on either row, in the card or anywhere in the menu. Returns whether it was one.
export function pickRow(card, target) {
  const b = target.closest('[data-who], [data-subs]');
  if (!b) return false;
  const row = b.dataset.who ? 'who' : 'subs';
  setOption(row, row === 'who' ? b.dataset.who : b.dataset.subs === 'on');
  for (const other of card.querySelectorAll(`[data-${row}]`)) other.setAttribute('aria-pressed', String(other.dataset[row] === b.dataset[row]));
  return true;
}

// The card. `free` lets the mouse go as it opens; `closed` runs when it closes.
export function optionsCard(host, t, { free, closed } = {}) {
  const card = document.createElement('section');
  card.className = 'options';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  host.append(card);
  const names = () => ({ volume: t('Volume'), music: t('Music'), voice: t('Voices'), look: t('Speed of the view') });
  function draw() {
    card.setAttribute('aria-label', t('Options'));
    card.innerHTML = `<h2 class="options__title">${t('Options')}</h2>${Object.entries(names()).map(([k, name]) => {
      const [lo, hi, , step] = RANGES[k];
      return `<label class="options__row"><span>${name}</span><input type="range" data-option="${k}" min="${lo}" max="${hi}" step="${step}" value="${now[k]}"><output>${now[k]} %</output></label>`;
    }).join('')}${subsRow(t)}${whoRow(t)}<button class="options__close" type="button" data-options-close>${t('Close · O')}</button>`;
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
  card.addEventListener('click', (e) => {
    if (pickRow(card, e.target)) return;
    if (e.target.closest('[data-options-close]')) open(false);
  });
  // Taking the mouse back is going on with the game.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) card.hidden = true; });
  document.addEventListener('keydown', (e) => {
    if (card.hidden) return;
    if (e.code === 'Escape' || e.code === 'KeyO') { e.preventDefault(); e.stopPropagation(); open(false); }
  }, true);
  return { open, shown: () => !card.hidden, relabel: () => { if (!card.hidden) draw(); } };
}
