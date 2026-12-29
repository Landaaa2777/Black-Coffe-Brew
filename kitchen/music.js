/* ==========================================================================
   BLACK COFFEE BREW · MUSIC
   No files: the music is written as it plays, from a few chords and Web Audio
   oscillators, so it never loops the same way twice and weighs nothing.
     salon   a slow bossa: electric piano, bass, a shaker. The café by day.
     kitchen lift music: an organ, a vibraphone up and down the chord. The kitchen.
     night   the same chords, slower and with more air. The café after dark.
     tower   a drone, a pulse and a few cold notes. The ten floors.
     boss    a bass that does not stop. The general manager and the CEO.
   play(mood) crosses from one to the next; play(null) fades to silence.
   murmur(level) is the room with people in it: voices with no words, 0 to 1.
   ========================================================================== */
const hz = (n) => 440 * 2 ** ((n - 69) / 12);      // MIDI note to frequency
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const AHEAD = 0.35;        // s written before they sound
const FADE = 1.6;          // s to cross from one mood to another

// Each chord: its bass note and the notes over it. `scale`: what the melody may use.
const BOSSA = [
  { bass: 38, notes: [60, 64, 65, 69] },    // Dm9
  { bass: 43, notes: [59, 64, 65, 69] },    // G13
  { bass: 36, notes: [59, 62, 64, 67] },    // Cmaj9
  { bass: 45, notes: [58, 61, 64, 67] },    // A7(b9)
  { bass: 41, notes: [60, 64, 67, 69] },    // Fmaj9
  { bass: 40, notes: [59, 62, 67, 69] },    // Em11
  { bass: 38, notes: [60, 65, 67, 69] },    // Dm11
  { bass: 43, notes: [59, 63, 65, 69] },    // G7(b13)
];
const COLD = [{ bass: 33, notes: [57, 60, 64, 71] }, { bass: 29, notes: [57, 60, 65, 69] }, { bass: 33, notes: [57, 60, 63, 69] }, { bass: 28, notes: [56, 59, 64, 65] }];
const LIFT = [
  { bass: 48, notes: [64, 67, 71, 74] },    // Cmaj9
  { bass: 45, notes: [64, 67, 69, 72] },    // Am7
  { bass: 41, notes: [65, 69, 72, 76] },    // Fmaj7
  { bass: 43, notes: [65, 67, 71, 74] },    // G9sus
];
const MOODS = {
  salon: { bpm: 112, chords: BOSSA, scale: [69, 72, 74, 76, 79, 81], gain: 0.5 },
  kitchen: { bpm: 100, chords: LIFT, scale: [72, 74, 76, 79, 81, 84], gain: 0.42 },
  night: { bpm: 76, chords: BOSSA, scale: [67, 69, 72, 74, 76], gain: 0.5 },
  tower: { bpm: 66, chords: COLD, scale: [69, 72, 75, 76, 81], gain: 0.55 },
  boss: { bpm: 138, chords: COLD, scale: [57, 60, 63, 64], gain: 0.5 },
};

