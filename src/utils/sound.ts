// Web Audio API GTA VI / Vice City Sound Effects Engine

const NOTE_FREQ = {
  E2: 82.41,
  E3: 164.81,
  B3: 246.94,
  C4: 261.63,
  E4: 329.63,
  G4: 392.0,
  Gs4: 415.3,
  B4: 493.88,
  C5: 523.25,
  E5: 659.25,
  Fs5: 739.99,
} as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  // Master audio graph
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private introPlayed = false;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val ? 0.9 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock() {
    this.ensureGraph(true);
  }

  private ensureGraph(forceCreate = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.enabled && !forceCreate) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain) {
      const ctx = this.ctx;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? 0.9 : 0, ctx.currentTime);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.85, ctx.currentTime);

      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(ctx, 1.8, 2.6);

      this.reverbReturnGain = ctx.createGain();
      this.reverbReturnGain.gain.setValueAtTime(0.28, ctx.currentTime);

      this.sfxGain.connect(this.masterGain);
      this.reverbNode.connect(this.reverbReturnGain);
      this.reverbReturnGain.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(ctx, 1.2);
    }

    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createReverbImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return impulse;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    withReverb = false
  ) {
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      if (withReverb && this.reverbNode) {
        gain.connect(this.reverbNode);
      }
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Ignore audio failures when browser blocks autoplay
    }
  }

  /** GTA VI Trailer Cinematic Sub-Bass Drop & Neon Synth Swell */
  public playIntroSwell() {
    if (this.introPlayed) return;
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;
    this.introPlayed = true;

    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.75);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);

    [NOTE_FREQ.E3, NOTE_FREQ.B3, NOTE_FREQ.G4, NOTE_FREQ.Fs5].forEach((freq, i) => {
      this.playTone(freq, 1.3, i % 2 === 0 ? 'triangle' : 'sawtooth', 0.045, i * 0.05, true);
    });
  }

  /** Crisp GTA Menu / Map Radar Blip Hover */
  public playHover() {
    this.playTone(760, 0.038, 'triangle', 0.035);
    this.playTone(1140, 0.028, 'sine', 0.02, 0.012);
  }

  /** Alias for tactical GPS map hover */
  public playMapBlip() {
    this.playHover();
  }

  /** Punchy GTA Menu Confirm Click */
  public playClick() {
    this.playTone(280, 0.045, 'sine', 0.075, 0);
    this.playTone(620, 0.065, 'triangle', 0.06, 0.015);
    this.playTone(930, 0.07, 'sine', 0.04, 0.032);
  }

  /** GTA Pause / Mission Briefing Open Swoosh + Low Pulse */
  public playModalOpen() {
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    subGain.gain.setValueAtTime(0.16, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.22);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(350, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      if (this.reverbNode) gain.connect(this.reverbNode);
      noise.start(now);
      noise.stop(now + 0.2);
    }

    this.playTone(NOTE_FREQ.E4, 0.14, 'triangle', 0.05, 0.04, true);
  }

  /** GTA Menu / Briefing Back Sweep */
  public playModalClose() {
    this.playTone(520, 0.08, 'triangle', 0.055, 0);
    this.playTone(310, 0.11, 'sine', 0.055, 0.04);
  }

  /** GTA Mission Live / Heist Start Alert Stab */
  public playMissionStart() {
    this.playTone(NOTE_FREQ.E2, 0.35, 'sawtooth', 0.09, 0, true);
    this.playTone(NOTE_FREQ.E3, 0.35, 'triangle', 0.09, 0.02, true);
    this.playTone(NOTE_FREQ.B3, 0.38, 'triangle', 0.075, 0.08, true);
    this.playTone(NOTE_FREQ.E4, 0.55, 'sawtooth', 0.06, 0.16, true);
  }

  /** GTA Wanted Heat Star Level Up + Police Scanner Chirp */
  public playWantedStar() {
    this.playTone(880, 0.07, 'sine', 0.05, 0);
    this.playTone(1318.5, 0.16, 'triangle', 0.06, 0.06, true);
  }

  /** GTA "BUSTED / DENIED" Low Synth Buzz */
  public playError() {
    this.playTone(175, 0.16, 'sawtooth', 0.08, 0);
    this.playTone(130, 0.28, 'sawtooth', 0.075, 0.11, true);
    this.playTone(68, 0.3, 'sine', 0.14, 0.08);
  }

  /** Iconic GTA "MISSION PASSED! RESPECT +" Synth-Brass Fanfare */
  public playMissionComplete() {
    const phrase = [
      { freq: NOTE_FREQ.E4, delay: 0, dur: 0.22 },
      { freq: NOTE_FREQ.Gs4, delay: 0.09, dur: 0.22 },
      { freq: NOTE_FREQ.B4, delay: 0.18, dur: 0.26 },
      { freq: NOTE_FREQ.E5, delay: 0.28, dur: 0.72 },
    ];
    phrase.forEach((n) => {
      this.playTone(n.freq, n.dur, 'triangle', 0.09, n.delay, true);
      this.playTone(n.freq * 0.5, n.dur, 'sawtooth', 0.035, n.delay, true);
    });
    this.playTone(NOTE_FREQ.B3, 0.75, 'sine', 0.07, 0.28, true);
    this.playTone(NOTE_FREQ.Gs4, 0.75, 'triangle', 0.055, 0.28, true);
  }

  /** Grand GTA Heist Finale Extraction Fanfare */
  public playHeistSubmit() {
    const fanfare = [
      { freq: NOTE_FREQ.C4, delay: 0, dur: 0.24 },
      { freq: NOTE_FREQ.E4, delay: 0.08, dur: 0.24 },
      { freq: NOTE_FREQ.G4, delay: 0.16, dur: 0.24 },
      { freq: NOTE_FREQ.B4, delay: 0.24, dur: 0.28 },
      { freq: NOTE_FREQ.C5, delay: 0.33, dur: 0.85 },
      { freq: NOTE_FREQ.E5, delay: 0.42, dur: 0.9 },
    ];
    fanfare.forEach((n) => {
      this.playTone(n.freq, n.dur, 'sawtooth', 0.055, n.delay, true);
      this.playTone(n.freq, n.dur, 'triangle', 0.075, n.delay, true);
    });
  }
}

export const soundEngine = new SoundEngine();
