import React, { useEffect, useState } from 'react';
import { BRAND_ASSETS } from '../data/catalog';
import type { Language } from '../types';

interface SplashScreenProps {
  lang: Language;
  welcomeImageUrl?: string;
  durationSec?: number;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  lang,
  welcomeImageUrl,
  durationSec = 5,
  onFinish,
}) => {
  const safeDurationSec = Math.min(10, Math.max(1, Math.round(durationSec || 5)));
  const [remainingSec, setRemainingSec] = useState(safeDurationSec);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setRemainingSec(safeDurationSec);
    setImgFailed(false);
    const finishTimer = window.setTimeout(onFinish, safeDurationSec * 1000);
    const tickTimer = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => {
      window.clearTimeout(finishTimer);
      window.clearInterval(tickTimer);
    };
  }, [onFinish, safeDurationSec, welcomeImageUrl]);

  const showCustomImage = Boolean(welcomeImageUrl && welcomeImageUrl.trim() && !imgFailed);

  if (showCustomImage) {
    return (
      <div
        onClick={onFinish}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#060504] select-none cursor-pointer overflow-hidden"
      >
        <img
          src={welcomeImageUrl}
          alt={lang === 'ar' ? 'صورة الترحيب' : 'Welcome'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFinish();
          }}
          className="absolute top-5 end-5 z-10 rounded-full border border-[#D4AF37]/60 bg-black/65 backdrop-blur-md px-4 py-1.5 text-xs font-extrabold text-[#FDE68A] hover:bg-black/85 transition"
        >
          {lang === 'ar' ? `تخطي (${remainingSec}ث)` : `Skip (${remainingSec}s)`}
        </button>
        <div className="pointer-events-none absolute bottom-6 inset-x-6 flex flex-col items-center gap-2">
          <div className="w-full max-w-xs h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#9A6B16] via-[#D4AF37] to-[#FDE68A] transition-all duration-1000 ease-linear"
              style={{ width: `${Math.max(0, (remainingSec / safeDurationSec) * 100)}%` }}
            />
          </div>
          <p className="text-[11px] font-bold text-[#FBF7EE]/90">
            {lang === 'ar' ? `Tafran Chat · يختفي تلقائياً خلال ${remainingSec} ث` : `Tafran Chat · Auto-closes in ${remainingSec}s`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onFinish}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060504] px-6 text-center select-none cursor-pointer"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(212,175,55,0.22) 0%, rgba(154,107,22,0.10) 38%, rgba(6,5,4,1) 72%)',
        }}
      />
      <div className="relative animate-splash-rise flex flex-col items-center">
        <div className="relative h-36 w-36 rounded-[2rem] overflow-hidden ring-2 ring-[#D4AF37]/75 shadow-[0_0_60px_rgba(212,175,55,0.42)] bg-[#060504]">
          <img
            src={BRAND_ASSETS.logo}
            alt="Tafran Chat"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-[#FDE68A]/12 to-transparent animate-shimmer" />
        </div>
        <h1 className="mt-6 font-[Cinzel] text-3xl sm:text-4xl font-extrabold tracking-wide text-gold-gradient">
          Tafran Chat
        </h1>
        <p className="mt-4 text-xs text-[#C7B89A]">
          {lang === 'ar' ? `اضغط للتخطي (${remainingSec}ث)` : `Tap to enter (${remainingSec}s)`}
        </p>
      </div>
    </div>
  );
};
