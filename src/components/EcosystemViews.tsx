import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  Coins,
  Crown,
  Gift,
  Mic,
  Send,
  ShoppingBag,
  Trophy,
  Wallet,
} from 'lucide-react';
import {
  AVATAR_FRAMES,
  COIN_PACKAGES,
  ENTRANCE_EFFECTS,
  formatCoins,
  GIFTS_CATALOG,
  INITIAL_EVENTS,
  MIN_RECHARGE_AMOUNT,
} from '../data/catalog';
import { db } from '../lib/firebase';
import { sfx } from '../lib/sound';
import { GiftIcon } from './GiftIcon';
import { VipShowcaseView } from './VipShowcaseView';
import type {
  AgencyChallengeRecord,
  AgencyRecord,
  AgencyServerRecord,
  CompetitionRecord,
  EconomyOverview,
  HostApplication,
  Language,
  SubView,
  UserProfile,
  VipTierConfig,
  WalletSummary,
} from '../types';

export interface LeaderboardEntry {
  rank: number;
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  value: string;
  wins?: number;
}

export interface ServerLeaderboards {
  richest: LeaderboardEntry[];
  giftSenders: LeaderboardEntry[];
  giftReceivers: LeaderboardEntry[];
  gameWinners: LeaderboardEntry[];
}

interface EcosystemViewsProps {
  view: Exclude<
    SubView,
    | null
    | 'admin'
    | 'room-detail'
    | 'notifications'
    | 'messages'
    | 'aristocracy'
    | 'svip'
    | 'match'
    | 'family'
    | 'medals'
    | 'first-recharge'
    | 'anonymous-chat'
  >;
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  economy: EconomyOverview | null;
  agencies: AgencyRecord[];
  hostApps: HostApplication[];
  competitions: CompetitionRecord[];
  vipTiers: VipTierConfig[];
  liveGifts?: Array<typeof GIFTS_CATALOG[number] & { enabled?: boolean }>;
  leaderboards?: ServerLeaderboards | null;
  onRefreshLeaderboards?: () => void;
  onBack: () => void;
  onClaimDaily: () => Promise<{ claimed?: number; error?: string }>;
  onTransfer: (
    toUid: string,
    toName: string,
    amount: string,
    note: string,
  ) => Promise<{ recipientName?: string; recipientId?: string; deliveredLive?: boolean; error?: string }>;
  onLookupId?: (id: string) => Promise<{ found?: boolean; uid?: string; tafranId?: string; displayName?: string; isOnline?: boolean; error?: string }>;
  onExchangeSupport?: (amount: string) => Promise<{ ok?: boolean; credited?: string; exchanged?: string; error?: string }>;
  onPurchaseVip?: (level: number) => Promise<{ ok?: boolean; error?: string }>;
  onClaimVipDaily?: () => Promise<{ ok?: boolean; reward?: string; error?: string }>;
  onOpenWallet?: () => void;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onSignIn: () => void;
}

const normalizeDigits = (val: string) =>
  val
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));

const QUICK_TRANSFER_AMOUNTS = [
  { label: '10K', value: '10000' },
  { label: '100K', value: '100000' },
  { label: '1M', value: '1000000' },
  { label: '10M', value: '10000000' },
  { label: '100M', value: '100000000' },
  { label: '1B', value: '1000000000' },
];

const TX_TYPE_LABELS_AR: Record<string, string> = {
  welcome: 'رصيد ترحيبي',
  daily_reward: 'مكافأة يومية',
  transfer: 'تحويل فوري',
  gift: 'هدية',
  exchange: 'استبدال دعم (50%)',
  game_reward: 'القط الجشع',
  admin_adjust: 'تعديل إداري',
  admin_recharge: 'شحن إداري',
  competition_prize: 'جائزة مسابقة',
  vip_purchase: 'تفعيل VIP',
  vip_daily: 'مكافأة VIP يومية',
};

