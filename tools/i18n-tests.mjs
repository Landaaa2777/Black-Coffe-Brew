// Checks the dictionaries of i18n/ against the texts in the pages and the game: every
// text has a translation, none is left over, and each translation keeps the numbers and
// the {placeholders} of its English text. Needs no browser.
// Usage: node tools/i18n-tests.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const window = {};
for (const lang of ['es', 'pt']) vm.runInNewContext(read(`i18n/${lang}.js`), { window });

// The same word in every language, or a text that the code replaces at once.
const SAME = new Set(['Black Coffe Brew', 'Espresso', 'AeroPress', 'Cold brew', 'Hario Switch', 'Cuccumella', 'Chemex', 'Tamper', 'mg', 'Graphics: auto', 'Shift', 'Esc', 'Enter']);
const wordless = (s) => !/\p{L}{2}/u.test(s.replace(/\d+ (ml|mg|min|bar|°C)/g, ''));
const found = new Map();            // English text → where it was found
const add = (text, from) => { if (!SAME.has(text) && !wordless(text) && !found.has(text)) found.set(text, from); };

// The pages: text between tags, and the attributes that i18n.js translates.
for (const page of ['index.html', 'web-cafeteria/index.html', 'kitchen.html', 'tower.html']) {
  const html = read(page).replace(/<!--[\s\S]*?-->|<(script|style|noscript)\b[\s\S]*?<\/\1>/g, '').replace(/&nbsp;/g, ' ');
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  for (const [, tag, text] of html.matchAll(/<([^>]*)>([^<]*)/g)) {
    const context = tag.match(/data-i18n="([^"]+)"/)?.[1];
    if (clean(text)) add(context ? `${context}|${clean(text)}` : clean(text), page);
  }
  for (const [, text] of html.matchAll(/\s(?:aria-label|alt|title|data-alt)="([^"]+)"/g)) add(clean(text), page);
  add(clean(html.match(/<meta name="description" content="([^"]+)"/)[1]), page);
}

