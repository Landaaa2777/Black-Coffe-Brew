// The scenes over the kitchen: the opening of a new game, the phone of the bar and the call
// of Hugo Brandt with its replies, the story card of the shop, a call that rings out, and
// a scene in another language.
// Usage: node tools/kitchen-tests/dialogue.mjs <outDir> [width height]   (dev server on 5180)
import puppeteer from 'puppeteer-core';
import { keepMouse } from './keep-mouse.mjs';
import { SCENES } from '../../kitchen/idle/story.js';
const [outDir, w = '1600', h = '900'] = process.argv.slice(2);
// CHROME_ARGS replaces the graphics flags where Chrome is not on Windows.
const args = process.env.CHROME_ARGS?.split(' ') ?? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US'] });
const p = await b.newPage();
await keepMouse(p);
// This test is the one that wants the scenes: they start by themselves here.
await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('black-coffee-brew.scenes'); } catch { /* about:blank */ } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
p.on('dialog', (d) => d.accept());
await p.setViewport({ width: +w, height: +h });
p.setDefaultNavigationTimeout(120000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'black-coffee-brew.cafe';
const cafe = (fn, ...args) => p.evaluate(`(${fn})(document.querySelector('[data-kitchen]').cafeDebug, ...${JSON.stringify(args)})`);
const shown = (sel) => p.evaluate((s) => { const el = document.querySelector(s); return Boolean(el) && !el.hidden; }, sel);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el || el.disabled) return false; el.click(); return true; }, sel);
const peek = () => cafe((c) => c.talk.peek());
const scenes = () => cafe((c) => c.state().scenes);
// Wait for something that comes with the clock of the café (four ticks a second, fewer on a slow machine).
const comes = (sel) => p.waitForFunction((s) => { const el = document.querySelector(s); return Boolean(el) && !el.hidden; }, { timeout: 15000 }, sel).then(() => true, () => false);
const key = async (code) => { await p.keyboard.press(code); await wait(60); };

