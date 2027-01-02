// The language switch (i18n/): the first language comes from the browser, the choice is kept
// from page to page, the game changes language in the middle of a brew without losing it, and
// nothing in English is left on the website, the picker, the recipe card, the shop or the tickets.
// Usage: node tools/kitchen-tests/languages.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// The browser is in Portuguese, so the first visit must be too (on Linux it takes its language from LANGUAGE).
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--lang=pt-BR'],
  env: { ...process.env, LANGUAGE: 'pt_BR' } });
const p = await b.newPage();
await keepMouse(p);
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await p.setViewport({ width: +w, height: +h });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'http://localhost:5180/';
const text = (sel) => p.$eval(sel, (el) => el.textContent.trim());
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 88 });
const kitchen = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').kitchenDebug, ...${JSON.stringify(args)})`);
// Texts on the page that are still an English source text with a different translation.
const english = () => p.evaluate(() => {
  const dict = window.BREW_TEXTS[I18N.lang], left = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const s = n.data.replace(/\s+/g, ' ').trim();
    if (!n.parentElement.closest('script, style, noscript, [data-lang]') && dict[s] !== undefined && dict[s] !== s) left.add(s);
  }
  return [...left];
});
// The page must not scroll sideways, and nothing may stick out of the card or the buttons.
const overflow = () => p.evaluate(() => {
  const out = document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : [];
  for (const el of document.querySelectorAll('.nav__play, .nav__toggle, .kitchen__top > *, .kitchen__method'))     // fixed bars do not widen the page
    if (el.offsetParent && el.getBoundingClientRect().right > innerWidth) out.push(`off screen: ${el.className}`);
  for (const el of document.querySelectorAll('.nav__bar, .tabs__list, .kitchen__card, .kitchen__method, .kitchen__dial, .cafe__ticket, .cafe__row, .cafe__till'))
    if (el.offsetParent && el.scrollWidth > el.clientWidth + 1 && !/auto|scroll/.test(getComputedStyle(el).overflowX)) out.push(`${el.className}: ${el.textContent.trim().slice(0, 40)}`);
  return out;
});

const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}

