/* ==========================================================================
   BLACK COFFEE BREW · THE GAME'S MENU (index.html)
   Reads the saved game (kitchen/idle/save.js keeps it in this browser) and says
   where the player is: Play becomes Continue, each level is done, in hand or
   locked, and the numbers below are theirs. Each option puts its word and its
   object on the stage; going in falls into the cup and opens the game.
   ========================================================================== */
import { RANGES, option, setOption, whoRow } from './kitchen/options.js';

const KEY = 'black-coffee-brew.cafe';
const t = window.I18N?.t ?? ((text) => text);
const $ = (q) => document.querySelector(q);
const $$ = (q) => [...document.querySelectorAll(q)];
const menu = $('[data-menu]');
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---- The saved game ------------------------------------------------------ */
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
  const shown = u ? Math.round(n * 10) / 10 : Math.floor(n);
  return `${shown.toLocaleString(window.I18N?.locale)}${units[u] ? `\u00a0${units[u]}` : ''}`;
};

let save = read();
function draw() {
  const at = levelOf(save), now = Math.min(at, 5), day = save?.shift?.day ?? 1;
  $('[data-play-label]').textContent = t(save ? 'Continue' : 'Play');
  $('[data-menu-lede]').textContent = save
    ? t('Day {n}. The water is hot and someone is already waiting.', { n: day })
    : t('Grind, pour and serve in first person. 15 real brewing methods and a café that grows with you.');
  $('[data-new-row]').hidden = !save;
  $('[data-menu-stats]').hidden = !save;
  // What is still to come keeps its name to itself: the menu must not tell the story.
  for (const el of $$('[data-level]')) {
    const n = Number(el.dataset.level), state = n < at ? 'done' : n === now ? 'now' : 'locked';
    el.dataset.state = state;
    el.querySelector('summary').tabIndex = state === 'locked' ? -1 : 0;
    el.querySelector('[data-level-state]').textContent = t(state === 'done' ? 'Done' : state === 'now' ? 'You are here' : 'Locked');
  }
  const stats = { day, level: now + 1, cafes: (save?.locals?.length ?? 0) + 1, served: short(save?.served ?? 0), coins: short(save?.lifetime ?? 0) };
  for (const el of $$('[data-stat]')) el.textContent = stats[el.dataset.stat];
  setWord();
  drawOptions();
}

/* ---- The options: the same three the game keeps ---------------------------- */
function drawOptions() {
  const names = { volume: t('Volume'), music: t('Music'), look: t('Speed of the view') };
  $('[data-menu-options]').innerHTML = Object.entries(names).map(([k, name]) => {
    const [lo, hi, , step] = RANGES[k], v = Math.round(option(k) * 100);
    return `<label class="opt"><span>${name}</span><input type="range" data-option="${k}" min="${lo}" max="${hi}" step="${step}" value="${v}"><output>${v} %</output></label>`;
  }).join('') + whoRow(t);
  // Who plays is asked again where a game starts: with no game yet, and on starting over.
  for (const el of $$('[data-menu-who]')) el.innerHTML = whoRow(t);
}
$('[data-menu-options]').addEventListener('input', (e) => {
  if (!e.target.dataset.option) return;
  setOption(e.target.dataset.option, e.target.value);
  e.target.nextElementSibling.textContent = `${e.target.value} %`;
});

/* ---- The stage: a flip-book for each option --------------------------------- */
// The frames of a folder of images/seq to run through, first to last, and how big the object
// stands: its height over the stage's, and where its middle is.
const SCENES = {
  play:    { word: 'Open',  seq: 'grind', from: 1,  to: 79,  size: 0.92, x: 0.5, y: 0.48 },     // the hopper fills
  new:     { word: 'Zero',  seq: 'grind', from: 79, to: 1,   size: 0.92, x: 0.5, y: 0.48 },     // and empties
  levels:  { word: 'Serve', seq: 'sip',   from: 1,  to: 46,  size: 0.86, x: 0.5, y: 0.5 },
  how:     { word: 'Brew',  seq: 'pour',  from: 1,  to: 120, size: 0.84, x: 0.5, y: 0.5 },
  options: { word: 'Tune',  seq: 'grind', from: 79, to: 110, size: 0.92, x: 0.5, y: 0.48 },     // the grinder opens, to be set
};
const FPS = 30;
let scene = 'play';
const frames = new Map();             // 'grind/0079' → its picture, once asked for
const file = (seq, n) => `${seq}/${String(n).padStart(4, '0')}`;
function frame(seq, n) {
  const name = file(seq, n);
  if (!frames.has(name)) { const img = new Image(); img.decoding = 'async'; img.src = `images/seq/${name}.webp`; frames.set(name, img); }
  return frames.get(name);
}
const ready = (img) => img.complete && img.naturalWidth > 0;
const steps = ({ from, to }) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + Math.sign(to - from) * i);

