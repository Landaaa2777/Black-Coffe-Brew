// The voices (kitchen/speech.js) in a scene: the letters keep up with the recording, one line
// follows another by itself and the last one waits, a line is cut when the player goes on, the
// subtitles can be hidden, and a line with no recording is read as before. The recordings are
// made up here (a tone of a known length), so it needs no kitchen and none of the real ones.
// Usage: node tools/kitchen-tests/voices.mjs   (dev server on 5180)
import puppeteer from 'puppeteer-core';

const args = process.env.CHROME_ARGS?.split(' ') ?? [];
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: 'new', args: [...args, '--lang=en-US', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.message)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
let passed = 0, ok = true;
function check(name, good, detail = '') {
  log.push(`${good ? 'ok  ' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`);
  if (good) passed++; else ok = false;
}

// A tone as a WAV file: the browser reads what is inside, not the name.
function tone(secs, rate = 16000) {
  const n = Math.round(secs * rate), out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(9000 * Math.sin(i * 0.09)), 44 + i * 2);
  return out;
}
const FIRST = 'The first line, said aloud.', SECOND = 'And the second one.', NOBODY = 'Nobody says this.', LAST = 'The last one.', PLAIN = 'There is no recording of this.', TOLD = 'He puts the keys on the table.', THOUGHT = 'Said by two voices.';
const index = { v: 'test', lines: { [FIRST]: { id: 'a', en: 1.5, es: 1.5 }, [SECOND]: { id: 'b', en: 1 }, [LAST]: { id: 'c', en: 0.8 }, [TOLD]: { id: 'd', en: 1 }, [`${THOUGHT}|woman`]: { id: 'e', en: 1 }, [`${THOUGHT}|man`]: { id: 'f', en: 2 } } };
const asked = [];
await p.setRequestInterception(true);
p.on('request', (r) => {
  const { pathname } = new URL(r.url());
  if (pathname.endsWith('/voice/index.json')) r.respond({ contentType: 'application/json', body: JSON.stringify(index) });
  else if (/\/voice\/\w\w\/\w\.mp3$/.test(pathname)) { asked.push(pathname.slice(-8)); r.respond({ contentType: 'audio/mpeg', body: tone({ a: 1.5, b: 1, c: 0.8, d: 1, e: 1, f: 2 }[pathname.at(-5)]) }); }
  else r.continue();
});

