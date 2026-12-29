import React from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  Globe,
  History,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Settings,
  Shield,
  Sparkles,
  Store,
  Trophy,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BRAND_ASSETS, formatCompactCoins } from '../data/catalog';
import { sfx } from '../lib/sound';
import { MediaAvatar } from './MediaAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import type { Language, NavTab, SubView, UserProfile, WalletSummary } from '../types';

interface ProfileDrawerProps {
  open: boolean;
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  onClose: () => void;
  onOpenSubView: (view: SubView) => void;
  onNavigateTab: (tab: NavTab) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleLang?: () => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  open,
  lang,
  profile,
  wallet,
  onClose,
  onOpenSubView,
  onNavigateTab,
  onSignIn,
  onSignOut,
  onToggleLang,
}) => {
  if (!open) return null;
  const isAr = lang === 'ar';
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  const menuRows: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    badge?: string;
    icon: React.ReactNode;
    accent: string;
    action: () => void;
  }> = [
    {
      id: 'profile',
      labelAr: 'الشخصي (الملف الشخصي)',
      labelEn: 'Personal Profile',
      icon: <User className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-[#D4AF37]/20',
      action: () => onOpenSubView('profile'),
    },
    {
      id: 'wallet',
      labelAr: 'محفظة',
      labelEn: 'Wallet',
      badge: isAr ? 'أول عملية شحن 🎁' : 'First Recharge',
      icon: <Wallet className="h-4 w-4 text-emerald-400" />,
      accent: 'bg-emerald-500/15',
      action: () => onOpenSubView('wallet'),
    },
    {
      id: 'tasks',
      labelAr: 'مهمة',
      labelEn: 'Tasks',
      icon: <Gift className="h-4 w-4 text-amber-300" />,
      accent: 'bg-amber-500/15',
      action: () => onNavigateTab('activities'),
    },
    {
      id: 'cp-space',
      labelAr: 'مساحة CP',
      labelEn: 'CP Space',
      icon: <Sparkles className="h-4 w-4 text-pink-300" />,
      accent: 'bg-pink-500/15',
      action: () => onOpenSubView('cp-space'),
    },
    {
      id: 'svip',
      labelAr: 'SVIP',
      labelEn: 'SVIP (1 – 5)',
      icon: <Crown className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-amber-500/15',
      action: () => onOpenSubView('svip'),
    },
    {
      id: 'aristocracy',
      labelAr: 'الأرستقراطية',
      labelEn: 'Aristocracy',
      icon: <Shield className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-[#D4AF37]/15',
      action: () => onOpenSubView('aristocracy'),
    },
    {
      id: 'vip',
      labelAr: 'استقراطية / الشرف',
      labelEn: 'VIP Honors',
      icon: <Award className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-[#D4AF37]/15',
      action: () => onOpenSubView('vip'),
    },
    {
      id: 'games',
      labelAr: 'مستوى اللعبة',
      labelEn: 'Game Level',
      icon: <Gamepad2 className="h-4 w-4 text-amber-400" />,
      accent: 'bg-amber-500/15',
      action: () => onNavigateTab('games'),
    },
    {
      id: 'family',
      labelAr: 'عائلة',
      labelEn: 'Family',
      icon: <Users className="h-4 w-4 text-orange-300" />,
      accent: 'bg-orange-500/15',
      action: () => onOpenSubView('family'),
    },
    {
      id: 'store',
      labelAr: 'متجر',
      labelEn: 'Store',
      icon: <Store className="h-4 w-4 text-indigo-300" />,
      accent: 'bg-indigo-500/15',
      action: () => onOpenSubView('store'),
    },
    {
      id: 'medals',
      labelAr: 'ميدالية',
      labelEn: 'Medals',
      icon: <Trophy className="h-4 w-4 text-yellow-300" />,
      accent: 'bg-yellow-500/15',
      action: () => onOpenSubView('medals'),
    },
    {
      id: 'gift-history',
      labelAr: 'سجل الهدية',
      labelEn: 'Gift History',
      icon: <History className="h-4 w-4 text-rose-300" />,
      accent: 'bg-rose-500/15',
      action: () => onOpenSubView('gift-history'),
    },
    {
      id: 'messages',
      labelAr: 'الرسائل الخاصة',
      labelEn: 'Private Messages',
      icon: <MessageCircle className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-[#D4AF37]/15',
      action: () => onOpenSubView('messages'),
    },
    {
      id: 'sections',
      labelAr: 'جميع الأقسام',
      labelEn: 'All Sections',
      icon: <LayoutGrid className="h-4 w-4 text-slate-200" />,
      accent: 'bg-white/10',
      action: () => onNavigateTab('sections'),
    },
    ...(onToggleLang
      ? [
          {
            id: 'language',
            labelAr: 'لغة',
            labelEn: 'Language',
            badge: isAr ? 'العربية' : 'English',
            icon: <Globe className="h-4 w-4 text-cyan-300" />,
            accent: 'bg-cyan-500/15',
            action: () => onToggleLang(),
          },
        ]
      : []),
    {
      id: 'settings',
      labelAr: 'الإعدادات',
      labelEn: 'Settings',
      icon: <Settings className="h-4 w-4 text-slate-200" />,
      accent: 'bg-white/10',
      action: () => onOpenSubView('settings'),
    },
  ];

  const isSaDrawer = Boolean(profile?.isSuperAdmin || (wallet as (WalletSummary & { isSuperAdmin?: boolean }) | null)?.isSuperAdmin);
  if (profile?.isAdmin || isSaDrawer) {
    menuRows.unshift({
      id: 'super-admin',
      labelAr: 'السوبر أدمن والرقابة',
      labelEn: 'Super Admin & Audit',
      badge: profile?.isAdmin ? (isAr ? 'رقابة المالك' : 'Owner') : (isAr ? '100T' : '100T'),
      icon: <Shield className="h-4 w-4 text-sky-300" />,
      accent: 'bg-sky-500/20',
      action: () => onOpenSubView('super-admin'),
    });
  }
  if (profile?.isAdmin) {
    menuRows.unshift({
      id: 'admin',
      labelAr: 'غرفة التحكم والإدارة',
      labelEn: 'Admin Control Room',
      badge: isAr ? 'المالك' : 'Owner',
      icon: <Crown className="h-4 w-4 text-[#FDE68A]" />,
      accent: 'bg-[#D4AF37]/25',
      action: () => onOpenSubView('admin'),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex-1 bg-[#2A0610]/55 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative w-[84%] max-w-[360px] h-full bg-white border-s border-[#EADFE2] shadow-2xl flex flex-col overflow-hidden">
        {/* Royal Burgundy Banner Header */}
        <div className="relative p-5 pt-6 tafran-burgundy-bar border-b border-[#E8C56E]/35">
          <button
            onClick={onClose}
            aria-label={isAr ? 'إغلاق القائمة' : 'Close drawer'}
            className="absolute top-4 end-4 h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
          >
            <X className="h-4 w-4" />
          </button>

          {profile ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 pe-8">
                <div className="relative shrink-0">
                  <MediaAvatar
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    frameId={profile.frameId}
                    vipLevel={profile.vipLevel}
                    showCrown={Boolean(profile.vipLevel > 0 || profile.isAdmin || isSaDrawer)}
                    className="h-16 w-16 rounded-full object-cover shadow-lg"
                  />
                  {profile.vipLevel > 0 && (
                    <span className="absolute -bottom-1 inset-x-0 mx-auto w-fit rounded-full bg-gradient-to-l from-[#D4AF37] to-[#FFF2C4] px-2 py-0.5 text-[9px] font-black text-[#4A0B1C] shadow">
                      VIP {profile.vipLevel}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="text-lg font-extrabold text-white truncate">{profile.displayName}</h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#F7DF9B]/50 bg-black/25 px-2 py-0.5 text-[11px] font-mono font-bold text-[#FFE79E]">
                      <span>ID: {profile.tafranId}</span>
                    </div>
                    {(profile.isOwner || profile.isAdmin || profile.tafranId === '100001') && (
                      <span className="inline-flex items-center gap-0.5 rounded-md border border-[#F7DF9B]/70 bg-[#C89222]/30 px-1.5 py-0.5 text-[9px] font-black text-[#FFF7E0]">
                        <Crown className="h-2.5 w-2.5 text-[#F7DF9B]" />
                        مالك التطبيق
                      </span>
                    )}
                    {isSaDrawer && !(profile.isOwner || profile.isAdmin || profile.tafranId === '100001') && (
                      <span className="inline-flex items-center gap-0.5 rounded-md border border-sky-200/80 bg-sky-500/80 px-1.5 py-0.5 text-[9px] font-black text-white">
                        <Shield className="h-2.5 w-2.5" />
                        سوبر أدمن
                      </span>
                    )}
                    {(wallet?.badges || profile.badges || []).slice(0, 2).map((b) => (
                      <span key={b} className="rounded-md border border-[#FFE28A]/45 bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-[#FFE28A]">
                        {b}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded-md bg-white/15 text-white px-1.5 py-0.5">Lv.{profile.level}</span>
                    <span className="rounded-md bg-[#C89222]/30 text-[#FFF7E0] px-1.5 py-0.5">
                      VIP{Math.min(5, Math.max(1, profile.vipLevel || 1))}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/15 text-[#FFE79E] px-1.5 py-0.5 font-mono">
                      <Coins className="h-3 w-3" />
                      {wallet ? formatCompactCoins(wallet.balance) : '0'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-center">
                <div>
                  <p className="font-mono text-sm font-black text-white">{profile.winsCount || 0}</p>
                  <p className="text-[10px] text-white/75">{isAr ? 'إعجاب / فوز' : 'Wins'}</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-black text-white">{profile.followersCount || 0}</p>
                  <p className="text-[10px] text-white/75">{isAr ? 'زائر / متابع' : 'Followers'}</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-black text-white">{profile.followingCount || 0}</p>
                  <p className="text-[10px] text-white/75">{isAr ? 'أتابع' : 'Following'}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pe-8">
              <div className="flex items-center gap-3">
                <img src={BRAND_ASSETS.logo} alt="طفران شات" className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#F7DF9B]" />
                <div>
                  <h2 className="text-base font-extrabold text-[#FFE79E]">{isAr ? 'طفران شات' : 'Tafran Chat'}</h2>
                  <p className="text-[11px] text-white/80">{isAr ? 'سجّل دخولك لفتح جميع المميزات' : 'Sign in to unlock everything'}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onSignIn();
                }}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-l from-[#E8C56E] to-[#FFF2C4] text-xs font-black text-[#4A0B1C] shadow"
              >
                {isAr ? 'تسجيل الدخول بحساب Google' : 'Sign in with Google'}
              </button>
            </div>
          )}
        </div>

        {/* Prominent Download & Install CTA */}
        <div className="px-3 pt-3">
          <PWAInstallButton lang={lang} variant="card" />
        </div>

        {/* Ordered Menu List on Crisp White */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-1 bg-white">
          {menuRows.map((row) => (
            <button
              key={row.id}
              onClick={() => {
                sfx.tap();
                onClose();
                row.action();
              }}
              className="w-full min-h-[46px] rounded-2xl px-3 flex items-center justify-between gap-3 hover:bg-[#FDF4F6] active:bg-[#F5E5EA] transition text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-8 w-8 rounded-xl bg-[#6E142C] text-white flex items-center justify-center shrink-0">
                  {row.icon}
                </span>
                <span className="text-sm font-bold text-[#1E1115] truncate">
                  {isAr ? row.labelAr : row.labelEn}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {row.badge && (
                  <span className="rounded-full bg-[#FDF4F6] border border-[#E5CCD4] px-2.5 py-0.5 text-[10px] font-black text-[#6E142C]">
                    {row.badge}
                  </span>
                )}
                <Chevron className="h-4 w-4 text-[#9C828B]" />
              </div>
            </button>
          ))}
        </div>

        {/* Footer Sign Out */}
        {profile && (
          <div className="p-3 border-t border-[#EADFE2] bg-[#FBF8F9]">
            <button
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="w-full min-h-[42px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              {isAr ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
