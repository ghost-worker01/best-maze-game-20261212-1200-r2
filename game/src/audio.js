// audio.js — every sound is synthesized in the browser: dripping water, a pearl's
// chime climbing with the combo, gate iron, warden dread and the tide's low surge.
// No audio files, no network, and silence until the player's first gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  noise(seconds, volume = 0.1, lowpass = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  step(inWater) { this.noise(0.05, inWater ? 0.07 : 0.025, inWater ? 1400 : 500); }
  pearl(combo) { this.tone(660 + combo * 90, 0.16, 'sine', 0.13); this.tone(1320 + combo * 120, 0.1, 'triangle', 0.05); }
  key() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, null, i * 0.07)); }
  gate() { this.noise(0.5, 0.14, 420); this.tone(98, 0.55, 'sawtooth', 0.07, 65); this.tone(784, 0.3, 'triangle', 0.1, null, 0.32); }
  relic() { [392, 587, 880, 1175].forEach((f, i) => this.tone(f, 0.34, 'sine', 0.12, null, i * 0.09)); }
  hurt() { this.tone(220, 0.3, 'sawtooth', 0.16, 110); this.noise(0.2, 0.12, 700); }
  flare() { this.noise(0.35, 0.1, 2600); this.tone(1568, 0.4, 'sine', 0.06, 2093); }
  chalk() { this.noise(0.09, 0.06, 3200); }
  rope() { this.tone(440, 0.28, 'triangle', 0.11, 880); }
  denied() { this.tone(185, 0.16, 'square', 0.07); this.tone(174, 0.2, 'square', 0.07, null, 0.1); }
  surge() { this.noise(1.6, 0.2, 520); this.tone(55, 1.6, 'sine', 0.2, 82); }
  calm() { this.noise(0.8, 0.06, 800); this.tone(330, 0.5, 'sine', 0.07, 494); }
  hunt() { this.tone(1175, 0.14, 'triangle', 0.09, 880); }
  clear() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.14, null, i * 0.11)); }
  fail() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.13, null, i * 0.16)); }
}
