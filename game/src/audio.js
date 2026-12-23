// audio.js — procedural WebAudio: engine hum that tracks speed, drift
// squeal, item chimes, spin-out whistle and a little finish fanfare.
// Everything is synthesized; the game ships no audio files.
export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }
  engine(speedRatio, drifting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + (drifting ? 22 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.015 + speedRatio * 0.035, t, 0.09);
  }
  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  pickup() { this.tone(880, 0.12, 'triangle', 0.14); this.tone(1318, 0.18, 'triangle', 0.12, null, 0.08); }
  boost() { this.tone(320, 0.45, 'sawtooth', 0.08, 980); }
  spin() { this.tone(1200, 0.55, 'sine', 0.13, 240); }
  bump() { this.tone(140, 0.16, 'square', 0.10, 70); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.22, 'square', 0.10); }
  lap() { this.tone(784, 0.14, 'triangle', 0.13); this.tone(1046, 0.22, 'triangle', 0.13, null, 0.12); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.14, null, i * 0.16));
  }
}
