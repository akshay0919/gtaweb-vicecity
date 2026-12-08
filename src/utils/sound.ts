// Full Web Audio API GTA 6 / Vice City Synthwave Theme Music & Sound Effects Engine

export type MusicMood = 'title' | 'heist' | 'victory';

const NOTE_FREQ = {
  D2: 73.42,
  E2: 82.41,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C2: 65.41,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  Fs3: 185.0,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  Fs4: 369.99,
  G4: 392.0,
  Gs4: 415.3,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  Fs5: 739.99,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
} as const;

interface BarHarmony {
  bassRoot: number;
  bassOctave: number;
  pad: number[];
  arp: number[];
}

// 8-bar GTA VI / Leonida neon synthwave progression: Em9 -> Cmaj7 -> G6 -> D
const PROGRESSION: BarHarmony[] = [
  {
    bassRoot: NOTE_FREQ.E2,
    bassOctave: NOTE_FREQ.E3,
    pad: [NOTE_FREQ.E3, NOTE_FREQ.G3, NOTE_FREQ.B3, NOTE_FREQ.Fs4],
    arp: [NOTE_FREQ.E4, NOTE_FREQ.G4, NOTE_FREQ.B4, NOTE_FREQ.Fs5],
  },
  {
    bassRoot: NOTE_FREQ.E2,
    bassOctave: NOTE_FREQ.E3,
    pad: [NOTE_FREQ.E3, NOTE_FREQ.G3, NOTE_FREQ.B3, NOTE_FREQ.Fs4],
    arp: [NOTE_FREQ.E4, NOTE_FREQ.B4, NOTE_FREQ.G4, NOTE_FREQ.E5],
  },
  {
    bassRoot: NOTE_FREQ.C2,
    bassOctave: NOTE_FREQ.C3,
    pad: [NOTE_FREQ.C3, NOTE_FREQ.E3, NOTE_FREQ.G3, NOTE_FREQ.B3],
    arp: [NOTE_FREQ.C4, NOTE_FREQ.E4, NOTE_FREQ.G4, NOTE_FREQ.B4],
  },
  {
    bassRoot: NOTE_FREQ.C2,
    bassOctave: NOTE_FREQ.C3,
    pad: [NOTE_FREQ.C3, NOTE_FREQ.E3, NOTE_FREQ.G3, NOTE_FREQ.B3],
    arp: [NOTE_FREQ.E4, NOTE_FREQ.G4, NOTE_FREQ.B4, NOTE_FREQ.E5],
  },
  {
    bassRoot: NOTE_FREQ.G2,
    bassOctave: NOTE_FREQ.G3,
    pad: [NOTE_FREQ.G3, NOTE_FREQ.B3, NOTE_FREQ.D4, NOTE_FREQ.E4],
    arp: [NOTE_FREQ.G4, NOTE_FREQ.B4, NOTE_FREQ.D5, NOTE_FREQ.G5],
  },
  {
    bassRoot: NOTE_FREQ.G2,
    bassOctave: NOTE_FREQ.G3,
    pad: [NOTE_FREQ.G3, NOTE_FREQ.B3, NOTE_FREQ.D4, NOTE_FREQ.Fs4],
    arp: [NOTE_FREQ.G4, NOTE_FREQ.D5, NOTE_FREQ.B4, NOTE_FREQ.Fs5],
  },
  {
    bassRoot: NOTE_FREQ.D2,
    bassOctave: NOTE_FREQ.D3,
    pad: [NOTE_FREQ.D3, NOTE_FREQ.G3, NOTE_FREQ.A3, NOTE_FREQ.D4],
    arp: [NOTE_FREQ.D4, NOTE_FREQ.G4, NOTE_FREQ.A4, NOTE_FREQ.D5],
  },
  {
    bassRoot: NOTE_FREQ.D2,
    bassOctave: NOTE_FREQ.D3,
    pad: [NOTE_FREQ.D3, NOTE_FREQ.Fs3, NOTE_FREQ.A3, NOTE_FREQ.D4],
    arp: [NOTE_FREQ.D4, NOTE_FREQ.Fs4, NOTE_FREQ.A4, NOTE_FREQ.Fs5],
  },
];

