import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Language, NavTab, SubView } from '../types';
import { sfx } from '../lib/sound';

export interface DynamicBannerItem {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkTab?: NavTab;
  linkSubView?: SubView;
  createdAt?: string;
}

interface AutoBannerCarouselProps {
  lang: Language;
  extraBannerUrl?: string;
  onOpenSubView?: (view: SubView) => void;
  onNavigateTab?: (tab: NavTab) => void;
  compact?: boolean;
}

// Module-level cache so banners appear instantaneously across tabs without redundant fetches
let cachedBanners: DynamicBannerItem[] | null = null;

export const AutoBannerCarousel: React.FC<AutoBannerCarouselProps> = ({
  lang,
  onOpenSubView,
  onNavigateTab,
  compact = false,
}) => {
  const isAr = lang === 'ar';
  const [banners, setBanners] = useState<DynamicBannerItem[]>(() => cachedBanners || []);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const resp = await fetch('/api/config/banners', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = (await resp.json()) as { banners?: DynamicBannerItem[] };
        if (Array.isArray(data.banners) && active) {
          cachedBanners = data.banners;
          setBanners(data.banners);
        }
      } catch {
        // Silent — if no banners loaded, render nothing
      }
    };
    if (cachedBanners === null) {
      void load();
    } else {
      void load();
    }
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<DynamicBannerItem[]>).detail;
      if (Array.isArray(detail)) {
        cachedBanners = detail;
        setBanners(detail);
      }
    };
    window.addEventListener('tafran:banners-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('tafran:banners-updated', onUpdated);
    };
  }, []);

  useEffect(() => {
    setIndex((curr) => (curr >= banners.length ? 0 : curr));
  }, [banners.length]);

  // Static banner display: NO auto-sliding or moving animation per user request

  // No default/hardcoded banners — render nothing unless owner uploaded banners!
  if (banners.length === 0) return null;

  const handleSlideClick = (banner: DynamicBannerItem) => {
    sfx.tap();
    if (banner.linkTab && onNavigateTab) {
      onNavigateTab(banner.linkTab);
      return;
    }
    if (banner.linkSubView && onOpenSubView) {
      onOpenSubView(banner.linkSubView);
    }
  };

  return (
    <div
      dir="ltr"
      className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-[#0A1324] shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
    >
      <div className="w-full">
        {banners[index] && (() => {
          const banner = banners[index];
          return (
          <div key={banner.id} className="w-full shrink-0">
            <button
              type="button"
              onClick={() => handleSlideClick(banner)}
              dir={isAr ? 'rtl' : 'ltr'}
              className={`relative w-full text-start overflow-hidden bg-[#120E09] ${
                compact ? 'h-[104px] sm:h-[124px]' : 'h-[128px] sm:h-[152px]'
              } flex items-end`}
            >
              <img
                src={banner.imageUrl}
                alt={banner.title || 'Banner'}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover"
              />
              {(banner.title || banner.subtitle) && (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="relative z-10 w-full px-3.5 py-2.5">
                    {banner.title && (
                      <h3 className="text-xs sm:text-sm font-black text-white truncate drop-shadow">
                        {banner.title}
                      </h3>
                    )}
                    {banner.subtitle && (
                      <p className="text-[10px] sm:text-xs text-slate-200/90 line-clamp-1">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>
                </>
              )}
            </button>
          </div>
          );
        })()}
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            aria-label={isAr ? 'البانر السابق' : 'Previous banner'}
            onClick={(e) => {
              e.stopPropagation();
              sfx.tap();
              setIndex((prev) => (prev - 1 + banners.length) % banners.length);
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-20 h-6 w-6 rounded-full bg-black/55 border border-white/15 text-white/90 hover:bg-black/80 flex items-center justify-center transition"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={isAr ? 'البانر التالي' : 'Next banner'}
            onClick={(e) => {
              e.stopPropagation();
              sfx.tap();
              setIndex((prev) => (prev + 1) % banners.length);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 z-20 h-6 w-6 rounded-full bg-black/55 border border-white/15 text-white/90 hover:bg-black/80 flex items-center justify-center transition"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <div className="absolute bottom-1.5 inset-x-0 z-20 flex items-center justify-center gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  sfx.tap();
                  setIndex(i);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-5 bg-[#FDE68A]' : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
