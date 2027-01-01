/* ==========================================================================
   BLACK COFFEE BREW · THE CAFÉ
   The incremental game around the kitchen: the till, the ticket rail, the shop,
   the save and the clock that runs the stations. The rules are in economy.js;
   this file is their screen and their link to the kitchen (game.js).

   game.js calls: begin(id) when a brew starts, mistake(), served() when it ends,
   next(id) for the method of the next order, hasRig(id), stations() for the 3D copies.
   The till on the island calls shop() (till.js, through game.js › use).
   The upgrade tree (config.js › TECH) has its own card, opened from a row of the shop.
   This file calls: hooks.next(id) (start an order; false if busy), hooks.lock() (take the
   mouse back), hooks.click() (a button sound), hooks.paid(coins, share) (an order was paid:
   share is how good the pay was, 0 to 1), hooks.spent() (something was bought),
   hooks.rush(on) (a rush hour starts or ends), hooks.lot() (Beto brings in the grower's lot), hooks.feat() (an achievement was reached),
   hooks.phone() (the phone of the bar rings once).
   The scenes (story.js › SCENES) are played by dialogue.js: the opening of a new game, and
   the calls of Hugo Brandt, which ring first. The story card of the shop plays them again.
   The sabotages of the rival (economy.js › sabotageTick) show as one line by the coins: Beto
   warns, then what is happening and how to answer it (K). The first of each kind is a scene.
   Beto's logistics (config.js › LOGISTICS) have their own card, opened from the shop.
   The reputation (economy.js › repLevel) shows under the coins; the coffee machine of the
   bar (config.js › MACHINES) has its own card, opened from the shop.
   The city (M, or from the shop) is a card with a map: the districts take your colour with the
   market share, your cafés are warm lights and the rival's are white. Under it, the cafés left
   behind (economy.js › rent): what each pays, and who runs it.
   Who orders (economy.js › rollGuest) rides on each ticket: a condition, a critic, an
   infiltrator. V looks at the customer in front, N turns them away; with reputation the
   customers leave unpaid when they wait too long (hooks.gone()).
   customers.js reads mood() and rail() to show who is waiting.
   The room gets dirty with the hours (economy.js › soil). wipe(place) cleans one; the till card offers
   to clean what is left first (hooks.closing()), and a room opened dirty brings complaints (hooks.grumble(text)).
   ========================================================================== */
import { METHODS, PRESTIGE, BRANCH, RIVAL, RIVALS, TECH, RUSH, LOT, RADIO, FEAT, FEATS, PHONE, LOGISTICS, SABOTAGE, MACHINES, MACHINE, LOCAL, GUESTS, CITY, SUMMONS, PACT, FILE, DUEL, BEANS, DAY, DIRT, UPSTAIRS, NIGHT, TALKS } from './config.js';
import { tale, SCENES, callFor, BETO_SAYS, GUEST_SAYS, BETO_HELLO, GOSSIP, DIRT_SAYS, REGULARS, NOTE, guestOf } from './story.js';
import { createDialogue } from './dialogue.js';
import * as E from './economy.js';
import { restore, store as writeSave, erase as eraseSave, secondsAway, exportText, importText } from './save.js';

const { t } = window.I18N;    // languages (i18n/i18n.js)

const TOWER_PAGE = 'tower.html';
const SAVE_EVERY = 10;      // seconds
const AWAY_AFTER = 5;       // a gap this long between two ticks is time away (a sleeping tab)
const FEAT_SHOWN = 7;       // seconds an achievement stays on the screen
const SAID_SHOWN = 9;        // seconds the end of a sabotage stays on the screen
// The tests of the kitchen turn the scenes off (tools/kitchen-tests/keep-mouse.mjs): none starts by itself.
// The market share from which the regulars speak of the water as getting better, and as clean.
const SEA_MID = 0.25, SEA_CLEAN = 0.6;
// When the café's people come back: [orders served, things cleared away].
const BACK = { tomas: [3, 1], beto: [8, 3] };
const BOOKS_HOLD = 900;      // milliseconds the till card ignores the keys: the Enter meant for the next order does not skip it
const WIPED = 1200;           // milliseconds from the last thing cleaned to the till card: it is seen going
const ENVOY_AT = 3;          // cafés, counting the one in play, when the rival sends somebody
const SCENES_OFF = (() => { try { return localStorage.getItem('black-coffee-brew.scenes') === 'off'; } catch { return false; } })();
// Today as a whole number of days, in local time: the special of the day changes at midnight.
const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
// What the story card says of a scene, by its answer: not taken, only heard, answered.
const SCENES_SAID = ['You did not pick up', 'Heard', 'Answered'];
const indexOf = (id) => METHODS.findIndex((d) => d.id === id);
// Small rates keep a decimal (0.3 a second); large ones read short (1.2K).
const perSecond = (x) => (x < 100 ? x.toFixed(1) : E.format(x));

