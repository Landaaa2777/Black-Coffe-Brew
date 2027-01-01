// Every line of the story that somebody says aloud, in the three languages, with an id that
// does not change: where it is in kitchen/idle/story.js. The other tools of this folder read it.
//   node tools/voice/lines.mjs            what is recorded, what is missing, what changed since
//   node tools/voice/lines.mjs --sheet    write tools/voice/lines.csv, the sheet for whoever reads
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
export const path = (p) => fileURLToPath(new URL(p, root));
export const LANGS = ['en', 'es', 'pt'];
export const VOICES = 'kitchen/assets/voice/';
const TAKES = 'tools/voice/takes.json';       // what each recording says: a mark of its text

// story.js is a module with no package.json to say so: read it as one.
const source = readFileSync(path('kitchen/idle/story.js'), 'utf8');
const S = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const RIVALS = [...readFileSync(path('kitchen/idle/config.js'), 'utf8').match(/export const RIVALS = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const window = {};
for (const lang of ['es', 'pt']) vm.runInNewContext(readFileSync(path(`i18n/${lang}.js`), 'utf8'), { window });

export function lines() {
  const out = [];
  // `key` is what the game asks for it by, when that is not just its text in English; `say` turns
  // the text of the screen into what is said, when that is not the same.
  const add = (id, who, face, en, { key = en, say = (s) => s } = {}) => out.push({ id, who, face, key, en: say(en), es: say(window.BREW_TEXTS.es[en]), pt: say(window.BREW_TEXTS.pt[en]) });
  // The narrator: the same words in two scenes are recorded once.
  const told = new Set();
  const tell = (id, en, how) => { if (!told.has(en)) { told.add(en); add(id, 'narrator', 'calm', en, how); } };
  const scene = (id, s) => {
    const all = (list, at) => list.forEach(([face, text], i) => { if (face === S.NOTE) tell(`${at}-${i}`, text); else add(`${at}-${i}`, s.who, face, text); });
    all(s.lines, id);
    (s.after ?? []).forEach((list, n) => all(list, `${id}-answer${n + 1}`));
  };
  const walk = (o, id) => {
    if (o && typeof o === 'object') { if (o.lines) scene(id, o); else for (const [k, v] of Object.entries(o)) walk(v, id ? `${id}-${k}` : k); }
  };
  walk(S.SCENES, '');
  walk(S.REGULARS, '');
  walk(S.GUEST_SAYS, 'beto');
  walk(S.BETO_HELLO, 'beto-hello');
  walk(S.BETO_SAYS, 'beto');
  // The tower: short lines, in the middle of the fight.
  const T = S.TOWER;
  T.speakers.forEach((x, i) => add(`tower-speakers-${i + 1}`, S.BRANDT, 'angry', x));
  T.block.forEach((x, i) => add(`tower-block-${i + 1}`, S.BRANDT, 'angry', x));
  T.truth.up.forEach((x, i) => add(`tower-up-${i}`, S.BRANDT, 'calm', x));
  T.truth.down.forEach((x, i) => add(`tower-down-${i}`, S.BRANDT, 'calm', x));
  S.STORY.forEach((s, i) => add(`tower-boss-${i + 1}`, S.BRANDT, 'angry', s.boss));
  T.notices.forEach((x, i) => add(`tower-notice-${i}`, 'building', 'calm', x));
  for (const [k, v] of Object.entries(T.beto)) [v].flat().forEach((x, i, all) => add(`tower-beto-${k}${all.length > 1 ? `-${i}` : ''}`, 'beto', ['left', 'right', 'behind', 'ahead'].includes(k) ? 'shout' : 'calm', x));
  // The films: the narrator, and at home and on the drive each of the two who can play.
  for (const [k, v] of Object.entries(S.FILM)) [v].flat().forEach((x, i, all) => {
    const id = `film-${k}${all.length > 1 ? `-${i + 1}` : ''}`;
    if (k === 'wake' || k === 'drive') for (const who of ['woman', 'man']) add(`${id}-${who}`, `owner-${who}`, 'calm', x, { key: `${x}|${who}` }); else tell(id, x);
  });
  // The story of each company: the radio of the kitchen, and the papers on each floor of its tower.
  // The income it leaves is a number of each game: it is read, not said.
  const noSum = (s) => s.replace(/[^.]*\{x\}[^.]*\.\s*$/, '').trim();
  S.STORY.forEach((s, c) => {
    s.news.forEach((x, i) => add(`radio-news-${c + 1}-${i + 1}`, 'news', 'calm', x));
    s.ads.forEach((x, i) => add(`radio-ad-${c + 1}-${i + 1}`, 'advert', 'calm', x));
    tell(`tower-intro-${c + 1}`, s.intro);
    s.memos.forEach((x, i) => tell(`tower-memo-${c + 1}-${i + 1}`, x));
    tell(`tower-won-${c + 1}`, s.won, { say: noSum });
  });
  tell('tower-manager', T.manager);
  // The customers. They say MegaBrew, as people do, where the screen says MegaBrew Corp.
  S.DIRT_SAYS.forEach((x, i) => add(`guest-dirt-${i + 1}`, `guest-${S.guestOf(i)}`, 'calm', x));
  RIVALS.forEach((name, c) => S.GOSSIP.forEach((x, i) => add(`guest-gossip-${c + 1}-${i + 1}`, `guest-${S.guestOf(i)}`, 'calm', x, { key: x.replace('{name}', name), say: (s) => s.replace('{name}', name.replace(/ (Corp\.|AG|Ltd\.)$/, '')) })));
  const seen = new Set();
  for (const l of out) {
    if (seen.has(l.id)) throw new Error(`the same id twice: ${l.id}`);
    seen.add(l.id);
    for (const lang of LANGS) if (!l[lang]) throw new Error(`${l.id}: no ${lang}`);
  }
  return out;
}
export const mark = (text) => createHash('sha1').update(text).digest('hex').slice(0, 12);
export const takes = () => (existsSync(path(TAKES)) ? JSON.parse(readFileSync(path(TAKES), 'utf8')) : {});
export const keep = (all) => writeFileSync(path(TAKES), `${JSON.stringify(all, Object.keys(all).sort().concat('mark', 'secs'), 1)}\n`);

// Whether the recording of a line says what the line says today.
export const good = (all, lang, line) => all[`${lang}/${line.id}`]?.mark === mark(line[lang]) && existsSync(path(`${VOICES}${lang}/${line.id}.mp3`));

// What the game reads: only the recordings that say what is on the screen.
export function writeIndex(all = takes()) {
  const list = {};
  for (const l of lines()) {
    const have = LANGS.filter((lang) => good(all, lang, l));
    if (have.length) list[l.key] = { id: l.id, ...Object.fromEntries(have.map((lang) => [lang, all[`${lang}/${l.id}`].secs])) };
  }
  const body = JSON.stringify(list);
  writeFileSync(path(`${VOICES}index.json`), `{"v":"${mark(body + JSON.stringify(all)).slice(0, 8)}","lines":${body}}\n`);
  return Object.keys(list).length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = lines(), have = takes();
  if (process.argv.includes('--sheet')) {
    const cell = (s) => `"${s.replace(/"/g, '""')}"`;
    writeFileSync(path('tools/voice/lines.csv'), `\ufeff${['id,who,face,en,es,pt', ...all.map((l) => [l.id, l.who, l.face, l.en, l.es, l.pt].map(cell).join(','))].join('\n')}\n`);
  }
  for (const lang of LANGS) {
    const ok = all.filter((l) => good(have, lang, l)), old = all.filter((l) => have[`${lang}/${l.id}`] && !good(have, lang, l));
    console.log(`${lang}: ${ok.length} of ${all.length} lines recorded${old.length ? `; to say again: ${old.map((l) => l.id).join(', ')}` : ''}`);
  }
  const by = {};
  for (const l of all) by[l.who] = (by[l.who] ?? 0) + 1;
  console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(' · '));
  console.log(LANGS.map((lang) => `${lang} ${all.reduce((n, l) => n + l[lang].length, 0)} letters`).join(' · '));
}