// The code: the strings inside t(…), low(…) and setStatus(…), and the tables of texts.
const literals = (s) => [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]);
function calls(code, name) {
  const out = [];
  for (const m of code.matchAll(new RegExp(`(?<![\\w.])${name}\\(`, 'g'))) {
    let depth = 1, i = m.index + m[0].length, end = 0, quote = '';
    for (; depth && i < code.length; i++) {
      const c = code[i];
      if (quote) { if (c === quote) quote = ''; continue; }
      if (c === "'" || c === '`') quote = c;
      else if ('({['.includes(c)) depth++;
      else if (')}]'.includes(c)) depth--;
      else if (c === ',' && depth === 1 && !end) end = i;        // only the first argument is a text
    }
    const arg = code.slice(m.index + m[0].length, end || i - 1);
    // In "a === 'x' ? 'One' : 'Two'" the string compared is not a text.
    out.push(...literals(arg.replace(/===? ?'[^']*'/g, '')));
  }
  return out;
}
const game = read('kitchen/game.js'), cafe = read('kitchen/idle/cafe.js'), physics = read('kitchen/physics.js'), cooler = read('kitchen/fx/cooler.js'), site = read('web-cafeteria/main.js');
const between = (code, a, b) => { const from = code.indexOf(a); if (from < 0) throw new Error(`not found: ${a}`); return code.slice(from, code.indexOf(b, from)); };
const pouring = read('kitchen/pouring.js'), lab = read('kitchen/fx/brew-lab.js'), kit = read('kitchen/fx/kit.js');
for (const [file, code] of Object.entries({ 'game.js': game, 'cafe.js': cafe, 'web-cafeteria/main.js': site, 'pouring.js': pouring, 'world.js': read('kitchen/idle/world.js') }))
  for (const name of ['t', 'low', 'setStatus']) for (const text of calls(code, name)) if (text) add(text, file);
// doing(name, 'What to do'): the texts are after the name.
for (const m of game.matchAll(/(?<![\w.])doing\(\w+, ([^;]+?)\);/g)) literals(m[1].replace(/===? ?'[^']*'/g, '')).forEach((s) => add(s, 'game.js'));
// job('What to do', how, 'why not now'): the hands on the counter and the reason they cannot. And what free play is about.
for (const text of calls(game, 'job')) if (text) add(text, 'game.js');
for (const line of game.split('\n')) if (/(?<![\w.])job\(|^\s+: .*under the chute|^\s+const empty = |^\s+about: '/.test(line)) literals(line).filter((s) => / /.test(s) && /^[A-Z].*\.$/.test(s)).forEach((s) => add(s, 'game.js'));
// The labels of the pouring steps, the button that pours, and the pieces of the brewing kits.
for (const [, text] of between(game, 'function counterPours', '\n  }').matchAll(/label: '([^']+)'/g)) add(text, 'game.js');
literals(between(game, 'const BUTTON', ';')).filter((s) => !s.startsWith('(')).forEach((s) => add(s, 'game.js'));
literals(between(lab, 'const INTO', ';')).forEach((s) => add(s, 'brew-lab.js'));
for (const [, text] of between(lab, 'function pour(', '\n  }').matchAll(/'([A-Z][^']+)'/g)) if (/ /.test(text) || /^[A-Z][a-z]+$/.test(text)) add(text, 'brew-lab.js');
for (const [, text] of kit.matchAll(/body\('\w+','([^']+)'/g)) add(text, 'kit.js');
const recipes = between(game, 'const RECIPES', 'const GRADES');
for (const [, text] of recipes.matchAll(/(?:text|name|done): '([^']+)'/g)) add(text, 'RECIPES');
for (const [, list] of recipes.matchAll(/facts: \[(.+)\]/g)) literals(list).forEach((s) => add(s, 'RECIPES'));
literals(between(game, 'const GRADES', ';')).forEach((s) => add(s, 'GRADES'));
const special = between(game, 'const specialties', 'for(const [key');
for (const [, name, actions] of special.matchAll(/\w+:\['([^']+)',\d+,\d+,\d+,'[^']+',\[([\s\S]*?)\]\]\]/g)) {
  add(name, 'specialties');
  for (const [, text] of (actions + ']').matchAll(/\['\w+','([^']+)'\]/g)) add(text, 'specialties');
}
for (const [, text] of game.matchAll(/(?:^|[{ ,])text:'([^']+)'/g)) add(text, 'specialties');
for (const [, head] of game.matchAll(/facts:\[(\['Coffee'.+)\]/g)) for (const [, text] of head.matchAll(/\['([^']+)'/g)) add(text, 'specialties');
for (const [, text] of between(game, 'const PARTS', '\n};').matchAll(/(?:label|verb): ?'([^']+)'/g)) add(text, 'PARTS');
for (const m of between(game, 'const RIGS', '\n  };').matchAll(/text: '([^']+)'/g)) add(m[1], 'RIGS');
literals(between(site, 'const states = [', ';')).forEach((s) => add(s, 'web-cafeteria/main.js'));
// The game's menu: its own t(…) calls, the three states of a level and the word of each option.
const menu = read('menu.js');
for (const text of calls(menu, 't')) if (text) add(text, 'menu.js');
for (const text of ['Continue', 'Play', 'Done', 'You are here', 'Locked']) add(text, 'menu.js');
for (const [, text] of menu.matchAll(/word: '([^']+)'/g)) add(text, 'menu.js');
// The tower: its own t(…) calls, the story of each floor and the texts of its panel.
const tower = read('tower/game.js');
for (const text of calls(tower, 't')) if (text) add(text, 'tower/game.js');
// The story of each company: what reaches the kitchen, and the panels and the floors of its tower.
literals(between(read('kitchen/idle/story.js'), 'export const STORY', '\n];')).forEach((s) => add(s, 'story.js'));
literals(between(tower, 'const texts = {', '}[mode]')).forEach((s) => add(s, 'tower/game.js'));
// The scenes: their titles, their lines and their replies; what the dialogue writes itself.
literals(between(read('kitchen/idle/story.js'), 'export const SCENES', '\n};')).forEach((s) => add(s, 'story.js'));
// Beto, the first time each kind of sabotage comes.
literals(between(read('kitchen/idle/story.js'), 'export const BETO_SAYS', '\n};')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const GUEST_SAYS', '\n};')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const BETO_HELLO', '\n};')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const FILM', '\n};')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const GOSSIP', '\n];')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const DIRT_SAYS', '\n];')).forEach((s) => add(s, 'story.js'));
literals(between(read('kitchen/idle/story.js'), 'export const REGULARS', '\n};')).forEach((s) => add(s, 'story.js'));
// What is heard in a tower: the speakers, the recorded voice, Beto.
literals(between(read('kitchen/idle/story.js'), 'export const TOWER', '\n};')).forEach((s) => add(s, 'story.js'));
for (const text of calls(read('kitchen/idle/dialogue.js'), 't')) if (text) add(text, 'dialogue.js');
for (const text of calls(read('kitchen/options.js'), 't')) if (text) add(text, 'options.js');
literals(between(cafe, 'const PART_SAYS', ';')).filter((x) => / /.test(x)).forEach((x) => add(x, 'cafe.js'));
literals(between(cafe, 'const SCENES_SAID', ';')).forEach((s) => add(s, 'cafe.js'));
for (const [, text] of cafe.matchAll(/data-cafe-t="([^"]+)"/g)) add(text, 'cafe.js');
literals(between(game, 'sayAgain(paid ', ';')).forEach((s) => add(s, 'game.js'));
for (const [, text] of game.matchAll(/sayAgain\('([^']+)'\)/g)) add(text, 'game.js');
literals(between(cafe, 'const keys =', ';')).forEach((s) => add(s, 'cafe.js'));
literals(between(read('kitchen/quality.js'), 'const CHOICES', ';')).forEach((s) => add(s, 'quality.js'));
for (const [, text] of read('kitchen/idle/config.js').matchAll(/^  \['\w+', '([^']+)', \d+(?:, \d+)?\]/gm)) add(text, 'config.js');
// The upgrades and the achievements of the café, and what is picked between two floors of the tower.
for (const file of ['kitchen/idle/config.js', 'tower/config.js'])
  for (const [, name, text] of read(file).matchAll(/\{ id: '\w+', name: '([^']+)'(?:, text: '([^']+)')?/g)) { add(name, file); if (text) add(text, file); }
for (const [, text] of cooler.matchAll(/done\('([^']+)'\)/g)) add(text, 'cooler.js');
for (const [, text] of cooler.matchAll(/\['\w+',-?[\d.]+,'([^']+)'\]/g)) add(text, 'cooler.js');
// physics.js names the loose things from their node: run its own function on its own list.
const named = vm.runInNewContext(`${between(physics, 'const PROP_MATERIAL', '\n};')}\n};${between(physics, 'const LABELS', 'export const PROP_NAMES').replace('export ', '')};Object.keys(PROP_MATERIAL).map(propLabel)`);
named.forEach((s) => add(s, 'physics.js'));
add('Saucer', 'physics.js');

let failed = 0;
const fail = (line) => { failed++; console.log(`FAIL ${line}`); };
const numbers = (s) => (s.replace(/V60/g, '').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []).sort().join(' ');
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join(' ');
for (const [lang, texts] of Object.entries(window.BREW_TEXTS)) {
  for (const [en, from] of found) if (!(en in texts)) fail(`${lang}: no translation for "${en}" (${from})`);
  for (const [en, out] of Object.entries(texts)) {
    if (!found.has(en)) fail(`${lang}: "${en}" is not in the pages or the game any more`);
    if (numbers(en) !== numbers(out)) fail(`${lang}: the numbers differ: "${en}" / "${out}"`);
    if (holes(en) !== holes(out)) fail(`${lang}: the placeholders differ: "${en}" / "${out}"`);
  }
}
console.log(`${found.size} texts, ${Object.keys(window.BREW_TEXTS).length} languages: ${failed ? `${failed} problems` : 'all translated'}`);
process.exit(failed ? 1 : 0);
