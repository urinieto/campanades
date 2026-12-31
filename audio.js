import { QUARTS, BELLS, BAR, BEAT, MUSIC_1, MUSIC_2, MUSIC_END, SPECTRO } from './timeline.js';

const LOOKAHEAD = 2.5;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Bell partials: [ratio to strike note, level, decay relative to the longest]
const PARTIALS = [
  [0.5, 0.55, 1], [1, 0.8, 0.7], [1.19, 0.5, 0.5], [1.5, 0.25, 0.4],
  [2, 0.6, 0.35], [2.51, 0.22, 0.2], [3.01, 0.2, 0.15], [4.17, 0.14, 0.09], [5.43, 0.08, 0.06],
];

// Rumba: chord voicings, bass root and an eighth-note melody (0 = rest) for each bar
const CHORDS = {
  Am: [45, 52, 57, 60, 64], G: [43, 50, 55, 59, 62], F: [41, 48, 53, 57, 60],
  E: [40, 47, 52, 56, 59], C: [48, 52, 55, 60, 64],
};
const SONG = [
  ['Am', [76, 0, 76, 74, 72, 0, 69, 0]], ['G', [74, 0, 74, 72, 71, 0, 67, 0]],
  ['F', [72, 0, 72, 71, 69, 0, 65, 0]], ['E', [71, 0, 0, 68, 71, 0, 76, 0]],
  ['C', [79, 0, 79, 76, 72, 0, 76, 0]], ['G', [77, 0, 74, 0, 71, 0, 74, 0]],
  ['F', [72, 74, 72, 69, 65, 0, 69, 0]], ['E', [68, 0, 71, 0, 76, 0, 0, 0]],
];
// Sixteenth-note strumming, "ventilador" style; 'x' is the slap on the strings
const STRUM = [1, 0, 0, 0.5, 'x', 0, 0.8, 0.5, 0.6, 0, 0.9, 0.5, 'x', 0, 0.8, 0.5];

