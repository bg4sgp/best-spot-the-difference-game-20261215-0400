// Tiny synthesized sound effects for Second Look. No audio files: every
// sound is a few oscillators with an envelope, created lazily on the first
// user gesture so the browser's autoplay rules are satisfied.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, { dur = 0.18, type = 'sine', gain = 0.16, delay = 0, slideTo = null } = {}) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  click() {
    this.tone(660, { dur: 0.07, type: 'triangle', gain: 0.08 });
  }

  /** A bright two-note chime; quick successive finds climb the scale. */
  find(combo = 0) {
    const steps = [0, 2, 4, 7, 9, 12, 14];
    const semis = steps[Math.min(combo, steps.length - 1)];
    const base = 523.25 * Math.pow(2, semis / 12);
    this.tone(base, { dur: 0.22, type: 'sine', gain: 0.18 });
    this.tone(base * 1.5, { dur: 0.3, type: 'sine', gain: 0.14, delay: 0.07 });
    this.tone(base * 2, { dur: 0.34, type: 'triangle', gain: 0.07, delay: 0.13 });
  }

  wrong() {
    this.tone(196, { dur: 0.22, type: 'square', gain: 0.05, slideTo: 147 });
    this.tone(147, { dur: 0.26, type: 'square', gain: 0.04, delay: 0.05, slideTo: 110 });
  }

  hint() {
    this.tone(880, { dur: 0.16, type: 'sine', gain: 0.1 });
    this.tone(1174.66, { dur: 0.24, type: 'sine', gain: 0.1, delay: 0.1 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.tone(freq, { dur: 0.34, type: 'triangle', gain: 0.15, delay: i * 0.13 });
    });
    this.tone(1318.5, { dur: 0.6, type: 'sine', gain: 0.12, delay: notes.length * 0.13 });
  }

  fail() {
    [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
      this.tone(freq, { dur: 0.3, type: 'triangle', gain: 0.12, delay: i * 0.16 });
    });
  }
}