export const EcosystemViews: React.FC<EcosystemViewsProps> = ({
  view,
  lang,
  profile,
  wallet,
  economy,
  agencies,
  hostApps,
  competitions,
  vipTiers,
  liveGifts,
  leaderboards,
  onRefreshLeaderboards,
  onBack,
  onClaimDaily,
  onTransfer,
  onLookupId,
  onExchangeSupport,
  onPurchaseVip,
  onClaimVipDaily,
  onOpenWallet,
  authedFetch,
  onSignIn,
}) => {
  const isAr = lang === 'ar';
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [lbTab, setLbTab] = useState<'richest' | 'giftSenders' | 'giftReceivers' | 'gameWinners'>('richest');
  const [lbPeriod, setLbPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [lookedUpUser, setLookedUpUser] = useState<{ tafranId: string; displayName: string; isOnline?: boolean } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [sendingTx, setSendingTx] = useState(false);
  const [exchangeAmount, setExchangeAmount] = useState('');
  const [exchanging, setExchanging] = useState(false);

  // Full Agency & Challenges State (Server-Authoritative)
  const [agencyName, setAgencyName] = useState('');
  const [agencyCode, setAgencyCode] = useState('');
  const [agencyAgentId, setAgencyAgentId] = useState('');
  const [agencyDesc, setAgencyDesc] = useState('');
  const [serverAgencies, setServerAgencies] = useState<AgencyServerRecord[]>([]);
  const [agencyChallenges, setAgencyChallenges] = useState<AgencyChallengeRecord[]>([]);
  const [expandedAgencyId, setExpandedAgencyId] = useState<string | null>(null);
  const [manageTargetId, setManageTargetId] = useState('');
  const [manageActionType, setManageActionType] = useState<
    'assign-agent' | 'add-supervisor' | 'add-moderator' | 'add-host-male' | 'add-host-female' | 'add-member'
  >('add-host-male');
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengePrize, setChallengePrize] = useState('50000000');
  const [joinChallengeAgencyId, setJoinChallengeAgencyId] = useState('');
  const [agencyBusy, setAgencyBusy] = useState(false);

  // Host application form
  const [hostAgencyId, setHostAgencyId] = useState('');
  const [hostGender, setHostGender] = useState<'male' | 'female'>('male');
  const [hostNote, setHostNote] = useState('');

  const loadServerAgencies = async () => {
    try {
      const r = await fetch('/api/agencies');
      if (r.ok) {
        const d = await r.json();
        if (Array.isArray(d.agencies)) setServerAgencies(d.agencies);
        if (Array.isArray(d.challenges)) setAgencyChallenges(d.challenges);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (view === 'leaderboards' && onRefreshLeaderboards) onRefreshLeaderboards();
    if (view === 'agencies' || view === 'hosts') void loadServerAgencies();
  }, [view]);

  // Transfer form
  const [toUid, setToUid] = useState('');
  const [toName, setToName] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');

  // Auto-lookup friend ID cleanly as the user types (250ms debounce)
  useEffect(() => {
    if (view !== 'wallet' || !profile || !onLookupId) return;
    const clean = normalizeDigits(toUid.trim());
    if (clean.length < 2) {
      setLookedUpUser(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLookingUp(true);
      const res = await onLookupId(clean);
      if (cancelled) return;
      setLookingUp(false);
      if (res.found && res.displayName) {
        setLookedUpUser({
          tafranId: res.tafranId || clean,
          displayName: res.displayName,
          isOnline: Boolean(res.isOnline),
        });
      } else {
        setLookedUpUser(null);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [view, profile, onLookupId, toUid]);

  const handleAgencySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return onSignIn();
    if (agencyName.trim().length < 2) return;
    if (!authedFetch) return;
    setAgencyBusy(true);
    try {
      const resp = await authedFetch('/api/agencies/create', {
        method: 'POST',
        body: JSON.stringify({
          name: agencyName.trim(),
          code: agencyCode.trim() || undefined,
          agentId: agencyAgentId.trim() || undefined,
          description: agencyDesc.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatusMsg(data.error || (isAr ? 'تعذر إنشاء الوكالة.' : 'Failed to create agency.'));
      } else {
        if (Array.isArray(data.agencies)) setServerAgencies(data.agencies);
        setAgencyName('');
        setAgencyCode('');
        setAgencyAgentId('');
        setAgencyDesc('');
        sfx.win();
        setStatusMsg(isAr ? `✓ تم إنشاء الوكالة «${data.agency?.name}» بكود ${data.agency?.code} بنجاح!` : `Agency ${data.agency?.name} created!`);
      }
    } catch {
      setStatusMsg(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.');
    } finally {
      setAgencyBusy(false);
    }
  };

  const handleAgencyAction = async (agencyId: string, actionPayload: Record<string, unknown>) => {
    if (!profile) return onSignIn();
    if (!authedFetch) return;
    setAgencyBusy(true);
    try {
      const resp = await authedFetch(`/api/agencies/${encodeURIComponent(agencyId)}/manage`, {
        method: 'POST',
        body: JSON.stringify(actionPayload),
      });
      const data = await resp.json();
      if (!resp.ok) setStatusMsg(data.error || 'تعذر تنفيذ الإجراء.');
      else {
        if (Array.isArray(data.agencies)) setServerAgencies(data.agencies);
        setManageTargetId('');
        sfx.tap();
        setStatusMsg(isAr ? '✓ تم تحديث بيانات الوكالة بنجاح.' : 'Agency updated.');
      }
    } finally {
      setAgencyBusy(false);
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return onSignIn();
    if (!authedFetch || !challengeTitle.trim()) return;
    setAgencyBusy(true);
    try {
      const resp = await authedFetch('/api/agencies/challenges/create', {
        method: 'POST',
        body: JSON.stringify({ title: challengeTitle.trim(), prizeCoins: challengePrize }),
      });
      const data = await resp.json();
      if (!resp.ok) setStatusMsg(data.error || 'تعذر إنشاء التحدي.');
      else {
        if (Array.isArray(data.challenges)) setAgencyChallenges(data.challenges);
        setChallengeTitle('');
        sfx.win();
        setStatusMsg(isAr ? '✓ تم إطلاق تحدي الوكالات الجديد!' : 'Challenge launched!');
      }
    } finally {
      setAgencyBusy(false);
    }
  };

  const handleJoinChallenge = async (challengeId: string, agId: string) => {
    if (!profile) return onSignIn();
    if (!authedFetch || !agId) return;
    setAgencyBusy(true);
    try {
      const resp = await authedFetch(`/api/agencies/challenges/${encodeURIComponent(challengeId)}/join`, {
        method: 'POST',
        body: JSON.stringify({ agencyId: agId, boostPoints: 120 }),
      });
      const data = await resp.json();
      if (!resp.ok) setStatusMsg(data.error || 'تعذر المشاركة في التحدي.');
      else {
        if (Array.isArray(data.challenges)) setAgencyChallenges(data.challenges);
        if (Array.isArray(data.agencies)) setServerAgencies(data.agencies);
        sfx.coin();
        setStatusMsg(isAr ? '✓ تمت مشاركة الوكالة ودعم نقاطها في التحدي!' : 'Agency joined challenge!');
      }
    } finally {
      setAgencyBusy(false);
    }
  };

  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return onSignIn();
    if (hostAgencyId && hostAgencyId !== 'OFFICIAL' && authedFetch) {
      await handleAgencyAction(hostAgencyId, {
        action: 'add-host',
        targetId: profile.tafranId,
        gender: hostGender,
      });
    }
    try {
      const appId = `host_${Date.now()}`;
      await addDoc(collection(db, 'hostApplications'), {
        id: appId,
        userId: profile.uid,
        displayName: profile.displayName,
        agencyId: hostAgencyId || 'OFFICIAL',
        note: `[${hostGender === 'female' ? 'مضيفة' : 'مضيف'}] ${hostNote.trim().slice(0, 240)}`,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setHostNote('');
      setStatusMsg(isAr ? `تم تسجيل طلبك كـ${hostGender === 'female' ? 'مضيفة' : 'مضيف'} بنجاح!` : 'Host registered.');
    } catch {
      if (!hostAgencyId || hostAgencyId === 'OFFICIAL') {
        setStatusMsg(isAr ? 'تعذر إرسال طلب المضيف.' : 'Failed to submit host application.');
      }
    }
  };

  const handleDailyClick = async () => {
    if (!profile) return onSignIn();
    const res = await onClaimDaily();
    if (res.error) setStatusMsg(res.error);
    else {
      sfx.coin();
      setStatusMsg(isAr ? `تمت إضافة +${formatCoins(res.claimed || 0)} كونز مكافأة تسجيل الدخول اليومي!` : `Claimed +${formatCoins(res.claimed || 0)} COINS!`);
    }
  };

  const handleLookupFriend = async () => {
    if (!profile) return onSignIn();
    const cleanId = normalizeDigits(toUid.trim());
    if (!onLookupId || !cleanId) return;
    setLookingUp(true);
    setLookedUpUser(null);
    const res = await onLookupId(cleanId);
    setLookingUp(false);
    if (res.found && res.displayName) {
      setLookedUpUser({
        tafranId: res.tafranId || cleanId,
        displayName: res.displayName,
        isOnline: Boolean(res.isOnline),
      });
      if (!toName.trim()) setToName(res.displayName);
      setStatusMsg(null);
    } else if (res.error) {
      setStatusMsg(res.error);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingTx) return;
    if (!profile) return onSignIn();
    const cleanTarget = normalizeDigits(toUid.trim());
    const cleanedAmount = normalizeDigits(txAmount).replace(/[,\s_]/g, '').trim();
    if (!cleanTarget) {
      setStatusMsg(isAr ? 'أدخل آيدي الصديق بشكل صحيح.' : 'Enter a valid friend ID.');
      return;
    }
    if (!/^[0-9]+$/.test(cleanedAmount) || /^0+$/.test(cleanedAmount)) {
      setStatusMsg(isAr ? 'أدخل مبلغ كونز صحيحاً أكبر من صفر.' : 'Enter a valid COINS amount.');
      return;
    }
    setSendingTx(true);
    const res = await onTransfer(
      cleanTarget,
      toName.trim() || lookedUpUser?.displayName || 'مستخدم طفران',
      cleanedAmount,
      txNote.trim() || 'تحويل كونز فوري عبر الآيدي',
    );
    setSendingTx(false);
    if (res.error) setStatusMsg(res.error);
    else {
      sfx.coin();
      const targetLabel = res.recipientName ? `${res.recipientName} (ID: ${res.recipientId || cleanTarget})` : cleanTarget;
      setToUid('');
      setToName('');
      setTxAmount('');
      setTxNote('');
      setLookedUpUser(null);
      setStatusMsg(
        isAr
          ? res.deliveredLive
            ? `✓ تم التحويل الفوري! أُضيف ${formatCoins(cleanedAmount)} كونز مباشرة الآن إلى رصيد ${targetLabel} (متصل حالياً).`
            : `✓ تم التحويل الفوري! أُضيف ${formatCoins(cleanedAmount)} كونز إلى رصيد ${targetLabel} وسيظهر تلقائياً فور دخوله.`
          : `Transferred ${formatCoins(cleanedAmount)} COINS to ${targetLabel}!`,
      );
    }
  };

  const handleExchangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exchanging) return;
    if (!profile) return onSignIn();
    if (!onExchangeSupport) return;
    const cleaned = normalizeDigits(exchangeAmount).replace(/[^0-9]/g, '').trim();
    if (!cleaned || /^0+$/.test(cleaned)) {
      setStatusMsg(isAr ? 'أدخل مبلغ دعم صحيح للاستبدال.' : 'Enter a valid support amount.');
      return;
    }
    setExchanging(true);
    const res = await onExchangeSupport(cleaned);
    setExchanging(false);
    if (res.error) setStatusMsg(res.error);
    else {
      sfx.coin();
      setExchangeAmount('');
      setStatusMsg(
        isAr
          ? `✓ تم استبدال ${formatCoins(res.exchanged || cleaned)} رصيد دعم بنصف القيمة (50%) وأُضيف +${formatCoins(res.credited || '0')} كونز لرصيدك!`
          : `Exchanged at 50% and credited +${formatCoins(res.credited || '0')} COINS!`,
      );
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <button
        onClick={onBack}
        className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#EADFE2] bg-white px-4 text-xs font-bold text-[#6E142C] hover:bg-[#FDF4F6] shadow-xs transition"
      >
        <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
        {isAr ? 'رجوع' : 'Back'}
      </button>

      {statusMsg && (
        <div className="rounded-2xl border border-[#C89222]/40 bg-[#FFF8E6] px-4 py-3 text-xs font-bold text-[#6E142C]">
          {statusMsg}
        </div>
      )}

      {/* WALLET & 10 TRILLION COINS VAULT */}
      {view === 'wallet' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl tafran-burgundy-bar flex items-center justify-center shadow-sm shrink-0">
              <Wallet className="h-6 w-6 text-[#FFE28A]" />
            </span>
            <div>
              <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'المحفظة ونظام كونز (COINS)' : 'Wallet & COINS Vault'}</h1>
              <p className="text-xs text-[#6A4F58]">
                {isAr ? 'المعروض المركزي للنظام: 10,000 مليار كونز (10 تريليون) افتراضية للترفيه' : 'Central system supply: 10,000 Billion (10T) virtual COINS'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl tafran-burgundy-bar p-5 shadow-md">
              <p className="text-xs font-bold text-[#FFE28A]">{isAr ? 'رصيدك الحالي' : 'Your Balance'}</p>
              <p className="mt-2 font-mono text-2xl font-extrabold text-white tabular-nums">
                {wallet ? formatCoins(wallet.balance) : '0'}
              </p>
              <p className="mt-1 text-[11px] text-[#F5D6DE]">{isAr ? 'كونز افتراضية' : 'Virtual COINS'}</p>
              <button
                onClick={handleDailyClick}
                className="mt-4 w-full min-h-[42px] rounded-xl bg-gradient-to-l from-[#E8C56E] to-[#C89222] text-xs font-black text-[#4A0B1C] hover:brightness-105 transition shadow-sm"
              >
                {isAr ? `استلم مكافأة اليوم (+${economy ? formatCoins(economy.dailyRewardAmount) : '1,000,000,000'})` : `Claim Daily (+${economy ? formatCoins(economy.dailyRewardAmount) : '1,000,000,000'})`}
              </button>
            </div>

            <div className="rounded-2xl border border-[#EADFE2] bg-[#FDF4F6] p-5 flex flex-col shadow-xs">
              <p className="text-xs font-bold text-[#8A5B09]">{isAr ? 'رصيد الدعم المستلم (قابل للاستبدال 50%)' : 'Received Support (50% Exchange)'}</p>
              <p className="mt-2 font-mono text-2xl font-extrabold text-[#6E142C] tabular-nums">
                {wallet ? formatCoins(wallet.earningsBalance) : '0'}
              </p>
              <p className="mt-1 text-[11px] text-[#6A4F58]">
                {isAr ? 'يمكنك استبدال أي دعم استلمته إلى كونز بنصف القيمة (50%)' : 'Exchange received support into COINS at 50%'}
              </p>
              {onExchangeSupport && (
                <form onSubmit={handleExchangeSubmit} className="mt-3 space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      inputMode="numeric"
                      value={exchangeAmount}
                      onChange={(e) => setExchangeAmount(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                      placeholder={isAr ? 'المبلغ المراد استبداله' : 'Amount'}
                      className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[#DECED3] bg-white px-2.5 text-xs font-mono font-bold text-[#1E1115] placeholder:text-[#8E757E]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        sfx.tap();
                        const total = wallet?.earningsBalance || '0';
                        if (total && total !== '0') setExchangeAmount(total);
                      }}
                      className="min-h-[38px] rounded-xl border border-[#DECED3] bg-white px-2.5 text-[10px] font-bold text-[#6E142C] hover:bg-[#F6EEF1] whitespace-nowrap"
                    >
                      {isAr ? 'الكل' : 'Max'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#5E464E]">
                    <span>{isAr ? 'ستحصل على (نصف القيمة 50%):' : 'You get (50%):'}</span>
                    <span className="font-mono font-black text-[#0F766E]">
                      {exchangeAmount && /^[0-9]+$/.test(exchangeAmount)
                        ? formatCoins((BigInt(exchangeAmount) / 2n).toString())
                        : '0'}{' '}
                      {isAr ? 'كونز' : 'COINS'}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={exchanging || !wallet || wallet.earningsBalance === '0'}
                    className="w-full min-h-[38px] rounded-xl bg-[#6E142C] hover:bg-[#520D20] text-xs font-extrabold text-white disabled:opacity-45 transition"
                  >
                    {exchanging ? '...' : (isAr ? 'استبدال بنصف القيمة (50%)' : 'Exchange at 50%')}
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-[#EADFE2] bg-white p-5 shadow-xs">
              <p className="text-xs font-bold text-[#6A4F58]">{isAr ? 'المخزون المركزي المتبقي' : 'Central Reserve'}</p>
              <p className="mt-2 font-mono text-lg font-extrabold text-[#1E1115] tabular-nums break-all">
                {economy ? formatCoins(economy.centralReserve) : '9,999,999,999,999,999,999'}
              </p>
              <p className="mt-1 text-[11px] text-[#6A4F58]">
                {isAr ? 'الرصيد الإداري الرئيسي المنفصل عن أرصدة المستخدمين' : 'Separate admin master reserve'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form onSubmit={handleTransferSubmit} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-3 h-fit shadow-xs">
              <h2 className="text-sm font-black text-burgundy-gradient">
                {isAr ? 'تحويل كونز لصديق عبر الآيدي (فوري)' : 'Instant Transfer by ID'}
              </h2>
              <p className="text-[11px] text-[#6A4F58]">
                {isAr ? 'تُضاف الكونزات تلقائياً وفورياً إلى رصيد الصديق الحالي.' : 'COINS credit automatically to the friend live balance.'}
              </p>
              <div className="flex gap-1.5">
                <input
                  required
                  value={toUid}
                  onChange={(e) => {
                    setToUid(e.target.value);
                    setLookedUpUser(null);
                  }}
                  placeholder={isAr ? 'آيدي الصديق (مثال: طفران أو 12345678)' : 'Friend ID or UID'}
                  className="flex-1 min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs font-bold text-[#1E1115] placeholder:text-[#8E757E]"
                />
                {onLookupId && (
                  <button
                    type="button"
                    disabled={lookingUp || !toUid.trim()}
                    onClick={handleLookupFriend}
                    className="min-h-[42px] rounded-xl border border-[#C89222]/50 bg-[#FFF8E6] px-3 text-[11px] font-bold text-[#8A5B09] hover:bg-[#FEF3D0] disabled:opacity-50 whitespace-nowrap"
                  >
                    {lookingUp ? '...' : (isAr ? 'تحقق' : 'Check')}
                  </button>
                )}
              </div>
              {lookedUpUser && (
                <div className="rounded-xl border border-[#0F766E]/30 bg-[#EFFAF8] px-3 py-2 text-[11px] font-bold text-[#0F766E] flex items-center justify-between gap-2">
                  <span>
                    ✓ {isAr ? `${lookedUpUser.displayName} (ID: ${lookedUpUser.tafranId})` : `${lookedUpUser.displayName}`}
                  </span>
                  <span className={`inline-flex items-center gap-1 text-[10px] ${lookedUpUser.isOnline ? 'text-[#0F766E]' : 'text-[#5E464E]'}`}>
                    <span className={`h-2 w-2 rounded-full ${lookedUpUser.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-[#8E757E]'}`} />
                    {isAr ? (lookedUpUser.isOnline ? 'متصل الآن' : 'سيُضاف فوراً لحسابه') : (lookedUpUser.isOnline ? 'Online' : 'Credited')}
                  </span>
                </div>
              )}
              <input
                value={toName}
                onChange={(e) => setToName(e.target.value)}
                placeholder={isAr ? 'اسم المستلم (اختياري)' : 'Recipient name'}
                className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
              />
              <div className="space-y-1.5">
                <input
                  required
                  inputMode="numeric"
                  value={txAmount}
                  onChange={(e) => setTxAmount(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                  placeholder={isAr ? 'المبلغ بالكونز (مثال: 100000000)' : 'Amount in COINS'}
                  className="w-full min-h-[42px] rounded-xl border border-[#C89222]/55 bg-[#FFFDF7] px-3 text-xs font-mono font-bold text-[#6E142C] placeholder:text-[#8E757E]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TRANSFER_AMOUNTS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => {
                        sfx.tap();
                        setTxAmount(p.value);
                      }}
                      className={`min-h-[30px] rounded-lg border px-2.5 text-[10px] font-bold transition ${
                        txAmount === p.value
                          ? 'border-[#6E142C] bg-[#6E142C] text-white'
                          : 'border-[#EADFE2] bg-[#FBF8F9] text-[#5E464E] hover:border-[#6E142C]/50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                placeholder={isAr ? 'ملاحظة (اختياري)' : 'Note'}
                className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
              />
              <button
                type="submit"
                disabled={sendingTx}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl tafran-burgundy-bar text-xs font-extrabold text-[#FFE28A] hover:brightness-110 transition disabled:opacity-60 shadow-sm"
              >
                <Send className="h-4 w-4" />
                {sendingTx
                  ? (isAr ? 'جاري التحويل الفوري...' : 'Sending...')
                  : (isAr ? 'تحويل فوري إلى رصيد الصديق' : 'Send COINS Now')}
              </button>
            </form>

            <div className="lg:col-span-2 rounded-2xl border border-[#EADFE2] bg-white p-5 shadow-xs">
              <h2 className="text-sm font-black text-[#1E1115] mb-3">{isAr ? 'سجل العمليات' : 'Transaction Ledger'}</h2>
              {!wallet || wallet.transactions.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#6A4F58]">
                  {profile ? (isAr ? 'لا توجد عمليات مسجلة بعد.' : 'No transactions yet.') : isAr ? 'سجّل دخولك لعرض سجل محفظتك.' : 'Sign in to view your ledger.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#F0E8EB] text-[#6A4F58] text-start">
                        <th className="py-2 text-start font-bold">{isAr ? 'العملية' : 'Type'}</th>
                        <th className="py-2 text-start font-bold">{isAr ? 'التفاصيل' : 'Details'}</th>
                        <th className="py-2 text-end font-bold">{isAr ? 'المبلغ' : 'Amount'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E8EB]">
                      {wallet.transactions.map((t) => {
                        const incomingTx = t.toUid === profile?.uid;
                        const label = isAr
                          ? t.type === 'transfer'
                            ? incomingTx
                              ? 'تحويل وارد'
                              : 'تحويل صادر'
                            : TX_TYPE_LABELS_AR[t.type] || t.type
                          : t.type;
                        const party = t.type === 'transfer'
                          ? (incomingTx ? `${isAr ? 'من:' : 'From:'} ${t.fromName}` : `${isAr ? 'إلى:' : 'To:'} ${t.toName}`)
                          : '';
                        return (
                          <tr key={t.id}>
                            <td className="py-2.5 font-bold text-[#1E1115] whitespace-nowrap">{label}</td>
                            <td className="py-2.5 text-[#5E464E]">
                              <div>{t.note}</div>
                              {party && <div className="text-[10px] text-[#8E757E] mt-0.5">{party}</div>}
                            </td>
                            <td className={`py-2.5 text-end font-mono font-bold tabular-nums whitespace-nowrap ${incomingTx ? 'text-[#0F766E]' : 'text-[#9D2459]'}`}>
                              {incomingTx ? '+' : '-'}{formatCoins(t.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GIFTS STORE */}
      {view === 'gifts' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl bg-[#9D2459] flex items-center justify-center shadow-sm shrink-0">
              <Gift className="h-6 w-6 text-[#FFE28A]" />
            </span>
            <div>
              <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'متجر الهدايا الملكية' : 'Royal Gift Store'}</h1>
              <p className="text-xs text-[#6A4F58]">{isAr ? 'هدايا ثلاثية الأبعاد وتأثيرات كاملة داخل الغرف الصوتية' : '3D luxury gifts with full-screen room animations'}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {(liveGifts && liveGifts.length > 0 ? liveGifts : GIFTS_CATALOG)
              .filter((g) => (g as { enabled?: boolean }).enabled !== false)
              .map((gift) => (
              <div key={gift.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 flex flex-col items-center text-center shadow-xs hover:border-[#6E142C]/35 transition">
                <GiftIcon gift={gift} size="lg" />
                <h3 className="mt-3 text-sm font-black text-[#1E1115]">{isAr ? gift.nameAr : gift.nameEn}</h3>
                <p className="mt-0.5 text-[11px] text-[#6A4F58]">
                  {gift.rarity} {gift.fullScreen ? `· ${isAr ? 'تأثير كامل' : 'Full screen'}` : ''}
                </p>
                <p className="mt-2 font-mono text-sm font-black text-[#8A5B09] tabular-nums">
                  {formatCoins(gift.priceCoins)} {isAr ? 'كونز' : 'COINS'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STORE & COIN PACKAGES */}
      {view === 'store' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl tafran-burgundy-bar flex items-center justify-center shadow-sm shrink-0">
              <ShoppingBag className="h-6 w-6 text-[#FFE28A]" />
            </span>
            <div>
              <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'المتجر وباقات الكونز' : 'Coin Store & Packages'}</h1>
              <p className="text-xs text-[#8A5B09] mt-0.5 font-medium">
                {isAr
                  ? `الحد الأدنى للشحن عبر الإدارة هو ${formatCoins(MIN_RECHARGE_AMOUNT)} كونز (100 مليون). تنبيه: بوابة الدفع الحقيقية غير مفعّلة بعد — الكونز افتراضية للترفيه.`
                  : `Admin recharge minimum: ${formatCoins(MIN_RECHARGE_AMOUNT)} COINS. Notice: live payment gateways are not activated yet.`}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COIN_PACKAGES.map((pack) => (
              <div key={pack.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 flex flex-col justify-between shadow-xs hover:border-[#C89222]/60 transition">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-[#1E1115]">{isAr ? pack.nameAr : pack.nameEn}</h3>
                    <span className="h-9 w-9 rounded-xl bg-[#FFF8E6] flex items-center justify-center">
                      <Coins className="h-5 w-5 text-[#C89222]" />
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-2xl font-extrabold text-burgundy-gradient tabular-nums">
                    {formatCoins(pack.coins)}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#0F766E]">
                    +{formatCoins(pack.bonus)} {isAr ? 'كونز هدية إضافية' : 'Bonus COINS'}
                  </p>
                </div>
                <button
                  disabled
                  className="mt-5 w-full min-h-[42px] rounded-xl border border-[#EADFE2] bg-[#FBF8F9] text-xs font-bold text-[#6A4F58] cursor-not-allowed"
                >
                  {isAr ? `${pack.priceLabel} · بانتظار ربط الدفع` : `${pack.priceLabel} · Gateway Pending`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AGENCIES & RANKINGS & CHALLENGES */}
      {view === 'agencies' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="h-12 w-12 rounded-2xl tafran-burgundy-bar flex items-center justify-center shadow-sm shrink-0">
                <Building2 className="h-6 w-6 text-[#FFE28A]" />
              </span>
              <div>
                <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'نظام الوكالات ودوري الإنجازات' : 'Agencies & League'}</h1>
                <p className="text-xs text-[#6A4F58]">
                  {isAr
                    ? 'أنشئ وكالتك، عيّن المالك والوكيل والمشرفين، سجّل المضيفين والمضيفات، وتصدر الترتيب في التحديات!'
                    : 'Create agencies, assign owners/agents/supervisors, register male & female hosts, and compete!'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadServerAgencies()}
              className="min-h-[36px] rounded-xl border border-[#EADFE2] bg-white px-3 text-xs font-bold text-[#6E142C] hover:bg-[#FDF4F6]"
            >
              {isAr ? 'تحديث الترتيب' : 'Refresh'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Create Agency Form */}
            <form onSubmit={handleAgencySubmit} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-3 h-fit shadow-xs">
              <h2 className="text-sm font-black text-[#6E142C]">{isAr ? 'إنشاء وكالة جديدة' : 'Create New Agency'}</h2>
              <input
                required
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder={isAr ? 'اسم الوكالة' : 'Agency Name'}
                className="w-full min-h-[40px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={agencyCode}
                  onChange={(e) => setAgencyCode(e.target.value)}
                  placeholder={isAr ? 'كود الوكالة (اختياري)' : 'Code (optional)'}
                  className="min-h-[40px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs font-mono text-[#6E142C] placeholder:text-[#8E757E]"
                />
                <input
                  value={agencyAgentId}
                  onChange={(e) => setAgencyAgentId(e.target.value)}
                  placeholder={isAr ? 'آيدي الوكيل (اختياري)' : 'Agent ID (optional)'}
                  className="min-h-[40px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
                />
              </div>
              <textarea
                rows={2}
                value={agencyDesc}
                onChange={(e) => setAgencyDesc(e.target.value)}
                placeholder={isAr ? 'وصف الوكالة ونشاطها الترفيهي...' : 'Agency description...'}
                className="w-full rounded-xl border border-[#DECED3] bg-[#FBF8F9] p-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
              />
              <button
                type="submit"
                disabled={agencyBusy}
                className="w-full min-h-[42px] rounded-xl tafran-burgundy-bar text-xs font-black text-[#FFE28A] disabled:opacity-50"
              >
                {agencyBusy ? '...' : isAr ? 'إنشاء الوكالة الآن' : 'Create Agency'}
              </button>
            </form>

            {/* Ranked Agencies List */}
            <div className="lg:col-span-2 rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-3 shadow-xs">
              <h2 className="text-sm font-black text-[#1E1115]">
                {isAr ? `ترتيب الوكالات حسب النشاط والإنجازات (${serverAgencies.length})` : `Ranked Agencies (${serverAgencies.length})`}
              </h2>
              {serverAgencies.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#6A4F58]">
                  {isAr ? 'لا توجد وكالات مسجلة بعد. أنشئ أول وكالة الآن!' : 'No agencies yet.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {serverAgencies.map((ag, idx) => {
                    const rank = idx + 1;
                    const isManager =
                      Boolean(profile?.isAdmin) ||
                      (profile &&
                        (ag.ownerUid === profile.uid ||
                          ag.agentUid === profile.uid ||
                          ag.supervisors.some((s) => s.uid === profile.uid)));
                    const isExpanded = expandedAgencyId === ag.id;
                    const maleHosts = ag.hosts.filter((h) => h.gender === 'male').length;
                    const femaleHosts = ag.hosts.filter((h) => h.gender === 'female').length;
                    return (
                      <div key={ag.id} className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${
                                rank === 1
                                  ? 'bg-[#C89222] text-white'
                                  : rank === 2
                                  ? 'bg-[#6E142C] text-white'
                                  : rank === 3
                                  ? 'bg-[#9D2459] text-white'
                                  : 'bg-[#F0E8EB] text-[#5E464E]'
                              }`}
                            >
                              #{rank}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-black text-[#1E1115] truncate">
                                {ag.name}{' '}
                                <span className="font-mono text-[11px] text-[#8A5B09]">({ag.code})</span>
                              </p>
                              <p className="text-[11px] text-[#6A4F58] truncate">
                                {isAr ? 'المالك:' : 'Owner:'} {ag.ownerName} ({ag.ownerTafranId}) · {isAr ? 'الوكيل:' : 'Agent:'} {ag.agentName} ({ag.agentTafranId})
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleAgencyAction(ag.id, { action: 'join-member' })}
                              className="min-h-[32px] rounded-xl bg-[#EFFAF8] border border-[#0F766E]/35 px-3 text-[11px] font-bold text-[#0F766E]"
                            >
                              {isAr ? 'انضمام كعضو' : 'Join'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedAgencyId(isExpanded ? null : ag.id)}
                              className="min-h-[32px] rounded-xl bg-white border border-[#DECED3] px-3 text-[11px] font-bold text-[#6E142C]"
                            >
                              {isExpanded ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'التفاصيل والإدارة' : 'Details')}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[10px]">
                          <div className="rounded-xl bg-white border border-[#EADFE2] p-2">
                            <p className="font-mono font-black text-[#8A5B09]">{ag.activityScore}</p>
                            <p className="text-[#6A4F58]">{isAr ? 'النشاط' : 'Activity'}</p>
                          </div>
                          <div className="rounded-xl bg-white border border-[#EADFE2] p-2">
                            <p className="font-mono font-black text-[#6E142C]">{ag.achievementsCount}</p>
                            <p className="text-[#6A4F58]">{isAr ? 'الإنجازات' : 'Achievements'}</p>
                          </div>
                          <div className="rounded-xl bg-white border border-[#EADFE2] p-2">
                            <p className="font-mono font-black text-[#9D2459]">👨 {maleHosts} / 👩 {femaleHosts}</p>
                            <p className="text-[#6A4F58]">{isAr ? 'مضيفون / مضيفات' : 'Hosts M/F'}</p>
                          </div>
                          <div className="rounded-xl bg-white border border-[#EADFE2] p-2">
                            <p className="font-mono font-black text-[#0F766E]">{ag.supervisors.length}</p>
                            <p className="text-[#6A4F58]">{isAr ? 'المشرفون' : 'Supervisors'}</p>
                          </div>
                          <div className="rounded-xl bg-white border border-[#EADFE2] p-2">
                            <p className="font-mono font-black text-[#1E1115]">{ag.members.length}</p>
                            <p className="text-[#6A4F58]">{isAr ? 'الأعضاء' : 'Members'}</p>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-3 border-t border-[#F0E8EB] space-y-3">
                            {isManager && (
                              <div className="rounded-xl border border-[#C89222]/35 bg-[#FDF4F6] p-3 space-y-2">
                                <p className="text-xs font-black text-[#6E142C]">
                                  {isAr ? 'لوحة إدارة الوكالة (المالك / الوكيل / المشرفون)' : 'Agency Management'}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <select
                                    value={manageActionType}
                                    onChange={(e) => setManageActionType(e.target.value as typeof manageActionType)}
                                    className="min-h-[36px] rounded-xl border border-[#DECED3] bg-white px-2.5 text-xs text-[#1E1115]"
                                  >
                                    <option value="add-host-male">{isAr ? 'تسجيل مضيف (ذكر)' : 'Add Host (Male)'}</option>
                                    <option value="add-host-female">{isAr ? 'تسجيل مضيفة (أنثى)' : 'Add Host (Female)'}</option>
                                    <option value="add-member">{isAr ? 'إضافة عضو للوكالة' : 'Add Member'}</option>
                                    <option value="add-supervisor">{isAr ? 'تعيين مشرف وكالة' : 'Assign Supervisor'}</option>
                                    <option value="add-moderator">{isAr ? 'تعيين مسؤول وكالة' : 'Assign Moderator'}</option>
                                    <option value="assign-agent">{isAr ? 'تعيين وكيل الوكالة' : 'Assign Agent'}</option>
                                  </select>
                                  <input
                                    value={manageTargetId}
                                    onChange={(e) => setManageTargetId(e.target.value)}
                                    placeholder={isAr ? 'آيدي العضو...' : 'Member ID...'}
                                    className="flex-1 min-w-[130px] min-h-[36px] rounded-xl border border-[#DECED3] bg-white px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
                                  />
                                  <button
                                    type="button"
                                    disabled={agencyBusy || !manageTargetId.trim()}
                                    onClick={() => {
                                      const payload =
                                        manageActionType === 'add-host-male'
                                          ? { action: 'add-host', targetId: manageTargetId.trim(), gender: 'male' }
                                          : manageActionType === 'add-host-female'
                                          ? { action: 'add-host', targetId: manageTargetId.trim(), gender: 'female' }
                                          : manageActionType === 'add-supervisor'
                                          ? { action: 'add-supervisor', targetId: manageTargetId.trim(), role: 'supervisor' }
                                          : manageActionType === 'add-moderator'
                                          ? { action: 'add-supervisor', targetId: manageTargetId.trim(), role: 'moderator' }
                                          : { action: manageActionType, targetId: manageTargetId.trim() };
                                      void handleAgencyAction(ag.id, payload);
                                    }}
                                    className="min-h-[36px] rounded-xl bg-[#6E142C] px-4 text-xs font-bold text-white disabled:opacity-50"
                                  >
                                    {isAr ? 'تطبيق' : 'Apply'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleAgencyAction(ag.id, { action: 'log-activity', points: 50 })}
                                    className="min-h-[36px] rounded-xl bg-[#FFF8E6] border border-[#C89222]/45 px-3 text-[11px] font-bold text-[#8A5B09]"
                                  >
                                    {isAr ? '+50 نشاط' : '+50 Activity'}
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div className="rounded-xl bg-white border border-[#EADFE2] p-3 space-y-1.5">
                                <p className="font-bold text-[#6E142C]">{isAr ? 'المشرفون والمسؤولون' : 'Supervisors & Mods'}</p>
                                {ag.supervisors.length === 0 ? (
                                  <p className="text-[11px] text-[#8E757E]">{isAr ? 'لا يوجد مشرفون بعد.' : 'None yet.'}</p>
                                ) : (
                                  ag.supervisors.map((s) => (
                                    <div key={s.uid} className="flex items-center justify-between text-[11px] text-[#1E1115]">
                                      <span>{s.name} ({s.tafranId})</span>
                                      <span className="font-bold text-[#8A5B09]">{s.role === 'moderator' ? 'مسؤول' : 'مشرف'}</span>
                                    </div>
                                  ))
                                )}
                              </div>
                              <div className="rounded-xl bg-white border border-[#EADFE2] p-3 space-y-1.5">
                                <p className="font-bold text-[#6E142C]">{isAr ? 'المضيفون والمضيفات' : 'Hosts (M/F)'}</p>
                                {ag.hosts.length === 0 ? (
                                  <p className="text-[11px] text-[#8E757E]">{isAr ? 'لا يوجد مضيفون مسجلون بعد.' : 'None yet.'}</p>
                                ) : (
                                  ag.hosts.map((h) => (
                                    <div key={h.uid} className="flex items-center justify-between text-[11px] text-[#1E1115]">
                                      <span>{h.gender === 'female' ? '👩' : '👨'} {h.name} ({h.tafranId})</span>
                                      <span className="font-bold text-[#0F766E]">{h.gender === 'female' ? 'مضيفة' : 'مضيف'}</span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Agency Events & Challenges */}
          <div className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#6E142C] flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#C89222]" />
                {isAr ? 'فعاليات وتحديات وجوائز بين الوكالات' : 'Agency Challenges & Prizes'}
              </h2>
            </div>

            {authedFetch && (
              <form onSubmit={handleCreateChallenge} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={challengeTitle}
                  onChange={(e) => setChallengeTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان تحدي الوكالات الجديد...' : 'New challenge title...'}
                  className="min-h-[40px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
                />
                <input
                  value={challengePrize}
                  onChange={(e) => setChallengePrize(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                  placeholder={isAr ? 'الجائزة بالكونز' : 'Prize COINS'}
                  className="min-h-[40px] rounded-xl border border-[#C89222]/50 bg-[#FFFDF7] px-3 text-xs font-mono font-bold text-[#6E142C]"
                />
                <button
                  type="submit"
                  disabled={agencyBusy || !challengeTitle.trim()}
                  className="min-h-[40px] rounded-xl tafran-burgundy-bar text-xs font-black text-[#FFE28A] disabled:opacity-50"
                >
                  {isAr ? 'إطلاق تحدي وكالات' : 'Launch Challenge'}
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {agencyChallenges.length === 0 ? (
                <p className="text-xs text-[#6A4F58] col-span-2 text-center py-6">
                  {isAr ? 'لا توجد تحديات بين الوكالات حالياً. يمكن لأصحاب الوكالات والإدارة إطلاق تحدٍ جديد!' : 'No agency challenges yet.'}
                </p>
              ) : (
                agencyChallenges.map((ch) => (
                  <div key={ch.id} className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black text-[#1E1115]">{ch.title}</p>
                      <span className="rounded-full bg-[#FFF8E6] border border-[#C89222]/40 px-2.5 py-0.5 font-mono text-[10px] font-black text-[#8A5B09]">
                        🏆 {formatCoins(ch.prizeCoins)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6A4F58]">{ch.description}</p>
                    {ch.winnerAgencyName ? (
                      <p className="text-xs font-bold text-[#0F766E]">
                        🥇 {isAr ? `الوكالة الفائزة: ${ch.winnerAgencyName}` : `Winner: ${ch.winnerAgencyName}`}
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <select
                          value={joinChallengeAgencyId}
                          onChange={(e) => setJoinChallengeAgencyId(e.target.value)}
                          className="flex-1 min-h-[34px] rounded-lg border border-[#DECED3] bg-white px-2 text-xs text-[#1E1115]"
                        >
                          <option value="">{isAr ? 'اختر وكالتك للمنافسة...' : 'Select agency...'}</option>
                          {serverAgencies.map((a) => (
                            <option key={a.id} value={a.id}>{a.name} ({a.code})</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!joinChallengeAgencyId || agencyBusy}
                          onClick={() => void handleJoinChallenge(ch.id, joinChallengeAgencyId)}
                          className="min-h-[34px] rounded-lg bg-[#6E142C] px-3 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          {isAr ? 'مشاركة +120' : 'Compete +120'}
                        </button>
                      </div>
                    )}
                    {ch.participants.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-[#F0E8EB] text-[11px]">
                        {[...ch.participants]
                          .sort((a, b) => b.score - a.score)
                          .slice(0, 4)
                          .map((p, i) => (
                            <div key={p.agencyId} className="flex justify-between text-[#5E464E]">
                              <span>#{i + 1} {p.agencyName}</span>
                              <span className="font-mono font-bold text-[#8A5B09]">{p.score} pts</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* HOSTS (Male & Female Registration & Directory) */}
      {view === 'hosts' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl bg-[#9D2459] flex items-center justify-center shadow-sm shrink-0">
              <Mic className="h-6 w-6 text-[#FFE28A]" />
            </span>
            <div>
              <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'نظام المضيفين والمضيفات' : 'Official Hosts'}</h1>
              <p className="text-xs text-[#6A4F58]">{isAr ? 'تسجيل المضيفين والمضيفات ضمن الوكالات — بدون تارجت إلزامي!' : 'Register male & female hosts with zero mandatory targets!'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form onSubmit={handleHostSubmit} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-3 h-fit shadow-xs">
              <h2 className="text-sm font-black text-[#1E1115]">{isAr ? 'تسجيل مضيف / مضيفة' : 'Register as Host'}</h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHostGender('male')}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border transition ${
                    hostGender === 'male' ? 'border-[#0F766E] bg-[#EFFAF8] text-[#0F766E]' : 'border-[#EADFE2] bg-[#FBF8F9] text-[#6A4F58]'
                  }`}
                >
                  👨 {isAr ? 'مضيف' : 'Male Host'}
                </button>
                <button
                  type="button"
                  onClick={() => setHostGender('female')}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border transition ${
                    hostGender === 'female' ? 'border-[#9D2459] bg-[#FCF1F6] text-[#9D2459]' : 'border-[#EADFE2] bg-[#FBF8F9] text-[#6A4F58]'
                  }`}
                >
                  👩 {isAr ? 'مضيفة' : 'Female Host'}
                </button>
              </div>
              <select
                value={hostAgencyId}
                onChange={(e) => setHostAgencyId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-sm text-[#1E1115]"
              >
                <option value="OFFICIAL">{isAr ? 'الوكالة الرسمية – طفران' : 'Official Tafran Agency'}</option>
                {serverAgencies.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.code})</option>
                ))}
                {agencies.filter((a) => a.status === 'approved').map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.code})</option>
                ))}
              </select>
              <textarea
                rows={3}
                value={hostNote}
                onChange={(e) => setHostNote(e.target.value)}
                placeholder={isAr ? 'خبرتك ومواعيد تواجدك اليومي...' : 'Your schedule and experience...'}
                className="w-full rounded-xl border border-[#DECED3] bg-[#FBF8F9] p-3 text-sm text-[#1E1115] placeholder:text-[#8E757E]"
              />
              <button type="submit" className="w-full min-h-[44px] rounded-xl tafran-burgundy-bar text-xs font-black text-[#FFE28A]">
                {isAr ? 'تأكيد تسجيل المضيف / المضيفة' : 'Submit Host Registration'}
              </button>
            </form>

            <div className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-3 shadow-xs">
              <h2 className="text-sm font-black text-[#1E1115]">{isAr ? 'المضيفون والمضيفات المسجلون' : 'Registered Hosts'}</h2>
              {serverAgencies.flatMap((a) => a.hosts.map((h) => ({ ...h, agencyName: a.name }))).length === 0 && hostApps.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#6A4F58]">{isAr ? 'لا توجد طلبات مسجلة حالياً.' : 'No host applications yet.'}</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {serverAgencies.flatMap((a) =>
                    a.hosts.map((h) => (
                      <div key={`${a.id}_${h.uid}`} className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-[#1E1115]">
                            {h.gender === 'female' ? '👩' : '👨'} {h.name} ({h.tafranId})
                          </p>
                          <p className="text-[10px] text-[#6A4F58]">{a.name}</p>
                        </div>
                        <span className="text-[10px] font-bold text-[#0F766E]">
                          {h.gender === 'female' ? 'مضيفة معتمدة' : 'مضيف معتمد'}
                        </span>
                      </div>
                    )),
                  )}
                  {hostApps.map((h) => (
                    <div key={h.id} className="rounded-xl border border-[#EADFE2] bg-[#FBF8F9] p-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#1E1115]">{h.displayName}</p>
                        <p className="text-[10px] text-[#6A4F58]">{h.note || h.agencyId}</p>
                      </div>
                      <span className="text-[10px] font-bold text-[#8A5B09]">{h.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COMPETITIONS */}
      {view === 'competitions' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl bg-[#C89222] flex items-center justify-center shadow-sm shrink-0">
              <Trophy className="h-6 w-6 text-white" />
            </span>
            <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'التحديات والمسابقات الرسمية' : 'Official Competitions'}</h1>
          </div>
          {competitions.length === 0 ? (
            <div className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-10 text-center text-sm text-[#6A4F58]">
              {isAr ? 'لا توجد مسابقات مضافة حالياً. يمكن للإدارة إنشاء المسابقات اليومية والأسبوعية والشهرية من لوحة الإدارة.' : 'No active competitions yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {competitions.map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-[#6A4F58]">
                    <span>{c.cadence} · {c.status}</span>
                    <span className="font-mono font-bold text-[#8A5B09] tabular-nums">{formatCoins(c.prizeCoins)} {isAr ? 'كونز' : 'COINS'}</span>
                  </div>
                  <h3 className="mt-2 text-base font-black text-[#1E1115]">{c.title}</h3>
                  <p className="mt-1 text-xs text-[#5E464E]">{c.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EVENTS */}
      {view === 'events' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 rounded-2xl bg-[#0F766E] flex items-center justify-center shadow-sm shrink-0">
              <CalendarDays className="h-6 w-6 text-white" />
            </span>
            <h1 className="text-2xl font-black text-[#1E1115]">{isAr ? 'جدول الفعاليات والحفلات' : 'Events & Parties'}</h1>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {INITIAL_EVENTS.map((ev) => (
              <div key={ev.id} className="rounded-2xl border border-[#EADFE2] bg-white p-5 space-y-2 shadow-xs">
                <p className="text-xs font-bold text-[#0F766E]">{ev.category} · {ev.dateLabel}</p>
                <h3 className="text-base font-black text-[#1E1115]">{isAr ? ev.titleAr : ev.titleEn}</h3>
                <p className="text-xs text-[#5E464E] leading-relaxed">{ev.description}</p>
                <div className="pt-3 border-t border-[#F0E8EB] flex items-center justify-between text-xs text-[#6A4F58]">
                  <span>{ev.hostName}</span>
                  <span className="font-mono font-bold text-[#8A5B09]">{ev.prizeLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIP TIERS (1–5 Royal Showcase) */}
      {view === 'vip' && (
        <VipShowcaseView
          lang={lang}
          profile={profile}
          wallet={wallet}
          vipTiers={vipTiers}
          onBack={onBack}
          onOpenWallet={onOpenWallet || onBack}
          onSignIn={onSignIn}
          onPurchaseVip={onPurchaseVip}
          onClaimVipDaily={onClaimVipDaily}
        />
      )}

      {/* LEADERBOARDS (الملياردير / النجوم / الغرفة + اليومي / الأسبوعي / الشهري) */}
      {view === 'leaderboards' && (
        <div className="space-y-4">
          <div className="rounded-3xl tafran-burgundy-bar p-4 sm:p-5 border border-[#E8C56E]/45 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-5 sm:gap-7 mx-auto">
                {([
                  { id: 'richest' as const, label: isAr ? 'الملياردير' : 'Billionaires' },
                  { id: 'giftReceivers' as const, label: isAr ? 'النجوم' : 'Stars' },
                  { id: 'gameWinners' as const, label: isAr ? 'الغرفة' : 'Rooms' },
                ]).map((t) => {
                  const active = lbTab === t.id || (t.id === 'richest' && lbTab === 'giftSenders');
                  return (
                    <button
                      key={t.id}
                      onClick={() => setLbTab(t.id)}
                      className={`pb-1.5 text-sm sm:text-base font-black transition border-b-2 whitespace-nowrap ${
                        active ? 'text-[#FFE28A] border-[#FFE28A]' : 'text-white/70 border-transparent hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
              {onRefreshLeaderboards && (
                <button
                  onClick={onRefreshLeaderboards}
                  className="min-h-[34px] rounded-full bg-white/12 border border-[#FFE28A]/45 hover:bg-white/20 px-3 text-[11px] font-bold text-[#FFE28A] shrink-0"
                >
                  {isAr ? 'تحديث' : 'Sync'}
                </button>
              )}
            </div>

            {/* Time Range Switcher */}
            <div className="mx-auto max-w-sm rounded-full bg-[#3A0816]/80 border border-[#FFE28A]/25 p-1 grid grid-cols-3 gap-1">
              {([
                { id: 'daily' as const, label: isAr ? 'اليومي' : 'Daily' },
                { id: 'weekly' as const, label: isAr ? 'الأسبوعي' : 'Weekly' },
                { id: 'monthly' as const, label: isAr ? 'الشهري' : 'Monthly' },
              ]).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setLbPeriod(p.id)}
                  className={`min-h-[34px] rounded-full text-xs font-extrabold transition ${
                    lbPeriod === p.id
                      ? 'bg-gradient-to-l from-[#FFE28A] to-[#C89222] text-[#4A0B1C] shadow'
                      : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {(lbTab === 'richest' || lbTab === 'giftSenders') && (
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => setLbTab('richest')}
                  className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold border transition ${
                    lbTab === 'richest'
                      ? 'bg-[#FFE28A] border-[#FFE28A] text-[#4A0B1C]'
                      : 'bg-white/10 border-[#FFE28A]/35 text-[#FFE28A]'
                  }`}
                >
                  👑 {isAr ? 'أغنى المستخدمين' : 'Wealth'}
                </button>
                <button
                  onClick={() => setLbTab('giftSenders')}
                  className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold border transition ${
                    lbTab === 'giftSenders'
                      ? 'bg-[#FFE28A] border-[#FFE28A] text-[#4A0B1C]'
                      : 'bg-white/10 border-[#FFE28A]/35 text-[#FFE28A]'
                  }`}
                >
                  🎁 {isAr ? 'مرسلو الهدايا' : 'Senders'}
                </button>
              </div>
            )}

            {/* Top 3 Podium (#2 Left | #1 Center Elevated Gold | #3 Right) */}
            {(() => {
              const list = leaderboards?.[lbTab] || [];
              if (list.length === 0) return null;
              const p1 = list[0];
              const p2 = list[1];
              const p3 = list[2];
              const podiumOrder = [
                { entry: p2, rank: 2, height: 'pt-6', ring: 'ring-white/85 shadow-md', badge: 'bg-white text-[#6E142C]', box: 'from-white/18 to-[#3A0816]/45', size: 'h-16 w-16' },
                { entry: p1, rank: 1, height: 'pt-0', ring: 'ring-[#FFE28A] shadow-[0_0_24px_rgba(255,226,138,0.55)]', badge: 'bg-gradient-to-l from-[#FFE28A] to-[#C89222] text-[#4A0B1C]', box: 'from-[#FFE28A]/28 to-[#3A0816]/45', size: 'h-20 w-20' },
                { entry: p3, rank: 3, height: 'pt-8', ring: 'ring-[#E8C56E]/75 shadow-md', badge: 'bg-[#C89222] text-white', box: 'from-[#C89222]/22 to-[#3A0816]/45', size: 'h-14 w-14' },
              ];
              return (
                <div className="grid grid-cols-3 gap-2 items-end pt-3">
                  {podiumOrder.map((slot) => (
                    <div key={slot.rank} className={`${slot.height} flex flex-col items-center text-center`}>
                      {slot.entry ? (
                        <div className={`w-full rounded-t-3xl border border-b-0 border-white/20 bg-gradient-to-b ${slot.box} px-2 pt-3 pb-3 flex flex-col items-center gap-1.5`}>
                          <div className="relative">
                            {slot.rank === 1 && (
                              <span className="absolute -top-4 inset-x-0 text-center text-lg leading-none">👑</span>
                            )}
                            <div className={`${slot.size} rounded-full overflow-hidden ring-2 ${slot.ring} bg-[#4A0B1C]`}>
                              {slot.entry.avatarUrl ? (
                                <img src={slot.entry.avatarUrl} alt={slot.entry.displayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-lg font-black text-[#FFE28A]">
                                  {slot.entry.displayName.slice(0, 1)}
                                </div>
                              )}
                            </div>
                            <span className={`absolute -bottom-1.5 start-1/2 -translate-x-1/2 h-5 min-w-[20px] px-1 rounded-full flex items-center justify-center text-[10px] font-black ${slot.badge}`}>
                              {slot.rank}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] font-black text-white truncate max-w-full">
                            {slot.entry.displayName}
                          </p>
                          <p className="font-mono text-[10px] font-black text-[#FFE28A] tabular-nums" dir="ltr">
                            {formatCoins(slot.entry.value)}
                          </p>
                        </div>
                      ) : (
                        <div className="w-full rounded-t-3xl border border-b-0 border-white/15 bg-white/8 px-2 py-6 text-[10px] text-white/60">
                          #{slot.rank}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="rounded-2xl border border-[#EADFE2] bg-white p-4 sm:p-5 shadow-xs">
            {(() => {
              const list = leaderboards?.[lbTab] || [];
              if (list.length === 0) {
                return (
                  <p className="py-8 text-center text-xs text-[#6A4F58]">
                    {isAr ? 'لا توجد بيانات بعد في هذا التصنيف. شارك الآن وتصدر القائمة!' : 'No entries yet.'}
                  </p>
                );
              }
              const rest = list.length > 3 ? list.slice(3) : [];
              if (rest.length === 0) {
                return (
                  <p className="py-4 text-center text-xs text-[#6A4F58]">
                    {isAr ? 'أبطال المنصة الثلاثة يتصدرون المشهد الآن.' : 'Top 3 champions lead the board.'}
                  </p>
                );
              }
              return (
                <div className="divide-y divide-[#F0E8EB]">
                  {rest.map((entry) => (
                    <div key={entry.uid} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 bg-[#FDF4F6] border border-[#EADFE2] text-[#6E142C] tabular-nums">
                          {entry.rank}
                        </span>
                        <div className="h-9 w-9 rounded-full overflow-hidden border border-[#EADFE2] bg-[#FBF8F9] shrink-0">
                          {entry.avatarUrl ? (
                            <img src={entry.avatarUrl} alt={entry.displayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-xs font-black text-[#6E142C]">
                              {entry.displayName.slice(0, 1)}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1E1115] truncate">
                            {entry.displayName} {entry.vipLevel > 0 && <span className="text-[10px] text-[#8A5B09] font-black">VIP{entry.vipLevel}</span>}
                          </p>
                          <p className="text-[11px] text-[#6A4F58] font-mono">
                            ID: {entry.tafranId}{entry.wins !== undefined ? ` · ${entry.wins} فوز` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-black text-[#8A5B09] tabular-nums shrink-0" dir="ltr">
                        {formatCoins(entry.value)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
