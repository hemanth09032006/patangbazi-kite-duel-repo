// Telugu Sankranti Sound Engine: Nadaswaram reed melodies, Dappu drum thumps, wind breeze & angry rival grumble

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastSparkAt = 0;
    this.windGain = null;
    this.windFilter = null;
    this.tensionOsc = null;
    this.tensionGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._initContinuousBeds();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _initContinuousBeds() {
    if (!this.ctx) return;
    const bufLen = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      ch[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = ch[i];
      ch[i] *= 2.4;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 300;
    this.windFilter.Q.value = 1.6;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    noise.connect(this.windFilter).connect(this.windGain).connect(this.ctx.destination);
    noise.start();

    this.tensionOsc = this.ctx.createOscillator();
    this.tensionOsc.type = 'triangle';
    this.tensionOsc.frequency.value = 180;
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.value = 0;
    this.tensionOsc.connect(this.tensionGain).connect(this.ctx.destination);
    this.tensionOsc.start();
  }

  updateAmbient(windSpeed, tension, isPlaying, isKheench) {
    if (!this.ctx || !this.windGain || !this.tensionGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !isPlaying) {
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.tensionGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const normWind = Math.min(1, windSpeed / 130);
    this.windFilter.frequency.setTargetAtTime(240 + normWind * 460, now, 0.2);
    this.windGain.gain.setTargetAtTime(0.016 + normWind * 0.038, now, 0.2);

    if (isKheench) {
      this.tensionOsc.frequency.setTargetAtTime(190 + (tension / 100) * 280, now, 0.06);
      this.tensionGain.gain.setTargetAtTime(0.024 + (tension / 100) * 0.024, now, 0.06);
    } else {
      this.tensionGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ctx && this.windGain && this.tensionGain) {
      const now = this.ctx.currentTime;
      this.windGain.gain.setTargetAtTime(0, now, 0.05);
      this.tensionGain.gain.setTargetAtTime(0, now, 0.05);
    }
    return this.muted;
  }

  // Festive Telugu Dappu drum thump
  _playDappu(t, pitch = 145, vol = 0.2) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  // Warm Nadaswaram reed note (Carnatic Mohanam / Sankranti festive tone)
  _playNadaswaramNote(freq, start, dur, vol = 0.09) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.1, start);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter).connect(g).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  playCut() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp manja snap
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.24));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1550, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter).connect(nGain).connect(this.ctx.destination);
    noise.start(now);

    // Dappu double-beat + Mohanam celebratory Nadaswaram flourish
    this._playDappu(now, 150, 0.22);
    this._playDappu(now + 0.12, 125, 0.16);
    [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._playNadaswaramNote(f, now + idx * 0.055, 0.22, 0.085);
    });
  }

  playAngryGrumble() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now + 0.18);
    osc.frequency.linearRampToValueAtTime(165, now + 0.36);
    g.gain.setValueAtTime(0.001, now + 0.18);
    g.gain.linearRampToValueAtTime(0.075, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now + 0.18);
    osc.stop(now + 0.44);
  }

  playBirdHit() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(155, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playBirdWarning() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [920, 1180, 920].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.76, t + 0.065);
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  playLoot() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [659.25, 783.99, 1046.5].forEach((f, i) => {
      this._playNadaswaramNote(f, now + i * 0.055, 0.18, 0.08);
    });
  }

  playSpark() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSparkAt < 0.065) return;
    this.lastSparkAt = now;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1200 + Math.random() * 900, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playSnapLoss() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.36);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playLevelWin() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Festive Telugu Sankranti Nadaswaram + Dappu celebration
    this._playDappu(now, 145, 0.22);
    this._playDappu(now + 0.16, 130, 0.18);
    this._playDappu(now + 0.32, 155, 0.22);
    const melody = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    melody.forEach((f, i) => {
      this._playNadaswaramNote(f, now + i * 0.085, 0.34, 0.1);
    });
  }
}