export function createMusic(ctx, out) {
  // Two seconds of noise for the shaker and the hats.
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = hiss.getChannelData(0);
  for (let k = 0; k < data.length; k += 1) data[k] = Math.random() * 2 - 1;
  let mood = null, bus = null, step = 0, at = 0, timer = 0;

  function note(n, t, len, gain, { type = 'sine', attack = 0.008, cut = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(n);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, len));
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f).connect(g); } else o.connect(g);
    g.connect(bus);
    o.start(t); o.stop(t + len + 0.05);
  }
  // The electric piano: a sine, and its bell, which dies first.
  function keys(n, t, len, gain) { note(n, t, len, gain); note(n + 12, t, len * 0.4, gain * 0.22); note(n + 28, t, 0.09, gain * 0.08); }
  function shake(t, len, gain, from = 6000) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; f.type = 'highpass'; f.frequency.value = from;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 0.8, len + 0.02);
  }
  function thump(t, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(bus); o.start(t); o.stop(t + 0.25);
  }

  // One eighth note of each mood. `n` counts them; a chord lasts a bar of eight.
  const write = {
    salon(n, t, beat, d) {
      const chord = d.chords[Math.floor(n / 8) % d.chords.length], k = n % 8;
      if (k === 0 || k === 4) note(chord.bass, t, beat * 1.3, 0.2, { type: 'triangle' });
      if (k === 3 || k === 7) note(chord.bass + 7, t, beat * 0.6, 0.13, { type: 'triangle' });
      if (k === 0 || k === 3 || k === 6) for (const x of chord.notes) keys(x, t + Math.random() * 0.012, beat * 1.4, 0.045);
      shake(t, 0.05, k % 2 ? 0.022 : 0.011);
      // The melody comes and goes: eight bars with it, eight without.
      if (Math.floor(n / 64) % 2 && Math.random() < 0.34) keys(pick(d.scale), t, beat * 1.8, 0.055);
    },
    // Lift music: a soft organ under every bar, a vibraphone that goes up the chord and comes
    // down again, a brush on two and four. It never gets anywhere.
    kitchen(n, t, beat, d) {
      const chord = d.chords[Math.floor(n / 8) % d.chords.length], k = n % 8;
      if (k === 0) for (const x of chord.notes) note(x - 12, t, beat * 4.2, 0.022, { type: 'triangle', attack: 0.25, cut: 900 });
      if (k === 0 || k === 5) note(chord.bass, t, beat * 1.1, 0.16);
      if (k === 3) note(chord.bass + 7, t, beat * 0.5, 0.1);
      keys(chord.notes[[0, 1, 2, 3, 2, 1, 2, 1][k]] + 12, t, beat * 1.1, 0.04);
      if (k === 2 || k === 6) shake(t, 0.09, 0.014, 5000);
      if (k === 7 && Math.floor(n / 8) % 4 === 3) keys(pick(d.scale), t, beat * 2, 0.05);
    },
    night(n, t, beat, d) {
      const chord = d.chords[Math.floor(n / 8) % d.chords.length], k = n % 8;
      if (k === 0) { note(chord.bass, t, beat * 3.4, 0.2, { type: 'triangle' }); chord.notes.forEach((x, i) => keys(x, t + i * 0.05, beat * 3.6, 0.05)); }
      if (k === 5) keys(pick(chord.notes), t, beat * 2, 0.035);
      if (Math.random() < 0.16) keys(pick(d.scale), t, beat * 3, 0.045);
      if (k === 2 || k === 6) shake(t, 0.12, 0.009, 4000);
    },
    tower(n, t, beat, d) {
      const chord = d.chords[Math.floor(n / 16) % d.chords.length], k = n % 16;
      if (k === 0) { note(chord.bass, t, beat * 9, 0.13, { type: 'sawtooth', attack: 1.4, cut: 190 }); note(chord.bass + 12.08, t, beat * 9, 0.07, { type: 'sawtooth', attack: 2, cut: 240 }); }
      if (k === 0 || k === 1) thump(t, k ? 0.1 : 0.17);
      if (Math.random() < 0.1) keys(pick(chord.notes) + 12, t, beat * 5, 0.04);
    },
    boss(n, t, beat, d) {
      const chord = d.chords[Math.floor(n / 16) % d.chords.length], k = n % 8;
      note(chord.bass + (k === 3 || k === 6 ? 12 : k === 7 ? 13 : 0), t, beat * 0.45, 0.17, { type: 'sawtooth', cut: 520 });
      if (k % 2 === 0) thump(t, k % 4 ? 0.2 : 0.3);
      shake(t, 0.035, k % 2 ? 0.035 : 0.014, 7000);
      if (n % 16 === 0 || n % 16 === 11) for (const x of chord.notes) note(x, t, beat * 0.8, 0.035, { type: 'square', cut: 1500 });
    },
  };
  function fill() {
    if (!mood || ctx.state !== 'running') return;
    const d = MOODS[mood], beat = 60 / d.bpm;
    if (at < ctx.currentTime) at = ctx.currentTime + 0.05;       // the tab was asleep: go on from here
    while (at < ctx.currentTime + AHEAD) { write[mood](step, at, beat, d); step += 1; at += beat / 2; }
  }
  // The murmur of a room with people in it: no words, only several voices rising and falling.
  // Six bands of noise, each opened and shut at the pace of talk; a cup on a saucer now and then.
  let room = null;
  function talk() {
    if (!room || ctx.state !== 'running' || room.level <= 0) return;
    const t = ctx.currentTime;
    for (const v of room.voices) {
      v.a.gain.setTargetAtTime(Math.random() < 0.62 ? 0.25 + Math.random() * 0.75 : 0.03, t, 0.045);      // a syllable, or a breath
      v.f.frequency.setTargetAtTime(v.base * (0.8 + Math.random() * 0.5), t, 0.06);
    }
    if (Math.random() < 0.03) {
      for (const [f, gain] of [[2350 + Math.random() * 500, 0.05], [3900 + Math.random() * 700, 0.025]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g).connect(room.g); o.start(t); o.stop(t + 0.32);
      }
    }
  }
  function murmur(level) {
    if (!room) {
      if (!level) return;
      const g = ctx.createGain(), voices = [];
      g.gain.value = 0;
      g.connect(out);
      for (let v = 0; v < 6; v += 1) {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
        s.buffer = hiss; s.loop = true; s.playbackRate.value = 0.5 + Math.random() * 0.2;
        f.type = 'bandpass'; f.frequency.value = 260 + v * 170 + Math.random() * 90; f.Q.value = 2.2;
        a.gain.value = 0;
        s.connect(f).connect(a).connect(g);
        s.start(0, Math.random() * 0.9);
        voices.push({ a, f, base: f.frequency.value });
      }
      room = { g, voices, level: 0, timer: setInterval(talk, 140) };
    }
    if (room.level === level) return;
    room.level = level;
    room.g.gain.setTargetAtTime(level * 0.5, ctx.currentTime, 0.8);
  }
  return {
    mood: () => mood,
    murmur,
    play(next) {
      if (next === mood || (next && !MOODS[next])) return;
      const t = ctx.currentTime, old = bus;
      if (old) { old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + FADE); setTimeout(() => old.disconnect(), (FADE + 8) * 1000); }
      mood = next; bus = null; step = 0; at = t + 0.1;
      clearInterval(timer);
      if (!mood) return;
      bus = ctx.createGain();
      bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(MOODS[mood].gain, t + FADE);
      bus.connect(out);
      timer = setInterval(fill, 90);
      fill();
    },
  };
}
