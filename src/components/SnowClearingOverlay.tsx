import React, { useEffect, useState } from 'react';
import { Hand, Mic, MicOff, Sparkles } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GARDEN_CONFIG } from '../config';
import { useMicBlowDetector } from '../hooks/useMicBlowDetector';

interface SnowClearingOverlayProps {
  visible: boolean;
  clearedProgress: number;
  chestOpened: boolean;
  onBlowImpulse: (strength: number) => void;
  onOpenChest: () => void;
}

export const SnowClearingOverlay: React.FC<SnowClearingOverlayProps> = ({
  visible,
  clearedProgress,
  chestOpened,
  onBlowImpulse,
  onOpenChest,
}) => {
  const [showSecondLine, setShowSecondLine] = useState(false);

  const isReadyToOpen = clearedProgress >= 0.99;

  const {
    micActive,
    micSupported,
    micError,
    breathLevel,
    startListening,
    stopListening,
  } = useMicBlowDetector({
    onBlowDetected: (strength) => {
      if (!isReadyToOpen && !chestOpened) {
        soundEngine.playSnowScatterSfx(strength);
        onBlowImpulse(strength);
      }
    },
  });

  useEffect(() => {
    if (!visible) {
      setShowSecondLine(false);
      stopListening();
      return;
    }
    const timer = window.setTimeout(() => setShowSecondLine(true), 1200);
    return () => window.clearTimeout(timer);
  }, [visible, stopListening]);

  // Immediately stop mic tracks once chest is uncovered or opened
  useEffect(() => {
    if ((isReadyToOpen || chestOpened) && micActive) {
      stopListening();
    }
  }, [isReadyToOpen, chestOpened, micActive, stopListening]);

  if (!visible || chestOpened) return null;

  const sc = GARDEN_CONFIG.interactions.snowClearing;
  const pct = Math.round(clearedProgress * 100);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-14 sm:top-16 bottom-24 z-20 flex flex-col items-center justify-between px-4 py-4">
      {/* Upper poetic prompt over subtle dark scrim */}
      <div className="pointer-events-auto max-w-md text-center rounded-xl bg-[#0f1b2b]/82 border border-[#f4c878]/25 px-5 py-4 shadow-xl">
        {!isReadyToOpen ? (
          <>
            <p className="font-caveat text-2xl sm:text-3xl text-[#ffe9c4] leading-snug">
              {sc.introLine1}
            </p>
            <p
              className={`mt-1.5 font-caveat text-xl sm:text-2xl text-[#dce4ea] transition-opacity duration-700 ${
                showSecondLine ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {sc.introLine2}
            </p>

            {/* Progress bar showing snow & leaves cleared */}
            <div className="mt-3 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#f4c878] transition-all duration-200"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs font-medium tabular-nums text-[#ffd996]">
                {pct}%
              </span>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <p className="font-caveat text-2xl sm:text-3xl text-[#ffe9c4]">
              {sc.readyLine1}
            </p>
            <p className="text-sm text-[#dce4ea]">{sc.readyLine2}</p>
          </div>
        )}
      </div>

      {/* Lower interactive controls in comfortable mobile thumb zone */}
      <div className="pointer-events-auto w-full max-w-md flex flex-col items-center gap-2.5">
        {!isReadyToOpen ? (
          <div className="w-full rounded-xl bg-[#0f1b2b]/88 border border-white/15 p-3.5 text-center shadow-xl">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {micSupported && (
                <button
                  type="button"
                  onClick={() =>
                    micActive ? stopListening() : void startListening()
                  }
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c878] whitespace-nowrap ${
                    micActive
                      ? 'bg-[#53bfc0]/25 text-[#dce8ed] border border-[#53bfc0]/60'
                      : 'bg-[#f4c878] text-[#0f1b2b] hover:bg-[#ffd996]'
                  }`}
                >
                  {micActive ? (
                    <>
                      <MicOff className="w-4 h-4" aria-hidden="true" />
                      <span>Stop microphone</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      <span>Use microphone to blow snow</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {micActive && (
              <div className="mt-2.5 flex items-center gap-2 px-2">
                <span className="text-[11px] text-[#a8b7c4]">Breath</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#53bfc0] transition-all duration-100"
                    style={{ width: `${Math.round(breathLevel * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <p className="mt-2 text-xs text-[#a8b7c4] leading-relaxed">
              {micError || sc.micExplanation}
            </p>

            <p className="mt-2 flex items-center justify-center gap-1.5 font-caveat text-lg text-[#ffe9c4]">
              <Hand className="w-4 h-4 text-[#f4c878]" aria-hidden="true" />
              <span>{sc.swipeFallbackLabel}</span>
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenChest}
            className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#f4c878] px-7 py-3 text-base font-semibold text-[#0f1b2b] shadow-[0_10px_35px_rgba(244,200,120,0.4)] hover:bg-[#ffd996] active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe9c4]"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Tap to open</span>
          </button>
        )}
      </div>
    </div>
  );
};
