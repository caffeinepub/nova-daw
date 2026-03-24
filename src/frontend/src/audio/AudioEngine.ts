// NOVA DAW – Web Audio API synthesis engine
// Per-track gain nodes so mute/solo/volume actually work.

const SCHEDULE_AHEAD_TIME = 0.1;
const LOOKAHEAD_MS = 25;
const STEPS = 16;

// ─── Patterns ─────────────────────────────────────────────────────────────

const KICK_PATTERN = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const SNARE_PATTERN = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
const HIHAT_PATTERN = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1];
const HIHAT_OPEN_STEPS = new Set([15]);
const BASS_PATTERN = [55, 55, 0, 55, 48, 0, 50, 0, 52, 0, 55, 0, 53, 0, 0, 48];
const SYNTH_PATTERN = [
  523, 0, 659, 0, 587, 0, 784, 0, 523, 0, 622, 0, 698, 0, 0, 0,
];
const CHORD_ROOT_STEPS = [0, 4, 8, 12];
const CHORD_SETS = [
  [261, 329, 392],
  [220, 277, 330],
  [196, 247, 294],
  [174, 220, 261],
];

export const TRACK_KICK = 0;
export const TRACK_SNARE = 1;
export const TRACK_HIHAT = 2;
export const TRACK_BASS = 3;
export const TRACK_SYNTH = 4;
export const TRACK_CHORDS = 5;
export const NUM_TRACKS = 6;

// EQ band types per index
export const EQ_BAND_TYPES: BiquadFilterType[] = [
  "lowshelf",
  "peaking",
  "peaking",
  "highshelf",
];

export const EQ_BAND_DEFAULTS = [
  { freq: 80, gain: 0, q: 1.0 },
  { freq: 500, gain: 0, q: 1.0 },
  { freq: 3000, gain: 0, q: 1.0 },
  { freq: 10000, gain: 0, q: 1.0 },
];

export interface ArrangeClip {
  startBar: number;
  lengthBars: number;
}

// ─── Synthesis helpers ────────────────────────────────────────────────────

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const len = ctx.sampleRate * 0.5;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function createImpulseResponse(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 2.0; // 2 seconds
  const buf = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const decay = (1 - i / length) ** 3;
      data[i] = (Math.random() * 2 - 1) * decay * 0.4;
    }
  }
  return buf;
}

function triggerKick(ctx: AudioContext, time: number, out: AudioNode): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + 0.4);
  g.gain.setValueAtTime(1.0, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
  osc.connect(g);
  g.connect(out);
  osc.start(time);
  osc.stop(time + 0.42);
}

function triggerSnare(ctx: AudioContext, time: number, out: AudioNode): void {
  const ns = ctx.createBufferSource();
  ns.buffer = createNoiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 3000;
  f.Q.value = 0.5;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.6, time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
  ns.connect(f);
  f.connect(ng);
  ng.connect(out);
  ns.start(time);
  ns.stop(time + 0.16);
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(180, time);
  osc.frequency.exponentialRampToValueAtTime(60, time + 0.1);
  og.gain.setValueAtTime(0.5, time);
  og.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
  osc.connect(og);
  og.connect(out);
  osc.start(time);
  osc.stop(time + 0.13);
}

function triggerHihat(
  ctx: AudioContext,
  time: number,
  out: AudioNode,
  isOpen: boolean,
): void {
  const ns = ctx.createBufferSource();
  ns.buffer = createNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 8000;
  const g = ctx.createGain();
  const decay = isOpen ? 0.2 : 0.04;
  g.gain.setValueAtTime(0.3, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + decay);
  ns.connect(hp);
  hp.connect(g);
  g.connect(out);
  ns.start(time);
  ns.stop(time + decay + 0.01);
}

function triggerBass(
  ctx: AudioContext,
  time: number,
  freq: number,
  out: AudioNode,
): void {
  const osc = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(400, time);
  f.frequency.exponentialRampToValueAtTime(200, time + 0.3);
  f.Q.value = 2;
  const g = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(0.55, time + 0.01);
  g.gain.linearRampToValueAtTime(0.4, time + 0.2);
  g.gain.linearRampToValueAtTime(0, time + 0.35);
  osc.connect(f);
  f.connect(g);
  g.connect(out);
  osc.start(time);
  osc.stop(time + 0.37);
}

