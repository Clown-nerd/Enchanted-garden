import { useCallback, useEffect, useRef, useState } from 'react';
import { GARDEN_CONFIG } from '../config';

interface UseMicBlowDetectorOptions {
  onBlowDetected: (strength: number) => void;
}

export function useMicBlowDetector({ onBlowDetected }: UseMicBlowDetectorOptions) {
  const [micActive, setMicActive] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [breathLevel, setBreathLevel] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const callbackRef = useRef(onBlowDetected);
  callbackRef.current = onBlowDetected;

  useEffect(() => {
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      setMicSupported(true);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setMicActive(false);
    setBreathLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const startListening = useCallback(async () => {
    if (micActive) return;
    setMicError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;

      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new Ctx();
      ctxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      let ambientBaseline = 0.04;
      let sustainedFrames = 0;
      let lastTriggerAt = 0;

      setMicActive(true);

      const analyze = () => {
        if (!streamRef.current) return;
        analyser.getByteFrequencyData(bins);

        // Breath gusts produce strong low-frequency pressure + broadband air hiss
        let lowBand = 0;
        let midBand = 0;
        let highAir = 0;
        for (let i = 1; i <= 14; i++) lowBand += bins[i];
        for (let i = 15; i <= 45; i++) midBand += bins[i];
        for (let i = 46; i <= 110; i++) highAir += bins[i];

        lowBand /= 14 * 255;
        midBand /= 31 * 255;
        highAir /= 65 * 255;

        const breathEnergy = lowBand * 0.55 + highAir * 0.35 + midBand * 0.1;
        // Slowly adapt ambient noise floor when below trigger
        if (breathEnergy < ambientBaseline * 1.4) {
          ambientBaseline = ambientBaseline * 0.96 + breathEnergy * 0.04;
        }

        const sensitivity = GARDEN_CONFIG.interactions.snowClearing.micSensitivity;
        const threshold = Math.max(0.11, ambientBaseline * 1.85) / sensitivity;

        // Broadband air ratio helps ignore pure tonal speech or brief single-frame taps
        const isAirLike =
          breathEnergy > threshold &&
          lowBand + highAir > midBand * 0.85;

        const visualLvl = Math.min(1, Math.max(0, (breathEnergy - ambientBaseline) * 3.5));
        setBreathLevel(visualLvl);

        if (isAirLike) {
          sustainedFrames += 1;
          const now = performance.now();
          if (sustainedFrames >= 3 && now - lastTriggerAt > 160) {
            lastTriggerAt = now;
            const strength = Math.min(1.6, 0.65 + (breathEnergy - threshold) * 3.2);
            callbackRef.current(strength);
          }
        } else {
          sustainedFrames = Math.max(0, sustainedFrames - 1);
        }

        rafRef.current = requestAnimationFrame(analyze);
      };

      rafRef.current = requestAnimationFrame(analyze);
    } catch {
      setMicError(
        'Microphone access was declined or unavailable. You can gently brush the snow away instead.'
      );
      stopListening();
    }
  }, [micActive, stopListening]);

  return {
    micActive,
    micSupported,
    micError,
    breathLevel,
    startListening,
    stopListening,
  };
}
