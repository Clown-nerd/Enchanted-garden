import { GARDEN_CONFIG } from '../config';

/**
 * SoundEngine manages:
 * 1. The primary piano soundtrack ("Rewrite the Stars") with automatic autoplay and touch fallback.
 * 2. Sound effects: dry leaves rustling (`dry-leaves-rustling.mp3`) and chest opening (`chest-opening.mp3`)
 *    co-produced with Web Audio procedural richness.
 */
class SoundEngine {
  private audioEl: HTMLAudioElement | null = null;
  private leafAudioEl: HTMLAudioElement | null = null;
  private chestAudioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private mp3Available: boolean | null = null;
  private isPlaying = false;
  private isMuted = false;
  private volume: number = GARDEN_CONFIG.soundtrack.initialVolume;
  private fadeTimer: number | null = null;
  private lastSnowSfxAt = 0;

  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      const handleFirstGesture = () => {
        if (!this.isPlaying && this.mp3Available !== false) {
          void this.startMusicAfterGesture();
        }
        window.removeEventListener('pointerdown', handleFirstGesture);
        window.removeEventListener('keydown', handleFirstGesture);
        window.removeEventListener('touchstart', handleFirstGesture);
      };
      window.addEventListener('pointerdown', handleFirstGesture, { once: true });
      window.addEventListener('keydown', handleFirstGesture, { once: true });
      window.addEventListener('touchstart', handleFirstGesture, { once: true });