function triggerSynth(
  ctx: AudioContext,
  time: number,
  freq: number,
  out: AudioNode,
): void {
  const osc = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 1800;
  f.Q.value = 1.5;
  const g = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(0.22, time + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
  osc.connect(f);
  f.connect(g);
  g.connect(out);
  osc.start(time);
  osc.stop(time + 0.24);
}

function triggerChord(
  ctx: AudioContext,
  time: number,
  notes: number[],
  out: AudioNode,
): void {
  for (const freq of notes) {
    for (let d = -1; d <= 1; d++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = freq * (1 + d * 0.003);
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(0.08, time + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.55);
      osc.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + 0.57);
    }
  }
}

// ─── AudioEngine class ─────────────────────────────────────────────────────

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private trackGains: GainNode[] = [];
  private trackEQFilters: BiquadFilterNode[][] = []; // [trackIdx][bandIdx]
  private trackEQOutputs: BiquadFilterNode[] = []; // last filter in each chain
  private reverbSendGains: GainNode[] = [];
  private delaySendGains: GainNode[] = [];
  private convolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private delayWetGain: GainNode | null = null;

  private trackMuted: boolean[] = Array(NUM_TRACKS).fill(false);
  private trackSoloed: boolean[] = Array(NUM_TRACKS).fill(false);
  private trackVolumes: number[] = Array(NUM_TRACKS).fill(80);
  private trackClipActive: boolean[] = Array(NUM_TRACKS).fill(false);
  private masterVolume = 0.7;
  private limiterEnabled = false;

  private playMode: "transport" | "session" | "arrange" = "transport";

  // Arrange mode state
  private arrangeClips: ArrangeClip[][] = Array.from(
    { length: NUM_TRACKS },
    () => [],
  );
  private arrangeStartBar = 0;
  private arrangeTotalBars = 32;
  private arrangeLooping = false;

  private schedulerTimer: number | null = null;
  private currentStep = 0;
  private nextStepTime = 0;
  private bpm = 120;
  isRunning = false;

  async init(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    const ctx = this.ctx;

    // Master gain
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(ctx.destination);

    // Reverb bus
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = createImpulseResponse(ctx);
    this.reverbWetGain = ctx.createGain();
    this.reverbWetGain.gain.value = 0.6;
    this.convolver.connect(this.reverbWetGain);
    this.reverbWetGain.connect(this.masterGain);

    // Delay bus
    const dotted8th = (60 / this.bpm) * 0.75;
    this.delayNode = ctx.createDelay(2.0);
    this.delayNode.delayTime.value = dotted8th;
    this.delayFeedbackGain = ctx.createGain();
    this.delayFeedbackGain.gain.value = 0.4;
    this.delayWetGain = ctx.createGain();
    this.delayWetGain.gain.value = 0.5;
    this.delayNode.connect(this.delayFeedbackGain);
    this.delayFeedbackGain.connect(this.delayNode);
    this.delayNode.connect(this.delayWetGain);
    this.delayWetGain.connect(this.masterGain);

    // Per-track chains
    this.trackGains = [];
    this.trackEQFilters = [];
    this.trackEQOutputs = [];
    this.reverbSendGains = [];
    this.delaySendGains = [];

    for (let i = 0; i < NUM_TRACKS; i++) {
      const tg = ctx.createGain();
      tg.gain.value = this.trackVolumes[i] / 100;
      this.trackGains.push(tg);

      // 4-band EQ chain
      const eqBands: BiquadFilterNode[] = [];
      const types: BiquadFilterType[] = EQ_BAND_TYPES;
      const defaults = EQ_BAND_DEFAULTS;
      let prev: AudioNode = tg;
      for (let b = 0; b < 4; b++) {
        const f = ctx.createBiquadFilter();
        f.type = types[b];
        f.frequency.value = defaults[b].freq;
        f.gain.value = defaults[b].gain;
        f.Q.value = defaults[b].q;
        prev.connect(f);
        prev = f;
        eqBands.push(f);
      }
      this.trackEQFilters.push(eqBands);
      const lastEQ = eqBands[3];
      this.trackEQOutputs.push(lastEQ);

      // Direct path to master
      lastEQ.connect(this.masterGain);

      // Reverb send
      const revSend = ctx.createGain();
      revSend.gain.value = 0;
      lastEQ.connect(revSend);
      revSend.connect(this.convolver);
      this.reverbSendGains.push(revSend);

      // Delay send
      const dlySend = ctx.createGain();
      dlySend.gain.value = 0;
      lastEQ.connect(dlySend);
      dlySend.connect(this.delayNode);
      this.delaySendGains.push(dlySend);
    }
  }

  get isReady(): boolean {
    return !!this.ctx && this.ctx.state === "running";
  }

  async resumeContext(): Promise<void> {
    if (this.ctx?.state === "suspended") await this.ctx.resume();
  }

  // ─── EQ ─────────────────────────────────────────────────────────────────

  setEQBand(
    trackIdx: number,
    bandIdx: number,
    params: { freq?: number; gain?: number; q?: number },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const band = this.trackEQFilters[trackIdx]?.[bandIdx];
    if (!band) return;
    if (params.freq !== undefined)
      band.frequency.setTargetAtTime(params.freq, ctx.currentTime, 0.01);
    if (params.gain !== undefined)
      band.gain.setTargetAtTime(params.gain, ctx.currentTime, 0.01);
    if (params.q !== undefined)
      band.Q.setTargetAtTime(params.q, ctx.currentTime, 0.01);
  }

  // ─── Sends ───────────────────────────────────────────────────────────────

  setReverbSend(trackIdx: number, amount: number): void {
    const ctx = this.ctx;
    const g = this.reverbSendGains[trackIdx];
    if (!ctx || !g) return;
    g.gain.setTargetAtTime(
      Math.max(0, Math.min(1, amount)),
      ctx.currentTime,
      0.01,
    );
  }

  setDelaySend(trackIdx: number, amount: number): void {
    const ctx = this.ctx;
    const g = this.delaySendGains[trackIdx];
    if (!ctx || !g) return;
    g.gain.setTargetAtTime(
      Math.max(0, Math.min(1, amount)),
      ctx.currentTime,
      0.01,
    );
  }

  // ─── Master ──────────────────────────────────────────────────────────────

  setMasterVolume(vol: number): void {
    this.masterVolume = vol;
    const ctx = this.ctx;
    const mg = this.masterGain;
    if (!ctx || !mg) return;
    mg.gain.setTargetAtTime(vol, ctx.currentTime, 0.015);
  }

  setLimiter(enabled: boolean): void {
    this.limiterEnabled = enabled;
  }

  getMasterLevel(): number {
    if (!this.isRunning) return 0;
    const anySoloed = this.trackSoloed.some(Boolean);
    let count = 0;
    for (let i = 0; i < NUM_TRACKS; i++) {
      const muted = this.trackMuted[i] || (anySoloed && !this.trackSoloed[i]);
      const active = this._trackActiveAtStep(i, this.currentStep);
      if (!muted && active) count++;
    }
    return (count / NUM_TRACKS) * this.masterVolume;
  }

  // ─── Mute / Solo / Volume ────────────────────────────────────────────────

  setTrackMuted(idx: number, muted: boolean): void {
    if (idx < 0 || idx >= NUM_TRACKS) return;
    this.trackMuted[idx] = muted;
    this._applyGains();
  }

  setTrackSoloed(idx: number, soloed: boolean): void {
    if (idx < 0 || idx >= NUM_TRACKS) return;
    this.trackSoloed[idx] = soloed;
    this._applyGains();
  }

  setTrackVolume(idx: number, vol: number): void {
    if (idx < 0 || idx >= NUM_TRACKS) return;
    this.trackVolumes[idx] = vol;
    this._applyGains();
  }

  setClipActive(idx: number, active: boolean): void {
    if (idx < 0 || idx >= NUM_TRACKS) return;
    this.trackClipActive[idx] = active;
  }

  // ─── Arrange mode ────────────────────────────────────────────────────────

  setArrangeClips(
    clips: ArrangeClip[][],
    startBar: number,
    totalBars: number,
    looping: boolean,
  ): void {
    this.arrangeClips = clips;
    this.arrangeStartBar = startBar;
    this.arrangeTotalBars = totalBars;
    this.arrangeLooping = looping;
  }

  startArrange(bpm: number): void {
    this.playMode = "arrange";
    this._startEngine(bpm);
  }

  private _barAtStep(absoluteStep: number): number {
    const rawBar = this.arrangeStartBar + absoluteStep / 16;
    if (this.arrangeLooping) {
      return rawBar % this.arrangeTotalBars;
    }
    return rawBar;
  }

  private _trackActiveAtStep(idx: number, absoluteStep: number): boolean {
    if (this.playMode === "transport") return true;
    if (this.playMode === "session") return this.trackClipActive[idx];
    // arrange mode
    const bar = this._barAtStep(absoluteStep);
    if (
      !this.arrangeLooping &&
      bar >= this.arrangeStartBar + this.arrangeTotalBars
    )
      return false;
    const clips = this.arrangeClips[idx] ?? [];
    return clips.some(
      (clip) => bar >= clip.startBar && bar < clip.startBar + clip.lengthBars,
    );
  }

  private _applyGains(): void {
    if (!this.ctx) return;
    const anySoloed = this.trackSoloed.some(Boolean);
    for (let i = 0; i < NUM_TRACKS; i++) {
      const g = this.trackGains[i];
      if (!g) continue;
      const vol = this.trackVolumes[i] / 100;
      const muted = this.trackMuted[i] || (anySoloed && !this.trackSoloed[i]);
      g.gain.setTargetAtTime(muted ? 0 : vol, this.ctx.currentTime, 0.015);
    }
  }

  getTrackLevel(idx: number): number {
    if (!this.isRunning) return 0;
    if (idx < 0 || idx >= NUM_TRACKS) return 0;
    const anySoloed = this.trackSoloed.some(Boolean);
    const muted = this.trackMuted[idx] || (anySoloed && !this.trackSoloed[idx]);
    if (muted) return 0;
    if (!this._trackActiveAtStep(idx, this.currentStep)) return 0;
    return this.trackVolumes[idx] / 100;
  }

  // ─── Transport ────────────────────────────────────────────────────────────

  start(bpm: number): void {
    this.playMode = "transport";
    this._startEngine(bpm);
  }

  startSession(bpm: number): void {
    this.playMode = "session";
    this._startEngine(bpm);
  }

  private _startEngine(bpm: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.schedulerTimer !== null) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(
      this.masterVolume,
      this.ctx.currentTime,
    );
    // Update delay time to match BPM
    if (this.delayNode) {
      this.delayNode.delayTime.value = (60 / bpm) * 0.75;
    }
    this.bpm = bpm;
    this.currentStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.isRunning = true;
    this._applyGains();
    this._scheduleLoop();
  }

  stop(): void {
    if (this.schedulerTimer !== null) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.isRunning = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
  }

  setBpm(bpm: number): void {
    this.bpm = bpm;
    if (this.delayNode) {
      this.delayNode.delayTime.value = (60 / bpm) * 0.75;
    }
  }

  private _secondsPerStep(): number {
    return 60 / this.bpm / 4;
  }

  private _scheduleStep(
    patternStep: number,
    absoluteStep: number,
    time: number,
  ): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const gains = this.trackGains;
    if (!gains.length) return;

    if (
      this._trackActiveAtStep(TRACK_KICK, absoluteStep) &&
      KICK_PATTERN[patternStep]
    )
      triggerKick(ctx, time, gains[TRACK_KICK]);
    if (
      this._trackActiveAtStep(TRACK_SNARE, absoluteStep) &&
      SNARE_PATTERN[patternStep]
    )
      triggerSnare(ctx, time, gains[TRACK_SNARE]);
    if (
      this._trackActiveAtStep(TRACK_HIHAT, absoluteStep) &&
      HIHAT_PATTERN[patternStep]
    )
      triggerHihat(
        ctx,
        time,
        gains[TRACK_HIHAT],
        HIHAT_OPEN_STEPS.has(patternStep),
      );
    const bf = BASS_PATTERN[patternStep];
    if (this._trackActiveAtStep(TRACK_BASS, absoluteStep) && bf > 0)
      triggerBass(ctx, time, bf, gains[TRACK_BASS]);
    const sf = SYNTH_PATTERN[patternStep];
    if (this._trackActiveAtStep(TRACK_SYNTH, absoluteStep) && sf > 0)
      triggerSynth(ctx, time, sf, gains[TRACK_SYNTH]);
    if (
      this._trackActiveAtStep(TRACK_CHORDS, absoluteStep) &&
      CHORD_ROOT_STEPS.includes(patternStep)
    ) {
      const ci = CHORD_ROOT_STEPS.indexOf(patternStep);
      triggerChord(ctx, time, CHORD_SETS[ci], gains[TRACK_CHORDS]);
    }
  }

  private _scheduleLoop(): void {
    if (!this.ctx) return;
    const lookaheadEnd = this.ctx.currentTime + SCHEDULE_AHEAD_TIME;
    while (this.nextStepTime < lookaheadEnd) {
      this._scheduleStep(
        this.currentStep % STEPS,
        this.currentStep,
        this.nextStepTime,
      );
      this.nextStepTime += this._secondsPerStep();
      this.currentStep++;
    }
    this.schedulerTimer = window.setTimeout(
      () => this._scheduleLoop(),
      LOOKAHEAD_MS,
    );
  }
}

export const audioEngine = new AudioEngine();
