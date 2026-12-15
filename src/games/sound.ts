/**
 * Game sound effects, synthesised with the Web Audio API so no audio files are downloaded.
 * The engine hum follows the vehicle's speed; short one-shot effects cover coins, crashes,
 * digging, the horn and the countdown. Everything is silent until the first user gesture
 * (browsers block audio before that) and while muted.
 */

const MUTE_KEY = 'scp.games.muted';

export type EngineVoice = 'car' | 'bike' | 'tractor' | 'jcb';

const VOICES: Record<EngineVoice, { wave: OscillatorType; base: number; range: number; cutoff: number }> = {
  car: { wave: 'sawtooth', base: 55, range: 140, cutoff: 900 },
  bike: { wave: 'square', base: 80, range: 220, cutoff: 1400 },
  tractor: { wave: 'sawtooth', base: 32, range: 45, cutoff: 500 },
  jcb: { wave: 'sawtooth', base: 38, range: 60, cutoff: 600 },
};

export class GameSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  muted: boolean;

  constructor(private voice: EngineVoice) {
    this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  }

  /** Call from a user gesture (Play button, first key press or touch). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* private mode */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
  }

  startEngine(): void {
    if (!this.ctx || !this.master || this.engineOsc) return;
    const v = VOICES[this.voice];
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = v.cutoff;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0001;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = v.wave;
    this.engineOsc.frequency.value = v.base;
    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = v.base / 2;
    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
    this.engineGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.2);
  }

  /** `level` is 0..1 (share of top speed); `load` adds grunt for digging or heavy loads. */
  updateEngine(level: number, load = 0): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain) return;
    const v = VOICES[this.voice];
    const freq = v.base + v.range * Math.min(1, Math.max(0, level)) + load * 18;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.1 + level * 0.1 + load * 0.05, t, 0.1);
  }

  stopEngine(): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0.0001, t, 0.08);
    this.engineOsc.stop(t + 0.4);
    this.engineSub.stop(t + 0.4);
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.25, slideTo?: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(duration: number, volume: number, cutoff: number): void {
    if (!this.ctx || !this.master) return;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  coin(): void { this.tone(880, 0.08, 'square', 0.12); this.tone(1320, 0.14, 'square', 0.12, undefined, 0.07); }
  bonus(): void { [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.18, undefined, i * 0.07)); }
  crash(): void { this.noise(0.6, 0.9, 1200); this.tone(160, 0.5, 'sawtooth', 0.25, 40); }
  bump(): void { this.noise(0.15, 0.4, 600); }
  dig(): void { this.noise(0.35, 0.5, 350); this.tone(90, 0.3, 'square', 0.12, 60); }
  dump(): void { this.noise(0.5, 0.45, 500); this.tone(220, 0.25, 'triangle', 0.15, 110, 0.1); }
  horn(): void { this.tone(392, 0.35, 'square', 0.15); this.tone(494, 0.35, 'square', 0.1); }
  beep(final = false): void { this.tone(final ? 1046 : 523, final ? 0.4 : 0.18, 'square', 0.15); }
  gameOver(): void { [523, 392, 330, 262].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, undefined, i * 0.16)); }

  dispose(): void {
    this.stopEngine();
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
