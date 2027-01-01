/* ==========================================================================
   BLACK COFFEE BREW · THE VOICES
   What is said aloud: one recording for each line of story.js, in each language
   (kitchen/assets/voice/<lang>/<id>.mp3): the people, the narrator, the radio.
   index.json lists them by their English text, the same key the dictionaries of
   i18n/ use, with how long each one lasts; a line that more than one voice says is
   listed once for each, as "text|whose". tools/voice makes the recordings and the index.

   A line with no recording in the language of the page is not said: say() gives
   null and whoever asked goes on as before (dialogue.js: a tone under the letters).
   A file is fetched when its line is near, never all of them at once.
   ========================================================================== */
import { option, onOption } from './options.js';

const BASE = new URL('kitchen/assets/voice/', document.baseURI).href;
const LATE = 2500;          // ms a line waits for its file: later than this it is only read...
const FREEZE = 300;         // ...but a page that freezes (a floor of the tower as it is built) uses up no more than this
const LEVEL = 1.5;          // the recordings are even among themselves; this sets them over the room

// What a voice goes through before it is heard. Each takes the context and gives [way in, way out].
const THROUGH = {
  // A telephone: no lows, no highs, a little broken.
  phone(ctx) {
    const hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), bend = ctx.createWaveShaper(), g = ctx.createGain();
    hi.type = 'highpass'; hi.frequency.value = 340; hi.Q.value = 0.9;
    lo.type = 'lowpass'; lo.frequency.value = 3100; lo.Q.value = 1.1;
    bend.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.2));
    g.gain.value = 0.7;
    hi.connect(lo).connect(bend).connect(g);
    return [hi, g];
  },
  // The screen of the meeting room: a good speaker, but a speaker.
  screen(ctx) {
    const hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter();
    hi.type = 'highpass'; hi.frequency.value = 170;
    lo.type = 'lowpass'; lo.frequency.value = 7200;
    hi.connect(lo);
    return [hi, lo];
  },
  // The speakers of the tower: thin, and the corridor gives it back.
  speakers(ctx) {
    const hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), g = ctx.createGain();
    hi.type = 'highpass'; hi.frequency.value = 280;
    lo.type = 'lowpass'; lo.frequency.value = 4200;
    hi.connect(lo).connect(g);
    for (const [secs, back] of [[0.085, 0.22], [0.19, 0.12]]) {
      const d = ctx.createDelay(0.5), k = ctx.createGain();
      d.delayTime.value = secs; k.gain.value = back;
      lo.connect(d).connect(k).connect(g);
    }
    return [hi, g];
  },
  // The set on the island of the kitchen: small, all middle, and across the room.
  radio(ctx) {
    const hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), bend = ctx.createWaveShaper(), g = ctx.createGain();
    hi.type = 'highpass'; hi.frequency.value = 300;
    lo.type = 'lowpass'; lo.frequency.value = 4300;
    body.type = 'peaking'; body.frequency.value = 1500; body.gain.value = 4; body.Q.value = 0.8;
    bend.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 1.6));
    g.gain.value = 0.5;
    hi.connect(lo).connect(body).connect(bend).connect(g);
    return [hi, g];
  },
  // Somebody at a table, not at your side.
  table(ctx) {
    const lo = ctx.createBiquadFilter(), g = ctx.createGain();
    lo.type = 'lowpass'; lo.frequency.value = 6000; g.gain.value = 0.6;
    lo.connect(g);
    return [lo, g];
  },
  // The machine with its face open: the same voice, out of a metal box.
  machine(ctx) {
    const into = ctx.createGain(), d = ctx.createDelay(0.1), back = ctx.createGain(), g = ctx.createGain();
    d.delayTime.value = 0.011; back.gain.value = 0.55; g.gain.value = 0.75;
    into.connect(g); into.connect(d); d.connect(back).connect(d); d.connect(g);
    return [into, g];
  },
};