try {
  await p.goto('http://localhost:5180/tools/kitchen-tests/blank.html', { waitUntil: 'domcontentloaded' });
  await p.evaluate(async () => {
    document.head.innerHTML = '<base href="/"><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/styles.css">';
    localStorage.removeItem('black-coffee-brew.options');
    const { createDialogue } = await import('/kitchen/idle/dialogue.js');
    const { createSpeech } = await import('/kitchen/speech.js');
    const options = await import('/kitchen/options.js');
    const ctx = new AudioContext();
    const w = window.test = { lang: 'en', ducks: [], tones: 0, options };
    w.speech = createSpeech({ context: () => ctx, out: () => ctx.destination, duck: (on) => w.ducks.push(on), lang: () => w.lang });
    w.talk = createDialogue(document.body, { t: (s) => s, speech: () => w.speech, voice: () => { w.tones++; } });
    await w.speech.ready;
  });
  const peek = () => p.evaluate(() => window.test.talk.peek());
  const play = (scene) => p.evaluate((s) => { window.test.tones = 0; window.test.ducks.length = 0; window.test.answer = undefined; window.test.talk.play(s).then((n) => { window.test.answer = n; }); }, scene);
  const soon = (fn, ...rest) => p.waitForFunction(fn, { timeout: 6000, polling: 20 }, ...rest).then(() => true, () => false);

  await play({ who: 'anselmo', title: 'A talk', lines: [['calm', FIRST], ['calm', SECOND], ['note', NOBODY], ['calm', LAST]] });
  check('a recorded line is heard', await soon(() => window.test.speech.speaking() && window.test.talk.peek().text.length > 2));
  const half = await peek();
  check('its letters keep up with the voice', half.line === 0 && half.text.length < FIRST.length && FIRST.startsWith(half.text), half.text);
  check('the music steps back', await p.evaluate(() => window.test.ducks.at(-1) === true));
  check('the next line follows by itself', await soon(() => window.test.talk.peek().line === 1));
  check('a note with no recording comes after it, and waits', await soon(() => window.test.talk.peek().line === 2));
  await wait(1800);
  check('...until the player goes on', (await peek()).line === 2 && (await peek()).text === NOBODY);
  await p.keyboard.press('Enter');
  check('the last line is said', await soon(() => window.test.talk.peek().line === 3 && window.test.speech.speaking()));
  await wait(2200);
  check('and it waits too: the scene does not close by itself', (await peek())?.line === 3 && (await peek()).text === LAST);
  check('with nobody speaking the music is back', await p.evaluate(() => window.test.ducks.at(-1) === false && !window.test.speech.speaking()));
  await p.keyboard.press('Enter');
  check('the scene ends', await soon(() => window.test.answer === 0));

  // The narrator: no name, no face, and the scene goes on by itself after him.
  await play({ who: 'brandt', dark: true, title: 'A talk', lines: [['note', TOLD], ['calm', LAST]] });
  check('the narrator is heard', await soon(() => window.test.speech.speaking() && window.test.talk.peek().text.length > 2));
  check('with no name on the screen', await p.evaluate(() => document.querySelector('[data-talk-name]').textContent === '' && document.querySelector('.talk').classList.contains('is-note')));
  check('and what follows comes by itself', await soon(() => window.test.talk.peek()?.line === 1));
  await p.keyboard.press('Escape');

  // A line of two voices is asked for with whose it is, and each has its length.
  asked.length = 0;
  const both = await p.evaluate(async (x) => { const w = window.test.speech; const out = [w.secs(x), w.secs(x, 'woman'), w.secs(x, 'man')]; await w.say(x, '', 'man').started; w.stop(); return out; }, THOUGHT);
  check('a line of two voices is said by the one asked for', both.join() === '0,1,2' && asked.join() === 'en/f.mp3', `${both} ${asked}`);
  check('the radio and the tables have a way of their own', await p.evaluate(async (x) => { const r = []; for (const way of ['radio', 'table']) { r.push(await window.test.speech.say(x, way).started); window.test.speech.stop(); } return r.every(Boolean); }, FIRST));

  // Going on cuts the voice.
  await play({ who: 'rosa', title: 'A talk', lines: [['calm', FIRST], ['calm', PLAIN]] });
  await soon(() => window.test.talk.peek().text.length > 1);
  await p.keyboard.press('Enter');
  check('one press finishes the text, and the voice goes on', (await peek()).text === FIRST && await p.evaluate(() => window.test.speech.speaking()));
  await p.keyboard.press('Enter');
  check('another cuts it and goes to the next line', (await peek()).line === 1 && !(await p.evaluate(() => window.test.speech.speaking())));
  check('a line with no recording has its tones', await soon(() => window.test.tones > 3));
  await p.keyboard.press('Escape');

  // The replies are asked for when the voice ends, and the answer is said.
  await play({ who: 'envoy', title: 'A talk', lines: [['calm', SECOND]], replies: ['Yes', 'No'], quiet: 2, after: [[['calm', LAST]], [['calm', FIRST]]] });
  check('the replies come when the voice ends', await soon(() => window.test.talk.peek()?.asking));
  await p.keyboard.press('1');
  check('the answer is said aloud', await soon((last) => window.test.speech.speaking() && last.startsWith(window.test.talk.peek().text || '-'), LAST));
  await p.keyboard.press('Escape');
  check('skipping a scene silences it', !(await p.evaluate(() => window.test.speech.speaking())));

  // The subtitles.
  const size = () => p.evaluate(() => document.querySelector('[data-talk-text]').getBoundingClientRect().width);
  await p.evaluate(() => window.test.options.setOption('subs', false));
  await play({ who: 'lucho', title: 'A talk', lines: [['calm', FIRST], ['calm', PLAIN]] });
  await soon(() => window.test.talk.peek().text.length > 4);
  check('with the subtitles hidden a recorded line is only heard', await size() <= 1, String(await size()));
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  await soon(() => window.test.talk.peek().text.length > 6);
  check('but one with no recording is still written', await size() > 20, String(await size()));
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.test.options.setOption('subs', true));

  // The language of the page, and the voices turned off.
  asked.length = 0;
  await p.evaluate(() => { window.test.lang = 'es'; });
  await play({ who: 'carmen', title: 'A talk', lines: [['calm', FIRST], ['calm', SECOND]] });
  await soon(() => window.test.speech.speaking() && window.test.talk.peek().text.length > 2);
  check('each language has its own recordings', asked.join() === 'es/a.mp3', asked.join());
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.test.options.setOption('voice', 0));
  await play({ who: 'carmen', title: 'A talk', lines: [['calm', FIRST]] });
  check('with the voices at zero the tones are back', await soon(() => window.test.tones > 2) && !(await p.evaluate(() => window.test.speech.speaking())));
  await p.keyboard.press('Escape');
  check('no errors', errors.length === 0, errors.join(' | '));
} catch (e) { ok = false; log.push(`FAIL ${e.message}`); }
console.log(JSON.stringify({ end: { ok, passed, total: log.length }, errors: errors.slice(0, 6), log }, null, 1));
await b.close();
process.exit(ok ? 0 : 1);
