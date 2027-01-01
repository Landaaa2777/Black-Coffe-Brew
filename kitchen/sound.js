// Black Coffee Brew · kitchen/sound.js
// Kitchen sounds from real recordings (kitchen/assets/sfx, credits in the README): the
// grinder, beans, water and coffee pouring, drips, the kettle, the espresso pump, the
// French press, cups and glass set down, the moka pot, the induction hob and its beeps.
// The files are fetched as soon as the page loads; they are decoded and played once the
// first click starts the audio context (browsers only allow audio after a gesture).
// Loops are baked with a crossfade and padded on both ends, so they repeat between
// PAD and PAD + length without a seam. `muted` silences everything. Burning wood is two field
// recordings: the crackle of a campfire and the breath of the flames of a log fire.
// The extinguisher, bubbles and rinse are CC0 field recordings, edited
// in codex/v47/prepare.py. The torch, whoosh and sizzle use filtered noise.
// The sounds of the story are cut from CC0 packs by Kenney in tools/story-sfx.py, and those of
// walking about and of the panels in tools/play-sfx.py. What is said aloud is in speech.js; a line with
// no recording in the language of the page has a few short tones under its letters instead.

import { option, onOption } from './options.js';
import { createMusic } from './music.js';
import { createSpeech } from './speech.js';

const SFX_V = 4;
// From the page's address, like the model and the textures in render.js: in the built site
// this module lives in assets/ with a hashed name, so its own address would point one folder off.
const BASE = new URL('kitchen/assets/sfx/', document.baseURI).href;
const PAD = 0.12;
// Loop files and their loop length in seconds (the file is PAD longer on both ends).
const LOOPS = {
  grinder: 6.5, pump: 8, kettle: 8, pour_water: 5, pour_coffee: 3.2,
  hob_hum: 8, moka_flow: 4.5, moka_sputter: 12, crackle: 30, flames: 14, torch: 4,
  extinguisher: 4.8, foam_impact: 4, foam_bubbles: 9.3, foam_wash: 5.2,
  car: 4.4, tower_hum: 4.4,       // the films of the story (tools/story-sfx.py)
  murmur: 24,                     // people talking at the tables (tools/voice/murmur.py)
};
// One-shots; several takes of the same sound are picked at random.
const SHOTS = {
  click: 1, beep: 1, pickup: 1, beans: 1, unscrew: 1, plunger: 1,
  place_ceramic: 2, place_glass: 4, place_metal: 2, drop: 5,
  shatter_glass: 3, shatter_ceramic: 3, hit_wood: 2, hit_soft: 3, whoosh: 1, sizzle: 1,
  valve_open: 1, valve_close: 1,
  // The story (tools/story-sfx.py): the blow, a door, a bicycle bell, the lift, a screen, paper, a pin, the news.
  blow: 1, rumble: 1, door: 1, bell: 1, ding: 1, screen: 1, paper: 1, pin: 1, sting: 1,
  // Walking about and the panels (tools/play-sfx.py).
  step: 5, step_soft: 3, cloth: 3, chair: 2, panel_open: 1, panel_close: 1, select: 1, deny: 1, page: 1,
};
// How each of them speaks: the pitch of the tones under the letters (Hz), and a wave of its own for the machine.
const VOICES = { anselmo: 138, beto: 118, tomas: 182, rosa: 288, carmen: 246, lucho: 128, envoy: 162, brandt: 104, double: 150 };
// How loud each sound of the story is, and each of the two beds under its films.
const STORY = { blow: 1, rumble: 0.7, door: 0.5, bell: 0.4, ding: 0.35, screen: 0.4, paper: 0.55, pin: 0.6, sting: 0.4 };
const BEDS = { car: 0.34, tower_hum: 0.22 };
const FILES = [
  ...Object.keys(LOOPS),
  ...Object.entries(SHOTS).flatMap(([k, n]) => (n === 1 ? [k] : Array.from({ length: n }, (_, i) => `${k}_${i + 1}`))),
];
const FIRE = ['flames', 'crackle', 'crackle_deep']; // what a fire sounds of, see fire()
const PLUNGER_LEN = 2.83;
const UNDER = 0.35;      // the music under a voice
const MURMUR = 0.5;      // the talk of a full room
const TABLES = { x: 1.2, y: 1.2, z: 5.2 };      // the middle of the dining room
const rand = (a, b) => a + Math.random() * (b - a);

