import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  Megaphone,
  Mic,
  Radio,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  User,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import {
  ARISTOCRACY_TIERS,
  COIN_PACKAGES,
  formatCoins,
  MATCH_USERS_CLUSTER,
  MEDALS_CATALOG,
  SAMPLE_FAMILIES,
} from '../data/catalog';
import { sfx } from '../lib/sound';
import { AutoBannerCarousel } from './AutoBannerCarousel';
import { VipShowcaseView } from './VipShowcaseView';
import type { Language, LoanRequestRecord, NavTab, SubView, UserProfile, VipTierConfig, WalletSummary } from '../types';

interface BackBarProps {
  title: string;
  subtitle?: string;
  isAr: boolean;
  onBack: () => void;
  right?: React.ReactNode;
}

const BackBar: React.FC<BackBarProps> = ({ title, subtitle, isAr, onBack, right }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3 min-w-0">
      <button
        onClick={() => {
          sfx.tap();
          onBack();
        }}
        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#6E142C]/20 bg-[#FDF4F6] px-3.5 text-xs font-extrabold text-[#6E142C] hover:bg-[#F7E5EA] transition shrink-0"
      >
        <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
        {isAr ? 'رجوع' : 'Back'}
      </button>
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E1115] truncate">{title}</h1>
        {subtitle && <p className="text-xs text-[#6A4F58] truncate">{subtitle}</p>}
      </div>
    </div>
    {right}
  </div>
);

