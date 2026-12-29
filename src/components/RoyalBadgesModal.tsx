import React from 'react';
import { Crown, Shield, Sparkles, X } from 'lucide-react';
import type { Language, UserProfile } from '../types';

interface RoyalBadgeDef {
  id: string;
  tagEn: string;
  titleAr: string;
  descAr: string;
  accent: string;
  border: string;
  bg: string;
  icon: string;
  checkUnlocked: (p: UserProfile) => boolean;
}

const ROYAL_BADGES: RoyalBadgeDef[] = [
  {
    id: 'owner',
    tagEn: 'APP OWNER',
    titleAr: 'مالك التطبيق',
    descAr: 'شارة المالك الأعلى لمنصة طفران شات',
    accent: '#FDE68A',
    border: 'border-amber-300/75',
    bg: 'from-[#3B2608] via-[#1C140A] to-[#0B1120]',
    icon: '👑',
    checkUnlocked: (p) => Boolean(p.isOwner || p.tafranId === '100001'),
  },
  {
    id: 'super-admin',
    tagEn: 'SUPER ADMIN',
    titleAr: 'سوبر أدمن',
    descAr: 'صلاحيات الإشراف العام وإدارة الغرف',
    accent: '#FCA5A5',
    border: 'border-rose-400/65',
    bg: 'from-[#3B1018] via-[#1F0D18] to-[#0B1120]',
    icon: '🛡️',
    checkUnlocked: (p) => Boolean(p.isOwner || p.isSuperAdmin || p.tafranId === '100001'),
  },
  {
    id: 'vip-royal',
    tagEn: 'ROYAL VIP',
    titleAr: 'عضو VIP الملكي',
    descAr: 'عضوية كبار الشخصيات المميزة',
    accent: '#FCD34D',
    border: 'border-yellow-400/60',
    bg: 'from-[#34230B] via-[#1B1726] to-[#0B1120]',
    icon: '💎',
    checkUnlocked: (p) => (p.vipLevel || 0) >= 1,
  },
  {
    id: 'official-admin',
    tagEn: 'ADMIN',
    titleAr: 'أدمن رسمي',
    descAr: 'إدارة رسمية معتمدة في طفران شات',
    accent: '#93C5FD',
    border: 'border-sky-400/60',
    bg: 'from-[#0F2442] via-[#111B30] to-[#0B1120]',
    icon: '⭐',
    checkUnlocked: (p) => Boolean(p.isAdmin || p.isOwner || p.isSuperAdmin),
  },
  {
    id: 'mena-manager',
    tagEn: 'MENA MANAGER',
    titleAr: 'مدير الشرق الأوسط',
    descAr: 'إدارة منطقة الشرق الأوسط',
    accent: '#6EE7B7',
    border: 'border-emerald-400/55',
    bg: 'from-[#0B2E26] via-[#0F1E24] to-[#0B1120]',
    icon: '🌍',
    checkUnlocked: (p) => Boolean(p.isOwner || p.badges?.includes('مدير الشرق الأوسط')),
  },
  {
    id: 'shipping-agent',
    tagEn: 'SHIPPING AGENT',
    titleAr: 'وكيل شحن معتمد',
    descAr: 'وكيل شحن العملات الذهبية الرسمي',
    accent: '#FDE047',
    border: 'border-amber-400/55',
    bg: 'from-[#2D220A] via-[#171929] to-[#0B1120]',
    icon: '💰',
    checkUnlocked: (p) => Boolean(p.isOwner || p.badges?.includes('وكيل شحن معتمد')),
  },
  {
    id: 'supporter',
    tagEn: 'SUPPORTER',
    titleAr: 'داعم طفران شات',
    descAr: 'من كبار الداعمين الفاعلين في المنصة',
    accent: '#F9A8D4',
    border: 'border-pink-400/55',
    bg: 'from-[#33132B] via-[#1B1328] to-[#0B1120]',
    icon: '💖',
    checkUnlocked: (p) => (p.vipLevel || 0) >= 2 || Boolean(p.isOwner || p.badges?.includes('داعم')),
  },
  {
    id: 'host-agent',
    tagEn: 'HOST AGENT',
    titleAr: 'وكيل مضيفين',
    descAr: 'وكيل رعاية المضيفين والغرف',
    accent: '#C4B5FD',
    border: 'border-violet-400/55',
    bg: 'from-[#251542] via-[#15172A] to-[#0B1120]',
    icon: '🎙️',
    checkUnlocked: (p) => Boolean(p.isOwner || p.badges?.includes('وكيل مضيفين')),
  },
  {
    id: 'biggest-spender',
    tagEn: 'BIGGEST SPENDER',
    titleAr: 'أكبر مطنوخ',
    descAr: 'لقب كبار الممولين وأساطير الدعم',
    accent: '#FDBA74',
    border: 'border-orange-400/55',
    bg: 'from-[#381C0D] via-[#1C1420] to-[#0B1120]',
    icon: '🔥',
    checkUnlocked: (p) => Boolean(p.isOwner || (p.vipLevel || 0) >= 4 || p.badges?.includes('أكبر مطنوخ')),
  },
  {
    id: 'best-player',
    tagEn: 'BEST PLAYER',
    titleAr: 'أفضل لاعب',
    descAr: 'متصدر بطولات وتحديات الألعاب',
    accent: '#67E8F9',
    border: 'border-cyan-400/55',
    bg: 'from-[#0D2E3B] via-[#111C2D] to-[#0B1120]',
    icon: '🏆',
    checkUnlocked: (p) => Boolean(p.isOwner || (p.level || 1) >= 10 || p.badges?.includes('أفضل لاعب')),
  },
  {
    id: 'customer-service',
    tagEn: 'CUSTOMER SERVICE',
    titleAr: 'خدمة العملاء',
    descAr: 'فريق الدعم الرسمي ومساعدة الأعضاء',
    accent: '#7DD3FC',
    border: 'border-sky-300/55',
    bg: 'from-[#0D253F] via-[#121B2E] to-[#0B1120]',
    icon: '🎧',
    checkUnlocked: (p) => Boolean(p.isOwner || p.isAdmin || p.badges?.includes('خدمة العملاء')),
  },
  {
    id: 'sa-manager',
    tagEn: 'SA MANAGER',
    titleAr: 'SA Manager العليا',
    descAr: 'إدارة عليا معتمدة في طفران شات',
    accent: '#E9D5FF',
    border: 'border-purple-300/60',
    bg: 'from-[#2F1545] via-[#19152B] to-[#0B1120]',
    icon: '⚜️',
    checkUnlocked: (p) => Boolean(p.isOwner || p.isSuperAdmin),
  },
];

