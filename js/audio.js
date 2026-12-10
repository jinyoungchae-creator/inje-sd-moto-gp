/**
 * 100% Procedural Web Audio API Motorcycle Sound Engine
 * Synthesizes realistic bike-class engine harmonics (Inline-4, Twin, Mini Single),
 * gear-shift exhaust backfire pops, tire skid, curb rumble, wind rush, and race cues.
 */
export class MotoAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.initialized = false;
    this.running = false;
    this.profile = 'inline4';
    this.baseHz = 92;

    // Nodes
    this.oscMain = null;
    this.oscHarm = null;
    this.oscSub = null;
    this.engineFilter = null;
    this.engineGain = null;

    this.windGain = null;
    this.windFilter = null;

    this.skidGain = null;
    this.skidFilter = null;

    this.curbOsc = null;
    this.curbGain = null;

    this.noiseBuffer = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.38;
    this.master.connect(this.ctx.destination);

    // Reusable white noise buffer (2 seconds)
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // --- 1. Multi-Oscillator Motorcycle Engine Synth ---
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.oscMain = this.ctx.createOscillator();
    this.oscMain.type = 'sawtooth';

    this.oscHarm = this.ctx.createOscillator();
    this.oscHarm.type = 'triangle';
    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.55;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = 'square';
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.25;

    this.oscMain.connect(this.engineFilter);
    this.oscHarm.connect(harmGain);
    harmGain.connect(this.engineFilter);
    this.oscSub.connect(subGain);
    subGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.oscMain.start();
    this.oscHarm.start();
    this.oscSub.start();

    // --- 2. High-Speed Wind Rush ---
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 600;
    this.windFilter.Q.value = 0.8;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // --- 3. Tire Skid / Gravel Scrub ---
    const skidSrc = this.ctx.createBufferSource();
    skidSrc.buffer = this.noiseBuffer;
    skidSrc.loop = true;
    this.skidFilter = this.ctx.createBiquadFilter();
    this.skidFilter.type = 'bandpass';
    this.skidFilter.frequency.value = 1450;
    this.skidFilter.Q.value = 3.5;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0.0;
    skidSrc.connect(this.skidFilter);
    this.skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.master);
    skidSrc.start();

    // --- 4. Curb Rumble Oscillator ---
    this.curbOsc = this.ctx.createOscillator();
    this.curbOsc.type = 'triangle';
    this.curbOsc.frequency.value = 34;
    this.curbGain = this.ctx.createGain();
    this.curbGain.gain.value = 0.0;
    this.curbOsc.connect(this.curbGain);
    this.curbGain.connect(this.master);
    this.curbOsc.start();

    this.initialized = true;
  }

  setBikeProfile(profile, baseHz) {
    this.profile = profile;
    this.baseHz = baseHz || 90;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.38, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setEngineActive(active) {
    this.running = active;
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.skidGain.gain.setTargetAtTime(0, now, 0.08);
      this.curbGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  update(phys) {
    if (!this.initialized || !this.running) return;
    const now = this.ctx.currentTime;

    // Engine frequency based on RPM and bike engine profile
    const rpm = phys.rpm;
    const freq = this.baseHz * (0.65 + rpm * 2.95);
    const harmMult = this.profile === 'twin' ? 1.5 : (this.profile === 'single' ? 2.0 : 2.02);
    const subMult = this.profile === 'twin' ? 0.5 : 0.5;

    this.oscMain.frequency.setTargetAtTime(freq, now, 0.03);
    this.oscHarm.frequency.setTargetAtTime(freq * harmMult, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(freq * subMult, now, 0.03);

    const load = 0.35 + phys.throttle * 0.65;
    this.engineFilter.frequency.setTargetAtTime(320 + rpm * 1950 * load, now, 0.04);
    this.engineGain.gain.setTargetAtTime(0.14 + load * 0.16, now, 0.04);

    // Exhaust pop on gear shifts
    if (phys.justShifted) {
      this.playExhaustPop();
    }

    // Wind rush scales with speed & slipstream
    const speedNorm = Math.min(1, phys.speed / 78);
    const windVol = speedNorm * speedNorm * (0.14 + phys.slipstream * 0.16);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.06);
    this.windFilter.frequency.setTargetAtTime(420 + speedNorm * 1100 + phys.slipstream * 500, now, 0.06);

    // Skid / Off-track gravel scrub
    const skidVol = phys.slipAmount * (phys.offTrack ? 0.22 : 0.14);
    this.skidGain.gain.setTargetAtTime(skidVol, now, 0.04);
    this.skidFilter.frequency.setTargetAtTime(phys.offTrack ? 520 : 1550, now, 0.05);

    // Curb rhythmic thump
    const curbVol = phys.onCurb && phys.speed > 10 ? 0.26 : 0;
    this.curbGain.gain.setTargetAtTime(curbVol, now, 0.02);
    this.curbOsc.frequency.setTargetAtTime(22 + phys.speed * 0.85, now, 0.03);

    if (phys.hitWall) {
      this.playBump();
    }
  }

  playExhaustPop() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.11);
  }

  playBump() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playCountdownBeep(isGo = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.18));
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + (isGo ? 0.45 : 0.2));
  }

  playLapChime(isBest = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isBest ? [587.33, 783.99, 1046.5] : [523.25, 659.25];
    notes.forEach((hz, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(hz, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }
}
