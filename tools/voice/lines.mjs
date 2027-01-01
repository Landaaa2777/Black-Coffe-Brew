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
const window = {};
for (const lang of ['es', 'pt']) vm.runInNewContext(readFileSync(path(`i18n/${lang}.js`), 'utf8'), { window });

export function lines() {
  const out = [];
  const add = (id, who, face, en) => out.push({ id, who, face, en, es: window.BREW_TEXTS.es[en], pt: window.BREW_TEXTS.pt[en] });
  const scene = (id, s) => {
    const all = (list, at) => list.forEach(([face, text], i) => { if (face !== S.NOTE) add(`${at}-${i}`, s.who, face, text); });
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
    if (have.length) list[l.en] = { id: l.id, ...Object.fromEntries(have.map((lang) => [lang, all[`${lang}/${l.id}`].secs])) };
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
