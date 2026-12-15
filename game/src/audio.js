// WebAudio sound kit: short, synthesised cues so no audio files ship with the game.
//
// Everything is built from oscillators and gain envelopes created on demand. The context is only
// resumed after a user gesture (browsers require it), and a mute flag silences output without
// tearing anything down. Sounds are deliberately soft and tuneful.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Create or resume the audio context (call from a click / keypress). */
  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
  }

  /** One enveloped tone. */
  tone(freq, start, dur, type = 'sine', peak = 0.3) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** A rising two-note chirp whose pitch climbs with the combo. */
  find(combo = 0) {
    const base = 520 + Math.min(combo, 8) * 42;
    this.tone(base, 0, 0.14, 'triangle', 0.28);
    this.tone(base * 1.5, 0.07, 0.16, 'sine', 0.22);
  }

  /** A soft low thunk for a wrong click. */
  wrong() {
    this.tone(180, 0, 0.18, 'sawtooth', 0.16);
    this.tone(120, 0.04, 0.2, 'sine', 0.14);
  }

  /** A gentle shimmer for the hint. */
  hint() {
    this.tone(880, 0, 0.1, 'sine', 0.16);
    this.tone(1180, 0.06, 0.12, 'sine', 0.14);
  }

  /** A short major arpeggio for finishing a level. */
  levelClear() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, i * 0.1, 0.3, 'triangle', 0.24));
  }

  /** A fuller fanfare for the results screen. */
  fanfare() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((n, i) => this.tone(n, i * 0.12, 0.5, 'triangle', 0.22));
  }

  /** A faint tick used when the clock runs low. */
  tick() {
    this.tone(1400, 0, 0.04, 'square', 0.06);
  }
}
