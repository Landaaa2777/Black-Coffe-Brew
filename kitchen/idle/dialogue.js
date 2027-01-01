/* ==========================================================================
   BLACK COFFEE BREW · DIALOGUE
   A scene of story.js › SCENES played over the kitchen: a still portrait, a
   name, and one line at a time written letter by letter. HTML over the 3D
   view, so it costs nothing to draw.

   A line with a recording (kitchen/speech.js) is said aloud: its letters keep up
   with the voice, and when it ends the next line follows, as in a conversation.
   The last one waits for the player, and so does a line with no recording. What nobody
   in the scene says (NOTE) is told by the narrator, and never through the phone or the screen.

   play(scene) returns a promise of what was answered: 0 for a scene with
   nothing to answer, else the reply picked (1 for the first).
     click, Enter, Space   finish the line, then go to the next
     1, 2, 3               pick a reply
     Esc, or Skip          leave: a scene with replies answers its `quiet` one
   Inside a film (`inFilm`) the game keeps the mouse: Space, P and Esc pause it all
   (game.js), S leaves, and the mouse is let go only to pick a reply (`free`, `hold`).
   While a scene is open its keys go no further: the kitchen and the shop do
   not hear them. Who starts a scene frees the mouse first (cafe.js › tell).
   ========================================================================== */
import { portrait, NAMES } from './portraits.js';
import { pace } from '../speech.js';
import { subtitles } from '../options.js';

const LETTER = 26;          // ms for each letter
const PAUSE = 240;          // ms more after a full stop, a colon or a question mark
const BREATH = 450;         // ms between one line said aloud and the next
const NOTE = 'note';        // story.js: a line of the narrator, with no face and no name

