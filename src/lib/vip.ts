import type { UserProfile } from '../types';

export interface VipTierMeta {
  level: number;
  label: string;
  titleAr: string;
  ringClass: string;
  badgeClass: string;
  glowClass: string;
  crownColor: string;
  entranceBg: string;
}

/**
 * Returns true strictly when the user has a VIP level > 0 AND their
 * subscription has not expired (if vipExpiresAt is specified).
 */
export function isVipActive(
  user?: Pick<UserProfile, 'vipLevel' | 'vipExpiresAt'> | { vipLevel?: number; vipExpiresAt?: string } | null,
): boolean {
  if (!user) return false;
  const level = Math.max(0, Number(user.vipLevel) || 0);
  if (level <= 0) return false;
  if (!user.vipExpiresAt) return true;
  const expMs = new Date(user.vipExpiresAt).getTime();
  if (!Number.isFinite(expMs)) return true;
  return expMs > Date.now();
}

export function getEffectiveVipLevel(
  user?: Pick<UserProfile, 'vipLevel' | 'vipExpiresAt'> | { vipLevel?: number; vipExpiresAt?: string } | null,
): number {
  return isVipActive(user) ? Math.max(1, Math.min(15, Number(user?.vipLevel) || 1)) : 0;
}

export function getVipTierMeta(level: number): VipTierMeta | null {
  if (!level || level <= 0) return null;
  if (level >= 10) {
    return {
      level,
      label: `VIP ${level}`,
      titleAr: 'ملكي إمبراطوري',
      ringClass: 'ring-[3px] ring-[#FFE28A] shadow-[0_0_20px_rgba(190,18,60,0.75),0_0_12px_rgba(255,226,138,0.8)] animate-pulse',
      badgeClass: 'bg-gradient-to-l from-[#7F1D1D] via-[#B91C1C] to-[#D97706] text-[#FFF7E2] border border-[#FFE28A]/85',
      glowClass: 'shadow-[0_0_18px_rgba(245,197,66,0.6)]',
      crownColor: 'text-[#FFE28A] fill-[#F59E0B]',
      entranceBg: 'from-[#4A0B1C] via-[#7F1D1D] to-[#92400E]',
    };
  }
  if (level >= 7) {
    return {
      level,
      label: `VIP ${level}`,
      titleAr: 'بلاتيني ملكي',
      ringClass: 'ring-[3px] ring-[#7DD3FC] shadow-[0_0_18px_rgba(56,189,248,0.75)]',
      badgeClass: 'bg-gradient-to-l from-[#0C4A6E] via-[#0284C7] to-[#6366F1] text-white border border-[#BAE6FD]/85',
      glowClass: 'shadow-[0_0_16px_rgba(56,189,248,0.5)]',
      crownColor: 'text-[#BAE6FD] fill-[#38BDF8]',
      entranceBg: 'from-[#0C4A6E] via-[#312E81] to-[#581C87]',
    };
  }
  if (level >= 4) {
    return {
      level,
      label: `VIP ${level}`,
      titleAr: 'ذهبي فاخر',
      ringClass: 'ring-[3px] ring-[#F5C542] shadow-[0_0_18px_rgba(245,197,66,0.8)]',
      badgeClass: 'bg-gradient-to-l from-[#92400E] via-[#D97706] to-[#F5C542] text-[#3B0764] border border-[#FFF3B8]/90',
      glowClass: 'shadow-[0_0_14px_rgba(245,197,66,0.55)]',
      crownColor: 'text-[#FFE28A] fill-[#D4AF37]',
      entranceBg: 'from-[#581C87] via-[#92400E] to-[#78350F]',
    };
  }
  if (level >= 2) {
    return {
      level,
      label: `VIP ${level}`,
      titleAr: 'فضي مميز',
      ringClass: 'ring-[2.5px] ring-[#CBD5E1] shadow-[0_0_14px_rgba(203,213,225,0.75)]',
      badgeClass: 'bg-gradient-to-l from-[#334155] via-[#64748B] to-[#94A3B8] text-white border border-white/70',
      glowClass: 'shadow-[0_0_12px_rgba(148,163,184,0.45)]',
      crownColor: 'text-white fill-[#CBD5E1]',
      entranceBg: 'from-[#1E293B] via-[#334155] to-[#475569]',
    };
  }
  return {
    level,
    label: `VIP ${level}`,
    titleAr: 'برونزي ملكي',
    ringClass: 'ring-[2.5px] ring-[#CD7F32] shadow-[0_0_12px_rgba(205,127,50,0.65)]',
    badgeClass: 'bg-gradient-to-l from-[#7C2D12] via-[#B45309] to-[#CD7F32] text-[#FFF7ED] border border-[#FDBA74]/75',
    glowClass: 'shadow-[0_0_10px_rgba(205,127,50,0.45)]',
    crownColor: 'text-[#FDE68A] fill-[#CD7F32]',
    entranceBg: 'from-[#431407] via-[#7C2D12] to-[#92400E]',
  };
}

export function getVipRemainingLabel(vipExpiresAt: string | undefined, isAr: boolean): string | null {
  if (!vipExpiresAt) return null;
  const diffMs = new Date(vipExpiresAt).getTime() - Date.now();
  if (!Number.isFinite(diffMs)) return null;
  if (diffMs <= 0) return isAr ? 'منتهي' : 'Expired';
  const days = Math.ceil(diffMs / 86_400_000);
  if (days >= 1) return isAr ? `متبقي ${days} يوم` : `${days}d left`;
  const hours = Math.max(1, Math.ceil(diffMs / 3_600_000));
  return isAr ? `متبقي ${hours} ساعة` : `${hours}h left`;
}