export const RoyalBadgesModal: React.FC<{
  lang: Language;
  profile: UserProfile;
  onClose: () => void;
}> = ({ lang, profile, onClose }) => {
  const isAr = lang === 'ar';
  const unlockedCount = ROYAL_BADGES.filter((b) => b.checkUnlocked(profile)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#0E172B] via-[#0B1324] to-[#070D19] shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#D4AF37]/25 flex items-center justify-between gap-3 bg-[#101C36]/75">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#9A6B16] flex items-center justify-center text-[#070D19] shrink-0">
              <Crown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-[#FDE68A] truncate">
                {isAr ? 'الشارات والأوسمة الملكية' : 'Royal Badges & Honors'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isAr
                  ? `المفعّلة بحسابك: ${unlockedCount} من ${ROYAL_BADGES.length} شارة معتمدة`
                  : `Unlocked: ${unlockedCount} / ${ROYAL_BADGES.length}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-3">
            {ROYAL_BADGES.map((badge) => {
              const unlocked = badge.checkUnlocked(profile);
              return (
                <div
                  key={badge.id}
                  className={`relative rounded-2xl border bg-gradient-to-br ${badge.bg} ${badge.border} p-3.5 flex flex-col items-center text-center gap-2 transition ${
                    unlocked ? 'opacity-100 shadow-lg' : 'opacity-65'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-2 text-[9px] font-black tracking-wide">
                    <span style={{ color: badge.accent }}>{badge.tagEn}</span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Sparkles className="h-3 w-3" />
                        {isAr ? 'مفعّلة' : 'Active'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Shield className="h-3 w-3" />
                        {isAr ? 'مقفلة' : 'Locked'}
                      </span>
                    )}
                  </div>

                  <div
                    className="h-12 w-12 rounded-2xl bg-black/40 border border-white/15 flex items-center justify-center text-2xl shadow-inner"
                  >
                    {badge.icon}
                  </div>

                  <div className="space-y-0.5">
                    <h3 className="text-xs sm:text-sm font-black text-white">{badge.titleAr}</h3>
                    <p className="text-[10px] text-slate-300 leading-relaxed">{badge.descAr}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