export function createDialogue(host, { t, click, photo, voice, speech, inFilm, free, back, pause }) {
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const box = document.createElement('section');
  box.className = 'talk';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.tabIndex = -1;          // takes the focus itself: no button is lit before a key is pressed
  box.innerHTML = `
    <div class="talk__portrait" data-talk-portrait></div>
    <div class="talk__box" data-talk-box>
      <p class="talk__name" data-talk-name></p>
      <p class="talk__line"><span data-talk-text aria-hidden="true"></span><span class="visually-hidden" data-talk-full aria-live="polite"></span></p>
      <ol class="talk__replies" data-talk-replies hidden></ol>
      <div class="talk__foot">
        <span class="talk__hint" data-talk-hint></span>
        <button class="talk__skip" type="button" data-talk-pause hidden></button>
        <button class="talk__skip" type="button" data-talk-skip></button>
      </div>
    </div>`;
  host.append(box);
  const artEl = box.querySelector('[data-talk-portrait]');
  const nameEl = box.querySelector('[data-talk-name]');
  const textEl = box.querySelector('[data-talk-text]');
  const fullEl = box.querySelector('[data-talk-full]');
  const repliesEl = box.querySelector('[data-talk-replies]');
  const hintEl = box.querySelector('[data-talk-hint]');
  const skipEl = box.querySelector('[data-talk-skip]');
  const pauseEl = box.querySelector('[data-talk-pause]');      // of a film, where there is no key for it

  let scene = null;           // the scene being played
  let lines = [];             // its lines still to show, then the ones that answer the reply
  let at = -1;                // the line on the screen
  let shown = 0;              // letters of it written so far
  let timer = 0;
  let asking = false;         // the replies are on the screen
  let reply = 0;              // what was answered
  let done = null;            // resolves the promise of play()
  let take = null;            // the recording of the line on the screen, while it is said (speech.js › say)
  let marks = [];             // when each of its letters is said
  let held = false;           // the game is paused
  let going = false;          // the next line is about to follow by itself

  const text = () => t(lines[at][1]);
  const leave = () => t('Skip · Esc').replace('Esc', inFilm?.() ? 'S' : 'Esc');
  const written = () => shown >= text().length;

  function write() {
    const full = text();
    textEl.textContent = full.slice(0, shown);
    hintEl.textContent = asking ? (matchMedia('(pointer: coarse)').matches ? '' : t('1, 2: answer').replace('1, 2', scene.replies.map((_, i) => i + 1).join(', '))) : written() ? (matchMedia('(pointer: coarse)').matches ? t('Tap: go on') : t('Click or Enter: go on')) : '';
  }
  function type() {
    clearTimeout(timer);
    if (held) return;
    if (written()) { write(); return; }
    shown += 1;
    write();
    const last = text()[shown - 1];
    // Heard as well as read: a tone every third letter, at the pitch of who speaks (sound.js › voice).
    if (shown % 3 === 1 && /\p{L}/u.test(last)) voice?.(lines[at][0] === NOTE ? null : scene.who);
    timer = setTimeout(type, LETTER + ('.:?'.includes(last) ? PAUSE : 0));
  }
  // The letters of a line said aloud keep up with the voice.
  function follow() {
    clearTimeout(timer);
    if (held) return;
    const part = take ? take.part() : 1;
    while (shown < marks.length && marks[shown] <= part) shown += 1;
    write();
    if (!written()) timer = setTimeout(follow, LETTER);
  }
  // Say the line on the screen, if there is a recording of it. With the subtitles off only the voice is left.
  function aloud() {
    const through = lines[at][0] === NOTE ? '' : scene.dark ? 'phone' : scene.screen ? 'screen' : '';
    const mine = take = speech?.()?.say(lines[at][1], through) ?? null;
    box.classList.toggle('is-heard', Boolean(mine) && !subtitles());
    if (!mine) return false;
    marks = pace(text());
    mine.started.then((ok) => {
      if (take !== mine) return;
      if (ok) { if (!written()) follow(); return; }
      take = null;
      box.classList.remove('is-heard');
      type();
    });
    mine.ended.then((whole) => {
      if (take !== mine || !whole) return;
      take = null;
      shown = text().length;
      clearTimeout(timer);
      write();
      if (at + 1 < lines.length || (scene.replies && !reply)) { going = true; timer = setTimeout(next, BREATH); }
    });
    return true;
  }
  function hush() { take = null; speech?.()?.stop(); }
  // Put line `at` on the screen: who says it and with what face, then its letters.
  function show() {
    const [face] = lines[at];
    const said = face !== NOTE;
    box.classList.toggle('is-note', !said);
    if (said) {
      artEl.dataset.face = face;
      // A still of the 3D model, when the kitchen has one for this face (idle/world.js).
      const img = artEl.querySelector('img'), url = img && photo?.(scene.who, face, scene.guise);
      if (url) img.src = url;
    }
    nameEl.textContent = said ? (scene.dark && scene.guise ? t('A voice you know') : NAMES[scene.who]) : '';
    fullEl.textContent = (said ? `${nameEl.textContent}: ` : '') + text();
    shown = calm ? text().length : 0;
    hush();
    if (aloud()) write(); else { box.classList.remove('is-heard'); type(); }
  }
  function ask() {
    asking = true;
    box.classList.remove('is-heard');
    repliesEl.innerHTML = scene.replies.map((r, i) => `<li><button type="button" class="talk__reply" data-talk-reply="${i + 1}"><kbd>${i + 1}</kbd> ${t(r)}</button></li>`).join('');
    repliesEl.hidden = false;
    write();
    repliesEl.querySelector('button').focus();
    if (inFilm?.()) free?.();
  }
  function answer(n) {
    if (!asking || !(n >= 1 && n <= scene.replies.length)) return;
    asking = false;
    reply = n;
    repliesEl.hidden = true;
    click?.();
    if (inFilm?.()) back?.();
    lines = scene.after?.[n - 1] ?? [];
    hush();
    clearTimeout(timer);
    at = -1;
    next();
  }
  function next() {
    if (asking || held) return;
    clearTimeout(timer);
    going = false;
    if (at >= 0 && !written()) { shown = text().length; write(); return; }
    if (at + 1 < lines.length) { at += 1; show(); return; }
    if (scene.replies && !reply) { ask(); return; }
    close();
  }
  function close() {
    clearTimeout(timer);
    hush();
    box.hidden = true;
    const out = reply, end = done;
    scene = null; done = null;
    end?.(out);
  }
  // Leave now. A scene with replies cannot end unanswered: it takes the quiet one.
  function skip() {
    if (!scene) return;
    if (scene.replies && !reply) reply = scene.quiet ?? scene.replies.length;
    close();
  }

  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-talk-skip]')) { skip(); return; }
    if (e.target.closest('[data-talk-pause]')) { pause?.(); return; }
    const b = e.target.closest('[data-talk-reply]');
    if (b) { answer(Number(b.dataset.talkReply)); return; }
    if (inFilm?.() && !asking) back?.();       // the browser may have refused the mouse until now
    next();
  });
  // With the mouse taken, a click is the view's: it goes on here too.
  document.addEventListener('click', (e) => { if (scene && !asking && inFilm?.() && document.pointerLockElement && !box.contains(e.target)) next(); });
  // First to hear the keys, and the only one while a scene is open.
  document.addEventListener('keydown', (e) => {
    if (!scene || held) return;
    e.stopPropagation();
    if (inFilm?.() && !asking && ['Space', 'KeyP', 'Escape'].includes(e.code)) return;      // the pause (game.js)
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape' || (e.code === 'KeyS' && inFilm?.())) skip();
    else if (/^(Digit|Numpad)[1-3]$/.test(e.code)) answer(Number(e.code.slice(-1)));
    else if (e.code === 'Enter' || e.code === 'Space') next();
  }, true);

  return {
    open: () => Boolean(scene),
    play(what) {
      if (scene) return Promise.resolve(0);
      scene = what;
      lines = what.lines; at = -1; reply = 0; asking = held = going = false;
      speech?.()?.near([...what.lines, ...(what.after ?? []).flat()].map(([, said]) => said));
      box.classList.toggle('is-dark', Boolean(what.dark));
      const still = photo?.(what.who, 'calm', what.guise);
      artEl.innerHTML = still ? `<img class="talk__art talk__photo" data-who="${what.who}" alt="" src="${still}">` : portrait(what.who, what.guise);
      repliesEl.hidden = true;
      skipEl.textContent = leave();
      pauseEl.textContent = t('Pause');
      pauseEl.hidden = !(inFilm?.() && matchMedia('(pointer: coarse)').matches);
      box.setAttribute('aria-label', t(what.title));
      box.hidden = false;
      box.focus({ preventScroll: true });
      next();
      return new Promise((resolve) => { done = resolve; });
    },
    // A new language: write the line on the screen again.
    relabel() {
      if (!scene) return;
      skipEl.textContent = leave();
      if (asking) { asking = false; shown = text().length; ask(); } else if (at >= 0) { shown = Math.min(shown, text().length); show(); }
    },
    // The game is paused, or goes on: the letters wait with the voice (which sound.js stops).
    hold(on) {
      if (!scene || held === on) return;
      held = on;
      clearTimeout(timer);
      if (on || asking) return;
      if (going) timer = setTimeout(next, BREATH);
      else if (!written()) { if (take) follow(); else type(); }
      box.focus({ preventScroll: true });
    },
    // For the tests: what is on the screen.
    peek: () => (scene ? { line: at, text: textEl.textContent, name: nameEl.textContent, face: artEl.dataset.face ?? '', asking, replies: asking ? scene.replies.length : 0 } : null),
    next, skip, answer,
  };
}