// Sources are expressed in the camera's own frame: Web Audio's default
// listener faces -Z, exactly like the camera. Each voice retains its own
// location, distance rolloff and high-frequency loss as the player moves.
function spatialVoice(ctx, master) {
  const lowpass = ctx.createBiquadFilter(), pan = ctx.createPanner();
  lowpass.type = 'lowpass';
  lowpass.Q.value = -.9;
  pan.panningModel = 'HRTF';
  pan.distanceModel = 'inverse';
  pan.refDistance = .78;
  pan.rolloffFactor = 1.08;
  lowpass.connect(pan).connect(master);
  let next = -1;
  return {
    input: lowpass,
    place(point, camera, snap) {
      const t = ctx.currentTime;
      if (!snap && t < next) return;
      next = t + .024;
      const {x,y,z} = point, m = camera.matrixWorldInverse.elements;
      const a = x*m[0]+y*m[4]+z*m[8]+m[12];
      const b = x*m[1]+y*m[5]+z*m[9]+m[13];
      const c = x*m[2]+y*m[6]+z*m[10]+m[14];
      const distance = Math.hypot(a,b,c);
      const cutoff = 17800/(1+.13*distance+.62*Math.max(0,c)/Math.max(.1,distance));
      function set(param,value) {
        if (snap) { param.cancelScheduledValues(t); param.setValueAtTime(value,t); }
        else param.setTargetAtTime(value,t,.024);
      }
      set(pan.positionX,a); set(pan.positionY,b); set(pan.positionZ,c);
      set(lowpass.frequency,cutoff);
    }
  };
}

// Short attacks from the existing recordings. Stop before the second contact
// in the table/pan takes, which would sound like putting the object back down.
//                   take           gain   pitch  seconds
const GRIP = {
  glass:   ['place_glass',          .26,   1.14,   .135],
  ceramic: ['place_ceramic',        .31,    .98,   .17],
  pottery: ['place_ceramic',        .35,    .73,   .23],
  metal:   ['place_metal',          .53,   1.06,   .18],
  wood:    ['hit_wood',             .42,    .82,   .16],
  plastic: ['hit_wood',             .28,   1.52,   .09],
  cloth:   ['pickup',               .27,    .71,   .2],
  rubber:  ['hit_soft',             .55,    .77,   .16],
  fruit:   ['hit_soft',             .58,   1.18,   .115],
  paper:   ['pickup',               .36,   1.43,   .125],
};

