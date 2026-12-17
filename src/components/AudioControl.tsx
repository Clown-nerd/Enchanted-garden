import React, { useEffect, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GARDEN_CONFIG } from '../config';

export const AudioControl: React.FC = () => {
  const [state, setState] = useState(() => soundEngine.getState());
  const [showVolume, setShowVolume] = useState(false);

  useEffect(() => {
    void soundEngine.checkTrackAvailability();
    return soundEngine.subscribe(() => {
      setState({ ...soundEngine.getState() });
    });
  }, []);

  const hasMp3 = state.mp3Available === true;

  return (
    <div className="relative flex items-center gap-2 rounded-full bg-[#172B25]/80 backdrop-blur-md border border-[#D9B66F]/40 px-3.5 py-1.5 text-[#F5EBDD] shadow-[0_8px_32px_rgba(23,43,37,0.4)]">
      <button
        type="button"
        onClick={() => void soundEngine.togglePlay()}
        disabled={!hasMp3}
        aria-label={state.isPlaying ? 'Pause piano soundtrack' : 'Play piano soundtrack'}
        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md hover:bg-white/10 disabled:opacity-45 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c878]"
      >
        {state.isPlaying ? (
          <Pause className="w-4 h-4 text-[#ffd996]" aria-hidden="true" />
        ) : (
          <Play className="w-4 h-4 text-[#ffd996]" aria-hidden="true" />
        )}
      </button>

      <div className="hidden sm:flex flex-col pr-1 max-w-[165px]">
        <span className="text-[11px] font-medium text-[#f2f3f2] truncate">
          {GARDEN_CONFIG.soundtrack.title}
        </span>
        <span className="text-[10px] text-[#a8b7c4] truncate">
          {hasMp3
            ? state.isPlaying
              ? 'Playing gently'
              : 'Paused'
            : 'Silent mode · add MP3 in public/audio'}
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          soundEngine.toggleMute();
          setShowVolume((v) => !v);
        }}
        aria-label={state.isMuted ? 'Unmute audio' : 'Mute audio'}
        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c878]"
      >
        {state.isMuted ? (
          <VolumeX className="w-4 h-4 text-[#a8b7c4]" aria-hidden="true" />
        ) : (
          <Volume2 className="w-4 h-4 text-[#f4c878]" aria-hidden="true" />
        )}
      </button>

      {showVolume && (
        <div className="flex items-center pl-1 pr-1.5">
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={state.isMuted ? 0 : state.volume}
            onChange={(e) => soundEngine.setVolume(parseFloat(e.target.value))}
            aria-label="Audio volume"
            className="w-20 accent-[#f4c878] cursor-pointer"
          />
        </div>
      )}
    </div>
  );
};