export function createCafe(root, hooks) {
  const hud = root.querySelector('[data-kitchen-hud]');
  // Methods whose rig the kitchen can set up; the others cannot be bought yet.
  const ready = new Set(hooks.rigReady ?? []);

  /* ---- State: the save, plus what was earned while away ------------------ */
  // The building tour can display unlocked gear, but its timer, pagehide
  // handler and controls must never replace or delete the real save.
  const store = hooks.readOnly ? () => false : writeSave;
  const erase = hooks.readOnly ? () => {} : eraseSave;
  // The cleanup preview starts after the power repair in a disposable
  // first day, even if the visitor already reopened their own café.
  const preview = hooks.readOnly && hooks.cleanupVisit;
  const saved = preview ? null : restore();
  let state = saved?.state ?? E.newState();
  const earnedAway = saved ? E.away(state, secondsAway(saved.savedAt)) : 0;

  let tickets = [];           // { i: a method, g: who ordered (economy.js › rollGuest) }, the first is the order in hand
  let order = null;           // { i, t0, mistakes, g } while a paid order is being brewed
  let waiting = false;        // an order was served: Enter starts the next
  let off = false;            // free play: no orders, no shop
  let restart = false;        // the café started over: begin its first order when the hands are free
  let special = false;        // the ticket in hand is the special of the day
  let rush = 0;               // seconds of rush hour left
  const rushGap = () => RUSH.every[0] + Math.random() * (RUSH.every[1] - RUSH.every[0]);
  let rushIn = rushGap();     // seconds of play until the next one
  // The grower's lot (config.js › LOT): orders left of the sack Beto brought, and the seconds of play until the next one.
  let lot = 0;
  const lotGap = () => LOT.every[0] + Math.random() * (LOT.every[1] - LOT.every[0]);
  let lotIn = lotGap();
  let growerIn = false;       // Ofelia came down with her lot: she stays in the room until the day is over (idle/world.js)
  // What an order pays more just now: the rush hour, the grower's lot, and the special if it is the one in hand.
  const times = (isSpecial) => (dayOn() ? E.dayPart(state).pay ?? 1 : 1) * (rush > 0 ? RUSH.pay : 1) * (lot > 0 ? LOT.pay : 1) * (isSpecial ? E.dailyPay(state, today()) : 1);

  // The day of the café (config.js › DAY). The tests of the kitchen stop it with the scenes, and start it by hand.
  let dayRuns = !SCENES_OFF;
  // The café is shut until its light is mended and what the closed years left is cleared away, the
  // boards of its front included (idle/world.js): nobody sits down to a coffee among the rubbish.
  // Until then there are no customers, no orders and no day. A game from before that, or one with the scenes off, is open.
  const LIGHT = 'fix:power', BOARDS = 'tidy:Cafe_Mess_22_Boards', OPENED = 'open:doors';
  if (preview) { E.seeScene(state, 'opening'); E.seeScene(state, LIGHT); }
  if (state.lifetime > 0 || E.sawScene(state, 'tomas:back')) { E.seeScene(state, LIGHT); E.seeScene(state, OPENED); }
  const lit = () => SCENES_OFF || E.sawScene(state, LIGHT);
  // The cleanup visit always starts before the boards come off, even on
  // a profile used to test the recipes with the story switched off.
  const shut = () => (preview || !SCENES_OFF) && !E.sawScene(state, OPENED);
  // Just opened: no order is on the screen until the first customer has come in and asked.
  const FIRST_ORDER = 12;       // seconds
  let firstIn = 0;
  // Closing time, with the till card put away to clean the room first: nobody comes in and nothing is ordered.
  let cleaning = false;
  const quiet = () => firstIn > 0 || cleaning;
  // By night the customers come one at a time: the same wait, after each order served (NIGHT.gap).
  let lulled = false;
  // How many things are left to clear before the café opens. The room says what there is (idle/world.js ›
  // mess); before its model is in, only the boards are known.
  function toClear() {
    const all = hooks.mess?.();
    if (!all?.length) return E.sawScene(state, BOARDS) ? 0 : 1;
    const done = tidied();
    return all.filter((name) => !done.includes(name)).length;
  }
  // True if this was the moment it opened.
  function opens() {
    if (E.sawScene(state, OPENED) || !E.sawScene(state, LIGHT) || toClear()) return false;
    E.seeScene(state, OPENED);
    store(state);
    firstIn = FIRST_ORDER;
    lulled = false;
    say(t('Light in the windows and the room clean: the café is open.'));
    hooks.opened?.();
    return true;
  }
  // The light board is mended (idle/world.js › mend).
  function mend() {
    if (!E.seeScene(state, LIGHT)) return false;
    store(state);
    if (!opens()) say(t('The light is back. Left to clear before opening: {n}.', { n: toClear() }));
    return true;
  }
  const dayOn = () => dayRuns && !off && !shut();
  // How long the customer in hand waits, in pars: longer in the afternoon.
  const waits = () => { const pars = E.patience(state, !SCENES_OFF); return pars === null ? null : pars * (dayOn() ? E.dayPart(state).wait ?? 1 : 1); };
  let duelAsked = false;      // a blind tasting was asked for: it starts with the next order

  const newest = () => state.methods.reduce((last, m, i) => (m.unlocked ? i : last), 0);
  function anyUnlocked() {
    const open = state.methods.map((m, i) => (m.unlocked ? i : -1)).filter((i) => i >= 0);
    return open[Math.floor(Math.random() * open.length)];
  }
  // Keep the rail full, with at least one ticket for the newest method.
  function fillRail() {
    const rail = E.queueSize(state), has = (i) => tickets.some((x) => x.i === i);
    const ticket = (i) => ({ i, g: E.rollGuest(state) });
    tickets = tickets.filter((x) => state.methods[x.i].unlocked);
    if (tickets.length > rail + (special ? 1 : 0)) tickets.length = rail + (special ? 1 : 0);
    while (tickets.length < rail) tickets.push(ticket(has(newest()) ? anyUnlocked() : newest()));
    if (!has(newest())) tickets[rail - 1] = ticket(newest());       // just unlocked: the rail was full
  }
  // Take the ticket at `at`: the one in hand goes back to the rail, unpaid.
  function take(at) {
    if (at < 0 || at >= tickets.length || (at === 0 && order)) return;
    const before = tickets, was = special;
    // The special in hand goes back to its own button: it is not one of the rail.
    if (special) { tickets = tickets.slice(1); at -= 1; special = false; }
    tickets = [tickets[at], ...tickets.filter((_, n) => n !== at)];
    if (hooks.next?.(METHODS[tickets[0].i].id) === false) { tickets = before; special = was; }
    draw();
  }
  // Take the special of the day: an extra ticket, in front of the rail.
  function takeSpecial() {
    const day = today();
    if (special || off || !E.dailyOpen(state, day)) return;
    const before = tickets;
    tickets = [{ i: E.dailyMethod(state, day), g: null }, ...tickets];
    special = true;
    if (hooks.next?.(METHODS[tickets[0].i].id) === false) { tickets = before; special = false; }
    draw();
  }
  // A fresh café (a new one, or the save erased): new rail, and the brew in hand is dropped.
  function startOver(fresh) {
    state = fresh;
    tickets = []; order = null; waiting = false; special = false; duelAsked = false; cleaning = false;
    fillRail();
    restart = hooks.next?.(METHODS[tickets[0].i].id) === false;
    draw();
  }
  // The customer in front goes without the order: tired of waiting, or turned away. The next steps up.
  function gone() {
    order = null; waiting = false; special = false; looking = false;
    tickets.shift();
    fillRail();
    hooks.gone?.();
    restart = hooks.next?.(METHODS[tickets[0].i].id) === false;
    draw();
  }
  // V: look at the customer in front. N, while looking: turn them away.
  let looking = false;
  const front = () => (special ? null : tickets[0]?.g ?? null);
  function look(on = !looking) { looking = on && Boolean(front()) && E.spiesOn(state); draw(); }
  function turnAway() {
    const g = front();
    if (!looking || !g) return null;
    const what = E.refuse(state, g);
    hooks.click?.();
    gone();
    say(what === 'caught' ? t('An infiltrator of {name}: Beto keeps the proof.', { name: E.rivalName(state) }) : t('That was a real customer. The word gets around: reputation lost.'));
    store(state);
    return what;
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
      <p class="cafe__stars cafe__rep" data-cafe-rep><span data-cafe-rep-text></span><i class="cafe__rep-bar"><i data-cafe-rep-bar></i></i></p>
      <p class="cafe__stars" data-cafe-rival></p>
      <p class="cafe__stars cafe__day" data-cafe-day hidden></p>
      <p class="cafe__stars cafe__duel" data-cafe-duel hidden></p>
    </div>
    <ol class="cafe__rail" data-cafe-rail></ol>
    <p class="cafe__clock" data-cafe-clock hidden><i></i></p>
    <button class="cafe__special" type="button" data-cafe-special hidden></button>
    <button class="cafe__open" type="button" data-cafe-open data-cafe-t="Shop · B"></button>
    <p class="cafe__away cafe__rush" data-cafe-rush role="status" hidden></p>
    <p class="cafe__away cafe__rush" data-cafe-lot role="status" hidden></p>
    <p class="cafe__away cafe__feat" data-cafe-feat role="status" hidden></p>
    <p class="cafe__away cafe__news" data-cafe-news role="status" hidden></p>
    <button class="cafe__away cafe__phone" type="button" data-cafe-phone hidden></button>
    <button class="cafe__away cafe__sabotage" type="button" data-cafe-sabotage hidden></button>
    <p class="cafe__away cafe__feat" data-cafe-proof role="status" hidden></p>
    <p class="cafe__away cafe__feat" data-cafe-look-hint hidden></p>
    <div class="cafe__look" data-cafe-look role="status" hidden></div>
    <p class="cafe__away" data-cafe-away hidden></p>`;
  const shop = document.createElement('section');
  shop.className = 'cafe__shop';
  shop.hidden = true;
  shop.setAttribute('role', 'dialog');
  // The save as text, to copy out or to paste in: its own card, so that the shop
  // redrawing itself four times a second does not wipe what is being typed.
  const vault = document.createElement('section');
  vault.className = 'cafe__shop cafe__vault';
  vault.hidden = true;
  vault.setAttribute('role', 'dialog');
  vault.innerHTML = `
    <h2 class="cafe__title" data-cafe-t="Your save"></h2>
    <p class="cafe__note" data-cafe-t="Your café as a text. Keep it somewhere safe, or paste it into another browser."></p>
    <textarea class="cafe__text" data-cafe-text rows="5" spellcheck="false" autocomplete="off"></textarea>
    <p class="cafe__note" data-cafe-said role="status"></p>
    <div class="cafe__foot">
      <button class="kitchen__text-btn" type="button" data-cafe-back data-cafe-t="Back to the shop"></button>
      <button class="kitchen__text-btn" type="button" data-cafe-copy data-cafe-t="Copy"></button>
      <button class="kitchen__text-btn" type="button" data-cafe-load data-cafe-t="Load this text"></button>
    </div>`;
  // The upgrade tree: a card of its own, wider than the shop.
  const lab = document.createElement('section');
  lab.className = 'cafe__shop cafe__lab';
  lab.hidden = true;
  lab.setAttribute('role', 'dialog');
  // The achievements: a card like the tree's.
  const hall = document.createElement('section');
  hall.className = 'cafe__shop cafe__hall';
  hall.hidden = true;
  hall.setAttribute('role', 'dialog');
  // The story: the scenes already played, to read again.
  const tales = document.createElement('section');
  tales.className = 'cafe__shop cafe__hall cafe__tales';
  tales.hidden = true;
  tales.setAttribute('role', 'dialog');
  // Beto's logistics: a card like the tree's.
  const freight = document.createElement('section');
  freight.className = 'cafe__shop cafe__hall cafe__freight';
  freight.hidden = true;
  freight.setAttribute('role', 'dialog');
  // The coffee machine of the bar: a card like the tree's.
  const bar = document.createElement('section');
  bar.className = 'cafe__shop cafe__hall cafe__bar';
  bar.hidden = true;
  bar.setAttribute('role', 'dialog');
  // The cafés left behind: a card like the tree's.
  const chain = document.createElement('section');
  chain.className = 'cafe__shop cafe__hall cafe__chain';
  chain.hidden = true;
  chain.setAttribute('role', 'dialog');
  // Closing time: the till is counted, and the next day begins when the card is left.
  const books = document.createElement('section');
  books.className = 'cafe__shop cafe__books';
  books.hidden = true;
  books.setAttribute('role', 'dialog');
  hud.append(box, shop, vault, lab, hall, tales, freight, bar, chain, books);
  const talk = createDialogue(hud, { t, inFilm: () => filming, free: () => document.exitPointerLock?.(), back: () => hooks.lock?.(), pause: () => hooks.pause?.(), speech: () => hooks.speech?.(), voice: (who) => hooks.voice?.(who), click: () => hooks.click?.(), photo: (who, face, guise) => hooks.photo?.(who, face, guise) ?? '' });
  const phoneEl = box.querySelector('[data-cafe-phone]');
  const sabotageEl = box.querySelector('[data-cafe-sabotage]'), proofEl = box.querySelector('[data-cafe-proof]');
  const lookEl = box.querySelector('[data-cafe-look]'), lookHint = box.querySelector('[data-cafe-look-hint]');
  const specialEl = box.querySelector('[data-cafe-special]');
  const rushEl = box.querySelector('[data-cafe-rush]');
  const lotEl = box.querySelector('[data-cafe-lot]');
  const featEl = box.querySelector('[data-cafe-feat]');
  const newsEl = box.querySelector('[data-cafe-news]');
  const textEl = vault.querySelector('[data-cafe-text]'), saidEl = vault.querySelector('[data-cafe-said]');
  const coinsEl = box.querySelector('[data-cafe-coins]');
  const rateEl = box.querySelector('[data-cafe-rate]');
  const starsEl = box.querySelector('[data-cafe-stars]');
  const repText = box.querySelector('[data-cafe-rep-text]'), repBar = box.querySelector('[data-cafe-rep-bar]');
  const rivalEl = box.querySelector('[data-cafe-rival]');
  const dayEl = box.querySelector('[data-cafe-day]'), duelEl = box.querySelector('[data-cafe-duel]');
  const railEl = box.querySelector('[data-cafe-rail]');
  const clockEl = box.querySelector('[data-cafe-clock]');
  const awayEl = box.querySelector('[data-cafe-away]');

  awayEl.hidden = earnedAway < 1;
  // The texts that draw() does not write: once here, and again in a new language.
  function relabel() {
    for (const part of [box, vault]) part.querySelectorAll('[data-cafe-t]').forEach((el) => { el.textContent = t(el.dataset.cafeT); });
    vault.setAttribute('aria-label', t('Your save'));
    textEl.setAttribute('aria-label', t('Your save'));
    railEl.setAttribute('aria-label', t('Orders'));
    shop.setAttribute('aria-label', t('Shop'));
    lab.setAttribute('aria-label', t('Upgrades'));
    hall.setAttribute('aria-label', t('Achievements'));
    tales.setAttribute('aria-label', t('The story'));
    freight.setAttribute('aria-label', t('Logistics'));
    bar.setAttribute('aria-label', t('Coffee machine'));
    chain.setAttribute('aria-label', t('The city'));
    books.setAttribute('aria-label', t('The till is counted'));
    talk.relabel();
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

  // What the till says as coins come and go: a number that rises from it and fades.
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const till = box.querySelector('.cafe__till');
  function float(text, kind = 'gain') {
    if (hud.hidden || off) return;
    const el = document.createElement('span');
    el.className = `cafe__float is-${kind}`;
    el.textContent = text;
    el.style.setProperty('--slide', `${Math.round((Math.random() - 0.5) * 40)}px`);
    till.append(el);
    el.addEventListener('animationend', () => el.remove());
    setTimeout(() => el.remove(), 2200);
    if (kind === 'gain' && !calm) { coinsEl.classList.remove('is-bump'); void coinsEl.offsetWidth; coinsEl.classList.add('is-bump'); }
  }
  // Something was bought: the price leaves the till.
  function bought(before) {
    const spent = before - state.coins;
    if (spent > 0) float('−' + E.format(spent), 'spend');
    hooks.spent?.();
  }

  const percent = (stars) => t('+{n} % income', { n: E.format(Math.round(E.starsCounted(stars) * PRESTIGE.bonusPerStar * 100)) });
  const starCount = (n) => t(n === 1 ? '{n} star' : '{n} stars', { n: E.format(n) });
  // The new café shows once its first star is earned: what it gives, or how far it is.
  function newCafeRow() {
    const now = E.starsFor(state);
    if (!now && !state.stars) return '';
    const can = E.canNewCafe(state);
    const goal = Math.max(PRESTIGE.minStars, state.stars + 1);
    const text = can ? t('Start again from espresso with {stars}: {percent} for good', { stars: starCount(now), percent: percent(now) })
      : t('Opens at {stars}: {coins} coins more to earn', { stars: starCount(goal), coins: E.format(E.coinsToStars(state, goal)) });
    return `<li class="cafe__row is-cafe"><div><b>${t('The next branch')}</b><span>${text}</span></div>
      <button type="button" data-cafe-new${can ? '' : ' disabled'}>${t('Open')}</button></li>`;
  }

  const share = () => Math.floor(E.marketShare(state) * 100);
  // The story of the rival, as it reaches the kitchen (story.js): one piece of news at
  // each market share of RIVAL.news. The latest stays in the shop; a new one is read on the
  // radio of the kitchen (idle/radio.js). Nothing is saved: what was passed while away is only in the shop.
  const newsCount = () => (state.rival.paid ? RIVAL.news.length : RIVAL.news.filter((x) => E.marketShare(state) >= x).length);
  const latestNews = () => { const n = newsCount(); return n ? tale(state.rival.level).news[n - 1] : ''; };
  let newsSeen = newsCount(), newsLevel = state.rival.level, newsTimer = 0;
  function news() {
    const n = newsCount();
    if (state.rival.level !== newsLevel || n < newsSeen) { newsLevel = state.rival.level; newsSeen = n; newsEl.hidden = true; return; }
    if (n === newsSeen) return;
    newsSeen = n;
    onAir(latestNews());
  }
  // Something heard in the room (speech.js): only if nobody is speaking and no scene or film is on.
  // Returns how long it lasts, 0 if it is not said.
  function overhear(text, through, by) {
    const speech = hooks.speech?.();
    if (!speech || talk.open() || filming || speech.speaking()) return 0;
    return speech.say(text, through, by)?.secs ?? 0;
  }
  // The radio says something: the words by the coins for a while, and the set on the island lit.
  function onAir(text) {
    newsEl.textContent = `${t('On the radio')}: ${t(text)}`;
    newsEl.hidden = false;
    clearTimeout(newsTimer);
    hooks.radio?.();
    newsTimer = setTimeout(() => { newsEl.hidden = true; }, Math.max(RADIO.shown, overhear(text, 'radio') + 2) * 1000);
  }
  // Between the news, an advert of the rival: which one goes by the market it has lost.
  const adGap = () => RADIO.every[0] + Math.random() * (RADIO.every[1] - RADIO.every[0]);
  let adIn = adGap();
  const adNow = () => tale(state.rival.level).ads[RADIO.tiers.filter((x) => E.marketShare(state) >= x).length];
  function advert() {
    adIn = adGap();
    // A company that is bought, or one that owns the café, has nothing left to sell here.
    if (state.rival.bought || E.pact(state) || !newsEl.hidden) return false;
    onAir(adNow());
    return true;
  }
  // The rival: how far its takeover is, the takeover itself, then its tower floor by floor.
  function rivalRow() {
    const r = state.rival;
    // Bought: the next company waits, bigger, for whoever wants more.
    if (r.bought) return `<li class="cafe__row is-cafe"><div><b>${E.rivalName(state)}</b><span>${t('The company is yours: income ×{x} for good', { x: RIVAL.bonus })} · ${t('Next: {name}, a bigger company with a harder tower', { name: E.rivalName(state, r.level + 1) })}</span></div>
      <button type="button" data-cafe-next>${t('Take it on')}</button></li>`;
    if (r.paid) return `<li class="cafe__row is-cafe"><div><b>${t('The {name} tower', { name: E.rivalName(state) })}</b><span>${t('Floor {n} of {floors} cleared. Its board will not hand the company over.', { n: r.floor, floors: RIVAL.floors })}</span></div>
      <button type="button" data-cafe-tower>${t('Go up')}</button></li>`;
    const can = E.canTakeover(state), price = E.takeoverPrice(state);
    // The first company: what else it takes, and the file kept against it.
    const needs = E.takeoverNeeds(state), mark = (ok) => (ok ? '✓' : '○');
    const need = 'cafes' in needs ? `<span>${mark(needs.cafes)} ${t('{n} of {goal} cafés', { n: E.cafes(state), goal: FILE.cafes })} · ${mark(needs.file)} ${t('The file, complete')} · ${mark(needs.scandal)} ${t('The story, on television')}</span>` : '';
    const parts = E.fileParts(state);
    const file = E.refused(state) && 'cafes' in needs ? `<li class="cafe__row is-cafe"><div><b>${t('The file')}</b><span>${[
      `${mark(parts.proofs)} ${t('Proofs of what they did: {n} of {goal}', { n: Math.min(state.proofs, FILE.proofs), goal: FILE.proofs })}`,
      `${mark(parts.carmen)} ${t('The list of Doña Carmen')}`, `${mark(parts.beto)} ${t('The counts of the storeroom')}`, `${mark(parts.vidal)} ${t('The papers of Mr. Vidal')}`,
      `${mark(parts.quit)} ${t('Customers who left their coffee for yours: {n} of {goal}', { n: Math.min(state.quit, FILE.quit), goal: FILE.quit })}`].join(' · ')}</span></div></li>` : '';
    const text = can ? ('cafes' in needs ? t('Its shareholders want out, and a cooperative of the baristas it dismissed buys with you. Its board will not like it.') : t('You hold {n} % of the market: its shareholders will sell. Its board will not like it.', { n: share() }))
      : t('{cafes} cafés, {people} people. You hold {n} % of the market; it sells at {goal} %: {coins} coins more to earn', { cafes: E.format(Math.floor(E.rivalCafes(state))), people: E.format(E.rivalStaff(state)), n: share(), goal: RIVAL.share * 100, coins: E.format(E.coinsToTakeover(state)) });
    const said = t(latestNews());
    return `<li class="cafe__row is-cafe"><div><b>${t('Buy {name}', { name: E.rivalName(state) })}</b><span>${text}</span>${need}${said ? `<span>${said}</span>` : ''}</div>
      <button type="button" data-cafe-takeover${can && state.coins >= price ? '' : ' disabled'}>${t('Buy')} · ${E.format(price)}</button></li>${duelRow()}${file}`;
  }
  // The blind tasting against the rival's cup: open from a share of the market, once a day.
  function duelRow() {
    const off = Math.round((1 - DUEL.price) * 100);
    if (state.duel.won) return `<li class="cafe__row is-done"><div><b>${t('The blind tasting')}</b><span>${t('Won: its shareholders ask {n} % less', { n: off })}</span></div><i>✓</i></li>`;
    if (!E.duelOpen(state)) return '';
    const text = state.duel.left ? t('On now: {n} perfect cups to go', { n: state.duel.left }) : duelAsked ? t('It starts with your next order') : E.canDuel(state)
      ? t('{n} perfect orders in a row, no mistakes, whole tip. Won, the company costs {off} % less', { n: DUEL.cups, off }) : t('Lost today. Tomorrow you can ask again');
    return `<li class="cafe__row is-cafe"><div><b>${t('The blind tasting')}</b><span>${text}</span></div>
      <button type="button" data-cafe-duel-ask${E.canDuel(state) && !duelAsked ? '' : ' disabled'}>${t('Challenge')}</button></li>`;
  }
  const beansRow = () => (E.beansOn(state) ? `<li class="cafe__row is-cafe"><div><b>${t('The cheap beans')}</b><span>${t('Stations earn ×{x}. A perfect cup gives no extra reputation and wins no customer from the rival.', { x: BEANS.stations })}</span></div>
      <button type="button" data-cafe-beans>${t('Throw them away')}</button></li>` : '');
  // People and branches: both multiply every income, and a branch needs its people first.
  function chainRows() {
    const can = (price) => (state.coins >= price ? '' : ' disabled');
    const need = E.branchStaff(state), short = state.staff < need;
    return `<li class="cafe__row"><div><b>${t('Hire a person')}</b><span>${t('{n} hired · +{p} % income each', { n: state.staff, p: Math.round(E.staffBonus(state) * 100) })}</span></div>
      <button type="button" data-cafe-hire${can(E.staffCost(state))}>${t('Hire')} · ${E.format(E.staffCost(state))}</button></li>
    <li class="cafe__row"><div><b>${t('Buy a closed café')}</b><span>${t('{n} reopened as branches · income ×{x} each', { n: state.branches, x: BRANCH.mult })}${short ? ` · ${t('needs {n} people', { n: need })}` : ''}</span></div>
      <button type="button" data-cafe-branch${short ? ' disabled' : can(E.branchCost(state))}>${t('Buy')} · ${E.format(E.branchCost(state))}</button></li>`;
  }

  /* ---- The upgrade tree --------------------------------------------------- */
  // What an upgrade does, in words.
  const gives = ([kind, x]) => ({
    stations: () => t('Stations earn ×{x}', { x }),
    orders: () => t('Orders pay ×{x}', { x }),
    tips: () => t('Tips ×{x}', { x }),
    staff: () => t('Each person adds ×{x}', { x }),
    prices: () => t('Stations cost {n} % less', { n: Math.round((1 - x) * 100) }),
    away: () => t('Income while away ×{x}', { x }),
    hours: () => t('Hours away that count ×{x}', { x }),
  })[kind]();
  // One upgrade and, under it, the ones that need it.
  function techNode(d) {
    const own = E.hasTech(state, d.id), open = E.canTech(state, d.id);
    const kids = TECH.filter((x) => x.needs === d.id);
    return `<li><button type="button" class="cafe__node${own ? ' is-owned' : open ? '' : ' is-locked'}" data-tech="${d.id}"${open && state.coins >= d.price ? '' : ' disabled'}>
      <b>${t(d.name)}</b><span>${gives(d.gives)}</span><i>${own ? t('Bought') : E.format(d.price)}</i></button>${kids.length ? `<ul>${kids.map(techNode).join('')}</ul>` : ''}</li>`;
  }
  const techRow = () => `<li class="cafe__row is-card"><div><b>${t('Upgrades')}</b><span>${t('{n} of {all} bought', { n: state.tech.length, all: TECH.length })}</span></div>
      <button type="button" data-cafe-lab>${t('Open')}</button></li>`;

  /* ---- Achievements --------------------------------------------------------- */
  const featBonus = (n) => t('+{n} % income', { n: Math.round(n * FEAT.bonus * 100) });
  const featRow = () => `<li class="cafe__row is-card"><div><b>${t('Achievements')}</b><span>${t('{n} of {all} reached', { n: state.feats.length, all: FEATS.length })} · ${featBonus(state.feats.length)}</span></div>
      <button type="button" data-cafe-hall>${t('Open')}</button></li>`;
  let featTimer = 0;
  // One was reached: it shows by the coins for a while.
  function cheer(id) {
    const d = FEATS.find((x) => x.id === id);
    featEl.textContent = `${t('Achievement')}: ${t(d.name)} · ${featBonus(1)}`;
    featEl.hidden = false;
    clearTimeout(featTimer);
    featTimer = setTimeout(() => { featEl.hidden = true; }, FEAT_SHOWN * 1000);
    hooks.feat?.();
  }
  // Grants what the state has reached since the last look.
  function feats() {
    const got = E.checkFeats(state);
    got.forEach(cheer);
    if (got.length) store(state);
  }

  /* ---- Scenes ------------------------------------------------------------------ */
  // The scenes a save can have played, in the order of the story: the opening, then the call
  // of each company up to the one it is on.
  function sceneList() {
    const list = [{ id: 'opening', scene: SCENES.opening, title: t(SCENES.opening.title) }];
    // Company by company, in the order they come: the regular, then the call.
    for (let level = 0; level <= state.rival.level; level++) {
      const scene = faceOf(level);
      list.push({ id: `face:${level}`, scene, title: t(scene.title) });
      list.push({ id: E.callId(state, level), scene: callFor(level), title: t('A call from {name}', { name: E.rivalName(state, level) }) });
    }
    list.push({ id: 'endless', scene: SCENES.endless, title: t(SCENES.endless.title) });
    for (const [kind, scene] of Object.entries({ ...BETO_SAYS, ...GUEST_SAYS })) list.push({ id: `beto:${kind}`, scene, title: t(scene.title) });
    for (const [kind, scene] of Object.entries(SCENES.advice)) list.push({ id: `anselmo:${kind}`, scene, title: t(scene.title) });
    return list.filter((x) => E.sawScene(state, x.id));
  }
  // Play a scene over the kitchen. The mouse is freed, the order in hand does not count the
  // time it takes, and the stations go on. `id` is saved with the answer; none when read again.
  function tell(scene, id, then) {
    if (talk.open()) return false;
    if (scene.sfx) hooks.sfx?.(scene.sfx);        // a sound of its own (story.js)
    shop.hidden = true; vault.hidden = true; lab.hidden = true; hall.hidden = true; tales.hidden = true; freight.hidden = true; bar.hidden = true; chain.hidden = true;
    if (!filming) document.exitPointerLock?.();        // in a film the game keeps it (world.js › begin)
    const t0 = performance.now();
    talk.play(scene).then((reply) => {
      if (order) order.t0 += performance.now() - t0;
      // Yes to an offer: a false ending. The call is not kept as answered, so the phone rings again.
      if (id && scene.yes && reply === scene.yes) { if (E.grant(state, 'sold')) { cheer('sold'); store(state); } soldOut(); draw(); return; }
      if (id && E.seeScene(state, id, reply)) { E.sceneAnswered(state, id, reply); store(state); }
      if (then) then(); else hooks.lock?.();
      draw();
    });
    return true;
  }
  // A scene with its film round it (idle/world.js): the camera leaves the player, the scene is
  // played, the camera comes back. With no kitchen to film (hooks.film), only the scene.
  let filming = false;
  function film(name, scene, id) {
    if (filming || talk.open()) return;
    if (!hooks.film) { tell(scene, id); return; }
    filming = true;
    shop.hidden = true; vault.hidden = true; lab.hidden = true; hall.hidden = true; tales.hidden = true; freight.hidden = true; bar.hidden = true; chain.hidden = true;
    Promise.resolve(hooks.film(name, () => new Promise((done) => { if (!tell(scene, id, done)) done(); }))).finally(() => { filming = false; if (E.sawScene(state, 'pact:end')) theEnd(); else hooks.lock?.(); });
  }
  // The contract, signed: every few orders served it takes something else away, and then the player.
  let pactOrders = 0;
  const pactStage = () => (E.pact(state) ? [1, 2, 3].filter((n) => E.sawScene(state, `pact:${n}`)).length : 0);
  function pactStep() {
    if (E.sawScene(state, 'pact:end')) { theEnd(); return; }
    if (pactOrders < PACT.every) return;
    const n = pactStage();
    pactOrders = 0;
    if (n < SCENES.pact.length) tell(SCENES.pact[n], `pact:${n + 1}`);
    else film('replaced', SCENES.replaced, 'pact:end');
  }
  // The last card: the café goes on without the player. All that is left is to start again.
  const endEl = document.createElement('div');
  endEl.className = 'ending';
  endEl.hidden = true;
  root.append(endEl);
  function theEnd() {
    if (!endEl.hidden) return;
    endEl.innerHTML = `<div class="ending__card"><h2>${t('The end')}</h2><p>${t('You signed. The café is still open. It does not need you.')}</p><button class="kitchen__text-btn" type="button" data-cafe-again>${t('Start again from the first day')}</button></div>`;
    endEl.hidden = false;
    document.exitPointerLock?.();
    endEl.querySelector('button').focus();
  }
  // The false ending: the offer on the phone, taken. One button, back to before the call.
  function soldOut() {
    endEl.innerHTML = `<div class="ending__card"><h2>${t('Now you serve coffee without coffee')}</h2><p>${t('You said yes. By the end of the week the sign over the door is his, and so is the recipe: two pumps of something clear in every cup. The queue has never been longer.')}</p><button class="kitchen__text-btn" type="button" data-cafe-unsell>${t('Go back to before the call')}</button></div>`;
    endEl.hidden = false;
    document.exitPointerLock?.();
    endEl.querySelector('button').focus();
  }
  endEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-unsell]')) { endEl.hidden = true; ringing = 0; hooks.lock?.(); return; }
    if (!e.target.closest('[data-cafe-again]')) return;
    endEl.hidden = true;
    pactOrders = 0;
    erase();
    startOver(E.newState());
    hooks.lock?.();
  });
  // Each kind of thing that can be bought, and whether the café has one (story.js › SCENES.advice).
  const ADVICE = {
    rig: () => state.methods.some((m) => m.rig), station: () => state.methods.some((m) => m.n > 0),
    hire: () => state.staff > 0, tech: () => state.tech.length > 0, machine: () => state.machine.model > 0,
    freight: () => LOGISTICS.lines.some((d) => E.logisticsLevel(state, d.id) > 0), branch: () => state.branches > 0, cafe: () => state.locals.length > 0,
  };
  // What a save already has needs no word about it: only what is bought from now on.
  // Nor does a save that is already past the call of this company (it comes later than the regular):
  // that scene is left in the story card, to be read there.
  function adviceKnown() {
    if (SCENES_OFF) return;
    for (const [kind, has] of Object.entries(ADVICE)) if (has()) E.seeScene(state, `anselmo:${kind}`);
    if (!state.rival.bought && E.sawScene(state, `call:${state.rival.level}`)) E.seeScene(state, `face:${state.rival.level}`);
  }
  adviceKnown();
  // The first of a kind was just bought: Don Anselmo says in a line what it is for, from his old
  // table once he is back at it, and until then on a card of his.
  function advice() {
    const kind = Object.keys(ADVICE).find((k) => ADVICE[k]() && !E.sawScene(state, `anselmo:${k}`));
    if (!kind) return false;
    const scene = SCENES.advice[kind];
    return tell(E.sawScene(state, 'anselmo:hello') ? scene : { ...scene, lines: [[NOTE, SCENES.card], ...scene.lines] }, `anselmo:${kind}`);
  }
  // A regular gives a face to what the company does, once the player holds a share of its market.
  const faceOf = (level) => SCENES.faces[level % SCENES.faces.length];
  function face() {
    const id = `face:${state.rival.level}`;
    if (state.rival.bought || state.rival.paid || E.pact(state) || E.sawScene(state, id) || E.marketShare(state) < RIVAL.face) return false;
    return tell(faceOf(state.rival.level), id);
  }
  // The player walks up to somebody and talks (game.js › use).
  const toldOn = {};          // the day on which each regular last had something new to say
  function talkTo(who) {
    if (talk.open() || filming) return false;
    if (who === 'rosa' && !E.sawScene(state, 'rosa:back')) return false;      // she has not asked for the bar yet
    // A regular: the first talk once; after it, a line that goes with the water.
    const regular = REGULARS[who];
    if (regular) {
      if (!E.sawScene(state, `${who}:hello`)) return tell(regular.first, `${who}:hello`);
      if (who === 'carmen' && E.refused(state) && !E.sawScene(state, 'carmen:list')) return tell(SCENES.carmenList, 'carmen:list');
      const share = E.marketShare(state);
      // What they have to say as the market turns: in order, once each, and one a day at most.
      const next = (regular.talks ?? []).findIndex((_, i) => !E.sawScene(state, `${who}:talk:${i}`));
      if (next >= 0 && toldOn[who] !== state.shift.day && (state.rival.level > 0 || state.rival.bought || share >= TALKS[next])) {
        toldOn[who] = state.shift.day;
        return tell(regular.talks[next], `${who}:talk:${next}`, () => { say(t('A talk with a regular: reputation +{n}', { n: E.heard(state) })); store(state); hooks.lock?.(); });
      }
      const lines = state.rival.bought ? regular.won : share >= SEA_CLEAN ? regular.clean : share >= SEA_MID ? regular.mid : regular.dirty;
      return tell(lines[Math.floor(Math.random() * lines.length)], null);
    }
    if (who !== 'beto') return false;
    if (!E.sawScene(state, 'beto:hello')) return tell(BETO_HELLO.first, 'beto:hello');
    if (E.refused(state) && !E.sawScene(state, 'beto:count')) return tell(SCENES.betoCount, 'beto:count');
    return tell(BETO_HELLO.again[Math.floor(Math.random() * BETO_HELLO.again.length)], null);
  }
  /* ---- The day --------------------------------------------------------------------- */
  const PART_SAYS = { morning: 'Morning: the street is in a hurry, and orders pay more.', afternoon: 'Afternoon: nobody is in a hurry. Customers wait longer.', evening: 'Evening: people talk about what they drank. A whole tip gives more reputation.', night: 'Night: few come in, and not all of them are people. Every order gives twice the reputation.' };
  const cards = [shop, vault, lab, hall, tales, freight, bar, chain, books];
  function day(dt) {
    if (E.dayTick(state, dt)) say(t(PART_SAYS[E.dayPart(state).id]));
    if (state.dirt.length && E.seeScene(state, 'dirt:first')) say(t('The room gets dirty as the day goes by. Look at what they left and press E to clean it.'));
    if (E.dirtComplaint(state)) grumble();
    // Closing waits for the hands to be free and for every other card to be put away.
    if (E.dayOver(state) && !order && cards.every((c) => c.hidden) && !(cleaning && (state.dirt.length || performance.now() - wipedAt < WIPED))) closing();
  }
  // The café opened with the dirt of the day before: somebody says so, and it is a complaint.
  function grumble() {
    const n = (state.shift.day + state.shift.sour) % DIRT_SAYS.length, text = t(DIRT_SAYS[n]);
    if (hooks.grumble?.(text, guestOf(n))) overhear(DIRT_SAYS[n], 'table');
    say(`${t('A customer complains: “{text}”', { text })} ${t('It goes down as a complaint for when the till is counted.')}`);
  }
  let wipedAt = 0;
  // Something the day left is cleaned (game.js › use).
  function wipe(at) {
    const stale = E.staleDirt(state);
    if (!E.cleanUp(state, at)) return false;
    wipedAt = performance.now();
    if (stale && !E.staleDirt(state)) say(t('Nothing of yesterday is left. The customers have no more to complain about.'));
    else if (!state.dirt.length) say(t('The room is clean.'));
    store(state);
    draw();
    return true;
  }
  let booksAt = 0;
  function closing() {
    booksAt = performance.now();
    cleaning = false;
    const left = state.dirt.length, may = Math.min(left, DIRT.most);
    const x = state.shift, goal = E.dayGoal(state), won = E.dayWon(state);
    const row = (name, value) => `<li class="cafe__row"><div><b>${name}</b></div><i>${value}</i></li>`;
    books.innerHTML = `
      <h2 class="cafe__title">${t('Day {n}: the till is counted', { n: x.day })}</h2>
      <ul class="cafe__rows">
        ${row(t('Orders served'), x.served)}
        ${row(t('Perfect orders'), x.perfect)}
        ${row(t('Customers who left'), x.lost)}
        ${x.sour ? row(t('Complaints about the dirt'), x.sour) : ''}
        ${row(t('Complaints and claims'), E.complaints(state) ? `${E.complaints(state)} · ${t('reputation −{n}', { n: E.complaintCost(state) })}` : 0)}
        ${row(t('Coins from orders'), E.format(x.coins))}
        ${row(t('Tips'), E.format(x.tips))}
        ${row(t('Left to clean'), left)}
      </ul>
      <p class="cafe__note">${won ? t('The aim of the day was {goal} orders. Done: +{coins} coins, reputation +{rep}.', { goal, coins: E.format(E.dayPrize(state)), rep: DAY.prize.rep }) : t('The aim of the day was {goal} orders. Nothing is lost: tomorrow you open again.', { goal })}</p>
      ${left ? `<p class="cafe__note is-warning">${t(may === 1 ? 'The room is dirty. Leave it like this and tomorrow it can cost you a complaint.' : 'The room is dirty. Leave it like this and tomorrow it can cost you {n} complaints.', { n: may })}</p>` : ''}
      ${E.canNight(state) ? `<p class="cafe__note">${t('The night shift: the café stays open a while longer with most of its lamps out. Few come in and they are a stranger lot, with more infiltrators among them, and every order gives ×{x} reputation.', { x: NIGHT.rep })}</p>` : ''}
      <div class="cafe__foot">${left ? `<button class="kitchen__text-btn" type="button" data-cafe-clean>${t('Clean first')}</button>` : ''}<button class="kitchen__text-btn" type="button" data-cafe-tomorrow>${t(left ? 'Leave it and open the next day' : 'Open the next day')}</button>${E.canNight(state) ? ` <button class="kitchen__text-btn" type="button" data-cafe-night>${t('Stay open: the night shift')}</button>` : ''}</div>`;
    books.hidden = false;
    document.exitPointerLock?.();
    books.querySelector('button').focus();
  }
  // Back to the room to clean it. The card comes again once nothing is left, or when it is asked for.
  function cleanFirst() {
    if (books.hidden) return false;
    books.hidden = true;
    cleaning = true;
    hooks.click?.();
    hooks.closing?.();
    draw();
    return false;
  }
  // What the card does when it is put away without choosing: a dirty room is cleaned first.
  const putAway = () => (state.dirt.length ? cleanFirst() : tomorrow());
  // The till is counted and the day turns. With a kitchen to film, the night is seen first: the
  // lights go out and the owner goes home (idle/world.js › goHome), the whole of it on the first
  // day and every fifth one. True: a film has begun, and it gives the mouse back when it ends.
  function tomorrow() {
    if (books.hidden) return false;
    books.hidden = true;
    hooks.click?.();
    let turned = false;
    const turn = () => {
      if (turned) return;
      turned = true;
      const { won, prize } = E.closeDay(state);
      growerIn = false; lulled = false;
      fillRail();               // ...and the day's again in the morning
      if (won) { float('+' + E.format(prize)); hooks.feat?.(); }
      say(t(state.dirt.length ? 'Morning: yesterday’s dirt is still here, and the customers are about to see it. Clean it before they complain.' : PART_SAYS.morning));
      store(state);
      draw();
      hooks.opened?.();
    };
    if (!hooks.film || filming || SCENES_OFF) { turn(); return false; }
    filming = true;
    const long = state.shift.day % 5 === 1;
    Promise.resolve(hooks.film(long ? 'closing' : 'closingShort', async () => turn())).finally(() => { turn(); filming = false; hooks.lock?.(); });
    return true;
  }
  // The café stays open after the evening (the upgrade «Night shift»): one more part of the day, with
  // most of the lamps out (config.js › NIGHT). True: a film has begun, as in `tomorrow`.
  function stayOpen() {
    if (books.hidden || !E.canNight(state)) return false;
    books.hidden = true;
    hooks.click?.();
    let turned = false;
    const turn = () => {
      if (turned) return;
      turned = true;
      E.startNight(state);
      fillRail();               // the rail is the night's at once
      growerIn = false;
      say(t(PART_SAYS.night));
      store(state);
      draw();
    };
    if (!hooks.film || filming || SCENES_OFF) { turn(); return false; }
    filming = true;
    Promise.resolve(hooks.film('nightfall', async () => turn())).finally(() => { turn(); filming = false; hooks.lock?.(); });
    return true;
  }
  books.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-clean]')) { if (!cleanFirst()) hooks.lock?.(); }
    else if (e.target.closest('[data-cafe-night]')) { if (!stayOpen()) hooks.lock?.(); }
    else if (e.target.closest('[data-cafe-tomorrow]') && !tomorrow()) hooks.lock?.();
  });

  // Something the closed years left in the room is cleared away, for good.
  const tidied = () => Object.keys(state.scenes).filter((id) => id.startsWith('tidy:')).map((id) => id.slice(5));
  function tidy(name) {
    if (!E.seeScene(state, `tidy:${name}`)) return false;
    store(state);
    if (!opens()) say(E.sawScene(state, OPENED) || SCENES_OFF ? t('Cleared away. The room breathes a little.')
      : toClear() ? t('Cleared away. Left before opening: {n}.', { n: toClear() }) : t('The room is clean. With no light, nobody will come in yet.'));
    hooks.opened?.();          // the card counts what is left
    return true;
  }
  // A game from before the café's people came back one by one: they are there, as they were.
  const settled = () => {
    if (!(E.sawScene(state, 'beto:hello') || state.locals.length) || E.sawScene(state, 'beto:back')) return;
    E.seeScene(state, 'tomas:back'); E.seeScene(state, 'beto:back'); E.seeScene(state, 'rosa:back');
  };
  // The shutters of the room's window are opened, once and for good: a film of what is outside.
  function openWindow() {
    if (filming || talk.open() || E.sawScene(state, 'window')) return false;
    film('window', SCENES.window, 'window');
    return true;
  }
  // After the rival's word on the television, somebody at a table has something to say about it.
  function gossip() {
    const n = Math.floor(Math.random() * GOSSIP.length), name = E.rivalName(state);
    // Its recording is listed with the name in it (tools/voice/lines.mjs).
    const shown = hooks.gossip?.(t(GOSSIP[n], { name }), guestOf(n));
    if (shown) overhear(GOSSIP[n].replace('{name}', name), 'table');
    return shown;
  }
  // The phone of the bar: Hugo Brandt calls once the news of PHONE.news has come. It rings
  // for a while; a call not taken counts as one answered with nothing (-1).
  let ringing = 0, ringIn = 0;
  const callDue = () => !state.rival.bought && newsCount() > PHONE.news && !E.sawScene(state, E.callId(state));
  function phone(dt) {
    if (!callDue()) { ringing = 0; return; }
    if (ringing <= 0) { ringing = PHONE.rings; ringIn = 0; }
    else if ((ringing -= dt) <= 0) { E.seeScene(state, E.callId(state), -1); store(state); return; }
    if ((ringIn -= dt) <= 0) { ringIn = PHONE.every; hooks.phone?.(); }
  }
  function pickUp() {
    if (ringing <= 0 || !callDue()) return;
    ringing = 0;
    tell(callFor(state.rival.level), E.callId(state));
  }
  /* ---- Sabotages and Beto's logistics ------------------------------------------ */
  // The line by the coins: Beto's warning, then what is happening and how it is answered.
  function sabotageLine() {
    const x = state.sabotage;
    if (!x) return '';
    const s = Math.ceil(x.warn > 0 ? x.warn : x.left), rival = E.rivalName(state);
    const name = x.method >= 0 ? t(METHODS[x.method].name) : '';
    if (x.warn > 0) return {
      reviews: () => t('Beto: fake reviews of the café go up in {s} s', { s }),
      supply: () => t('Beto: they cut the supply of {name} in {s} s', { name, s }),
      blackout: () => t('Beto: they cut the power in {s} s. Have something for the flame at hand', { s }),
      inspector: () => t('Beto: a bought inspector is here in {s} s', { s }),
      prices: () => t('Beto: {name} starts a price war in {s} s', { name: rival, s }),
      locals: () => t('Beto: trouble at your branches, in {s} s', { s }),
    }[x.kind]();
    return {
      reviews: () => t('Fake reviews: no tips · {n} of {all} flawless orders to bury them · {s} s', { n: x.done, all: SABOTAGE.reviews.orders, s }),
      supply: () => `${t('Supply cut: the {name} stations are stopped · {s} s', { name, s })} · ${t('K: Beto takes the other road for {coins}', { coins: E.format(E.sabotagePrice(state)) })}`,
      blackout: () => t('Blackout: only the flame brews, and its orders pay ×{x} · {s} s', { x: SABOTAGE.blackout.pay, s }),
      inspector: () => `${t('The inspector is writing a fine of {coins} · {s} s', { coins: E.format(E.fine(state)), s })} · ${state.proofs ? t('K: show him a proof') : t('no proof to show him')}`,
      prices: () => t('Price war: {name} opens cafés ×{x} faster · {s} s · buy a closed café or serve the special', { name: rival, x: SABOTAGE.prices.speed, s }),
      locals: () => `${t('Trouble at your branches: no rent comes in · {s} s', { s })} · ${t('K: send Beto round')}`,
    }[x.kind]();
  }
  // Beto comes in with a sack from the grower's best lot: the next orders are brewed from it.
  function bringLot(orders = LOT.orders) {
    lot = orders;
    lotIn = lotGap();
    if (lot > 0) { growerIn = !E.nightOn(state); say(t('Beto: “A sack from the best lot of the grower. It will not last: {n} orders.”', { n: lot })); hooks.lot?.(); }
    draw();
    return lot;
  }
  let saidTimer = 0;
  function say(text) {
    proofEl.textContent = text;
    proofEl.hidden = false;
    clearTimeout(saidTimer);
    saidTimer = setTimeout(() => { proofEl.hidden = true; }, SAID_SHOWN * 1000);
  }
  // How the last one ended.
  function sabotageOver(x) {
    if (x.kind === 'inspector') say(x.answered ? t('The inspector left without his fine. The proof is spent.') : t('The inspector fined the café {coins} coins.', { coins: E.format(x.fined ?? 0) }));
    else say(x.answered ? t('Sabotage answered: a proof for the file · {n} kept', { n: state.proofs }) : t('The sabotage is over.'));
    if (x.fined > 0) float('−' + E.format(x.fined), 'spend');
    if (x.answered) hooks.feat?.();
    store(state);
  }
  // The clock of the sabotages: only while the café is played. Beto rings as he warns; the
  // first time a kind comes he explains it in a scene.
  function sabotage(dt, rand) {
    const what = E.sabotageTick(state, dt, rand);
    if (what === 'warned') {
      hooks.phone?.();
      const id = `beto:${state.sabotage.kind}`;
      if (!SCENES_OFF && !E.sawScene(state, id)) tell(BETO_SAYS[state.sabotage.kind], id);
    } else if (what === 'ended') sabotageOver(state.last);
    return what;
  }
  // K, or a click on the line: pay Beto's other road, or show the inspector a proof.
  function answer() {
    const had = state.coins, x = state.sabotage;
    if (!E.answerSabotage(state)) return false;
    hooks.click?.();
    if (had > state.coins) bought(had);
    // It ends on the next tick of its clock: say so now.
    state.sabotage = null; state.sabotageIn = E.sabotageGap(state);
    sabotageOver(x);
    draw();
    return true;
  }
  const active = (kind) => E.active(state, kind);
  // A sabotage is past its warning and not over.
  const underway = () => Boolean(state.sabotage) && E.active(state, state.sabotage.kind);
  const levels = () => LOGISTICS.lines.reduce((n, d) => n + E.logisticsLevel(state, d.id), 0);
  const freightRow = () => `<li class="cafe__row is-card"><div><b>${t('Logistics')}</b><span>${t('{n} of {all} levels', { n: levels(), all: LOGISTICS.lines.length * LOGISTICS.levels })} · ${t(state.proofs === 1 ? '{n} proof kept' : '{n} proofs kept', { n: state.proofs })}</span></div>
      <button type="button" data-cafe-freight>${t('Open')}</button></li>`;
  // What a line gives at the level it is on.
  const lineGives = (id) => ({
    routes: () => t('Stations earn +{n} %', { n: Math.round((E.routesMult(state) - 1) * 100) }) + (E.robotCrews(state) ? ` · ${t(E.robotCrews(state) === 1 ? 'the robots of {n} tower carry boxes for Beto: one level more' : 'the robots of {n} towers carry boxes for Beto: one level more each', { n: E.robotCrews(state) })}` : ''),
    stock: () => t('Supply cuts and blackouts last {n} % less', { n: Math.round((1 - E.stockShare(state)) * 100) }),
    eyes: () => t('{s} s of warning before a sabotage', { s: E.warning(state) }),
  })[id]();
  function freightRows() {
    return LOGISTICS.lines.map((d) => {
      const price = E.logisticsCost(state, d.id), need = E.logisticsRep(state, d.id), short = price !== null && E.repLevel(state) < need;
      return `<li class="cafe__row"><div><b>${t(d.name)} · ${t('level {n} of {all}', { n: E.logisticsLevel(state, d.id), all: LOGISTICS.levels })}</b><span>${lineGives(d.id)}${short ? ` · ${t('needs reputation {n}', { n: need })}` : ''}</span></div>
        <button type="button" data-freight="${d.id}"${price !== null && !short && state.coins >= price ? '' : ' disabled'}>${price === null ? t('Full') : `${t('Buy')} · ${E.format(price)}`}</button></li>`;
    }).join('');
  }

  /* ---- Who orders ------------------------------------------------------------------ */
  const cond = (g) => GUESTS.conds.find((c) => c.id === g?.cond) ?? null;
  // What a ticket says of who ordered: the critic shows, the condition shows, the infiltrator does not.
  const tag = (g) => (g?.kind === 'critic' ? t('Critic') : g?.kind === 'taste' ? t('Cup test') : cond(g) ? t(cond(g).name) : '');
  // The three things to see in a customer: [as a person does it, as a robot does it].
  const signs = () => [
    [t('Blinks. Looks at the pastries.'), t('Has not blinked once.')],
    [t('Asks for the usual, not too hot.'), t('Asks for exactly 36 millilitres.')],
    [t('Looks for coins after hearing the price.'), t('Holds the exact coins before hearing the price.')],
  ];
  function lookText() {
    const g = front();
    if (!looking || !g) return '';
    return `<b>${t('The customer in front')}</b><ul>${signs().map((pair, k) => `<li>${pair[g.signs[k] ? 1 : 0]}</li>`).join('')}</ul><span>${t('Two odd things: it is not a person.')} · ${t('N: turn away · V: close')}</span>`;
  }
  // Tired of waiting: the customer in hand leaves without paying.
  function patience(now) {
    const pars = waits();
    if (!order || pars === null || talk.open()) return;
    if ((now - order.t0) / 1000 <= pars * E.guestPar(state, order.i, order.g)) return;
    const tasting = state.duel.left > 0;
    E.walkOut(state);
    gone();
    const line = `${t('The customer got tired of waiting and left without paying.')} ${t('It goes down as a complaint for when the till is counted.')}`;
    say(tasting ? `${line} ${t('The tasting is lost.')}` : line);
    // The next order waits on the screen until it is taken: its clock does not start by itself.
    hooks.hold?.(line);
  }
  // The clock of the order in hand: the share of the customer's patience that is left, 1 to 0; null with no clock.
  function clock(now = performance.now()) {
    const pars = waits();
    if (!order || pars === null) return null;
    return Math.max(0, 1 - (now - order.t0) / 1000 / (pars * E.guestPar(state, order.i, order.g)));
  }
  let clockShown = -1;
  function drawClock() {
    const left = hud.hidden || off ? null : clock();
    const step = left === null ? -1 : Math.ceil(left * 100);
    if (step === clockShown) return;
    clockShown = step;
    clockEl.hidden = left === null;
    if (left === null) return;
    clockEl.dataset.state = left > 0.5 ? 'calm' : left > 0.25 ? 'uneasy' : 'cross';
    clockEl.firstElementChild.style.width = `${step}%`;
  }

  /* ---- The cafés left behind ------------------------------------------------------ */
  const cafes = (n) => t(n === 1 ? '{n} café' : '{n} cafés', { n });
  const folk = (n) => t(n === 1 ? '{n} person' : '{n} people', { n });
  const placeName = (k) => { const at = E.cafePlace(k); return `${t(CITY.districts[at.district].name)}${at.number > 1 ? ` ${at.number}` : ''}`; };
  const chainRow = () => `<li class="cafe__row is-card"><div><b>${t('The city')}</b><span>${t('{n} of {all} districts are yours', { n: Math.floor(E.cityHeld(state)), all: CITY.districts.length })}${state.locals.length ? ` · ${cafes(state.locals.length + 1)} · ${t('{rate} a second of rent', { rate: perSecond(E.rent(state)) })}` : ''}</span></div>
      <button type="button" data-cafe-chain>${t('Map · M')}</button></li>`;
  // The café played now, then those left behind, the newest first: it is the one that pays most.
  function localRows() {
    const here = `<li class="cafe__row is-done"><div><b>${placeName(state.locals.length)}</b><span>${t('You are here')} · ${t('{rate} a second', { rate: perSecond(E.stationIncome(state)) })} · ${folk(state.staff)}</span></div><i>●</i></li>`;
    return here + state.locals.map((x, at) => `<li class="cafe__row${x.lead ? '' : ' is-cafe'}"><div><b>${placeName(at)}</b><span>${t('{rate} a second of rent', { rate: perSecond(E.localRent(state, x)) })} · ${folk(x.staff)} · ${x.lead ? t('{name} is in charge', { name: E.cafePlace(at).lead }) : t('nobody in charge: it pays half')}</span></div>
        ${x.lead ? '<i>✓</i>' : `<button type="button" data-lead="${at}"${state.staff > 0 ? '' : ' disabled'}>${t('Send one of your people')}</button>`}</li>`).reverse().join('');
  }
  /* The map: eight districts on a lattice of crooked streets, a river across. A district is
     warm as far as the market share has taken it. Lights: yours warm (the one played now with
     a ring), the rival's white and nameless; a red ring where there is trouble. */
  const LATTICE = [
    [[0, 0], [104, 0], [196, 0], [306, 0], [400, 0]],
    [[0, 110], [92, 128], [208, 112], [296, 130], [400, 118]],
    [[0, 240], [108, 240], [192, 240], [304, 240], [400, 240]],
  ];
  const block = (d) => { const r = Math.floor(d / 4), c = d % 4; return [LATTICE[r][c], LATTICE[r][c + 1], LATTICE[r + 1][c + 1], LATTICE[r + 1][c]]; };
  const middle = (d) => block(d).reduce(([x, y], [px, py]) => [x + px / 4, y + py / 4], [0, 0]);
  // The n-th light of a district: a loose spiral round its middle.
  const spot = (d, n, turn = 0) => { const [x, y] = middle(d), a = n * 2.4 + turn, far = 9 + 7 * Math.sqrt(n); return [x + Math.cos(a) * far * 1.5, y + 8 + Math.sin(a) * far]; };
  function mapSvg() {
    const held = E.cityHeld(state), all = CITY.districts.length, now = state.locals.length;
    const trouble = underway(), rentStopped = active('locals');
    const blocks = CITY.districts.map((d, k) => {
      const points = block(k).map((p) => p.join(',')).join(' '), mine = Math.max(0, Math.min(1, held - k)), [x, y] = middle(k);
      return `<polygon class="city__block" points="${points}"/><polygon class="city__mine" points="${points}" style="opacity:${mine.toFixed(2)}"/><text class="city__name" x="${x.toFixed(0)}" y="${(y - 38).toFixed(0)}">${t(d.name)}</text>`;
    }).join('');
    // The rival: white lights in the districts not yet yours, the farthest first.
    const theirs = Math.min(CITY.rivalDots, Math.floor(E.rivalCafes(state))), cold = all - Math.min(all - 1, Math.floor(held));
    const rival = state.rival.bought ? '' : Array.from({ length: theirs }, (_, n) => { const [x, y] = spot(all - 1 - (n % cold), 2 + Math.floor(n / cold), 1.3); return `<circle class="city__rival" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`; }).join('');
    const tower = state.rival.bought ? '' : (() => { const [x, y] = middle(all - 1); return `<rect class="city__tower" x="${(x + 34).toFixed(0)}" y="${(y - 26).toFixed(0)}" width="9" height="26"/><title>${E.rivalName(state)}</title>`; })();
    const count = new Map();
    const light = (k, cls, label) => { const d = E.cafePlace(k).district, n = count.get(d) ?? 0; count.set(d, n + 1); const [x, y] = spot(d, n); return `<circle class="city__cafe ${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${cls.includes('is-here') ? 5 : 3.6}"><title>${label}</title></circle>`; };
    const mine = state.locals.map((x, at) => light(at, `${x.lead ? '' : 'is-alone'}${rentStopped ? ' is-trouble' : ''}`, `${placeName(at)} · ${t('{rate} a second of rent', { rate: perSecond(E.localRent(state, x)) })}`)).join('')
      + light(now, `is-here${trouble && !rentStopped ? ' is-trouble' : ''}`, `${placeName(now)} · ${t('You are here')}`);
    return `<svg class="city" viewBox="0 0 400 240" role="img" aria-label="${t('Map of the city')}"><rect class="city__ground" width="400" height="240"/>${blocks}<path class="city__river" d="M0 ${LATTICE[1][0][1]} L${LATTICE[1].slice(1).map((p) => p.join(' ')).join(' L')}"/>${tower}${rival}${mine}</svg>`;
  }

  /* ---- The coffee machine --------------------------------------------------------- */
  // The floor upstairs (config.js › UPSTAIRS): what it gives open, or the machine it is waiting for.
  const upstairsText = () => (E.upstairsNeeds(state) === null ? t('This café has no floor upstairs. The next one will.')
    : E.upstairsOpen(state) ? t('Open: every station earns +{n} % and the rail holds one more order.', { n: Math.round((UPSTAIRS.income - 1) * 100) })
      : t('Shut: it opens with the {name} on the bar.', { name: t(MACHINES[E.upstairsNeeds(state)].name) }));
  const upstairsWord = () => (E.upstairsNeeds(state) === null ? '' : ` · ${t(E.upstairsOpen(state) ? 'upstairs open' : 'upstairs shut')}`);
  const machineRow = () => `<li class="cafe__row is-card"><div><b>${t('Coffee machine')}</b><span>${t(MACHINES[state.machine.model].name)} · ${t('{n} of {all} fittings', { n: state.machine.fittings, all: MACHINE.fittings.length })}${upstairsWord()}</span></div>
      <button type="button" data-cafe-bar>${t('Open')}</button></li>`;
  // What a model adds to the one before it, in words.
  function machineGives(k) {
    const d = MACHINES[k], was = MACHINES[k - 1] ?? { par: 1, pay: 1, forgive: 0 }, out = [];
    if (d.par > was.par) out.push(t('{n} % more time before the tip falls', { n: Math.round((d.par - 1) * 100) }));
    if (d.pay > was.pay) out.push(t('Orders pay ×{x}', { x: d.pay }));
    if (d.forgive > was.forgive) out.push(t('The full tip allows one mistake'));
    return out.join(' · ');
  }
  function machineRows() {
    const now = state.machine.model;
    const models = MACHINES.map((d, k) => {
      const gives = machineGives(k);
      const head = `<div><b>${t(d.name)}</b><span>${t(d.text)}${gives ? ` · ${gives}` : ''}</span></div>`;
      if (k <= now) return `<li class="cafe__row${k === now ? ' is-done' : ' is-locked'}">${head}<i>${k === now ? t('On the bar') : '✓'}</i></li>`;
      if (k > now + 1) return `<li class="cafe__row is-locked">${head}<i>${t('reputation {n}', { n: d.rep })}</i></li>`;
      const price = E.machineCost(state), open = E.machineOpen(state);
      return `<li class="cafe__row">${head}<button type="button" data-machine${open && state.coins >= price ? '' : ' disabled'}>${open ? `${t('Buy')} · ${E.format(price)}` : t('needs reputation {n}', { n: d.rep })}</button></li>`;
    }).join('');
    const next = E.fittingCost(state);
    const fits = MACHINE.fittings.map((d, k) => {
      const own = k < state.machine.fittings, due = k === state.machine.fittings;
      return `<li class="cafe__row${own ? ' is-done' : due ? '' : ' is-locked'}"><div><b>${t(d.name)}</b><span>${t('{n} % more time before the tip falls', { n: Math.round(MACHINE.fitPar * 100) })}</span></div>
        ${own ? '<i>✓</i>' : due ? `<button type="button" data-fitting${state.coins >= next ? '' : ' disabled'}>${t('Buy')} · ${E.format(next)}</button>` : '<i></i>'}</li>`;
    }).join('');
    const upstairs = `<li class="cafe__row is-cafe" data-upstairs="${E.upstairsOpen(state) ? 'open' : E.upstairsNeeds(state) === null ? 'none' : 'shut'}"><div><b>${t('The floor upstairs')}</b><span>${upstairsText()}</span></div><i>${E.upstairsOpen(state) ? '✓' : ''}</i></li>`;
    return `${upstairs}${models}<li class="cafe__row is-cafe"><div><b>${t('Fittings of this machine')}</b><span>${t('A new machine comes without them.')}</span></div><i></i></li>${fits}`;
  }
  // The reputation went up a level: say it, with what it opens.
  let repSeen = E.repLevel(state);
  function reputation() {
    const n = E.repLevel(state);
    repText.textContent = t('Reputation {n}', { n });
    repBar.style.width = `${Math.round(E.repShare(state) * 100)}%`;
    if (n <= repSeen) { repSeen = n; return; }
    repSeen = n;
    const opens = MACHINES.find((d, k) => d.rep === n && k === state.machine.model + 1);
    say(opens ? `${t('Reputation {n}', { n })} · ${t('a new coffee machine can be bought')}` : t('Reputation {n}', { n }));
    hooks.feat?.();
  }

  const taleRow = () => { const n = sceneList().length; return n ? `<li class="cafe__row is-card"><div><b>${t('The story')}</b><span>${t(n === 1 ? '{n} scene to read again' : '{n} scenes to read again', { n })}</span></div>
      <button type="button" data-cafe-tales>${t('Open')}</button></li>` : ''; };

  function shopRows() {
    // What a young café buys first comes first: its methods, then the rest.
    const rows = [], rest = [newCafeRow(), beansRow(), rivalRow(), chainRows(), techRow(), machineRow(), freightRow(), chainRow(), featRow(), taleRow()];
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
    return [...rows, ...rest].join('');
  }

  function draw() {
    coinsEl.textContent = E.format(state.coins);
    rateEl.textContent = perSecond(E.income(state));
    starsEl.hidden = !state.stars;
    if (state.stars) starsEl.textContent = `${starCount(state.stars)} · ${percent(state.stars)}`;
    rivalEl.textContent = state.rival.bought ? t('{name} is yours', { name: E.rivalName(state) })
      : t('Market {n} % · {name}: {cafes} cafés', { n: share(), name: E.rivalName(state), cafes: E.format(Math.floor(E.rivalCafes(state))) });
    dayEl.hidden = !dayOn();
    if (dayOn()) dayEl.textContent = `${t('Day {n}', { n: state.shift.day })} · ${E.dayOver(state) ? t('Closing time') : t(E.dayPart(state).name)} · ${t('{n} of {goal} orders', { n: state.shift.served, goal: E.dayGoal(state) })}${state.dirt.length ? ` · ${t('{n} to clean', { n: state.dirt.length })}` : ''}`;
    duelEl.hidden = !state.duel.left && !duelAsked;
    if (!duelEl.hidden) duelEl.textContent = `${t('The blind tasting')} · ${state.duel.left ? t('On now: {n} perfect cups to go', { n: state.duel.left }) : t('It starts with your next order')}`;
    news();
    reputation();
    if (looking && (!front() || !E.spiesOn(state))) looking = false;
    lookEl.hidden = !looking;
    if (looking) put(lookEl, lookText());
    lookHint.hidden = looking || !front() || !E.spiesOn(state);
    lookHint.textContent = t('V: look at the customer in front');
    railEl.hidden = shut() || quiet();        // no orders before the café opens and somebody asks
    put(railEl, tickets.map(({ i, g }, at) =>
      `<li><button type="button" class="cafe__ticket${at === 0 ? ' is-now' : ''}${at === 0 && special ? ' is-special' : ''}${g?.kind === 'critic' ? ' is-critic' : ''}" data-ticket="${at}"${at === 0 ? ' aria-current="true"' : ''}${cond(g) ? ` title="${t(cond(g).text)}"` : g?.kind === 'taste' ? ` title="${t('A cup of the rival’s on the table, to drink beside yours')}"` : ''}><b>${t(METHODS[i].name)}</b>${tag(g) ? `<em>${tag(g)}</em>` : ''}<span>${E.format(E.orderPay(state, i) * times(at === 0 && special) * E.flamePay(state, i) * (cond(g)?.pay ?? 1))}</span></button></li>`).join(''));
    // The special of the day, until it is in hand or served.
    const day = today(), open = E.dailyOpen(state, day) && !special && !shut() && !quiet();
    specialEl.hidden = !open;
    if (open) specialEl.textContent = `${t('Special of the day · G')}: ${t(METHODS[E.dailyMethod(state, day)].name)} ×${E.format(E.dailyPay(state, day))}${E.dailyStreak(state, day) ? ` · ${t('{n} days in a row', { n: E.dailyStreak(state, day) })}` : ''}`;
    rushEl.hidden = rush <= 0;
    if (rush > 0) rushEl.textContent = t('Rush hour: orders pay ×{x} · {s} s', { x: RUSH.pay, s: Math.ceil(rush) });
    lotEl.hidden = lot <= 0;
    if (lot > 0) lotEl.textContent = t('The lot of the grower: {n} more orders pay ×{x}', { n: lot, x: LOT.pay });
    phoneEl.hidden = ringing <= 0 || talk.open();
    if (ringing > 0) phoneEl.textContent = t('The phone of the bar is ringing · P: pick up');
    const line = talk.open() ? '' : sabotageLine();
    sabotageEl.hidden = !line;
    sabotageEl.textContent = line;
    sabotageEl.classList.toggle('is-on', Boolean(state.sabotage) && state.sabotage.warn <= 0);
    if (!chain.hidden) put(chain, `
      <h2 class="cafe__title">${t('The city')}</h2>
      <p class="cafe__note">${t('Market {n} %', { n: share() })} · ${t('{n} of {all} districts are yours', { n: Math.floor(E.cityHeld(state)), all: CITY.districts.length })}. ${state.rival.bought ? t('{name} is yours', { name: E.rivalName(state) }) : t('The white lights are {name}; the warm ones are your branches.', { name: E.rivalName(state) })}${active('locals') ? ` ${t('There is trouble there now: no rent comes in.')}` : underway() ? ` ${t('The red ring: a sabotage is on at this café.')}` : ''}</p>
      ${mapSvg()}
      <p class="cafe__note">${t('Every café you leave stays open as a branch of Black Coffe Brew. Each pays a rent, a share of what its stations earned, and keeps its people.')}</p>
      <ul class="cafe__rows">${localRows()}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
    if (!bar.hidden) put(bar, `
      <h2 class="cafe__title">${t('Coffee machine')}</h2>
      <p class="cafe__note">${t('Five models, bought in order once your reputation allows. The machine and its fittings go with you to every branch you open.')}</p>
      <ul class="cafe__rows">${machineRows()}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
    if (!freight.hidden) put(freight, `
      <h2 class="cafe__title">${t('Logistics')}</h2>
      <p class="cafe__note">${t('Beto runs it. It belongs to the chain: a new branch keeps it.')} ${t(state.proofs === 1 ? '{n} proof kept' : '{n} proofs kept', { n: state.proofs })}.</p>
      <ul class="cafe__rows">${freightRows()}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
    if (!tales.hidden) put(tales, `
      <h2 class="cafe__title">${t('The story')}</h2>
      <p class="cafe__note">${t('What has been said so far. A call that rang out was never heard.')}</p>
      <ul class="cafe__rows">${sceneList().map((x) => `<li class="cafe__row"><div><b>${x.title}</b><span>${t(SCENES_SAID[Math.sign(state.scenes[x.id]) + 1])}</span></div>
        <button type="button" data-cafe-scene="${x.id}"${state.scenes[x.id] < 0 ? ' disabled' : ''}>${t('Read again')}</button></li>`).join('')}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
    if (!hall.hidden) put(hall, `
      <h2 class="cafe__title">${t('Achievements')}</h2>
      <p class="cafe__note">${t('Each one adds {n} % to every income, for good.', { n: FEAT.bonus * 100 })}</p>
      <ul class="cafe__rows">${FEATS.map((d) => `<li class="cafe__row${state.feats.includes(d.id) ? ' is-done' : ' is-locked'}"><div><b>${t(d.name)}</b><span>${t(d.text)}</span></div><i>${state.feats.includes(d.id) ? '✓' : ''}</i></li>`).join('')}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
    if (!shop.hidden) put(shop, `
      <h2 class="cafe__title">${t('Shop')}</h2>
      <ul class="cafe__rows">${shopRows()}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-close>${t('Close · B')}</button>
        <button class="kitchen__text-btn" type="button" data-cafe-vault>${t('Export or import')}</button>
        <button class="kitchen__text-btn" type="button" data-cafe-erase>${t('Start over')}</button>
      </div>`);
    if (!lab.hidden) put(lab, `
      <h2 class="cafe__title">${t('Upgrades')}</h2>
      <p class="cafe__note">${t('Each one is bought once, after the one above it. A new branch starts the tree again.')}</p>
      <ul class="cafe__tree">${TECH.filter((d) => !d.needs).map(techNode).join('')}</ul>
      <div class="cafe__foot">
        <button class="kitchen__text-btn" type="button" data-cafe-back>${t('Back to the shop')}</button>
      </div>`);
  }

  /* ---- The shop ---------------------------------------------------------- */
  function openShop(open) {
    vault.hidden = true;
    lab.hidden = true;
    hall.hidden = true;
    tales.hidden = true;
    freight.hidden = true;
    bar.hidden = true;
    chain.hidden = true;
    if (shop.hidden === !open) return;
    shop.hidden = !open;
    hooks.panel?.(open);
    if (open) { document.exitPointerLock?.(); draw(); } else hooks.lock?.();
  }
  function openVault() {
    shop.hidden = true;
    vault.hidden = false;
    textEl.value = exportText(state);
    saidEl.textContent = '';
    textEl.focus();
    textEl.select();
  }
  vault.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { vault.hidden = true; shop.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-copy]')) {
      textEl.value = exportText(state);
      textEl.select();
      const done = () => { saidEl.textContent = t('Copied.'); };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(textEl.value).then(done, () => { saidEl.textContent = t('Select the text and copy it.'); });
      else saidEl.textContent = t('Select the text and copy it.');
      return;
    }
    if (e.target.closest('[data-cafe-load]')) {
      const loaded = importText(textEl.value);
      if (!loaded) { saidEl.textContent = t('This text is not a save.'); return; }
      if (!confirm(t('Load this save? The café you have now is replaced.'))) return;
      hooks.click?.();
      // What its stations made since it was written is paid, as on any return.
      E.away(loaded.state, secondsAway(loaded.savedAt));
      startOver(loaded.state);
      adviceKnown();
      store(state);
      vault.hidden = true;
      openShop(true);
    }
  });
  lab.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { lab.hidden = true; shop.hidden = false; draw(); return; }
    const b = e.target.closest('[data-tech]');
    if (!b || b.disabled) return;
    const had = state.coins;
    if (!E.buyTech(state, b.dataset.tech)) return;
    hooks.click?.();
    bought(had);
    store(state);
    draw();
  });
  hall.addEventListener('click', (e) => { if (e.target.closest('[data-cafe-back]')) { hall.hidden = true; shop.hidden = false; draw(); } });
  tales.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { tales.hidden = true; shop.hidden = false; draw(); return; }
    const b = e.target.closest('[data-cafe-scene]');
    const found = b && !b.disabled && sceneList().find((x) => x.id === b.dataset.cafeScene);
    // Read again: nothing is saved, and the card comes back after it.
    if (found) { hooks.click?.(); tell(found.scene, null, () => { tales.hidden = false; }); }
  });
  freight.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { freight.hidden = true; shop.hidden = false; draw(); return; }
    const b = e.target.closest('[data-freight]');
    if (!b || b.disabled) return;
    const had = state.coins;
    if (!E.buyLogistics(state, b.dataset.freight)) return;
    hooks.click?.();
    bought(had);
    store(state);
    draw();
  });
  chain.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { chain.hidden = true; shop.hidden = false; draw(); return; }
    const b = e.target.closest('[data-lead]');
    if (!b || b.disabled || !E.sendLead(state, Number(b.dataset.lead))) return;
    hooks.click?.();
    store(state);
    draw();
  });
  bar.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-back]')) { bar.hidden = true; shop.hidden = false; draw(); return; }
    const b = e.target.closest('[data-machine], [data-fitting]');
    if (!b || b.disabled) return;
    const had = state.coins, shut = !E.upstairsOpen(state);
    if (!(b.matches('[data-machine]') ? E.buyMachine(state) : E.buyFitting(state))) return;
    hooks.click?.();
    bought(had);
    if (shut && E.upstairsOpen(state)) { say(t('The machine keeps up with the floor upstairs: it is open.')); fillRail(); }
    store(state);
    draw();
  });
  sabotageEl.addEventListener('click', () => { answer(); hooks.lock?.(); });
  phoneEl.addEventListener('click', pickUp);
  specialEl.addEventListener('click', () => { takeSpecial(); hooks.lock?.(); });
  railEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ticket]');
    if (b) { take(Number(b.dataset.ticket)); hooks.lock?.(); }
  });
  box.querySelector('[data-cafe-open]').addEventListener('click', () => openShop(shop.hidden));
  shop.addEventListener('click', (e) => {
    if (e.target.closest('[data-cafe-close]')) { openShop(false); return; }
    if (e.target.closest('[data-cafe-vault]')) { openVault(); return; }
    if (e.target.closest('[data-cafe-lab]')) { shop.hidden = true; lab.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-hall]')) { shop.hidden = true; hall.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-tales]')) { shop.hidden = true; tales.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-freight]')) { shop.hidden = true; freight.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-bar]')) { shop.hidden = true; bar.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-chain]')) { shop.hidden = true; chain.hidden = false; draw(); return; }
    if (e.target.closest('[data-cafe-duel-ask]')) {
      if (!E.canDuel(state)) return;
      hooks.click?.();
      tell(SCENES.duel, null, () => { duelAsked = true; draw(); hooks.lock?.(); });
      return;
    }
    if (e.target.closest('[data-cafe-beans]')) {
      const had = state.coins;
      if (!E.throwBeans(state)) return;
      hooks.click?.();
      bought(had);
      say(t('Beto carries the sacks out. Every cup is yours again.'));
      store(state);
      draw();
      return;
    }
    if (e.target.closest('[data-cafe-next]')) {
      if (!E.nextRival(state)) return;
      hooks.click?.();
      store(state);
      draw();
      return;
    }
    if (e.target.closest('[data-cafe-erase]')) {
      if (!confirm(t('Start the café over? Coins, rigs, stations and stars are lost.'))) return;
      erase();
      startOver(E.newState());
      return;
    }
    if (e.target.closest('[data-cafe-new]')) {
      if (!E.canNewCafe(state)) return;
      const stars = E.starsFor(state);
      if (!confirm(t('Open the next branch with {stars} ({percent} for good)? You go there to start it: coins, methods, rigs and stations start over. This café stays open as a branch of Black Coffe Brew: it pays you a rent and keeps its people. The coffee machine goes with you.', { stars: starCount(stars), percent: percent(stars) }))) return;
      hooks.click?.();
      startOver(E.newCafe(state));
      say(`${t('The floor upstairs')}: ${upstairsText()}`);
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
    const deal = e.target.closest('[data-cafe-hire], [data-cafe-branch], [data-cafe-takeover]');
    if (deal) {
      if (deal.disabled) return;
      const had = state.coins;
      const ok = deal.matches('[data-cafe-hire]') ? E.hire(state) : deal.matches('[data-cafe-branch]') ? E.openBranch(state) : E.takeover(state);
      if (!ok) return;
      hooks.click?.();
      bought(had);
      store(state);
      draw();
      return;
    }
    const b = e.target.closest('[data-buy]');
    if (!b || b.disabled) return;
    const i = Number(b.dataset.i), had = state.coins;
    const done = b.dataset.buy === 'unlock' ? E.unlock(state, i) : b.dataset.buy === 'rig' ? E.buyRig(state, i) : E.buyStation(state, i);
    if (!done) return;
    hooks.click?.();
    bought(had);
    fillRail();
    store(state);
    draw();
  });
  // Clicking back into the kitchen takes the mouse again: the shop closes with it.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { putAway(); shop.hidden = true; vault.hidden = true; lab.hidden = true; hall.hidden = true; tales.hidden = true; freight.hidden = true; bar.hidden = true; chain.hidden = true; } });
  document.addEventListener('keydown', (e) => {
    if (hud.hidden || off || paused || filming || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!books.hidden) { if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'KeyB') { e.preventDefault(); const leave = e.code === 'Enter' && document.activeElement?.closest?.('[data-cafe-tomorrow]') ? tomorrow : putAway; if (performance.now() - booksAt > BOOKS_HOLD && !leave()) hooks.lock?.(); } return; }
    // While the save is being typed or pasted, the keys are letters.
    if (!vault.hidden) { if (e.code === 'Escape') openShop(false); return; }
    // The tree closes with the keys that close the shop.
    if (!lab.hidden || !hall.hidden || !tales.hidden || !freight.hidden || !bar.hidden || !chain.hidden) { if (e.code === 'Escape' || e.code === 'KeyB') { e.preventDefault(); lab.hidden = true; hall.hidden = true; tales.hidden = true; freight.hidden = true; bar.hidden = true; chain.hidden = true; hooks.lock?.(); } return; }
    if (e.code === 'KeyP' && ringing > 0) { e.preventDefault(); pickUp(); return; }
    if (e.code === 'KeyK' && E.canAnswer(state)) { e.preventDefault(); answer(); return; }
    if (e.code === 'KeyG' && shop.hidden) { e.preventDefault(); takeSpecial(); return; }
    if (e.code === 'KeyB') { e.preventDefault(); openShop(shop.hidden); }
    else if (e.code === 'KeyT' && shop.hidden) { e.preventDefault(); take(tickets.findIndex((x) => x.i !== tickets[0].i)); }
    else if (e.code === 'KeyM' && shop.hidden) { e.preventDefault(); openShop(true); shop.hidden = true; chain.hidden = false; draw(); }
    else if (e.code === 'KeyV' && shop.hidden) { e.preventDefault(); look(); }
    else if (e.code === 'KeyN' && shop.hidden && looking) { e.preventDefault(); turnAway(); }
    else if (e.code === 'Escape' && !shop.hidden) openShop(false);
    else if (e.code === 'Enter' && waiting && shop.hidden) { e.preventDefault(); hooks.next?.(); }
    // The same E as with the mouse in the view, which it goes back to. Not for the listener of the view as well.
    else if (e.code === 'KeyE' && waiting && shop.hidden && !document.pointerLockElement) { e.preventDefault(); e.stopImmediatePropagation(); hooks.next?.(); hooks.lock?.(); }
  });

  /* ---- The clock: stations brew whether or not a frame is drawn ----------- */
  let last = performance.now(), sinceSave = 0, paused = false, pausedAt = 0, looked = false;
  setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    // The pause menu: the stations go on, the people of the café stand still.
    if (paused) { E.tick(state, Math.min(dt, AWAY_AFTER)); if ((sinceSave += dt) >= SAVE_EVERY) { sinceSave = 0; store(state); } return; }
    // A tab asleep in the background ticks rarely: past a few seconds it counts as away.
    if (dt > AWAY_AFTER) E.away(state, dt); else E.tick(state, dt);
    // The rush hour comes and goes with the time played, not with the time away.
    if (dt <= AWAY_AFTER && !hud.hidden && !off && !shut()) {
      if (rush > 0) { rush -= dt; if (rush <= 0) { rush = 0; rushIn = rushGap(); hooks.rush?.(false); } }
      else if ((rushIn -= dt) <= 0) { rush = RUSH.lasts; hooks.rush?.(true); }
      // The grower's lot: Beto brings it, so not before he is back, nor once the contract has taken him away.
      if (lot <= 0 && !quiet() && E.sawScene(state, 'beto:back') && !E.pact(state) && (lotIn -= dt) <= 0) bringLot();
      if (!quiet() && !talk.open() && !filming && (adIn -= dt) <= 0) advert();
    }
    // A game opened among the rubbish, when only the boards had to go, and with nobody served yet: it is cleared first.
    if (!looked && hooks.mess?.()?.length) { looked = true; if (!SCENES_OFF && E.sawScene(state, OPENED) && !state.lifetime && !state.served && toClear()) { delete state.scenes[OPENED]; firstIn = 0; hooks.opened?.(); } }
    if (firstIn > 0 && dt <= AWAY_AFTER && !talk.open() && !filming && (firstIn -= dt) <= 0) { firstIn = 0; lulled = false; hooks.opened?.(); }
    // The scenes start only while the café is being played, and one at a time.
    if (dt <= AWAY_AFTER && !hud.hidden && !off && !talk.open() && !filming && !SCENES_OFF) {
      if (!E.sawScene(state, 'opening') && !state.lifetime) film('opening', SCENES.opening, 'opening');
      else if (shut()) { /* nothing happens in a café that is not open yet */ }
      // The café's people come back as it comes back to life: Tomás, then Beto; Rosa with the bar.
      else if (!E.sawScene(state, 'tomas:back') && state.served >= BACK.tomas[0] && tidied().length >= BACK.tomas[1]) film('tomas', SCENES.tomas, 'tomas:back');
      else if (!E.sawScene(state, 'beto:back') && state.served >= BACK.beto[0] && tidied().length >= BACK.beto[1]) film('beto', SCENES.betoBack, 'beto:back');
      else if (!E.sawScene(state, 'rosa:back') && state.staff >= 2) film('rosa', SCENES.rosa, 'rosa:back');
      else if (!E.sawScene(state, 'envoy') && state.locals.length + 1 >= ENVOY_AT) film('envoy', SCENES.envoy, 'envoy');
      // The cheap beans: offered once, and noticed by somebody after a while.
      else if (!E.sawScene(state, 'beans') && E.sawScene(state, 'envoy') && !state.rival.bought && !E.pact(state) && E.cafes(state) >= BEANS.at) tell(SCENES.beans, 'beans');
      else if (E.beansNoticed(state) && !E.pact(state) && !E.sawScene(state, 'beans:talk')) tell(SCENES.beansNoticed, 'beans:talk');
      // Eight cafés: the tower sends for the player, and offers its contract.
      else if (!E.sawScene(state, 'summons') && state.locals.length + 1 >= SUMMONS.at) film('summons', SCENES.summons, 'summons');
      else if (E.pact(state)) pactStep();
      // Back from the laboratory of the first tower: what the additive is.
      else if (state.rival.level === 0 && state.rival.floor >= 7 && !E.sawScene(state, 'lab')) film('lab', SCENES.lab, 'lab');
      // Refused: the file begins, Mr. Vidal comes back with his papers, and the story is told on television.
      else if (E.refused(state) && !E.sawScene(state, 'file')) tell(SCENES.file, 'file');
      else if (E.refused(state) && !E.sawScene(state, 'vidal:papers') && E.cafes(state) >= FILE.vidal) film('envoy', SCENES.vidalBack, 'vidal:papers');
      else if (E.refused(state) && !E.sawScene(state, 'scandal') && E.cafes(state) >= FILE.cafes && E.fileDone(state)) film('scandal', SCENES.scandal, 'scandal');
      // The last company is bought and another one is there already: Beto says why (the endless mode).
      else if (state.rival.bought && state.rival.level >= RIVALS.length - 1 && !E.sawScene(state, 'endless')) tell(SCENES.endless, 'endless');
      // A word about what was just bought, or from a regular: with every card put away, and one at a time.
      else if (cards.every((c) => c.hidden) && (advice() || face())) { /* it is being said */ }
      else phone(dt);
    }
    if (dt <= AWAY_AFTER && !hud.hidden && dayOn() && !talk.open() && !filming && endEl.hidden) day(dt);
    // The rival acts only while the café is played and nobody is talking. The tests start theirs by hand.
    if (dt <= AWAY_AFTER && !hud.hidden && !off && !talk.open() && !SCENES_OFF && !shut() && !cleaning) sabotage(dt);
    // Beto says once how to tell an infiltrator, as soon as they can come.
    if (dt <= AWAY_AFTER && !hud.hidden && !off && !talk.open() && !SCENES_OFF && E.spiesOn(state) && !E.sawScene(state, 'beto:spy')) tell(GUEST_SAYS.spy, 'beto:spy');
    if (dt <= AWAY_AFTER && !hud.hidden && !off) patience(now);
    drawClock();
    feats();
    if (restart && !hud.hidden && !off) restart = hooks.next?.(METHODS[tickets[0].i].id) === false;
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
      if (order?.mistakes && E.dropCup(state) === 'lost') say(t('The tasting is lost.'));
      order = null;
      if (i < 0 || !state.methods[i].unlocked) { special = false; draw(); return; }
      // Another method than the ticket in hand: it is no longer the special.
      if (tickets[0].i !== i) { tickets[0] = { i, g: null }; special = false; }
      order = { i, t0: performance.now(), mistakes: 0, special, g: special ? null : tickets[0].g };
      if (duelAsked) { duelAsked = false; E.startDuel(state); }
      draw();
    },
    // The pause menu (game.js › pause): the order in hand does not count the time it is up.
    pause(on) {
      if (paused === on) return;
      paused = on;
      if (filming) talk.hold(on);
      if (on) pausedAt = performance.now(); else if (order) order.t0 += performance.now() - pausedAt;
    },
    mistake() { if (order) order.mistakes += 1; },
    // The order is on the screen and nobody has taken it yet: no clock runs, Enter takes it.
    hold() { order = null; waiting = true; draw(); },
    clock,
    // Every method's stations, for the copies on the counter: how many, and their cycle now.
    stations: () => state.methods.map((m, i) => ({ id: METHODS[i].id, n: m.n, cycle: METHODS[i].cycle / E.speed(m.n) })),
    // The brew is done. Returns a function that writes the line to show (in the
    // language of the moment), or null for a practice brew.
    served() {
      if (!order) return null;
      const seconds = (performance.now() - order.t0) / 1000;
      const day = today(), wasRush = rush > 0;
      const { pay, tip, full, duel } = E.serve(state, order.i, seconds, order.mistakes, times(order.special), order.g);
      pactOrders += 1;
      const who = order.g?.kind;
      if (order.special) E.serveDaily(state, day);
      if (order.i === 0 && full && !order.mistakes && E.grant(state, 'perfect')) cheer('perfect');
      if (wasRush && E.grant(state, 'rush')) cheer('rush');
      if (lot > 0) lot -= 1;
      special = false;
      feats();
      const name = METHODS[order.i].name;
      float('+' + E.format(pay + tip));
      if (tip >= 1) setTimeout(() => float(t('tip +{tip}', { tip: E.format(tip) }), 'tip'), 350);
      // No tip, no share of it: with the fake reviews on, the full tip is 0 and there is nothing to divide by.
      hooks.paid?.(pay + tip, tip > 0 ? tip / pay / E.maxTip(state) : 0);
      order = null;
      waiting = true;
      looking = false;
      tickets.shift();
      if (duel === 'won') { say(t('The tasting is won, live. Its shareholders ask {n} % less: reputation +{rep}', { n: Math.round((1 - DUEL.price) * 100), rep: DUEL.rep })); hooks.feat?.(); }
      else if (duel === 'lost') say(t('The tasting is lost. Tomorrow you can ask again.'));
      else if (duel === 'cup') say(t('A cup for the tasting: {n} to go.', { n: state.duel.left }));
      else if (who === 'taste') say(full ? t('They push the other cup away. Yours pays ×{x}: reputation +{n}', { x: GUESTS.taste.pay, n: GUESTS.taste.gain }) : t('They finish both cups and say nothing.'));
      else if (who === 'spy') say(t('You served an infiltrator of {name}: it left with what it came for.', { name: E.rivalName(state) }));
      else if (who === 'critic') say(full ? t('The critic writes about a perfect cup: reputation +{n}', { n: GUESTS.critic.gain }) : t('The critic leaves without writing a word.'));
      fillRail();
      if (dayOn() && E.nightOn(state)) { firstIn = NIGHT.gap; lulled = true; }
      store(state);
      draw();
      const keys = 'E: next order · T: another ticket · B: shop';
      return () => `${t('{name} served: +{coins} coins', { name: t(name), coins: E.format(pay + tip) })}${tip >= 1 ? t(', tip +{tip}', { tip: E.format(tip) }) : ''}. ${t(keys)}`;
    },
    // The method to brew next: the first ticket, or the same again when practising.
    // The till on the island was clicked. False in free play, where there is no shop.
    shop() {
      if (hud.hidden || off) return false;
      openShop(true);
      return true;
    },
    // How long the order in hand has waited, as a share of its par: 0 with none, 1 at par, 2 when the tip is gone.
    mood: () => (order ? (performance.now() - order.t0) / 1000 / E.guestPar(state, order.i, order.g) : 0),
    rail: () => (cleaning ? 0 : tickets.length),
    // What the room shows of the save (idle/world.js): the people hired, what was cleared, who the rival is.
    staff: () => state.staff,
    // `sea`: how much of the market is the rival's, which is how far its plant stains the water.
    world: () => (settled(), { tidy: tidied(), dirt: state.dirt.map((d) => d.at), rival: state.rival.bought ? '' : E.rivalName(state), open: !hud.hidden && !off, onAd: gossip,
      sea: E.pact(state) ? Math.min(1, 0.7 + pactStage() * 0.1) : E.seaDirt(state), window: E.sawScene(state, 'window'),
      regulars: E.sawScene(state, 'opening') && pactStage() < 3 && !shut(), robots: Math.min(2, pactStage()), crews: E.pact(state) ? 0 : E.robotCrews(state),
      power: lit(), shut: shut(),
      // How far the day has gone, from 0 to 1, for the light outdoors: null while no day runs.
      hour: dayOn() ? Math.min(1, state.shift.t / E.dayLength()) : null,
      // The night shift: how much of the light of the rooms is put out, and who sits in them (idle/world.js).
      night: dayOn() && E.nightOn(state) ? NIGHT.dark : 0, grower: growerIn,
      // The rail, for the screen on the kitchen wall: the ticket itself (to number it), its method and who asked.
      orders: (shut() || quiet() ? [] : tickets).map((x, at) => ({ ref: x, name: METHODS[x.i].name, taken: at === 0 && Boolean(order), left: at === 0 && clock() !== null ? Math.ceil(clock() * 20) / 20 : null, special: at === 0 && special, critic: x.g?.kind === 'critic', note: x.g?.kind === 'critic' ? '' : tag(x.g) })),
      // The file on its board, the report on the television, and the customers who shake.
      file: E.sawScene(state, 'file') && state.rival.level === 0 ? { proofs: Math.min(state.proofs, FILE.proofs), carmen: E.sawScene(state, 'carmen:list'), beto: E.sawScene(state, 'beto:count'), vidal: E.sawScene(state, 'vidal:papers'), quit: Math.min(state.quit, FILE.quit) } : null,
      news: E.sawScene(state, 'scandal') && state.rival.level === 0 && !state.rival.paid,
      hooked: pactStage() >= 3 ? 0.8 : E.refused(state) && state.rival.level === 0 && !state.rival.bought ? 0.35 : 0,
      back: { tomas: E.sawScene(state, 'tomas:back'), beto: E.sawScene(state, 'beto:back') && pactStage() < 2 } }),
    talkTo, tidy, wipe, openWindow, mend, shut, lit, quiet, toClear,
    // By night, the wait after an order (not the room being cleaned at closing time).
    lull: () => lulled && firstIn > 0,
    // Closing time with the room to clean first, and the till counted as it is.
    cleaning: () => cleaning, count: () => closing(),
    // The light of the hour (styles.css) and the music go with the part of the day.
    phase: () => (dayOn() ? E.dayPart(state).id : 'afternoon'),
    night: () => dayOn() && ['evening', 'night'].includes(E.dayPart(state).id),
    // There is a café to show: the game is on and it is not free play.
    open: () => !hud.hidden && !off,
    tech: () => state.tech,
    machine: () => state.machine.model,     // the model of the coffee machine (idle/machines.js)
    onAir: () => !newsEl.hidden,            // the radio is saying something (idle/radio.js)
    upstairs: () => E.upstairsOpen(state),  // the floor upstairs takes customers (idle/upstairs.js, idle/customers.js)
    next(id) {
      const i = indexOf(id);
      return i >= 0 && !state.methods[i].unlocked ? id : METHODS[tickets[0].i].id;
    },
  };
  if (import.meta.env?.DEV) {
    root.cafeDebug = {
      state: () => state, tickets: () => tickets.map((x) => METHODS[x.i].id), guests: () => tickets.map((x) => x.g),
      shut, lit, quiet, view: () => cafe.world(),        // the first hour: no light, shut, open with nobody yet
      // Who is in front: put one there by hand, look, turn away, run the clock of the patience.
      guest(g) { tickets[0].g = g; if (order) order.g = g; draw(); }, look, looking: () => looking, turnAway,
      tired(seconds) { if (order) order.t0 -= seconds * 1000; patience(performance.now()); },
      tellGuest: () => tell(GUEST_SAYS.spy, 'beto:spy'),
      give(coins) { state.coins += coins; draw(); },
      pactOrders(n) { pactOrders = n; }, ended: () => !endEl.hidden, talkTo, tidy,
      edit(fn) { fn(state, E); draw(); },          // change the state by hand (people, the rival)
      rate: () => E.income(state), save: () => store(state), erase,
      tech(id) { const ok = E.buyTech(state, id); draw(); return ok; },
      rush(seconds = RUSH.lasts) { rush = seconds; if (seconds > 0) hooks.rush?.(true); draw(); return rush; },
      lot: bringLot, lotLeft: () => lot, advert, radio: () => (newsEl.hidden ? '' : newsEl.textContent),
      rushing: () => rush, special: () => special, takeSpecial, today, feats,
      serve: () => cafe.served()?.() ?? null,                    // the order in hand is served now
      waited(seconds) { if (order) order.t0 -= seconds * 1000; },
      justTaken() { if (order) order.t0 = performance.now(); },   // ...or has waited this much longer
      mood: () => cafe.mood(),
      // The scenes: what is on the screen, play one by hand, the phone.
      talk, tell: (id) => tell(id === 'opening' ? SCENES.opening : callFor(Number(id)), null), ringing: () => ringing, pickUp,
      phone(dt = 0.25) { phone(dt); draw(); return ringing; },
      // The sabotages: start one by hand (its warning), run its clock, answer it.
      sabotage(kind) { const x = E.startSabotage(state, Math.random, kind); draw(); return x; },
      sabotageTick(seconds) { const what = sabotage(seconds); draw(); return what; },
      tellBeto: (kind) => tell(BETO_SAYS[kind], `beto:${kind}`),
      held: () => E.cityHeld(state),
      newCafe() { startOver(E.newCafe(state)); store(state); return state.locals.length; }, sendLead(at) { const ok = E.sendLead(state, at); draw(); return ok; },
      machine() { const ok = E.buyMachine(state); draw(); return ok; }, fitting() { const ok = E.buyFitting(state); draw(); return ok; },
      day(seconds = 0) { dayRuns = true; day(seconds); draw(); return cafe.phase(); }, closing: () => !books.hidden, tomorrow, stayOpen, grower: () => growerIn, lull: () => cafe.lull(), share: () => E.marketShare(state),
      dirt: () => state.dirt.map((d) => ({ ...d })), wipe, cleaning: () => cleaning,
      duel() { duelAsked = E.canDuel(state); draw(); return duelAsked; },
      story: (id) => tell(SCENES[id], id === 'beansNoticed' ? 'beans:talk' : id),
      answer, logistics(id) { const ok = E.buyLogistics(state, id); draw(); return ok; },
      refill() { fillRail(); draw(); },            // refresh the rail after a purchase made here
      buy(kind, id) { const i = indexOf(id); const ok = kind === 'rig' ? E.buyRig(state, i) : kind === 'unlock' ? E.unlock(state, i) : E.buyStation(state, i); draw(); return ok; },
    };
  }
  relabel();
  return cafe;
}
