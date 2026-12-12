// Tiny synthesized sound engine: every sound is generated with WebAudio, no files.
import type { Theme } from './themes';

type SfxName =
  | 'putt' | 'wall' | 'bumper' | 'ball' | 'splash' | 'lava' | 'sink' | 'lip' | 'teleport'
  | 'boost' | 'click' | 'fanfare' | 'cheer' | 'whoosh' | 'boing' | 'sand' | 'zap' | 'turn' | 'thunder';

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  noise!: AudioBuffer;
  sfxOn = true;
  musicOn = true;
  private musicTimer: number | null = null;
  private musicTheme: Theme | null = null;
  private nextNote = 0;
  private step = 0;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 0.16 : 0;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private recDest: MediaStreamAudioDestinationNode | null = null;

  /** A live stream of everything the game plays (music + effects), for recording replay videos. */
  recordStream(): MediaStream | null {
    if (!this.ctx) return null;
    if (!this.recDest) {
      try {
        this.recDest = this.ctx.createMediaStreamDestination();
        this.master.connect(this.recDest);
      } catch {
        return null;
      }
    }
    return this.recDest.stream;
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.1);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
  }

  suspend() {
    void this.ctx?.suspend();
  }

  resume() {
    void this.ctx?.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number, bus?: GainNode) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseBurst(dur: number, vol: number, filter: BiquadFilterType, freq: number, when = 0, q = 1, sweepTo?: number) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  play(name: SfxName, intensity = 1) {
    if (!this.ctx || !this.sfxOn) return;
    const v = Math.max(0.15, Math.min(1, intensity));
    switch (name) {
      case 'putt':
        this.noiseBurst(0.06, 0.5 * v, 'bandpass', 1800, 0, 2);
        this.tone(420, 0.09, 'sine', 0.4 * v, 0, 160);
        break;
      case 'wall':
        this.tone(900 + Math.random() * 200, 0.05, 'square', 0.12 * v);
        this.noiseBurst(0.04, 0.25 * v, 'highpass', 2500);
        break;
      case 'ball':
        this.tone(1500, 0.06, 'triangle', 0.3 * v, 0, 900);
        break;
      case 'bumper':
      case 'boing':
        this.tone(180, 0.25, 'sine', 0.45 * v, 0, 620);
        this.tone(360, 0.18, 'triangle', 0.15 * v, 0.02, 900);
        break;
      case 'splash':
        this.noiseBurst(0.6, 0.55, 'lowpass', 2400, 0, 0.8, 300);
        this.tone(300, 0.2, 'sine', 0.2, 0, 80);
        break;
      case 'lava':
        this.noiseBurst(0.7, 0.5, 'lowpass', 900, 0, 1, 120);
        this.tone(90, 0.5, 'sawtooth', 0.15, 0, 40);
        break;
      case 'sink': {
        // rattle + plunk
        for (let i = 0; i < 3; i++) this.tone(1100 - i * 150, 0.04, 'square', 0.08, i * 0.05);
        this.tone(220, 0.25, 'sine', 0.5, 0.15, 110);
        break;
      }
      case 'lip':
        this.tone(700, 0.08, 'triangle', 0.2, 0, 400);
        this.tone(500, 0.1, 'triangle', 0.15, 0.08, 300);
        break;
      case 'teleport':
        this.tone(300, 0.35, 'sine', 0.3, 0, 1800);
        this.tone(450, 0.35, 'triangle', 0.12, 0.05, 2400);
        break;
      case 'boost':
        this.tone(200, 0.3, 'sawtooth', 0.12, 0, 900);
        this.noiseBurst(0.25, 0.15, 'bandpass', 1200, 0, 1, 4000);
        break;
      case 'click':
        this.tone(700, 0.04, 'square', 0.12);
        break;
      case 'turn':
        this.tone(660, 0.08, 'triangle', 0.2);
        this.tone(990, 0.12, 'triangle', 0.2, 0.08);
        break;
      case 'sand':
        this.noiseBurst(0.18, 0.18, 'bandpass', 3000, 0, 0.5);
        break;
      case 'zap':
        this.tone(1200, 0.4, 'sawtooth', 0.15, 0, 60);
        break;
      case 'thunder':
        this.noiseBurst(0.25, 0.5, 'lowpass', 1800, 0, 0.7, 400);
        this.noiseBurst(1.8, 0.45, 'lowpass', 500, 0.1, 0.9, 60);
        this.tone(55, 1.4, 'sine', 0.25, 0.08, 35);
        break;
      case 'whoosh':
        this.noiseBurst(0.4, 0.3, 'bandpass', 400, 0, 1.5, 3000);
        break;
      case 'fanfare': {
        const notes = [523, 659, 784, 1047];
        notes.forEach((f, i) => this.tone(f, 0.22, 'square', 0.12, i * 0.09));
        this.tone(1047, 0.6, 'triangle', 0.2, notes.length * 0.09);
        this.tone(1319, 0.6, 'triangle', 0.12, notes.length * 0.09);
        break;
      }
      case 'cheer': {
        const notes = [392, 523, 659, 784, 659, 784, 1047];
        notes.forEach((f, i) => this.tone(f, 0.18, 'square', 0.1, i * 0.11));
        this.noiseBurst(1.2, 0.12, 'bandpass', 2000, 0.3, 0.6);
        break;
      }
    }
  }

  /** A plucky piano-ish note, `semi` semitones above middle C. */
  note(semi: number, intensity = 1) {
    if (!this.ctx || !this.sfxOn) return;
    const f = 261.63 * Math.pow(2, semi / 12);
    const v = Math.max(0.3, Math.min(1, intensity));
    this.tone(f, 0.9, 'triangle', 0.32 * v);
    this.tone(f * 2, 0.5, 'sine', 0.12 * v);
    this.tone(f * 3, 0.25, 'sine', 0.05 * v);
  }

  // ------------------------------------------------------------ music

  startMusic(theme: Theme) {
    this.musicTheme = theme;
    if (!this.ctx) return;
    if (this.musicTimer === null) {
      this.nextNote = this.ctx.currentTime + 0.1;
      this.step = 0;
      this.musicTimer = window.setInterval(() => this.schedule(), 50);
    }
  }

  stopMusic() {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private schedule() {
    const c = this.ctx;
    const th = this.musicTheme;
    if (!c || !th) return;
    const { root, scale, bpm, wave } = th.music;
    const sixteenth = 60 / bpm / 4;
    const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
    // four-bar progression I - vi - IV - V
    const prog = [0, -3, 5, 7];
    while (this.nextNote < c.currentTime + 0.25) {
      const s = this.step % 64;
      const bar = Math.floor(s / 16);
      const chordRoot = root + prog[bar];
      const when = this.nextNote - c.currentTime;
      if (s % 4 === 0) this.tone(midi(chordRoot - 24), sixteenth * 3.2, 'triangle', 0.5, when, undefined, this.musicBus);
      if (s % 8 === 4) this.hat(when);
      // bouncy arpeggio
      const pattern = [0, 2, 4, 2, 5, 4, 2, 1];
      if (s % 2 === 0) {
        const deg = pattern[(s / 2) % pattern.length] % scale.length;
        const n = chordRoot + scale[deg];
        this.tone(midi(n), sixteenth * 1.6, wave, wave === 'square' || wave === 'sawtooth' ? 0.09 : 0.18, when, undefined, this.musicBus);
      }
      this.nextNote += sixteenth;
      this.step++;
    }
  }

  private hat(when: number) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.08);
  }
}

export const audio = new AudioEngine();

export function haptic(ms: number | number[]) {
  const bridge = (window as unknown as { AndroidBridge?: { vibrate: (ms: number) => void } }).AndroidBridge;
  try {
    if (bridge) bridge.vibrate(Array.isArray(ms) ? ms[0] : ms);
    else navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}
