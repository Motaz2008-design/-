import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Coins,
  Crown,
  DoorOpen,
  EyeOff,
  HelpCircle,
  IdCard,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  VolumeX,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AVATAR_FRAMES,
  BRAND_ASSETS,
  VIP_PERKS_META,
  VIP_THEMES_1_5,
  type VipPerkKey,
  type VipThemeVisual,
} from '../data/catalog';
import { sfx } from '../lib/sound';
import { MediaAvatar } from './MediaAvatar';
import { SupporterCardsSection } from './SupporterCardsSection';
import type { Language, UserProfile, VipTierConfig, WalletSummary } from '../types';

interface VipShowcaseViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  vipTiers?: VipTierConfig[];
  onBack: () => void;
  onOpenWallet: () => void;
  onSignIn?: () => void;
  onPurchaseVip?: (level: number) => Promise<{ ok?: boolean; error?: string }>;
  onClaimVipDaily?: () => Promise<{ ok?: boolean; reward?: string; error?: string }>;
}

const PERK_ICONS: Record<VipPerkKey, React.ReactNode> = {
  icon: <Award className="h-6 w-6" />,
  headframe: <Crown className="h-6 w-6" />,
  entrance: <Wand2 className="h-6 w-6" />,
  bubble: <MessageCircle className="h-6 w-6" />,
  namecard: <IdCard className="h-6 w-6" />,
  daily_coins: <Coins className="h-6 w-6" />,
  anti_mute: <VolumeX className="h-6 w-6" />,
  stealth_entry: <DoorOpen className="h-6 w-6" />,
  hide_rank: <EyeOff className="h-6 w-6" />,
  anti_kick: <ShieldCheck className="h-6 w-6" />,
  global_broadcast: <Volume2 className="h-6 w-6" />,
};

type SkinPreviewKind = 'badge' | 'frame' | 'bubble' | 'entrance' | 'namecard';

const VIP_SHOWCASE_ALL: VipThemeVisual[] = [
  ...VIP_THEMES_1_5,
  {
    level: 6,
    labelShort: 'VIP6',
    animalAr: 'سيد اللهب الذهبي',
    animalEn: 'Golden Flame Lord',
    priceCoins: 12_000_000,
    dailyCoins: 2_500_000,
    crestImage: '/assets/vip/vip4.jpg',
    primaryHex: '#FB923C',
    secondaryHex: '#EA580C',
    borderHex: '#FDE68A',
    glowRgba: 'rgba(251,146,60,0.55)',
    bgPage: 'from-[#3B1808] via-[#121A30] to-[#070D19]',
    bgPanel: 'from-[#2F160A]/95 to-[#0D1527]/95',
    bgTile: 'from-[#4A200C]/90 to-[#141A2E]/95',
    badgeGrad: 'from-[#9A3412] via-[#EA580C] to-[#F59E0B]',
    bubbleGrad: 'from-[#EA580C]/90 via-[#9A3412]/85 to-[#2D0F07]/95',
    ribbonGrad: 'from-[#431407] via-[#C2410C] to-[#B45309]',
    textAccent: '#FED7AA',
    perksKeys: VIP_THEMES_1_5[4].perksKeys,
  },
  {
    level: 7,
    labelShort: 'VIP7',
    animalAr: 'ملك الأرجوان',
    animalEn: 'Amethyst King',
    priceCoins: 20_000_000,
    dailyCoins: 4_000_000,
    crestImage: '/assets/vip/vip3.jpg',
    primaryHex: '#C084FC',
    secondaryHex: '#7C3AED',
    borderHex: '#E9D5FF',
    glowRgba: 'rgba(168,85,247,0.55)',
    bgPage: 'from-[#2E1065] via-[#111A33] to-[#070D19]',
    bgPanel: 'from-[#26114B]/95 to-[#0D1527]/95',
    bgTile: 'from-[#3B1B75]/90 to-[#12192E]/95',
    badgeGrad: 'from-[#581C87] via-[#7C3AED] to-[#C084FC]',
    bubbleGrad: 'from-[#7C3AED]/90 via-[#581C87]/88 to-[#1E0B3B]/95',
    ribbonGrad: 'from-[#2E1065] via-[#7E22CE] to-[#4C1D95]',
    textAccent: '#E9D5FF',
    perksKeys: VIP_THEMES_1_5[4].perksKeys,
  },
  {
    level: 8,
    labelShort: 'VIP8',
    animalAr: 'الإمبراطور الذهبي',
    animalEn: 'Golden Emperor',
    priceCoins: 35_000_000,
    dailyCoins: 7_500_000,
    crestImage: '/assets/vip/vip5.jpg',
    primaryHex: '#FCD34D',
    secondaryHex: '#B45309',
    borderHex: '#FEF08A',
    glowRgba: 'rgba(250,204,21,0.55)',
    bgPage: 'from-[#3F2E0A] via-[#101C36] to-[#070D19]',
    bgPanel: 'from-[#342508]/95 to-[#0B1324]/95',
    bgTile: 'from-[#52390B]/90 to-[#101B33]/95',
    badgeGrad: 'from-[#78350F] via-[#D4AF37] to-[#FEF08A]',
    bubbleGrad: 'from-[#B45309]/92 via-[#78350F]/88 to-[#271403]/95',
    ribbonGrad: 'from-[#451A03] via-[#D4AF37] to-[#854D0E]',
    textAccent: '#FEF08A',
    perksKeys: VIP_THEMES_1_5[4].perksKeys,
  },
  {
    level: 9,
    labelShort: 'VIP9',
    animalAr: 'أسطورة الملوك',
    animalEn: 'Legend of Kings',
    priceCoins: 60_000_000,
    dailyCoins: 12_000_000,
    crestImage: '/assets/vip/vip5.jpg',
    primaryHex: '#FDE68A',
    secondaryHex: '#DC2626',
    borderHex: '#FDE68A',
    glowRgba: 'rgba(253,230,138,0.65)',
    bgPage: 'from-[#4A0E24] via-[#151D3B] to-[#070D19]',
    bgPanel: 'from-[#3B0D1D]/95 to-[#0B1324]/95',
    bgTile: 'from-[#5B132C]/90 to-[#141C35]/95',
    badgeGrad: 'from-[#991B1B] via-[#D4AF37] to-[#7C3AED]',
    bubbleGrad: 'from-[#991B1B]/90 via-[#B45309]/85 to-[#3B0764]/92',
    ribbonGrad: 'from-[#450A0A] via-[#D4AF37] to-[#581C87]',
    textAccent: '#FEF3C7',
    perksKeys: VIP_THEMES_1_5[4].perksKeys,
  },
];