export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    this.done = new Set();
    this.plucks = new Map();
    this.noise = this.#makeNoise(2);
    this.impulse = this.#makeImpulse(3.5);
    this.#makeBus();
  }

  async loadMica(url) {
    const res = await fetch(url);
    this.mica = await this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  // Silence everything already scheduled (used when jumping in time).
  reset() {
    this.master.disconnect();
    this.done.clear();
    this.#makeBus();
  }

  // Called often: books on the audio clock whatever is due in the next couple of seconds.
  tick(t) {
    const late = Math.min(this.ctx.outputLatency || 0, 0.5);
    for (const ev of this.#events(t, t + LOOKAHEAD)) {
      if (this.done.has(ev.id)) continue;
      this.done.add(ev.id);
      const at = this.ctx.currentTime + (ev.t - t) - late;
      ev.play(Math.max(at, this.ctx.currentTime));
    }
  }

  #events(from, to) {
    const list = [];
    const add = (id, t, play) => { if (t >= from - 0.15 && t < to) list.push({ id, t, play }); };
    QUARTS.forEach((t, i) => add(`q${i}`, t, (at) => this.quart(at)));
    BELLS.forEach((t, i) => add(`b${i}`, t, (at) => this.campanada(at)));
    add('hit', 0, (at) => this.midnight(at));
    for (const m of [MUSIC_1, MUSIC_2]) {
      const first = Math.max(0, Math.floor((from - m.start) / BAR));
      for (let b = first; b < m.bars && m.start + b * BAR < to; b++) {
        add(`m${m.start}-${b}`, m.start + b * BAR, (at) => this.bar(at, b));
      }
    }
    add('mica', SPECTRO.start, (at) => this.playMica(at));
    add('end', MUSIC_END, (at) => this.finalChord(at));
    return list;
  }

  // ---- instruments ----
  bell(at, freq, level, decay) {
    for (const [ratio, amp, d] of PARTIALS) {
      for (const detune of [-1.5, 1.5]) { // slow beating, like cast bronze
        const o = this.ctx.createOscillator();
        o.frequency.value = freq * ratio;
        o.detune.value = detune * (1 + ratio / 3);
        const g = this.#env(at, 0.003, decay * d, level * amp * 0.5);
        o.connect(g); this.#out(g, 0.5);
        o.start(at); o.stop(at + decay * d + 0.1);
      }
    }
    this.#burst(at, freq * 6, 1.2, 0.05, level * 0.5, 0.3);
  }
  quart(at) {
    this.bell(at, 659.3, 0.2, 3.5);
    this.bell(at + 1.1, 523.3, 0.22, 4);
  }
  campanada(at) { this.bell(at, 207.7, 0.5, 7); }

  midnight(at) {
    this.boom(at, 1);
    this.#burst(at, 6000, 0.5, 2.8, 0.3, 0.6);
    [48, 55, 60, 64, 67, 72, 76].forEach((m) => this.#brass(at + 0.02, m, 3.2, 0.055));
    this.#sweep(at + 1.4, 900, 180, 0.09, 0.6); // cava cork
    this.#burst(at + 1.45, 7000, 0.4, 1.6, 0.1, 0.2);
  }
  boom(at = this.ctx.currentTime, level = 0.3) {
    this.#sweep(at, 110, 32, 0.9, level * 0.8);
    this.#burst(at, 260, 0.6, 0.8, level * 0.7, 0.7);
    for (let i = 0; i < 7; i++) this.#burst(at + 0.35 + Math.random() * 0.8, 5000, 2, 0.03, level * 0.12, 0.3);
  }

  bar(at, n) {
    const [name, melody] = SONG[n % SONG.length];
    const chord = CHORDS[name];
    const s16 = BEAT / 4;
    STRUM.forEach((v, i) => {
      const t = at + i * s16;
      if (v === 'x') return this.#burst(t, 1900, 1.2, 0.05, 0.28, 0.1);
      if (!v) return;
      const notes = i % 2 ? [...chord].reverse() : chord;
      notes.forEach((m, k) => this.#pluck(t + k * 0.007, m, v * 0.16));
    });
    [2, 6, 10, 14].forEach((i) => this.#clap(at + i * s16, 0.32));
    [7, 15].forEach((i) => this.#clap(at + i * s16, 0.14));
    [[0, 0.7], [6, 0.4], [8, 0.6]].forEach(([i, v]) => this.#sweep(at + i * s16, 130, 52, 0.22, v));
    [4, 12].forEach((i) => this.#burst(at + i * s16, 2600, 0.7, 0.11, 0.3, 0.15));
    [[0, 0], [6, 0], [8, 7], [14, 0]].forEach(([i, up]) => this.#bass(at + i * s16, chord[0] + up - 12, 0.28));
    melody.forEach((m, i) => {
      if (!m) return;
      const dur = melody[i + 1] === 0 ? BEAT * 0.9 : BEAT * 0.45;
      this.#brass(at + i * BEAT / 2, m, dur, 0.075);
      if (n % 16 >= 8) this.#brass(at + i * BEAT / 2, m - 12, dur, 0.05);
    });
  }
  finalChord(at) {
    CHORDS.Am.forEach((m, k) => this.#pluck(at + k * 0.02, m, 0.3));
    [57, 64, 69, 72, 76].forEach((m) => this.#brass(at, m, 1.8, 0.06));
    this.boom(at, 0.6);
  }
  playMica(at) {
    if (!this.mica) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.mica;
    const g = this.ctx.createGain();
    g.gain.value = 0.7;
    s.connect(g); this.#out(g, 0);
    s.start(at);
  }

  // ---- building blocks ----
  #makeBus() {
    const c = this.ctx;
    this.master = c.createDynamicsCompressor();
    this.master.threshold.value = -10;
    this.master.ratio.value = 12;
    this.master.attack.value = 0.002;
    const trim = c.createGain();
    trim.gain.value = 0.5;
    this.bus = c.createGain();
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.impulse;
    this.bus.connect(trim); this.reverb.connect(trim);
    trim.connect(this.master).connect(c.destination);
  }
  #out(node, wet) {
    node.connect(this.bus);
    if (!wet) return;
    const send = this.ctx.createGain();
    send.gain.value = wet;
    node.connect(send).connect(this.reverb);
  }
  #env(at, attack, decay, level) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    return g;
  }
  #burst(at, freq, q, decay, level, wet) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = Math.min(freq, 15000); f.Q.value = q;
    const g = this.#env(at, 0.001, decay, level);
    s.connect(f).connect(g); this.#out(g, wet);
    s.start(at, Math.random()); s.stop(at + decay + 0.05);
    s.loop = true;
  }
  #sweep(at, from, to, decay, level) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + decay * 0.6);
    const g = this.#env(at, 0.002, decay, level);
    o.connect(g); this.#out(g, 0.1);
    o.start(at); o.stop(at + decay + 0.05);
  }
  #clap(at, level) {
    [0, 0.009, 0.02].forEach((d) => this.#burst(at + d, 1500 + Math.random() * 500, 1.6, 0.06, level, 0.2));
  }
  #bass(at, midi, level) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = hz(midi);
    const g = this.#env(at, 0.006, 0.4, level);
    o.connect(g); this.#out(g, 0);
    o.start(at); o.stop(at + 0.5);
  }
  #brass(at, midi, dur, level) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(700, at);
    f.frequency.linearRampToValueAtTime(3800, at + 0.05);
    f.frequency.linearRampToValueAtTime(1800, at + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.025);
    g.gain.setValueAtTime(level * 0.8, at + dur * 0.8);
    g.gain.linearRampToValueAtTime(0, at + dur + 0.06);
    for (const d of [-7, 7]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz(midi); o.detune.value = d;
      o.connect(f); o.start(at); o.stop(at + dur + 0.1);
    }
    f.connect(g); this.#out(g, 0.25);
  }
  // Karplus-Strong string, rendered once per note and reused
  #pluck(at, midi, level) {
    const sr = this.ctx.sampleRate;
    const n = Math.round(sr / hz(midi));
    if (!this.plucks.has(midi)) {
      const buf = this.ctx.createBuffer(1, sr, sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      for (let i = n + 1; i < d.length; i++) d[i] = 0.497 * (d[i - n] + d[i - n - 1]);
      this.plucks.set(midi, buf);
    }
    const s = this.ctx.createBufferSource();
    s.buffer = this.plucks.get(midi);
    s.playbackRate.value = hz(midi) * (n + 0.5) / sr; // correct the rounded period
    const g = this.#env(at, 0.001, 0.38, level);
    s.connect(g); this.#out(g, 0.08);
    s.start(at); s.stop(at + 0.45);
  }
  #makeNoise(sec) {
    const sr = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(1, sr * sec, sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  #makeImpulse(sec) {
    const sr = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(2, sr * sec, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
    }
    return b;
  }
}
