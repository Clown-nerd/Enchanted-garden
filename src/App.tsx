import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  MailOpen,
  Sparkles,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { AnniversaryLetterModal } from './components/AnniversaryLetterModal';
import { AudioControl } from './components/AudioControl';
import { BotanicalPhotoFrame } from './components/BotanicalPhotoFrame';
import { SnowClearingOverlay } from './components/SnowClearingOverlay';
import { GARDEN_CONFIG } from './config';
import { useDeviceMotionParallax } from './hooks/useDeviceMotionParallax';
import { GardenCanvas } from './three/GardenCanvas';
import { type QualityMode } from './utils/qualityManager';

const PHOTO_STORAGE_KEY = 'kylah_garden_uploaded_photos_v1';

const JOURNEY_STOPS = [
  { id: 'arch', label: 'Arch', progress: 0.0 },
  { id: 'july', label: 'Jul', progress: 0.19 },
  { id: 'august', label: 'Aug', progress: 0.29 },
  { id: 'september', label: 'Sep', progress: 0.4 },
  { id: 'october', label: 'Oct', progress: 0.51 },
  { id: 'november', label: 'Nov', progress: 0.62 },
  { id: 'december', label: 'Dec', progress: 0.73 },
  { id: 'bouquet', label: 'Bouquet', progress: 0.83 },
  { id: 'chest', label: 'Chest', progress: 0.92 },
  { id: 'finale', label: 'Christmas', progress: 1.0 },
] as const;