export const VipShowcaseView: React.FC<VipShowcaseViewProps> = ({
  lang,
  profile,
  wallet,
  vipTiers,
  onBack,
  onOpenWallet,
  onSignIn,
  onPurchaseVip,
  onClaimVipDaily,
}) => {
  const isAr = lang === 'ar';
  const currentVip = Math.min(5, Math.max(0, profile?.vipLevel || 0));
  const [selectedLevel, setSelectedLevel] = useState<number>(Math.max(1, Math.min(5, currentVip || 1)));
  const [selectedPerk, setSelectedPerk] = useState<VipPerkKey | null>(null);
  const [skinPreview, setSkinPreview] = useState<SkinPreviewKind | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showConfirmBuy, setShowConfirmBuy] = useState(false);
  const [busyBuy, setBusyBuy] = useState(false);
  const [busyClaim, setBusyClaim] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const theme: VipThemeVisual = useMemo(
    () => VIP_SHOWCASE_ALL.find((t) => t.level === selectedLevel) || VIP_SHOWCASE_ALL[0],
    [selectedLevel],
  );
  const isPreviewOnlyTier = theme.level > 5;

  const serverTier = useMemo(
    () => vipTiers?.find((t) => t.level === selectedLevel),
    [vipTiers, selectedLevel],
  );

  const priceCoins = serverTier?.requiredPoints ?? theme.priceCoins;
  const dailyCoins = serverTier?.dailyBonusCoins ?? theme.dailyCoins;
  const frameObj = AVATAR_FRAMES.find((f) => f.id === `vip-${theme.level}-${theme.level === 1 ? 'bronze' : theme.level === 2 ? 'sapphire' : theme.level === 3 ? 'emerald' : theme.level === 4 ? 'gold' : 'crimson'}`) || AVATAR_FRAMES[1];
  const userBalance = wallet ? BigInt(wallet.balance || '0') : 0n;
  const canAfford = userBalance >= BigInt(priceCoins);

  const remainingDays = useMemo(() => {
    if (!profile?.vipExpiresAt) return null;
    const diff = new Date(profile.vipExpiresAt).getTime() - Date.now();
    if (diff <= 0) return 0;
    return Math.ceil(diff / (24 * 60 * 60 * 1000));
  }, [profile?.vipExpiresAt]);

  const showMsg = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleConfirmPurchase = async () => {
    if (!profile) {
      onSignIn?.();
      return;
    }
    if (!onPurchaseVip) return;
    setBusyBuy(true);
    try {
      const res = await onPurchaseVip(theme.level);
      if (res.ok) {
        sfx.win();
        setShowConfirmBuy(false);
        showMsg(
          'ok',
          isAr
            ? `مبروك! تم تفعيل VIP ${theme.level} (${theme.animalAr}) لمدة 30 يوماً!`
            : `VIP ${theme.level} (${theme.animalEn}) activated for 30 days!`,
        );
      } else {
        showMsg('err', res.error || (isAr ? 'تعذر تفعيل VIP.' : 'Could not activate VIP.'));
      }
    } finally {
      setBusyBuy(false);
    }
  };

  const handleDailyClaim = async () => {
    if (!onClaimVipDaily || busyClaim) return;
    setBusyClaim(true);
    try {
      const res = await onClaimVipDaily();
      if (res.ok) {
        sfx.win();
        showMsg(
          'ok',
          isAr
            ? `تم استلام +${Number(res.reward || dailyCoins).toLocaleString('en-US')} كونز مكافأة VIP اليومية!`
            : `Claimed +${Number(res.reward || dailyCoins).toLocaleString('en-US')} daily VIP coins!`,
        );
      } else {
        showMsg('err', res.error || (isAr ? 'تم استلام مكافأة اليوم بالفعل.' : 'Already claimed today.'));
      }
    } finally {
      setBusyClaim(false);
    }
  };

  const ctaLabel =
    currentVip === theme.level
      ? isAr
        ? 'تجديد 30 يوم'
        : 'Renew 30d'
      : currentVip > theme.level
        ? isAr
          ? 'تفعيل'
          : 'Switch'
        : currentVip > 0
          ? isAr
            ? 'ترقية'
            : 'Upgrade'
          : isAr
            ? 'تحويل'
            : 'Activate';

  return (
    <div
      className={`w-full rounded-3xl bg-gradient-to-b ${theme.bgPage} border overflow-hidden transition-colors duration-300 pb-24`}
      style={{ borderColor: `${theme.borderHex}44` }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
      <div className="px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 border border-white/15 flex items-center justify-center text-white hover:bg-black/55 transition"
          aria-label={isAr ? 'رجوع' : 'Back'}
        >
          <ArrowRight className={`h-5 w-5 ${isAr ? '' : 'rotate-180'}`} />
        </button>

        <h1 className="text-xl sm:text-2xl font-black tracking-wide" style={{ color: '#FDE68A' }}>
          VIP
        </h1>

        <button
          type="button"
          onClick={() => {
            sfx.tap();
            setShowHelp(true);
          }}
          className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 border border-white/15 flex items-center justify-center text-white hover:bg-black/55 transition"
          aria-label={isAr ? 'شرح النظام' : 'VIP Info'}
        >
          <HelpCircle className="h-5 w-5" />
        </button>
      </div>

      {/* VIP 1–9 Scrollable Selector Tabs */}
      <div className="px-3 sm:px-6 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-2xl mx-auto pb-1">
          {VIP_SHOWCASE_ALL.map((t) => {
            const active = t.level === selectedLevel;
            return (
              <button
                key={t.level}
                type="button"
                onClick={() => {
                  sfx.tap();
                  setSelectedLevel(t.level);
                }}
                className="relative min-h-[40px] min-w-[60px] px-3 shrink-0 rounded-xl text-xs sm:text-sm font-black tracking-tight transition whitespace-nowrap"
                style={{
                  color: active ? '#FFF7E0' : 'rgba(255,255,255,0.58)',
                  background: active
                    ? `linear-gradient(180deg, ${t.primaryHex}55, ${t.secondaryHex}66)`
                    : 'rgba(0,0,0,0.28)',
                  borderBottom: active ? `2px solid ${t.borderHex}` : '2px solid transparent',
                }}
              >
                {t.labelShort}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Feedback Toast */}
      {feedback && (
        <div className="px-4 sm:px-6 pb-3">
          <div
            className={`max-w-2xl mx-auto rounded-2xl border px-4 py-2.5 text-center text-xs font-bold ${
              feedback.kind === 'ok'
                ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-100'
                : 'border-rose-400/50 bg-rose-500/18 text-rose-100'
            }`}
          >
            {feedback.text}
          </div>
        </div>
      )}

      {/* Hero Pedestal Showcase */}
      <div className="px-4 sm:px-6 pb-5">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Crest Pedestal */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center relative py-2">
            <div
              className="relative h-56 w-56 sm:h-64 sm:w-64 rounded-full overflow-hidden border-2 transition-all duration-300"
              style={{
                borderColor: theme.borderHex,
                boxShadow: `0 18px 55px ${theme.glowRgba}`,
              }}
            >
              <img
                src={theme.crestImage}
                alt={`VIP ${theme.level} ${theme.animalEn}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            </div>
            {/* Pedestal Plinth */}
            <div
              className="mt-[-18px] h-5 w-48 sm:w-56 rounded-full opacity-90"
              style={{
                background: `radial-gradient(ellipse at center, ${theme.borderHex}66 0%, #060504 72%)`,
                boxShadow: `0 10px 30px ${theme.glowRgba}`,
              }}
            />
            <p className="mt-2 text-xs font-bold" style={{ color: theme.textAccent }}>
              VIP {theme.level} · {isAr ? theme.animalAr : theme.animalEn}
            </p>
          </div>

          {/* User Status Panel */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-start gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`h-16 w-16 rounded-full overflow-hidden bg-[#060504] shrink-0 ${frameObj.ringClass}`}>
                <MediaAvatar
                  src={profile?.avatarUrl || BRAND_ASSETS.logo}
                  alt={profile?.displayName || 'VIP'}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-base font-black text-white truncate">
                  {profile ? profile.displayName : isAr ? 'زائر طفران شات' : 'Guest'}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  {currentVip > 0
                    ? isAr
                      ? `مستواك الحالي: VIP ${currentVip}${remainingDays !== null ? ` · متبقي ${remainingDays} يوم` : ''}`
                      : `Active: VIP ${currentVip}${remainingDays !== null ? ` · ${remainingDays}d left` : ''}`
                    : isAr
                      ? 'لم تحصل على VIP بعد، تعال وجرّب'
                      : 'No active VIP yet — unlock now'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white border"
                style={{
                  background: `linear-gradient(90deg, ${theme.secondaryHex}55, rgba(0,0,0,0.45))`,
                  borderColor: `${theme.borderHex}55`,
                }}
              >
                <Crown className="h-3.5 w-3.5" style={{ color: theme.primaryHex }} />
                {isAr ? `الخاص بي VIP: ${currentVip > 0 ? `VIP${currentVip}` : 'غير مفعل'}` : `My VIP: ${currentVip > 0 ? `VIP${currentVip}` : 'None'}`}
              </span>

              {currentVip >= 1 && onClaimVipDaily && (
                <button
                  type="button"
                  disabled={busyClaim}
                  onClick={() => void handleDailyClaim()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#B45309] px-4 text-xs font-black text-[#060504] hover:brightness-110 disabled:opacity-60 transition"
                >
                  <Coins className="h-3.5 w-3.5" />
                  {busyClaim
                    ? '...'
                    : isAr
                      ? `استلم عملات اليوم (+${dailyCoins.toLocaleString('en-US')})`
                      : `Claim Daily (+${dailyCoins.toLocaleString('en-US')})`}
                </button>
              )}
            </div>

            {wallet && (
              <p className="text-xs text-slate-300 font-mono tabular-nums">
                {isAr ? 'رصيدك الحالي:' : 'Balance:'}{' '}
                <strong style={{ color: theme.textAccent }}>
                  {BigInt(wallet.balance || '0').toLocaleString('en-US')}
                </strong>{' '}
                {isAr ? 'كونز' : 'COINS'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container: Exclusive Skin + Exclusive Perks */}
      <div className="px-3 sm:px-6 space-y-6 max-w-5xl mx-auto">
        {/* SECTION 1: سكن حصري (Exclusive Skin) */}
        <section
          className={`rounded-3xl border-2 bg-gradient-to-b ${theme.bgPanel} p-4 sm:p-6 space-y-4`}
          style={{
            borderColor: `${theme.borderHex}77`,
            boxShadow: `0 12px 40px rgba(0,0,0,0.45), inset 0 1px 0 ${theme.borderHex}44`,
          }}
        >
          <div className="flex items-center justify-center gap-3">
            <span className="h-px flex-1 max-w-20" style={{ background: `linear-gradient(90deg, transparent, ${theme.borderHex})` }} />
            <h2 className="text-lg sm:text-xl font-black" style={{ color: theme.textAccent }}>
              {isAr ? 'سكن حصري' : 'Exclusive Skins'}
            </h2>
            <span className="h-px flex-1 max-w-20" style={{ background: `linear-gradient(270deg, transparent, ${theme.borderHex})` }} />
          </div>

          {/* Asymmetric Grid faithful to screenshots */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Tall Featured Card: إطار الصورة الرمزية VIP */}
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSkinPreview('frame');
              }}
              className={`row-span-2 rounded-2xl border bg-gradient-to-b ${theme.bgTile} p-4 flex flex-col items-center justify-between gap-3 hover:brightness-110 transition min-h-[210px]`}
              style={{ borderColor: `${theme.borderHex}44` }}
            >
              <div className="flex-1 flex items-center justify-center relative">
                <div
                  className="relative h-28 w-28 sm:h-32 sm:w-32 rounded-full p-1"
                  style={{
                    background: `conic-gradient(from 0deg, ${theme.borderHex}, ${theme.secondaryHex}, ${theme.primaryHex}, ${theme.borderHex})`,
                    boxShadow: `0 0 28px ${theme.glowRgba}`,
                  }}
                >
                  <div className="h-full w-full rounded-full overflow-hidden bg-[#060504] p-1">
                    <MediaAvatar
                      src={profile?.avatarUrl || theme.crestImage}
                      alt="VIP Frame"
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <Crown
                    className="absolute -top-3.5 left-1/2 -translate-x-1/2 h-7 w-7 drop-shadow-lg"
                    style={{ color: theme.borderHex }}
                  />
                </div>
              </div>
              <span className="text-xs sm:text-sm font-black" style={{ color: theme.textAccent }}>
                {isAr ? 'إطار الصورة الرمزية VIP' : 'VIP Avatar Frame'}
              </span>
            </button>

            {/* Card: شارة VIP */}
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSkinPreview('badge');
              }}
              className={`rounded-2xl border bg-gradient-to-b ${theme.bgTile} p-4 flex flex-col items-center justify-between gap-3 hover:brightness-110 transition min-h-[100px]`}
              style={{ borderColor: `${theme.borderHex}44` }}
            >
              <div className="flex-1 flex items-center justify-center">
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l ${theme.badgeGrad} border px-4 py-1.5 shadow-lg`}
                  style={{ borderColor: theme.borderHex }}
                >
                  <Crown className="h-3.5 w-3.5 text-[#FDE68A]" />
                  <span className="font-mono text-sm font-black text-white italic">VIP{theme.level}</span>
                </div>
              </div>
              <span className="text-xs font-black" style={{ color: theme.textAccent }}>
                {isAr ? 'شارة VIP' : 'VIP Badge'}
              </span>
            </button>

            {/* Card: فقاعة الدردشة VIP */}
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSkinPreview('bubble');
              }}
              className={`rounded-2xl border bg-gradient-to-b ${theme.bgTile} p-4 flex flex-col items-center justify-between gap-3 hover:brightness-110 transition min-h-[100px]`}
              style={{ borderColor: `${theme.borderHex}44` }}
            >
              <div className="flex-1 flex items-center justify-center">
                <div
                  className={`w-24 h-12 rounded-2xl bg-gradient-to-br ${theme.bubbleGrad} border shadow-lg flex items-center justify-center relative`}
                  style={{ borderColor: theme.borderHex }}
                >
                  <span className="text-[10px] font-bold text-white/95">{isAr ? 'أهلاً بالجميع' : 'Hello!'}</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full absolute -top-1 -end-1"
                    style={{ background: theme.borderHex }}
                  />
                </div>
              </div>
              <span className="text-xs font-black" style={{ color: theme.textAccent }}>
                {isAr ? 'فقاعة الدردشة VIP' : 'VIP Chat Bubble'}
              </span>
            </button>

            {/* Card: رسوم دخول VIP */}
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSkinPreview('entrance');
              }}
              className={`rounded-2xl border bg-gradient-to-b ${theme.bgTile} p-4 flex flex-col items-center justify-between gap-3 hover:brightness-110 transition min-h-[112px]`}
              style={{ borderColor: `${theme.borderHex}44` }}
            >
              <div className="flex-1 flex items-center justify-center w-full">
                <div
                  className={`w-full max-w-[180px] h-10 rounded-full bg-gradient-to-l ${theme.ribbonGrad} border px-2 flex items-center justify-between shadow-lg`}
                  style={{ borderColor: theme.borderHex }}
                >
                  <Crown className="h-4 w-4 text-[#FDE68A] shrink-0" />
                  <span className="text-[10px] font-black text-white truncate px-1">
                    {isAr ? 'دخولية ملكية' : 'VIP Entry'}
                  </span>
                  <img
                    src={theme.crestImage}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover border shrink-0"
                    style={{ borderColor: theme.borderHex }}
                  />
                </div>
              </div>
              <span className="text-xs font-black" style={{ color: theme.textAccent }}>
                {isAr ? 'رسوم دخول VIP' : 'VIP Entrance'}
              </span>
            </button>

            {/* Card: بطاقة الملف الشخصي VIP */}
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSkinPreview('namecard');
              }}
              className={`rounded-2xl border bg-gradient-to-b ${theme.bgTile} p-4 flex flex-col items-center justify-between gap-3 hover:brightness-110 transition min-h-[112px]`}
              style={{ borderColor: `${theme.borderHex}44` }}
            >
              <div className="flex-1 flex items-center justify-center w-full">
                <div className="flex items-center justify-center gap-1.5 w-full max-w-[180px]">
                  <span className="h-0.5 flex-1" style={{ background: `linear-gradient(90deg, transparent, ${theme.borderHex})` }} />
                  <div
                    className="h-10 w-10 rounded-full overflow-hidden border-2 shrink-0"
                    style={{ borderColor: theme.borderHex, boxShadow: `0 0 14px ${theme.glowRgba}` }}
                  >
                    <img src={theme.crestImage} alt="" className="h-full w-full object-cover" />
                  </div>
                  <span className="h-0.5 flex-1" style={{ background: `linear-gradient(270deg, transparent, ${theme.borderHex})` }} />
                </div>
              </div>
              <span className="text-xs font-black" style={{ color: theme.textAccent }}>
                {isAr ? 'بطاقة الملف الشخصي VIP' : 'VIP Profile Card'}
              </span>
            </button>
          </div>
        </section>

        {/* SECTION 2: امتياز حصري VIP (Exclusive Perks) */}
        <section
          className={`rounded-3xl border-2 bg-gradient-to-b ${theme.bgPanel} p-4 sm:p-6 space-y-5`}
          style={{
            borderColor: `${theme.borderHex}66`,
            boxShadow: `0 12px 40px rgba(0,0,0,0.45)`,
          }}
        >
          <div className="flex items-center justify-center gap-3">
            <span className="h-px flex-1 max-w-20" style={{ background: `linear-gradient(90deg, transparent, ${theme.borderHex})` }} />
            <h2 className="text-lg sm:text-xl font-black text-[#FDE68A]">
              {isAr ? `امتياز حصري VIP (${theme.perksKeys.length})` : `VIP Exclusive Perks (${theme.perksKeys.length})`}
            </h2>
            <span className="h-px flex-1 max-w-20" style={{ background: `linear-gradient(270deg, transparent, ${theme.borderHex})` }} />
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {theme.perksKeys.map((pk) => {
              const meta = VIP_PERKS_META[pk];
              return (
                <button
                  key={pk}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setSelectedPerk(pk);
                  }}
                  className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-white/5 transition text-center"
                >
                  <div
                    className={`h-16 w-16 sm:h-18 sm:w-18 rounded-2xl border bg-gradient-to-br ${theme.bgTile} flex items-center justify-center shadow-lg transition hover:scale-105`}
                    style={{
                      borderColor: `${theme.borderHex}66`,
                      color: '#FDE68A',
                      boxShadow: `0 6px 20px ${theme.glowRgba}`,
                    }}
                  >
                    {PERK_ICONS[pk]}
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold leading-tight text-[#FDE68A]/95">
                    {isAr ? `${meta.orderLabel ? `${meta.orderLabel} ` : ''}${meta.titleAr}` : meta.titleEn}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom Price & Action Bar inside container */}
        <div
          className="rounded-3xl border bg-black/55 backdrop-blur-md p-4 flex flex-wrap items-center justify-between gap-4"
          style={{ borderColor: `${theme.borderHex}55` }}
        >
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-full bg-gradient-to-br from-[#FDE68A] to-[#B45309] flex items-center justify-center text-[#060504] shadow">
              <Coins className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-xl sm:text-2xl font-black text-white tabular-nums leading-none">
                {priceCoins.toLocaleString('en-US')}
                <span className="text-xs font-bold text-slate-300 ms-1.5">
                  / {isAr ? '30 يوم' : '30 days'}
                </span>
              </p>
              <p className="text-[11px] mt-1" style={{ color: theme.textAccent }}>
                {isAr
                  ? `+${dailyCoins.toLocaleString('en-US')} كونز يومياً · ${theme.perksKeys.length} امتيازات`
                  : `+${dailyCoins.toLocaleString('en-US')} daily coins · ${theme.perksKeys.length} perks`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.tap();
              if (!profile) {
                onSignIn?.();
                return;
              }
              if (isPreviewOnlyTier) {
                showMsg('ok', isAr ? `رتبة ${theme.labelShort} (${theme.animalAr}) تُمنح عبر إدارة طفران شات أو شحن المحفظة الملكي.` : `${theme.labelShort} is granted by Tafran Admin.`);
                return;
              }
              setShowConfirmBuy(true);
            }}
            className="min-h-[48px] min-w-[140px] rounded-full bg-gradient-to-l from-[#FDE68A] via-[#D4AF37] to-[#B45309] px-7 text-sm font-black text-[#1A0E03] shadow-[0_6px_26px_rgba(212,175,55,0.45)] hover:brightness-110 active:scale-[0.98] transition"
          >
            {isPreviewOnlyTier ? (isAr ? 'قريباً · عبر الإدارة' : 'Via Admin') : ctaLabel}
          </button>
        </div>

        {/* Independent Supporter Cards (Lv.1 / Lv.10 / Lv.20 / Lv.30 / Lv.40) */}
        <SupporterCardsSection
          lang={lang}
          profile={profile}
          onSignIn={onSignIn}
        />
      </div>

      {/* Perk Detail Modal */}
      {selectedPerk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setSelectedPerk(null)}
        >
          <div
            className={`w-full max-w-sm rounded-3xl border-2 bg-gradient-to-b ${theme.bgPanel} p-6 text-center space-y-3`}
            style={{ borderColor: theme.borderHex }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto h-16 w-16 rounded-2xl border flex items-center justify-center"
              style={{ borderColor: theme.borderHex, color: '#FDE68A', background: 'rgba(0,0,0,0.35)' }}
            >
              {PERK_ICONS[selectedPerk]}
            </div>
            <h3 className="text-lg font-black text-white">
              {isAr ? VIP_PERKS_META[selectedPerk].titleAr : VIP_PERKS_META[selectedPerk].titleEn}
            </h3>
            <p className="text-xs leading-relaxed text-slate-200">
              {isAr ? VIP_PERKS_META[selectedPerk].descAr : VIP_PERKS_META[selectedPerk].descEn}
            </p>
            <button
              type="button"
              onClick={() => setSelectedPerk(null)}
              className="w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
            >
              {isAr ? 'حسناً' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Skin Live Preview Modal */}
      {skinPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setSkinPreview(null)}
        >
          <div
            className={`w-full max-w-sm rounded-3xl border-2 bg-gradient-to-b ${theme.bgPanel} p-6 space-y-4 text-center`}
            style={{ borderColor: theme.borderHex }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-black" style={{ color: theme.textAccent }}>
                {skinPreview === 'frame' && (isAr ? 'معاينة إطار الصورة الرمزية' : 'Frame Preview')}
                {skinPreview === 'badge' && (isAr ? 'معاينة شارة VIP' : 'Badge Preview')}
                {skinPreview === 'bubble' && (isAr ? 'معاينة فقاعة الدردشة' : 'Chat Bubble Preview')}
                {skinPreview === 'entrance' && (isAr ? 'معاينة رسوم الدخول' : 'Entrance Preview')}
                {skinPreview === 'namecard' && (isAr ? 'معاينة بطاقة الملف الشخصي' : 'Nameplate Preview')}
              </span>
              <button onClick={() => setSkinPreview(null)} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-5 rounded-2xl bg-black/40 border border-white/10 flex flex-col items-center justify-center gap-3 px-4">
              {skinPreview === 'frame' && (
                <div
                  className="relative h-32 w-32 rounded-full p-1.5"
                  style={{
                    background: `conic-gradient(from 0deg, ${theme.borderHex}, ${theme.secondaryHex}, ${theme.primaryHex}, ${theme.borderHex})`,
                    boxShadow: `0 0 36px ${theme.glowRgba}`,
                  }}
                >
                  <div className="h-full w-full rounded-full overflow-hidden bg-[#060504] p-1">
                    <MediaAvatar
                      src={profile?.avatarUrl || BRAND_ASSETS.logo}
                      alt="Preview"
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                </div>
              )}
              {skinPreview === 'badge' && (
                <div className="inline-flex items-center gap-2">
                  <span className="text-sm font-black text-white">{profile?.displayName || 'طفران'}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-l ${theme.badgeGrad} border px-3 py-1 font-mono text-xs font-black text-white italic`}
                    style={{ borderColor: theme.borderHex }}
                  >
                    <Crown className="h-3.5 w-3.5 text-[#FDE68A]" /> VIP{theme.level}
                  </span>
                </div>
              )}
              {skinPreview === 'bubble' && (
                <div
                  className={`rounded-2xl bg-gradient-to-br ${theme.bubbleGrad} border px-5 py-3 text-sm font-bold text-white shadow-xl`}
                  style={{ borderColor: theme.borderHex }}
                >
                  {isAr ? 'أهلاً بكم جميعاً في طفران شات! 👑' : 'Welcome to Tafran Chat! 👑'}
                </div>
              )}
              {skinPreview === 'entrance' && (
                <div
                  className={`w-full rounded-full bg-gradient-to-l ${theme.ribbonGrad} border px-3 py-2 flex items-center justify-between gap-2 shadow-xl`}
                  style={{ borderColor: theme.borderHex }}
                >
                  <img src={theme.crestImage} alt="" className="h-9 w-9 rounded-full object-cover border" style={{ borderColor: theme.borderHex }} />
                  <span className="text-xs font-black text-white truncate">
                    {isAr ? `دخولية ملكية: ${profile?.displayName || 'عضو VIP'}` : `${profile?.displayName || 'VIP'} arrived!`}
                  </span>
                  <Sparkles className="h-4 w-4 text-[#FDE68A] shrink-0" />
                </div>
              )}
              {skinPreview === 'namecard' && (
                <div className="w-full rounded-2xl border p-4 flex items-center gap-3" style={{ borderColor: theme.borderHex, background: `linear-gradient(120deg, ${theme.secondaryHex}55, #060504)` }}>
                  <img src={theme.crestImage} alt="" className="h-12 w-12 rounded-full object-cover border-2" style={{ borderColor: theme.borderHex }} />
                  <div className="text-start min-w-0">
                    <p className="text-sm font-black text-white truncate">{profile?.displayName || 'عضو VIP'}</p>
                    <p className="font-mono text-[11px]" style={{ color: theme.textAccent }}>
                      ID: {profile?.tafranId || '100000'} · VIP{theme.level}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSkinPreview(null)}
              className="w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#D4AF37]/40 bg-[#130F0A] p-6 space-y-3 text-xs leading-relaxed text-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-black text-[#FDE68A]">{isAr ? 'قواعد نظام VIP (1–5)' : 'VIP 1–5 Rules'}</h3>
              <button onClick={() => setShowHelp(false)} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <p>• {isAr ? 'يتكون النظام حصرياً من 5 مستويات ملكية (VIP1 حتى VIP5) بصلاحية 30 يوماً لكل تفعيل.' : '5 exclusive tiers (VIP1–VIP5), each valid for 30 days.'}</p>
            <p>• {isAr ? 'فور التفعيل تحصل تلقائياً على الشارة، إطار الصورة الرمزية، الدخولية الملكية، وفقاعة الدردشة.' : 'Activating equips your badge, frame, entrance, and chat bubble automatically.'}</p>
            <p>• {isAr ? 'يمكنك استلام مكافأة العملات اليومية من نفس الصفحة مرة كل 24 ساعة.' : 'Claim daily bonus coins once every 24 hours from this page.'}</p>
            <p>• {isAr ? 'التجديد لنفس المستوى يضيف 30 يوماً فوق المدة المتبقية.' : 'Renewing extends your remaining expiry by 30 days.'}</p>
            <button onClick={() => setShowHelp(false)} className="w-full min-h-[40px] rounded-xl bg-white/10 text-white font-bold">
              {isAr ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}

      {/* Purchase Confirmation Modal */}
      {showConfirmBuy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => !busyBuy && setShowConfirmBuy(false)}
        >
          <div
            className={`w-full max-w-sm rounded-3xl border-2 bg-gradient-to-b ${theme.bgPanel} p-6 space-y-4 text-center`}
            style={{ borderColor: theme.borderHex }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={theme.crestImage}
              alt=""
              className="mx-auto h-20 w-20 rounded-full object-cover border-2"
              style={{ borderColor: theme.borderHex }}
            />
            <div>
              <h3 className="text-lg font-black text-white">
                {isAr ? `تفعيل VIP ${theme.level} – ${theme.animalAr}` : `Activate VIP ${theme.level}`}
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                {isAr
                  ? `سيتم خصم ${priceCoins.toLocaleString('en-US')} كونز لمدة 30 يوماً وتجهيز جميع السكنات والامتيازات فوراً.`
                  : `Deduct ${priceCoins.toLocaleString('en-US')} COINS for 30 days of all skins and perks.`}
              </p>
            </div>

            {!canAfford ? (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-rose-300">
                  {isAr ? 'رصيدك غير كافٍ حالياً — توجّه إلى المحفظة أو استلم المكافأة اليومية.' : 'Insufficient balance.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowConfirmBuy(false);
                    onOpenWallet();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white"
                >
                  {isAr ? 'الانتقال إلى المحفظة' : 'Open Wallet'}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyBuy}
                  onClick={() => setShowConfirmBuy(false)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/10 text-xs font-bold text-white"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={busyBuy}
                  onClick={() => void handleConfirmPurchase()}
                  className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-l from-[#FDE68A] via-[#D4AF37] to-[#B45309] text-xs font-black text-[#1A0E03] inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {busyBuy ? '...' : <><Check className="h-4 w-4" />{isAr ? 'تأكيد التفعيل' : 'Confirm'}</>}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
