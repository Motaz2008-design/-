import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { CustomCosmeticItem, Language } from '../types';

interface CustomProfileEntranceProps {
  entrance: CustomCosmeticItem | null;
  displayName: string;
  avatarUrl?: string;
  lang: Language;
  onDone: () => void;
}

export const CustomProfileEntrance: React.FC<CustomProfileEntranceProps> = ({
  entrance,
  displayName,
  avatarUrl,
  lang,
  onDone,
}) => {
  const isAr = lang === 'ar';
  const [remaining, setRemaining] = useState(5);

  useEffect(() => {
    if (!entrance) return;
    setRemaining(5);
    const start = Date.now();
    const tick = window.setInterval(() => {
      const left = Math.max(0, 5 - Math.floor((Date.now() - start) / 1000));
      setRemaining(left);
    }, 250);
    const doneTimer = window.setTimeout(() => {
      onDone();
    }, 5000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(doneTimer);
    };
  }, [entrance, onDone]);

  if (!entrance) return null;

  const isVideo = Boolean(
    entrance.mediaUrl && /\.(mp4|webm|mov)(\?.*)?$/i.test(entrance.mediaUrl) && /^https:\/\//i.test(entrance.mediaUrl),
  );

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onDone}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-3xl overflow-hidden border-2 p-6 text-center shadow-2xl animate-gift-fly"
        style={{
          borderColor: entrance.borderColor || '#FDE68A',
          boxShadow: `0 0 60px ${entrance.glowColor || '#D4AF37'}88`,
          background: 'linear-gradient(160deg, rgba(24,14,34,0.96), rgba(8,6,10,0.98))',
        }}
      >
        <div className="absolute top-3 inset-x-3 flex items-center justify-between z-20">
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black bg-black/55"
            style={{ borderColor: entrance.borderColor, color: entrance.borderColor }}
          >
            <Sparkles className="h-3 w-3" />
            {entrance.name}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/70 px-3 py-1 text-[11px] font-black text-white hover:bg-white/20 transition"
          >
            <span>{isAr ? `تخطي (${remaining})` : `Skip (${remaining})`}</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative mt-6 mb-3 mx-auto flex h-44 w-44 items-center justify-center">
          {entrance.mediaUrl ? (
            isVideo ? (
              <video
                src={entrance.mediaUrl}
                autoPlay
                playsInline
                muted
                loop
                className="h-full w-full object-contain mix-blend-screen pointer-events-none"
              />
            ) : (
              <img
                src={entrance.mediaUrl}
                alt={entrance.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain rounded-2xl pointer-events-none"
              />
            )
          ) : (
            <div
              className="h-32 w-32 rounded-full border-4 flex items-center justify-center animate-pulse"
              style={{
                borderColor: entrance.borderColor,
                boxShadow: `0 0 40px ${entrance.glowColor}`,
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <Sparkles className="h-12 w-12" style={{ color: entrance.borderColor }} />
              )}
            </div>
          )}
        </div>

        <p className="text-lg font-black text-white truncate">{displayName}</p>
        <p className="mt-0.5 text-[11px] font-mono font-bold" style={{ color: entrance.borderColor }}>
          ID: {entrance.targetId}
        </p>
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${(remaining / 5) * 100}%`,
              backgroundColor: entrance.borderColor,
            }}
          />
        </div>
      </div>
    </div>
  );
};
