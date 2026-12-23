/* ==========================================================================
   BLACK COFFEE BREW · THE CAFÉ
   The incremental game around the kitchen: the till, the ticket rail, the shop,
   the save and the clock that runs the stations. The rules are in economy.js;
   this file is their screen and their link to the kitchen (game.js).

   game.js calls: begin(id) when a brew starts, mistake(), served() when it ends,
   next(id) for the method of the next order, hasRig(id), stations() for the 3D copies.
   This file calls: hooks.next(id) (start an order; false if busy), hooks.lock() (take the
   mouse back), hooks.click() (a button sound).
   ========================================================================== */
import { METHODS, PRESTIGE, STAFF, BRANCH, RIVAL } from './config.js';
import * as E from './economy.js';
import { restore, store, erase, secondsAway } from './save.js';

const { t } = window.I18N;    // languages (i18n/i18n.js)

const RIVAL_NAME = 'MegaBrew Corp.';   // the rival chain: the same name in every language
const TOWER_PAGE = 'tower.html';
const RAIL = 3;             // tickets on the rail
const SAVE_EVERY = 10;      // seconds
const AWAY_AFTER = 5;       // a gap this long between two ticks is time away (a sleeping tab)
const indexOf = (id) => METHODS.findIndex((d) => d.id === id);
// Small rates keep a decimal (0.3 a second); large ones read short (1.2K).
const perSecond = (x) => (x < 100 ? x.toFixed(1) : E.format(x));

