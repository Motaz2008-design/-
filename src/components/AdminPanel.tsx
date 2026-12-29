import React, { useEffect, useState } from 'react';
import { addDoc, collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { ArrowDown, ArrowRight, ArrowUp, Check, Coins, Crown, Edit3, ImagePlus, Megaphone, RefreshCw, Search, Shield, Sparkles, Trash2, Trophy, Users, X, Zap } from 'lucide-react';
import { AVATAR_FRAMES, ENTRANCE_EFFECTS, formatCoins, formatCompactCoins, MIN_RECHARGE_AMOUNT } from '../data/catalog';
import { db } from '../lib/firebase';
import { compressRoomImage } from '../lib/imageUtils';
import { MediaAvatar } from './MediaAvatar';
import type { DynamicBannerItem } from './AutoBannerCarousel';
import type {
  AdminAuditEntry,
  AgencyChallengeRecord,
  AgencyRecord,
  AgencyServerRecord,
  BannedUserItem,
  CustomCosmeticItem,
  DiscoverCard,
  EconomyOverview,
  HostApplication,
  Language,
  LoanRequestRecord,
  ReportRecord,
  UserProfile,
  VipTierConfig,
} from '../types';

interface AdminPanelProps {
  lang: Language;
  profile: UserProfile | null;
  economy: EconomyOverview | null;
  vipTiers: VipTierConfig[];
  onlineCount: number;
  roomCount: number;
  agencies: AgencyRecord[];
  hostApps: HostApplication[];
  onBack: () => void;
  onAdminEconomyAdjust: (payload: {
    targetUid?: string;
    targetName?: string;
    amount?: number;
    note?: string;
    dailyRewardAmount?: number;
    transferLimit?: number;
  }) => Promise<{ ok?: boolean; error?: string }>;
  onAdminRecharge: (targetId: string, amount: string | number, note: string) => Promise<{ ok?: boolean; message?: string; error?: string }>;
  onSaveVipTier: (tier: VipTierConfig) => Promise<{ ok?: boolean; error?: string }>;
  onAssignVip: (
    targetId: string,
    vipLevel: number,
    frameId: string,
    entranceId: string,
    avatarUrl?: string,
    coinsAmount?: string,
  ) => Promise<{ ok?: boolean; message?: string; error?: string }>;
  onFetchMembers: () => Promise<{
    members: Array<{
      uid: string;
      tafranId: string;
      displayName: string;
      balance: string;
      vipLevel: number;
      isOnline: boolean;
      isPending?: boolean;
    }>;
    error?: string;
  }>;
  onChangeMemberId: (targetId: string, newId: string, autoGenerate?: boolean) => Promise<{
    ok?: boolean;
    member?: { uid: string; tafranId: string; displayName: string; balance: string };
    message?: string;
    error?: string;
  }>;
  onAdminBalance?: (targetId: string, mode: 'add' | 'deduct' | 'set', amount: string, note: string) => Promise<{ ok?: boolean; error?: string; message?: string }>;
  onAdminBan?: (targetId: string, banned: boolean) => Promise<{ ok?: boolean; error?: string }>;
  adminGames?: Array<{ id: string; nameAr: string; enabled: boolean; minBet: string; maxBet: string; badge: string }>;
  onAdminUpdateGame?: (gameId: string, patch: { enabled?: boolean; minBet?: string; maxBet?: string; nameAr?: string }) => Promise<{ ok?: boolean; error?: string }>;
  adminGifts?: Array<{
    id: string;
    nameAr: string;
    priceCoins: string;
    enabled: boolean;
    category: string;
    imageUrl?: string;
    designedForId?: string;
    vipLevel?: number;
    videoDurationDays?: 10 | 20 | 30;
  }>;
  onAdminUpdateGift?: (giftId: string, patch: { nameAr?: string; price?: string; enabled?: boolean }) => Promise<{ ok?: boolean; error?: string }>;
  onSaveCustomGift?: (gift: {
    nameAr: string;
    priceCoins: string | number;
    imageUrl?: string;
    videoUrl?: string;
    designedForId?: string;
    vipLevel?: number;
    videoDurationDays?: 10 | 20 | 30;
  }) => Promise<{ ok?: boolean; error?: string }>;
  onDeleteCustomGift?: (giftId: string) => Promise<{ ok?: boolean; error?: string }>;
  onUploadMedia?: (file: File) => Promise<{ url?: string; error?: string }>;
  onAdminFetchRooms?: () => Promise<{ rooms: Array<{ id: string; title: string; ownerName: string; memberCount: number; moderatorsCount: number; isPrivate: boolean }> }>;
  onAdminRoomAction?: (roomId: string, action: 'lock' | 'unlock' | 'delete') => Promise<{ ok?: boolean; error?: string }>;
  onAdminFetchTransactions?: (q: string, type: string) => Promise<{ transactions: Array<{ id: string; type: string; fromName: string; toName: string; amount: string; note: string; createdAt: string }>; total: number }>;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onRefreshGames?: () => void;
  welcomeSplashUrl?: string;
  welcomeSplashEnabled?: boolean;
  welcomeSplashDurationSec?: number;
  homeBannerUrl?: string;
  discoverItems?: DiscoverCard[];
  roomsList?: Array<{ id: string; title: string }>;
  onSaveDiscoverItem?: (item: {
    kind: 'agency' | 'activity';
    title: string;
    description: string;
    imageUrl: string;
    roomId: string;
  }) => Promise<{ ok?: boolean; error?: string }>;
  onDeleteDiscoverItem?: (id: string) => Promise<{ ok?: boolean; error?: string }>;
  onAdminSaveSettings?: (patch: {
    noticeBanner?: string;
    welcomeMessage?: string;
    minRechargeAmount?: string;
    welcomeSplashUrl?: string;
    welcomeSplashEnabled?: boolean;
    welcomeSplashDurationSec?: number;
    homeBannerUrl?: string;
  }) => Promise<{ ok?: boolean; error?: string }>;
  loanRefreshTick?: number;
  onLoanResolvedRefresh?: () => void;
}

const RECHARGE_PRESETS = [
  { label: '100M', value: 100_000_000 },
  { label: '250M', value: 250_000_000 },
  { label: '500M', value: 500_000_000 },
  { label: '1B', value: 1_000_000_000 },
  { label: '5B', value: 5_000_000_000 },
  { label: '10B', value: 10_000_000_000 },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  lang,
  profile,
  economy,
  vipTiers,
  onlineCount,
  roomCount,
  agencies,
  hostApps,
  onBack,
  onAdminEconomyAdjust,
  onAdminRecharge,
  onSaveVipTier,
  onAssignVip,
  onFetchMembers,
  onChangeMemberId,
  onAdminBalance,
  onAdminBan,
  adminGames,
  onAdminUpdateGame,
  adminGifts,
  onAdminUpdateGift,
  onSaveCustomGift,
  onDeleteCustomGift,
  onUploadMedia,
  onAdminFetchRooms,
  onAdminRoomAction,
  onAdminFetchTransactions,
  authedFetch,
  onRefreshGames,
  welcomeSplashUrl,
  welcomeSplashEnabled,
  welcomeSplashDurationSec,
  homeBannerUrl,
  discoverItems = [],
  roomsList = [],
  onSaveDiscoverItem,
  onDeleteDiscoverItem,
  onAdminSaveSettings,
  loanRefreshTick = 0,
  onLoanResolvedRefresh,
}) => {
  const isAr = lang === 'ar';
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [msg, setMsg] = useState<{ text: string; isErr?: boolean } | null>(null);
  const [balTargetId, setBalTargetId] = useState('');
  const [balMode, setBalMode] = useState<'add' | 'deduct' | 'set'>('add');
  const [balAmount, setBalAmount] = useState('1000000');
  const [balNote, setBalNote] = useState('تعديل رصيد من لوحة المدير');
  const [banTargetId, setBanTargetId] = useState('');
  const [bannedUsersList, setBannedUsersList] = useState<BannedUserItem[]>([]);
  const [giftSearch, setGiftSearch] = useState('');
  const [giftPriceDrafts, setGiftPriceDrafts] = useState<Record<string, string>>({});
  const [adminRoomsList, setAdminRoomsList] = useState<Array<{ id: string; title: string; ownerName: string; memberCount: number; moderatorsCount: number; isPrivate: boolean }>>([]);
  const [txList, setTxList] = useState<Array<{ id: string; type: string; fromName: string; toName: string; amount: string; note: string; createdAt: string }>>([]);
  const [txQuery, setTxQuery] = useState('');
  const [txType, setTxType] = useState('all');
  const [noticeDraft, setNoticeDraft] = useState('');
  const [welcomeDraft, setWelcomeDraft] = useState('');
  const [homeBannerDraft, setHomeBannerDraft] = useState(homeBannerUrl || '');
  const [homeBannerUploading, setHomeBannerUploading] = useState(false);
  const [bannersList, setBannersList] = useState<DynamicBannerItem[]>([]);
  const [bannerImgDraft, setBannerImgDraft] = useState('');
  const [bannerTitleDraft, setBannerTitleDraft] = useState('');
  const [bannerSubtitleDraft, setBannerSubtitleDraft] = useState('');
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerSaving, setBannerSaving] = useState(false);
  const [cgVideoUploading, setCgVideoUploading] = useState(false);
  const [splashUrlDraft, setSplashUrlDraft] = useState(welcomeSplashUrl || '');
  const [splashEnabledDraft, setSplashEnabledDraft] = useState(welcomeSplashEnabled ?? true);
  const [splashDurationDraft, setSplashDurationDraft] = useState(welcomeSplashDurationSec || 5);
  const [splashUploading, setSplashUploading] = useState(false);

  // New Game creation & inline bet drafts
  const [newGameName, setNewGameName] = useState('');
  const [newGameMinBet, setNewGameMinBet] = useState('1000');
  const [newGameMaxBet, setNewGameMaxBet] = useState('500000000');
  const [newGameBadge, setNewGameBadge] = useState('×50');
  const [gameBetDrafts, setGameBetDrafts] = useState<Record<string, { minBet: string; maxBet: string }>>({});

  // Global/Targeted Notification, Audit Log, Agencies Admin & Backup
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifTargetId, setNotifTargetId] = useState('ALL');
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [adminAgenciesList, setAdminAgenciesList] = useState<AgencyServerRecord[]>([]);
  const [adminChallengesList, setAdminChallengesList] = useState<AgencyChallengeRecord[]>([]);
  const [loansList, setLoansList] = useState<LoanRequestRecord[]>([]);
  const [resolvingLoanId, setResolvingLoanId] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState('');

  useEffect(() => {
    setHomeBannerDraft(homeBannerUrl || '');
  }, [homeBannerUrl]);
  useEffect(() => {
    setSplashUrlDraft(welcomeSplashUrl || '');
  }, [welcomeSplashUrl]);
  useEffect(() => {
    if (typeof welcomeSplashEnabled === 'boolean') setSplashEnabledDraft(welcomeSplashEnabled);
  }, [welcomeSplashEnabled]);
  useEffect(() => {
    if (typeof welcomeSplashDurationSec === 'number') setSplashDurationDraft(welcomeSplashDurationSec);
  }, [welcomeSplashDurationSec]);

  // Recharge to Tafran ID (strict minimum 100,000,000 COINS)
  const [rechargeId, setRechargeId] = useState('');
  const [rechargeAmt, setRechargeAmt] = useState(String(MIN_RECHARGE_AMOUNT));
  const [rechargeNote, setRechargeNote] = useState('شحن رسمي من إدارة طفران شات');
  const [recharging, setRecharging] = useState(false);

  // Direct VIP/Frame/Entrance + Custom Image + Coins assignment to any Tafran ID / UID
  const [vipTargetId, setVipTargetId] = useState('');
  const [vipAssignLevel, setVipAssignLevel] = useState(5);
  const [vipAssignFrame, setVipAssignFrame] = useState('legendary-aura');
  const [vipAssignEntrance, setVipAssignEntrance] = useState('royal-lion');
  const [vipAssignAvatar, setVipAssignAvatar] = useState('');
  const [vipAssignCoins, setVipAssignCoins] = useState('');
  const [vipAvatarUploading, setVipAvatarUploading] = useState(false);

  // Custom VIP Animated/Image Gift builder state
  const [cgName, setCgName] = useState('');
  const [cgPrice, setCgPrice] = useState('100000');
  const [cgTargetId, setCgTargetId] = useState('');
  const [cgVipLevel, setCgVipLevel] = useState(5);
  const [cgImageUrl, setCgImageUrl] = useState('');
  const [cgVideoUrl, setCgVideoUrl] = useState('');
  const [cgImageUploading, setCgImageUploading] = useState(false);
  const [cgSaving, setCgSaving] = useState(false);
  const [cgVideoDurationDays, setCgVideoDurationDays] = useState<10 | 20 | 30>(10);
  const [cgStatus, setCgStatus] = useState<{ text: string; isErr?: boolean } | null>(null);

  // Custom Entrances & Frames designer by numeric ID
  const [customCosmeticsList, setCustomCosmeticsList] = useState<CustomCosmeticItem[]>([]);
  const [ccKind, setCcKind] = useState<'entrance' | 'frame'>('entrance');
  const [ccTargetId, setCcTargetId] = useState('');
  const [ccName, setCcName] = useState('');
  const [ccMediaUrl, setCcMediaUrl] = useState('');
  const [ccBorderColor, setCcBorderColor] = useState('#FDE68A');
  const [ccGlowColor, setCcGlowColor] = useState('#D4AF37');
  const [ccDays, setCcDays] = useState('30');
  const [ccSaving, setCcSaving] = useState(false);

  // Discover (يكتشف) Agencies & Activities builder state
  const [discSection, setDiscSection] = useState<'agency' | 'activity'>('agency');
  const [discTitle, setDiscTitle] = useState('');
  const [discSubtitle, setDiscSubtitle] = useState('');
  const [discImageUrl, setDiscImageUrl] = useState('');
  const [discRoomId, setDiscRoomId] = useState('');
  const [discSaving, setDiscSaving] = useState(false);

  // Member directory & Custom ID Editor
  const [members, setMembers] = useState<
    Array<{ uid: string; tafranId: string; displayName: string; balance: string; vipLevel: number; isOnline: boolean; isPending?: boolean }>
  >([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [changeTargetId, setChangeTargetId] = useState('');
  const [changeNewId, setChangeNewId] = useState('');
  const [changingId, setChangingId] = useState(false);

  // VIP 1–10 tier editor state
  const [editingLevel, setEditingLevel] = useState<number>(1);
  const activeTier = vipTiers.find((t) => t.level === editingLevel) || vipTiers[0];
  const [tierNameAr, setTierNameAr] = useState(activeTier?.nameAr || '');
  const [tierPoints, setTierPoints] = useState(String(activeTier?.requiredPoints || 100_000_000));
  const [tierColor, setTierColor] = useState(activeTier?.color || '#D4AF37');
  const [tierFrameId, setTierFrameId] = useState(activeTier?.frameId || 'platinum-silver');
  const [tierEntranceId, setTierEntranceId] = useState(activeTier?.entranceId || 'none');
  const [tierPerks, setTierPerks] = useState((activeTier?.perksAr || []).join('\n'));

  useEffect(() => {
    const t = vipTiers.find((x) => x.level === editingLevel);
    if (t) {
      setTierNameAr(t.nameAr);
      setTierPoints(String(t.requiredPoints));
      setTierColor(t.color);
      setTierFrameId(t.frameId);
      setTierEntranceId(t.entranceId);
      setTierPerks((t.perksAr || []).join('\n'));
    }
  }, [editingLevel, vipTiers]);

  // Forms
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [compTitle, setCompTitle] = useState('');
  const [compPrize, setCompPrize] = useState(50_000_000);
  const [compCadence, setCompCadence] = useState<'daily' | 'weekly' | 'monthly' | 'agency'>('weekly');
  const [newDaily, setNewDaily] = useState(String(economy?.dailyRewardAmount || 1_000_000_000));

  useEffect(() => {
    if (!profile?.isAdmin) return;
    const unsub = onSnapshot(query(collection(db, 'reports'), limit(40)), (snap) => {
      setReports(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            reporterId: String(v.reporterId || ''),
            targetType: (v.targetType as ReportRecord['targetType']) || 'room',
            targetId: String(v.targetId || ''),
            reason: String(v.reason || ''),
            status: (v.status as ReportRecord['status']) || 'open',
            createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
          };
        }),
      );
    });
    return unsub;
  }, [profile]);

  const loadMembers = async () => {
    setMembersLoading(true);
    const res = await onFetchMembers();
    setMembersLoading(false);
    if (!res.error) setMembers(res.members);
  };

  const loadAdminExtras = async () => {
    if (!authedFetch) return;
    try {
      const [bansR, auditR, agR, loansR, cosR, bnR] = await Promise.all([
        authedFetch('/api/admin/bans'),
        authedFetch('/api/admin/audit-log'),
        fetch('/api/agencies'),
        authedFetch('/api/admin/loans'),
        fetch('/api/cosmetics/custom'),
        fetch('/api/config/banners', { cache: 'no-store' }),
      ]);
      if (bansR.ok) {
        const bd = await bansR.json();
        if (Array.isArray(bd.bans)) setBannedUsersList(bd.bans);
      }
      if (auditR.ok) {
        const ad = await auditR.json();
        if (Array.isArray(ad.logs)) setAuditLogs(ad.logs);
      }
      if (agR.ok) {
        const agd = await agR.json();
        if (Array.isArray(agd.agencies)) setAdminAgenciesList(agd.agencies);
        if (Array.isArray(agd.challenges)) setAdminChallengesList(agd.challenges);
      }
      if (loansR.ok) {
        const ld = await loansR.json();
        if (Array.isArray(ld.loans)) setLoansList(ld.loans as LoanRequestRecord[]);
      }
      if (cosR.ok) {
        const cd = await cosR.json();
        if (Array.isArray(cd.items)) setCustomCosmeticsList(cd.items as CustomCosmeticItem[]);
      }
      if (bnR.ok) {
        const bnd = await bnR.json();
        if (Array.isArray(bnd.banners)) setBannersList(bnd.banners as DynamicBannerItem[]);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (profile?.isAdmin) {
      void loadMembers();
      void loadAdminExtras();
      if (onAdminFetchRooms) onAdminFetchRooms().then((r) => setAdminRoomsList(r.rooms || []));
      if (onAdminFetchTransactions) onAdminFetchTransactions('', 'all').then((r) => setTxList(r.transactions || []));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.isAdmin, loanRefreshTick]);

  if (!profile?.isAdmin) {
    return (
      <div className="rounded-3xl border border-rose-500/30 bg-[#120E09] p-10 text-center space-y-3">
        <Shield className="h-10 w-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">{isAr ? 'وصول محظور' : 'Access Denied'}</h2>
        <p className="text-sm text-slate-400">{isAr ? 'لوحة الإدارة مخصصة لمالك المشروع فقط.' : 'Admin console requires verified owner privileges.'}</p>
        <button onClick={onBack} className="min-h-[40px] rounded-xl bg-white/10 px-5 text-xs font-bold text-white">
          {isAr ? 'رجوع' : 'Back'}
        </button>
      </div>
    );
  }

  const showNotice = (text: string, isErr = false) => setMsg({ text, isErr });

  const normalizeDigits = (val: string) =>
    val
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));

  const handleRechargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = normalizeDigits(rechargeId.trim());
    const exactDigits = normalizeDigits(rechargeAmt).replace(/[,\s_]/g, '').trim();
    if (!cleanId) {
      showNotice(isAr ? 'أدخل رقم ID المستخدم أو UID.' : 'Enter target ID or UID.', true);
      return;
    }
    if (!/^[0-9]+$/.test(exactDigits) || BigInt(exactDigits) < 1n) {
      showNotice(isAr ? 'أدخل مبلغ شحن صحيحاً أكبر من صفر.' : 'Enter a valid positive COINS amount.', true);
      return;
    }
    setRecharging(true);
    const res = await onAdminRecharge(cleanId, exactDigits, rechargeNote.trim() || 'شحن إداري فوري');
    setRecharging(false);
    if (res.error) showNotice(res.error, true);
    else {
      showNotice(res.message || (isAr ? `تم شحن +${formatCoins(exactDigits)} كونز فوراً إلى رصيد العميل ${cleanId}!` : 'Recharged successfully!'));
      setRechargeId('');
      void loadMembers();
    }
  };

  const handleAssignVipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipTargetId.trim()) return;
    const cleanCoins = normalizeDigits(vipAssignCoins).replace(/[,\s_]/g, '').trim();
    const res = await onAssignVip(
      vipTargetId.trim(),
      vipAssignLevel,
      vipAssignFrame,
      vipAssignEntrance,
      vipAssignAvatar.trim() || undefined,
      cleanCoins && /^[0-9]+$/.test(cleanCoins) && BigInt(cleanCoins) > 0n ? cleanCoins : undefined,
    );
    if (res.error) showNotice(res.error, true);
    else {
      showNotice(res.message || (isAr ? `تم ترقية المستخدم ${vipTargetId} إلى VIP ${vipAssignLevel}!` : 'VIP assigned!'));
      setVipTargetId('');
      setVipAssignAvatar('');
      setVipAssignCoins('');
      void loadMembers();
    }
  };

  const handleChangeMemberIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = normalizeDigits(changeTargetId.trim());
    const nextId = normalizeDigits(changeNewId.trim());
    if (!target || !nextId) {
      showNotice(isAr ? 'أدخل الآيدي الحالي والآيدي الجديد للعضو.' : 'Enter current and new ID.', true);
      return;
    }
    setChangingId(true);
    const res = await onChangeMemberId(target, nextId, false);
    setChangingId(false);
    if (res.error) {
      showNotice(res.error, true);
    } else {
      showNotice(res.message || (isAr ? `تم تغيير الآيدي إلى «${nextId}» بنجاح!` : 'ID updated!'));
      setChangeTargetId('');
      setChangeNewId('');
      void loadMembers();
    }
  };

  const handleAutoChangeMemberId = async (targetId: string) => {
    const cleanTarget = normalizeDigits(targetId.trim());
    if (!cleanTarget) {
      showNotice(isAr ? 'أدخل الآيدي الحالي أو اختر عضواً من القائمة أولاً.' : 'Enter target ID or select a member first.', true);
      return;
    }
    setChangingId(true);
    const res = await onChangeMemberId(cleanTarget, '', true);
    setChangingId(false);
    if (res.error) {
      showNotice(res.error, true);
    } else {
      showNotice(res.message || (isAr ? `تم توليد آيدي تلقائي للعضو بنجاح!` : 'Auto ID assigned!'));
      setChangeTargetId('');
      setChangeNewId('');
      void loadMembers();
    }
  };

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.tafranId.toLowerCase().includes(q) ||
      m.uid.toLowerCase().includes(q)
    );
  });

  const handleSaveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTier) return;
    const updated: VipTierConfig = {
      level: activeTier.level,
      nameAr: tierNameAr.trim() || activeTier.nameAr,
      nameEn: activeTier.nameEn,
      requiredPoints: Math.max(0, Math.floor(Number(tierPoints) || 0)),
      color: tierColor,
      frameId: tierFrameId,
      entranceId: tierEntranceId,
      perksAr: tierPerks
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const res = await onSaveVipTier(updated);
    if (res.error) showNotice(res.error, true);
    else showNotice(isAr ? `تم حفظ إعدادات VIP ${updated.level} وتحديثها فورياً لكل التطبيق!` : `VIP ${updated.level} saved!`);
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    await addDoc(collection(db, 'announcements'), {
      title: annTitle.trim().slice(0, 120),
      body: annBody.trim().slice(0, 500),
      createdBy: profile.uid,
      createdAt: serverTimestamp(),
    });
    setAnnTitle('');
    setAnnBody('');
    showNotice(isAr ? 'تم نشر إعلان الإدارة بنجاح.' : 'Announcement published.');
  };

  const handleCreateCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compTitle.trim()) return;
    await addDoc(collection(db, 'competitions'), {
      title: compTitle.trim().slice(0, 120),
      description: isAr ? 'مسابقة رسمية من إدارة طفران شات.' : 'Official Tafran Chat competition.',
      cadence: compCadence,
      prizeCoins: Number(compPrize) || 50_000_000,
      maxParticipants: 100,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    setCompTitle('');
    showNotice(isAr ? 'تم إنشاء المسابقة بنجاح.' : 'Competition created.');
  };

  const handleUpdateDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onAdminEconomyAdjust({ dailyRewardAmount: Number(newDaily) || 1_000_000_000 });
    if (res.error) showNotice(res.error, true);
    else showNotice(isAr ? 'تم تحديث المكافأة اليومية بنجاح.' : 'Daily reward updated.');
  };

  const updateAgencyStatus = async (id: string, status: 'approved' | 'rejected') => {
    await updateDoc(doc(db, 'agencies', id), { status });
    showNotice(isAr ? `تم تحديث حالة الوكالة إلى ${status}.` : `Agency updated to ${status}.`);
  };

  const updateHostStatus = async (id: string, status: 'approved' | 'rejected') => {
    await updateDoc(doc(db, 'hostApplications', id), { status });
    showNotice(isAr ? `تم تحديث طلب المضيف إلى ${status}.` : `Host application updated.`);
  };

  const resolveReport = async (id: string) => {
    await updateDoc(doc(db, 'reports', id), { status: 'resolved' });
    showNotice(isAr ? 'تم إغلاق البلاغ.' : 'Report resolved.');
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="h-7 w-7 text-[#FDE68A]" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">{isAr ? 'لوحة تحكم المالك – طفران شات' : 'Owner Admin Console'}</h1>
            <p className="text-xs text-slate-400">{profile.email} · ID: {profile.tafranId}</p>
          </div>
        </div>
        <button onClick={onBack} className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#120E09] px-4 text-xs font-bold text-white">
          <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
          {isAr ? 'رجوع' : 'Back'}
        </button>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            msg.isErr
              ? 'border-rose-500/40 bg-rose-500/12 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* EXACT ADMIN MASTER RESERVE BANNER (Unrounded BigInt String) */}
      <div className="rounded-3xl border border-[#FDE68A]/50 bg-gradient-to-r from-[#3D2506] via-[#261144] to-[#120922] p-5 shadow-[0_12px_40px_rgba(212,175,55,0.22)]">
        <p className="text-xs font-bold text-[#FDE68A]">
          {isAr ? 'الرصيد الإداري الرئيسي المنفصل (لا يُوزع تلقائياً على المستخدمين)' : 'Separate Admin Master Reserve'}
        </p>
        <p className="mt-1 font-mono text-2xl sm:text-3xl font-black text-white break-all tabular-nums" dir="ltr">
          {formatCoins(economy?.centralReserve || '9999999999999999999')}
        </p>
        <p className="mt-1 text-[11px] text-amber-200/80">
          {isAr
            ? 'دقة كاملة بدون تقريب أو فقدان أرقام · السياسة الحالية: منصة ترفيهية مفتوحة بدون نظام تارجت.'
            : 'Exact BigInt precision · Open entertainment mode with zero targets.'}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-4">
          <p className="text-xs text-slate-400">{isAr ? 'المتصلون الآن' : 'Live Sockets'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">{onlineCount}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-4">
          <p className="text-xs text-slate-400">{isAr ? 'الغرف الصوتية' : 'Voice Rooms'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">{roomCount}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-4">
          <p className="text-xs text-slate-400">{isAr ? 'البلاغات المفتوحة' : 'Open Reports'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-rose-400 tabular-nums">{reports.filter((r) => r.status === 'open').length}</p>
        </div>
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#120E09] p-4">
          <p className="text-xs text-[#FDE68A]">{isAr ? 'العمليات المسجلة' : 'Ledger Entries'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">{economy?.transactionCount ?? 0}</p>
        </div>
      </div>

      {/* Mufleseen Fast Loan Requests Queue (إشعارات السلفة والإرسال المباشر عبر الآيدي) */}
      <div className="rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#23180A] via-[#120E09] to-[#0A0805] p-5 space-y-3 shadow-[0_10px_32px_rgba(212,175,55,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center text-base">
              💸
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#FDE68A] flex items-center gap-2">
                {isAr ? 'طلبات السلفة — مفلسن (الإرسال عبر الآيدي)' : 'Muflisen Loan Requests'}
                {loansList.filter((l) => l.status === 'pending').length > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 font-mono text-[10px] font-black text-white animate-pulse">
                    {loansList.filter((l) => l.status === 'pending').length} {isAr ? 'جديد' : 'NEW'}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isAr
                  ? 'أي عضو يطلب سلفة (100 ألف / مليون / 10 مليون / 100 مليون) يظهر هنا مع الآيدي لإرسالها بضغطة واحدة.'
                  : 'Approve user loans to send COINS directly to their Tafran ID.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminExtras()}
            className="min-h-[34px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/50 px-3 text-xs font-bold text-[#FDE68A] hover:border-[#D4AF37]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
        </div>

        {loansList.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#060504] p-4 text-center text-xs text-slate-400">
            {isAr ? 'لا توجد طلبات سلفة حالياً.' : 'No loan requests yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
            {loansList.map((loan) => {
              const isPending = loan.status === 'pending';
              const busy = resolvingLoanId === loan.id;
              return (
                <div
                  key={loan.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 ${
                    isPending
                      ? 'border-[#D4AF37]/50 bg-[#1A1308]'
                      : 'border-white/10 bg-[#060504]/80 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MediaAvatar
                      src={loan.avatarUrl || ''}
                      alt={loan.displayName}
                      className="h-10 w-10 rounded-full object-cover ring-1 ring-[#D4AF37]/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">{loan.displayName}</p>
                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span className="text-sky-300 font-bold">ID: {loan.tafranId}</span>
                        <span className="text-[#FDE68A] font-black">{formatCoins(loan.amount)} 🪙</span>
                      </div>
                    </div>
                  </div>

                  {isPending ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy || !authedFetch}
                        onClick={async () => {
                          if (!authedFetch) return;
                          setResolvingLoanId(loan.id);
                          try {
                            const r = await authedFetch(`/api/admin/loans/${encodeURIComponent(loan.id)}/resolve`, {
                              method: 'POST',
                              body: JSON.stringify({ action: 'approve' }),
                            });
                            const d = await r.json();
                            if (!r.ok) showNotice(d.error || 'تعذر إرسال السلفة.', true);
                            else {
                              showNotice(`💰 تم إرسال سلفة +${formatCoins(loan.amount)} كونز مباشرة إلى آيدي ${loan.tafranId}!`);
                              await loadAdminExtras();
                              void loadMembers();
                              onLoanResolvedRefresh?.();
                            }
                          } finally {
                            setResolvingLoanId(null);
                          }
                        }}
                        className="min-h-[34px] rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#9A6B16] px-3 text-[11px] font-black text-[#060504] hover:brightness-110 disabled:opacity-50"
                      >
                        {busy ? '...' : isAr ? 'إرسال عبر الآيدي' : 'Send by ID'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || !authedFetch}
                        onClick={async () => {
                          if (!authedFetch) return;
                          setResolvingLoanId(loan.id);
                          try {
                            const r = await authedFetch(`/api/admin/loans/${encodeURIComponent(loan.id)}/resolve`, {
                              method: 'POST',
                              body: JSON.stringify({ action: 'reject' }),
                            });
                            const d = await r.json();
                            if (!r.ok) showNotice(d.error || 'تعذر رفض الطلب.', true);
                            else {
                              showNotice(`تم رفض طلب السلفة لآيدي ${loan.tafranId}.`);
                              await loadAdminExtras();
                            }
                          } finally {
                            setResolvingLoanId(null);
                          }
                        }}
                        className="min-h-[34px] rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                      >
                        {isAr ? 'رفض' : 'Reject'}
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-black shrink-0 ${
                        loan.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {loan.status === 'approved'
                        ? isAr
                          ? 'تم الإرسال ✓'
                          : 'Sent ✓'
                        : isAr
                          ? 'مرفوض'
                          : 'Rejected'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* EXACT BALANCE CONTROL (ADD / DEDUCT / SET) + BAN/UNBAN */}
      {onAdminBalance && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#FDE68A] flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#D4AF37]" />
              {isAr ? 'التحكم المباشر بأرصدة المستخدمين (إضافة / خصم / ضبط)' : 'Exact User Balance Control'}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'add', label: 'زيادة +' },
                { id: 'deduct', label: 'خصم −' },
                { id: 'set', label: 'ضبط =' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBalMode(m.id)}
                  className={`min-h-[38px] rounded-xl text-xs font-black border ${
                    balMode === m.id ? 'bg-[#D4AF37] text-[#060504] border-[#FDE68A]' : 'bg-white/5 text-slate-300 border-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <input value={balTargetId} onChange={(e) => setBalTargetId(e.target.value)} placeholder="آيدي المستخدم أو UID" className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#060504] px-3 text-sm text-white" />
            <input value={balAmount} onChange={(e) => setBalAmount(e.target.value)} placeholder="القيمة الدقيقة بالكونز" className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#060504] px-3 text-sm font-mono text-[#FDE68A]" />
            <input value={balNote} onChange={(e) => setBalNote(e.target.value)} placeholder="ملاحظة العملية" className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white" />
            <button
              type="button"
              onClick={async () => {
                const res = await onAdminBalance(balTargetId.trim(), balMode, balAmount.trim(), balNote.trim());
                if (res.error) showNotice(res.error, true);
                else {
                  showNotice(res.message || 'تم تحديث الرصيد بنجاح.');
                  void loadMembers();
                }
              }}
              className="w-full min-h-[42px] rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#B45309] text-xs font-black text-[#060504]"
            >
              تنفيذ العملية الآن
            </button>
          </div>

          {onAdminBan && (
            <div className="rounded-3xl border border-rose-500/35 bg-[#120E09] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-rose-300">حظر وفك حظر الحسابات</h2>
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-black text-rose-200">
                  {bannedUsersList.length} محظور
                </span>
              </div>
              <input value={banTargetId} onChange={(e) => setBanTargetId(e.target.value)} placeholder="آيدي المستخدم أو UID" className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#060504] px-3 text-sm text-white" />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onAdminBan(banTargetId.trim(), true);
                    showNotice(res.error || `تم إيقاف حساب ${banTargetId} بنجاح.`, Boolean(res.error));
                    void loadAdminExtras();
                  }}
                  className="min-h-[42px] rounded-xl bg-rose-600/80 text-xs font-black text-white"
                >
                  حظر الحساب
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onAdminBan(banTargetId.trim(), false);
                    showNotice(res.error || `تم فك حظر ${banTargetId} بنجاح.`, Boolean(res.error));
                    void loadAdminExtras();
                  }}
                  className="min-h-[42px] rounded-xl bg-emerald-600/80 text-xs font-black text-white"
                >
                  فك الحظر
                </button>
              </div>
              {bannedUsersList.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-2 border-t border-white/10">
                  {bannedUsersList.map((b) => (
                    <div key={b.uid} className="rounded-xl bg-[#060504] border border-rose-500/25 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{b.displayName}</p>
                        <p className="text-[10px] font-mono text-rose-300">ID: {b.tafranId}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await onAdminBan(b.tafranId, false);
                          showNotice(res.error || `تم فك حظر ${b.displayName}`, Boolean(res.error));
                          void loadAdminExtras();
                        }}
                        className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[10px] font-black text-emerald-200 shrink-0"
                      >
                        فك الحظر
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {onAdminSaveSettings && (
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  {/* Multi-Banner Management Panel (Owner Only — NO default banners) */}
                  <div className="rounded-2xl border border-purple-400/45 bg-gradient-to-b from-[#23103A] to-[#0D0716] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-pink-200 flex items-center gap-1.5">
                          <ImagePlus className="h-4 w-4 text-sky-300" />
                          إدارة البنرات المتحركة ({bannersList.length})
                        </p>
                        <p className="text-[10px] text-slate-300">
                          لا توجد بنرات افتراضية — البنرات التي ترفعها هنا فقط هي التي تظهر وتتحرك تلقائياً لجميع المستخدمين.
                        </p>
                      </div>
                    </div>

                    {bannerImgDraft && (
                      <div className="relative rounded-xl overflow-hidden border border-purple-400/35 bg-black/50 h-28">
                        <img src={bannerImgDraft} alt="معاينة البانر الجديد" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setBannerImgDraft('')}
                          className="absolute top-2 end-2 rounded-lg bg-rose-600/90 p-1.5 text-white hover:bg-rose-500"
                          title="إزالة"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="sm:col-span-2 min-h-[38px] rounded-xl border border-dashed border-sky-400/70 bg-sky-500/15 hover:bg-sky-500/25 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-sky-200 cursor-pointer">
                        <ImagePlus className="h-4 w-4" />
                        <span>{bannerUploading ? 'جاري تجهيز الصورة...' : 'رفع صورة بانر من الجهاز'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              setBannerUploading(true);
                              const dataUrl = await compressRoomImage(file);
                              setBannerImgDraft(dataUrl);
                              showNotice('تم تجهيز صورة البانر — اضغط «إضافة البانر» لنشره لكل المستخدمين.');
                            } catch {
                              showNotice('تعذر قراءة الصورة، جرب صورة أخرى.', true);
                            } finally {
                              setBannerUploading(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      <input
                        value={bannerTitleDraft}
                        onChange={(e) => setBannerTitleDraft(e.target.value)}
                        placeholder="عنوان البانر (اختياري)"
                        className="min-h-[36px] rounded-xl border border-white/15 bg-[#060504] px-3 text-[11px] text-white"
                      />
                      <input
                        value={bannerSubtitleDraft}
                        onChange={(e) => setBannerSubtitleDraft(e.target.value)}
                        placeholder="وصف قصير (اختياري)"
                        className="min-h-[36px] rounded-xl border border-white/15 bg-[#060504] px-3 text-[11px] text-white"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={bannerSaving || bannerUploading || !bannerImgDraft || !authedFetch}
                      onClick={async () => {
                        if (!authedFetch || !bannerImgDraft) return;
                        setBannerSaving(true);
                        try {
                          const r = await authedFetch('/api/admin/banners', {
                            method: 'POST',
                            body: JSON.stringify({
                              imageUrl: bannerImgDraft,
                              title: bannerTitleDraft.trim() || undefined,
                              subtitle: bannerSubtitleDraft.trim() || undefined,
                            }),
                          });
                          const d = await r.json();
                          if (!r.ok) showNotice(d.error || 'تعذر حفظ البانر.', true);
                          else {
                            setBannersList(Array.isArray(d.banners) ? d.banners : []);
                            window.dispatchEvent(new CustomEvent('tafran:banners-updated', { detail: d.banners || [] }));
                            setBannerImgDraft('');
                            setBannerTitleDraft('');
                            setBannerSubtitleDraft('');
                            showNotice('تم إضافة البانر وتفعيله فوراً لجميع المستخدمين!');
                          }
                        } catch {
                          showNotice('خطأ في الاتصال بالخادم.', true);
                        } finally {
                          setBannerSaving(false);
                        }
                      }}
                      className="w-full min-h-[38px] rounded-xl bg-gradient-to-l from-pink-600 via-purple-600 to-sky-600 text-xs font-black text-white disabled:opacity-50"
                    >
                      {bannerSaving ? 'جاري النشر...' : 'إضافة البانر ونشره للجميع'}
                    </button>

                    {bannersList.length === 0 ? (
                      <p className="text-[11px] text-center text-slate-400 py-2">لا توجد بنرات حالياً — المساحة فارغة عند جميع المستخدمين.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                        {bannersList.map((bn, idx) => (
                          <div key={bn.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 p-2">
                            <img src={bn.imageUrl} alt={bn.title || 'Banner'} className="h-12 w-20 rounded-lg object-cover shrink-0 border border-white/10" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold text-white truncate">{bn.title || `بانر #${idx + 1}`}</p>
                              <p className="text-[10px] text-slate-400 truncate">{bn.subtitle || 'صورة متحركة'}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0 || !authedFetch}
                                onClick={async () => {
                                  if (!authedFetch || idx === 0) return;
                                  const next = [...bannersList];
                                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                  const r = await authedFetch('/api/admin/banners/reorder', {
                                    method: 'PUT',
                                    body: JSON.stringify({ ids: next.map((x) => x.id) }),
                                  });
                                  const d = await r.json();
                                  if (r.ok && Array.isArray(d.banners)) {
                                    setBannersList(d.banners);
                                    window.dispatchEvent(new CustomEvent('tafran:banners-updated', { detail: d.banners }));
                                  }
                                }}
                                className="h-7 w-7 rounded-lg border border-white/15 bg-white/5 text-slate-200 disabled:opacity-30 flex items-center justify-center"
                                title="تحريك لأعلى"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === bannersList.length - 1 || !authedFetch}
                                onClick={async () => {
                                  if (!authedFetch || idx === bannersList.length - 1) return;
                                  const next = [...bannersList];
                                  [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                  const r = await authedFetch('/api/admin/banners/reorder', {
                                    method: 'PUT',
                                    body: JSON.stringify({ ids: next.map((x) => x.id) }),
                                  });
                                  const d = await r.json();
                                  if (r.ok && Array.isArray(d.banners)) {
                                    setBannersList(d.banners);
                                    window.dispatchEvent(new CustomEvent('tafran:banners-updated', { detail: d.banners }));
                                  }
                                }}
                                className="h-7 w-7 rounded-lg border border-white/15 bg-white/5 text-slate-200 disabled:opacity-30 flex items-center justify-center"
                                title="تحريك لأسفل"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!authedFetch}
                                onClick={async () => {
                                  if (!authedFetch) return;
                                  const r = await authedFetch(`/api/admin/banners/${encodeURIComponent(bn.id)}`, { method: 'DELETE' });
                                  const d = await r.json();
                                  if (r.ok) {
                                    const next = Array.isArray(d.banners) ? d.banners : bannersList.filter((x) => x.id !== bn.id);
                                    setBannersList(next);
                                    window.dispatchEvent(new CustomEvent('tafran:banners-updated', { detail: next }));
                                    showNotice('تم حذف البانر.');
                                  }
                                }}
                                className="h-7 w-7 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 flex items-center justify-center"
                                title="حذف البانر"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-xs font-bold text-slate-200">رسالة ترحيب اختيارية (اتركها فارغة لإخفائها)</p>
                  <input value={noticeDraft} onChange={(e) => setNoticeDraft(e.target.value)} placeholder="اختياري — اتركه فارغاً" className="w-full min-h-[38px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white" />
                  <input value={welcomeDraft} onChange={(e) => setWelcomeDraft(e.target.value)} placeholder="رسالة الترحيب الاختيارية" className="w-full min-h-[38px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white" />

                  {/* Welcome Splash Image Control (3-second auto-dismiss) */}
                  <div className="mt-3 rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#231438] to-[#0E0917] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-[#FDE68A] flex items-center gap-1.5">
                          <ImagePlus className="h-4 w-4 text-[#D4AF37]" />
                          صورة الترحيب عند فتح التطبيق
                        </p>
                        <p className="text-[10px] text-slate-300">تظهر أول ما يفتح التطبيق أو الحساب وتختفي تلقائياً بعد {splashDurationDraft} ثوانٍ.</p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-white shrink-0">
                        <input
                          type="checkbox"
                          checked={splashEnabledDraft}
                          onChange={(e) => setSplashEnabledDraft(e.target.checked)}
                          className="accent-[#D4AF37] h-4 w-4"
                        />
                        <span>مفعّلة</span>
                      </label>
                    </div>

                    {splashUrlDraft && (
                      <div className="relative rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-black/50 h-32">
                        <img
                          src={splashUrlDraft}
                          alt="معاينة صورة الترحيب"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setSplashUrlDraft('')}
                          className="absolute top-2 end-2 rounded-lg bg-rose-600/90 p-1.5 text-white hover:bg-rose-500"
                          title="حذف الصورة"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex-1 min-w-[140px] min-h-[38px] rounded-xl border border-dashed border-[#D4AF37]/70 bg-[#9A6B16]/15 hover:bg-[#9A6B16]/25 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#FDE68A] cursor-pointer">
                        <ImagePlus className="h-4 w-4 text-[#FDE68A]" />
                        <span>{splashUploading ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              setSplashUploading(true);
                              const dataUrl = await compressRoomImage(file);
                              setSplashUrlDraft(dataUrl);
                              showNotice('تم تجهيز صورة الترحيب — اضغط حفظ الإعدادات لتفعيلها.');
                            } catch {
                              showNotice('تعذر ضغط الصورة، جرب صورة أصغر حجماً.', true);
                            } finally {
                              setSplashUploading(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#060504] px-2.5 min-h-[38px]">
                        <span className="text-[10px] text-slate-300">المدة (ث):</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={splashDurationDraft}
                          onChange={(e) => setSplashDurationDraft(Math.min(10, Math.max(1, Number(e.target.value) || 5)))}
                          className="w-10 bg-transparent text-xs font-mono font-bold text-[#FDE68A] text-center focus:outline-none"
                        />
                      </div>
                    </div>

                    <input
                      value={splashUrlDraft.startsWith('data:') ? '' : splashUrlDraft}
                      onChange={(e) => setSplashUrlDraft(e.target.value)}
                      placeholder={splashUrlDraft.startsWith('data:') ? 'تم اختيار صورة مرفوعة من الجهاز (جاهزة للحفظ)' : 'أو الصق رابط صورة مباشر https://...'}
                      className="w-full min-h-[36px] rounded-xl border border-white/15 bg-[#060504] px-3 text-[11px] text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onAdminSaveSettings({
                          noticeBanner: noticeDraft,
                          welcomeMessage: welcomeDraft,
                          welcomeSplashUrl: splashUrlDraft,
                          welcomeSplashEnabled: splashEnabledDraft,
                          welcomeSplashDurationSec: splashDurationDraft,
                          homeBannerUrl: homeBannerDraft,
                        });
                        showNotice(res.error || 'تم حفظ الإعدادات وبانر الرئيسية وصورة الترحيب بنجاح!', Boolean(res.error));
                      }}
                      className="w-full min-h-[40px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white"
                    >
                      حفظ الإعدادات
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setSplashUrlDraft('');
                        const res = await onAdminSaveSettings({
                          welcomeSplashUrl: '',
                          welcomeSplashEnabled: false,
                        });
                        showNotice(res.error || 'تم حذف صورة الترحيب بنجاح.', Boolean(res.error));
                      }}
                      className="w-full min-h-[40px] rounded-xl border border-rose-500/40 bg-rose-600/15 text-xs font-bold text-rose-200"
                    >
                      حذف الصورة
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 0: Member Directory & Custom ID Editor */}
      <div className="rounded-3xl border border-emerald-500/35 bg-gradient-to-b from-[#11201C] to-[#0E0A16] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Edit3 className="h-5 w-5 text-emerald-400" />
              {isAr ? 'إدارة وتغيير آيديهات الأعضاء' : 'Manage & Change Member IDs'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {isAr
                ? 'يمكنك إعطاء أي عضو آيدي مميز (عربي أو إنجليزي أو أرقام مثل: 777 أو الملك أو طفران) ويُحدّث تلقائياً لدى العضو فوراً.'
                : 'Assign custom IDs to any member with instant live sync.'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadMembers}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-white hover:bg-white/15"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${membersLoading ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث القائمة' : 'Refresh'}
          </button>
        </div>

        <form onSubmit={handleChangeMemberIdSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            required
            value={changeTargetId}
            onChange={(e) => setChangeTargetId(e.target.value)}
            placeholder={isAr ? 'الآيدي الحالي أو UID للعضو' : 'Current ID or UID'}
            className="sm:col-span-4 min-h-[44px] rounded-xl border border-white/15 bg-[#060504] px-3.5 text-sm font-mono text-white"
          />
          <input
            required
            inputMode="numeric"
            value={changeNewId}
            onChange={(e) => setChangeNewId(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
            placeholder={isAr ? 'الآيدي الرقمي الجديد (أرقام فقط، مثال: 7 أو 777)' : 'New numeric ID (digits only)'}
            className="sm:col-span-3 min-h-[44px] rounded-xl border border-emerald-400/50 bg-[#060504] px-3.5 text-sm font-mono font-bold text-emerald-200"
          />
          <button
            type="submit"
            disabled={changingId}
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-gradient-to-l from-emerald-600 to-teal-500 text-xs sm:text-sm font-extrabold text-[#060504] hover:brightness-110 transition disabled:opacity-60"
          >
            {changingId ? (isAr ? 'جاري...' : 'Saving...') : (isAr ? 'تغيير الآن' : 'Update ID')}
          </button>
          <button
            type="button"
            disabled={changingId || !changeTargetId.trim()}
            onClick={() => void handleAutoChangeMemberId(changeTargetId)}
            className="sm:col-span-3 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/20 px-3 text-xs font-extrabold text-[#FDE68A] hover:bg-[#D4AF37]/30 transition disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isAr ? 'توليد آيدي تلقائي' : 'Auto Generate ID'}
          </button>
        </form>

        <div className="space-y-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder={isAr ? `ابحث في الأعضاء (${members.length}) بالاسم أو الآيدي...` : 'Search members...'}
              className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#060504] pr-9 pl-3 text-xs text-white"
            />
          </div>

          <div className="max-h-[260px] overflow-y-auto space-y-2">
            {filteredMembers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                <Users className="h-5 w-5 mx-auto mb-1 text-slate-500" />
                {membersLoading ? (isAr ? 'جاري تحميل الأعضاء...' : 'Loading...') : (isAr ? 'لا يوجد أعضاء مطابقون.' : 'No members found.')}
              </p>
            ) : (
              filteredMembers.map((m) => (
                <div
                  key={m.uid}
                  className="rounded-2xl border border-white/10 bg-[#0D0915] p-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${m.isOnline ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      <p className="text-xs font-extrabold text-white truncate">{m.displayName}</p>
                      <span className="rounded-md bg-[#D4AF37]/20 border border-[#D4AF37]/40 px-2 py-0.5 text-[10px] font-bold text-[#FDE68A]">
                        ID: {m.tafranId}
                      </span>
                      {m.vipLevel > 0 && (
                        <span className="text-[10px] font-bold text-[#FDE68A]">VIP {m.vipLevel}</span>
                      )}
                      {m.isPending && (
                        <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                          {isAr ? 'بانتظار الدخول' : 'Pending'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] font-mono text-slate-400 truncate">
                      {formatCompactCoins(m.balance)} COINS · UID: {m.uid.slice(0, 14)}…
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={changingId}
                      onClick={() => void handleAutoChangeMemberId(m.tafranId)}
                      className="rounded-lg bg-teal-500/20 border border-teal-400/40 px-2.5 py-1.5 text-[10px] font-bold text-teal-200 hover:bg-teal-500/30 disabled:opacity-50"
                    >
                      {isAr ? 'تغيير تلقائي' : 'Auto ID'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChangeTargetId(m.tafranId);
                        setChangeNewId('');
                      }}
                      className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      {isAr ? 'تغيير الآيدي' : 'Edit ID'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRechargeId(m.tafranId)}
                      className="rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 px-2.5 py-1.5 text-[10px] font-bold text-[#FDE68A] hover:bg-[#D4AF37]/30"
                    >
                      {isAr ? 'شحن' : 'Charge'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVipTargetId(m.tafranId)}
                      className="rounded-lg bg-[#9A6B16]/25 border border-[#D4AF37]/40 px-2.5 py-1.5 text-[10px] font-bold text-[#FDE68A] hover:bg-[#9A6B16]/40"
                    >
                      VIP
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: Recharge to Tafran ID (Min 100,000,000 COINS) + Direct VIP Assignment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleRechargeSubmit} className="rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#1D122E] to-[#110A1D] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-gold-gradient flex items-center gap-2">
              <Zap className="h-5 w-5 text-[#FDE68A]" />
              {isAr ? 'شحن كونز للآيدي (الحد الأدنى 100 مليون)' : 'Charge COINS to ID (Min 100M)'}
            </h2>
          </div>
          <p className="text-[11px] font-mono text-slate-300 break-all">
            {isAr ? 'المخزون المركزي المتبقي:' : 'Central Reserve:'} {economy ? formatCoins(economy.centralReserve) : '9,999,999,999,999,999,999'}
          </p>

          <div className="space-y-2.5">
            <input
              required
              value={rechargeId}
              onChange={(e) => setRechargeId(e.target.value)}
              placeholder={isAr ? `أدخل آيدي طفران (مثال: ${profile.tafranId}) أو UID` : 'Tafran ID or UID'}
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#060504] px-3.5 text-sm font-mono text-white"
            />
            <div className="flex items-center gap-2">
              <input
                required
                type="number"
                min={MIN_RECHARGE_AMOUNT}
                step={1000000}
                value={rechargeAmt}
                onChange={(e) => setRechargeAmt(e.target.value)}
                placeholder="100000000"
                className="flex-1 min-h-[44px] rounded-xl border border-[#D4AF37]/40 bg-[#060504] px-3.5 text-sm font-mono font-bold text-[#FDE68A]"
              />
              <button
                type="button"
                onClick={() => setRechargeId(profile.tafranId)}
                className="min-h-[44px] rounded-xl border border-white/12 bg-white/5 px-3 text-[11px] font-bold text-slate-200 hover:bg-white/10 whitespace-nowrap"
              >
                {isAr ? 'حسابي' : 'Me'}
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {RECHARGE_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.value}
                  onClick={() => setRechargeAmt(String(p.value))}
                  className={`min-h-[36px] rounded-lg border font-mono text-xs font-extrabold transition ${
                    Number(rechargeAmt) === p.value
                      ? 'border-[#FDE68A] bg-[#D4AF37] text-[#060504]'
                      : 'border-white/10 bg-[#060504] text-slate-200 hover:border-[#D4AF37]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              value={rechargeNote}
              onChange={(e) => setRechargeNote(e.target.value)}
              placeholder={isAr ? 'ملاحظة الشحن' : 'Recharge note'}
              className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={recharging}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-l from-[#B45309] via-[#D4AF37] to-[#FDE68A] text-sm font-extrabold text-[#060504] hover:brightness-110 transition disabled:opacity-60"
          >
            {recharging
              ? (isAr ? 'جاري الشحن...' : 'Recharging...')
              : isAr
                ? `شحن فوري (+${formatCoins(rechargeAmt || 0)} كونز)`
                : `Instant Charge (+${formatCoins(rechargeAmt || 0)})`}
          </button>
        </form>

        <form onSubmit={handleAssignVipSubmit} className="rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#1B1030] to-[#110A1D] p-5 space-y-3.5">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Crown className="h-5 w-5 text-[#FDE68A]" />
            {isAr ? 'منح VIP (0–5) وإطار ودخولية مباشرة لآيدي' : 'Assign VIP (0–5), Frame & Entrance'}
          </h2>
          <div className="flex items-center gap-2">
            <input
              required
              value={vipTargetId}
              onChange={(e) => setVipTargetId(e.target.value)}
              placeholder={isAr ? 'آيدي طفران أو UID' : 'Tafran ID or UID'}
              className="flex-1 min-h-[44px] rounded-xl border border-white/15 bg-[#060504] px-3.5 text-sm font-mono text-white"
            />
            <button
              type="button"
              onClick={() => setVipTargetId(profile.tafranId)}
              className="min-h-[44px] rounded-xl border border-white/12 bg-white/5 px-3 text-[11px] font-bold text-slate-200 hover:bg-white/10 whitespace-nowrap"
            >
              {isAr ? 'حسابي' : 'Me'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'مستوى VIP' : 'VIP Level'}</label>
              <select
                value={vipAssignLevel}
                onChange={(e) => {
                  const lvl = Number(e.target.value);
                  setVipAssignLevel(lvl);
                  const tier = vipTiers.find((t) => t.level === lvl);
                  if (tier) {
                    setVipAssignFrame(tier.frameId);
                    setVipAssignEntrance(tier.entranceId);
                  }
                }}
                className="w-full min-h-[42px] rounded-xl border border-white/12 bg-[#060504] px-2.5 text-xs text-white"
              >
                <option value={0}>VIP 0</option>
                {Array.from({ length: 5 }, (_, i) => i + 1).map((lvl) => (
                  <option key={lvl} value={lvl}>VIP {lvl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'الإطار' : 'Frame'}</label>
              <select
                value={vipAssignFrame}
                onChange={(e) => setVipAssignFrame(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/12 bg-[#060504] px-2.5 text-xs text-white"
              >
                {AVATAR_FRAMES.map((f) => (
                  <option key={f.id} value={f.id}>{f.nameAr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'الدخولية' : 'Entrance'}</label>
              <select
                value={vipAssignEntrance}
                onChange={(e) => setVipAssignEntrance(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/12 bg-[#060504] px-2.5 text-xs text-white"
              >
                {ENTRANCE_EFFECTS.map((en) => (
                  <option key={en.id} value={en.id}>{en.nameAr}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'إضافة كونز مع الـ VIP (اختياري)' : 'Bonus Coins (optional)'}</label>
              <input
                value={vipAssignCoins}
                onChange={(e) => setVipAssignCoins(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                placeholder={isAr ? 'مثال: 1000000000' : 'e.g. 1000000000'}
                className="w-full min-h-[40px] rounded-xl border border-[#D4AF37]/35 bg-[#060504] px-3 text-xs font-mono text-[#FDE68A]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'صورة مخصصة للعضو (ثابتة/GIF)' : 'Custom Avatar (Image/GIF)'}</label>
              <div className="flex gap-1.5">
                <input
                  value={vipAssignAvatar.startsWith('data:') ? '' : vipAssignAvatar}
                  onChange={(e) => setVipAssignAvatar(e.target.value)}
                  placeholder={vipAssignAvatar.startsWith('data:') ? 'تم تجهيز ملف الصورة' : 'https://...'}
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-2.5 text-[11px] text-white"
                />
                <label className="shrink-0 min-h-[40px] px-2.5 rounded-xl border border-dashed border-[#D4AF37]/70 bg-[#9A6B16]/15 text-[11px] font-bold text-[#FDE68A] flex items-center cursor-pointer">
                  <span>{vipAvatarUploading ? '...' : 'رفع'}</span>
                  <input
                    type="file"
                    accept="image/*,.gif,.webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setVipAvatarUploading(true);
                        if (file.type.startsWith('video/')) {
                          showNotice('مقاطع الفيديو غير مدعومة — استخدم صورة أو GIF متحرك.', true);
                          return;
                        }
                        if (file.type === 'image/gif' || file.type === 'image/webp') {
                          if (file.size > 6 * 1024 * 1024) {
                            showNotice('الحد الأقصى للصور المتحركة هو 6MB.', true);
                            return;
                          }
                          if (onUploadMedia) {
                            const up = await onUploadMedia(file);
                            if (up.url) {
                              setVipAssignAvatar(up.url);
                              showNotice('تم رفع الصورة المتحركة للـ VIP بنجاح!');
                            } else {
                              showNotice(up.error || 'تعذر رفع الملف.', true);
                            }
                          } else {
                            const reader = new FileReader();
                            reader.onload = () => setVipAssignAvatar(String(reader.result || ''));
                            reader.readAsDataURL(file);
                          }
                        } else {
                          const dataUrl = await compressRoomImage(file);
                          setVipAssignAvatar(dataUrl);
                        }
                      } finally {
                        setVipAvatarUploading(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
          {vipAssignAvatar && (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#060504] p-2">
              <MediaAvatar src={vipAssignAvatar} alt="preview" className="h-12 w-12 rounded-full object-cover ring-2 ring-[#D4AF37]" />
              <span className="text-[11px] text-[#FDE68A] font-bold flex-1">معاينة الصورة المخصصة للـ VIP</span>
              <button type="button" onClick={() => setVipAssignAvatar('')} className="text-rose-300 text-xs font-bold px-2">حذف</button>
            </div>
          )}
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#C58E22] text-sm font-extrabold text-white hover:brightness-110 transition"
          >
            {isAr ? 'تطبيق ومنح الـ VIP والصورة والكونز فوراً' : 'Apply VIP, Image & Coins Live'}
          </button>
        </form>
      </div>

      {/* SECTION 1B: Custom VIP Animated GIF/Image Gifts Manager */}
      {onSaveCustomGift && (
        <div className="rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#201134] to-[#0D0816] p-5 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#FDE68A] flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#D4AF37]" />
              {isAr ? 'إضافة هدايا VIP مخصصة (صورة أو GIF متحرك)' : 'Custom VIP Gifts'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {isAr
                ? 'أضف هدية VIP بصورة عالية الدقة أو GIF متحرك خفيف الحجم مع السعر وآيدي الشخص المصممة له.'
                : 'Add VIP gift with crisp image or animated GIF, price, and custom ID badge.'}
            </p>
          </div>
          {cgStatus && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                cgStatus.isErr
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                  : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {cgStatus.text}
            </div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCgStatus(null);
              if (!cgName.trim()) { setCgStatus({ text: 'أدخل اسم الهدية أولاً.', isErr: true }); return; }
              if (cgImageUploading) { setCgStatus({ text: 'انتظر اكتمال رفع الصورة أولاً...', isErr: true }); return; }
              if (!cgImageUrl.trim() && !cgVideoUrl.trim()) { setCgStatus({ text: 'أضف صورة/GIF أو رابط فيديو شفاف https:// للهدية أولاً.', isErr: true }); return; }
              setCgSaving(true);
              const res = await onSaveCustomGift({
                nameAr: cgName.trim(),
                priceCoins: normalizeDigits(cgPrice).replace(/[^0-9]/g, '') || '100000',
                imageUrl: cgImageUrl.trim() || undefined,
                videoUrl: cgVideoUrl.trim() || undefined,
                designedForId: cgTargetId.trim() || undefined,
                vipLevel: cgVipLevel,
                videoDurationDays: cgVideoDurationDays,
              });
              setCgSaving(false);
              if (res.error) {
                setCgStatus({ text: res.error, isErr: true });
                showNotice(res.error, true);
              } else {
                const okTxt = 'تمت إضافة هدية الـ VIP بنجاح وظهورها فوراً في تبويب VIP بكل الغرف!';
                setCgStatus({ text: okTxt });
                showNotice(okTxt);
                setCgName('');
                setCgTargetId('');
                setCgImageUrl('');
                setCgVideoUrl('');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <input
              required
              value={cgName}
              onChange={(e) => setCgName(e.target.value)}
              placeholder="اسم هدية الـ VIP"
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
            <input
              required
              value={cgPrice}
              onChange={(e) => setCgPrice(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
              placeholder="السعر بالكونز"
              className="min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-[#060504] px-3 text-xs font-mono text-[#FDE68A]"
            />
            <input
              value={cgTargetId}
              onChange={(e) => setCgTargetId(e.target.value)}
              placeholder="آيدي الشخص المصمم له الهدية (مثال: طفران أو 777)"
              className="min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-[#060504] px-3 text-xs text-white"
            />
            <div className="flex items-center gap-2">
              <select
                value={cgVipLevel}
                onChange={(e) => setCgVipLevel(Number(e.target.value))}
                className="flex-1 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
              >
                {Array.from({ length: 5 }, (_, i) => i + 1).map((lvl) => (
                  <option key={lvl} value={lvl}>VIP {lvl}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-1.5 sm:col-span-2">
              <input
                value={cgImageUrl.startsWith('data:') || cgImageUrl.startsWith('/api/uploads/') ? '' : cgImageUrl}
                onChange={(e) => setCgImageUrl(e.target.value)}
                placeholder={cgImageUploading ? 'جاري الرفع...' : cgImageUrl ? 'تم تجهيز الصورة / GIF ✅' : 'رابط صورة أو GIF متحرك'}
                className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-2.5 text-[11px] text-white"
              />
              <label className="shrink-0 min-h-[40px] px-3 rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#9A6B16]/15 text-[11px] font-bold text-[#FDE68A] flex items-center cursor-pointer">
                <span>{cgImageUploading ? '...' : 'رفع صورة / GIF'}</span>
                <input
                  type="file"
                  accept="image/*,.gif,.webp,video/mp4,video/webm,.mp4,.webm"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name)) {
                      if (file.size > 8 * 1024 * 1024) {
                        setCgStatus({ text: 'حجم هدية الفيديو يجب ألا يتجاوز 8 ميجابايت.', isErr: true });
                        e.target.value = '';
                        return;
                      }
                      const probeUrl = URL.createObjectURL(file);
                      const probe = document.createElement('video');
                      probe.preload = 'metadata';
                      probe.muted = true;
                      probe.src = probeUrl;
                      probe.onloadedmetadata = async () => {
                        const dur = probe.duration;
                        URL.revokeObjectURL(probeUrl);
                        if (!Number.isFinite(dur) || dur > 10.05) {
                          setCgStatus({ text: `مدة الفيديو ${Number.isFinite(dur) ? dur.toFixed(1) : '?'} ثانية — الحد الأقصى 10 ثوانٍ فقط!`, isErr: true });
                          return;
                        }
                        if (onUploadMedia) {
                          try {
                            setCgImageUploading(true);
                            const up = await onUploadMedia(file);
                            if (up.url) {
                              setCgVideoUrl(up.url);
                              setCgStatus({ text: `تم رفع الفيديو (${dur.toFixed(1)} ثانية) ✅` });
                            } else {
                              setCgStatus({ text: up.error || 'فشل رفع الفيديو.', isErr: true });
                            }
                          } finally {
                            setCgImageUploading(false);
                          }
                        }
                      };
                      e.target.value = '';
                      return;
                    }
                    try {
                      setCgImageUploading(true);
                      if ((file.type === 'image/gif' || file.type === 'image/webp') && onUploadMedia) {
                        const up = await onUploadMedia(file);
                        if (up.url) setCgImageUrl(up.url);
                        else setCgStatus({ text: up.error || 'فشل الرفع.', isErr: true });
                      } else {
                        const dataUrl = await compressRoomImage(file);
                        setCgImageUrl(dataUrl);
                      }
                    } finally {
                      setCgImageUploading(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-1.5">
              <input
                value={cgVideoUrl}
                onChange={(e) => setCgVideoUrl(e.target.value)}
                placeholder={isAr ? 'رابط فيديو VIP https:// أو ارفع فيديو قصير MP4/WebM (≤10 ثوانٍ)' : 'VIP video URL https:// or upload <=10s MP4/WebM'}
                className="flex-1 min-w-[200px] min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-[#060504] px-3 text-xs font-mono text-[#FDE68A]"
              />
              {onUploadMedia && (
                <label className="shrink-0 min-h-[40px] px-3 rounded-xl border border-dashed border-pink-400/70 bg-pink-500/15 hover:bg-pink-500/25 text-[11px] font-bold text-pink-200 flex items-center cursor-pointer">
                  <span>{cgVideoUploading ? 'جاري الرفع...' : 'رفع فيديو VIP (≤10ث)'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 8 * 1024 * 1024) {
                        setCgStatus({ text: 'حجم فيديو الـ VIP يجب ألا يتجاوز 8 ميجابايت.', isErr: true });
                        e.target.value = '';
                        return;
                      }
                      try {
                        setCgVideoUploading(true);
                        const up = await onUploadMedia(file);
                        if (up.url) {
                          setCgVideoUrl(up.url);
                          setCgStatus({ text: 'تم رفع فيديو الـ VIP بنجاح! اضغط حفظ لإضافته لكل الغرف.' });
                        } else {
                          setCgStatus({ text: up.error || 'فشل رفع الفيديو.', isErr: true });
                        }
                      } finally {
                        setCgVideoUploading(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              )}
            </div>

            {cgImageUrl && (
              <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-3 rounded-2xl border border-[#D4AF37]/35 bg-[#060504] p-3">
                <img
                  src={cgImageUrl}
                  alt="VIP Gift preview"
                  className="h-20 w-20 rounded-xl object-contain bg-black/50 shrink-0"
                />
                <div className="min-w-0 flex-1 text-xs space-y-1">
                  <p className="font-bold text-[#FDE68A]">معاينة هدية الـ VIP جاهزة ✅</p>
                  <p className="text-[11px] text-slate-300">تأثير احتفالي فاخر داخل الغرف</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCgImageUrl('')}
                  className="rounded-lg bg-rose-600/25 px-2.5 py-1.5 text-xs font-bold text-rose-200"
                >
                  حذف
                </button>
              </div>
            )}

            {/* VIP Gift Retention Duration (10 / 20 / 30 days) */}
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#060504] px-3 py-2.5">
              <span className="text-[11px] font-bold text-[#FDE68A]">
                {isAr ? 'مدة بقاء الهدية عند المستلم:' : 'VIP gift retention duration:'}
              </span>
              <div className="flex items-center gap-1.5">
                {([10, 20, 30] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setCgVideoDurationDays(d)}
                    className={`min-h-[32px] rounded-xl px-3 text-[11px] font-black border transition ${
                      cgVideoDurationDays === d
                        ? 'border-[#FDE68A] bg-[#D4AF37] text-[#060504]'
                        : 'border-white/12 bg-[#140D21] text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {d} {isAr ? 'يوم' : 'days'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={cgSaving || cgImageUploading}
              className="sm:col-span-2 lg:col-span-3 min-h-[44px] rounded-xl bg-gradient-to-l from-[#B45309] via-[#D4AF37] to-[#9A6B16] text-xs font-black text-white disabled:opacity-60"
            >
              {cgSaving ? 'جاري الحفظ...' : `إضافة هدية VIP الآن (تبقى ${cgVideoDurationDays} يوم)`}
            </button>
          </form>

          {(adminGifts || []).filter((g) => g.designedForId || g.category === 'vip').length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
              {(adminGifts || [])
                .filter((g) => g.designedForId || g.category === 'vip')
                .map((g) => (
                  <div key={g.id} className="rounded-xl border border-[#D4AF37]/30 bg-[#060504] p-2.5 flex items-center gap-2.5">
                    {g.imageUrl && (
                      <img src={g.imageUrl} alt={g.nameAr} className="h-12 w-12 rounded-lg object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{g.nameAr}</p>
                      <p className="text-[10px] text-[#FDE68A] font-mono">
                        {formatCompactCoins(g.priceCoins)} · VIP {g.vipLevel || 1}
                        {g.designedForId ? ` · ID: ${g.designedForId}` : ''}
                      </p>
                    </div>
                    {onDeleteCustomGift && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await onDeleteCustomGift(g.id);
                          showNotice(res.error || 'تم حذف الهدية.', Boolean(res.error));
                        }}
                        className="rounded-lg bg-rose-600/25 p-2 text-rose-200 hover:bg-rose-600/40 shrink-0"
                        title="حذف"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 1B-2: Custom Entrances & Frames Designer by Numeric ID */}
      {authedFetch && (
        <div className="rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#1B1328] to-[#0B0812] p-5 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#FDE68A] flex items-center gap-2">
              <Crown className="h-5 w-5 text-[#D4AF37]" />
              {isAr ? 'تصميم الدخوليات والإطارات الخاصة عن طريق الآيدي' : 'Custom Entrances & Frames by ID'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {isAr
                ? 'صمّم دخولية (تظهر 5 ثواني مع زر تخطي عند دخول الملف الشخصي) أو إطار صورة مخصص لأي عضو بالآيدي الرقمي مع تحديد المدة بالأيام.'
                : 'Design custom 5s profile entrances or avatar frames assigned by numeric ID with duration in days.'}
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!ccTargetId.trim() || !ccName.trim()) {
                showNotice(isAr ? 'أدخل الآيدي واسم التصميم.' : 'Enter ID and design name.', true);
                return;
              }
              setCcSaving(true);
              try {
                const resp = await authedFetch('/api/admin/custom-cosmetics', {
                  method: 'POST',
                  body: JSON.stringify({
                    kind: ccKind,
                    targetId: ccTargetId.trim(),
                    name: ccName.trim(),
                    mediaUrl: ccMediaUrl.trim(),
                    borderColor: ccBorderColor,
                    glowColor: ccGlowColor,
                    durationDays: Number(ccDays) || 30,
                  }),
                });
                const data = await resp.json();
                if (!resp.ok) {
                  showNotice(data.error || 'تعذر الحفظ.', true);
                } else {
                  setCustomCosmeticsList(Array.isArray(data.items) ? data.items : []);
                  showNotice(isAr ? `تم حفظ ${ccKind === 'frame' ? 'الإطار' : 'الدخولية'} لآيدي ${ccTargetId} بنجاح!` : 'Custom cosmetic saved!');
                  setCcName('');
                  setCcMediaUrl('');
                }
              } finally {
                setCcSaving(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setCcKind('entrance')}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-black border transition ${
                  ccKind === 'entrance' ? 'border-[#FDE68A] bg-[#D4AF37] text-[#060504]' : 'border-white/15 bg-[#060504] text-slate-300'
                }`}
              >
                {isAr ? 'دخولية ملف' : 'Entrance'}
              </button>
              <button
                type="button"
                onClick={() => setCcKind('frame')}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-black border transition ${
                  ccKind === 'frame' ? 'border-[#FDE68A] bg-[#D4AF37] text-[#060504]' : 'border-white/15 bg-[#060504] text-slate-300'
                }`}
              >
                {isAr ? 'إطار خاص' : 'Frame'}
              </button>
            </div>
            <input
              required
              inputMode="numeric"
              value={ccTargetId}
              onChange={(e) => setCcTargetId(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
              placeholder={isAr ? 'آيدي العضو الرقمي' : 'Member Numeric ID'}
              className="min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-[#060504] px-3 text-xs font-mono text-[#FDE68A]"
            />
            <input
              required
              value={ccName}
              onChange={(e) => setCcName(e.target.value)}
              placeholder={isAr ? 'اسم التصميم (مثال: دخولية الأسد)' : 'Design name'}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
            <input
              value={ccMediaUrl}
              onChange={(e) => setCcMediaUrl(e.target.value)}
              placeholder={isAr ? 'رابط صورة/GIF/فيديو https:// (اختياري)' : 'Media HTTPS URL (optional)'}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#060504] px-2.5">
              <label className="text-[10px] text-slate-300 shrink-0">{isAr ? 'لون الحافة' : 'Border'}</label>
              <input type="color" value={ccBorderColor} onChange={(e) => setCcBorderColor(e.target.value)} className="h-7 w-9 bg-transparent border-0" />
              <label className="text-[10px] text-slate-300 shrink-0">{isAr ? 'الوهج' : 'Glow'}</label>
              <input type="color" value={ccGlowColor} onChange={(e) => setCcGlowColor(e.target.value)} className="h-7 w-9 bg-transparent border-0" />
            </div>
            <input
              type="number"
              min={1}
              max={3650}
              value={ccDays}
              onChange={(e) => setCcDays(e.target.value)}
              placeholder={isAr ? 'المدة بالأيام' : 'Duration (days)'}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs font-mono text-white"
            />
            <button
              type="submit"
              disabled={ccSaving}
              className="sm:col-span-2 lg:col-span-3 min-h-[42px] rounded-xl bg-gradient-to-l from-[#B45309] via-[#D4AF37] to-[#9A6B16] text-xs font-black text-white disabled:opacity-60"
            >
              {ccSaving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? `حفظ / تجديد ${ccKind === 'frame' ? 'الإطار' : 'الدخولية'} لمدة ${ccDays || 30} يوم` : 'Save / Renew Custom Design')}
            </button>
          </form>

          {customCosmeticsList.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-white/10">
              {customCosmeticsList.map((item) => {
                const daysLeft = Math.max(0, Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
                return (
                  <div key={item.id} className="rounded-xl border bg-[#060504] p-2.5 flex items-center justify-between gap-2" style={{ borderColor: item.borderColor }}>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {item.kind === 'frame' ? '🖼️ ' : '✨ '}
                        {item.name}
                      </p>
                      <p className="text-[10px] font-mono text-[#FDE68A]">
                        ID: {item.targetId} · {daysLeft} {isAr ? 'يوم متبقي' : 'd left'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await authedFetch(`/api/admin/custom-cosmetics/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
                        if (r.ok) {
                          const d = await r.json();
                          setCustomCosmeticsList(Array.isArray(d.items) ? d.items : []);
                          showNotice(isAr ? 'تم حذف التصميم.' : 'Deleted.');
                        }
                      }}
                      className="rounded-lg bg-rose-600/25 p-1.5 text-rose-200 hover:bg-rose-600/40 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 1C: Discover (يكتشف) Agencies & Activities Manager */}
      {onSaveDiscoverItem && (
        <div className="rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#170F2B] to-[#0B0714] p-5 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <ImagePlus className="h-5 w-5 text-[#FDE68A]" />
              {isAr ? 'إدارة قسم يكتشف (الوكالات والأنشطة)' : 'Discover Section (Agencies & Activities)'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {isAr ? 'اربط كل صورة وكالة أو نشاط بغرفة صوتية بحيث ينتقل أي مستخدم للروم تلقائياً عند الضغط على الصورة.' : 'Link agency/activity banners directly to voice rooms.'}
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!discTitle.trim() || !discImageUrl.trim()) {
                showNotice('أدخل الاسم والصورة أولاً.', true);
                return;
              }
              setDiscSaving(true);
              const res = await onSaveDiscoverItem({
                kind: discSection,
                title: discTitle.trim(),
                description: discSubtitle.trim(),
                imageUrl: discImageUrl.trim(),
                roomId: discRoomId.trim(),
              });
              setDiscSaving(false);
              if (res.error) showNotice(res.error, true);
              else {
                showNotice('تمت الإضافة إلى قسم يكتشف فوراً!');
                setDiscTitle('');
                setDiscSubtitle('');
                setDiscImageUrl('');
                setDiscRoomId('');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <select
              value={discSection}
              onChange={(e) => setDiscSection(e.target.value as 'agency' | 'activity')}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            >
              <option value="agency">وكالة (بصورة + اسم + روم)</option>
              <option value="activity">نشاط (بصورة + كلام + روم)</option>
            </select>
            <input
              required
              value={discTitle}
              onChange={(e) => setDiscTitle(e.target.value)}
              placeholder={discSection === 'agency' ? 'اسم الوكالة' : 'عنوان النشاط'}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
            <input
              value={discSubtitle}
              onChange={(e) => setDiscSubtitle(e.target.value)}
              placeholder={discSection === 'agency' ? 'وصف مختصر (اختياري)' : 'الكلام / التفاصيل أسفل الصورة'}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
            <div className="flex gap-1.5">
              <input
                value={discImageUrl.startsWith('data:') ? '' : discImageUrl}
                onChange={(e) => setDiscImageUrl(e.target.value)}
                placeholder={discImageUrl.startsWith('data:') ? 'تم اختيار الصورة ✅' : 'رابط الصورة https://...'}
                className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-2.5 text-[11px] text-white"
              />
              <label className="shrink-0 min-h-[40px] px-3 rounded-xl border border-dashed border-[#D4AF37]/70 bg-[#9A6B16]/15 text-[11px] font-bold text-[#FDE68A] flex items-center cursor-pointer">
                <span>رفع</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressRoomImage(file);
                      setDiscImageUrl(dataUrl);
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
            <div className="flex gap-1.5">
              <input
                value={discRoomId}
                onChange={(e) => setDiscRoomId(e.target.value)}
                placeholder="آيدي الروم (اختياري)"
                className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-2.5 text-xs font-mono text-white"
              />
              {roomsList.length > 0 && (
                <select
                  value=""
                  onChange={(e) => { if (e.target.value) setDiscRoomId(e.target.value); }}
                  className="w-28 min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-2 text-[11px] text-slate-200"
                >
                  <option value="">اختر روم</option>
                  {roomsList.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="submit"
              disabled={discSaving}
              className="min-h-[40px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white disabled:opacity-60"
            >
              {discSaving ? 'جاري الإضافة...' : 'إضافة إلى يكتشف'}
            </button>
          </form>

          {discoverItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
              {discoverItems.map((it) => (
                <div key={it.id} className="rounded-xl border border-white/10 bg-[#060504] p-2.5 flex items-center gap-2.5">
                  <img src={it.imageUrl} alt={it.title} className="h-12 w-12 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{it.title}</p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {it.kind === 'agency' ? 'وكالة' : 'نشاط'} {it.roomId ? `· روم ${it.roomId}` : ''}
                    </p>
                  </div>
                  {onDeleteDiscoverItem && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onDeleteDiscoverItem(it.id);
                        showNotice(res.error || 'تم الحذف من يكتشف.', Boolean(res.error));
                      }}
                      className="rounded-lg bg-rose-600/25 p-2 text-rose-200 hover:bg-rose-600/40 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: Full VIP 1–5 Configuration Editor */}
      <div className="rounded-3xl border border-white/12 bg-[#120E09] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#FDE68A]" />
          <h2 className="text-base font-bold text-white">{isAr ? 'تخصيص مستويات VIP (من 1 إلى 5) والدخوليات والإطارات' : 'Customize VIP 1–5 Tiers'}</h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {vipTiers.map((t) => (
            <button
              key={t.level}
              onClick={() => setEditingLevel(t.level)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-extrabold transition ${
                editingLevel === t.level
                  ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#FDE68A]'
                  : 'border-white/10 bg-[#060504] text-slate-300 hover:border-[#9A6B16]'
              }`}
            >
              VIP {t.level}
            </button>
          ))}
        </div>

        <form onSubmit={handleSaveTier} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'اسم المستوى' : 'Tier Name'}</label>
            <input
              value={tierNameAr}
              onChange={(e) => setTierNameAr(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'النقاط المطلوبة' : 'Required Points'}</label>
            <input
              type="number"
              value={tierPoints}
              onChange={(e) => setTierPoints(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'لون الشارة' : 'Badge Color'}</label>
            <input
              type="color"
              value={tierColor}
              onChange={(e) => setTierColor(e.target.value)}
              className="w-full h-[40px] rounded-xl border border-white/12 bg-[#060504] px-1 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'الإطار المربوط' : 'Linked Frame'}</label>
            <select
              value={tierFrameId}
              onChange={(e) => setTierFrameId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
            >
              {AVATAR_FRAMES.map((f) => (
                <option key={f.id} value={f.id}>{f.nameAr}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'الدخولية المربوطة' : 'Linked Entrance'}</label>
            <select
              value={tierEntranceId}
              onChange={(e) => setTierEntranceId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
            >
              {ENTRANCE_EFFECTS.map((en) => (
                <option key={en.id} value={en.id}>{en.nameAr}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 lg:col-span-1">
            <label className="block text-[11px] text-slate-400 mb-1">{isAr ? 'المميزات (ميزة بكل سطر)' : 'Perks (1 per line)'}</label>
            <textarea
              rows={2}
              value={tierPerks}
              onChange={(e) => setTierPerks(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#060504] p-2.5 text-xs text-white"
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3 flex justify-end">
            <button type="submit" className="min-h-[42px] rounded-xl bg-[#D4AF37] px-6 text-xs font-extrabold text-[#060504]">
              {isAr ? `حفظ إعدادات VIP ${editingLevel}` : `Save VIP ${editingLevel}`}
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 3: Daily Reward, Announcements, Competitions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handleUpdateDaily} className="rounded-2xl border border-white/10 bg-[#120E09] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#FDE68A]" />
            {isAr ? 'إعدادات المكافأة اليومية' : 'Daily Login Reward'}
          </h2>
          <input
            type="number"
            value={newDaily}
            onChange={(e) => setNewDaily(e.target.value)}
            placeholder={isAr ? 'مكافأة اليوم بالكونز' : 'Daily reward'}
            className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs font-mono text-white"
          />
          <button type="submit" className="w-full min-h-[42px] rounded-xl bg-[#D4AF37] text-xs font-extrabold text-[#060504]">
            {isAr ? 'تحديث المكافأة' : 'Update Reward'}
          </button>
        </form>

        <form onSubmit={handlePublishAnnouncement} className="rounded-2xl border border-white/10 bg-[#120E09] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#FDE68A]" />
            {isAr ? 'نشر إعلان إدارة' : 'Publish Announcement'}
          </h2>
          <input
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder={isAr ? 'عنوان الإعلان' : 'Title'}
            className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
          />
          <textarea
            required
            rows={2}
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
            placeholder={isAr ? 'نص الإعلان الرسمي...' : 'Announcement body...'}
            className="w-full rounded-xl border border-white/12 bg-[#060504] p-3 text-xs text-white"
          />
          <button type="submit" className="w-full min-h-[42px] rounded-xl bg-[#9A6B16] text-xs font-bold text-white">
            {isAr ? 'نشر الإعلان' : 'Publish'}
          </button>
        </form>

        <form onSubmit={handleCreateCompetition} className="rounded-2xl border border-white/10 bg-[#120E09] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#FDE68A]" />
            {isAr ? 'إنشاء مسابقة جديدة' : 'Create Competition'}
          </h2>
          <input
            required
            value={compTitle}
            onChange={(e) => setCompTitle(e.target.value)}
            placeholder={isAr ? 'اسم المسابقة' : 'Competition title'}
            className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
          />
          <select
            value={compCadence}
            onChange={(e) => setCompCadence(e.target.value as 'daily' | 'weekly' | 'monthly' | 'agency')}
            className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
          >
            <option value="daily">{isAr ? 'يومية' : 'Daily'}</option>
            <option value="weekly">{isAr ? 'أسبوعية' : 'Weekly'}</option>
            <option value="monthly">{isAr ? 'شهرية' : 'Monthly'}</option>
            <option value="agency">{isAr ? 'بين الوكالات' : 'Agencies'}</option>
          </select>
          <input
            type="number"
            value={compPrize}
            onChange={(e) => setCompPrize(Number(e.target.value))}
            placeholder={isAr ? 'مجموع الجوائز بالكونز' : 'Prize COINS'}
            className="w-full min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs font-mono text-white"
          />
          <button type="submit" className="w-full min-h-[42px] rounded-xl bg-[#9A6B16] text-xs font-bold text-white">
            {isAr ? 'إضافة المسابقة' : 'Add Competition'}
          </button>
        </form>
      </div>

      {/* Approvals & Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">{isAr ? 'مراجعة طلبات الوكالات والمضيفين' : 'Agency & Host Approvals'}</h2>
          {agencies.filter((a) => a.status === 'pending').map((ag) => (
            <div key={ag.id} className="rounded-xl bg-[#060504] border border-white/10 p-3 flex items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-white">{ag.name}</p>
                <p className="text-slate-400">{ag.ownerName} · {ag.code}</p>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => updateAgencyStatus(ag.id, 'approved')} className="rounded-lg bg-emerald-600/25 p-2 text-emerald-300"><Check className="h-4 w-4" /></button>
                <button onClick={() => updateAgencyStatus(ag.id, 'rejected')} className="rounded-lg bg-rose-600/25 p-2 text-rose-300"><X className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {hostApps.filter((h) => h.status === 'pending').map((h) => (
            <div key={h.id} className="rounded-xl bg-[#060504] border border-white/10 p-3 flex items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-white">{isAr ? 'طلب مضيف:' : 'Host:'} {h.displayName}</p>
                <p className="text-slate-400">{h.note || h.agencyId}</p>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => updateHostStatus(h.id, 'approved')} className="rounded-lg bg-emerald-600/25 p-2 text-emerald-300"><Check className="h-4 w-4" /></button>
                <button onClick={() => updateHostStatus(h.id, 'rejected')} className="rounded-lg bg-rose-600/25 p-2 text-rose-300"><X className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {agencies.filter((a) => a.status === 'pending').length === 0 && hostApps.filter((h) => h.status === 'pending').length === 0 && (
            <p className="text-xs text-slate-400 py-4">{isAr ? 'لا توجد طلبات معلقة.' : 'No pending requests.'}</p>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">{isAr ? 'إدارة البلاغات' : 'Safety Reports'}</h2>
          {reports.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">{isAr ? 'لا توجد بلاغات حالياً.' : 'No reports.'}</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="rounded-xl bg-[#060504] border border-white/10 p-3 flex items-center justify-between gap-3">
                <div className="text-xs min-w-0">
                  <p className="font-bold text-white truncate">{r.targetType} · {r.targetId}</p>
                  <p className="text-slate-400 truncate">{r.reason}</p>
                </div>
                {r.status !== 'resolved' ? (
                  <button onClick={() => resolveReport(r.id)} className="rounded-lg bg-emerald-600/25 px-3 py-1.5 text-[11px] font-bold text-emerald-300 shrink-0">
                    {isAr ? 'معالجة' : 'Resolve'}
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500 shrink-0">{isAr ? 'مغلق' : 'Resolved'}</span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* GAMES MANAGEMENT + ADD NEW GAME */}
      {onAdminUpdateGame && adminGames && (
        <div className="rounded-3xl border border-[#D4AF37]/40 bg-[#120E09] p-5 space-y-4">
          <h2 className="text-base font-extrabold text-white">إدارة الألعاب وإضافة لعبة جديدة ({adminGames.length} ألعاب)</h2>

          {authedFetch && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newGameName.trim()) return;
                const resp = await authedFetch('/api/admin/games-config/create', {
                  method: 'POST',
                  body: JSON.stringify({
                    nameAr: newGameName.trim(),
                    minBet: newGameMinBet,
                    maxBet: newGameMaxBet,
                    badge: newGameBadge,
                  }),
                });
                const d = await resp.json();
                if (!resp.ok) showNotice(d.error || 'تعذر إضافة اللعبة.', true);
                else {
                  setNewGameName('');
                  showNotice(`تمت إضافة لعبة «${d.game?.nameAr}» وتفعيلها فوراً!`);
                  onRefreshGames?.();
                  void loadAdminExtras();
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 rounded-2xl border border-[#D4AF37]/30 bg-[#060504] p-3"
            >
              <input
                required
                value={newGameName}
                onChange={(e) => setNewGameName(e.target.value)}
                placeholder="اسم اللعبة الجديدة..."
                className="sm:col-span-2 min-h-[38px] rounded-xl border border-white/15 bg-[#120E09] px-3 text-xs text-white"
              />
              <input
                value={newGameMinBet}
                onChange={(e) => setNewGameMinBet(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                placeholder="أقل رهان"
                className="min-h-[38px] rounded-xl border border-white/15 bg-[#120E09] px-2.5 text-xs font-mono text-[#FDE68A]"
              />
              <input
                value={newGameMaxBet}
                onChange={(e) => setNewGameMaxBet(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
                placeholder="أعلى رهان"
                className="min-h-[38px] rounded-xl border border-white/15 bg-[#120E09] px-2.5 text-xs font-mono text-[#FDE68A]"
              />
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white"
              >
                + إضافة لعبة
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {adminGames.map((g) => {
              const draft = gameBetDrafts[g.id] || { minBet: g.minBet, maxBet: g.maxBet };
              return (
                <div key={g.id} className="rounded-2xl border border-white/10 bg-[#060504] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white truncate">{g.nameAr} <span className="text-[10px] text-[#FDE68A]">{g.badge}</span></p>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onAdminUpdateGame(g.id, { enabled: !g.enabled });
                        showNotice(res.error || `تم ${!g.enabled ? 'تفعيل' : 'إيقاف'} لعبة ${g.nameAr}`, Boolean(res.error));
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-black shrink-0 ${
                        g.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {g.enabled ? 'مفعلة' : 'مغلقة'}
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={draft.minBet}
                      onChange={(e) => setGameBetDrafts((p) => ({ ...p, [g.id]: { ...draft, minBet: normalizeDigits(e.target.value).replace(/[^0-9]/g, '') } }))}
                      className="w-1/2 rounded-lg border border-white/12 bg-black/50 px-2 py-1 text-[10px] font-mono text-slate-200"
                      title="الحد الأدنى"
                    />
                    <input
                      value={draft.maxBet}
                      onChange={(e) => setGameBetDrafts((p) => ({ ...p, [g.id]: { ...draft, maxBet: normalizeDigits(e.target.value).replace(/[^0-9]/g, '') } }))}
                      className="w-1/2 rounded-lg border border-white/12 bg-black/50 px-2 py-1 text-[10px] font-mono text-[#FDE68A]"
                      title="الحد الأقصى"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onAdminUpdateGame(g.id, { minBet: draft.minBet, maxBet: draft.maxBet });
                        showNotice(res.error || `تم تحديث حدود ${g.nameAr}`, Boolean(res.error));
                      }}
                      className="rounded-lg bg-[#D4AF37] px-2 py-1 text-[10px] font-black text-[#060504] shrink-0"
                    >
                      حفظ
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GIFTS LIVE PRICE MANAGEMENT */}
      {onAdminUpdateGift && adminGifts && adminGifts.length > 0 && (
        <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#FDE68A]">التحكم بأسعار الهدايا ({adminGifts.length} هدية)</h2>
            <input
              value={giftSearch}
              onChange={(e) => setGiftSearch(e.target.value)}
              placeholder="ابحث عن هدية..."
              className="min-h-[36px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
            {adminGifts
              .filter((g) => !giftSearch.trim() || g.nameAr.includes(giftSearch.trim()) || g.id.includes(giftSearch.trim()))
              .slice(0, 24)
              .map((g) => (
                <div key={g.id} className="rounded-xl border border-white/10 bg-[#060504] p-3 flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{g.nameAr}</p>
                    <input
                      value={giftPriceDrafts[g.id] ?? g.priceCoins}
                      onChange={(e) => setGiftPriceDrafts((p) => ({ ...p, [g.id]: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-[11px] font-mono text-[#FDE68A]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const price = (giftPriceDrafts[g.id] ?? g.priceCoins).replace(/[,\s_]/g, '');
                      const res = await onAdminUpdateGift(g.id, { price });
                      showNotice(res.error || `تم تحديث سعر ${g.nameAr} إلى ${formatCoins(price)} كونز`, Boolean(res.error));
                    }}
                    className="rounded-lg bg-[#D4AF37] px-2.5 py-2 text-[10px] font-black text-[#060504] shrink-0"
                  >
                    حفظ
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ROOMS & MODERATORS */}
      {onAdminRoomAction && (
        <div className="rounded-3xl border border-sky-500/35 bg-[#120E09] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white">إدارة الغرف الصوتية والمشرفين ({adminRoomsList.length})</h2>
            {onAdminFetchRooms && (
              <button
                type="button"
                onClick={async () => setAdminRoomsList((await onAdminFetchRooms()).rooms || [])}
                className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-200"
              >
                تحديث
              </button>
            )}
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {adminRoomsList.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/10 bg-[#060504] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{r.title}</p>
                  <p className="text-[10px] text-slate-400">المالك: {r.ownerName} · الأعضاء: {r.memberCount} · المشرفون: {r.moderatorsCount}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const act = r.isPrivate ? 'unlock' : 'lock';
                      const res = await onAdminRoomAction(r.id, act);
                      showNotice(res.error || (act === 'lock' ? 'تم قفل الغرفة.' : 'تم فتح الغرفة.'), Boolean(res.error));
                      if (onAdminFetchRooms) setAdminRoomsList((await onAdminFetchRooms()).rooms || []);
                    }}
                    className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-200"
                  >
                    {r.isPrivate ? 'فتح' : 'قفل'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await onAdminRoomAction(r.id, 'delete');
                      showNotice(res.error || 'تم حذف الغرفة.', Boolean(res.error));
                      if (onAdminFetchRooms) setAdminRoomsList((await onAdminFetchRooms()).rooms || []);
                    }}
                    className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[10px] font-bold text-rose-200"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FULL TRANSACTIONS LEDGER */}
      {onAdminFetchTransactions && (
        <div className="rounded-3xl border border-white/15 bg-[#120E09] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">السجل الكامل لجميع المعاملات</h2>
            <div className="flex gap-2">
              <input value={txQuery} onChange={(e) => setTxQuery(e.target.value)} placeholder="بحث..." className="min-h-[34px] rounded-lg border border-white/15 bg-[#060504] px-2.5 text-xs text-white" />
              <select value={txType} onChange={(e) => setTxType(e.target.value)} className="min-h-[34px] rounded-lg border border-white/15 bg-[#060504] px-2 text-xs text-white">
                <option value="all">الكل</option>
                <option value="transfer">تحويل</option>
                <option value="admin_recharge">شحن إداري</option>
                <option value="admin_adjust">تعديل إداري</option>
                <option value="gift">هدية</option>
                <option value="game_reward">مكافأة لعبة</option>
              </select>
              <button
                type="button"
                onClick={async () => setTxList((await onAdminFetchTransactions(txQuery, txType)).transactions || [])}
                className="rounded-lg bg-[#9A6B16] px-3 py-1.5 text-xs font-bold text-white"
              >
                بحث
              </button>
            </div>
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {txList.map((tx) => (
              <div key={tx.id} className="rounded-xl border border-white/8 bg-[#060504] px-3 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{tx.fromName} ← {tx.toName}</p>
                  <p className="text-[10px] text-slate-400 truncate">{tx.note}</p>
                </div>
                <span className="font-mono text-xs font-black text-[#FDE68A] tabular-nums shrink-0" dir="ltr">
                  {formatCoins(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* OWNER CONSOLE EXTRAS: Notifications, Agencies Control, Audit Log, Backup */}
      {authedFetch && (
        <div className="space-y-5">
          {/* Send Global / Targeted Notifications */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!notifTitle.trim() || !notifBody.trim()) return;
              const resp = await authedFetch('/api/admin/notifications', {
                method: 'POST',
                body: JSON.stringify({
                  title: notifTitle.trim(),
                  body: notifBody.trim(),
                  targetId: notifTargetId.trim() || 'ALL',
                }),
              });
              const d = await resp.json();
              if (!resp.ok) showNotice(d.error || 'تعذر إرسال الإشعار.', true);
              else {
                setNotifTitle('');
                setNotifBody('');
                showNotice('✓ تم إرسال الإشعار الفوري بنجاح!');
                void loadAdminExtras();
              }
            }}
            className="rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-3"
          >
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#FDE68A]" />
              إرسال إشعارات فورية (للجميع أو لآيدي محدد)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="عنوان الإشعار..."
                className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs text-white"
              />
              <input
                value={notifTargetId}
                onChange={(e) => setNotifTargetId(e.target.value)}
                placeholder="ALL للجميع أو آيدي المستلم..."
                className="min-h-[40px] rounded-xl border border-white/15 bg-[#060504] px-3 text-xs font-mono text-[#FDE68A]"
              />
              <button type="submit" className="min-h-[40px] rounded-xl bg-[#9A6B16] text-xs font-black text-white">
                إرسال الإشعار الآن
              </button>
            </div>
            <textarea
              required
              rows={2}
              value={notifBody}
              onChange={(e) => setNotifBody(e.target.value)}
              placeholder="نص الإشعار أو التنبيه الإداري..."
              className="w-full rounded-xl border border-white/15 bg-[#060504] p-3 text-xs text-white"
            />
          </form>

          {/* Admin Agencies & Challenges Moderation */}
          <div className="rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#FDE68A]">إدارة الوكالات والتحديات ({adminAgenciesList.length} وكالة)</h2>
              <button type="button" onClick={() => void loadAdminExtras()} className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-200">
                تحديث
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {adminAgenciesList.map((ag) => (
                <div key={ag.id} className="rounded-xl border border-white/10 bg-[#060504] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{ag.name} ({ag.code}) · {ag.status}</p>
                    <p className="text-[10px] text-slate-400">
                      المالك: {ag.ownerName} ({ag.ownerTafranId}) · المضيفون: {ag.hosts.length} · الأعضاء: {ag.members.length} · نقاط: {ag.points}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextStatus = ag.status === 'suspended' ? 'approved' : 'suspended';
                      const r = await authedFetch(`/api/agencies/${encodeURIComponent(ag.id)}/manage`, {
                        method: 'POST',
                        body: JSON.stringify({ action: 'set-status', status: nextStatus }),
                      });
                      const d = await r.json();
                      showNotice(d.error || `تم تحديث حالة ${ag.name}`, Boolean(d.error));
                      void loadAdminExtras();
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-black ${
                      ag.status === 'suspended' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {ag.status === 'suspended' ? 'تفعيل' : 'إيقاف مؤقت'}
                  </button>
                </div>
              ))}
            </div>
            {adminChallengesList.filter((c) => c.status === 'active').length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="text-xs font-bold text-white">تحديات الوكالات الجارية</p>
                {adminChallengesList.filter((c) => c.status === 'active').map((ch) => (
                  <div key={ch.id} className="rounded-xl border border-white/10 bg-[#060504] p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">{ch.title}</p>
                      <p className="text-[10px] text-[#FDE68A]">الجائزة: {formatCoins(ch.prizeCoins)} · المشاركون: {ch.participants.length}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await authedFetch(`/api/agencies/challenges/${encodeURIComponent(ch.id)}/complete`, { method: 'POST' });
                        const d = await r.json();
                        showNotice(d.error || `تم حسم التحدي للفائز: ${d.challenge?.winnerAgencyName || ''}`, Boolean(d.error));
                        void loadAdminExtras();
                      }}
                      className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-[10px] font-black text-[#060504]"
                    >
                      حسم التحدي وصرف الجائزة
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Admin Audit Log + JSON Backup & Restore */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-3xl border border-white/15 bg-[#120E09] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">سجل العمليات الإدارية ({auditLogs.length})</h2>
                <button type="button" onClick={() => void loadAdminExtras()} className="rounded-xl border border-white/15 px-3 py-1 text-xs font-bold text-slate-200">
                  تحديث
                </button>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">لا توجد عمليات مسجلة في السجل بعد.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="rounded-xl border border-white/8 bg-[#060504] px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#FDE68A]">{log.action} · {log.target}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{new Date(log.createdAt).toLocaleTimeString('ar')}</span>
                      </div>
                      <p className="text-[10px] text-slate-300 truncate">{log.details}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-500/35 bg-[#120E09] p-5 space-y-3">
              <h2 className="text-base font-extrabold text-emerald-300">النسخ الاحتياطي والاستعادة (JSON)</h2>
              <p className="text-xs text-slate-300">
                تصدير نسخة احتياطية كاملة لإعدادات المنصة والوكالات والهدايا، أو استعادة نسخة سابقة بأمان.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const resp = await authedFetch('/api/admin/backup');
                    const data = await resp.json();
                    if (!resp.ok) {
                      showNotice(data.error || 'تعذر تصدير النسخة الاحتياطية.', true);
                      return;
                    }
                    const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `tafran-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setBackupStatus('✓ تم تحميل ملف النسخة الاحتياطية بنجاح.');
                  }}
                  className="min-h-[40px] rounded-xl bg-emerald-600 px-4 text-xs font-black text-white"
                >
                  تصدير نسخة احتياطية JSON
                </button>
                <label className="min-h-[40px] rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#D4AF37]/15 px-4 flex items-center text-xs font-black text-[#FDE68A] cursor-pointer">
                  <span>استعادة نسخة JSON</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const parsed = JSON.parse(await file.text());
                        const resp = await authedFetch('/api/admin/backup/restore', {
                          method: 'POST',
                          body: JSON.stringify({ backup: parsed }),
                        });
                        const d = await resp.json();
                        if (!resp.ok) showNotice(d.error || 'فشل الاستعادة.', true);
                        else {
                          setBackupStatus(d.message || '✓ تمت الاستعادة بنجاح.');
                          showNotice(d.message || 'تمت الاستعادة بنجاح.');
                          void loadAdminExtras();
                        }
                      } catch {
                        showNotice('ملف JSON غير صالح.', true);
                      }
                    }}
                  />
                </label>
              </div>
              {backupStatus && <p className="text-xs font-bold text-emerald-300">{backupStatus}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
