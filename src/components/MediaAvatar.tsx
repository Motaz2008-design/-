import React from 'react';
import { Crown } from 'lucide-react';
import { AVATAR_FRAMES } from '../data/catalog';
import { getEffectiveVipLevel, getVipTierMeta } from '../lib/vip';

interface MediaAvatarProps {
  src?: string | null;
  alt: string;
  className?: string;
  /** Optional VIP or store frame ID (e.g., 'vip-1-bronze' .. 'vip-5-crimson', 'gold-crown') */
  frameId?: string | null;
  /** Optional VIP level (1–15) to auto-apply matching VIP frame if no explicit frameId */
  vipLevel?: number;
  /** Optional VIP expiration ISO timestamp — automatically disables expired VIP visuals */
  vipExpiresAt?: string;
  /** Show miniature royal crown crest perched on top of framed avatars */
  showCrown?: boolean;
  /** Custom frame ring override (e.g., uploaded frame mediaUrl/borderColor) */
  customFrameMediaUrl?: string | null;
}

export const DEFAULT_AVATAR_URL = '/default-avatar.svg';

export function isVideoMediaUrl(url?: string | null): boolean {
  if (!url) return false;
  if (url.startsWith('data:video/')) return true;
  return /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(url);
}

const VIP_FRAME_CLASSES: Record<string, string> = {
  none: '',
  'vip-1-bronze': 'ring-[2.5px] ring-[#CD7F32] shadow-[0_0_12px_rgba(205,127,50,0.6)]',
  'vip-2-silver': 'ring-[2.5px] ring-[#CBD5E1] shadow-[0_0_14px_rgba(203,213,225,0.75)]',
  'vip-3-gold': 'ring-[3px] ring-[#F5C542] shadow-[0_0_18px_rgba(245,197,66,0.85)]',
  'vip-4-platinum': 'ring-[3px] ring-[#7DD3FC] shadow-[0_0_20px_rgba(56,189,248,0.8)]',
  'vip-5-crimson': 'ring-[3px] ring-[#E8C56E] shadow-[0_0_22px_rgba(180,28,58,0.85),0_0_10px_rgba(255,226,138,0.7)]',
  'gold-crown': 'ring-[3px] ring-[#F5C542] shadow-[0_0_18px_rgba(245,197,66,0.85)]',
  'royal-purple': 'ring-[3px] ring-[#C084FC] shadow-[0_0_18px_rgba(168,85,247,0.8)]',
};

function resolveFrameRingClass(frameId?: string | null, vipLevel?: number): string {
  if (frameId && frameId !== 'none') {
    if (VIP_FRAME_CLASSES[frameId]) return VIP_FRAME_CLASSES[frameId];
    const matched = AVATAR_FRAMES.find((f) => f.id === frameId);
    if (matched?.ringClass) return matched.ringClass;
  }
  const meta = getVipTierMeta(vipLevel || 0);
  if (meta) return meta.ringClass;
  return '';
}

/**
 * Renders a static/GIF/WebP image avatar across Profile, Rooms, Mics, and Directory,
 * with automatic VIP ornate metallic frame overlay and miniature royal crown crest.
 */
export const MediaAvatar: React.FC<MediaAvatarProps> = ({
  src,
  alt,
  className = '',
  frameId,
  vipLevel,
  vipExpiresAt,
  showCrown = false,
  customFrameMediaUrl,
}) => {
  const safeSrc = !src || isVideoMediaUrl(src) ? DEFAULT_AVATAR_URL : src;
  const effectiveVip = getEffectiveVipLevel({ vipLevel, vipExpiresAt });
  const vipMeta = getVipTierMeta(effectiveVip);
  const ringClass = resolveFrameRingClass(frameId, effectiveVip);
  const showVipCrown = showCrown || effectiveVip >= 1;
  const hasDecor = Boolean(ringClass || showVipCrown || customFrameMediaUrl);

  if (!hasDecor) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  return (
    <span className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${ringClass}`}>
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
      />
      {customFrameMediaUrl && (
        <img
          src={customFrameMediaUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[14%] h-[128%] w-[128%] max-w-none object-contain"
        />
      )}
      {showVipCrown && (
        <span className="pointer-events-none absolute -top-2.5 inset-x-0 flex justify-center drop-shadow-[0_2px_4px_rgba(122,24,48,0.5)]">
          <Crown className={`h-3.5 w-3.5 ${vipMeta?.crownColor || 'text-[#FFE28A] fill-[#D4AF37]'}`} />
        </span>
      )}
    </span>
  );
};