export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;
  let paused = false;      // the tab is hidden
  let music = null, band = null, mood = null;     // music.js, its own volume, and what it should be playing
  const loud = () => (muted ? 0 : 0.55 * option('volume'));
  let crowd = null;        // where the talk of the tables comes from
  let spoken = false;      // somebody is speaking: the music steps back
  const bandLevel = () => option('music') * (spoken ? UNDER : 1);
  onOption(() => {
    if (!ctx) return;
    master.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05);
    band.gain.setTargetAtTime(bandLevel(), ctx.currentTime, 0.05);
  });
  const loops = new Map(); // name -> { stop(fadeSecs) }
  const voices = {};
  const lastGrip = new Map();
  const bufs = new Map(); // file -> AudioBuffer
  const decoding = new Map(); // file -> Promise<AudioBuffer|null>
  // Fetch the bytes right away (no audio context needed for that).
  const bytes = new Map(FILES.map((f) => [f, fetch(new URL(`${f}.mp3?v=${SFX_V}`, BASE))
    .then((r) => (r.ok && !/html/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${r.url}`))))
    .catch((e) => { console.warn('[kitchen sound] could not load', f, e.message); return null; })]));

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended' && !paused) ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = loud();
    band = ctx.createGain();
    band.gain.value = option('music');
    band.connect(master);
    music = createMusic(ctx, band);
    music.play(mood);
    // A gentle compressor keeps the loud grinder and the quiet drips in one range.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    for (const key of ['nozzle','impact','fizz','wash']) voices[key] = spatialVoice(ctx,master);
    for (const f of FILES) buffer(f);
    return ctx;
  }

  function buffer(file) {
    if (!decoding.has(file)) {
      decoding.set(file, bytes.get(file).then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
        .then((b) => { if (b) bufs.set(file, b); return b; })
        .catch((e) => { console.warn('[kitchen sound] could not decode', file, e?.message); return null; }));
    }
    return decoding.get(file);
  }
  const take = (name) => (SHOTS[name] > 1 ? `${name}_${1 + Math.floor(Math.random() * SHOTS[name])}` : name);

  // A one-shot. If the file is still decoding it plays when ready, unless that is more
  // than `late` seconds after it was asked for (a late click would sound wrong).
  function play(name, { gain = 1, rate = 1, offset = 0, duration, fadeIn = 0, fadeOut = 0.03, late = 0.35, bus } = {}) {
    if (paused || !ensure()) return;
    const file = take(name), asked = ctx.currentTime;
    const go = (b) => {
      if (!b || ctx.currentTime - asked > late) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
      s.buffer = b; s.playbackRate.value = rate;
      const len = Math.min(duration ?? Infinity, (b.duration - offset) / rate);
      g.gain.setValueAtTime(fadeIn ? 0 : gain, t);
      if (fadeIn) g.gain.linearRampToValueAtTime(gain, t + fadeIn);
      g.gain.setValueAtTime(gain, t + Math.max(fadeIn, len - fadeOut));
      g.gain.linearRampToValueAtTime(0, t + len);
      s.connect(g).connect(bus ?? master);
      s.start(t, offset, len * rate + 0.01);
    };
    const b = bufs.get(file);
    if (b) go(b); else buffer(file).then(go);
  }

  // A looping recording with a fade in, stopped by name (fades out). `tweak(src, out)`
  // may adjust the source (rate, filters) and return a function run on stop.
  function loop(name, file, { gain = 1, rate = 1, fadeIn = 0.15, tweak, bus } = {}) {
    if (!ensure()) return;
    stop(name, 0.05);
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(bus ?? master);
    let src = null, onStop = null, stopped = false;
    const start = (b) => {
      if (!b || stopped) return;
      src = ctx.createBufferSource();
      src.buffer = b; src.loop = true;
      const length = LOOPS[file];
      src.loopStart = PAD; src.loopEnd = PAD + length;
      src.playbackRate.value = rate;
      src.connect(out);
      onStop = tweak?.(src, out) || null;
      const t = ctx.currentTime;
      src.start(t, PAD + Math.random() * length * 0.8);
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(gain, t + fadeIn);
    };
    loops.set(name, {
      src: () => src, out,
      stop(fade = 0.25) {
        stopped = true;
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(out.gain.value, t);
        out.gain.linearRampToValueAtTime(0, t + fade);
        onStop?.(t, fade);
        try { src?.stop(t + fade + 0.05); } catch { /* already stopped */ }
        setTimeout(() => out.disconnect(), (fade + 0.2) * 1000);
      },
    });
    const b = bufs.get(file);
    if (b) start(b); else buffer(file).then(start);
  }
  function stop(name, fade) {
    const l = loops.get(name);
    if (!l) return;
    loops.delete(name);
    l.stop(fade);
  }

  // Only four sustained sources, even when a jet scatters over many props.
  // Separate thresholds keep a trickle from repeatedly opening the same loop.
  function spatialLoop(name, voice, at, camera, gain, rate, attack, release) {
    const running = loops.get(name);
    if (gain < (running ? .004 : .012)) {
      if (running) stop(name,release);
      return;
    }
    voice.place(at,camera,!running);
    if (!running) {
      loop(name,name,{gain,rate,fadeIn:attack,bus:voice.input});
      voice.adjust = ctx.currentTime + attack;
    } else if (ctx.currentTime>=voice.adjust && running.src()) {
      voice.adjust = ctx.currentTime+.045;
      running.out.gain.setTargetAtTime(gain,ctx.currentTime,.054);
      running.src().playbackRate.setTargetAtTime(rate,ctx.currentTime,.11);
    }
  }

  const speech = createSpeech({
    context: () => (paused ? null : ensure()),
    out: () => master,
    duck(on) { spoken = on; if (ctx) band.gain.setTargetAtTime(bandLevel(), ctx.currentTime, on ? 0.12 : 0.5); },
    lang: () => window.I18N?.lang ?? 'en',
  });

  const api = {
    speech,
    get muted() { return muted; },
    set muted(v) {
      muted = !!v;
      if (master) master.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05);
    },
    unlock() { ensure(); },
    // What the music plays (music.js), or null for silence. It waits for the first click, as every sound does.
    music(next) { if (next === mood) return; mood = next; music?.play(mood); },
    // How full the room sounds, 0 to 1: people talking at its tables, heard from there.
    murmur(level, camera) {
      if (!ctx || (!level && !loops.has('murmur'))) return;
      crowd ??= spatialVoice(ctx, master);
      spatialLoop('murmur', crowd, TABLES, camera, level * MURMUR, 1, 2.5, 2.5);
    },
    // Everything waits while the tab is hidden, as the game does, and goes on from there.
    pause(on) {
      paused = on;
      if (on) ctx?.suspend(); else ctx?.resume();
    },

    // One-shots
    click() { play('click', { gain: 0.55, rate: rand(0.97, 1.03) }); },
    // A step of the player: on the boards, or softer on a carpet. `weight`: 1 a walk.
    step(soft = false, weight = 1) { play(soft ? 'step_soft' : 'step', { gain: rand(0.3, 0.42) * weight, rate: rand(0.9, 1.1), late: 0.12 }); },
    cloth(gain = 0.5) { play('cloth', { gain, rate: rand(0.9, 1.08) }); },
    chair() { play('chair', { gain: 0.4, rate: rand(0.8, 0.95) }); play('cloth', { gain: 0.28, rate: rand(0.95, 1.1) }); },
    panel(open) { play(open ? 'panel_open' : 'panel_close', { gain: 0.4 }); },
    select() { play('select', { gain: 0.4, rate: rand(0.97, 1.03) }); },
    deny() { play('deny', { gain: 0.4, rate: 0.8 }); },
    page() { play('page', { gain: 0.55, rate: rand(0.95, 1.08) }); },
    // Somebody speaks: one short tone at their pitch. A thought (nobody's voice) is a soft tick.
    voice(who) {
      if (paused || !ensure()) return;
      const t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      const hz = VOICES[who];
      o.type = who === 'brandt' ? 'square' : 'triangle';
      o.frequency.value = hz ? hz * (who === 'brandt' ? 1 : rand(0.92, 1.12)) : rand(520, 560);
      if (hz && who !== 'brandt') o.frequency.linearRampToValueAtTime(o.frequency.value * rand(0.94, 1.05), t0 + 0.06);
      f.type = 'lowpass'; f.frequency.value = hz ? 1500 : 900;
      const peak = hz ? (who === 'brandt' ? 0.035 : 0.075) : 0.02, len = hz ? 0.07 : 0.03;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      o.connect(f).connect(g).connect(master);
      o.start(t0); o.stop(t0 + len + 0.02);
    },
    // The story: a sound of its own, and the bed that runs under a film (null: none).
    story(name) { if (name in STORY) play(name, { gain: STORY[name], late: 1.5 }); },
    bed(name) { if (!name) { stop('bed', 1); return; } if (name in BEDS && ensure()) loop('bed', name, { gain: BEDS[name], fadeIn: 1.2 }); },
    // The till has no recording: its bell and its coins are a few sine tones that ring out.
    ring(notes, gain) {
      if (!ensure()) return;
      const t0 = ctx.currentTime;
      for (const [hz, at, len] of notes) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = hz;
        g.gain.setValueAtTime(0, t0 + at);
        g.gain.linearRampToValueAtTime(gain, t0 + at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g).connect(master);
        o.start(t0 + at); o.stop(t0 + at + len + 0.02);
      }
    },
    till() {
      play('click', { gain: 0.5, rate: rand(0.7, 0.78) });      // the drawer
      api.ring([[2093, 0.05, 0.9], [3136, 0.05, 0.6], [4186, 0.06, 0.35], [2637, 0.17, 1.0], [5274, 0.17, 0.3]], 0.12);
    },
    coin() { api.ring([[rand(2500, 2900), 0, 0.18], [rand(5200, 5800), 0, 0.09]], 0.06); },
    beep() { play('beep', { gain: 0.32 }); },
    pickup(material, object, radius = .08) {
      const [clip, gain, pitch, duration] = GRIP[material] ?? GRIP.cloth;
      const count = SHOTS[clip];
      let file = clip;
      if (count > 1) {
        const previous = lastGrip.get(clip);
        let index = 1 + Math.floor(Math.random() * (previous ? count - 1 : count));
        if (previous && index >= previous) index++;
        lastGrip.set(clip, index);
        file += '_' + index;
      }
      const size = Math.max(.69, Math.min(1.18, Math.pow(.08 / Math.max(.01, radius), .26)));
      const rate = pitch * size * rand(.94, 1.06);
      play(file, { gain, rate, duration: duration / rate, fadeOut: .045 });
      if (radius > .2) play('hit_soft', { gain:.48, rate:rand(.6,.77), duration:.23 });
      if (object === 'BeanJar') play('beans', { gain:.29, rate:rand(.87,1.08),
        offset:rand(.4,6), duration:.17, fadeIn:.017, fadeOut:.09 });
    },
    // Something set down on the counter: a cup, a glass, or a metal pot.
    place(kind = 'ceramic') {
      const name = kind === 'glass' ? 'place_glass' : kind === 'metal' ? 'place_metal' : 'place_ceramic';
      play(name, { gain: kind === 'metal' ? 0.6 : 0.7, rate: rand(0.95, 1.05) });
    },
    // Something thrown or knocked over hits a surface; strength 0..1 from the impact speed.
    hit(material = 'ceramic', strength = 0.5) {
      const s = Math.max(0, Math.min(1, strength));
      const name = material === 'glass' ? 'place_glass' : material === 'metal' ? 'place_metal'
        : material === 'wood' ? 'hit_wood' : material === 'ceramic' ? 'place_ceramic' : 'hit_soft';
      play(name, { gain: 0.12 + 0.7 * s, rate: rand(0.9, 1.08) * (material === 'soft' ? 0.9 : 1), late: 0.12 });
    },
    // Glass or ceramic breaking.
    shatter(material = 'ceramic') {
      play(material === 'glass' ? 'shatter_glass' : 'shatter_ceramic', { gain: 0.85, rate: rand(0.94, 1.06), late: 0.2 });
    },
    // An ice cube that knocks against something, or breaks: the ring of glass, higher and shorter.
    ice(strength = .5, broken = false) {
      const s = Math.max(0, Math.min(1, strength));
      if (broken) play('shatter_glass', { gain: .2 + .3 * s, rate: rand(1.5, 1.85), duration: .42, fadeOut: .2, late: .12 });
      play('place_glass', { gain: .06 + .34 * s, rate: rand(1.45, 1.8), duration: .16, fadeOut: .08, late: .1 });
    },
    drop() { play('drop', { gain: rand(0.22, 0.34), rate: rand(0.85, 1.2), late: 0.15 }); },
    // Beans tipped into the hopper or the cup: a stretch of a real pour of beans.
    beans(secs = 1.2) {
      const d = Math.min(secs + 0.25, 7);
      play('beans', { gain: 0.75, offset: rand(0.2, 7.5 - d), duration: d, fadeIn: 0.06, fadeOut: 0.3 });
    },

    // Loops (start / stop by name)
    // The grinder: on stop the motor winds down (pitch falls) while it fades.
    grinder(on) {
      if (!on) return stop('grinder', 0.45);
      loop('grinder', 'grinder', {
        gain: 0.62, fadeIn: 0.1,
        tweak: (src) => (t, fade) => src.playbackRate.setTargetAtTime(0.55, t, fade / 2),
      });
    },
    // Water or coffee poured into a vessel; `fill` (0..1) raises the pitch as it fills.
    pour(on, kind = 'water') {
      if (!on) return stop('pour', 0.35);
      loop('pour', kind === 'coffee' ? 'pour_coffee' : 'pour_water', { gain: 0.7, rate: 0.94, fadeIn: 0.08 });
    },
    pourFill(fill) {
      const src = loops.get('pour')?.src();
      if (src && ctx) src.playbackRate.setTargetAtTime(0.94 + fill * 0.16, ctx.currentTime, 0.25);
    },
    // Drips into the V60 server: single real drops at irregular intervals.
    drips(on) {
      clearInterval(api._dripTimer);
      if (!on || !ensure()) return;
      api._dripTimer = setInterval(() => { if (Math.random() < 0.55) api.drop(); }, 210);
    },
    // The electric kettle heating.
    kettle(on) {
      if (!on) return stop('kettle', 0.6);
      loop('kettle', 'kettle', { gain: 0.55, fadeIn: 0.6 });
    },
    // The espresso machine's vibratory pump.
    pump(on) {
      if (!on) return stop('pump', 0.3);
      loop('pump', 'pump', { gain: 0.6, fadeIn: 0.15 });
    },
    // The French press plunger pushed down over `secs` seconds.
    plunger(secs = 2.5) {
      play('plunger', { gain: 0.6, rate: Math.min(1.6, Math.max(0.7, PLUNGER_LEN / secs)) });
    },
    // The moka pot's top unscrewed or screwed on: metal threads turning.
    unscrew(secs = 0.8) {
      play('unscrew', { gain: 0.6, rate: rand(0.95, 1.05), duration: Math.min(1, secs + 0.15), fadeOut: 0.12 });
    },
    // The induction hob: two beeps, then its faint hum and fan while it is on; one lower beep off.
    hob(on) {
      if (!on) { stop('hob', 0.4); play('beep', { gain: 0.3, rate: 0.84 }); return; }
      play('beep', { gain: 0.3 });
      setTimeout(() => play('beep', { gain: 0.3 }), 150);
      loop('hob', 'hob_hum', { gain: 0.16, fadeIn: 0.8 });
    },
    // The moka pot brewing: a soft rising trickle ('flow'), then the gurgle and hiss at
    // the end ('sputter'); 'off' stops it.
    moka(phase) {
      stop('moka', phase === 'sputter' ? 0.8 : 0.4);
      if (phase === 'off') return;
      if (phase === 'sputter') loop('moka', 'moka_sputter', { gain: 0.7, fadeIn: 0.6 });
      else loop('moka', 'moka_flow', { gain: 0.45, fadeIn: 1.0 });
    },
    // Something burning: `level` 0..1 from how big the fire is and how close, and how much of it
    // is wood (alcohol burns without a crackle). Called every frame. A small fire is mostly
    // crackle; a big one breathes, and a second stretch of the crackle joins in, deeper.
    fire(level, wood = 1) {
      if (level < .004) { for (const n of FIRE) stop(n, 0.9); api._fire = null; return; }
      if (!ctx) return;
      const was = api._fire, now = ctx.currentTime;
      if (was && now - was.at < .12) return;
      const big = Math.max(0, level - .4) / .6;
      const want = [.95 * level ** 1.5, 2.1 * level ** .7 * wood, 1.7 * big * wood];
      if (was && want.every((v, i) => Math.abs(v - was.want[i]) < .015)) return;
      api._fire = { want, at: now };
      FIRE.forEach((name, i) => {
        const l = loops.get(name);
        if (!l) { if (want[i] > .02) loop(name, i ? 'crackle' : 'flames', { gain: want[i], rate: [1, 1, .84][i], fadeIn: .4 }); return; }
        l.out.gain.cancelScheduledValues(now);
        l.out.gain.setTargetAtTime(want[i], now, .18);
      });
      // A big fire is deeper than a small one.
      loops.get('flames')?.src()?.playbackRate.setTargetAtTime(1.14 - .3 * level, now, .4);
    },
// Lever and pressure at the nozzle. Wet impact, bubbles and water
    // follow their own world positions, including after the player lets go.
    extinguisher(on, remaining = 1, fx, camera) {
      const jet = loops.has('extinguisher');
      if (paused || !fx || !camera) {
        if (jet) stop('extinguisher',.065);
        for (const key of ['foam_impact','foam_bubbles','foam_wash']) stop(key,.08);
        return;
      }
      if (!on && !jet && !fx.impact.level && !fx.fizz.level && !fx.wash.level &&
          !loops.has('foam_impact') && !loops.has('foam_bubbles') && !loops.has('foam_wash')) return;
      if (!ctx && !ensure()) return;
      camera.updateWorldMatrix(true,false);
      const pressure = Math.sqrt(remaining);
      const nozzle = voices.nozzle, t = ctx.currentTime;
      if (on && !jet) {
        nozzle.variation = rand(.965,1.035);
        if (t >= (nozzle.ready ?? 0)) {
          play('valve_open',{gain:.65,rate:nozzle.variation,late:.07,bus:nozzle.input});
          nozzle.ready = t+.12;
        }
      }
      if (jet && !on && t >= (nozzle.released ?? 0)) {
        play('valve_close',{gain:.36+.34*pressure,rate:rand(.9,1.03),late:.06,bus:nozzle.input});
        nozzle.released = t+.18;
      }
      if (on || jet) {
        spatialLoop('extinguisher',nozzle,fx.nozzle,camera,on ? .43+.55*pressure : 0,
          nozzle.variation*(.77+.23*pressure),.065,.09);
      }
      const impact = Math.min(1,fx.impact.level);
      spatialLoop('foam_impact',voices.impact,fx.impact.at,camera,.55*impact,.9+.15*pressure,.035,.11);
      const rinse = Math.min(1,fx.wash.level);
      spatialLoop('foam_wash',voices.wash,fx.wash.at,camera,.86*Math.sqrt(rinse),.9+.2*rinse,.035,.16);
      const fizz = fx.fizz.level;
      spatialLoop('foam_bubbles',voices.fizz,fx.fizz.at,camera,.44*fizz,1.02+.23*fizz,.18,.31);
    },
    // The gas torch while its flame is on, with the click of its spark.
    torch(on) {
      if (!on) { stop('torch', 0.09); return; }
      play('click', { gain: 0.5, rate: rand(1.5, 1.7) });
      loop('torch', 'torch', { gain: 0.34, rate: rand(.97, 1.03), fadeIn: 0.05 });
    },
    whoosh(strength = .5) { play('whoosh', { gain: .3 + .55 * strength, rate: rand(1.25, 1.45) - .4 * strength, late: .2 }); },
    // Water on something hot.
    sizzle(strength = .5) {
      if (!ctx || ctx.currentTime - (api._sizzle ?? -9) < .16) return;
      api._sizzle = ctx.currentTime;
      play('sizzle', { gain: .12 + .5 * strength, rate: rand(.9, 1.15), late: .15 });
    },
    stopAll() { for (const k of [...loops.keys()]) if (!FIRE.includes(k)) stop(k, 0.1); clearInterval(api._dripTimer); },
    // For tests: how many files are decoded, and any that failed.
    async _ready() {
      ensure();
      const r = await Promise.all(FILES.map((f) => buffer(f).then((b) => [f, !!b])));
      return { total: FILES.length, ok: r.filter(([, v]) => v).length, failed: r.filter(([, v]) => !v).map(([f]) => f) };
    },
  };
  // Build the graph and decode during loading. No source is scheduled here.
  // On browsers with autoplay restrictions, unlock() resumes it on the first gesture.
  try { ensure(); } catch {
    // Some devices refuse even construction before a gesture. Retry on use.
    ctx = master = null;
  }
  return api;
}
