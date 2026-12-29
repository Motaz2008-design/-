import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { AnimatedArabFlag } from './AnimatedArabFlag';

export interface VideoGiftPlaybackEvent {
  id: string;
  giftName: string;
  emoji?: string;
  flagCode?: string;
  accentHex?: string;
  videoUrl?: string;
  imageUrl?: string;
  senderName: string;
  recipientName?: string;
  count?: number;
  priceCoins?: number;
  isPreview?: boolean;
  durationSec?: number;
}

interface VideoGiftPlayerProps {
  event: VideoGiftPlaybackEvent | null;
  onDismiss: () => void;
}

export const VideoGiftPlayer: React.FC<VideoGiftPlayerProps> = ({ event, onDismiss }) => {
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
    if (!event) return;
    const hasVideo = Boolean(event.videoUrl);
    // Non-video gifts auto-dismiss strictly after 3 seconds; uploaded video gifts capped strictly at 10 seconds
    const maxMs = hasVideo
      ? Math.min(10000, Math.max(2000, Math.round((event.durationSec || 10) * 1000)))
      : 3000;
    const timer = window.setTimeout(onDismiss, maxMs);
    return () => window.clearTimeout(timer);
  }, [event, onDismiss]);

  if (!event) return null;

  const showRealVideo = Boolean(event.videoUrl && !videoFailed);

  // Compact & transparent floating overlay so the entire room and all mics stay visible!
  return (
    <div className="pointer-events-none fixed inset-0 z-[165] flex flex-col items-center justify-center p-4">
      <div
        className={`pointer-events-auto relative flex flex-col items-center rounded-3xl border border-[#D4AF37]/55 bg-[#120D18]/40 px-5 py-4 text-center backdrop-blur-[2px] shadow-[0_10px_36px_rgba(0,0,0,0.45)] ${
          showRealVideo ? 'w-full max-w-xs' : 'max-w-[270px] animate-gift-fly'
        }`}
      >
        <button
          type="button"
          onClick={onDismiss}
          className="absolute end-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-black/75"
          title="إغلاق"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {showRealVideo ? (
          <div className="relative w-full overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-black/30">
            <video
              src={event.videoUrl}
              autoPlay
              playsInline
              onError={() => setVideoFailed(true)}
              onEnded={onDismiss}
              className="max-h-56 w-full object-contain"
            />
          </div>
        ) : event.flagCode ? (
          <div className="my-2">
            <AnimatedArabFlag code={event.flagCode} size="lg" />
          </div>
        ) : event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.giftName}
            className="my-1 h-20 w-20 rounded-2xl object-cover border border-[#D4AF37]/45 animate-gift-live"
          />
        ) : (
          <span className="my-1 text-5xl drop-shadow-[0_4px_14px_rgba(253,230,138,0.75)] animate-gift-live-inner">
            {event.emoji || '🎁'}
          </span>
        )}

        <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-black/45 px-2.5 py-0.5 text-[10px] font-bold text-[#FDE68A]">
          <Sparkles className="h-3 w-3" />
          <span>{showRealVideo ? (event.isPreview ? 'معاينة فيديو (≤10ث)' : 'هدية فيديو') : 'هدية متحركة'}</span>
        </div>

        <h2 className="mt-1.5 text-sm font-black text-[#FDE68A] drop-shadow">
          {event.giftName}
          {event.count && event.count > 1 ? ` ×${event.count}` : ''}
        </h2>

        <p className="mt-1 rounded-full bg-black/45 px-3 py-0.5 text-[11px] font-bold text-white">
          <span className="text-[#FDE68A]">{event.senderName}</span>
          {event.recipientName ? (
            <>
              {' '}← <span className="text-emerald-300">{event.recipientName}</span>
            </>
          ) : null}
        </p>

        {typeof event.priceCoins === 'number' && event.priceCoins > 0 && (
          <p className="mt-1 font-mono text-[10px] font-bold text-[#FDE68A]">
            {event.priceCoins.toLocaleString('en-US')} COINS
          </p>
        )}
      </div>
    </div>
  );
};
