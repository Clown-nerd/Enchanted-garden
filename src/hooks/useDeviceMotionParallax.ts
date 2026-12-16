import { useCallback, useEffect, useRef, useState } from 'react';
import { GARDEN_CONFIG } from '../config';

export function useDeviceMotionParallax(reducedMotion: boolean) {
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionSupported, setMotionSupported] = useState(false);
  const [motionError, setMotionError] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const baseGammaBeta = useRef<{ gamma: number; beta: number } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      setMotionSupported(true);
    }
  }, []);

  useEffect(() => {
    if (!motionEnabled || reducedMotion) {
      setTilt({ x: 0, y: 0 });
      baseGammaBeta.current = null;
      return;
    }

    const sens = GARDEN_CONFIG.interactions.deviceMotionSensitivity;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      if (!baseGammaBeta.current) {
        baseGammaBeta.current = { gamma: e.gamma, beta: e.beta };
      }
      const dGamma = e.gamma - baseGammaBeta.current.gamma;
      const dBeta = e.beta - baseGammaBeta.current.beta;

      const nx = Math.max(-1, Math.min(1, dGamma / 26)) * sens;
      const ny = Math.max(-1, Math.min(1, dBeta / 26)) * sens;
      setTilt({ x: nx, y: ny });
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [motionEnabled, reducedMotion]);

  const toggleMotion = useCallback(async () => {
    if (motionEnabled) {
      setMotionEnabled(false);
      setMotionError(null);
      return;
    }

    try {
      const DOE = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (DOE && typeof DOE.requestPermission === 'function') {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          setMotionError('Motion permission was not granted. Using touch & scroll.');
          return;
        }
      }
      setMotionError(null);
      setMotionEnabled(true);
    } catch {
      setMotionError('Device tilt is unavailable on this browser.');
    }
  }, [motionEnabled]);

  return {
    motionEnabled,
    motionSupported,
    motionError,
    tilt,
    toggleMotion,
  };
}
