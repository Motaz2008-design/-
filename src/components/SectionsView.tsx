import React from 'react';
import {
  Award,
  Building2,
  CalendarDays,
  ChevronLeft,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  MessageCircle,
  Mic,
  Shield,
  ShoppingBag,
  Trophy,
  Wallet,
} from 'lucide-react';
import { formatCoins } from '../data/catalog';
import type { EconomyOverview, Language, NavTab, SubView, UserProfile, WalletSummary } from '../types';

interface SectionsViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  economy: EconomyOverview | null;
  onOpenSubView: (view: SubView) => void;
  onNavigateTab: (tab: NavTab) => void;
}

export const SectionsView: React.FC<SectionsViewProps> = ({
  lang,
  profile,
  wallet,
  economy,
  onOpenSubView,
  onNavigateTab,
}) => {
  const isAr = lang === 'ar';

  const sections: Array<{
    key: string;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    icon: React.ReactNode;
    onClick: () => void;
    highlight?: boolean;
  }> = [
    {
      key: 'wallet',
      titleAr: 'المحفظة والتحويل الفوري',
      titleEn: 'Wallet & Transfers',
      descAr: 'تحويل الكونز عبر الآيدي وسجل العمليات',
      descEn: 'Instant ID transfers and transaction ledger',
      icon: <Wallet className="h-6 w-6" />,
      onClick: () => onOpenSubView('wallet'),
      highlight: true,
    },
    {
      key: 'vip',
      titleAr: 'نظام VIP (1 – 10)',
      titleEn: 'VIP Tiers (1 – 10)',
      descAr: 'المزايا، الإطارات الملكية، والدخوليات',
      descEn: 'Royal frames, entrances, and perks',
      icon: <Crown className="h-6 w-6" />,
      onClick: () => onOpenSubView('vip'),
      highlight: true,
    },
    {
      key: 'aristocracy',
      titleAr: 'الأرستقراطية الملكية',
      titleEn: 'Aristocracy',
      descAr: 'فيكونت حتى سوبر كوزموس وحزم الأربعاء والجمعة',
      descEn: 'Viscount to Super Cosmos & timed diamond packs',
      icon: <Crown className="h-6 w-6" />,
      onClick: () => onOpenSubView('aristocracy'),
      highlight: true,
    },
    {
      key: 'svip',
      titleAr: 'نظام VIP (1 – 5)',
      titleEn: 'VIP (1 – 5)',
      descAr: 'الغزال البرونزي، الذئب الأزرق، الصقر الزمردي، النمر الذهبي، والأسد الملكي',
      descEn: '5 exclusive royal tiers with frames, bubbles & daily coins',
      icon: <Award className="h-6 w-6" />,
      onClick: () => onOpenSubView('svip'),
      highlight: true,
    },
    {
      key: 'match',
      titleAr: 'المطابقة والاكتشاف',
      titleEn: 'Match & Discover',
      descAr: 'خريطة المتصلين، دردشة إخفائية، وإذاعة العالم',
      descEn: 'Online cluster, anonymous chat & radio',
      icon: <Mic className="h-6 w-6" />,
      onClick: () => onOpenSubView('match'),
    },
    {
      key: 'family',
      titleAr: 'العائلات والمجموعات',
      titleEn: 'Families & Groups',
      descAr: 'انضم للعائلات النشطة وشارك في التحديات',
      descEn: 'Active families, flags & clans',
      icon: <Building2 className="h-6 w-6" />,
      onClick: () => onOpenSubView('family'),
    },
    {
      key: 'medals',
      titleAr: 'الميداليات والأوسمة',
      titleEn: 'Medals & Honors',
      descAr: 'الأوسمة الملكية وإنجازات الحساب',
      descEn: 'Royal honor badges & achievements',
      icon: <Trophy className="h-6 w-6" />,
      onClick: () => onOpenSubView('medals'),
    },
    {
      key: 'first-recharge',
      titleAr: 'أول عملية شحن (+500%)',
      titleEn: 'First Recharge Bonus',
      descAr: 'عرض حصري بمكافآت كونز مضاعفة',
      descEn: 'Exclusive first recharge bonus packs',
      icon: <Gift className="h-6 w-6" />,
      onClick: () => onOpenSubView('first-recharge'),
      highlight: true,
    },
    {
      key: 'store',
      titleAr: 'المتجر والشحن',
      titleEn: 'Store & Recharge',
      descAr: 'باقات الكونز الافتراضية والإكسسوارات',
      descEn: 'Virtual COINS packages and store items',
      icon: <ShoppingBag className="h-6 w-6" />,
      onClick: () => onOpenSubView('store'),
    },
    {
      key: 'gifts',
      titleAr: 'متجر الهدايا',
      titleEn: 'Gift Store',
      descAr: 'هدايا كلاسيكية وملكية وأسطورية للغرف',
      descEn: 'Classic, royal, and legendary room gifts',
      icon: <Gift className="h-6 w-6" />,
      onClick: () => onOpenSubView('gifts'),
    },
    {
      key: 'agencies',
      titleAr: 'الوكالات المعتمدة',
      titleEn: 'Agencies',
      descAr: 'دوري الوكالات وتقديم طلب وكالة جديدة',
      descEn: 'Verified agencies and applications',
      icon: <Building2 className="h-6 w-6" />,
      onClick: () => onOpenSubView('agencies'),
    },
    {
      key: 'hosts',
      titleAr: 'المضيفون',
      titleEn: 'Hosts',
      descAr: 'تقديم طلب الانضمام كمضيف صوتي معتمد',
      descEn: 'Apply to become a verified host',
      icon: <Mic className="h-6 w-6" />,
      onClick: () => onOpenSubView('hosts'),
    },
    {
      key: 'competitions',
      titleAr: 'المسابقات والبطولات',
      titleEn: 'Competitions',
      descAr: 'تحديات يومية وأسبوعية بجوائز كونز',
      descEn: 'Daily and weekly contests',
      icon: <Trophy className="h-6 w-6" />,
      onClick: () => onOpenSubView('competitions'),
    },
    {
      key: 'events',
      titleAr: 'الفعاليات والسهرات',
      titleEn: 'Events',
      descAr: 'جدول السهرات الرسمية والحفلات القادمة',
      descEn: 'Official platform events schedule',
      icon: <CalendarDays className="h-6 w-6" />,
      onClick: () => onOpenSubView('events'),
    },
    {
      key: 'leaderboards',
      titleAr: 'التصنيف والمتصدرون',
      titleEn: 'Leaderboards',
      descAr: 'ترتيب الأعضاء والوكالات واللاعبين',
      descEn: 'Top members, agencies, and players',
      icon: <Award className="h-6 w-6" />,
      onClick: () => onOpenSubView('leaderboards'),
    },
    {
      key: 'games',
      titleAr: 'صالة الألعاب',
      titleEn: 'Games Hub',
      descAr: 'القط الجشع · الكيرم · الدومينو · الجاكرو',
      descEn: 'Greedy Cat · Carrom · Domino · Jackaroo',
      icon: <Gamepad2 className="h-6 w-6" />,
      onClick: () => onNavigateTab('games'),
    },
    {
      key: 'messages',
      titleAr: 'الرسائل والإشعارات',
      titleEn: 'Messages & Alerts',
      descAr: 'المحادثات الخاصة وإشعارات الحساب',
      descEn: 'Direct messages and notifications',
      icon: <MessageCircle className="h-6 w-6" />,
      onClick: () => onOpenSubView('messages'),
    },
  ];

  if (profile?.isAdmin) {
    sections.unshift({
      key: 'admin',
      titleAr: 'لوحة التحكم والإدارة',
      titleEn: 'Admin Console',
      descAr: 'شحن الأيدي، تغيير آيديهات الأعضاء، وإدارة VIP',
      descEn: 'Recharge IDs, edit member IDs, and VIP tiers',
      icon: <Shield className="h-6 w-6" />,
      onClick: () => onOpenSubView('admin'),
      highlight: true,
    });
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E1115]">
            {isAr ? 'الأقسام الرئيسية' : 'Main Sections'}
          </h1>
          <p className="mt-1 text-sm text-[#6A4F58]">
            {isAr
              ? 'جميع خدمات طفران شات منظمة في واجهة واحدة سريعة.'
              : 'All Tafran Chat services organized in one dedicated view.'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#C89222]/35 bg-[#FDF4F6] px-4 py-2.5 flex items-center gap-2.5 w-fit shadow-xs">
          <Coins className="h-5 w-5 text-[#8A5B09] shrink-0" />
          <div className="text-xs">
            <p className="text-[#6A4F58] font-semibold">{profile ? (isAr ? 'رصيدك الحالي' : 'Balance') : (isAr ? 'الخزينة المركزية' : 'Reserve')}</p>
            <p className="font-mono font-black text-[#6E142C] tabular-nums">
              {profile && wallet
                ? formatCoins(wallet.balance)
                : economy
                  ? formatCoins(economy.totalSupply)
                  : '10,000,000,000,000'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sections.map((item) => (
          <button
            key={item.key}
            onClick={item.onClick}
            className={`group flex items-center justify-between gap-4 rounded-2xl border p-5 text-start transition hover:-translate-y-0.5 shadow-[0_2px_10px_rgba(110,20,44,0.05)] ${
              item.highlight
                ? 'border-[#6E142C]/25 bg-[#FDF4F6] hover:border-[#6E142C]/55'
                : 'border-[#EADFE2] bg-white hover:border-[#6E142C]/35'
            }`}
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                  item.highlight
                    ? 'bg-[#6E142C] text-[#FFE28A]'
                    : 'bg-[#F6EEF1] text-[#6E142C]'
                }`}
              >
                {item.icon}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#1E1115] truncate">
                  {isAr ? item.titleAr : item.titleEn}
                </h2>
                <p className="mt-1 text-xs text-[#6A4F58] line-clamp-2">
                  {isAr ? item.descAr : item.descEn}
                </p>
              </div>
            </div>
            <ChevronLeft
              className={`h-5 w-5 text-[#8E757E] group-hover:text-[#6E142C] shrink-0 transition ${
                isAr ? '' : 'rotate-180'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
};
