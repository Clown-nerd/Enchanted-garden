import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { GARDEN_CONFIG } from '../config';

interface AnniversaryLetterModalProps {
  visible: boolean;
  onContinueFinale: () => void;
}

export const AnniversaryLetterModal: React.FC<AnniversaryLetterModalProps> = ({
  visible,
  onContinueFinale,
}) => {
  const paragraphs = GARDEN_CONFIG.anniversaryLetter.paragraphs;
  const totalLines = paragraphs.length + 2; // salutation + paragraphs + closing
  const [revealedCount, setRevealedCount] = useState(1);

  useEffect(() => {
    if (!visible) {
      setRevealedCount(1);
      return;
    }

    const timer = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= totalLines) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 650);

    return () => window.clearInterval(timer);
  }, [visible, totalLines]);

  if (!visible) return null;

  const isFullyRevealed = revealedCount >= totalLines;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#09111d]/62 px-4 py-6 sm:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Anniversary Letter from Nick"
    >
      <div className="ivory-parchment relative my-auto w-full max-w-xl rounded-md px-6 py-8 sm:px-10 sm:py-11 text-[#2c2118]">
        {/* Delicate gold inner border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[3px] border border-[#cfa252]/40"
        />

        <div className="relative space-y-4">
          <p
            className={`font-caveat text-3xl text-[#7a313e] transition-all duration-700 ${
              revealedCount >= 1
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-2'
            }`}
          >
            {GARDEN_CONFIG.anniversaryLetter.salutation}
          </p>

          <div className="space-y-3.5 text-[15px] sm:text-base leading-[1.7] text-[#33271d]">
            {paragraphs.map((p, idx) => {
              const shown = revealedCount >= idx + 2;
              return (
                <p
                  key={idx}
                  className={`font-fraunces transition-all duration-700 ${
                    shown
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-2'
                  }`}
                >
                  {p}
                </p>
              );
            })}
          </div>

          <div
            className={`pt-3 transition-all duration-700 ${
              isFullyRevealed
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-2'
            }`}
          >
            <p className="font-caveat text-2xl sm:text-3xl text-[#8d3344]">
              {GARDEN_CONFIG.anniversaryLetter.closing}
            </p>
            <p className="mt-1 font-caveat text-2xl text-[#5a4231]">
              {GARDEN_CONFIG.anniversaryLetter.signature}
            </p>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#cfa252]/30">
            {!isFullyRevealed ? (
              <button
                type="button"
                onClick={() => setRevealedCount(totalLines)}
                className="min-h-[44px] px-3 py-2 text-sm font-medium text-[#6e523a] hover:text-[#2c2118] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#cfa252]"
              >
                Reveal full letter
              </button>
            ) : (
              <span className="font-caveat text-lg text-[#6e523a]">
                17 July – 17 December
              </span>
            )}

            <button
              type="button"
              onClick={onContinueFinale}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2c2118] px-5 py-2.5 text-sm font-medium text-[#faf3e3] hover:bg-[#3f2f23] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cfa252] whitespace-nowrap"
            >
              <span>Step into Christmas</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
