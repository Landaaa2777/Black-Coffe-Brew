/* ==========================================================================
   BLACK COFFEE BREW · THE SOUND OF THE TOWER
   No files but the voices (kitchen/speech.js): every other sound is made here from
   noise and a few oscillators (Web Audio).
   Nothing plays until wake() is called, and then only once the browser lets it: most
   want a click or a key of the player first, here or in the kitchen they came from.
   ========================================================================== */
import { option, onOption } from '../kitchen/options.js';
import { createMusic } from '../kitchen/music.js';
import { createSpeech } from '../kitchen/speech.js';

const UNDER = 0.45;      // the music under a voice

export function createSound() {
  let ctx = null, out = null, hiss = null, muted = false, jet = null;
  let music = null, band = null, mood = null;
  const loud = () => (muted ? 0 : 0.5 * option('volume'));
  let spoken = false;    // somebody is speaking: the music steps back
  const bandLevel = () => option('music') * (spoken ? UNDER : 1);
  onOption(() => { if (ctx) { out.gain.value = loud(); band.gain.value = bandLevel(); } });
  const speech = createSpeech({
    context: () => ctx,
    out: () => out,
    duck(on) { spoken = on; if (ctx) band.gain.setTargetAtTime(bandLevel(), ctx.currentTime, on ? 0.1 : 0.4); },
    lang: () => window.I18N?.lang ?? 'en',
  });

  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = loud();
    band = ctx.createGain();
    band.gain.value = bandLevel();
    band.connect(out);
    music = createMusic(ctx, band);
    music.play(mood);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    out.connect(comp).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
    // The hum of the building: two low notes a little apart, behind a filter that breathes.
    const low = ctx.createBiquadFilter(), g = ctx.createGain(), breath = ctx.createOscillator(), depth = ctx.createGain();
    low.type = 'lowpass'; low.frequency.value = 150;
    g.gain.value = 0.09;
    breath.frequency.value = 0.11; depth.gain.value = 60;
    breath.connect(depth).connect(low.frequency);
    for (const f of [49, 49.7, 73.6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(low); o.start();
    }
    low.connect(g).connect(out);
    breath.start();
  }

  // A burst of noise through a filter that sweeps from one pitch to another.
  function noise({ at = 0, len = 0.3, gain = 0.3, from = 2000, to = 200, q = 0.8, type = 'lowpass' }) {
    if (!ctx || muted) return;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    src.buffer = hiss; src.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random()); src.stop(t + len + 0.02);
  }
  function tone({ at = 0, len = 0.2, gain = 0.2, from = 200, to = from, type = 'sine' }) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  }

  return {
    wake, speech,
    // When something may be heard: at once if the browser lets this page sound, else at the first click.
    running: () => (ctx ? ctx.resume() : new Promise(() => {})),
    // Returns whether the sound is now off.
    toggle() { muted = !muted; if (out) out.gain.value = loud(); return muted; },
    music(next) { if (next === mood) return; mood = next; music?.play(mood); },
    hush(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()); },
    crash() { noise({ len: 0.35, gain: 0.3, from: 3200, to: 300 }); tone({ len: 0.14, gain: 0.12, from: 190, to: 60, type: 'square' }); },
    thud() { tone({ len: 0.18, gain: 0.4, from: 110, to: 40 }); noise({ len: 0.1, gain: 0.2, from: 420, to: 80 }); },
    splash() { noise({ len: 0.22, gain: 0.2, from: 1900, to: 500, q: 1.4, type: 'bandpass' }); },
    paper() { noise({ len: 0.28, gain: 0.08, from: 5200, to: 2400, q: 0.6, type: 'highpass' }); },
    hurt() { tone({ len: 0.25, gain: 0.3, from: 160, to: 70, type: 'sawtooth' }); },
    whoosh() { noise({ len: 0.4, gain: 0.2, from: 350, to: 1500, q: 2, type: 'bandpass' }); },
    roar() { tone({ len: 0.7, gain: 0.25, from: 62, to: 140, type: 'sawtooth' }); noise({ len: 0.7, gain: 0.12, from: 300, to: 900, q: 2, type: 'bandpass' }); },
    ding() { tone({ len: 0.9, gain: 0.16, from: 1320 }); tone({ at: 0.14, len: 1.1, gain: 0.14, from: 1760 }); },
    thunder() { noise({ len: 0.12, gain: 0.3, from: 3000, to: 600, type: 'bandpass' }); noise({ at: 0.25, len: 2.8, gain: 0.5, from: 480, to: 40 }); },
    // A robot switches on; water on its circuits; the speakers come on; a sack lands.
    boot() { tone({ len: 0.16, gain: 0.07, from: 320, to: 880, type: 'square' }); tone({ at: 0.14, len: 0.1, gain: 0.05, from: 1320, type: 'square' }); },
    zap() { noise({ len: 0.07, gain: 0.12, from: 7000, to: 2500, q: 3, type: 'bandpass' }); },
    speakers() { noise({ len: 0.12, gain: 0.07, from: 1800, to: 900, q: 4, type: 'bandpass' }); tone({ at: 0.1, len: 0.5, gain: 0.07, from: 660 }); tone({ at: 0.3, len: 0.7, gain: 0.07, from: 520 }); },
    down() { tone({ len: 0.5, gain: 0.12, from: 520, to: 60, type: 'square' }); },
    sack() { tone({ len: 0.22, gain: 0.45, from: 90, to: 35 }); noise({ len: 0.3, gain: 0.22, from: 900, to: 120 }); },
    alarm() { for (let k = 0; k < 3; k++) tone({ at: k * 0.5, len: 0.45, gain: 0.1, from: 620, to: 930, type: 'square' }); },
    // The building with nobody in it: a printer that goes on printing, steps on the floor above, the lift that moves by itself.
    printer() { for (let k = 0; k < 9; k++) noise({ at: k * 0.17, len: 0.13, gain: 0.035, from: k % 2 ? 2400 : 1700, to: 1300, q: 5, type: 'bandpass' }); },
    steps() { for (let k = 0; k < 5; k++) { tone({ at: k * 0.62, len: 0.12, gain: 0.11, from: 74, to: 38 }); noise({ at: k * 0.62 + 0.02, len: 0.05, gain: 0.02, from: 900, to: 400, q: 3, type: 'bandpass' }); } },
    lift() { tone({ len: 2.6, gain: 0.045, from: 58, to: 92, type: 'sawtooth' }); tone({ at: 2.7, len: 0.8, gain: 0.03, from: 990 }); },
    // ...somebody at a door that has no room behind it, a chair dragged, a breath in the ducts.
    knock() { for (let k = 0; k < 3; k++) { tone({ at: k * 0.34, len: 0.09, gain: 0.2, from: 128, to: 62 }); noise({ at: k * 0.34, len: 0.05, gain: 0.05, from: 700, to: 200 }); } },
    drag() { noise({ len: 1.5, gain: 0.05, from: 240, to: 520, q: 7, type: 'bandpass' }); tone({ len: 1.5, gain: 0.03, from: 96, to: 82, type: 'sawtooth' }); },
    breath() { noise({ len: 1.3, gain: 0.045, from: 500, to: 1500, q: 1.2, type: 'bandpass' }); noise({ at: 1.5, len: 1.7, gain: 0.04, from: 1400, to: 380, q: 1.2, type: 'bandpass' }); },
    // The current fails; and what stands there when it comes back.
    cut() { tone({ len: 0.09, gain: 0.3, from: 150, to: 45 }); tone({ len: 1.5, gain: 0.07, from: 118, to: 30, type: 'sawtooth' }); noise({ at: 0.02, len: 0.1, gain: 0.1, from: 5200, to: 900, q: 2, type: 'bandpass' }); },
    sting() { tone({ len: 1.3, gain: 0.16, from: 196, to: 185, type: 'sawtooth' }); tone({ len: 1.3, gain: 0.14, from: 277, to: 262, type: 'sawtooth' }); tone({ len: 1.5, gain: 0.2, from: 49, to: 43 }); noise({ len: 0.5, gain: 0.1, from: 600, to: 5200, q: 2, type: 'bandpass' }); },
    // The jet is one sound held for as long as it sprays.
    jet(on) {
      if (!ctx || Boolean(jet) === on) return;
      if (!on) { jet.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); jet.src.stop(ctx.currentTime + 0.3); jet = null; return; }
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = hiss; src.loop = true;
      f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.7;
      g.gain.value = 0; g.gain.setTargetAtTime(muted ? 0 : 0.14, ctx.currentTime, 0.04);
      src.connect(f).connect(g).connect(out);
      src.start();
      jet = { src, g };
    },
  };
}