// The first two lines of the opening (story.js › SCENES).
const SAID = SCENES.opening.lines.slice(0, 2).map((line) => line[1]);
const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ' · ' + detail : ''}`);
  if (good) passed++; else ok = false;
}
async function open() {
  await p.goto('http://localhost:5180/kitchen.html?menu', { waitUntil: 'networkidle2' });
  await p.waitForFunction(() => document.querySelector('[data-kitchen]')?.kitchenDebug?.phys(), { timeout: 180000 });
  await p.evaluate(() => document.querySelector('[data-method=espresso]').click());
  await p.waitForFunction(() => !document.querySelector('[data-kitchen-hud]').hidden, { timeout: 180000 });
  await wait(1200);
}
// Go through the lines on the screen until the scene asks or ends.
async function toTheEnd() {
  for (let i = 0; i < 40; i++) {
    const now = await peek();
    if (!now || now.asking) return now;
    await key('Enter');
  }
  return peek();
}

try {
await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
await p.evaluate((k) => localStorage.removeItem(k), KEY);
await open();

/* ---- The opening ---------------------------------------------------------------------- */
// First the film: the café from the sea side. Enter cuts each flight of the camera short.
const film = await p.waitForFunction(() => document.querySelector('.film') && !document.querySelector('.film').hidden, { timeout: 30000 }).then(() => true, () => false);
// It opens with the owner at home and the drive down the avenue (films.mjs): a key cuts each of
// them short, and the café on its cliff comes after.
const onCliff = () => p.evaluate(() => document.querySelector('[data-film-caption]').textContent.startsWith('A café on the cliff'));
for (let i = 0; i < 60 && !(await onCliff()); i++) { await wait(1500); if (!(await onCliff())) await key('Enter'); }
check('a new game opens with the film of the café', film && await onCliff());
await wait(1500);
await p.screenshot({ path: `${outDir}/film.jpg`, type: 'jpeg', quality: 88 });
for (let i = 0; i < 60 && !(await shown('.talk')); i++) { await p.keyboard.press('Enter'); await wait(500); }
const first = await peek();
check('at its door is Don Anselmo', first?.name === 'Don Anselmo' && first.line === 0 && first.face === 'calm', JSON.stringify(first));
// The letters go with his voice, which takes longer to start on a slow machine.
let typing = await peek();
for (let i = 0; i < 200 && typing.text.length <= 3; i++) { await wait(50); typing = await peek(); }
check('his line is written letter by letter', typing.text.length > 3 && typing.text.length < SAID[0].length && SAID[0].startsWith(typing.text), typing.text);
await p.screenshot({ path: `${outDir}/opening.jpg`, type: 'jpeg', quality: 88 });
await key('Enter');
const whole = await peek();
check('Enter finishes the line, and does not skip it', whole.line === 0 && whole.text === SAID[0], whole.text);
await key('Enter');
const second = await peek();
check('Enter again goes to the next line', second.line === 1 && SAID[1].startsWith(second.text), JSON.stringify(second));
await key('KeyB');
check('the keys of the café wait while somebody speaks', !(await shown('.cafe__shop')) && (await peek()).line === 1);
await key('Enter'); await key('Enter');
const third = await peek();
check('each line has its face', second.face === 'calm' && third.line === 2 && third.face === 'worried', JSON.stringify(third));
for (let i = 0; i < 4; i++) await key('Enter');
const note = await peek();
check('a line that nobody says has no name', note.line === 4 && note.name === '' && await p.evaluate(() => document.querySelector('.talk').classList.contains('is-note')), JSON.stringify(note));
await p.evaluate(() => document.querySelector('.talk__box').click());
await p.evaluate(() => document.querySelector('.talk__box').click());
check('a click goes on like Enter', (await peek()).line === 5);
const end = await toTheEnd();
check('after the last line the scene closes and is saved', end === null && !(await shown('.talk')) && (await scenes()).opening === 0, JSON.stringify(await scenes()));
// A café that has sold something is one whose light was mended and whose boards are off
// (idle/cafe.js): the rest of this test is about a café that is open.
await cafe((c) => c.edit((s) => { s.lifetime = Math.max(s.lifetime, 1); }));
await cafe((c) => c.save());
await open();
await wait(1000);
check('it does not play again on the next visit', !(await shown('.talk')));

/* ---- The phone ---------------------------------------------------------------------- */
check('no call before the news', !(await shown('[data-cafe-phone]')));
// The rival grows with the clock, and a slow run would let it take the share back: its clock starts again here.
await cafe((c) => c.edit((s) => { s.lifetime = 5e8; s.rival.age = 0; }));      // 33 % of the market: the second piece of news
// Before the call, a regular: the share of the market that gives a face to what the company does.
await comes('.talk');
const regular = await peek();
// Enter ends the line being written, and the next one takes on to what he says.
for (let i = 0; i < 4 && (await peek())?.line === 0; i++) await key('Enter');
const says = await peek();
check('with a share of the market a regular gives the company a face', regular?.line === 0 && says?.name === 'Don Lucho', JSON.stringify(says));
check('and it is saved', await toTheEnd() === null && (await scenes())['face:0'] === 0, JSON.stringify(await scenes()));
await comes('[data-cafe-phone]');
const bell = await p.evaluate(() => { const el = document.querySelector('[data-cafe-phone]'); return el.hidden ? null : el.textContent; });
check('with the second piece of news the phone of the bar rings', /The phone of the bar is ringing · P: pick up/.test(bell ?? '') && (await cafe((c) => c.ringing())) > 20, String(bell));
await p.screenshot({ path: `${outDir}/ringing.jpg`, type: 'jpeg', quality: 88 });
await key('KeyP');
await wait(300);
const call = await peek();
check('P picks up: Hugo Brandt, unseen', call?.name === 'Hugo Brandt' && await p.evaluate(() => document.querySelector('.talk').classList.contains('is-dark')) && !(await shown('[data-cafe-phone]')), JSON.stringify(call));
const asked = await toTheEnd();
check('the call ends in three replies', asked?.asking && asked.replies === 3, JSON.stringify(asked));
await wait(200);
await p.screenshot({ path: `${outDir}/replies.jpg`, type: 'jpeg', quality: 88 });
// Yes: a false ending. The call is not kept as answered, and its one button goes back to before it.
await key('Digit3');
const pleased = await peek();
check('3 says yes, and he takes it', pleased && !pleased.asking && pleased.face === 'calm', JSON.stringify(pleased));
await toTheEnd();
await wait(300);
const sold = await p.evaluate(() => { const el = document.querySelector('.ending'); return el && !el.hidden ? el.textContent.replace(/\s+/g, ' ').trim() : null; });
check('a yes is a false ending: its card, an achievement, and the call not saved', /Now you serve coffee without coffee.*Go back to before the call/.test(sold ?? '')
  && (await scenes())['call:0'] === undefined && (await cafe((c) => c.state().feats)).includes('sold'), `${sold} ${JSON.stringify(await scenes())}`);
await p.screenshot({ path: `${outDir}/sold.jpg`, type: 'jpeg', quality: 88 });
await click('[data-cafe-unsell]');
check('its button goes back to before the call: the phone rings again', !(await shown('.ending')) && await comes('[data-cafe-phone]'));
await key('KeyP');
await wait(300);
await toTheEnd();
await key('Enter');
check('it waits for an answer', (await peek())?.asking === true);
await key('Digit1');
const answered = await peek();
check('1 tells him no, and he answers', answered && !answered.asking && answered.face === 'angry', JSON.stringify(answered));
const hung = await toTheEnd();
check('the call is saved with what was answered', hung === null && (await scenes())['call:0'] === 1 && (await cafe((c) => c.ringing())) === 0, JSON.stringify(await scenes()));
await wait(600);
check('the phone does not ring twice for one company', !(await shown('[data-cafe-phone]')) && !(await shown('.talk')));

/* ---- The story card ------------------------------------------------------------------- */
await key('KeyB');
const row = await p.evaluate(() => [...document.querySelectorAll('.cafe__shop:not([hidden]) .cafe__row')].find((li) => li.querySelector('[data-cafe-tales]'))?.textContent.replace(/\s+/g, ' ').trim());
check('the shop has the story, with the scenes played', /The story.*3 scenes to read again/.test(row ?? ''), String(row));
await click('[data-cafe-tales]');
await wait(400);
const card = await p.evaluate(() => [...document.querySelectorAll('.cafe__shop:not([hidden]) .cafe__row')].map((li) => li.textContent.replace(/\s+/g, ' ').trim()));
check('its card lists them in order', card.length === 3 && /Don Anselmo sells the bar.*Heard/.test(card[0]) && /Don Lucho and his daughter.*Heard/.test(card[1]) && /A call from MegaBrew Corp\..*Answered/.test(card[2]), JSON.stringify(card));
await click('[data-cafe-scene="call:0"]');
await wait(300);
check('a scene can be read again', (await peek())?.name === 'Hugo Brandt');
await key('Escape');
await wait(300);
const again = await scenes();
check('Esc leaves it, back at the card, and the first answer stands', !(await shown('.talk')) && (await shown('.cafe__tales')) && again['call:0'] === 1, JSON.stringify(again));
await key('Escape');

/* ---- A call that rings out -------------------------------------------------------------- */
await cafe((c) => c.edit((s) => { s.rival.level = 1; s.rival.age = 0; s.lifetime = 4e12; }));
// The regular of that company first, then its call.
await comes('.talk');
check('the next company has its own regular', await toTheEnd() === null && (await scenes())['face:1'] === 0, JSON.stringify(await scenes()));
check('the next company calls too', await comes('[data-cafe-phone]'));
await cafe((c) => c.phone(60));
await wait(500);
const missed = await scenes();
check('not picked up, it stops and counts as no answer', missed['call:1'] === -1 && !(await shown('[data-cafe-phone]')), JSON.stringify(missed));

/* ---- Another language ----------------------------------------------------------------- */
await p.evaluate(() => window.I18N.set('es'));
await cafe((c) => { c.tell('opening'); });
await wait(200);
await key('Enter');
const es = await peek();
check('the scenes speak the language of the page', es?.text === 'Así que tú eres quien va a comprar la cafetería. Yo soy Anselmo, y disculpa el desorden, pero hace dos años que nadie abre esta puerta.', es?.text);
await key('Enter'); await key('Enter');
await wait(200);
await p.screenshot({ path: `${outDir}/spanish.jpg`, type: 'jpeg', quality: 88 });
await key('Escape');
await p.evaluate(() => window.I18N.set('en'));

/* ---- The endless mode ------------------------------------------------------------------- */
// The last company bought: Beto says why there is always another one.
await key('Escape');
await cafe((c) => c.edit((s) => { s.rival.level = 3; s.rival.bought = true; s.rival.paid = true; }));
await comes('.talk');
const more = await peek();
check('with the last company bought, Beto says why another one is there', more?.name === 'Beto' && await toTheEnd() === null && (await scenes()).endless === 0, JSON.stringify(more));

} catch (err) { check('the test ran to the end', false, String(err.message)); }

console.log(JSON.stringify({ log, end: { ok, passed }, errors }, null, 1));
await b.close();
