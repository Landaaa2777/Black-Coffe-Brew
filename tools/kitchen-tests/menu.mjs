// The game's menu (index.html): what it says with and without a saved game, the arrows and Esc,
// each option's word and panel, starting over only after a yes, the way into the kitchen, that
// nothing sticks out at any size, and that the coffee site is still whole behind it.
// Usage: node tools/kitchen-tests/menu.mjs <outDir>   (dev server on 5180)
import puppeteer from 'puppeteer-core';
const [outDir] = process.argv.slice(2);
const BASE = 'http://localhost:5180/', KEY = 'black-coffee-brew.cafe';
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--lang=en-US'] });
const p = await b.newPage();
const errors = [], log = [];
let passed = 0, total = 0;
const check = (name, ok, more = '') => { total += 1; if (ok) passed += 1; log.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${more}` : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
// The kitchen itself is not what is tested: an empty page stands in for it.
let entered = 0;
await p.setRequestInterception(true);
p.on('request', (r) => {
  if (new URL(r.url()).pathname !== '/kitchen.html') { r.continue(); return; }
  entered += 1; r.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><title>kitchen</title>' });
});
await p.setViewport({ width: 1366, height: 768 });
const text = (q) => p.$eval(q, (el) => el.textContent.trim());
const shown = () => p.$$eval('.menu__list .menu__item', (els) => els.filter((e) => e.offsetParent).map((e) => e.textContent.trim()));
const panel = () => p.evaluate(() => document.querySelector('[data-panel]:not([hidden])')?.dataset.panel ?? '');
const saved = () => p.evaluate((k) => localStorage.getItem(k), KEY);
const shot = (name) => outDir && p.screenshot({ path: `${outDir}/menu-${name}.png` });
const open = async (save) => {
  await p.goto(BASE + 'tools/kitchen-tests/blank.html');
  await p.evaluate((k, s) => { localStorage.clear(); if (s) localStorage.setItem(k, s); }, KEY, save && JSON.stringify(save));
  await p.goto(BASE, { waitUntil: 'load' });
};
const GAME = { v: 9, savedAt: Date.now(), lifetime: 48200, served: 132, shift: { day: 4 }, locals: [], scenes: Object.fromEntries('abcdefg'.split('').map((k) => [`tidy:${k}`, 0])) };
try {
  await open(null);
  check('the root is the menu, without a game: Play and no new game', (await shown()).join() === 'Play,Levels,How to play,Options', (await shown()).join());
  await wait(3500); await shot('first');
  await open(GAME);
  check('with a game: Continue and New game', (await shown()).join() === 'Continue,New game,Levels,How to play,Options', (await shown()).join());
  check('it says the day and the level', /^Day 4\./.test(await text('[data-menu-lede]')) && await text('[data-stat=level]') === '2' && await text('[data-stat=day]') === '4' && await text('[data-stat=served]') === '132');
  const words = [];
  for (const id of ['new', 'levels', 'how', 'options']) {
    await p.keyboard.press('ArrowDown');
    words.push(await text('[data-menu-word]'));
    await p.keyboard.press('Enter');
    if (id === 'levels') check('the level in hand is the one open', await p.$$eval('.level[open]', (els) => els.map((e) => e.dataset.level).join()) === '1');
    if (id === 'levels') check('a level still to come keeps its name', !/tower|file|Three/i.test(await p.$eval('[data-panel=levels]', (el) => el.innerText)));
    const at = await panel();
    await wait(600); await shot(id);
    await p.keyboard.press('Escape');
    check(`the arrows and Enter open ${id}, Esc closes it and goes back`, at === id && !(await panel()) && await p.evaluate(() => document.activeElement.dataset.item) === id, at);
  }
  check('each option has its word', words.join() === 'Zero,Serve,Brew,Tune', words.join());
  await p.click('[data-item=options]');
  await p.$eval('[data-option=music]', (el) => { el.value = 25; el.dispatchEvent(new Event('input', { bubbles: true })); });
  check('an option is kept for the game', await p.evaluate(() => JSON.parse(localStorage.getItem('black-coffee-brew.options')).music) === 25);
  await p.keyboard.press('Escape');
  await p.click('[data-item=new]');
  await p.click('[data-panel=new] .btn[data-close]');
  check('keeping the game keeps it', !(await panel()) && JSON.parse(await saved()).served === 132 && entered === 0);
  await wait(2500);                                      // the pictures of the way in
  await Promise.all([p.waitForNavigation(), p.click('[data-item=play]'), wait(900).then(() => shot('dive'))]);
  check('Continue goes into the kitchen with the game whole', p.url().endsWith('/kitchen.html') && entered === 1 && JSON.parse(await saved()).served === 132, p.url());
  await open(GAME);
  await p.click('[data-item=new]');
  await Promise.all([p.waitForNavigation(), p.click('[data-menu-erase]')]);
  check('starting over erases it and goes in', p.url().endsWith('/kitchen.html') && await saved() === 'null');

  // Without a game, Play asks first who runs the café (D-053): a woman unless another is picked.
  await open(null);
  await p.click('[data-item=play]');
  const pick = () => p.evaluate(() => [JSON.parse(localStorage.getItem('black-coffee-brew.options') ?? '{}').who ?? '', [...document.querySelectorAll('[data-panel=who] [data-who]')].filter((el) => el.getAttribute('aria-pressed') === 'true').map((el) => el.dataset.who).join()]);
  const before = await pick();
  check('without a game, Play asks who runs the café', await panel() === 'who' && before[1] === 'woman', `${await panel()} ${before}`);
  await p.click('[data-panel=who] [data-who=man]');
  await shot('who');
  check('the pick is kept with the options', (await pick()).join() === 'man,man', (await pick()).join());
  await Promise.all([p.waitForNavigation(), p.click('[data-menu-begin]')]);
  check('and then the café opens', p.url().endsWith('/kitchen.html'), p.url());

  await open(GAME);
  const bad = [];
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [844, 390], [1024, 600], [1280, 720], [1920, 1080]]) {
    await p.setViewport({ width: w, height: h });
    for (const lang of ['en', 'es', 'pt']) {
      await p.evaluate((l) => I18N.set(l), lang);
      const out = await p.evaluate(() => {
        const box = (el) => el.getBoundingClientRect(), vis = (q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent);
        const off = vis('.menu__item, .menu__title, .menu__stats div, .menu__small, .menu__lang').filter((e) => { const r = box(e); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map((e) => `off: ${e.textContent.trim().slice(0, 18)}`);
        const last = box(vis('.menu__item').at(-1)), foot = box(document.querySelector('.menu__foot'));
        if (last.bottom > foot.top + 1) off.push('the options touch the bottom line');
        const word = document.createRange(); word.selectNodeContents(document.querySelector('[data-menu-word]'));
        if (word.getBoundingClientRect().right > innerWidth + 2) off.push('the word is cut');
        return off;
      });
      if (out.length) bad.push(`${w}x${h} ${lang}: ${out.join(', ')}`);
    }
    if ([390, 844, 1920].includes(w)) { await wait(400); await shot(`${w}`); }
  }
  check('nothing sticks out, from a small phone to a full screen, in three languages', !bad.length, bad.join(' | '));
  await p.goto(BASE + 'web-cafeteria/index.html', { waitUntil: 'load' });
  check('the coffee site is whole in its folder', await p.$$eval('.scene', (els) => els.length) >= 3 && await p.$$eval('img', (els) => els.filter((i) => i.loading !== 'lazy' && i.complete && !i.naturalWidth).length) === 0);
} catch (e) { errors.push(`test: ${e.message}`); }
console.log(JSON.stringify({ log, errors, end: { ok: passed === total, passed, total } }, null, 1));
await b.close();
process.exit(passed === total && !errors.length ? 0 : 1);
