// SoundBank: tiny WebAudio synth — oscillators + noise only, no assets.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._rainNodes = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.5, this.ctx.currentTime, 0.01);
    }
    return this.muted;
  }

  _tone(freq, { type = 'sine', at = 0, dur = 0.15, vol = 0.3,
                slideTo = null } = {}) {
    if (!this.unlock()) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  _noise({ at = 0, dur = 0.15, vol = 0.3, freq = 1000,
           type = 'bandpass', q = 0.8 } = {}) {
    if (!this.unlock()) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }

  paddle() { this._tone(220, { type: 'square', dur: 0.07, vol: 0.18, slideTo: 180 }); }

  token() {
    this._tone(880, { type: 'sine', dur: 0.08, vol: 0.25 });
    this._tone(1320, { at: 0.07, dur: 0.12, vol: 0.25 });
  }

  bell() {
    this._tone(1568, { type: 'sine', dur: 0.6, vol: 0.22 });
    this._tone(2093, { type: 'sine', dur: 0.45, vol: 0.1 });
    this._tone(3136, { type: 'sine', dur: 0.3, vol: 0.05 });
  }

  alarm() {
    for (let i = 0; i < 3; i++) {
      this._tone(660, { type: 'sawtooth', at: i * 0.22, dur: 0.12, vol: 0.2, slideTo: 440 });
    }
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) =>
      this._tone(f, { type: 'triangle', at: i * 0.12, dur: 0.25, vol: 0.28 }));
    this._tone(1319, { type: 'triangle', at: 0.48, dur: 0.5, vol: 0.28 });
  }

  rain(on) {
    if (!on) {
      if (this._rainNodes && this.ctx) {
        const { src, gain } = this._rainNodes;
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        const s = src;
        setTimeout(() => { try { s.stop(); } catch {} }, 400);
        this._rainNodes = null;
      }
      return;
    }
    if (this._rainNodes || !this.unlock()) return;
    const len = 2 * this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    const gain = this.ctx.createGain(); gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.12, this.ctx.currentTime, 0.3);
    src.connect(f); f.connect(gain); gain.connect(this.master);
    src.start();
    this._rainNodes = { src, gain };
  }
}