try {
  // The front page, which is the game's menu, and the café's website behind it.
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded' });
  await wait(3500);
  for (const lang of ['es', 'pt']) {
    await p.evaluate((l) => I18N.set(l), lang);
    await wait(300);
    const left = await english(), wide = await overflow();
    check(`front page in ${lang}`, !left.length && !wide.length && await p.evaluate(() => document.documentElement.lang.slice(0, 2)) === lang, [...left, ...wide].join(' | '));
    await shot(`front_${lang}`);
  }
  await p.evaluate(() => localStorage.clear());      // a first visit again
  await p.goto(BASE + 'web-cafeteria/index.html', { waitUntil: 'domcontentloaded' });
  await wait(3500);
  check('the first visit is in the language of the browser', await text('#brew-title') === 'Seis jeitos de preparar' && await p.evaluate(() => document.documentElement.lang) === 'pt-BR', await text('#brew-title'));
  for (const [lang, title] of [['es', 'Seis formas de prepararlo'], ['pt', 'Seis jeitos de preparar']]) {
    if (lang === 'es') await p.select('.nav [data-lang]', lang); else await p.evaluate(() => I18N.set('pt'));
    await wait(300);
    const left = await english(), wide = await overflow();
    check(`website in ${lang}`, await text('#brew-title') === title && !left.length, left.join(' | '));
    check(`website in ${lang} fits`, !wide.length, wide.join(' | '));
    await shot(`site_${lang}`);
  }
  const narrow = [];
  for (const lang of ['es', 'pt']) for (const width of [360, 390, 768, 1040, 1200, 1280, 1440]) {
    await p.setViewport({ width, height: +h });
    await p.evaluate((l) => I18N.set(l), lang);
    await wait(250);
    narrow.push(...(await overflow()).map((s) => `${lang} ${width}: ${s}`));
  }
  check('website fits from phone to desktop', !narrow.length, narrow.join(' | '));
  await p.setViewport({ width: +w, height: +h });
  await wait(300);
  await p.evaluate(() => I18N.set('en'));
  check('English comes back as it was written', await text('#brew-title') === 'Six ways to brew' && await text('.nav__play') === 'Play the kitchen');
  await p.evaluate(() => I18N.set('es'));

  await p.goto(BASE + 'kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 90000 });
  await wait(500);
  check('the kitchen keeps the language chosen on the website', await text('.kitchen__ask') === '¿Cómo quieres tu café?');
  let left = await english(), wide = await overflow();
  check('picker in es', !left.length && !wide.length && await text('[data-method=frenchpress] b') === 'Prensa francesa', [...left, ...wide].join(' | '));
  await shot('picker_es');
  await p.setViewport({ width: 360, height: 780 });
  await wait(400);
  wide = await overflow();
  check('picker fits on a phone', !wide.length, wide.join(' | '));
  await p.setViewport({ width: +w, height: +h });

  await p.evaluate(() => document.querySelector('[data-method=frenchpress]').click());
  await p.waitForFunction(() => document.querySelectorAll('[data-kitchen-steps] li').length > 0, { timeout: 90000 });
  await wait(1500);
  await kitchen((d) => { d.focus(); d.use(); });
  for (let n = 0; n < 160 && (await kitchen((d) => d.state())).busy; n++) await wait(250);
  const before = await kitchen((d) => d.state());
  await kitchen((d) => { d.focus(); });
  await wait(400);
  check('the brew runs in es', before.step === 1 && await text('[data-kitchen-recipe]') === 'Prensa francesa' && await text('[data-kitchen-target]') === 'Vaso dosificador: tomar', `step ${before.step} · ${await text('[data-kitchen-target]')}`);
  await p.keyboard.press('KeyB');
  await wait(500);
  left = await english(); wide = await overflow();
  check('card, tickets and shop in es', !left.length && !wide.length, [...left, ...wide].join(' | '));
  await shot('game_es');

  await p.select('.pause [data-lang]', 'pt');
  await wait(800);
  const after = await kitchen((d) => d.state());
  left = await english(); wide = await overflow();
  check('changing language keeps the brew', after.step === before.step && await p.evaluate(() => document.querySelectorAll('[data-kitchen-steps] .is-done').length) === 1 && await text('[data-kitchen-target]') === 'Copo dosador: pegar', `step ${after.step} · ${await text('[data-kitchen-target]')}`);
  check('card, tickets and shop in pt', !left.length && !wide.length, [...left, ...wide].join(' | '));
  await shot('game_pt');

  // Every recipe, in both languages: no English left on the card.
  await p.keyboard.press('KeyB');
  const bad = [];
  for (const lang of ['es', 'pt']) {
    await p.evaluate((l) => I18N.set(l), lang);
    for (const key of await p.$$eval('[data-method]', (els) => els.map((e) => e.dataset.method))) {
      await p.evaluate(() => document.querySelector('[data-kitchen-leave]').click());
      await p.evaluate((k) => document.querySelector(`[data-method=${k}]`).click(), key);
      await wait(350);
      bad.push(...(await english()).map((s) => `${lang} ${key}: ${s}`), ...(await overflow()).map((s) => `${lang} ${key}: ${s}`));
    }
  }
  check('the 15 recipes in es and pt', !bad.length, bad.slice(0, 8).join(' | '));
  await kitchen((d) => d.focus());
  await kitchen((d) => { d.aimAt('ColdWater'); });
  await wait(500);
  await shot('fridge_pt');
} catch (e) { ok = false; log.push('FAIL ' + e.message); }
console.log(JSON.stringify({ end: { ok, passed }, errors, log }, null, 1));
await b.close();