export function createCafe(root, hooks) {
  const hud = root.querySelector('[data-kitchen-hud]');
  // Methods whose rig the kitchen can set up; the others cannot be bought yet.
  const ready = new Set(hooks.rigReady ?? []);

  /* ---- State: the save, plus what was earned while away ------------------ */
  const saved = restore();
  let state = saved?.state ?? E.newState();
  const earnedAway = saved ? E.away(state, secondsAway(saved.savedAt)) : 0;

  let tickets = [];           // method indices, the first is the order in hand
  let order = null;           // { i, t0, mistakes } while a paid order is being brewed
  let waiting = false;        // an order was served: Enter starts the next
  let off = false;            // free play: no orders, no shop
  let restart = false;        // the café started over: begin its first order when the hands are free

  const newest = () => state.methods.reduce((last, m, i) => (m.unlocked ? i : last), 0);
  function anyUnlocked() {
    const open = state.methods.map((m, i) => (m.unlocked ? i : -1)).filter((i) => i >= 0);
    return open[Math.floor(Math.random() * open.length)];
  }
  // Keep the rail full, with at least one ticket for the newest method.
  function fillRail() {
    tickets = tickets.filter((i) => state.methods[i].unlocked);
    while (tickets.length < RAIL) tickets.push(tickets.includes(newest()) ? anyUnlocked() : newest());
    if (!tickets.includes(newest())) tickets[RAIL - 1] = newest();       // just unlocked: the rail was full
  }
  // Take the ticket at `at`: the one in hand goes back to the rail, unpaid.
  function take(at) {
    if (at < 0 || at >= tickets.length || (at === 0 && order)) return;
    const before = tickets;
    tickets = [tickets[at], ...tickets.filter((_, n) => n !== at)];
    if (hooks.next?.(METHODS[tickets[0]].id) === false) tickets = before;
    draw();
  }
  // A fresh café (a new one, or the save erased): new rail, and the brew in hand is dropped.
  function startOver(fresh) {
    state = fresh;
    tickets = []; order = null; waiting = false;
    fillRail();
    restart = hooks.next?.(METHODS[tickets[0]].id) === false;
    draw();
  }
  fillRail();

  /* ---- Screen ------------------------------------------------------------ */
  const box = document.createElement('div');
  box.className = 'cafe';
  box.innerHTML = `
    <div class="cafe__till" aria-live="off">
      <p class="cafe__coins"><b data-cafe-coins>0</b> <span data-cafe-t="coins"></span></p>
      <p class="cafe__rate"><span data-cafe-rate>0</span> <span data-cafe-t="a second"></span></p>
      <p class="cafe__stars" data-cafe-stars hidden></p>
      <p class="cafe__stars" data-cafe-rival></p>
    </div>
    <ol class="cafe__rail" data-cafe-rail></ol>
    <button class="cafe__open" type="button" data-cafe-open data-cafe-t="Shop · B"></button>
    <p class="cafe__away" data-cafe-away hidden></p>`;
  const shop = document.createElement('section');
  shop.className = 'cafe__shop';
  shop.hidden = true;
  shop.setAttribute('role', 'dialog');
  hud.append(box, shop);
  const coinsEl = box.querySelector('[data-cafe-coins]');
  const rateEl = box.querySelector('[data-cafe-rate]');
  const starsEl = box.querySelector('[data-cafe-stars]');
  const rivalEl = box.querySelector('[data-cafe-rival]');
  const railEl = box.querySelector('[data-cafe-rail]');
  const awayEl = box.querySelector('[data-cafe-away]');

  awayEl.hidden = earnedAway < 1;
  // The texts that draw() does not write: once here, and again in a new language.
  function relabel() {
    box.querySelectorAll('[data-cafe-t]').forEach((el) => { el.textContent = t(el.dataset.cafeT); });
    railEl.setAttribute('aria-label', t('Orders'));
    shop.setAttribute('aria-label', t('Shop'));
    awayEl.textContent = t('While you were away the stations made {coins} coins.', { coins: E.format(earnedAway) });
    draw();
  }
  // The note waits behind the method picker: its 12 seconds start with the first order.
  let noteTimer = 0;

  // Rewrite a block only when its text changed, so a button under the mouse stays put.
  const drawn = new WeakMap();
  function put(el, html) {
    if (drawn.get(el) === html) return;
    drawn.set(el, html);
    el.innerHTML = html;
  }

  const percent = (stars) => t('+{n} % income', { n: E.format(Math.round(stars * PRESTIGE.bonusPerStar * 100)) });
  const starCount = (n) => t(n === 1 ? '{n} star' : '{n} stars', { n: E.format(n) });
  // The new café shows once its first star is earned: what it gives, or how far it is.
  function newCafeRow() {
    const now = E.starsFor(state);
    if (!now && !state.stars) return '';
    const can = E.canNewCafe(state);
    const goal = Math.max(PRESTIGE.minStars, state.stars + 1);
    const text = can ? t('Start again from espresso with {stars}: {percent} for good', { stars: starCount(now), percent: percent(now) })
      : t('Opens at {stars}: {coins} coins more to earn', { stars: starCount(goal), coins: E.format(E.coinsToStars(state, goal)) });
    return `<li class="cafe__row is-cafe"><div><b>${t('A new café')}</b><span>${text}</span></div>
      <button type="button" data-cafe-new${can ? '' : ' disabled'}>${t('Open')}</button></li>`;
  }

  const share = () => Math.floor(E.marketShare(state) * 100);
  // The rival: how far its takeover is, the takeover itself, then its tower floor by floor.
  function rivalRow() {
    const r = state.rival;
    if (r.bought) return `<li class="cafe__row is-cafe"><div><b>${RIVAL_NAME}</b><span>${t('The company is yours: income ×{x} for good', { x: RIVAL.bonus })}</span></div></li>`;
    if (r.paid) return `<li class="cafe__row is-cafe"><div><b>${t('The {name} tower', { name: RIVAL_NAME })}</b><span>${t('Floor {n} of {floors} cleared. Its board will not hand the company over.', { n: r.floor, floors: RIVAL.floors })}</span></div>
      <button type="button" data-cafe-tower>${t('Go up')}</button></li>`;
    const can = E.canTakeover(state), price = E.takeoverPrice(state);
    const text = can ? t('You hold {n} % of the market: its owners will sell', { n: share() })
      : t('{cafes} cafés, {people} people. You hold {n} % of the market; it sells at {goal} %: {coins} coins more to earn', { cafes: E.format(Math.floor(E.rivalCafes(state))), people: E.format(E.rivalStaff(state)), n: share(), goal: RIVAL.share * 100, coins: E.format(E.coinsToTakeover(state)) });
    return `<li class="cafe__row is-cafe"><div><b>${t('Buy {name}', { name: RIVAL_NAME })}</b><span>${text}</span></div>
      <button type="button" data-cafe-takeover${can && state.coins >= price ? '' : ' disabled'}>${t('Buy')} · ${E.format(price)}</button></li>`;
  }
  // People and branches: both multiply every income, and a branch needs its people first.
  function chainRows() {
    const can = (price) => (state.coins >= price ? '' : ' disabled');
    const need = E.branchStaff(state), short = state.staff < need;
    return `<li class="cafe__row"><div><b>${t('Hire a person')}</b><span>${t('{n} hired · +{p} % income each', { n: state.staff, p: STAFF.bonus * 100 })}</span></div>
      <button type="button" data-cafe-hire${can(E.staffCost(state))}>${t('Hire')} · ${E.format(E.staffCost(state))}</button></li>
    <li class="cafe__row"><div><b>${t('Open a branch')}</b><span>${t('{n} open · income ×{x} each', { n: state.branches, x: BRANCH.mult })}${short ? ` · ${t('needs {n} people', { n: need })}` : ''}</span></div>
      <button type="button" data-cafe-branch${short ? ' disabled' : can(E.branchCost(state))}>${t('Open')} · ${E.format(E.branchCost(state))}</button></li>`;
  }

  function shopRows() {
    const rows = [newCafeRow(), rivalRow(), chainRows()];
    for (let i = 0; i < METHODS.length; i++) {
      const d = METHODS[i], m = state.methods[i];
      const can = (price) => (state.coins >= price ? '' : ' disabled');
      if (!m.unlocked) {
        // Only the next locked method shows: the goal in sight, nothing further.
        const soon = !ready.has(d.id);
        rows.push(`<li class="cafe__row is-locked"><div><b>${t(d.name)}</b><span>${t(soon ? 'A new method · coming soon' : 'A new method')}</span></div>
          <button type="button" data-buy="unlock" data-i="${i}"${soon ? ' disabled' : can(d.unlock)}>${t('Unlock')} · ${E.format(d.unlock)}</button></li>`);
        break;
      }
      if (!m.rig) {
        rows.push(`<li class="cafe__row"><div><b>${t('{name} rig', { name: t(d.name) })}</b><span>${t('Brews in one step and allows stations')}</span></div>
          <button type="button" data-buy="rig" data-i="${i}"${can(d.rig)}>${t('Buy')} · ${E.format(d.rig)}</button></li>`);
        continue;
      }
      const price = E.stationCost(state, i), goal = E.nextMilestone(m.n);
      const each = E.methodRate(state, i, m.n + 1) - E.methodRate(state, i);
      rows.push(`<li class="cafe__row"><div><b>${t('{name} station', { name: t(d.name) })}</b>
        <span>${t('{n} owned · {rate} a second', { n: m.n, rate: perSecond(E.methodRate(state, i)) })}${goal ? ` · ${t('twice as fast at {n}', { n: goal })}` : ''}</span></div>
        <button type="button" data-buy="station" data-i="${i}"${can(price)} title="+${perSecond(each)} ${t('a second')}">${t('Buy')} · ${E.format(price)}</button></li>`);
    }
    return rows.join('');
  }

  function draw() {
    coinsEl.textContent = E.format(state.coins);
    rateEl.textContent = perSecond(E.income(state));
    starsEl.hidden = !state.stars;
    if (state.stars) starsEl.textContent = `${starCount(state.stars)} · ${percent(state.stars)}`;
    rivalEl.textContent = state.rival.bought ? t('{name} is yours', { name: RIVAL_NAME })
      : t('Market {n} % · {name}: {cafes} cafés', { n: share(), name: RIVAL_NAME, cafes: E.format(Math.floor(E.rivalCafes(state))) });
    put(railEl, tickets.map((i, at) =>
      `<li><button type="button" class="cafe__ticket${at === 0 ? ' is-now' : ''}" data-ticket="${at}"${at === 0 ? ' aria-current="true"' : ''}><b>${t(METHODS[i].name)}</b><span>${E.format(E.orderPay(state, i))}</span></button></li>`).join(''));
    if (!shop.hidden) put(shop, `
      <h2 class="cafe__title">${t('Shop')}</h2>
      <ul class="cafe__rows">${shopRows()}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-close>${t('Close · B')}</button>
        <button class="kitchen__text-btn" type="button" data-cafe-erase>${t('Start over')}</button>
      </div>`);
  }

  /* ---- The shop ---------------------------------------------------------- */
  function openShop(open) {
    if (shop.hidden === !open) return;
    shop.hidden = !open;
    if (open) { document.exitPointerLock?.(); draw(); } else hooks.lock?.();
  }
  railEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ticket]');
    if (b) { take(Number(b.dataset.ticket)); hooks.lock?.(); }
  });
  box.querySelector('[data-cafe-open]').addEventListener('click', () => openShop(shop.hidden));
  shop.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-close]')) { openShop(false); return; }
    if (e.target.closest('[data-cafe-erase]')) {
      if (!confirm(t('Start the café over? Coins, rigs, stations and stars are lost.'))) return;
      erase();
      startOver(E.newState());
      return;
    }
    if (e.target.closest('[data-cafe-new]')) {
      if (!E.canNewCafe(state)) return;
      const stars = E.starsFor(state);
      if (!confirm(t('Open a new café with {stars} ({percent} for good)? Coins, methods, rigs and stations start over.', { stars: starCount(stars), percent: percent(stars) }))) return;
      hooks.click?.();
      startOver(E.newCafe(state));
      store(state);
      openShop(false);
      return;
    }
    if (e.target.closest('[data-cafe-tower]')) {
      hooks.click?.();
      store(state);
      location.href = TOWER_PAGE;
      return;
    }
    const chain = e.target.closest('[data-cafe-hire], [data-cafe-branch], [data-cafe-takeover]');
    if (chain) {
      if (chain.disabled) return;
      const ok = chain.matches('[data-cafe-hire]') ? E.hire(state) : chain.matches('[data-cafe-branch]') ? E.openBranch(state) : E.takeover(state);
      if (!ok) return;
      hooks.click?.();
      store(state);
      draw();
      return;
    }
    const b = e.target.closest('[data-buy]');
    if (!b || b.disabled) return;
    const i = Number(b.dataset.i);
    const done = b.dataset.buy === 'unlock' ? E.unlock(state, i) : b.dataset.buy === 'rig' ? E.buyRig(state, i) : E.buyStation(state, i);
    if (!done) return;
    hooks.click?.();
    fillRail();
    store(state);
    draw();
  });
  // Clicking back into the kitchen takes the mouse again: the shop closes with it.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && !shop.hidden) { shop.hidden = true; } });
  document.addEventListener('keydown', (e) => {
    if (hud.hidden || off || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyB') { e.preventDefault(); openShop(shop.hidden); }
    else if (e.code === 'KeyT' && shop.hidden) { e.preventDefault(); take(tickets.findIndex((i) => i !== tickets[0])); }
    else if (e.code === 'Escape' && !shop.hidden) openShop(false);
    else if (e.code === 'Enter' && waiting && shop.hidden) { e.preventDefault(); hooks.next?.(); }
  });

  /* ---- The clock: stations brew whether or not a frame is drawn ----------- */
  let last = performance.now(), sinceSave = 0;
  setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    // A tab asleep in the background ticks rarely: past a few seconds it counts as away.
    if (dt > AWAY_AFTER) E.away(state, dt); else E.tick(state, dt);
    if (restart && !hud.hidden && !off) restart = hooks.next?.(METHODS[tickets[0]].id) === false;
    sinceSave += dt;
    if (sinceSave >= SAVE_EVERY) { sinceSave = 0; store(state); }
    if (!hud.hidden) draw();
  }, 250);
  document.addEventListener('visibilitychange', () => { if (document.hidden) store(state); });
  window.addEventListener('pagehide', () => store(state));

  /* ---- What the kitchen calls -------------------------------------------- */
  const cafe = {
    relabel,
    hasRig: (id) => Boolean(state.methods[indexOf(id)]?.rig),
    // A brew of this method starts. A locked method is practice: no order, no pay.
    begin(id) {
      const i = indexOf(id);
      off = id === 'free'; box.hidden = off;
      // Counted from the first frame drawn: the kitchen can hold the page for seconds as play starts.
      if (!awayEl.hidden && !noteTimer) noteTimer = requestAnimationFrame(() => { noteTimer = setTimeout(() => { awayEl.hidden = true; }, 12000); });
      waiting = false;
      order = null;
      if (i < 0 || !state.methods[i].unlocked) { draw(); return; }
      if (tickets[0] !== i) tickets[0] = i;
      order = { i, t0: performance.now(), mistakes: 0 };
      draw();
    },
    mistake() { if (order) order.mistakes += 1; },
    // Every method's stations, for the copies on the counter: how many, and their cycle now.
    stations: () => state.methods.map((m, i) => ({ id: METHODS[i].id, n: m.n, cycle: METHODS[i].cycle / E.speed(m.n) })),
    // The brew is done. Returns a function that writes the line to show (in the
    // language of the moment), or null for a practice brew.
    served() {
      if (!order) return null;
      const seconds = (performance.now() - order.t0) / 1000;
      const { pay, tip } = E.serve(state, order.i, seconds, order.mistakes);
      const name = METHODS[order.i].name;
      order = null;
      waiting = true;
      tickets.shift();
      fillRail();
      store(state);
      draw();
      const keys = 'Enter: next order · T: another ticket · B: shop';
      return () => `${t('{name} served: +{coins} coins', { name: t(name), coins: E.format(pay + tip) })}${tip >= 1 ? t(', tip +{tip}', { tip: E.format(tip) }) : ''}. ${t(keys)}`;
    },
    // The method to brew next: the first ticket, or the same again when practising.
    next(id) {
      const i = indexOf(id);
      return i >= 0 && !state.methods[i].unlocked ? id : METHODS[tickets[0]].id;
    },
  };
  if (import.meta.env?.DEV) {
    root.cafeDebug = {
      state: () => state, tickets: () => tickets.map((i) => METHODS[i].id),
      give(coins) { state.coins += coins; draw(); },
      edit(fn) { fn(state, E); draw(); },          // change the state by hand (people, the rival)
      rate: () => E.income(state), save: () => store(state), erase,
      refill() { fillRail(); draw(); },            // refresh the rail after a purchase made here
      buy(kind, id) { const i = indexOf(id); const ok = kind === 'rig' ? E.buyRig(state, i) : kind === 'unlock' ? E.unlock(state, i) : E.buyStation(state, i); draw(); return ok; },
    };
  }
  relabel();
  return cafe;
}