// `context` gives the audio context, or null while nothing may sound; `out` is where voices go;
// `duck(on)` lowers the rest while somebody speaks; `lang` is the language of the page.
export function createSpeech({ context, out, duck, lang }) {
  let index = null, bus = null, now = null;
  const files = new Map();      // path → Promise<AudioBuffer|null>
  const ready = fetch(new URL('index.json', BASE))
    .then((r) => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? r.json() : null))
    .catch(() => null).then((found) => { index = found; });
  onOption(() => { if (bus) bus.gain.value = LEVEL * option('voice'); });

  const find = (text, by) => {
    const line = index?.lines[by ? `${text}|${by}` : text], secs = line?.[lang()];
    return secs ? { path: `${lang()}/${line.id}.mp3?v=${index.v}`, secs } : null;
  };
  function file(path) {
    if (!files.has(path)) {
      files.set(path, fetch(new URL(path, BASE)).then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && context() ? context().decodeAudioData(ab) : null))
        .catch(() => null).then((b) => { if (!b) files.delete(path); return b; }));
    }
    return files.get(path);
  }
  function stop() {
    if (!now) return;
    const was = now;
    now = null;
    was.end(false);
    duck(false);
  }

  return {
    ready,
    // How long a line takes to say; 0 when nobody will.
    secs: (text, by) => (option('voice') && find(text, by)?.secs) || 0,
    // Bring the files of these lines, so that each is there when its turn comes.
    near(texts, by) { if (option('voice') && context()) for (const text of texts) { const f = find(text, by); if (f) file(f.path); } },
    /* Say a line, `through` one of the ways above and, if more than one voice says it, `by` whom:
       null when there is no recording of it, or the voices are off. Else
         secs      how long it lasts,
         started   a promise: true once it sounds, false if it never will,
         ended     a promise: true when it was said to the end, false when it was cut,
         part()    how much of it has been said, 0 to 1. */
    say(text, through, by) {
      stop();
      const found = option('voice') ? find(text, by) : null, ctx = found && context();
      if (!ctx) return null;
      let src = null, gain = null, t0 = 0, finish;
      const ended = new Promise((resolve) => { finish = resolve; });
      const me = {
        end(whole) {
          if (src && !whole) { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); src.stop(ctx.currentTime + 0.12); }
          finish(whole);
        },
      };
      now = me;
      duck(true);
      let waited = 0, seen = performance.now();
      const clock = setInterval(() => { const at = performance.now(); waited += Math.min(at - seen, FREEZE); seen = at; }, 100);
      const started = file(found.path).then((buffer) => {
        clearInterval(clock);
        if (now !== me) return false;
        if (!buffer || waited > LATE) { stop(); return false; }
        if (!bus) { bus = ctx.createGain(); bus.gain.value = LEVEL * option('voice'); bus.connect(out()); }
        const [into, from] = THROUGH[through]?.(ctx) ?? [];
        src = ctx.createBufferSource(); gain = ctx.createGain();
        src.buffer = buffer;
        src.connect(gain);
        if (into) { gain.connect(into); from.connect(bus); } else gain.connect(bus);
        src.onended = () => {
          // The echo of a speaker lasts a little longer than the voice.
          setTimeout(() => { gain.disconnect(); from?.disconnect(); }, 600);
          if (now === me) { now = null; duck(false); me.end(true); }
        };
        t0 = ctx.currentTime;
        src.start();
        return true;
      });
      return { secs: found.secs, started, ended, part: () => (src ? Math.min(1, (ctx.currentTime - t0) / src.buffer.duration) : 0) };
    },
    stop,
    speaking: () => Boolean(now),
  };
}

// When each letter of a text is said, as a share of its recording: a stop takes longer than a letter.
const REST = { ',': 5, ';': 6, ':': 7, '.': 9, '?': 9, '!': 9, '…': 9 };
export function pace(text) {
  let sum = 0;
  const marks = Array.from({ length: text.length }, (_, i) => { const at = sum; sum += REST[text[i]] && text[i + 1] === ' ' ? REST[text[i]] : 1; return at; });
  return marks.map((at) => at / sum);
}