// Sparse, moody Vice City synth lead across 128 sixteenth-note steps (8 bars x 16 steps)
const LEAD_MELODY: Record<number, { freq: number; durationSteps: number }> = {
  0: { freq: NOTE_FREQ.B4, durationSteps: 6 },
  6: { freq: NOTE_FREQ.A4, durationSteps: 4 },
  10: { freq: NOTE_FREQ.G4, durationSteps: 6 },
  18: { freq: NOTE_FREQ.Fs4, durationSteps: 4 },
  24: { freq: NOTE_FREQ.E4, durationSteps: 6 },

  32: { freq: NOTE_FREQ.G4, durationSteps: 6 },
  38: { freq: NOTE_FREQ.E4, durationSteps: 4 },
  42: { freq: NOTE_FREQ.C5, durationSteps: 6 },
  48: { freq: NOTE_FREQ.B4, durationSteps: 6 },
  56: { freq: NOTE_FREQ.G4, durationSteps: 6 },

  64: { freq: NOTE_FREQ.D5, durationSteps: 6 },
  70: { freq: NOTE_FREQ.B4, durationSteps: 4 },
  74: { freq: NOTE_FREQ.G4, durationSteps: 6 },
  82: { freq: NOTE_FREQ.A4, durationSteps: 4 },
  88: { freq: NOTE_FREQ.B4, durationSteps: 6 },

  96: { freq: NOTE_FREQ.Fs5, durationSteps: 6 },
  102: { freq: NOTE_FREQ.E5, durationSteps: 4 },
  106: { freq: NOTE_FREQ.D5, durationSteps: 6 },
  114: { freq: NOTE_FREQ.B4, durationSteps: 4 },
  120: { freq: NOTE_FREQ.A4, durationSteps: 6 },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = true;
  private musicMood: MusicMood = 'title';

  // Master audio graph
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Sequencer state
  private musicRunning = false;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private introPlayed = false;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val ? 0.9 : 0, this.ctx.currentTime, 0.04);
    }
    if (!val) {
      this.stopMusic();
    } else if (this.musicEnabled) {
      this.startMusic();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMusicEnabled(val: boolean) {
    this.musicEnabled = val;
    if (!val) {
      this.stopMusic();
    } else if (this.enabled) {
      this.startMusic();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicMood(mood: MusicMood) {
    this.musicMood = mood;
    if (!this.ctx || !this.musicGain || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = mood === 'heist' ? 0.22 : mood === 'victory' ? 0.32 : 0.3;
    const targetCutoff = mood === 'heist' ? 2800 : mood === 'victory' ? 8500 : 6200;
    this.musicGain.gain.setTargetAtTime(targetGain, now, 0.35);
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.35);
  }

  public unlock() {
    const ctx = this.ensureGraph(true);
    if (!ctx) return;
    if (this.enabled && this.musicEnabled && !this.musicRunning) {
      this.startMusic();
    }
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

      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.setValueAtTime(
        this.musicMood === 'heist' ? 2800 : 6200,
        ctx.currentTime
      );
      this.musicFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.setValueAtTime(
        this.musicMood === 'heist' ? 0.22 : 0.3,
        ctx.currentTime
      );

      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(ctx, 1.8, 2.6);

      this.reverbReturnGain = ctx.createGain();
      this.reverbReturnGain.gain.setValueAtTime(0.28, ctx.currentTime);

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.musicFilter);
      this.musicFilter.connect(this.masterGain);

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

  // =========================================================================
  // GTA VI / VICE CITY SYNTHWAVE THEME SEQUENCER
  // =========================================================================

  public startMusic() {
    if (!this.enabled || !this.musicEnabled || this.musicRunning) return;
    const ctx = this.ensureGraph();
    if (!ctx) return;

    this.musicRunning = true;
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.06;

    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  public stopMusic() {
    this.musicRunning = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleAhead() {
    if (!this.musicRunning || !this.ctx || this.ctx.state !== 'running') return;
    const bpm = this.musicMood === 'victory' ? 122 : 118;
    const stepDuration = 60 / bpm / 4; // 16th note
    const lookahead = 0.14;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 128;
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number) {
    const barIndex = Math.floor(step / 16);
    const stepInBar = step % 16;
    const harmony = PROGRESSION[barIndex];

    // 1. Driving 80s LinnDrum Kick (steps 0, 4, 8, 12 + syncopated pickup on step 14 every 2 bars)
    if (stepInBar % 4 === 0 || (barIndex % 2 === 1 && stepInBar === 14)) {
      this.triggerKick(time, stepInBar % 4 === 0 ? 0.55 : 0.32);
    }

    // 2. Iconic 80s Gated-Reverb Snare on beats 2 & 4 (steps 4 & 12)
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnare(time, 0.34);
    }

    // 3. Crisp 16th/8th Hi-Hats
    if (stepInBar % 2 === 0) {
      const open = stepInBar === 10;
      this.triggerHat(time, open ? 0.14 : stepInBar % 4 === 2 ? 0.11 : 0.06, open);
    } else if (barIndex >= 4) {
      this.triggerHat(time, 0.04, false);
    }

    // 4. Bar-start crash shimmer on bars 0 & 4
    if ((barIndex === 0 || barIndex === 4) && stepInBar === 0) {
      this.triggerCrash(time, 0.14);
    }

    // 5. Driving 8th-note Analog Synth Bass (Em -> C -> G -> D)
    if (stepInBar % 2 === 0) {
      const isOctave = stepInBar === 6 || stepInBar === 14;
      const bassFreq = isOctave ? harmony.bassOctave : harmony.bassRoot;
      this.triggerBass(time, bassFreq, stepDur * 1.75);
    }

    // 6. Lush Juno-106 Sunset Pad on start of every bar
    if (stepInBar === 0) {
      this.triggerPadChord(time, harmony.pad, stepDur * 15.6);
    }

    // 7. Neon 16th-note Arpeggiator (active on bars 4-7, or full-time in victory)
    if (barIndex >= 4 || this.musicMood === 'victory') {
      const arpNote = harmony.arp[stepInBar % harmony.arp.length];
      this.triggerArp(time, arpNote, stepDur * 0.85);
    }

    // 8. Expressive Vice City Lead Synth Melody
    const lead = LEAD_MELODY[step];
    if (lead) {
      this.triggerLead(time, lead.freq, lead.durationSteps * stepDur);
    }
  }

  private triggerKick(time: number, level: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private triggerSnare(time: number, level: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.noiseBuffer) return;

    // Drum body tone
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(190, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.11);
    bodyGain.gain.setValueAtTime(level * 0.65, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    body.connect(bodyGain);
    bodyGain.connect(this.musicGain);
    body.start(time);
    body.stop(time + 0.15);

    // Gated white-noise snap routed to both dry mix and stereo plate reverb
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, time);
    filter.Q.setValueAtTime(0.75, time);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(level * 0.8, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicGain);
    if (this.reverbNode) {
      nGain.connect(this.reverbNode);
    }
    noise.start(time);
    noise.stop(time + 0.21);
  }

  private triggerHat(time: number, level: number, open: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 6500 : 8200, time);

    const gain = ctx.createGain();
    const dur = open ? 0.18 : 0.045;
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private triggerCrash(time: number, level: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4800, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.95);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);
    noise.start(time);
    noise.stop(time + 1.0);
  }

  private triggerBass(time: number, freq: number, duration: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    sub.type = 'sine';

    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.004, time);
    sub.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(3.2, time);
    filter.frequency.setValueAtTime(980, time);
    filter.frequency.exponentialRampToValueAtTime(190, time + duration * 0.85);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.26, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(time);
    osc2.start(time);
    sub.start(time);
    osc1.stop(time + duration + 0.02);
    osc2.stop(time + duration + 0.02);
    sub.stop(time + duration + 0.02);
  }

  private triggerPadChord(time: number, notes: number[], duration: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.linearRampToValueAtTime(1150, time + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(520, time + duration);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.001, time);
    padGain.gain.linearRampToValueAtTime(0.095, time + 0.35);
    padGain.gain.setValueAtTime(0.095, time + duration - 0.35);
    padGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    filter.connect(padGain);
    padGain.connect(this.musicGain);
    if (this.reverbNode) padGain.connect(this.reverbNode);

    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(n * (idx % 2 === 0 ? 0.998 : 1.002), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    });
  }

  private triggerArp(time: number, freq: number, duration: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.075, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerLead(time: number, freq: number, duration: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.005, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.musicMood === 'heist' ? 1600 : 2800, time);
    filter.Q.setValueAtTime(1.6, time);

    const gain = ctx.createGain();
    const peak = this.musicMood === 'heist' ? 0.065 : 0.115;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.045);
    gain.gain.setValueAtTime(peak * 0.8, time + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.03);
    osc2.stop(time + duration + 0.03);
  }

  // =========================================================================
  // GTA UI & MISSION SOUND EFFECTS
  // =========================================================================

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
    // Deep trailer sub drop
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

    // Warm Vice City Em9 chord shimmer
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

    // Low menu thud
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

    // Filtered noise swoosh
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
    // Warm rising chord progression with synth brass & chime shimmer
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
    // Rich final chord cushion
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
