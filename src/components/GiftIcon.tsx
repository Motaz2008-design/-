import React from 'react';
import {
  Anchor,
  Award,
  Car,
  Castle,
  Crown,
  Feather,
  Flower2,
  Gem,
  Heart,
  Plane,
  Star,
} from 'lucide-react';
import type { GiftItem } from '../types';
import { AnimatedArabFlag } from './AnimatedArabFlag';

interface GiftIconProps {
  gift: GiftItem;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

const FLAG_ID_FALLBACK: Record<string, string> = {
  'country-ksa': 'SA',
  'country-yem': 'YE',
  'country-yem-flag': 'YE',
  'country-omn': 'OM',
  'country-eg': 'EG',
  'country-ae': 'AE',
  'country-kw': 'KW',
  'country-qa': 'QA',
  'country-bh': 'BH',
  'country-jo': 'JO',
  'country-ps': 'PS',
  'country-lb': 'LB',
  'country-sy': 'SY',
  'country-iq': 'IQ',
  'country-ma': 'MA',
  'country-dz': 'DZ',
  'country-tn': 'TN',
  'country-ly': 'LY',
  'country-sd': 'SD',
  'country-mr': 'MR',
  'country-so': 'SO',
  'country-dj': 'DJ',
  'country-km': 'KM',
};

export const GiftIcon: React.FC<GiftIconProps> = ({ gift, size = 'md', animated = true }) => {
  const dims = size === 'lg' ? 'h-24 w-24' : size === 'sm' ? 'h-11 w-11' : 'h-14 w-14';
  const iconDims = size === 'lg' ? 'h-11 w-11' : size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';
  const resolvedFlagCode = gift.flagCode || FLAG_ID_FALLBACK[gift.id] || (gift.id.startsWith('flag-') ? gift.id.slice(5).toUpperCase() : '');

  const renderBadge = () =>
    gift.badgeLabel ? (
      <span className="absolute -top-1 -end-1 rounded-md bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] px-1.5 py-0.5 text-[7px] font-black text-[#120D05] shadow">
        {gift.badgeLabel}
      </span>
    ) : null;

  // Animated waving Arab country flags
  if (resolvedFlagCode && resolvedFlagCode.length === 2) {
    return (
      <div
        className={`${dims} relative shrink-0 flex items-center justify-center rounded-2xl ${animated ? 'animate-gift-live' : ''}`}
        style={{
          boxShadow: size === 'lg' ? `0 0 28px ${gift.accentHex}55` : undefined,
        }}
      >
        <AnimatedArabFlag code={resolvedFlagCode} size={size} />
        {renderBadge()}
      </div>
    );
  }

  if (gift.imageUrl) {
    return (
      <div
        className={`${dims} relative shrink-0 overflow-visible rounded-2xl ${animated ? 'animate-gift-live' : ''}`}
        style={{ boxShadow: `0 0 20px ${gift.accentHex}44` }}
      >
        <div className="h-full w-full overflow-hidden rounded-2xl bg-[#0D0816]/80 ring-1 ring-[#D4AF37]/30">
          <img
            src={gift.imageUrl}
            alt={gift.nameAr}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover animate-gift-live-inner"
          />
        </div>
        {gift.category === 'vip' && (
          <span className="absolute bottom-1 start-1 rounded bg-black/75 border border-[#D4AF37]/40 px-1 py-0.5 text-[7px] font-black text-[#FDE68A]">
            VIP 👑
          </span>
        )}
        {renderBadge()}
      </div>
    );
  }

  if (gift.emoji) {
    const emojiSize = size === 'lg' ? 'text-5xl' : size === 'sm' ? 'text-2xl' : 'text-3xl';
    return (
      <div
        className={`${dims} relative shrink-0 flex items-center justify-center rounded-2xl ring-1 ring-white/15 ${animated ? 'animate-gift-live' : ''}`}
        style={{
          background: `radial-gradient(circle at 30% 25%, ${gift.accentHex}48 0%, rgba(18,14,24,0.82) 72%)`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.2), 0 6px 18px ${gift.accentHex}30`,
        }}
      >
        <span className={`${emojiSize} drop-shadow select-none ${animated ? 'animate-gift-live-inner' : ''}`}>
          {gift.emoji}
        </span>
        {renderBadge()}
      </div>
    );
  }

  const renderIcon = () => {
    const cls = `${iconDims} ${animated ? 'animate-gift-live-inner' : ''}`;
    switch (gift.iconKey) {
      case 'rose':
        return <Flower2 className={cls} style={{ color: gift.accentHex }} />;
      case 'heart':
        return <Heart className={cls} style={{ color: gift.accentHex }} />;
      case 'star':
        return <Star className={cls} style={{ color: gift.accentHex }} />;
      case 'crown':
        return <Crown className={cls} style={{ color: gift.accentHex }} />;
      case 'gem':
        return <Gem className={cls} style={{ color: gift.accentHex }} />;
      case 'award':
        return <Award className={cls} style={{ color: gift.accentHex }} />;
      case 'feather':
        return <Feather className={cls} style={{ color: gift.accentHex }} />;
      case 'car':
        return <Car className={cls} style={{ color: gift.accentHex }} />;
      case 'anchor':
        return <Anchor className={cls} style={{ color: gift.accentHex }} />;
      case 'plane':
        return <Plane className={cls} style={{ color: gift.accentHex }} />;
      case 'castle':
        return <Castle className={cls} style={{ color: gift.accentHex }} />;
      default:
        return <Crown className={cls} style={{ color: gift.accentHex }} />;
    }
  };

  return (
    <div
      className={`${dims} relative shrink-0 flex items-center justify-center rounded-2xl ring-1 ring-white/15 ${animated ? 'animate-gift-live' : ''}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${gift.accentHex}42 0%, rgba(18,14,24,0.82) 72%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.18), 0 6px 18px ${gift.accentHex}28`,
      }}
    >
      {renderIcon()}
      {renderBadge()}
    </div>
  );
};