const canvas = $('[data-menu-canvas]'), ctx = canvas.getContext('2d');
let shown = null;                     // the picture on the canvas and how it is placed
function fitCanvas(c) {
  const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * ratio), h = Math.round(c.clientHeight * ratio);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
}
function paint(img, at) {
  fitCanvas(canvas);
  // As tall as asked, unless it would be wider than the stage.
  const k = Math.min(canvas.height * at.size / img.naturalHeight, canvas.width * (img.naturalWidth > img.naturalHeight ? 1.12 : 0.95) / img.naturalWidth);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, canvas.width * at.x - w / 2, canvas.height * at.y - h / 2, w, h);
  shown = { img, at };
  $('[data-menu-still]').hidden = true;
}
// The word in the player's language, as large as the stylesheet says or as the stage can hold.
function setWord() {
  const word = $('[data-menu-word]');
  word.textContent = t(SCENES[scene].word);
  word.style.fontSize = '';
  const text = document.createRange();
  text.selectNodeContents(word);
  const room = word.clientWidth * 0.96 / text.getBoundingClientRect().width;
  if (room < 1) word.style.fontSize = `${parseFloat(getComputedStyle(word).fontSize) * room}px`;
}
document.fonts?.ready.then(setWord);
let run = 0;
function show(id) {
  if (!SCENES[id] || id === scene) return;
  scene = id;
  const word = $('[data-menu-word]');
  setWord();
  word.classList.remove('is-new');
  void word.offsetWidth;                // the animation starts again
  word.classList.add('is-new');
  roll();
}
// Runs the frames of the scene in hand. A frame that has not come in yet holds the picture: it never skips.
function roll() {
  const at = SCENES[scene], list = steps(at), mine = ++run;
  if (still.matches) list.splice(0, list.length - 1);
  const imgs = list.map((n) => frame(at.seq, n));
  let i = 0, next = 0;
  const tick = (time) => {
    if (mine !== run) return;
    if (time >= next && (ready(imgs[i]) || imgs[i].complete)) {
      if (ready(imgs[i])) paint(imgs[i], at);
      i += 1;
      next = Math.max(time - 1000 / FPS, next) + 1000 / FPS;
    }
    if (i < imgs.length) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
addEventListener('resize', () => { setWord(); if (shown) paint(shown.img, shown.at); });

/* ---- Choosing ------------------------------------------------------------- */
const items = () => $$('.menu__list .menu__item').filter((el) => el.offsetParent);
function choose(el, { focus = false } = {}) {
  for (const x of $$('.menu__item')) x.classList.toggle('is-on', x === el);
  if (focus) el.focus();
  show(el.dataset.item);
}
$('.menu__list').addEventListener('pointerover', (e) => { const el = e.target.closest('.menu__item'); if (el && !panel) choose(el); });
$('.menu__list').addEventListener('focusin', (e) => choose(e.target.closest('.menu__item')));

/* ---- The panels ------------------------------------------------------------- */
let panel = null, opener = null;
function open(id, from) {
  close(false);
  panel = $(`[data-panel="${id}"]`);
  opener = from;
  if (id === 'levels') for (const el of $$('[data-level]')) el.open = el.dataset.state === 'now';
  panel.hidden = false;
  panel.scrollTop = 0;
  menu.classList.add('has-panel');
  (panel.querySelector('[data-first]') ?? panel.querySelector('[data-close]')).focus({ preventScroll: true });
}
function close(back = true) {
  if (!panel) return;
  panel.hidden = true;
  panel = null;
  menu.classList.remove('has-panel');
  if (back) opener?.focus();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-level][data-state="locked"] summary')) { e.preventDefault(); return; }
  const pick = e.target.closest('[data-who]');
  if (pick) { setOption('who', pick.dataset.who); for (const b of $$('[data-who]')) b.setAttribute('aria-pressed', String(b.dataset.who === pick.dataset.who)); return; }
  if (e.target.closest('[data-menu-begin]')) { close(false); goIn(); return; }
  if (e.target.closest('[data-menu-erase]')) { erase(); return; }
  if (e.target.closest('[data-close]')) { close(); return; }
  const el = e.target.closest('[data-item]');
  if (!el) { if (panel && !panel.contains(e.target) && !e.target.closest('select')) close(); return; }
  if (el.dataset.item !== 'play') { const again = panel === $(`[data-panel="${el.dataset.item}"]`); if (again) close(); else open(el.dataset.item, el); return; }
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;      // in a tab of its own, as any link
  e.preventDefault();
  // A first game: who runs the café, then in.
  if (!save && panel !== $('[data-panel="who"]')) { open('who', el); return; }
  goIn();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && panel) { e.preventDefault(); close(); return; }
  const step = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code];
  if (!step || panel || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('select')) return;
  e.preventDefault();
  const list = items(), at = list.findIndex((x) => x.classList.contains('is-on'));
  choose(list[(at + step + list.length) % list.length], { focus: true });
});

/* ---- Going in ---------------------------------------------------------------- */
function erase() {
  try { localStorage.setItem(KEY, 'null'); } catch { /* private mode */ }
  save = null;
  close(false);
  draw();
  goIn();
}
const DIVE = { seq: 'sip', from: 58, to: 96 };
let going = false;
function goIn() {
  if (going) return;
  going = true;
  const leave = () => { location.href = 'kitchen.html'; };
  const list = steps(DIVE).map((n) => frame(DIVE.seq, n));
  if (still.matches || !list.every(ready)) { leave(); return; }       // no waiting for a picture
  const c = $('[data-dive]'), g = c.getContext('2d');
  c.classList.add('is-on');
  const start = performance.now();
  const tick = (time) => {
    const p = Math.min(1, Math.max(0, time - start) / 1250), img = list[Math.round(p * p * (list.length - 1))];
    fitCanvas(c);
    const k = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight) * (1 + p * p * 0.35);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    g.fillStyle = '#F3EADB';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    g.fillStyle = `rgba(18, 11, 7, ${Math.max(0, (p - 0.7) / 0.3)})`;
    g.fillRect(0, 0, c.width, c.height);
    if (p < 1) requestAnimationFrame(tick); else leave();
  };
  requestAnimationFrame(tick);
}
// Back from the game with the browser's own button: the page may come as it was left.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  going = false;
  $('[data-dive]').classList.remove('is-on');
  save = read();
  draw();
});

draw();
window.I18N?.onChange?.(draw);
items()[0].classList.add('is-on');
roll();
// The way in and the other objects come in once the page is up, so the first option never waits for them.
addEventListener('load', () => setTimeout(() => steps(DIVE).forEach((n) => frame(DIVE.seq, n)), 1500), { once: true });