      // Attempt automatic autoplay on load
      window.addEventListener('DOMContentLoaded', () => {
        void this.startMusicAfterGesture();
      });
      // Also try immediately if already loaded
      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        void this.startMusicAfterGesture();
      }
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getState() {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      mp3Available: this.mp3Available,
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public async checkTrackAvailability(): Promise<boolean> {
    if (this.mp3Available !== null) return this.mp3Available;
    try {
      const res = await fetch(GARDEN_CONFIG.soundtrack.audioUrl, {
        method: 'HEAD',
      });
      const contentType = res.headers.get('content-type') || '';
      const valid =
        res.ok &&
        (contentType.includes('audio') ||
          contentType.includes('octet-stream') ||
          contentType === '');
      this.mp3Available = valid;
    } catch {
      this.mp3Available = false;
    }
    this.notify();
    return this.mp3Available;
  }

  public async startMusicAfterGesture(): Promise<void> {
    this.ensureContext();
    const available = await this.checkTrackAvailability();
    if (!available) {
      this.isPlaying = false;
      this.notify();
      return;
    }

    if (!this.audioEl) {
      this.audioEl = new Audio(GARDEN_CONFIG.soundtrack.audioUrl);
      this.audioEl.loop = GARDEN_CONFIG.soundtrack.loop;
      this.audioEl.volume = 0;
      this.audioEl.addEventListener('error', () => {
        this.mp3Available = false;
        this.isPlaying = false;
        this.notify();
      });
    }

    if (this.isPlaying) return;

    try {
      await this.audioEl.play();
      this.isPlaying = true;
      this.fadeToTargetVolume(GARDEN_CONFIG.soundtrack.fadeInDurationMs);
      this.notify();
    } catch {
      this.isPlaying = false;
      this.notify();
    }
  }

  private fadeToTargetVolume(durationMs: number) {
    if (!this.audioEl) return;
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
    }
    const target = this.isMuted ? 0 : this.volume;
    const steps = 24;
    const stepTime = Math.max(20, durationMs / steps);
    const startVol = this.audioEl.volume;
    let step = 0;

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      if (!this.audioEl) return;
      const t = Math.min(1, step / steps);
      this.audioEl.volume = startVol + (target - startVol) * t;
      if (t >= 1 && this.fadeTimer !== null) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, stepTime);
  }

  public async togglePlay(): Promise<void> {
    this.ensureContext();
    const available = await this.checkTrackAvailability();
    if (!available) {
      this.notify();
      return;
    }
    if (!this.audioEl) {
      await this.startMusicAfterGesture();
      return;
    }
    if (this.isPlaying) {
      this.audioEl.pause();
      this.isPlaying = false;
    } else {
      try {
        await this.audioEl.play();
        this.isPlaying = true;
        this.audioEl.volume = this.isMuted ? 0 : this.volume;
      } catch {
        this.isPlaying = false;
      }
    }
    this.notify();
  }

  public toggleMute(): void {
    this.isMuted = !this.isMuted;
    if (this.audioEl) {
      this.audioEl.volume = this.isMuted ? 0 : this.volume;
    }
    this.notify();
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.isMuted && this.volume > 0) {
      this.isMuted = false;
    }
    if (this.audioEl) {
      this.audioEl.volume = this.isMuted ? 0 : this.volume;
    }
    this.notify();
  }

  /**
   * Dry leaves rustling MP3 + soft airy whoosh when clearing snow and leaves.
   */
  public playSnowScatterSfx(strength = 0.7): void {
    if (this.isMuted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSnowSfxAt < 220) return;
    this.lastSnowSfxAt = nowMs;

    // Play uploaded dry-leaves-rustling.mp3
    try {
      if (!this.leafAudioEl) {
        this.leafAudioEl = new Audio('/audio/dry-leaves-rustling.mp3');
      }
      const clone = this.leafAudioEl.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(1, 0.45 * strength);
      void clone.play().catch(() => {});
    } catch {
      // Fallback
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.28 + strength * 0.16;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(650 + strength * 350, now);
    airFilter.frequency.exponentialRampToValueAtTime(1400, now + duration);
    airFilter.Q.value = 1.4;

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.001, now);
    airGain.gain.linearRampToValueAtTime(0.06 * strength, now + 0.05);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + duration);
  }

  public playChestUnlockSfx(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(980, now);
    clickOsc.frequency.exponentialRampToValueAtTime(240, now + 0.075);
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.09);

    const clinkTime = now + 0.14;
    const brassOsc1 = ctx.createOscillator();
    const brassOsc2 = ctx.createOscillator();
    const brassGain = ctx.createGain();
    brassOsc1.type = 'sine';
    brassOsc2.type = 'triangle';
    brassOsc1.frequency.setValueAtTime(1420, clinkTime);
    brassOsc2.frequency.setValueAtTime(2130, clinkTime);
    brassGain.gain.setValueAtTime(0.11, clinkTime);
    brassGain.gain.exponentialRampToValueAtTime(0.001, clinkTime + 0.42);
    brassOsc1.connect(brassGain);
    brassOsc2.connect(brassGain);
    brassGain.connect(ctx.destination);
    brassOsc1.start(clinkTime);
    brassOsc2.start(clinkTime);
    brassOsc1.stop(clinkTime + 0.44);
    brassOsc2.stop(clinkTime + 0.44);
  }

  /**
   * Chest opening MP3 (`chest-opening.mp3`) + procedural wooden hinge creak.
   */
  public playHingeCreakSfx(): void {
    if (this.isMuted) return;

    // Play uploaded chest-opening.mp3
    try {
      if (!this.chestAudioEl) {
        this.chestAudioEl = new Audio('/audio/chest-opening.mp3');
      }
      const clone = this.chestAudioEl.cloneNode() as HTMLAudioElement;
      clone.volume = 0.75;
      void clone.play().catch(() => {});
    } catch {
      // Fallback
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + 0.1;
    const duration = 1.65;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, start);
    osc.frequency.linearRampToValueAtTime(152, start + 0.65);
    osc.frequency.linearRampToValueAtTime(104, start + 1.25);
    osc.frequency.linearRampToValueAtTime(132, start + duration);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(64, start);
    subOsc.frequency.linearRampToValueAtTime(79, start + 0.7);
    subOsc.frequency.linearRampToValueAtTime(58, start + duration);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, start);
    lfo.frequency.linearRampToValueAtTime(9, start + duration);
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, start);
    filter.frequency.linearRampToValueAtTime(520, start + 0.8);
    filter.frequency.linearRampToValueAtTime(300, start + duration);
    filter.Q.value = 3.2;

    masterGain.gain.setValueAtTime(0.001, start);
    masterGain.gain.linearRampToValueAtTime(0.12, start + 0.18);
    masterGain.gain.setValueAtTime(0.1, start + 0.9);
    masterGain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc.start(start);
    subOsc.start(start);
    lfo.start(start);
    osc.stop(start + duration + 0.05);
    subOsc.stop(start + duration + 0.05);
    lfo.stop(start + duration + 0.05);
  }

  public playLetterFloatSfx(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + 1.15;
    const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66];
    freqs.forEach((freq, idx) => {
      const t = start + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 2.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 2.25);
    });
  }
}

export const soundEngine = new SoundEngine();
