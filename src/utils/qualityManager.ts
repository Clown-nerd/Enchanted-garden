import * as THREE from 'three';

export type QualityMode = 'auto' | 'high' | 'balanced' | 'lite';

export interface QualityProfile {
  name: 'high' | 'balanced' | 'lite';
  maxPixelRatio: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  particleMultiplier: number;
  postProcessing: boolean;
}

const PROFILES: Record<'high' | 'balanced' | 'lite', QualityProfile> = {
  high: {
    name: 'high',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    particleMultiplier: 1.0,
    postProcessing: true,
  },
  balanced: {
    name: 'balanced',
    maxPixelRatio: 1.0,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    particleMultiplier: 0.65,
    postProcessing: true,
  },
  lite: {
    name: 'lite',
    maxPixelRatio: 0.75,
    shadowMapSize: 512,
    shadowsEnabled: false,
    particleMultiplier: 0.32,
    postProcessing: false,
  },
};

export class QualityManager {
  private mode: QualityMode = 'auto';
  private activeProfile: QualityProfile = PROFILES.balanced;
  private fpsWindow: number[] = [];
  private lastEvaluationTime = 0;
  private downgradeCooldown = 0;
  private upgradeCooldown = 0;
  private manualOverride = false;

  constructor() {
    this.detectInitialProfile();
  }

  private detectInitialProfile() {
    try {
      const nav = navigator as any;
      const memory = nav.deviceMemory ?? 4; // GB
      const cores = navigator.hardwareConcurrency ?? 4;
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      if (!isMobile && memory >= 8 && cores >= 6) {
        this.activeProfile = PROFILES.high;
      } else if (isMobile && memory <= 4) {
        this.activeProfile = PROFILES.balanced;
      } else {
        this.activeProfile = PROFILES.balanced;
      }
    } catch {
      this.activeProfile = PROFILES.balanced;
    }
  }

  public setMode(mode: QualityMode) {
    this.mode = mode;
    this.manualOverride = mode !== 'auto';
    if (mode === 'high') this.activeProfile = PROFILES.high;
    else if (mode === 'balanced') this.activeProfile = PROFILES.balanced;
    else if (mode === 'lite') this.activeProfile = PROFILES.lite;
    else {
      this.manualOverride = false;
      this.detectInitialProfile();
    }
  }

  public getMode(): QualityMode {
    return this.mode;
  }

  public getProfile(): QualityProfile {
    return this.activeProfile;
  }

  public updatePerformance(fps: number, elapsed: number) {
    if (this.manualOverride || this.mode !== 'auto') return;

    this.fpsWindow.push(fps);
    if (this.fpsWindow.length > 40) {
      this.fpsWindow.shift();
    }

    if (elapsed - this.lastEvaluationTime < 6.0) return;
    this.lastEvaluationTime = elapsed;

    if (this.fpsWindow.length < 20) return;

    const avgFps =
      this.fpsWindow.reduce((a, b) => a + b, 0) / this.fpsWindow.length;

    if (this.downgradeCooldown > 0) {
      this.downgradeCooldown -= 6.0;
    }
    if (this.upgradeCooldown > 0) {
      this.upgradeCooldown -= 6.0;
    }

    // Adaptive degradation check (rolling window below 28 FPS)
    if (avgFps < 28 && this.downgradeCooldown <= 0) {
      if (this.activeProfile.name === 'high') {
        this.activeProfile = PROFILES.balanced;
        this.downgradeCooldown = 30; // 30s cooldown
        this.fpsWindow = [];
      } else if (this.activeProfile.name === 'balanced') {
        this.activeProfile = PROFILES.lite;
        this.downgradeCooldown = 45;
        this.fpsWindow = [];
      }
    }
    // Adaptive upgrade check (stable rolling window above 52 FPS)
    else if (avgFps > 52 && this.upgradeCooldown <= 0) {
      if (this.activeProfile.name === 'lite') {
        this.activeProfile = PROFILES.balanced;
        this.upgradeCooldown = 60;
        this.fpsWindow = [];
      } else if (this.activeProfile.name === 'balanced') {
        this.activeProfile = PROFILES.high;
        this.upgradeCooldown = 90;
        this.fpsWindow = [];
      }
    }
  }
}

export const qualityManager = new QualityManager();