export default function App() {
  const [entered, setEntered] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [qualityMode, setQualityMode] = useState<QualityMode>('auto');

  // Fetch the small chapter photos in the background so they are ready before
  // the scroll-driven chapter frame is mounted.
  useEffect(() => {
    GARDEN_CONFIG.chapters.forEach(({ photoUrl }) => {
      if (!photoUrl) return;
      const image = new Image();
      image.decoding = 'async';
      image.fetchPriority = 'low';
      image.src = photoUrl;
    });
  }, []);

  // Uploaded chapter photos stored cleanly in browser localStorage
  const [uploadedPhotos, setUploadedPhotos] = useState<Record<string, string>>(
    () => {
      try {
        const raw = localStorage.getItem(PHOTO_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, string>) : {};
      } catch {
        return {};
      }
    }
  );

  // Treasure chest & letter sequence state
  const [chestClearedProgress, setChestClearedProgress] = useState(0);
  const [blowImpulse, setBlowImpulse] = useState({ seq: 0, strength: 0 });
  const [chestOpened, setChestOpened] = useState(false);
  const [letterModalOpen, setLetterModalOpen] = useState(false);

  // Respect system prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const {
    motionEnabled,
    motionSupported,
    motionError,
    tilt,
    toggleMotion,
  } = useDeviceMotionParallax(reducedMotion);

  // Listen to vertical scroll to drive continuous 3D camera + blooming
  useEffect(() => {
    const onScroll = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      setScrollProgress(p);
      if (p > 0.03 && !entered) {
        setEntered(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [entered]);

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) return;
      window.scrollTo({
        top: targetProgress * maxScroll,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion]
  );

  const handleEnterGarden = async () => {
    setEntered(true);
    await soundEngine.startMusicAfterGesture();
    scrollToProgress(0.105);
  };

  const handleUploadPhoto = useCallback((chapterId: string, dataUrl: string) => {
    setUploadedPhotos((prev) => {
      const next = { ...prev, [chapterId]: dataUrl };
      try {
        localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors gracefully
      }
      return next;
    });
  }, []);

  const handleResetPhoto = useCallback((chapterId: string) => {
    setUploadedPhotos((prev) => {
      const next = { ...prev };
      delete next[chapterId];
      try {
        localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const handleChestProgress = useCallback((pct: number) => {
    setChestClearedProgress((prev) => {
      const next = Math.max(prev, pct);
      if (next > prev) {
        soundEngine.playSnowScatterSfx(0.75);
      }
      return next;
    });
  }, []);

  const handleBlowImpulse = useCallback((strength: number) => {
    setBlowImpulse((prev) => ({ seq: prev.seq + 1, strength }));
  }, []);

  const handleOpenChest = useCallback(() => {
    if (chestOpened) return;
    setChestOpened(true);
    soundEngine.playChestUnlockSfx();
    soundEngine.playHingeCreakSfx();
    soundEngine.playLetterFloatSfx();

    // Let Kylah watch the lock click, hinge groan open, golden glow spill & 3D letter float out
    window.setTimeout(() => {
      setLetterModalOpen(true);
    }, 2800);
  }, [chestOpened]);

  const handleContinueFinale = useCallback(() => {
    setLetterModalOpen(false);
    scrollToProgress(1.0);
  }, [scrollToProgress]);

  // Determine which scene / chapter is currently in focus
  const activeChapterIndex = useMemo(() => {
    return GARDEN_CONFIG.chapters.findIndex((ch) => {
      const [start, end] = ch.bloomScrollWindow;
      return scrollProgress >= start && scrollProgress < end;
    });
  }, [scrollProgress]);

  const activeChapter =
    activeChapterIndex >= 0
      ? GARDEN_CONFIG.chapters[activeChapterIndex]
      : null;

  const isIntro = scrollProgress < 0.075;
  const isGardenEntry = scrollProgress >= 0.075 && scrollProgress < 0.14;
  const isBouquet = scrollProgress >= 0.78 && scrollProgress < 0.875;
  const isChestScene = scrollProgress >= 0.875 && scrollProgress < 0.965;
  const isFinale = scrollProgress >= 0.965;

  return (
    <div className="relative min-h-[1100vh] bg-[#0f1b2b] text-[#f2f3f2]">
      {/* Full-bleed 3D WebGL Winter Garden or Graceful Visual Fallback */}
      {!webglUnsupported ? (
        <GardenCanvas
          scrollProgress={scrollProgress}
          entered={entered}
          motionTilt={tilt}
          reducedMotion={reducedMotion}
          clearingActive={isChestScene}
          chestReadyToOpen={chestClearedProgress >= 0.99}
          chestOpenRequested={chestOpened}
          externalBlowImpulse={blowImpulse}
          qualityMode={qualityMode}
          onChestProgress={handleChestProgress}
          onChestTapped={handleOpenChest}
          onWebGLUnsupported={() => setWebglUnsupported(true)}
        />
      ) : (
        <div
          className="fixed inset-0 bg-gradient-to-b from-[#18283b] via-[#293e54] to-[#0f1b2b] flex items-center justify-center p-6 text-center"
          aria-label="Winter Garden Fallback Backdrop"
        >
          <div className="max-w-md space-y-2">
            <p className="font-fraunces text-2xl text-[#ffe9c4]">
              {GARDEN_CONFIG.general.experienceTitle}
            </p>
            <p className="text-sm text-[#dce4ea]">
              3D graphics are unavailable on this browser, so you are viewing the
              story edition of our winter garden.
            </p>
          </div>
        </div>
      )}

      {/* Subtle atmospheric vignette & film grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] garden-vignette"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[3] film-grain opacity-40"
      />

      {/* ================================================================= */}
      {/* SCENE 1: OPENING SNOWY ROSE ARCHWAY                               */}
      {/* ================================================================= */}
      <section
        aria-label="Entering the Garden"
        className={`fixed inset-0 z-10 flex flex-col items-center justify-between px-5 pt-12 pb-28 sm:pt-16 sm:pb-32 transition-opacity duration-700 ${
          isIntro
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="mt-4 sm:mt-8 text-center max-w-xl">
          <p className="text-xs tracking-[0.22em] uppercase text-[#ffe9c4]/85 mb-3">
            17 July · 17 December
          </p>
          <h1
            className="font-fraunces text-4xl sm:text-6xl font-medium tracking-tight text-[#f2f3f2] drop-shadow-[0_4px_24px_rgba(10,18,30,0.85)]"
            style={{ textWrap: 'balance' }}
          >
            {GARDEN_CONFIG.general.introHeadingWords.map((word, i) => (
              <span
                key={word}
                className="inline-block mr-2.5 animate-fade-word"
                style={{ animationDelay: `${0.25 + i * 0.35}s` }}
              >
                {word}
              </span>
            ))}
          </h1>
          <p
            className="mt-2 font-caveat text-3xl sm:text-4xl text-[#ffd996] drop-shadow-[0_2px_16px_rgba(10,18,30,0.8)] animate-fade-word"
            style={{ animationDelay: '1.35s' }}
          >
            {GARDEN_CONFIG.general.introSubtitle}
          </p>
        </div>

        <div className="flex flex-col items-center gap-3 text-center">
          <button
            type="button"
            onClick={() => void handleEnterGarden()}
            className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#f4c878] px-7 py-3 text-base font-medium text-[#0f1b2b] shadow-[0_10px_32px_rgba(244,200,120,0.42)] hover:bg-[#ffd996] active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe9c4] whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{GARDEN_CONFIG.general.introButtonLabel}</span>
          </button>

          <p className="font-caveat text-xl text-[#dce4ea]/90 drop-shadow-[0_2px_8px_rgba(10,18,30,0.85)]">
            {GARDEN_CONFIG.general.introScrollHint}
          </p>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 2: DISCOVERING THE GRAND WINTER GARDEN                      */}
      {/* ================================================================= */}
      <section
        aria-label="The Grand Winter Garden"
        className={`fixed inset-x-0 top-14 sm:top-20 z-10 flex justify-center px-5 transition-all duration-700 ${
          isGardenEntry
            ? 'opacity-100 translate-y-0 pointer-events-none'
            : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <div className="max-w-lg text-center rounded-xl bg-[#0f1b2b]/72 px-6 py-4 border border-[#f4c878]/20 shadow-lg">
          <h2 className="font-fraunces text-2xl sm:text-3xl text-[#ffe9c4]">
            {GARDEN_CONFIG.general.worldName}
          </h2>
          <p className="mt-1.5 font-caveat text-xl sm:text-2xl text-[#dce4ea]">
            Six flowers blooming in the snow, one for every month of us.
          </p>
        </div>
      </section>

      {/* ================================================================= */}
      {/* CHAPTERS 1–6: MONTHLY 3D FLOWER STORIES                           */}
      {/* ================================================================= */}
      {activeChapter && (
        <section
          key={activeChapter.id}
          aria-label={`Chapter: ${activeChapter.month}`}
          className="fixed inset-x-0 bottom-20 sm:bottom-24 top-8 sm:top-12 z-10 pointer-events-none flex items-end lg:items-center justify-center px-4 sm:px-8"
        >
          <div
            className={`w-full max-w-6xl flex flex-col lg:flex-row items-center gap-6 ${
              activeChapter.gardenPosition[0] < 0
                ? 'lg:justify-end'
                : 'lg:justify-start'
            }`}
          >
            {/* Story & Photo Card positioned opposite the 3D flower on desktop, lower half on mobile */}
            <article className="pointer-events-auto w-full max-w-xl rounded-2xl bg-[#0f1b2b]/84 border border-[#f4c878]/22 p-5 sm:p-7 shadow-[0_24px_60px_rgba(6,12,22,0.72)] max-h-[54vh] lg:max-h-[72vh] overflow-y-auto">
              {/* Unboxed editorial metadata */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#ffd996]">
                <span>{activeChapter.date}</span>
                <span aria-hidden="true">·</span>
                <span>{activeChapter.month}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#f5cfd2]">{activeChapter.flowerName}</span>
              </div>

              <h2
                className="mt-2 font-fraunces text-2xl sm:text-3xl font-medium text-[#f2f3f2]"
                style={{ textWrap: 'balance' }}
              >
                {activeChapter.title}
              </h2>

              <div className="mt-4 flex flex-col sm:flex-row gap-5 items-start">
                <div className="flex-1 space-y-2.5 font-caveat text-[21px] sm:text-[22px] leading-[1.35] text-[#dce4ea]">
                  {activeChapter.message.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>

                <div className="w-full sm:w-auto shrink-0 flex justify-center">
                  <BotanicalPhotoFrame
                    chapter={activeChapter}
                    uploadedPhotoUrl={uploadedPhotos[activeChapter.id]}
                    onUploadPhoto={handleUploadPhoto}
                    onResetPhoto={handleResetPhoto}
                  />
                </div>
              </div>
            </article>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* SCENE 8: THE SIX FLOWERS BECOME A BOUQUET                         */}
      {/* ================================================================= */}
      <section
        aria-label="The Bouquet"
        className={`fixed inset-x-0 top-12 sm:top-16 z-10 flex justify-center px-4 transition-all duration-700 ${
          isBouquet
            ? 'opacity-100 translate-y-0 pointer-events-none'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <div className="max-w-lg text-center rounded-xl bg-[#0f1b2b]/78 border border-[#f4c878]/25 px-6 py-4 shadow-xl">
          <h2 className="font-fraunces text-2xl sm:text-3xl text-[#ffe9c4]">
            {GARDEN_CONFIG.bouquet.heading}
          </h2>
          <p className="mt-1 font-caveat text-xl sm:text-2xl text-[#dce4ea]">
            {GARDEN_CONFIG.bouquet.subtext}
          </p>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 9 & 10: TREASURE CHEST & MIC / SWIPE SNOW CLEARING          */}
      {/* ================================================================= */}
      <SnowClearingOverlay
        visible={isChestScene}
        clearedProgress={chestClearedProgress}
        chestOpened={chestOpened}
        onBlowImpulse={handleBlowImpulse}
        onOpenChest={handleOpenChest}
      />

      {/* ================================================================= */}
      {/* SCENE 11: ANNIVERSARY LETTER ON AGED IVORY PARCHMENT              */}
      {/* ================================================================= */}
      <AnniversaryLetterModal
        visible={letterModalOpen}
        onContinueFinale={handleContinueFinale}
      />

      {/* ================================================================= */}
      {/* SCENE 12: CHRISTMAS FINALE                                        */}
      {/* ================================================================= */}
      <section
        aria-label="Christmas Finale"
        className={`fixed inset-0 z-10 flex flex-col items-center justify-between px-5 pt-12 pb-24 sm:pb-28 transition-opacity duration-1000 ${
          isFinale && !letterModalOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="mt-4 sm:mt-8 text-center max-w-2xl rounded-2xl bg-[#0f1b2b]/68 border border-[#f4c878]/25 px-6 py-6 shadow-2xl">
          <h2
            className="font-fraunces text-4xl sm:text-6xl font-medium text-[#ffe9c4] drop-shadow-[0_0_28px_rgba(244,200,120,0.45)]"
            style={{ textWrap: 'balance' }}
          >
            {GARDEN_CONFIG.finale.title}
          </h2>
          <p className="mt-3 font-caveat text-2xl sm:text-3xl text-[#f2f3f2]">
            {GARDEN_CONFIG.finale.subtitle}
          </p>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => setLetterModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#f4c878]/18 border border-[#f4c878]/45 px-5 py-2 text-sm font-medium text-[#ffe9c4] hover:bg-[#f4c878]/28 transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c878]"
            >
              <MailOpen className="w-4 h-4" aria-hidden="true" />
              <span>Re-read the anniversary letter</span>
            </button>
          </div>
        </div>

        <footer className="text-center">
          <p className="font-caveat text-2xl text-[#ffd996]/90 drop-shadow-[0_2px_10px_rgba(7,14,24,0.9)]">
            {GARDEN_CONFIG.finale.footer}
          </p>
        </footer>
      </section>

      {/* ================================================================= */}
      {/* COMPACT COLLAPSIBLE BOTTOM CONTROL DOCK (<= 15% MOBILE HEIGHT)    */}
      {/* ================================================================= */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[95vw] max-w-[940px] pointer-events-none">
        <button
          type="button"
          onClick={() => setHudCollapsed((c) => !c)}
          aria-expanded={!hudCollapsed}
          aria-label={hudCollapsed ? 'Show garden controls' : 'Hide garden controls'}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#172B25]/75 backdrop-blur-md border border-[#D9B66F]/30 px-4 py-1 text-[11px] font-medium text-[#F5EBDD] hover:text-[#FFF9EF] hover:bg-[#172B25]/90 shadow-[0_8px_32px_rgba(23,43,37,0.5)] transition-all focus-visible:outline-2 focus-visible:outline-[#D9B66F]"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide</span>
            </>
          )}
        </button>

        {!hudCollapsed && (
          <nav
            aria-label="Garden chapter navigation and controls"
            className="pointer-events-auto w-full rounded-full bg-[#172B25]/85 backdrop-blur-xl border border-[#D9B66F]/40 px-4 py-2.5 shadow-[0_16px_48px_rgba(15,28,24,0.65)] flex items-center justify-between gap-3"
          >
            {/* Subtle horizontal scrollable chapter waypoint rail */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {JOURNEY_STOPS.map((stop, idx) => {
                const nextP =
                  idx < JOURNEY_STOPS.length - 1
                    ? JOURNEY_STOPS[idx + 1].progress
                    : 1.01;
                const isActive =
                  scrollProgress >= stop.progress - 0.03 &&
                  scrollProgress < nextP - 0.03;

                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => scrollToProgress(stop.progress)}
                    className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-[#D9B66F] ${
                      isActive
                        ? 'bg-[#D9B66F] text-[#172B25] font-semibold shadow-[0_4px_16px_rgba(217,182,111,0.45)]'
                        : 'text-[#F5EBDD]/90 hover:bg-white/10 hover:text-[#FFF9EF]'
                    }`}
                  >
                    {stop.label}
                  </button>
                );
              })}
            </div>

            {/* Motion sensor opt-in + Quality Selector + Audio Control */}
            <div className="flex items-center gap-2 shrink-0">
              {motionSupported && (
                <button
                  type="button"
                  onClick={() => void toggleMotion()}
                  title={GARDEN_CONFIG.interactions.motionPromptDescription}
                  aria-pressed={motionEnabled}
                  aria-label={GARDEN_CONFIG.interactions.motionPromptTitle}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-all focus-visible:outline-2 focus-visible:outline-[#D9B66F] whitespace-nowrap ${
                    motionEnabled
                      ? 'bg-[#53BCAD]/25 border-[#53BCAD]/60 text-[#FFF9EF]'
                      : 'bg-white/5 border-white/15 text-[#F5EBDD] hover:bg-white/10'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">
                    {motionEnabled ? 'Tilt on' : 'Tilt'}
                  </span>
                </button>
              )}

              <select
                value={qualityMode}
                onChange={(e) => setQualityMode(e.target.value as QualityMode)}
                aria-label="Quality Mode"
                className="bg-[#172B25] border border-[#D9B66F]/40 rounded-full px-3 py-1.5 text-xs text-[#FFF9EF] focus:outline-none focus:ring-1 focus:ring-[#D9B66F] cursor-pointer shadow-inner"
              >
                <option value="auto">Auto</option>
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="lite">Lite</option>
              </select>

              <AudioControl />
            </div>
          </nav>
        )}

        {motionError && !hudCollapsed && (
          <p className="mt-1 text-[11px] text-[#dda5a3] bg-[#172B25]/90 px-3 py-0.5 rounded-full border border-[#dda5a3]/30">
            {motionError}
          </p>
        )}
      </div>
    </div>
  );
}
