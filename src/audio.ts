// Offline procedural Web Audio engine:
// 1. Ambient study soundscape mixer (Brown noise, Window rain, Midnight drone)
// 2. Cute bubble-pop interactive UI micro-sounds + celebration / level-up fanfare!

export interface SoundLevels {
  brown: number; // 0..1
  rain: number;  // 0..1
  drone: number; // 0..1
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private brownGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private lastTickMs = 0;
  public uiEnabled = true;

  private ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;

    const bufferSize = ctx.sampleRate * 4;
    // Warm brown noise
    const brownBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const bData = brownBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      bData[i] = (last + 0.02 * white) / 1.02;
      last = bData[i];
      bData[i] *= 3.0;
    }
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;
    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = "lowpass";
    brownFilter.frequency.value = 340;
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    brownSrc.connect(brownFilter).connect(brownGain).connect(ctx.destination);
    brownSrc.start();
    this.brownGain = brownGain;

    // Soft window rain
    const rainBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const rData = rainBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      rData[i] = (b0 + b1 + b2 + white * 0.08) * 1.1;
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.48;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter).connect(rainGain).connect(ctx.destination);
    rainSrc.start();
    this.rainGain = rainGain;

    // Midnight harmonic drone (A2 + E3 soft fifth)
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.value = 110;
    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.value = 164.81;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 240;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    const m1 = ctx.createGain();
    m1.gain.value = 0.55;
    const m2 = ctx.createGain();
    m2.gain.value = 0.22;
    osc1.connect(m1).connect(droneFilter);
    osc2.connect(m2).connect(droneFilter);
    droneFilter.connect(droneGain).connect(ctx.destination);
    osc1.start();
    osc2.start();
    this.droneGain = droneGain;

    return ctx;
  }

  public updateAmbient(enabled: boolean, levels: SoundLevels) {
    if (!enabled && !this.ctx) return;
    const ctx = this.ensure();
    if (!this.brownGain || !this.rainGain || !this.droneGain) return;
    const now = ctx.currentTime;
    this.brownGain.gain.setTargetAtTime(enabled ? levels.brown * 0.26 : 0, now, 0.28);
    this.rainGain.gain.setTargetAtTime(enabled ? levels.rain * 0.18 : 0, now, 0.28);
    this.droneGain.gain.setTargetAtTime(enabled ? levels.drone * 0.08 : 0, now, 0.28);
  }

  /** Subtle mechanical crown tick when scrolling or sliding the timer dial */
  public playTick() {
    if (!this.uiEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickMs < 48) return;
    this.lastTickMs = nowMs;
    try {
      const ctx = this.ensure();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.018);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.03, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.026);
    } catch {}
  }

  /** Soft glassy hover pop */
  public playHover() {
    if (!this.uiEnabled) return;
    try {
      const ctx = this.ensure();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.03);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.025, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {}
  }

  /** Cute tactile bubble-pop click */
  public playClick() {
    if (!this.uiEnabled) return;
    try {
      const ctx = this.ensure();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(610, now + 0.052);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {}
  }

  /** Toggle ON (rising chime) / OFF (soft bloop) */
  public playToggle(on: boolean) {
    if (!this.uiEnabled) return;
    try {
      const ctx = this.ensure();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(on ? 420 : 540, now);
      osc.frequency.exponentialRampToValueAtTime(on ? 780 : 280, now + 0.085);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {}
  }

  /** Crystalline completion chime */
  public playComplete(isLevelUp = false) {
    if (!this.uiEnabled) return;
    try {
      const ctx = this.ensure();
      const now = ctx.currentTime;
      const notes = isLevelUp ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    } catch {}
  }
}

export const soundEngine = new SoundEngine();
