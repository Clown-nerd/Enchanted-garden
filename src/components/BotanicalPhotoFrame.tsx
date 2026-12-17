import React, { useRef, useState } from 'react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import type { ChapterConfig } from '../config';

interface BotanicalPhotoFrameProps {
  chapter: ChapterConfig;
  uploadedPhotoUrl?: string;
  onUploadPhoto: (chapterId: string, dataUrl: string) => void;
  onResetPhoto: (chapterId: string) => void;
}

export const BotanicalPhotoFrame: React.FC<BotanicalPhotoFrameProps> = ({
  chapter,
  uploadedPhotoUrl,
  onUploadPhoto,
  onResetPhoto,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [imgError, setImgError] = useState(false);

  const activePhoto = uploadedPhotoUrl || chapter.photoUrl;
  const hasPhoto = Boolean(activePhoto) && !imgError;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImgError(false);
        onUploadPhoto(chapter.id, reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="relative w-full max-w-[270px] sm:max-w-[300px] bg-[#f4ebd9] p-3 pb-4 rounded-sm shadow-[0_18px_45px_rgba(6,13,24,0.65)] border border-[#f4c878]/50 text-[#231b15]">
      {/* Subtle pressed-gold corner flourishes */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#cfa252]/65"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#cfa252]/65"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#cfa252]/65"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#cfa252]/65"
      />

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="sr-only"
        aria-label={`Upload photograph for ${chapter.month}`}
      />

      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-[#162638] border border-[#cfa252]/30">
        {hasPhoto ? (
          <img
            src={activePhoto}
            alt={chapter.photoAlt}
            referrerPolicy="no-referrer"
            decoding="async"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center px-4 text-center bg-gradient-to-br from-[#18283b] via-[#22354c] to-[#132030] text-[#dce4ea]">
            {/* Pressed botanical silhouette SVG */}
            <svg
              viewBox="0 0 64 64"
              className="w-11 h-11 mb-2 text-[#f4c878]/85"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              aria-hidden="true"
            >
              <path d="M32 54V22" strokeLinecap="round" />
              <path
                d="M32 36C25 36 20 31 20 25C26 25 32 30 32 36Z"
                fill="currentColor"
                fillOpacity="0.16"
              />
              <path
                d="M32 42C39 42 44 37 44 31C38 31 32 36 32 42Z"
                fill="currentColor"
                fillOpacity="0.16"
              />
              <circle cx="32" cy="18" r="6" fill="currentColor" fillOpacity="0.22" />
              <circle cx="26" cy="15" r="4.5" />
              <circle cx="38" cy="15" r="4.5" />
              <circle cx="32" cy="11" r="4.5" />
            </svg>
            <p className="font-caveat text-lg leading-tight text-[#ffe9c4]">
              A keepsake frame for {chapter.month.toLowerCase()}
            </p>
            <p className="mt-1 text-[11px] text-[#a8b7c4]">
              Ready for our favourite photograph
            </p>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="font-caveat text-lg leading-none text-[#3d2f24] truncate">
          {chapter.photoCaption}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-[#2d2219] bg-[#e6d6bc] hover:bg-[#dcc6a3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cfa252] whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{hasPhoto ? 'Change' : 'Add photo'}</span>
          </button>

          {uploadedPhotoUrl && (
            <button
              type="button"
              onClick={() => onResetPhoto(chapter.id)}
              title="Clear uploaded photo"
              aria-label="Clear uploaded photo"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded text-[#5c4838] hover:bg-[#e6d6bc] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cfa252]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