/* 1. Aristocracy (الأرستقراطية: فيكونت -> سوبر كوزموس) */
export const AristocracyView: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  onBack: () => void;
}> = ({ lang, profile, onBack }) => {
  const isAr = lang === 'ar';
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [claimedPacks, setClaimedPacks] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('tafran_aristo_claims') || '{}');
    } catch {
      return {};
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  const tier = ARISTOCRACY_TIERS[selectedIdx];

  const handleClaimPack = (packKey: string, label: string) => {
    const key = `${tier.id}_${packKey}`;
    if (claimedPacks[key]) return;
    sfx.win();
    const next = { ...claimedPacks, [key]: true };
    setClaimedPacks(next);
    try {
      localStorage.setItem('tafran_aristo_claims', JSON.stringify(next));
    } catch {
      // ignore
    }
    setToast(isAr ? `تم استلام ${label} لرتبة ${tier.nameAr} بنجاح!` : `Claimed ${label}!`);
    window.setTimeout(() => setToast(null), 2600);
  };

  return (
    <div className="space-y-5 pb-10">
      <BackBar
        title={isAr ? 'الأرستقراطية الملكية' : 'Royal Aristocracy'}
        subtitle={isAr ? '10 رتب فاخرة من فيكونت حتى سوبر كوزموس' : '10 luxury tiers from Viscount to Super Cosmos'}
        isAr={isAr}
        onBack={onBack}
      />

      {/* Horizontal Tier Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {ARISTOCRACY_TIERS.map((t, idx) => (
          <button
            key={t.id}
            onClick={() => {
              sfx.tap();
              setSelectedIdx(idx);
            }}
            className={`min-h-[40px] shrink-0 rounded-xl px-4 text-xs font-extrabold transition border ${
              idx === selectedIdx
                ? 'border-[#C89222] bg-[#6E142C] text-[#FFF7E2] shadow-sm'
                : 'border-[#EADFE2] bg-white text-[#5E464E] hover:border-[#6E142C]/35 hover:text-[#6E142C]'
            }`}
          >
            {isAr ? t.nameAr : t.nameEn}
          </button>
        ))}
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 text-center">
          {toast}
        </div>
      )}

      {/* Royal Crest Stage */}
      <div
        className="relative overflow-hidden rounded-3xl border border-[#C89222]/45 p-6 sm:p-8 text-center space-y-4 shadow-[0_12px_32px_rgba(110,20,44,0.18)]"
        style={{
          background: `radial-gradient(circle at 50% 25%, ${tier.accentHex}38 0%, #6E142C 58%, #3F0817 100%)`,
        }}
      >
        <div
          className="mx-auto h-28 w-28 sm:h-32 sm:w-32 rounded-full border-2 flex items-center justify-center text-6xl shadow-[0_0_40px_rgba(232,197,110,0.45)]"
          style={{ borderColor: tier.accentHex, backgroundColor: 'rgba(30,6,14,0.55)' }}
        >
          {tier.crestEmoji}
        </div>

        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-gold-gradient">
            {isAr ? tier.nameAr : tier.nameEn}
          </h2>
          <p className="mt-1 text-xs text-white/85">
            {isAr
              ? `المستوى ${tier.level} · امتيازات حصرية (${tier.privilegesUnlocked}/${tier.privilegesTotal})`
              : `Tier ${tier.level} · Exclusive Privileges (${tier.privilegesUnlocked}/${tier.privilegesTotal})`}
          </p>
        </div>

        {/* Timeline dots */}
        <div className="flex items-center justify-center gap-1.5 pt-1">
          {ARISTOCRACY_TIERS.map((t, idx) => (
            <button
              key={t.id}
              onClick={() => setSelectedIdx(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === selectedIdx ? 'w-7 bg-[#FDE68A]' : idx < selectedIdx ? 'w-2 bg-[#E8C56E]/75' : 'w-2 bg-white/30'
              }`}
              aria-label={t.nameAr}
            />
          ))}
        </div>
      </div>

      {/* Exclusive Perks Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {tier.perksAr.map((perk, idx) => (
          <div
            key={perk}
            className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-4 flex flex-col items-center text-center gap-2 shadow-xs"
          >
            <div className="h-11 w-11 rounded-2xl bg-[#6E142C] text-[#FFE28A] flex items-center justify-center">
              {idx === 0 ? <Crown className="h-5 w-5" /> : idx === 1 ? <Shield className="h-5 w-5" /> : idx === 2 ? <Sparkles className="h-5 w-5" /> : <Gift className="h-5 w-5" />}
            </div>
            <p className="text-xs font-extrabold text-[#1E1115]">{perk}</p>
          </div>
        ))}
      </div>

      {/* Claimable Timed Diamond Packs (Wednesday & Friday KSA) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          {
            key: 'friday',
            title: isAr ? 'حزمة الهدايا الماسية ليوم الجمعة' : 'Friday Exclusive Diamond Pack',
            time: isAr ? 'كل يوم جمعة من الساعة 13:00 إلى 24:00 (بتوقيت السعودية)' : 'Every Friday 13:00–24:00 KSA',
            amount: tier.fridayPack,
            color: 'from-[#0F766E] to-[#0A4D48]',
            emoji: '🎁',
          },
          {
            key: 'wednesday',
            title: isAr ? 'حزمة الهدايا الماسية ليوم الأربعاء' : 'Wednesday Exclusive Diamond Pack',
            time: isAr ? 'كل يوم أربعاء من الساعة 13:00 إلى 24:00 (بتوقيت السعودية)' : 'Every Wednesday 13:00–24:00 KSA',
            amount: tier.wednesdayPack,
            color: 'from-[#9D2459] to-[#5F1234]',
            emoji: '🎀',
          },
        ].map((pack) => {
          const isClaimed = Boolean(claimedPacks[`${tier.id}_${pack.key}`]);
          return (
            <div
              key={pack.key}
              className={`rounded-3xl border border-white/15 bg-gradient-to-br ${pack.color} p-5 flex items-center justify-between gap-4 shadow-md`}
            >
              <div className="space-y-2 min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-[#FFE28A]">{pack.title}</h3>
                <p className="text-[11px] text-white/85 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#FFE28A] shrink-0" />
                  <span>{pack.time}</span>
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="font-mono text-xs font-extrabold text-white bg-black/25 rounded-lg px-2.5 py-1">
                    💎 {formatCoins(pack.amount)}
                  </span>
                  <button
                    onClick={() => handleClaimPack(pack.key, pack.title)}
                    disabled={isClaimed}
                    className={`min-h-[36px] rounded-xl px-4 text-xs font-extrabold transition ${
                      isClaimed
                        ? 'bg-emerald-500/25 text-white border border-emerald-300/45'
                        : 'bg-gradient-to-l from-[#E8C56E] to-[#FFE28A] text-[#3A0816] hover:brightness-105'
                    }`}
                  >
                    {isClaimed ? (isAr ? 'تم الاستلام ✓' : 'Claimed') : isAr ? 'استلام' : 'Claim'}
                  </button>
                </div>
              </div>
              <div className="text-5xl shrink-0">{pack.emoji}</div>
            </div>
          );
        })}
      </div>

      {profile && (
        <p className="text-center text-[11px] font-semibold text-[#6A4F58]">
          {isAr ? `حسابك الحالي: ${profile.displayName} (ID: ${profile.tafranId}) · VIP ${profile.vipLevel}` : `Account: ${profile.displayName} · VIP ${profile.vipLevel}`}
        </p>
      )}
    </div>
  );
};

/* 2. VIP 1–5 Royal Showcase */
export const SvipView: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  wallet?: WalletSummary | null;
  vipTiers?: VipTierConfig[];
  onBack: () => void;
  onOpenWallet: () => void;
  onSignIn?: () => void;
  onPurchaseVip?: (level: number) => Promise<{ ok?: boolean; error?: string }>;
  onClaimVipDaily?: () => Promise<{ ok?: boolean; reward?: string; error?: string }>;
}> = ({ lang, profile, wallet = null, vipTiers, onBack, onOpenWallet, onSignIn, onPurchaseVip, onClaimVipDaily }) => (
  <VipShowcaseView
    lang={lang}
    profile={profile}
    wallet={wallet}
    vipTiers={vipTiers}
    onBack={onBack}
    onOpenWallet={onOpenWallet}
    onSignIn={onSignIn}
    onPurchaseVip={onPurchaseVip}
    onClaimVipDaily={onClaimVipDaily}
  />
);

/* 3. Muflisen Hub & Constellation (مفلسن + قسم السلفة) */
const LOAN_PRESETS = [
  { amount: '100000', labelAr: '100 ألف', labelEn: '100K' },
  { amount: '1000000', labelAr: 'مليون', labelEn: '1M' },
  { amount: '10000000', labelAr: '10 مليون', labelEn: '10M' },
  { amount: '100000000', labelAr: '100 مليون', labelEn: '100M' },
];

export const MatchHubView: React.FC<{
  lang: Language;
  onlineCount: number;
  profile?: UserProfile | null;
  wallet?: WalletSummary | null;
  homeBannerUrl?: string;
  hideBack?: boolean;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onSignIn?: () => void;
  onToast?: (msg: string) => void;
  onBack: () => void;
  onOpenSubView: (view: SubView) => void;
  onNavigateTab?: (tab: NavTab) => void;
}> = ({
  lang,
  onlineCount,
  profile = null,
  wallet = null,
  homeBannerUrl,
  hideBack = false,
  authedFetch,
  onSignIn,
  onToast,
  onBack,
  onOpenSubView,
  onNavigateTab,
}) => {
  const isAr = lang === 'ar';
  const [selectedUser, setSelectedUser] = useState<(typeof MATCH_USERS_CLUSTER)[number] | null>(null);
  const [greeted, setGreeted] = useState<string[]>([]);
  const [selectedLoanAmt, setSelectedLoanAmt] = useState<string>('100000');
  const [loanSubmitting, setLoanSubmitting] = useState(false);
  const [loanFeedback, setLoanFeedback] = useState<{ text: string; isErr?: boolean } | null>(null);
  const [myLoans, setMyLoans] = useState<LoanRequestRecord[]>([]);
  const displayOnline = Math.max(onlineCount, 128) * 137;

  useEffect(() => {
    if (!profile || !authedFetch) {
      setMyLoans([]);
      return;
    }
    let cancelled = false;
    authedFetch('/api/loans/mine')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.loans)) {
          setMyLoans(d.loans as LoanRequestRecord[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile?.uid, wallet?.balance, authedFetch]);

  const handleRequestLoan = async () => {
    if (!profile) {
      onSignIn?.();
      return;
    }
    if (!authedFetch) return;
    sfx.tap();
    setLoanSubmitting(true);
    setLoanFeedback(null);
    try {
      const resp = await authedFetch('/api/loans/request', {
        method: 'POST',
        body: JSON.stringify({
          amount: selectedLoanAmt,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; loan?: LoanRequestRecord; error?: string };
      if (!resp.ok || !data.ok) {
        setLoanFeedback({ text: data.error || (isAr ? 'تعذر إرسال طلب السلفة.' : 'Loan request failed.'), isErr: true });
      } else if (data.loan) {
        sfx.coin();
        setMyLoans((prev) => [data.loan!, ...prev.filter((l) => l.id !== data.loan!.id)]);
        const okText = isAr
          ? `تم إرسال طلب سلفة (${formatCoins(data.loan.amount)} كونز) وإشعار الإدارة بآيديك (${data.loan.tafranId})!`
          : `Loan request (${formatCoins(data.loan.amount)}) sent to Admin with ID ${data.loan.tafranId}!`;
        setLoanFeedback({ text: okText });
        onToast?.(okText);
      }
    } catch {
      setLoanFeedback({ text: isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error.', isErr: true });
    } finally {
      setLoanSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {!hideBack && (
        <BackBar
          title={isAr ? 'مفلسين' : 'Muflisen'}
          subtitle={isAr ? 'تعرّف على الأعضاء المتصلين والخدمات السريعة' : 'Discover online members & quick services'}
          isAr={isAr}
          onBack={onBack}
        />
      )}

      {/* Owner-Uploaded Dynamic Banners Only (renders nothing if admin uploaded none) */}
      <AutoBannerCarousel
        lang={lang}
        onOpenSubView={onOpenSubView}
        onNavigateTab={onNavigateTab}
        compact
      />

      {/* Section identity header bar for الرئيسية */}
      <div className="flex items-center justify-between gap-3 rounded-2xl royal-silk-card px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-2xl royal-crimson-btn flex items-center justify-center shrink-0">
            <Crown className="h-5 w-5 text-[#FFE28A]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[#5C0D22] leading-tight truncate">
              {isAr ? 'الرئيسية · الملتقى والسلفة' : 'Main Hub & Quick Loan'}
            </h2>
            <p className="text-[10.5px] font-bold text-[#7A515E] truncate">
              {isAr ? 'تواصل مباشر، خدمات سريعة، وطلب سلفة فوري' : 'Live connect, services & quick loan'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#D4AF37]/60 px-2.5 py-1 text-[10.5px] font-black text-[#5C0D22] shadow-sm shrink-0">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          {displayOnline.toLocaleString('en-US')}
        </span>
      </div>

      {/* Royal Ivory-Gold Lion Radar Cluster (Matches IMG-20261225-WA1668_83b1177e.jpg) */}
      <div className="relative h-[300px] sm:h-[330px] rounded-[28px] border-2 border-[#E8C56E]/75 bg-[radial-gradient(circle_at_50%_50%,#FFFDF8_0%,#FCEFD8_45%,#F5DEC0_80%,#EAD0B0_100%)] overflow-hidden shadow-[0_14px_34px_rgba(122,24,48,0.14)]">
        {/* Corner Crimson Silk Ribbon Accents */}
        <div className="pointer-events-none absolute -top-10 -start-10 h-28 w-28 rounded-full bg-[#7A1830]/18 blur-xl" />
        <div className="pointer-events-none absolute -bottom-10 -end-10 h-32 w-32 rounded-full bg-[#7A1830]/22 blur-xl" />
        {/* Concentric Gold Radar Rings */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[250px] w-[250px] rounded-full border border-dashed border-[#D4AF37]/50" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[176px] w-[176px] rounded-full border border-[#D4AF37]/45" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[108px] w-[108px] rounded-full border border-[#E8C56E]/75" />

        {/* Center Crowned Golden Lion Emblem */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10">
          <Crown className="h-6 w-6 text-[#FFE28A] fill-[#D4AF37] -mb-1.5 drop-shadow-[0_2px_6px_rgba(122,24,48,0.45)]" />
          <div className="h-[80px] w-[80px] rounded-full border-[3px] border-[#F5C542] bg-gradient-to-b from-[#FFF9E6] via-[#FDE68A] to-[#D4AF37] animate-radar-glow flex items-center justify-center shadow-xl">
            <span className="text-[42px] leading-none drop-shadow-[0_2px_6px_rgba(122,24,48,0.35)]">🦁</span>
          </div>
          <span className="-mt-2 rounded-full bg-gradient-to-b from-[#8E1833] to-[#520918] border border-[#FFE28A]/80 px-2.5 py-0.5 text-[10px] font-black text-[#FFE89A] shadow">
            {isAr ? 'طفران شات' : 'TAFRAN'}
          </span>
        </div>

        {/* Orbiting Online Avatars with Gold Crown Rings & Burgundy Name Pills */}
        {MATCH_USERS_CLUSTER.map((u, idx) => {
          const sizeClass =
            u.size === 'xl' ? 'h-12 w-12 text-2xl' : u.size === 'lg' ? 'h-11 w-11 text-xl' : u.size === 'md' ? 'h-10 w-10 text-lg' : 'h-9 w-9 text-base';
          const active = selectedUser?.id === u.id;
          return (
            <button
              key={u.id}
              onClick={() => {
                sfx.tap();
                setSelectedUser(u);
              }}
              style={{ left: `${u.x}%`, top: `${u.y}%`, transform: 'translate(-50%, -50%)' }}
              className="group absolute flex flex-col items-center gap-0.5 transition-transform hover:scale-110 z-20"
            >
              {idx % 2 === 0 && (
                <Crown className="h-3 w-3 text-[#E5B83C] fill-[#FFE28A] -mb-1 drop-shadow" />
              )}
              <div
                className={`relative ${sizeClass} rounded-full flex items-center justify-center bg-white border-2 border-[#E5B83C] shadow-[0_4px_14px_rgba(212,175,55,0.45)] transition ${
                  active ? 'scale-110 ring-2 ring-[#7A1830]' : ''
                }`}
              >
                {u.emoji}
                <span className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-white" />
              </div>
              <span className="text-[9px] font-black text-[#FFF7E2] drop-shadow whitespace-nowrap bg-gradient-to-b from-[#8E1833] to-[#520918] border border-[#FFE28A]/65 px-2 py-0.5 rounded-full">
                {u.name}
              </span>
            </button>
          );
        })}

        {selectedUser && (
          <div className="absolute bottom-3 inset-x-3 z-30 rounded-2xl border-2 border-[#E8C56E] bg-white/96 backdrop-blur-md p-2.5 flex items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-10 w-10 rounded-full flex items-center justify-center bg-[#FFF5E2] text-xl border-2 border-[#D4AF37]">
                {selectedUser.emoji}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-black text-[#4A0B1C] truncate">{selectedUser.name}</p>
                <p className="text-[11px] font-bold text-emerald-700">{isAr ? 'متصل الآن · جاهز للمحادثة' : 'Online now'}</p>
              </div>
            </div>
            <button
              onClick={() => {
                sfx.tap();
                setGreeted((p) => (p.includes(selectedUser.id) ? p : [...p, selectedUser.id]));
              }}
              className="min-h-[34px] rounded-xl royal-crimson-btn px-3.5 text-xs font-black transition shrink-0"
            >
              {greeted.includes(selectedUser.id) ? (isAr ? 'تم إرسال التحية ✓' : 'Greeted ✓') : isAr ? 'إرسال تحية' : 'Say Hi'}
            </button>
          </div>
        )}
      </div>

      {/* Laurel Online Counter Pill */}
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#E8C56E] bg-gradient-to-b from-white to-[#FFF4DF] px-5 py-1.5 text-[12px] font-black text-[#5C0D22] shadow-[0_6px_16px_rgba(212,175,55,0.22)]">
          <span className="text-[#C89222]">🌿</span>
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>{isAr ? `المتصلون الآن: ${displayOnline.toLocaleString('en-US')}` : `Online Now: ${displayOnline.toLocaleString('en-US')}`}</span>
          <span className="text-[#C89222]">🌿</span>
        </span>
      </div>

      {/* Dual Signature CTAs matching mockup: ادخل الملتقى (Gold) + دردشة عشوائية (Cream/Crimson) */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            sfx.tap();
            onNavigateTab?.('home');
          }}
          className="min-h-[54px] rounded-2xl royal-gold-btn px-3 py-2 flex items-center justify-center gap-2 text-sm font-black hover:brightness-105 transition"
        >
          <span className="h-8 w-8 rounded-full royal-crimson-btn flex items-center justify-center shrink-0">
            <Video className="h-4 w-4 text-[#FFE28A]" />
          </span>
          <span>{isAr ? 'ادخل الملتقى' : 'Enter Rooms'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.tap();
            onOpenSubView('anonymous-chat');
          }}
          className="min-h-[54px] rounded-2xl border-2 border-[#9E2440]/55 bg-gradient-to-b from-white to-[#FFF4EA] px-3 py-2 flex items-center justify-center gap-2 text-sm font-black text-[#6E142C] shadow-[0_6px_16px_rgba(122,24,48,0.12)] hover:bg-[#FFF5EC] transition"
        >
          <span className="text-lg leading-none">💬</span>
          <span>{isAr ? 'دردشة عشوائية' : 'Random Chat'}</span>
        </button>
      </div>

      {/* Quick Games Hub Entry (Preserved so zero features are lost!) */}
      <button
        type="button"
        onClick={() => {
          sfx.tap();
          onNavigateTab?.('games');
        }}
        className="w-full rounded-2xl border-2 border-[#E8C56E]/75 bg-gradient-to-l from-[#7A1830] via-[#5B1024] to-[#3B0816] px-4 py-3 flex items-center justify-between gap-3 text-white shadow-[0_10px_24px_rgba(74,11,28,0.22)] hover:brightness-110 transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-gradient-to-b from-[#FFE68C] to-[#D4971B] flex items-center justify-center text-lg shrink-0 shadow">
            🐱
          </span>
          <div className="text-start min-w-0">
            <p className="text-xs font-black text-[#FFE89A] truncate">
              {isAr ? 'مركز الألعاب · القط الجشع والكيرم' : 'Games Hub · Greedy Cat & Carrom'}
            </p>
            <p className="text-[10px] font-bold text-white/80 truncate">
              {isAr ? '8 خيارات مراهنة مباشرة + ألعاب جماعية' : '8 live items + multiplayer games'}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#FFE28A] px-3 py-1 text-[10px] font-black text-[#4A0B1C] shrink-0">
          {isAr ? 'العب الآن' : 'Play'}
        </span>
      </button>

      {/* 4 Compact Service Cards — Crisp Royal Silk */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onOpenSubView('events')}
          className="rounded-2xl border border-[#EADFE2] bg-white p-3.5 text-start space-y-1.5 shadow-[0_3px_12px_rgba(110,20,44,0.06)] hover:border-[#6E142C]/40 hover:-translate-y-0.5 transition"
        >
          <div className="flex items-center justify-between">
            <span className="h-9 w-9 rounded-xl bg-[#FDF4F6] text-[#6E142C] flex items-center justify-center">
              <Video className="h-4.5 w-4.5" />
            </span>
            <span className="text-[10px] font-black text-[#C89222]">▶</span>
          </div>
          <h3 className="text-xs sm:text-sm font-black text-[#1E1115]">{isAr ? 'شاهد الفيديو' : 'Watch Video'}</h3>
          <p className="text-[10.5px] text-[#6A4F58] line-clamp-1">{isAr ? 'مقاطع وفعاليات مباشر' : 'Live clips & events'}</p>
        </button>

        <button
          onClick={() => onOpenSubView('messages')}
          className="rounded-2xl border border-[#EADFE2] bg-white p-3.5 text-start space-y-1.5 shadow-[0_3px_12px_rgba(110,20,44,0.06)] hover:border-[#9D2459]/40 hover:-translate-y-0.5 transition"
        >
          <div className="flex items-center justify-between">
            <span className="h-9 w-9 rounded-xl bg-[#FCF1F6] text-[#9D2459] flex items-center justify-center">
              <Video className="h-4.5 w-4.5" />
            </span>
            <span className="rounded-full bg-[#FCF1F6] border border-[#9D2459]/25 px-2 py-0.5 text-[9px] font-black text-[#9D2459]">
              {isAr ? 'انضم' : 'Join'}
            </span>
          </div>
          <h3 className="text-xs sm:text-sm font-black text-[#1E1115]">{isAr ? 'فيديو مباراة' : 'Friend Match'}</h3>
          <p className="text-[10.5px] text-[#6A4F58] line-clamp-1">{isAr ? 'تعرّف على أصدقاء جدد' : 'Match & chat live'}</p>
        </button>

        <button
          onClick={() => onOpenSubView('anonymous-chat')}
          className="rounded-2xl border border-[#EADFE2] bg-white p-3.5 text-start space-y-1.5 shadow-[0_3px_12px_rgba(110,20,44,0.06)] hover:border-[#C89222]/50 hover:-translate-y-0.5 transition"
        >
          <span className="h-9 w-9 rounded-xl bg-[#FFF7E2] text-lg flex items-center justify-center leading-none">🎭</span>
          <h3 className="text-xs sm:text-sm font-black text-[#1E1115]">{isAr ? 'دردشة اختفائية' : 'Anonymous Chat'}</h3>
          <p className="text-[10.5px] text-[#6A4F58] line-clamp-1">{isAr ? 'تحدّث بقناع وهوية مخفية' : 'Chat secretly masked'}</p>
        </button>

        <button
          onClick={() => onOpenSubView('family')}
          className="rounded-2xl border border-[#EADFE2] bg-white p-3.5 text-start space-y-1.5 shadow-[0_3px_12px_rgba(110,20,44,0.06)] hover:border-[#0F766E]/40 hover:-translate-y-0.5 transition"
        >
          <span className="h-9 w-9 rounded-xl bg-[#EFFAF8] text-[#0F766E] flex items-center justify-center">
            <Radio className="h-4.5 w-4.5" />
          </span>
          <h3 className="text-xs sm:text-sm font-black text-[#1E1115]">{isAr ? 'إذاعة' : 'Radio'}</h3>
          <p className="text-[10.5px] text-[#6A4F58] line-clamp-1">{isAr ? 'بث حي وعائلات العالم' : 'Live radio & families'}</p>
        </button>
      </div>

      {/* Compact Fast Loan Section (قسم السلفة السريعة — مفلسين) */}
      <div className="rounded-3xl border border-[#6E142C]/20 bg-[#FDF4F6] p-4 space-y-3 shadow-[0_6px_22px_rgba(110,20,44,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-[#6E142C] text-[#FFE28A] flex items-center justify-center text-base shadow-xs shrink-0">
              💸
            </span>
            <div>
              <h3 className="text-sm font-black text-[#6E142C]">
                {isAr ? 'قسم السلفة السريعة · مفلسين' : 'Muflisen Quick Loan'}
              </h3>
              <p className="text-[10.5px] text-[#5E464E]">
                {isAr
                  ? 'اختر مبلغ السلفة ليصل إشعار للإدارة وترسلها مباشرة عبر الآيدي الخاص بك'
                  : 'Choose a loan amount to notify Admin for direct ID payout'}
              </p>
            </div>
          </div>
          {profile?.tafranId && (
            <span className="shrink-0 rounded-lg border border-[#6E142C]/20 bg-white px-2 py-1 font-mono text-[10px] font-black text-[#6E142C]">
              ID: {profile.tafranId}
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {LOAN_PRESETS.map((opt) => {
            const active = selectedLoanAmt === opt.amount;
            return (
              <button
                key={opt.amount}
                type="button"
                onClick={() => {
                  sfx.tap();
                  setSelectedLoanAmt(opt.amount);
                }}
                className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-center transition ${
                  active
                    ? 'border-[#C89222] bg-[#6E142C] text-[#FFE28A] font-black shadow-sm'
                    : 'border-[#DECED3] bg-white text-[#1E1115] font-bold hover:border-[#6E142C]/45'
                }`}
              >
                <div className="text-xs leading-tight">{isAr ? opt.labelAr : opt.labelEn}</div>
                <div className={`text-[9px] font-mono ${active ? 'text-[#FFF7E2]/85' : 'text-[#8A5B09]'}`}>
                  {opt.labelEn}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={loanSubmitting}
          onClick={() => void handleRequestLoan()}
          className="w-full min-h-[42px] rounded-xl bg-gradient-to-l from-[#7A1832] via-[#6E142C] to-[#4E0B1E] border border-[#C89222]/45 text-xs font-black text-[#FFF7E2] hover:brightness-110 transition disabled:opacity-55 flex items-center justify-center gap-2 shadow-sm"
        >
          <Send className="h-3.5 w-3.5 text-[#FFE28A]" />
          {loanSubmitting
            ? isAr
              ? 'جاري إرسال الطلب للإدارة...'
              : 'Sending...'
            : profile
              ? isAr
                ? `طلب سلفة ${LOAN_PRESETS.find((p) => p.amount === selectedLoanAmt)?.labelAr || ''} وإشعار الإدارة`
                : `Request ${LOAN_PRESETS.find((p) => p.amount === selectedLoanAmt)?.labelEn || ''} Loan`
              : isAr
                ? 'سجّل الدخول لطلب السلفة'
                : 'Sign In to Request Loan'}
        </button>

        {loanFeedback && (
          <p className={`text-[11px] font-bold ${loanFeedback.isErr ? 'text-rose-700' : 'text-emerald-700'}`}>
            {loanFeedback.text}
          </p>
        )}

        {myLoans.length > 0 && (
          <div className="pt-2 border-t border-[#DECED3] space-y-1.5">
            {myLoans.slice(0, 3).map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#EADFE2] bg-white px-3 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-black text-[#8A5B09]">{formatCoins(l.amount)} 🪙</span>
                  <span className="text-[#6A4F58] font-mono text-[10px]">ID: {l.tafranId}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${
                    l.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : l.status === 'rejected'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {l.status === 'approved'
                    ? isAr
                      ? 'تم الإرسال لآيديك ✓'
                      : 'Sent ✓'
                    : l.status === 'rejected'
                      ? isAr
                        ? 'مرفوض'
                        : 'Rejected'
                      : isAr
                        ? 'بانتظار الإدارة...'
                        : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const MufleseenHubView = MatchHubView;
export const MaflasitHubView = MatchHubView;

/* 3b. CP Space View (مساحة CP) */
export const CpSpaceView: React.FC<{
  lang: Language;
  profile: UserProfile | null;
  onBack: () => void;
  onOpenStore: () => void;
}> = ({ lang, profile, onBack, onOpenStore }) => {
  const isAr = lang === 'ar';
  const [cpSent, setCpSent] = useState(false);

  const bonds = [
    { role: isAr ? 'صديق الأفضل' : 'Best Friend', name: 'SLOM', days: 531, lv: 8, emoji: '🤝', tone: 'bg-[#EFFAF8] border-[#0F766E]/25 text-[#0F766E]' },
    { role: isAr ? 'توأم الروح' : 'Soulmate', name: 'ملوك طفران', days: 622, lv: 9, emoji: '💞', tone: 'bg-[#FCF1F6] border-[#9D2459]/25 text-[#9D2459]' },
    { role: isAr ? 'توأم الروح' : 'Soulmate', name: 'دولار', days: 397, lv: 8, emoji: '💎', tone: 'bg-[#FFF9EB] border-[#C89222]/35 text-[#8A5B09]' },
    { role: isAr ? 'صديق الأفضل' : 'Best Friend', name: 'يا عمري', days: 429, lv: 8, emoji: '👑', tone: 'bg-[#FDF4F6] border-[#6E142C]/25 text-[#6E142C]' },
  ];

  return (
    <div className="space-y-5 pb-10 max-w-3xl mx-auto">
      <BackBar
        title={isAr ? 'مساحة CP والعلاقات' : 'CP Space & Bonds'}
        subtitle={isAr ? 'شارك اللحظات والهدايا مع توأم روحك وأقرب أصدقائك' : 'Celebrate your closest bonds & soul couples'}
        isAr={isAr}
        onBack={onBack}
      />

      <div className="rounded-3xl border border-[#C89222]/40 bg-gradient-to-br from-[#9D2459] via-[#6E142C] to-[#4A0B1C] p-6 text-center space-y-3 shadow-[0_12px_30px_rgba(110,20,44,0.22)]">
        <div className="flex items-center justify-center gap-4">
          <div className="h-16 w-16 rounded-full border-2 border-[#FFE28A] bg-white/15 flex items-center justify-center text-3xl">
            {profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.displayName} className="h-full w-full rounded-full object-cover" />
            ) : (
              '👑'
            )}
          </div>
          <div className="flex flex-col items-center">
            <Heart className="h-7 w-7 text-pink-200 fill-pink-300 animate-pulse" />
            <span className="font-mono text-[10px] font-black text-[#FFE28A] mt-1">CP Lv.9</span>
          </div>
          <div className="h-16 w-16 rounded-full border-2 border-pink-200 bg-white/15 flex items-center justify-center text-3xl">
            💞
          </div>
        </div>
        <h2 className="text-lg font-black text-white">
          {profile ? profile.displayName : isAr ? 'عضو طفران شات' : 'Tafran Member'} · {isAr ? 'مساحة الـ CP الملكية' : 'Royal CP Space'}
        </h2>
        <p className="text-xs text-white/85">
          {isAr ? 'علاقة نشطة (6/10) · أرسل هدية CP لرفع مستوى الود والأوسمة المشتركة' : 'Active relationships (6/10)'}
        </p>
        <div className="flex justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              sfx.win();
              setCpSent(true);
            }}
            className="min-h-[40px] rounded-xl bg-gradient-to-l from-[#E8C56E] to-[#FFE28A] px-5 text-xs font-black text-[#3A0816] hover:brightness-105 transition"
          >
            {cpSent ? (isAr ? 'تم إرسال تحية CP ✓' : 'CP Greet Sent ✓') : isAr ? 'إرسال تحية CP يومية' : 'Send Daily CP Love'}
          </button>
          <button
            type="button"
            onClick={onOpenStore}
            className="min-h-[40px] rounded-xl border border-white/35 bg-white/12 px-4 text-xs font-black text-white hover:bg-white/20 transition"
          >
            {isAr ? 'متجر هدايا CP' : 'CP Gifts'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {bonds.map((b, idx) => (
          <div key={idx} className={`rounded-2xl border ${b.tone} p-3.5 text-center space-y-2 shadow-xs`}>
            <span className="inline-block rounded-full bg-white border border-black/8 px-2.5 py-0.5 text-[10px] font-black">
              {b.role}
            </span>
            <div className="mx-auto h-12 w-12 rounded-full border border-black/10 bg-white flex items-center justify-center text-2xl shadow-xs">
              {b.emoji}
            </div>
            <p className="text-xs font-black text-[#1E1115] truncate">{b.name}</p>
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono">
              <span className="text-[#5E464E]">{b.days} days</span>
              <span className="rounded bg-[#6E142C] px-1.5 py-0.5 font-black text-[#FFE28A]">LV.{b.lv}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 4. Family & Groups Directory (عائلة / مجموعة) */
export const FamilyView: React.FC<{
  lang: Language;
  onBack: () => void;
  onOpenFirstRecharge: () => void;
}> = ({ lang, onBack, onOpenFirstRecharge }) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'all' | 'joined' | 'popular' | 'new'>('all');
  const [joinedIds, setJoinedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('tafran_joined_families') || '["fam-aniq"]');
    } catch {
      return ['fam-aniq'];
    }
  });

  const toggleJoin = (id: string) => {
    sfx.tap();
    setJoinedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('tafran_joined_families', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const list = SAMPLE_FAMILIES.filter((f) => {
    if (tab === 'joined') return joinedIds.includes(f.id);
    if (tab === 'popular') return f.tag === 'popular';
    if (tab === 'new') return f.tag === 'new';
    return true;
  });

  return (
    <div className="space-y-5 pb-10">
      <BackBar
        title={isAr ? 'العائلات والمجموعات' : 'Families & Groups'}
        subtitle={isAr ? 'انضم إلى العائلات والوكالات النشطة وشارك في التحديات' : 'Join active families and clans'}
        isAr={isAr}
        onBack={onBack}
      />

      {/* Promo +500% Banner */}
      <button
        onClick={onOpenFirstRecharge}
        className="w-full rounded-2xl border border-[#C89222]/45 bg-gradient-to-l from-[#7A1832] via-[#6E142C] to-[#4A0B1C] px-4 py-3 flex items-center justify-between gap-3 text-start hover:brightness-110 transition shadow-sm"
      >
        <div className="flex items-center gap-3">
          <span className="text-2xl">💰</span>
          <div>
            <p className="text-xs sm:text-sm font-black text-white">{isAr ? 'عرض أول عملية شحن (+500%)' : 'First Recharge Bonus (+500%)'}</p>
            <p className="text-[11px] text-[#FFE28A]">{isAr ? 'لا تفوّت المكافأة الملكية الحصرية!' : 'Claim your exclusive welcome bonus!'}</p>
          </div>
        </div>
        <Flame className="h-5 w-5 text-[#FFE28A] shrink-0" />
      </button>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F6EEF1] border border-[#EADFE2] w-fit overflow-x-auto">
        {[
          { id: 'all' as const, ar: 'حديثاً', en: 'Recent' },
          { id: 'joined' as const, ar: `انضممت (${joinedIds.length})`, en: `Joined (${joinedIds.length})` },
          { id: 'popular' as const, ar: 'شائع', en: 'Popular' },
          { id: 'new' as const, ar: 'جديد', en: 'New' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-extrabold whitespace-nowrap transition ${
              tab === t.id ? 'bg-[#6E142C] text-white shadow-xs' : 'text-[#5E464E] hover:text-[#6E142C]'
            }`}
          >
            {isAr ? t.ar : t.en}
          </button>
        ))}
      </div>

      {/* Group Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {list.map((f) => {
          const isJoined = joinedIds.includes(f.id);
          return (
            <div key={f.id} className="rounded-2xl border border-[#EADFE2] bg-white p-4 flex items-center justify-between gap-4 shadow-[0_2px_10px_rgba(110,20,44,0.05)]">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg">{f.flag}</span>
                  <h3 className="text-base font-extrabold text-[#1E1115] truncate">{f.name}</h3>
                  {f.promoBadge && (
                    <span className="rounded-md bg-[#FFF7E2] border border-[#C89222]/40 px-1.5 py-0.5 text-[10px] font-black text-[#8A5B09]">
                      {f.promoBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6A4F58] line-clamp-2">{f.description}</p>
                <div className="flex items-center gap-2.5 text-[11px] pt-1">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[#6E142C]">
                    <Users className="h-3.5 w-3.5" />
                    {f.membersCount.toLocaleString('en-US')}
                  </span>
                  <span className="text-base leading-none">{f.badges.join(' ')}</span>
                </div>
              </div>

              <button
                onClick={() => toggleJoin(f.id)}
                className={`min-h-[40px] rounded-xl px-4 text-xs font-extrabold shrink-0 transition ${
                  isJoined
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'bg-[#6E142C] text-white hover:bg-[#520D20]'
                }`}
              >
                {isJoined ? (isAr ? 'منضم ✓' : 'Joined') : isAr ? 'انضمام' : 'Join'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 5. Medals & Honors View (ميدالية) */
export const MedalsView: React.FC<{
  lang: Language;
  onBack: () => void;
}> = ({ lang, onBack }) => {
  const isAr = lang === 'ar';
  const [equipped, setEquipped] = useState<string>('founder');

  const tierBorder: Record<string, string> = {
    mythic: 'border-[#C89222]/55 bg-gradient-to-b from-[#FFF7E2] to-white',
    gold: 'border-[#6E142C]/25 bg-gradient-to-b from-[#FDF4F6] to-white',
    silver: 'border-[#DECED3] bg-[#FBF8F9]',
    bronze: 'border-amber-200 bg-amber-50/40',
  };

  return (
    <div className="space-y-5 pb-10">
      <BackBar
        title={isAr ? 'الميداليات والأوسمة' : 'Medals & Honors'}
        subtitle={isAr ? 'اعرض أوسمتك الملكية وإنجازاتك داخل طفران شات' : 'Equip honor medals on your profile'}
        isAr={isAr}
        onBack={onBack}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {MEDALS_CATALOG.map((m) => {
          const isEq = equipped === m.id;
          return (
            <div key={m.id} className={`rounded-2xl border p-4 text-center space-y-2 shadow-xs ${tierBorder[m.tier]} ${m.unlocked ? '' : 'opacity-65'}`}>
              <div className="mx-auto h-16 w-16 rounded-2xl bg-white border border-[#EADFE2] flex items-center justify-center text-4xl shadow-xs">
                {m.emoji}
              </div>
              <h3 className="text-sm font-extrabold text-[#1E1115]">{m.nameAr}</h3>
              <p className="text-[11px] text-[#6A4F58]">{m.descAr}</p>
              <p className="text-[10px] text-[#8A5B09] font-bold">{m.requirement}</p>
              <button
                disabled={!m.unlocked}
                onClick={() => {
                  sfx.tap();
                  setEquipped(m.id);
                }}
                className={`w-full min-h-[36px] rounded-xl text-[11px] font-extrabold transition ${
                  !m.unlocked
                    ? 'bg-[#F0E8EB] text-[#8E757E]'
                    : isEq
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#6E142C] text-white hover:bg-[#520D20]'
                }`}
              >
                {!m.unlocked
                  ? isAr ? 'مقفل' : 'Locked'
                  : isEq
                    ? isAr ? 'معروض على حسابك ✓' : 'Equipped ✓'
                    : isAr ? 'عرض الوسام' : 'Equip'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 6. First Recharge Bonus View (أول عملية شحن) */
export const FirstRechargeView: React.FC<{
  lang: Language;
  onBack: () => void;
  onOpenWallet: () => void;
}> = ({ lang, onBack, onOpenWallet }) => {
  const isAr = lang === 'ar';
  const [secsLeft, setSecsLeft] = useState(65 * 3600 + 24 * 60 + 21);

  useEffect(() => {
    const id = window.setInterval(() => setSecsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hh = String(Math.floor(secsLeft / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-5 pb-10">
      <BackBar
        title={isAr ? 'مكافأة أول عملية شحن' : 'First Recharge Bonus'}
        subtitle={isAr ? 'احصل على رصيد إضافي حتى +500% عند أول شحن' : 'Up to +500% bonus coins'}
        isAr={isAr}
        onBack={onBack}
      />

      <div className="rounded-3xl border border-[#C89222]/55 bg-gradient-to-br from-[#7A1832] via-[#6E142C] to-[#4A0B1C] p-6 sm:p-8 text-center space-y-4 shadow-[0_14px_34px_rgba(110,20,44,0.22)]">
        <div className="text-5xl">🎁</div>
        <h2 className="text-2xl sm:text-4xl font-black text-gold-gradient">+500% BONUS</h2>
        <p className="text-sm text-white/90 max-w-md mx-auto">
          {isAr
            ? 'عرض حصري لأول عملية شحن عبر المحفظة أو الإدارة — اشحن الآن واحصل على هدايا دخولية وإطار VIP مميز.'
            : 'Exclusive first recharge offer with bonus COINS and VIP frame.'}
        </p>
        <div className="mx-auto inline-flex items-center gap-2 rounded-2xl border border-[#FFE28A]/45 bg-black/25 px-5 py-2 font-mono text-xl font-black text-[#FFE28A] tabular-nums">
          <Clock className="h-5 w-5" />
          {hh}:{mm}:{ss}
        </div>
        <div>
          <button
            onClick={onOpenWallet}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-[#E8C56E] to-[#FFE28A] px-8 text-sm font-black text-[#3A0816] hover:brightness-105 transition"
          >
            <Wallet className="h-4 w-4" />
            {isAr ? 'الانتقال للمحفظة والشحن' : 'Go to Wallet'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {COIN_PACKAGES.map((pkg) => (
          <div key={pkg.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-2 shadow-[0_2px_10px_rgba(110,20,44,0.05)]">
            <h3 className="text-sm font-extrabold text-[#1E1115]">{isAr ? pkg.nameAr : pkg.nameEn}</h3>
            <p className="font-mono text-lg font-black text-[#8A5B09]">{formatCoins(pkg.coins)}</p>
            <p className="text-xs text-emerald-700 font-bold">+{formatCoins(pkg.bonus)} {isAr ? 'مكافأة إضافية' : 'Bonus'}</p>
            <button
              onClick={onOpenWallet}
              className="mt-2 w-full min-h-[38px] rounded-xl bg-[#6E142C] text-xs font-bold text-white hover:bg-[#520D20] transition"
            >
              {isAr ? 'طلب الشحن الآن' : 'Request Recharge'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 7. Anonymous / Mask Chat View (دردشة اخفائية) */
const ALIASES = ['المقنّع الغامض', 'فارس الليل', 'نجم السهرة', 'صوت الصحراء', 'الظل الذهبي', 'طائر الحرية'];

export const AnonymousChatView: React.FC<{
  lang: Language;
  onBack: () => void;
}> = ({ lang, onBack }) => {
  const isAr = lang === 'ar';
  const [alias, setAlias] = useState(() => ALIASES[Math.floor(Math.random() * ALIASES.length)]);
  const [draft, setDraft] = useState('');
  const [msgs, setMsgs] = useState<Array<{ id: string; sender: string; text: string; mine?: boolean }>>([
    { id: 'a1', sender: 'نجم السهرة', text: 'أهلاً بالجميع في الدردشة الإخفائية ✨' },
    { id: 'a2', sender: 'صوت الصحراء', text: 'من جاهز لتحدي القط الجشع أو الجاكرو الليلة؟' },
  ]);

  const sendMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sfx.tap();
    setMsgs((prev) => [...prev, { id: `m_${Date.now()}`, sender: alias, text: draft.trim(), mine: true }]);
    setDraft('');
  };

  return (
    <div className="space-y-4 pb-10 max-w-2xl mx-auto">
      <BackBar
        title={isAr ? 'الدردشة الإخفائية' : 'Anonymous Chat'}
        subtitle={isAr ? '175,543 متصل في انتظارك — هويتك الحقيقية مخفية بالكامل' : 'Your real identity stays hidden'}
        isAr={isAr}
        onBack={onBack}
        right={
          <button
            onClick={() => {
              sfx.tap();
              setAlias(ALIASES[Math.floor(Math.random() * ALIASES.length)]);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#9D2459]/30 bg-[#FCF1F6] px-3 text-xs font-bold text-[#9D2459] hover:bg-[#F7DFEA] transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isAr ? 'تبديل القناع' : 'New Mask'}
          </button>
        }
      />

      <div className="rounded-2xl border border-[#9D2459]/25 bg-[#FCF1F6] px-4 py-2.5 flex items-center justify-between text-xs">
        <span className="text-[#5E464E] inline-flex items-center gap-2">
          <span>🎭</span>
          {isAr ? `قناعك الحالي: ` : 'Your mask: '}
          <strong className="text-[#9D2459]">{alias}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
          <Mic className="h-3.5 w-3.5" />
          {isAr ? 'مباشر' : 'Live'}
        </span>
      </div>

      <div className="rounded-3xl border border-[#EADFE2] bg-white overflow-hidden flex flex-col h-[420px] shadow-xs">
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FBF8F9]">
          {msgs.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] font-semibold text-[#6A4F58] mb-1">{m.sender}</span>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                  m.mine ? 'bg-gradient-to-l from-[#6E142C] to-[#9D2459] text-white' : 'bg-white text-[#1E1115] border border-[#EADFE2]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={sendMsg} className="border-t border-[#EADFE2] bg-white p-3 flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            placeholder={isAr ? 'اكتب رسالتك المخفية...' : 'Send an anonymous message...'}
            className="flex-1 min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-sm text-[#1E1115] placeholder:text-[#8E757E] focus:border-[#9D2459] focus:outline-none"
          />
          <button type="submit" className="min-h-[42px] rounded-xl bg-gradient-to-l from-[#9D2459] to-[#6E142C] px-4 text-xs font-bold text-white inline-flex items-center gap-1.5 hover:brightness-110 transition">
            <Send className="h-4 w-4" />
            {isAr ? 'إرسال' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
};


