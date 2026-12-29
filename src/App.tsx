import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createCloudEvent,
  loadCloudWallet,
  markCloudEventClaimed,
  recordCloudGiftLedger,
  saveAppConfig,
  saveCloudRoom,
  saveCloudWallet,
  subscribeAppConfig,
  subscribeCloudRooms,
  subscribePendingCloudEvents,
} from './lib/cloudSync';
import {
  ArrowRight,
  Clock,
  Coins,
  Compass,
  Gem,
  Gift,
  Home,
  Lock,
  Mail,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { ActivitiesView } from './components/ActivitiesView';
import { AdminPanel } from './components/AdminPanel';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import { VideoCallOverlay, type ActiveVideoCall } from './components/VideoCallOverlay';
import { VideoGiftPlayer, type VideoGiftPlaybackEvent } from './components/VideoGiftPlayer';
import { VideoGiftUploadForm } from './components/VideoGiftUploadForm';
import { AppSettingsView, loadAppPrefs, saveAppPrefs, type AppPreferences } from './components/AppSettingsView';
import { UserSocialModal } from './components/UserSocialModal';
import { CosmeticsStoreView } from './components/CosmeticsStoreView';
import {
  AnonymousChatView,
  AristocracyView,
  CpSpaceView,
  FamilyView,
  FirstRechargeView,
  MatchHubView,
  MedalsView,
  MufleseenHubView,
  SvipView,
} from './components/EcosystemExtras';
import { DiscoverView } from './components/DiscoverView';
import { EcosystemViews, type ServerLeaderboards } from './components/EcosystemViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GiftHistoryView } from './components/GiftHistoryView';
import type { MiniGamesServerState } from './components/games/MiniGameArena';
import { GamesHubView } from './components/GamesHubView';
import { HomeView } from './components/HomeView';
import { LiveRoomStage } from './components/LiveRoomStage';
import { MediaAvatar } from './components/MediaAvatar';
import { MessagesView } from './components/MessagesView';
import { MomentsView } from './components/MomentsView';
import { ProfileDrawer } from './components/ProfileDrawer';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SectionsView } from './components/SectionsView';
import { SplashScreen } from './components/SplashScreen';
import { BRAND_ASSETS, DEFAULT_VIP_TIERS, formatCoins, formatCompactCoins, GIFTS_CATALOG } from './data/catalog';
import { useVoiceRoom } from './hooks/useVoiceRoom';
import {
  ADMIN_OWNER_EMAIL,
  auth,
  db,
  googleProvider,
} from './lib/firebase';
import { sfx } from './lib/sound';
import type {
  AgencyRecord,
  AnnouncementRecord,
  CompetitionRecord,
  DiscoverCard,
  EconomyOverview,
  GatherUsersEvent,
  GiftItem,
  GlobalBroadcastEvent,
  HostApplication,
  Language,
  LuckyBagItem,
  MomentPost,
  NavTab,
  NotificationRecord,
  PhoneAccountSlot,
  RoomSettingsPatch,
  SubView,
  SuperAdminPermissions,
  SuperAdminRecord,
  UserProfile,
  VipTierConfig,
  WalletSummary,
} from './types';

function generateTafranId(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 90000000;
  }
  return String(10000000 + Math.abs(hash));
}

function TafranApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [lang, setLang] = useState<Language>(() => {
    try {
      return (localStorage.getItem('tafran_lang') as Language) === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [subView, setSubView] = useState<SubView>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isRoomMinimized, setIsRoomMinimized] = useState(false);
  const lastJoinedRoomIdRef = useRef<string | null>(null);
  const navHistoryRef = useRef<Array<{ activeTab: NavTab; subView: SubView }>>([]);
  const prevNavRef = useRef<{ activeTab: NavTab; subView: SubView }>({ activeTab: 'maflasit', subView: null });
  const isGoingBackRef = useRef(false);
  const showDrawerRef = useRef(false);
  const showExitConfirmRef = useRef(false);
  const activeRoomIdRef = useRef<string | null>(null);
  const [appPrefs, setAppPrefs] = useState<AppPreferences>(() => loadAppPrefs());

  const handleUpdateAppPrefs = useCallback((patch: Partial<AppPreferences>) => {
    setAppPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveAppPrefs(next);
      return next;
    });
  }, []);

  // Auth & Profile (with up to 3 accounts on the same phone)
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeAccountSlot, setActiveAccountSlot] = useState<1 | 2 | 3>(() => {
    try {
      const saved = Number(localStorage.getItem('tafran_account_slot') || '1');
      return saved === 2 || saved === 3 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const activeAccountSlotRef = useRef<1 | 2 | 3>(activeAccountSlot);
  activeAccountSlotRef.current = activeAccountSlot;
  const [phoneAccounts, setPhoneAccounts] = useState<PhoneAccountSlot[]>([]);

  // Economy (Server-authoritative 10T COINS vault)
  const [economy, setEconomy] = useState<EconomyOverview | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [vipTiers, setVipTiers] = useState<VipTierConfig[]>(DEFAULT_VIP_TIERS);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [liveGifts, setLiveGifts] = useState<Array<typeof GIFTS_CATALOG[number] & { enabled?: boolean; priceCoinsStr?: string }>>([]);
  const [miniGamesState, setMiniGamesState] = useState<MiniGamesServerState | null>(null);
  const [leaderboards, setLeaderboards] = useState<ServerLeaderboards | null>(null);
  const [homeBannerUrl, setHomeBannerUrl] = useState<string>('');
  const [welcomeSplashUrl, setWelcomeSplashUrl] = useState<string>('');
  const [welcomeSplashEnabled, setWelcomeSplashEnabled] = useState<boolean>(true);
  const [welcomeSplashDurationSec, setWelcomeSplashDurationSec] = useState<number>(5);
  const [discoverItems, setDiscoverItems] = useState<DiscoverCard[]>([]);
  const [dmFriendUid, setDmFriendUid] = useState<string | null>(null);
  const [incomingDm, setIncomingDm] = useState<{
    id: string;
    threadId: string;
    senderId: string;
    recipientId: string;
    senderName: string;
    senderAvatar?: string;
    text: string;
    createdAt: string;
  } | null>(null);
  const [showNameSetupModal, setShowNameSetupModal] = useState(false);
  const [nameSetupDraft, setNameSetupDraft] = useState('');
  const [nameSetupSaving, setNameSetupSaving] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [socialTargetId, setSocialTargetId] = useState<string | null>(null);
  const [globalBroadcast, setGlobalBroadcast] = useState<GlobalBroadcastEvent | null>(null);
  const [globalGather, setGlobalGather] = useState<GatherUsersEvent | null>(null);
  const [globalWhisper, setGlobalWhisper] = useState<{ id: string; senderName: string; senderAvatar?: string; tafranId?: string; text: string; createdAt: string; roomsReached?: number } | null>(null);
  const [seatStickers, setSeatStickers] = useState<Record<string, string>>({});
  const [loanRefreshTick, setLoanRefreshTick] = useState(0);
  const [dailyRewardClaiming, setDailyRewardClaiming] = useState(false);
  const [dailyPopupDismissedFor, setDailyPopupDismissedFor] = useState<string>('');
  const [activeVideoCall, setActiveVideoCall] = useState<ActiveVideoCall | null>(null);
  const [incomingVideoSignal, setIncomingVideoSignal] = useState<Record<string, unknown> | null>(null);
  const [activeVideoGift, setActiveVideoGift] = useState<VideoGiftPlaybackEvent | null>(null);
  const [videoGiftTarget, setVideoGiftTarget] = useState<{ uid: string; tafranId: string; displayName: string } | null>(null);
  const [videoGiftSending, setVideoGiftSending] = useState(false);
  const [superAdminToken, setSuperAdminToken] = useState('');
  const walletHydratedRef = useRef(false);
  const profileRef = useRef<UserProfile | null>(null);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    if (subView === 'super-admin' && auth.currentUser) {
      auth.currentUser.getIdToken(true).then((t) => setSuperAdminToken(t)).catch(() => {});
    }
  }, [subView]);

  // Firestore Collections
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [agencies, setAgencies] = useState<AgencyRecord[]>([]);
  const [hostApps, setHostApps] = useState<HostApplication[]>([]);
  const [competitions, setCompetitions] = useState<CompetitionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [moments, setMoments] = useState<MomentPost[]>([]);

  // Password prompt for locked rooms, sliding Profile Drawer & Video Gift upload toggle
  const [roomPassInput, setRoomPassInput] = useState('');
  const [showDrawer, setShowDrawer] = useState(false);
  const [showAddVideoGift, setShowAddVideoGift] = useState(false);
  const superAdminsListRef = useRef<SuperAdminRecord[]>([]);

  const showLiveToast = useCallback((text: string) => {
    setLiveToast(text);
    window.setTimeout(() => setLiveToast((curr) => (curr === text ? null : curr)), 4500);
  }, []);

  const mirrorWalletRef = useRef<((w: WalletSummary, vipExtra?: { vipLevel?: number; frameId?: string; entranceId?: string; expiresAt?: string; avatarUrl?: string }) => void) | null>(null);

  const voice = useVoiceRoom(profile, {
    onWalletUpdated: (w, msg) => {
      setWallet(w);
      const wExtra = w as WalletSummary & {
        isOwner?: boolean;
        isSuperAdmin?: boolean;
        superAdminBalance?: string;
        superAdminPerms?: SuperAdminPermissions;
      };
      setProfile((p) =>
        p
          ? {
              ...p,
              ...(typeof w.level === 'number' ? { level: w.level } : {}),
              ...(typeof w.xp === 'number' ? { xp: w.xp } : {}),
              ...(Array.isArray(w.badges) ? { badges: w.badges } : {}),
              ...(typeof w.isBanned === 'boolean' ? { isBanned: w.isBanned } : {}),
              ...(w.tafranId ? { tafranId: w.tafranId } : {}),
              ...(typeof wExtra.isOwner === 'boolean' ? { isOwner: wExtra.isOwner } : {}),
              ...(typeof wExtra.isSuperAdmin === 'boolean' ? { isSuperAdmin: wExtra.isSuperAdmin } : {}),
              ...(typeof wExtra.superAdminBalance === 'string' ? { superAdminBalance: wExtra.superAdminBalance } : {}),
              ...(wExtra.superAdminPerms ? { superAdminPerms: wExtra.superAdminPerms } : {}),
            }
          : p,
      );
      mirrorWalletRef.current?.(w);
      if (msg) showLiveToast(msg);
    },
    onVipAssigned: (vipLevel, frameId, entranceId, msg, avatarUrl) => {
      setProfile((p) => (p ? { ...p, vipLevel, frameId, entranceId, ...(avatarUrl ? { avatarUrl } : {}) } : p));
      if (msg) showLiveToast(msg);
    },
    onVipConfigUpdated: (tiers) => {
      setVipTiers(tiers);
    },
    onIdUpdated: (tafranId, updatedWallet, msg) => {
      setProfile((p) => (p ? { ...p, tafranId } : p));
      if (updatedWallet) {
        setWallet(updatedWallet);
        mirrorWalletRef.current?.(updatedWallet);
      }
      if (msg) showLiveToast(msg);
    },
    onReconnected: () => {
      void refreshWalletRef.current();
    },
    onMomentCreated: (m) => {
      setMoments((prev) => (prev.some((x) => x.id === m.id) ? prev : [m, ...prev]));
    },
    onMomentUpdated: (m) => {
      setMoments((prev) => prev.map((x) => (x.id === m.id ? m : x)));
    },
    onMomentDeleted: (id) => {
      setMoments((prev) => prev.filter((x) => x.id !== id));
    },
    onGiftsConfigUpdated: () => {
      void fetchLiveGifts();
    },
    onGamesConfigUpdated: () => {
      void fetchMiniGamesState();
    },
    onMiniGameUpdated: (_gameId, jackpotPool) => {
      setMiniGamesState((prev) => (prev ? { ...prev, jackpotPool } : prev));
    },
    onSettingsUpdated: (settings) => {
      if (typeof (settings as { homeBannerUrl?: string }).homeBannerUrl === 'string') {
        setHomeBannerUrl((settings as { homeBannerUrl?: string }).homeBannerUrl || '');
      }
      if (typeof settings.welcomeSplashUrl === 'string') setWelcomeSplashUrl(settings.welcomeSplashUrl);
      if (typeof settings.welcomeSplashEnabled === 'boolean') setWelcomeSplashEnabled(settings.welcomeSplashEnabled);
      if (typeof settings.welcomeSplashDurationSec === 'number') setWelcomeSplashDurationSec(settings.welcomeSplashDurationSec);
    },
    onDiscoverUpdated: (items) => {
      if (Array.isArray(items)) setDiscoverItems(items as DiscoverCard[]);
    },
    onDmNew: (message) => {
      if (message && typeof message === 'object') {
        const dm = message as {
          id: string;
          threadId: string;
          senderId: string;
          recipientId: string;
          senderName: string;
          senderAvatar?: string;
          text: string;
          createdAt: string;
        };
        setIncomingDm(dm);
        if (dm.senderId && dm.senderId !== profile?.uid) {
          showLiveToast(`رسالة خاصة جديدة من ${dm.senderName}`);
        }
      }
    },
    onNotificationNew: (notif) => {
      if (notif && notif.title) {
        showLiveToast(`🔔 ${notif.title}${notif.body ? `: ${notif.body}` : ''}`);
      }
    },
    onWhisperNew: (w) => {
      setGlobalWhisper(w);
      window.setTimeout(() => setGlobalWhisper((curr) => (curr?.id === w.id ? null : curr)), 9000);
    },
    onGlobalBroadcast: (ev) => {
      setGlobalBroadcast(ev);
      window.setTimeout(() => setGlobalBroadcast((curr) => (curr?.id === ev.id ? null : curr)), 8000);
    },
    onGlobalGather: (ev) => {
      setGlobalGather(ev);
      window.setTimeout(() => setGlobalGather((curr) => (curr?.id === ev.id ? null : curr)), 10000);
    },
    onLuckyBagUpdated: (bag: LuckyBagItem, isNew: boolean) => {
      if (isNew) {
        showLiveToast(`🧧 ${bag.senderName} أرسل حقيبة حظ (${formatCoins(bag.totalCoins)} كونز)!`);
      }
      if (voice.activeRoom && (bag.scope === 'world' || bag.roomId === voice.activeRoom.id)) {
        const existing = voice.activeRoom.activeLuckyBags || [];
        const updated =
          bag.claimedCount >= bag.totalCount || bag.remainingCoins === '0'
            ? existing.filter((b) => b.id !== bag.id)
            : existing.some((b) => b.id === bag.id)
            ? existing.map((b) => (b.id === bag.id ? bag : b))
            : [...existing, bag];
        voice.setActiveRoomDirect({ ...voice.activeRoom, activeLuckyBags: updated });
      }
    },
    onRoomSticker: (_roomId, userId, sticker) => {
      setSeatStickers((prev) => ({ ...prev, [userId]: sticker }));
      window.setTimeout(() => {
        setSeatStickers((prev) => {
          if (prev[userId] !== sticker) return prev;
          const next = { ...prev };
          delete next[userId];
          return next;
        });
      }, 3800);
    },
    onLoanRequested: (loan) => {
      if (profileRef.current?.isAdmin) {
        setLoanRefreshTick((n) => n + 1);
        showLiveToast(`💰 طلب سلفة جديد: ${loan.displayName} (ID: ${loan.tafranId}) يطلب ${formatCoins(loan.amount)}!`);
      }
    },
    onLoanResolved: (loan) => {
      void refreshWalletRef.current();
      if (loan.status === 'approved') {
        showLiveToast(`✅ تمت الموافقة على سلفتك بمبلغ ${formatCoins(loan.amount)} كونز!`);
      } else if (loan.status === 'rejected') {
        showLiveToast(`❌ تم رفض طلب السلفة (${formatCoins(loan.amount)} كونز).`);
      }
    },
    onUserAvatarUpdated: (ev) => {
      const nextUrl = ev.avatarUrl || '/default-avatar.svg';
      setProfile((p) => {
        if (!p || p.uid !== ev.userId) return p;
        return {
          ...p,
          avatarUrl: nextUrl,
          ...(ev.displayName && ev.displayName.length >= 2 ? { displayName: ev.displayName } : {}),
        };
      });
      setMoments((prev) =>
        prev.map((m) => {
          const isAuthor = m.authorUid === ev.userId;
          const updatedComments = Array.isArray(m.comments)
            ? m.comments.map((cm) =>
                cm.authorUid === ev.userId
                  ? {
                      ...cm,
                      authorAvatar: nextUrl,
                      ...(ev.displayName && ev.displayName.length >= 2 ? { authorName: ev.displayName } : {}),
                    }
                  : cm,
              )
            : m.comments;
          if (!isAuthor && updatedComments === m.comments) return m;
          return {
            ...m,
            ...(isAuthor
              ? {
                  authorAvatar: nextUrl,
                  ...(ev.displayName && ev.displayName.length >= 2 ? { authorName: ev.displayName } : {}),
                }
              : {}),
            comments: updatedComments,
          };
        }),
      );
    },
    onVideoEvent: (payload) => {
      const t = String(payload.type || '');
      if (t === 'video:invite') {
        setIncomingVideoSignal(payload);
        setActiveVideoCall({
          callId: String(payload.callId || `vc_${Date.now()}`),
          direction: 'incoming',
          status: 'ringing',
          peerUid: String(payload.fromUid || ''),
          peerTafranId: String(payload.fromTafranId || ''),
          peerName: String(payload.fromName || 'عضو طفران'),
          peerAvatar: typeof payload.fromAvatar === 'string' ? payload.fromAvatar : undefined,
        });
        return;
      }
      if (t === 'video:error') {
        showLiveToast(String(payload.message || 'العضو غير متصل حالياً لاستقبال مكالمة فيديو.'));
        setActiveVideoCall(null);
        return;
      }
      setIncomingVideoSignal(payload);
    },
    onVideoGiftEvent: (payload) => {
      const g = payload.gift as { nameAr?: string; emoji?: string; accentHex?: string; videoUrl?: string; imageUrl?: string; priceCoins?: number } | undefined;
      if (!g) return;
      setActiveVideoGift({
        id: String(payload.id || `vg_${Date.now()}`),
        giftName: String(g.nameAr || 'هدية فيديو'),
        emoji: g.emoji,
        accentHex: g.accentHex,
        videoUrl: g.videoUrl,
        imageUrl: g.imageUrl,
        senderName: String(payload.senderName || 'عضو طفران'),
        recipientName: typeof payload.recipientName === 'string' ? payload.recipientName : undefined,
        count: Number(payload.count || 1),
        priceCoins: Number(g.priceCoins || 0),
      });
    },
  });
  const refreshWalletRef = React.useRef<() => Promise<void>>(async () => {});

  const startVideoCall = useCallback(
    (target: { uid: string; tafranId: string; displayName: string; avatarUrl?: string }) => {
      if (!profileRef.current) {
        showLiveToast(lang === 'ar' ? 'سجّل دخولك أولاً لإجراء مكالمة فيديو.' : 'Please sign in first.');
        return;
      }
      const callId = `vc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setIncomingVideoSignal(null);
      setActiveVideoCall({
        callId,
        direction: 'outgoing',
        status: 'ringing',
        peerUid: target.uid,
        peerTafranId: target.tafranId,
        peerName: target.displayName,
        peerAvatar: target.avatarUrl,
      });
      voice.sendVideoSignal({
        type: 'video:invite',
        callId,
        targetUid: target.uid,
        targetTafranId: target.tafranId,
      });
    },
    [lang, showLiveToast, voice],
  );

  const sendVideoGiftById = useCallback(
    async (giftId: string) => {
      if (!videoGiftTarget || videoGiftSending) return;
      setVideoGiftSending(true);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (auth.currentUser) {
          headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
        }
        const res = await fetch('/api/economy/gift', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            giftId,
            targetId: videoGiftTarget.tafranId || videoGiftTarget.uid,
            recipientUid: videoGiftTarget.uid,
            recipientName: videoGiftTarget.displayName,
            count: 1,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showLiveToast(data.error || (lang === 'ar' ? 'تعذر إرسال هدية الفيديو.' : 'Failed to send video gift.'));
          return;
        }
        if (data.wallet) setWallet(data.wallet);
        showLiveToast(lang === 'ar' ? `تم إرسال هدية الفيديو إلى ${videoGiftTarget.displayName}!` : `Video gift sent to ${videoGiftTarget.displayName}!`);
        setVideoGiftTarget(null);
      } catch {
        showLiveToast(lang === 'ar' ? 'تعذر إرسال هدية الفيديو.' : 'Network error.');
      } finally {
        setVideoGiftSending(false);
      }
    },
    [lang, showLiveToast, videoGiftSending, videoGiftTarget],
  );

  // Keep refs in sync for popstate / Android hardware Back button handling
  useEffect(() => {
    showDrawerRef.current = showDrawer;
  }, [showDrawer]);
  useEffect(() => {
    showExitConfirmRef.current = showExitConfirm;
  }, [showExitConfirm]);
  useEffect(() => {
    activeRoomIdRef.current = voice.activeRoom?.id || null;
  }, [voice.activeRoom?.id]);

  // Seed one root history entry so hardware Back button stays inside app & triggers exit prompt at root
  useEffect(() => {
    try {
      window.history.replaceState({ tafranRoot: true }, '');
      window.history.pushState({ tafranNav: true, depth: 0 }, '');
    } catch {
      // ignore sandbox history errors
    }
  }, []);

  // Automatically push previous screen onto navigation stack on every screen change
  useEffect(() => {
    const prev = prevNavRef.current;
    if (prev.activeTab === activeTab && prev.subView === subView) return;
    if (isGoingBackRef.current) {
      isGoingBackRef.current = false;
      prevNavRef.current = { activeTab, subView };
      return;
    }
    const skipPrev = prev.subView === 'room-detail' && !activeRoomIdRef.current;
    if (!skipPrev) {
      const nextStack = [...navHistoryRef.current, prev];
      if (nextStack.length > 40) nextStack.shift();
      navHistoryRef.current = nextStack;
      try {
        window.history.pushState({ tafranNav: true, depth: nextStack.length }, '');
      } catch {
        // ignore
      }
    }
    prevNavRef.current = { activeTab, subView };
  }, [activeTab, subView]);

  const goBack = useCallback(() => {
    sfx.tap();
    if (showExitConfirmRef.current) {
      setShowExitConfirm(false);
      return;
    }
    if (showDrawerRef.current) {
      setShowDrawer(false);
      return;
    }
    const stack = navHistoryRef.current;
    while (stack.length > 0) {
      const target = stack.pop()!;
      if (target.subView === 'room-detail' && !activeRoomIdRef.current) continue;
      if (target.activeTab === prevNavRef.current.activeTab && target.subView === prevNavRef.current.subView) continue;
      isGoingBackRef.current = true;
      setActiveTab(target.activeTab);
      setSubView(target.subView);
      return;
    }
    // At root screen: return to main home tab if on another tab, otherwise show exit confirmation modal
    if (prevNavRef.current.subView !== null) {
      isGoingBackRef.current = true;
      setSubView(null);
      return;
    }
    if (prevNavRef.current.activeTab !== 'maflasit') {
      isGoingBackRef.current = true;
      setActiveTab('home');
      return;
    }
    setShowExitConfirm(true);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      try {
        window.history.pushState({ tafranNav: true, depth: navHistoryRef.current.length }, '');
      } catch {
        // ignore
      }
      if (showExitConfirmRef.current) {
        setShowExitConfirm(false);
        return;
      }
      if (showDrawerRef.current) {
        setShowDrawer(false);
        return;
      }
      if (prevNavRef.current.subView === 'room-detail' && activeRoomIdRef.current) {
        setIsRoomMinimized(true);
      }
      goBack();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [goBack]);

  // Sync HTML dir/lang with active language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('tafran_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Network status listener
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Load public economy overview & live VIP 1-10 tiers on mount
  const fetchEconomyOverview = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (auth.currentUser) {
        try {
          headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
        } catch {
          // proceed unauthenticated (returns aggregates only)
        }
      }
      const resp = await fetch('/api/economy/overview', { headers });
      if (resp.ok) setEconomy((await resp.json()) as EconomyOverview);
    } catch {
      // ignore
    }
  }, []);

  const fetchVipConfig = useCallback(async () => {
    try {
      const resp = await fetch('/api/config/vip');
      if (resp.ok) {
        const d = (await resp.json()) as { tiers?: VipTierConfig[] };
        if (Array.isArray(d.tiers) && d.tiers.length > 0) setVipTiers(d.tiers);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchMoments = useCallback(async () => {
    try {
      const resp = await fetch('/api/moments');
      if (resp.ok) {
        const d = (await resp.json()) as { moments?: MomentPost[] };
        if (Array.isArray(d.moments)) setMoments(d.moments);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchDiscover = useCallback(async () => {
    try {
      const resp = await fetch('/api/discover');
      if (resp.ok) {
        const d = (await resp.json()) as { items?: DiscoverCard[] };
        if (Array.isArray(d.items)) setDiscoverItems(d.items);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchEconomyOverview();
    fetchVipConfig();
    fetchMoments();
    fetchDiscover();
  }, [fetchEconomyOverview, fetchVipConfig, fetchMoments, fetchDiscover]);

  // Helper for authenticated backend calls (includes active phone slot header when using account 2 or 3)
  const authedFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const user = auth.currentUser;
      if (!user) throw new Error(lang === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.');
      const idToken = await user.getIdToken();
      const slot = activeAccountSlotRef.current;
      return fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          ...(slot > 1 ? { 'X-Tafran-Account-Slot': String(slot) } : {}),
          ...(init?.headers || {}),
        },
      });
    },
    [lang],
  );

  // Raw binary media upload (images/GIFs/WebP up to 8MB — videos disallowed to keep app light)
  const handleUploadMedia = useCallback(
    async (file: File): Promise<{ url?: string; error?: string }> => {
      const user = auth.currentUser;
      if (!user) return { error: lang === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.' };
      if (file.type.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)$/i.test(file.name || '')) {
        return {
          error: lang === 'ar'
            ? 'تم تعطيل مقاطع الفيديو للحفاظ على خفة التطبيق؛ استخدم صورة أو GIF/WebP.'
            : 'Video files are disabled to keep the app lightweight; please upload an image or GIF/WebP.',
        };
      }
      if (file.size > 8 * 1024 * 1024) {
        return {
          error: lang === 'ar'
            ? 'حجم الصورة يتجاوز الحد المسموح (8 ميجابايت).'
            : 'Image exceeds maximum size of 8 MB.',
        };
      }
      try {
        const idToken = await user.getIdToken();
        const slot = activeAccountSlotRef.current;
        const resp = await fetch('/api/admin/upload-media', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            ...(slot > 1 ? { 'X-Tafran-Account-Slot': String(slot) } : {}),
            'Content-Type': file.type || (file.name.toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/webp'),
            'X-File-Name': encodeURIComponent(file.name || 'image.webp'),
          },
          body: file,
        });
        const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!resp.ok || !data.url) {
          return { error: data.error || (lang === 'ar' ? 'فشل رفع الصورة.' : 'Upload failed.') };
        }
        return { url: data.url };
      } catch (err) {
        return { error: err instanceof Error ? err.message : (lang === 'ar' ? 'تعذر الاتصال بالخادم.' : 'Network error.') };
      }
    },
    [lang],
  );

  // Auto-reload stale mobile tabs & PWAs when server deploys/restarts with a new build version
  const appVersionRef = useRef<string>('');
  const versionReloadedRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    const forceRefreshToVersion = async (ver: string) => {
      if (versionReloadedRef.current) return;
      try {
        if (window.sessionStorage.getItem('tafran_reloaded_ver') === ver) {
          window.localStorage.setItem('tafran_last_build_version', ver);
          appVersionRef.current = ver;
          return;
        }
        window.sessionStorage.setItem('tafran_reloaded_ver', ver);
        window.localStorage.setItem('tafran_last_build_version', ver);
      } catch {
        // ignore storage errors
      }
      versionReloadedRef.current = true;
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            regs.map(async (reg) => {
              await reg.update().catch(() => {});
              if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
            }),
          );
        } catch {
          // ignore SW update errors
        }
      }
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        } catch {
          // ignore cache delete errors
        }
      }
      window.location.reload();
    };

    const checkAppVersion = async () => {
      try {
        const resp = await fetch('/api/app-version', { cache: 'no-store' });
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as { version?: string };
        const ver = typeof data.version === 'string' ? data.version.trim() : '';
        if (!ver) return;

        let storedVer = '';
        try {
          storedVer = window.localStorage.getItem('tafran_last_build_version') || '';
        } catch {
          storedVer = '';
        }

        if (!appVersionRef.current) {
          appVersionRef.current = ver;
          if (storedVer && storedVer !== ver) {
            await forceRefreshToVersion(ver);
            return;
          }
          try {
            window.localStorage.setItem('tafran_last_build_version', ver);
          } catch {
            // ignore
          }
          return;
        }

        if (appVersionRef.current !== ver) {
          await forceRefreshToVersion(ver);
        }
      } catch {
        // ignore transient offline error
      }
    };
    void checkAppVersion();
    const onVis = () => {
      if (document.visibilityState === 'visible') void checkAppVersion();
    };
    document.addEventListener('visibilitychange', onVis);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void checkAppVersion();
    }, 45000);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(interval);
    };
  }, []);

  const processingEventsRef = useRef<Set<string>>(new Set());

  const mirrorWalletToCloud = useCallback(
    (w: WalletSummary, vipExtra?: { vipLevel?: number; frameId?: string; entranceId?: string; expiresAt?: string; avatarUrl?: string }) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !w || activeAccountSlotRef.current > 1) return;
      const p = profileRef.current;
      // Guard against Firestore rules non-admin 14-digit cap rejections
      if (!p?.isAdmin) {
        const vals = [w.balance, w.earningsBalance, w.totalSent, w.totalReceived];
        if (vals.some((v) => String(v || '0').replace(/[^0-9]/g, '').length > 14)) return;
      }
      void saveCloudWallet(
        uid,
        {
          tafranId: w.tafranId || p?.tafranId || 'TF10001',
          displayName: p?.displayName || 'مستخدم طفران',
          balance: w.balance,
          earningsBalance: w.earningsBalance,
          totalSent: w.totalSent,
          totalReceived: w.totalReceived,
          lastDailyClaim: w.lastDailyClaim || undefined,
        },
        {
          vipLevel: vipExtra?.vipLevel ?? p?.vipLevel,
          vipExpiresAt: vipExtra?.expiresAt ?? p?.vipExpiresAt,
          frameId: vipExtra?.frameId ?? p?.frameId,
          entranceId: vipExtra?.entranceId ?? p?.entranceId,
          avatarUrl: vipExtra?.avatarUrl ?? p?.avatarUrl,
        },
      );
    },
    [],
  );
  mirrorWalletRef.current = mirrorWalletToCloud;

  const syncAdminConfigToCloud = useCallback(
    async (keys: Array<'gifts' | 'settings' | 'discover' | 'vipTiers' | 'superAdmins'>) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !profileRef.current?.isAdmin) return;
      try {
        const resp = await authedFetch('/api/admin/config-snapshot');
        if (!resp.ok) return;
        const snap = (await resp.json()) as {
          gifts?: unknown;
          settings?: unknown;
          discover?: unknown;
          vipTiers?: unknown;
          superAdmins?: unknown;
        };
        for (const k of keys) {
          if (snap[k] !== undefined) {
            void saveAppConfig(k, snap[k], uid);
          }
        }
      } catch {
        // non-fatal cloud mirror
      }
    },
    [authedFetch],
  );

  const applyWalletFlagsToProfile = useCallback((w: WalletSummary) => {
    const wExtra = w as WalletSummary & {
      isOwner?: boolean;
      isSuperAdmin?: boolean;
      superAdminBalance?: string;
      superAdminPerms?: SuperAdminPermissions;
    };
    setProfile((p) =>
      p
        ? {
            ...p,
            ...(w.tafranId ? { tafranId: w.tafranId } : {}),
            ...(typeof w.level === 'number' ? { level: w.level } : {}),
            ...(typeof w.xp === 'number' ? { xp: w.xp } : {}),
            ...(Array.isArray(w.badges) ? { badges: w.badges } : {}),
            ...(typeof w.isBanned === 'boolean' ? { isBanned: w.isBanned } : {}),
            ...(typeof wExtra.isOwner === 'boolean' ? { isOwner: wExtra.isOwner } : {}),
            ...(typeof wExtra.isSuperAdmin === 'boolean' ? { isSuperAdmin: wExtra.isSuperAdmin } : {}),
            ...(typeof wExtra.superAdminBalance === 'string' ? { superAdminBalance: wExtra.superAdminBalance } : {}),
            ...(wExtra.superAdminPerms ? { superAdminPerms: wExtra.superAdminPerms } : {}),
          }
        : p,
    );
  }, []);

  // Sync wallet after Firebase sign-in (hydrates from central Firestore userWallets FIRST so any device/link sees identical state!)
  const initWallet = useCallback(async (tafranId?: string) => {
    try {
      const resp = await authedFetch('/api/economy/cloud-hydrate', {
        method: 'POST',
        body: JSON.stringify({ tafranId }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          wallet: WalletSummary;
          vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string } | null;
          shouldPushToCloud?: boolean;
        };
        if (data.wallet) {
          walletHydratedRef.current = true;
          setWallet(data.wallet);
          applyWalletFlagsToProfile(data.wallet);
        }
        if (data.vipOverride) {
          const ov = data.vipOverride;
          setProfile((p) =>
            p ? { ...p, vipLevel: ov.vipLevel, frameId: ov.frameId, entranceId: ov.entranceId, vipExpiresAt: ov.expiresAt } : p,
          );
        }
        if (data.shouldPushToCloud && data.wallet) {
          mirrorWalletToCloud(data.wallet, data.vipOverride || undefined);
        }
        fetchEconomyOverview();
        return;
      }
    } catch {
      // fall through to standard init
    }
    try {
      const resp = await authedFetch('/api/economy/wallet/init', {
        method: 'POST',
        body: JSON.stringify({ tafranId }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          wallet: WalletSummary;
          vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string } | null;
          claimedPending?: string;
        };
        if (data.wallet) {
          setWallet(data.wallet);
          applyWalletFlagsToProfile(data.wallet);
          // Never blindly overwrite Firestore userWallets with a fresh fallback WELCOME_GRANT wallet!
          const uid = auth.currentUser?.uid;
          if (uid && activeAccountSlotRef.current <= 1) {
            try {
              const cloud = await loadCloudWallet(uid);
              if (!cloud) {
                walletHydratedRef.current = true;
                mirrorWalletToCloud(data.wallet, data.vipOverride || undefined);
              } else {
                const localProg =
                  BigInt(data.wallet.totalSent || '0') +
                  BigInt(data.wallet.totalReceived || '0') +
                  BigInt(data.wallet.earningsBalance || '0');
                const cloudProg =
                  BigInt(cloud.totalSent || '0') +
                  BigInt(cloud.totalReceived || '0') +
                  BigInt(cloud.earningsBalance || '0');
                if (localProg > cloudProg) {
                  walletHydratedRef.current = true;
                  mirrorWalletToCloud(data.wallet, data.vipOverride || undefined);
                } else {
                  // Preserve Firestore balances in UI if cloud has equal/richer history than fallback RAM
                  setWallet({
                    ...data.wallet,
                    balance: cloud.balance,
                    earningsBalance: cloud.earningsBalance,
                    totalSent: cloud.totalSent,
                    totalReceived: cloud.totalReceived,
                    lastDailyClaim: cloud.lastDailyClaim ?? data.wallet.lastDailyClaim,
                  });
                }
              }
            } catch {
              // Keep walletHydratedRef false so auto-mirror cannot clobber Firestore during transient outages
            }
          }
        }
        if (data.vipOverride) {
          const ov = data.vipOverride;
          setProfile((p) =>
            p ? { ...p, vipLevel: ov.vipLevel, frameId: ov.frameId, entranceId: ov.entranceId, vipExpiresAt: ov.expiresAt } : p,
          );
        }
        if (data.claimedPending && BigInt(data.claimedPending) > 0n) {
          showLiveToast(
            lang === 'ar'
              ? `تم إضافة +${formatCoins(data.claimedPending)} كونز من تحويلات معلّقة إلى رصيدك تلقائياً!`
              : `Auto-credited +${formatCoins(data.claimedPending)} COINS from pending transfers!`,
          );
        }
        fetchEconomyOverview();
      }
    } catch {
      // ignore transient error
    }
  }, [applyWalletFlagsToProfile, authedFetch, fetchEconomyOverview, lang, mirrorWalletToCloud, showLiveToast]);

  const fetchPhoneAccounts = useCallback(async () => {
    if (!auth.currentUser) {
      setPhoneAccounts([]);
      return [] as PhoneAccountSlot[];
    }
    try {
      const resp = await authedFetch('/api/accounts');
      if (!resp.ok) return [] as PhoneAccountSlot[];
      const d = (await resp.json()) as { accounts?: PhoneAccountSlot[] };
      const list = Array.isArray(d.accounts) ? d.accounts : [];
      setPhoneAccounts(list);
      return list;
    } catch {
      return [] as PhoneAccountSlot[];
    }
  }, [authedFetch]);

  const handleSwitchAccountSlot = useCallback(
    async (slot: 1 | 2 | 3) => {
      if (!auth.currentUser) return;
      voice.leaveRoom();
      setIsRoomMinimized(false);
      activeAccountSlotRef.current = slot;
      setActiveAccountSlot(slot);
      try {
        localStorage.setItem('tafran_account_slot', String(slot));
      } catch {
        // ignore
      }

      if (slot === 1) {
        const user = auth.currentUser;
        const isAdmin =
          Boolean(user.emailVerified) &&
          (user.email || '').toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();
        try {
          const snap = await getDoc(doc(db, 'profiles', user.uid));
          const d = snap.exists() ? snap.data() : {};
          const rawTid = String(d.tafranId || '').trim();
          const tid = /^[0-9]{1,12}$/.test(rawTid) ? rawTid : (isAdmin ? '100001' : generateTafranId(user.uid));
          setProfile({
            uid: user.uid,
            tafranId: tid,
            displayName: String(d.displayName || 'مستخدم طفران'),
            avatarUrl: String(d.avatarUrl || '/default-avatar.svg'),
            coverUrl: String(d.coverUrl || ''),
            frameId: String(d.frameId || 'royal-purple'),
            entranceId: String(d.entranceId || 'none'),
            country: String(d.country || 'اليمن'),
            gender: (d.gender as UserProfile['gender']) || 'hidden',
            bio: String(d.bio || ''),
            statusText: String(d.statusText || ''),
            level: Number(d.level || 1),
            vipLevel: Number(d.vipLevel || 0),
            agencyId: String(d.agencyId || ''),
            isOnline: true,
            showLastSeen: Boolean(d.showLastSeen ?? true),
            followersCount: Number(d.followersCount || 0),
            followingCount: Number(d.followingCount || 0),
            winsCount: Number(d.winsCount || 0),
            giftsSent: Number(d.giftsSent || 0),
            giftsReceived: Number(d.giftsReceived || 0),
            followedRoomIds: Array.isArray(d.followedRoomIds) ? d.followedRoomIds.map(String).slice(0, 50) : [],
            recentRoomIds: Array.isArray(d.recentRoomIds) ? d.recentRoomIds.map(String).slice(0, 50) : [],
            joinedRoomIds: Array.isArray(d.joinedRoomIds) ? d.joinedRoomIds.map(String).slice(0, 50) : [],
            isBanned: Boolean(d.isBanned),
            email: user.email || '',
            isAdmin,
          });
          await initWallet(tid);
        } catch {
          await initWallet();
        }
      } else {
        try {
          const list = await fetchPhoneAccounts();
          const target = list.find((a) => a.slot === slot);
          if (!target) {
            await handleSwitchAccountSlot(1);
            return;
          }
          const resp = await authedFetch('/api/economy/wallet/init', {
            method: 'POST',
            headers: { 'X-Tafran-Account-Slot': String(slot) },
            body: JSON.stringify({}),
          });
          const data = resp.ok ? ((await resp.json()) as { wallet?: WalletSummary; vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string } | null }) : {};
          if (data.wallet) setWallet(data.wallet);
          setProfile((prev) => ({
            uid: target.uid,
            tafranId: data.wallet?.tafranId || target.tafranId,
            displayName: target.displayName || `حساب طفران ${slot}`,
            avatarUrl: target.avatarUrl || '',
            coverUrl: '',
            frameId: data.vipOverride?.frameId || 'royal-purple',
            entranceId: data.vipOverride?.entranceId || 'none',
            country: prev?.country || 'اليمن',
            gender: 'hidden',
            bio: '',
            statusText: '',
            level: data.wallet?.level ?? target.level ?? 1,
            xp: data.wallet?.xp ?? target.xp ?? 0,
            badges: data.wallet?.badges || ['عضو طفران'],
            vipLevel: data.vipOverride?.vipLevel || 0,
            agencyId: '',
            isOnline: true,
            showLastSeen: true,
            followersCount: 0,
            followingCount: 0,
            winsCount: 0,
            giftsSent: 0,
            giftsReceived: 0,
            isBanned: Boolean(data.wallet?.isBanned ?? target.isBanned),
            email: auth.currentUser?.email || '',
            isAdmin: false,
          }));
        } catch {
          // ignore
        }
      }
      await fetchPhoneAccounts();
      showLiveToast(lang === 'ar' ? `تم التبديل إلى الحساب رقم ${slot}` : `Switched to account #${slot}`);
    },
    [authedFetch, fetchPhoneAccounts, initWallet, lang, showLiveToast, voice],
  );

  const handleCreateAccountSlot = useCallback(
    async (displayName: string): Promise<{ ok?: boolean; error?: string }> => {
      try {
        const resp = await authedFetch('/api/accounts/create', {
          method: 'POST',
          body: JSON.stringify({ displayName }),
        });
        const d = (await resp.json()) as { ok?: boolean; createdSlot?: 2 | 3; error?: string };
        if (!resp.ok || !d.ok) return { error: d.error || (lang === 'ar' ? 'تعذر إنشاء الحساب.' : 'Failed to create account.') };
        await fetchPhoneAccounts();
        showLiveToast(lang === 'ar' ? `تم إنشاء الحساب #${d.createdSlot} بنجاح!` : `Account #${d.createdSlot} created!`);
        return { ok: true };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Error' };
      }
    },
    [authedFetch, fetchPhoneAccounts, lang, showLiveToast],
  );

  const handleDeleteAccountSlot = useCallback(
    async (slot: 2 | 3): Promise<{ ok?: boolean; error?: string }> => {
      try {
        const resp = await authedFetch(`/api/accounts/${slot}`, { method: 'DELETE' });
        const d = (await resp.json()) as { ok?: boolean; error?: string };
        if (!resp.ok || !d.ok) return { error: d.error || (lang === 'ar' ? 'تعذر حذف الحساب.' : 'Failed to delete account.') };
        if (activeAccountSlotRef.current === slot) {
          await handleSwitchAccountSlot(1);
        } else {
          await fetchPhoneAccounts();
        }
        return { ok: true };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Error' };
      }
    },
    [authedFetch, fetchPhoneAccounts, handleSwitchAccountSlot, lang],
  );

  const handlePurchaseVip = useCallback(
    async (level: number): Promise<{ ok?: boolean; error?: string }> => {
      try {
        const resp = await authedFetch('/api/vip/purchase', {
          method: 'POST',
          body: JSON.stringify({ level }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          wallet?: WalletSummary;
          vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string };
          error?: string;
        };
        if (!resp.ok || !data.ok) return { error: data.error || (lang === 'ar' ? 'تعذر تفعيل VIP.' : 'Activation failed.') };
        if (data.wallet) {
          setWallet(data.wallet);
          mirrorWalletToCloud(data.wallet, data.vipOverride || undefined);
        }
        if (data.vipOverride) {
          const ov = data.vipOverride;
          setProfile((p) =>
            p ? { ...p, vipLevel: ov.vipLevel, frameId: ov.frameId, entranceId: ov.entranceId, vipExpiresAt: ov.expiresAt } : p,
          );
        }
        void fetchEconomyOverview();
        return { ok: true };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Error' };
      }
    },
    [authedFetch, fetchEconomyOverview, lang, mirrorWalletToCloud],
  );

  const handleClaimVipDaily = useCallback(async (): Promise<{ ok?: boolean; reward?: string; error?: string }> => {
    try {
      const resp = await authedFetch('/api/vip/daily-claim', { method: 'POST' });
      const data = (await resp.json()) as { ok?: boolean; reward?: string; wallet?: WalletSummary; error?: string };
      if (!resp.ok || !data.ok) return { error: data.error || (lang === 'ar' ? 'تعذر الاستلام.' : 'Claim failed.') };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true, reward: data.reward };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  }, [authedFetch, lang, mirrorWalletToCloud]);

  const refreshWallet = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const resp = await authedFetch('/api/economy/cloud-hydrate', {
        method: 'POST',
        body: JSON.stringify({ tafranId: profileRef.current?.tafranId }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          wallet?: WalletSummary;
          vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string } | null;
          shouldPushToCloud?: boolean;
        };
        if (data.wallet) {
          const nextWallet = data.wallet;
          walletHydratedRef.current = true;
          setWallet(nextWallet);
          if (data.shouldPushToCloud) {
            mirrorWalletToCloud(nextWallet, data.vipOverride || undefined);
          }
          applyWalletFlagsToProfile(nextWallet);
        }
        if (data.vipOverride) {
          const ov = data.vipOverride;
          setProfile((p) =>
            p ? { ...p, vipLevel: ov.vipLevel, frameId: ov.frameId, entranceId: ov.entranceId, vipExpiresAt: ov.expiresAt } : p,
          );
        }
      }
    } catch {
      // ignore transient error
    }
  }, [applyWalletFlagsToProfile, authedFetch, mirrorWalletToCloud]);
  refreshWalletRef.current = refreshWallet;

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user) {
        walletHydratedRef.current = false;
        setProfile(null);
        setWallet(null);
        setPhoneAccounts([]);
        setAuthReady(true);
        return;
      }

      const isAdmin =
        Boolean(user.emailVerified) &&
        (user.email || '').toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();

      const profRef = doc(db, 'profiles', user.uid);
      try {
        // Always check Firestore SERVER first on login so switching devices NEVER creates a duplicate/blank account!
        let snap;
        try {
          snap = await getDocFromServer(profRef);
        } catch (serverErr) {
          // Retry once via cache/default getDoc before deciding profile doesn't exist
          console.warn('getDocFromServer retry via getDoc:', serverErr);
          snap = await getDoc(profRef);
        }
        if (snap.exists()) {
          const d = snap.data();
          const storedId = String(d.tafranId || '').trim();
          const desiredTafranId = /^[0-9]{1,12}$/.test(storedId)
            ? storedId
            : (isAdmin ? '100001' : generateTafranId(user.uid));
          if (storedId !== desiredTafranId) {
            updateDoc(profRef, { tafranId: desiredTafranId, updatedAt: serverTimestamp() }).catch(() => {});
          }
          setProfile({
            uid: user.uid,
            tafranId: desiredTafranId,
            displayName: String(d.displayName || 'مستخدم جديد'),
            avatarUrl: String(d.avatarUrl || '/default-avatar.svg'),
            coverUrl: String(d.coverUrl || ''),
            frameId: String(d.frameId || 'royal-purple'),
            entranceId: String(d.entranceId || 'none'),
            country: String(d.country || 'اليمن'),
            gender: (d.gender as UserProfile['gender']) || 'hidden',
            bio: String(d.bio || ''),
            statusText: String(d.statusText || ''),
            level: Number(d.level || 1),
            vipLevel: Number(d.vipLevel || 0),
            agencyId: String(d.agencyId || ''),
            isOnline: true,
            showLastSeen: Boolean(d.showLastSeen ?? true),
            followersCount: Number(d.followersCount || 0),
            followingCount: Number(d.followingCount || 0),
            winsCount: Number(d.winsCount || 0),
            giftsSent: Number(d.giftsSent || 0),
            giftsReceived: Number(d.giftsReceived || 0),
            followedRoomIds: Array.isArray(d.followedRoomIds) ? d.followedRoomIds.map(String).slice(0, 50) : [],
            recentRoomIds: Array.isArray(d.recentRoomIds) ? d.recentRoomIds.map(String).slice(0, 50) : [],
            joinedRoomIds: Array.isArray(d.joinedRoomIds) ? d.joinedRoomIds.map(String).slice(0, 50) : [],
            isBanned: Boolean(d.isBanned),
            email: user.email || '',
            isAdmin,
          });
          if (!String(d.displayName || '').trim() || String(d.displayName) === 'مستخدم جديد') {
            setNameSetupDraft('');
            setShowNameSetupModal(true);
          }
        } else {
          // Confirm doc genuinely does not exist on server before creating a new profile
          const confirmSnap = await getDocFromServer(profRef).catch(() => null);
          if (confirmSnap && confirmSnap.exists()) {
            const d = confirmSnap.data();
            setProfile({
              uid: user.uid,
              tafranId: /^[0-9]{1,12}$/.test(String(d.tafranId || '').trim())
                ? String(d.tafranId).trim()
                : (isAdmin ? '100001' : generateTafranId(user.uid)),
              displayName: String(d.displayName || 'مستخدم جديد'),
              avatarUrl: String(d.avatarUrl || '/default-avatar.svg'),
              coverUrl: String(d.coverUrl || ''),
              frameId: String(d.frameId || 'royal-purple'),
              entranceId: String(d.entranceId || 'none'),
              country: String(d.country || 'اليمن'),
              gender: (d.gender as UserProfile['gender']) || 'hidden',
              bio: String(d.bio || ''),
              statusText: String(d.statusText || ''),
              level: Number(d.level || 1),
              vipLevel: Number(d.vipLevel || 0),
              agencyId: String(d.agencyId || ''),
              isOnline: true,
              showLastSeen: Boolean(d.showLastSeen ?? true),
              followersCount: Number(d.followersCount || 0),
              followingCount: Number(d.followingCount || 0),
              winsCount: Number(d.winsCount || 0),
              giftsSent: Number(d.giftsSent || 0),
              giftsReceived: Number(d.giftsReceived || 0),
              followedRoomIds: Array.isArray(d.followedRoomIds) ? d.followedRoomIds.map(String).slice(0, 50) : [],
              recentRoomIds: Array.isArray(d.recentRoomIds) ? d.recentRoomIds.map(String).slice(0, 50) : [],
              joinedRoomIds: Array.isArray(d.joinedRoomIds) ? d.joinedRoomIds.map(String).slice(0, 50) : [],
              isBanned: Boolean(d.isBanned),
              email: user.email || '',
              isAdmin,
            });
          } else {
            // Google Sign-In Privacy: NEVER copy Google displayName! Force user to pick a new Tafran Chat name.
            const newProfile: UserProfile = {
              uid: user.uid,
              tafranId: isAdmin ? '100001' : generateTafranId(user.uid),
              displayName: 'مستخدم جديد',
              avatarUrl: '/default-avatar.svg',
              coverUrl: '',
              frameId: 'royal-purple',
              entranceId: 'none',
              country: 'اليمن',
              gender: 'hidden',
              bio: '',
              statusText: '',
              level: 1,
              vipLevel: 0,
              agencyId: '',
              isOnline: true,
              showLastSeen: true,
              followersCount: 0,
              followingCount: 0,
              winsCount: 0,
              giftsSent: 0,
              giftsReceived: 0,
              isBanned: false,
              email: user.email || '',
              isAdmin,
            };
            await setDoc(profRef, {
              uid: newProfile.uid,
              tafranId: newProfile.tafranId,
              displayName: newProfile.displayName,
              avatarUrl: newProfile.avatarUrl,
              coverUrl: '',
              frameId: newProfile.frameId,
              entranceId: newProfile.entranceId,
              country: newProfile.country,
              gender: newProfile.gender,
              bio: '',
              statusText: '',
              level: 1,
              vipLevel: 0,
              agencyId: '',
              isOnline: true,
              showLastSeen: true,
              followersCount: 0,
              followingCount: 0,
              winsCount: 0,
              giftsSent: 0,
              giftsReceived: 0,
              isBanned: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'userPrivate', user.uid), {
              uid: user.uid,
              email: user.email || '',
              phone: '',
              birthDate: '',
              privacyShowGender: false,
              privacyAllowDMs: true,
              updatedAt: serverTimestamp(),
            });
            setProfile(newProfile);
            setNameSetupDraft('');
            setShowNameSetupModal(true);
          }
        }
      } catch (err) {
        console.error('Profile hydration error:', err);
        // Do NOT overwrite an existing cloud profile on transient read failure — keep prior state if present.
        setProfile((prev) =>
          prev && prev.uid === user.uid
            ? prev
            : {
                uid: user.uid,
                tafranId: isAdmin ? '100001' : generateTafranId(user.uid),
                displayName: 'مستخدم جديد',
                avatarUrl: '/default-avatar.svg',
                coverUrl: '',
                frameId: 'royal-purple',
                entranceId: 'none',
                country: 'اليمن',
                gender: 'hidden',
                bio: '',
                statusText: '',
                level: 1,
                vipLevel: 0,
                agencyId: '',
                isOnline: true,
                showLastSeen: true,
                followersCount: 0,
                followingCount: 0,
                winsCount: 0,
                giftsSent: 0,
                giftsReceived: 0,
                email: user.email || '',
                isAdmin,
              },
        );
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Init server wallet & phone account slots once Firebase user & profile tafranId are ready
  useEffect(() => {
    if (authReady && fbUser && profile?.tafranId) {
      initWallet(profile.tafranId);
      void fetchPhoneAccounts().then((list) => {
        const slot = activeAccountSlotRef.current;
        if (slot > 1) {
          const target = list.find((a) => a.slot === slot);
          if (!target) {
            activeAccountSlotRef.current = 1;
            setActiveAccountSlot(1);
            try {
              localStorage.setItem('tafran_account_slot', '1');
            } catch {
              // ignore
            }
            return;
          }
          setProfile((p) =>
            p && p.uid !== target.uid
              ? {
                  ...p,
                  uid: target.uid,
                  tafranId: target.tafranId,
                  displayName: target.displayName || p.displayName,
                  avatarUrl: target.avatarUrl || '',
                  level: target.level ?? 1,
                  xp: target.xp ?? 0,
                  isBanned: Boolean(target.isBanned),
                  isAdmin: false,
                }
              : p,
          );
        }
      });
    }
  }, [authReady, fbUser, profile?.tafranId, initWallet, fetchPhoneAccounts]);

  // Keep balance 100% live when returning to the app on mobile or opening the wallet view
  useEffect(() => {
    if (!authReady || !fbUser) return;
    const onFocus = () => {
      void refreshWallet();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refreshWallet();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authReady, fbUser, refreshWallet]);

  useEffect(() => {
    if (subView === 'wallet' && authReady && fbUser) {
      void refreshWallet();
    }
  }, [subView, authReady, fbUser, refreshWallet]);

  // Central Cloud Sync Listeners (Global AppConfig, CloudRooms, and Cross-Device CloudEvents Inbox!)
  useEffect(() => {
    if (!authReady || !fbUser) return;
    let cancelled = false;

    // 1) Hydrate server container from Firestore appConfig/* once authenticated
    void authedFetch('/api/config/cloud-hydrate', { method: 'POST' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || cancelled) return;
        if (Array.isArray(d.discoverItems) && d.discoverItems.length > 0) {
          setDiscoverItems(d.discoverItems as DiscoverCard[]);
        }
        if (d.settings && typeof d.settings === 'object') {
          const s = d.settings as Record<string, unknown>;
          if (typeof s.homeBannerUrl === 'string') setHomeBannerUrl(s.homeBannerUrl);
          if (typeof s.welcomeSplashUrl === 'string') setWelcomeSplashUrl(s.welcomeSplashUrl);
          if (typeof s.welcomeSplashEnabled === 'boolean') setWelcomeSplashEnabled(s.welcomeSplashEnabled);
          if (typeof s.welcomeSplashDurationSec === 'number') setWelcomeSplashDurationSec(s.welcomeSplashDurationSec);
        }
      })
      .catch(() => {});

    // 2) If admin, ensure central appConfig exists on Firestore right away
    const isAdminUser =
      Boolean(fbUser.emailVerified) &&
      (fbUser.email || '').toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();
    if (isAdminUser) {
      void authedFetch('/api/admin/config-snapshot')
        .then((r) => (r.ok ? r.json() : null))
        .then((snap) => {
          if (!snap || cancelled) return;
          if (snap.settings) void saveAppConfig('settings', snap.settings, fbUser.uid);
          if (snap.gifts) void saveAppConfig('gifts', snap.gifts, fbUser.uid);
          if (snap.discover) void saveAppConfig('discover', snap.discover, fbUser.uid);
          if (snap.vipTiers) void saveAppConfig('vipTiers', snap.vipTiers, fbUser.uid);
          if (snap.superAdmins) void saveAppConfig('superAdmins', snap.superAdmins, fbUser.uid);
        })
        .catch(() => {});
    }

    // 3) Live global config subscriptions — updates appear instantaneously across ALL devices & links!
    const unsubCfgSettings = subscribeAppConfig<Record<string, unknown>>('settings', (s) => {
      if (typeof s.homeBannerUrl === 'string') setHomeBannerUrl(s.homeBannerUrl);
      if (typeof s.welcomeSplashUrl === 'string') setWelcomeSplashUrl(s.welcomeSplashUrl);
      if (typeof s.welcomeSplashEnabled === 'boolean') setWelcomeSplashEnabled(s.welcomeSplashEnabled);
      if (typeof s.welcomeSplashDurationSec === 'number') setWelcomeSplashDurationSec(s.welcomeSplashDurationSec);
    });
    const unsubCfgGifts = subscribeAppConfig('gifts', () => {
      void authedFetch('/api/config/cloud-hydrate', { method: 'POST' })
        .then(() => fetchLiveGifts())
        .catch(() => {});
    });
    const unsubCfgDiscover = subscribeAppConfig<DiscoverCard[]>('discover', (items) => {
      if (Array.isArray(items)) setDiscoverItems(items);
    });
    const unsubCfgVip = subscribeAppConfig<VipTierConfig[]>('vipTiers', (tiers) => {
      if (Array.isArray(tiers) && tiers.length > 0) setVipTiers(tiers);
    });
    const applySuperAdminMatch = (list: SuperAdminRecord[]) => {
      const myUid = fbUser.uid;
      const myId = (profileRef.current?.tafranId || '').trim().toUpperCase();
      const matched = list.find(
        (sa) => sa.uid === myUid || (myId && String(sa.tafranId || '').trim().toUpperCase() === myId),
      );
      if (!matched) return;
      const isActive = !matched.suspended;
      setProfile((p) => {
        if (!p) return p;
        return {
          ...p,
          isSuperAdmin: isActive,
          superAdminBalance: matched.adminBalance,
          superAdminPerms: matched.permissions,
        };
      });
    };
    const unsubCfgSuperAdmins = subscribeAppConfig<{ superAdmins?: SuperAdminRecord[] }>('superAdmins', (payload) => {
      const list = Array.isArray(payload?.superAdmins) ? payload.superAdmins : [];
      superAdminsListRef.current = list;
      const myUid = fbUser.uid;
      const myId = (profileRef.current?.tafranId || '').trim().toUpperCase();
      const matched = list.find(
        (sa) => sa.uid === myUid || (myId && String(sa.tafranId || '').trim().toUpperCase() === myId),
      );
      const isActive = Boolean(matched && !matched.suspended);
      setProfile((p) => {
        if (!p) return p;
        return {
          ...p,
          isSuperAdmin: isActive || Boolean(p.isSuperAdmin && !matched),
          superAdminBalance: matched?.adminBalance ?? p.superAdminBalance,
          superAdminPerms: matched?.permissions ?? p.superAdminPerms,
        };
      });
      if (isActive) applySuperAdminMatch(list);
      void authedFetch('/api/config/cloud-hydrate', { method: 'POST' }).catch(() => {});
    });

    // 4) Central cloudRooms sync — rooms created on any link appear & are joinable everywhere!
    const unsubRooms = subscribeCloudRooms((cloudRooms) => {
      if (cloudRooms.length === 0) return;
      void authedFetch('/api/rooms/cloud-hydrate', {
        method: 'POST',
        body: JSON.stringify({ rooms: cloudRooms }),
      }).catch(() => {});
    });

    // 5) Cross-device cloudEvents inbox (gift support, transfers, admin recharges, VIP grants!)
    const unsubEvents = subscribePendingCloudEvents(fbUser.uid, async (events) => {
      const freshIds = events
        .map((e) => e.id)
        .filter((id) => !processingEventsRef.current.has(id));
      if (freshIds.length === 0) return;
      for (const id of freshIds) processingEventsRef.current.add(id);
      try {
        const resp = await authedFetch('/api/economy/apply-cloud-events', {
          method: 'POST',
          body: JSON.stringify({ eventIds: freshIds }),
        });
        if (!resp.ok) {
          for (const id of freshIds) processingEventsRef.current.delete(id);
          return;
        }
        const data = (await resp.json()) as {
          appliedIds?: string[];
          totalSupportAdded?: string;
          totalCoinsAdded?: string;
          wallet?: WalletSummary;
          vipOverride?: { vipLevel: number; frameId: string; entranceId: string; expiresAt?: string } | null;
        };
        const applied = Array.isArray(data.appliedIds) ? data.appliedIds : [];
        for (const id of applied) {
          void markCloudEventClaimed(id);
        }
        if (data.wallet) {
          setWallet(data.wallet);
          mirrorWalletToCloud(data.wallet, data.vipOverride || undefined);
        }
        if (data.vipOverride) {
          const ov = data.vipOverride;
          setProfile((p) =>
            p ? { ...p, vipLevel: ov.vipLevel, frameId: ov.frameId, entranceId: ov.entranceId, vipExpiresAt: ov.expiresAt } : p,
          );
        }
        if (data.totalSupportAdded && BigInt(data.totalSupportAdded) > 0n) {
          showLiveToast(
            lang === 'ar'
              ? `🎁 استلمت دعم +${formatCoins(data.totalSupportAdded)}! يمكنك استبداله إلى كونز من محفظتك.`
              : `🎁 Received +${formatCoins(data.totalSupportAdded)} support!`,
          );
        } else if (data.totalCoinsAdded && BigInt(data.totalCoinsAdded) > 0n) {
          showLiveToast(
            lang === 'ar'
              ? `💰 تم إضافة +${formatCoins(data.totalCoinsAdded)} كونز إلى رصيدك!`
              : `💰 Credited +${formatCoins(data.totalCoinsAdded)} COINS!`,
          );
        }
      } catch {
        for (const id of freshIds) processingEventsRef.current.delete(id);
      }
    });

    return () => {
      cancelled = true;
      unsubCfgSettings();
      unsubCfgGifts();
      unsubCfgDiscover();
      unsubCfgVip();
      unsubCfgSuperAdmins();
      unsubRooms();
      unsubEvents();
    };
  }, [authReady, fbUser, authedFetch, mirrorWalletToCloud, lang, showLiveToast]);

  // Safe debounced wallet auto-mirror so every balance update (games, rewards, transfers, gifts) survives container restarts
  useEffect(() => {
    if (!authReady || !fbUser || !wallet || !walletHydratedRef.current) return;
    if (activeAccountSlotRef.current > 1) return;
    const timer = window.setTimeout(() => {
      if (!walletHydratedRef.current) return;
      mirrorWalletToCloud(wallet);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    authReady,
    fbUser,
    wallet?.balance,
    wallet?.earningsBalance,
    wallet?.totalSent,
    wallet?.totalReceived,
    wallet?.tafranId,
    wallet?.lastDailyClaim,
    mirrorWalletToCloud,
  ]);

  // Keep user's owned room mirrored to Firestore cloudRooms so it exists across ALL URLs/devices!
  useEffect(() => {
    if (!authReady || !fbUser || !voice.activeRoom) return;
    const r = voice.activeRoom;
    if (r.ownerId !== fbUser.uid && !profileRef.current?.isAdmin) return;
    void saveCloudRoom({
      ownerUid: r.ownerId,
      roomId: r.id,
      ownerName: r.ownerName || profileRef.current?.displayName || 'طفران',
      title: r.title,
      description: r.description,
      category: r.category,
      theme: r.theme,
      customImageUrl: r.customImageUrl,
      seatCount: r.seatCount,
      isPrivate: r.isPrivate,
      isGolden: r.isGolden,
      pinnedNotice: r.pinnedNotice,
      autoWelcomeMessage: r.autoWelcomeMessage,
      trophyTotal: r.trophyTotal,
      rocketProgress: r.rocketProgress,
    });
  }, [
    authReady,
    fbUser,
    voice.activeRoom?.id,
    voice.activeRoom?.ownerId,
    voice.activeRoom?.title,
    voice.activeRoom?.theme,
    voice.activeRoom?.category,
    voice.activeRoom?.seatCount,
    voice.activeRoom?.isPrivate,
    voice.activeRoom?.trophyTotal,
    voice.activeRoom?.rocketProgress,
  ]);

  // Firestore listeners (only after authReady && fbUser!)
  useEffect(() => {
    if (!authReady || !fbUser) {
      setAnnouncements([]);
      setAgencies([]);
      setHostApps([]);
      setCompetitions([]);
      setNotifications([]);
      return;
    }

    const isAdmin =
      Boolean(fbUser.emailVerified) &&
      (fbUser.email || '').toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();

    const unsubAnn = onSnapshot(
      query(collection(db, 'announcements'), limit(10)),
      (snap) => {
        setAnnouncements(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              title: String(v.title || ''),
              body: String(v.body || ''),
              createdBy: String(v.createdBy || ''),
              createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
            };
          }),
        );
      },
      () => {},
    );

    const agQuery = isAdmin
      ? query(collection(db, 'agencies'), limit(40))
      : query(collection(db, 'agencies'), where('status', '==', 'approved'), limit(40));

    const unsubAg = onSnapshot(
      agQuery,
      (snap) => {
        setAgencies(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId || ''),
              ownerName: String(v.ownerName || ''),
              name: String(v.name || ''),
              code: String(v.code || ''),
              description: String(v.description || ''),
              monthlyTarget: Number(v.monthlyTarget || 0),
              points: Number(v.points || 0),
              membersCount: Number(v.membersCount || 1),
              hostsCount: Number(v.hostsCount || 0),
              status: (v.status as AgencyRecord['status']) || 'pending',
              createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
            };
          }),
        );
      },
      () => {},
    );

    const hostQuery = isAdmin
      ? query(collection(db, 'hostApplications'), limit(40))
      : query(collection(db, 'hostApplications'), where('userId', '==', fbUser.uid), limit(20));

    const unsubHost = onSnapshot(
      hostQuery,
      (snap) => {
        setHostApps(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId || ''),
              displayName: String(v.displayName || ''),
              agencyId: String(v.agencyId || ''),
              note: String(v.note || ''),
              status: (v.status as HostApplication['status']) || 'pending',
              createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
            };
          }),
        );
      },
      () => {},
    );

    const unsubComp = onSnapshot(
      query(collection(db, 'competitions'), limit(20)),
      (snap) => {
        setCompetitions(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              title: String(v.title || ''),
              description: String(v.description || ''),
              cadence: (v.cadence as CompetitionRecord['cadence']) || 'weekly',
              prizeCoins: Number(v.prizeCoins || 0),
              maxParticipants: Number(v.maxParticipants || 100),
              status: (v.status as CompetitionRecord['status']) || 'active',
              createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
            };
          }),
        );
      },
      () => {},
    );

    const unsubNotif = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', fbUser.uid), limit(30)),
      (snap) => {
        setNotifications(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId || ''),
              title: String(v.title || ''),
              body: String(v.body || ''),
              kind: (v.kind as NotificationRecord['kind']) || 'system',
              read: Boolean(v.read),
              createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : '',
            };
          }),
        );
      },
      () => {},
    );

    return () => {
      unsubAnn();
      unsubAg();
      unsubHost();
      unsubComp();
      unsubNotif();
    };
  }, [authReady, fbUser]);

  // Switch automatically into activeRoom stage ONLY when joining a new room
  // & persist recentRoomIds + joinedRoomIds centrally to Firestore
  useEffect(() => {
    const activeId = voice.activeRoom?.id || null;
    if (activeId && activeId !== lastJoinedRoomIdRef.current) {
      lastJoinedRoomIdRef.current = activeId;
      setIsRoomMinimized(false);
      setSubView('room-detail');

      if (profile?.uid && activeAccountSlotRef.current === 1) {
        setProfile((prev) => {
          if (!prev) return prev;
          const nextRecent = [activeId, ...(prev.recentRoomIds || []).filter((id) => id !== activeId)].slice(0, 30);
          const nextJoined = [activeId, ...(prev.joinedRoomIds || []).filter((id) => id !== activeId)].slice(0, 50);
          updateDoc(doc(db, 'profiles', prev.uid), {
            recentRoomIds: nextRecent,
            joinedRoomIds: nextJoined,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          return { ...prev, recentRoomIds: nextRecent, joinedRoomIds: nextJoined };
        });
      }
    } else if (!activeId) {
      lastJoinedRoomIdRef.current = null;
      setIsRoomMinimized(false);
    }
  }, [voice.activeRoom?.id]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      sfx.tap();
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          lang === 'ar'
            ? 'المتصفح منع نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة أو افتح الرابط مباشرة في Chrome أو Safari.'
            : 'Popup blocked by browser. Allow popups or open the link directly in Chrome/Safari.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          lang === 'ar'
            ? `النطاق (${host}) غير مصرح به في Firebase Auth. أضفه من إعدادات المصادقة في Firebase.`
            : `Domain (${host}) is not authorized in Firebase Auth settings.`,
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          lang === 'ar'
            ? 'تعذر الاتصال بخدمة Google، تأكد من الإنترنت وحاول مرة أخرى.'
            : 'Network error during Google sign-in. Check your connection and retry.',
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          lang === 'ar'
            ? 'تم إغلاق نافذة تسجيل الدخول قبل الإتمام. اضغط للمحاولة مرة أخرى.'
            : 'Sign-in window closed before completion. Please try again.',
        );
      } else {
        setAuthError(lang === 'ar' ? 'لم يكتمل تسجيل الدخول. حاول مرة أخرى.' : 'Sign-in cancelled or failed.');
      }
      console.error(err);
    }
  };

  const handleSignOut = async () => {
    voice.leaveRoom();
    await signOut(auth);
    setSubView(null);
    setActiveTab('home');
  };

  const handleSendGift = async (gift: GiftItem, recipientUid: string, recipientName: string, isGroupGift: boolean, count = 1) => {
    const resp = await authedFetch('/api/economy/gift', {
      method: 'POST',
      body: JSON.stringify({
        giftId: gift.id,
        roomId: voice.activeRoom?.id || '',
        recipientUid,
        recipientName,
        isGroupGift,
        count: Math.max(1, Math.min(520, Math.floor(count || 1))),
      }),
    });
    const data = (await resp.json()) as {
      wallet: WalletSummary;
      transaction?: { id?: string; amount?: string };
      beneficiaries?: Array<{ uid: string; tafranId: string; displayName: string; amount: string }>;
      error?: string;
    };
    if (!resp.ok) throw new Error(data.error || 'Gift failed');
    setWallet(data.wallet);
    mirrorWalletToCloud(data.wallet);
    fetchEconomyOverview();

    // Persist cross-device gift support events + ledger in Firestore for primary slot
    const senderUid = activeAccountSlotRef.current === 1 ? (auth.currentUser?.uid || '') : '';
    const senderName = profileRef.current?.displayName || 'مستخدم طفران';
    if (senderUid && Array.isArray(data.beneficiaries) && data.beneficiaries.length > 0) {
      for (const b of data.beneficiaries) {
        if (!b.uid || b.uid === senderUid) continue;
        void createCloudEvent({
          kind: 'gift_support',
          fromUid: senderUid,
          fromName: senderName,
          toUid: b.uid,
          toTafranId: b.tafranId,
          amount: b.amount,
          roomId: voice.activeRoom?.id || '',
          giftId: gift.id,
          giftName: gift.nameAr,
          note: `دعم هدية ${gift.nameAr}${count > 1 ? ` ×${count}` : ''} من ${senderName}`,
        });
      }
    }
    if (senderUid && data.transaction?.amount) {
      void recordCloudGiftLedger({
        id: data.transaction.id,
        kind: 'gift',
        fromUid: senderUid,
        fromName: senderName,
        toUid: recipientUid,
        toName: recipientName,
        amount: data.transaction.amount,
        roomId: voice.activeRoom?.id || '',
        giftId: gift.id,
        note: `إرسال ${gift.nameAr}${count > 1 ? ` ×${count}` : ''}`,
      });
    }
  };

  // Re-evaluate Super Admin match whenever user's Tafran ID hydrates after initial snapshot
  useEffect(() => {
    const myUid = auth.currentUser?.uid || profile?.uid || '';
    const myId = String(profile?.tafranId || wallet?.tafranId || '').trim().toUpperCase();
    const list = superAdminsListRef.current;
    if (!myUid && !myId) return;
    const matched = list.find(
      (sa) => (myUid && sa.uid === myUid) || (myId && String(sa.tafranId || '').trim().toUpperCase() === myId),
    );
    const walletSa = Boolean((wallet as (WalletSummary & { isSuperAdmin?: boolean }) | null)?.isSuperAdmin);
    if (matched) {
      const isActive = !matched.suspended;
      setProfile((p) =>
        p && (p.isSuperAdmin !== isActive || p.superAdminBalance !== matched.adminBalance)
          ? { ...p, isSuperAdmin: isActive, superAdminBalance: matched.adminBalance, superAdminPerms: matched.permissions }
          : p,
      );
    } else if (walletSa && profile && !profile.isSuperAdmin) {
      setProfile((p) => (p ? { ...p, isSuperAdmin: true } : p));
    }
  }, [profile?.tafranId, profile?.uid, profile?.isSuperAdmin, wallet]);

  const fetchLiveGifts = useCallback(async () => {
    const LEGACY_DELETED_VIDEO_IDS = new Set(['vid-dragon', 'vid-palace', 'vid-car', 'vid-fireworks']);
    try {
      const r = await fetch('/api/config/gifts');
      if (!r.ok) return;
      const d = await r.json();
      if (Array.isArray(d.gifts)) {
        setLiveGifts(
          d.gifts
            .filter((g: { id: string }) => !LEGACY_DELETED_VIDEO_IDS.has(g.id))
            .map((g: {
              id: string;
              nameAr: string;
              nameEn: string;
              priceCoins: string;
              priceCoinsNum: number;
              fullScreen: boolean;
              iconKey: string;
              accentHex: string;
              rarity: string;
              category: string;
              emoji?: string;
              badgeLabel?: string;
              enabled?: boolean;
              imageUrl?: string;
              videoUrl?: string;
              flagCode?: string;
              videoDurationSec?: number;
              ownerUid?: string;
              designedForId?: string;
              vipLevel?: number;
            }) => ({
              id: g.id,
              nameAr: g.nameAr,
              nameEn: g.nameEn,
              priceCoins: Number(g.priceCoinsNum || g.priceCoins) || 0,
              priceCoinsStr: g.priceCoins,
              fullScreen: Boolean(g.fullScreen && g.videoUrl),
              iconKey: g.iconKey,
              accentHex: g.accentHex,
              rarity: g.rarity as GiftItem['rarity'],
              category: g.category as GiftItem['category'],
              emoji: g.emoji,
              badgeLabel: g.badgeLabel,
              enabled: g.enabled !== false,
              imageUrl: g.imageUrl,
              videoUrl: g.videoUrl,
              flagCode: g.flagCode,
              videoDurationSec: g.videoDurationSec,
              ownerUid: g.ownerUid,
              designedForId: g.designedForId,
              vipLevel: g.vipLevel,
            })),
        );
      }
    } catch {
      // keep fallback catalog
    }
  }, []);

  const fetchMiniGamesState = useCallback(async () => {
    try {
      const r = await fetch('/api/games/mini/state');
      if (!r.ok) return;
      const d = (await r.json()) as MiniGamesServerState;
      setMiniGamesState(d);
    } catch {
      // ignore
    }
  }, []);

  const fetchLeaderboards = useCallback(async () => {
    try {
      const r = await fetch('/api/leaderboards');
      if (!r.ok) return;
      const d = (await r.json()) as ServerLeaderboards;
      setLeaderboards(d);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void fetchLiveGifts();
    void fetchMiniGamesState();
    void fetchLeaderboards();
    fetch('/api/config/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const s = d?.settings;
        if (!s) return;
        if (typeof s.homeBannerUrl === 'string') setHomeBannerUrl(s.homeBannerUrl);
        if (typeof s.welcomeSplashUrl === 'string') setWelcomeSplashUrl(s.welcomeSplashUrl);
        if (typeof s.welcomeSplashEnabled === 'boolean') setWelcomeSplashEnabled(s.welcomeSplashEnabled);
        if (typeof s.welcomeSplashDurationSec === 'number') setWelcomeSplashDurationSec(s.welcomeSplashDurationSec);
      })
      .catch(() => {});
  }, [fetchLiveGifts, fetchMiniGamesState, fetchLeaderboards]);

  const handlePlayMiniGame = async (gameId: string, bet: string, choice?: string) => {
    try {
      const resp = await authedFetch('/api/games/mini/play', {
        method: 'POST',
        body: JSON.stringify({
          gameId,
          bet,
          choice,
          playerName: profile?.displayName || 'لاعب طفران',
          avatarUrl: profile?.avatarUrl || '',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر اللعب.' };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      if (data.state) setMiniGamesState(data.state);
      return { ok: true, result: data.result };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminBalance = async (targetId: string, mode: 'add' | 'deduct' | 'set', amount: string, note: string) => {
    try {
      const resp = await authedFetch('/api/admin/balance', {
        method: 'POST',
        body: JSON.stringify({ targetId, mode, amount, note }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      fetchEconomyOverview();
      return { ok: true, message: `تم تحديث الرصيد إلى ${formatCoins(data.member?.balance || '0')} كونز.` };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminBan = async (targetId: string, banned: boolean) => {
    try {
      const resp = await authedFetch('/api/admin/ban', {
        method: 'POST',
        body: JSON.stringify({ targetId, banned }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminUpdateGame = async (gameId: string, patch: { enabled?: boolean; minBet?: string; maxBet?: string; nameAr?: string }) => {
    try {
      const resp = await authedFetch('/api/admin/games-config', {
        method: 'POST',
        body: JSON.stringify({ gameId, ...patch }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      void fetchMiniGamesState();
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminUpdateGift = async (giftId: string, patch: { nameAr?: string; price?: string; enabled?: boolean }) => {
    try {
      const resp = await authedFetch('/api/admin/gifts-config', {
        method: 'POST',
        body: JSON.stringify({ giftId, ...patch }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      void fetchLiveGifts();
      void syncAdminConfigToCloud(['gifts']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminFetchRooms = async () => {
    try {
      const resp = await authedFetch('/api/admin/rooms');
      const data = await resp.json();
      if (!resp.ok) return { rooms: [] };
      return { rooms: Array.isArray(data.rooms) ? data.rooms : [] };
    } catch {
      return { rooms: [] };
    }
  };

  const handleAdminRoomAction = async (roomId: string, action: 'lock' | 'unlock' | 'delete') => {
    try {
      const resp = await authedFetch('/api/admin/room-action', {
        method: 'POST',
        body: JSON.stringify({ roomId, action }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminFetchTransactions = async (q: string, type: string) => {
    try {
      const resp = await authedFetch(`/api/admin/transactions?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`);
      const data = await resp.json();
      if (!resp.ok) return { transactions: [], total: 0 };
      return { transactions: Array.isArray(data.transactions) ? data.transactions : [], total: Number(data.total) || 0 };
    } catch {
      return { transactions: [], total: 0 };
    }
  };

  const handleAdminSaveSettings = async (patch: {
    noticeBanner?: string;
    welcomeMessage?: string;
    minRechargeAmount?: string;
    welcomeSplashUrl?: string;
    welcomeSplashEnabled?: boolean;
    welcomeSplashDurationSec?: number;
    homeBannerUrl?: string;
  }) => {
    try {
      const resp = await authedFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      const s = data.settings;
      if (s) {
        if (typeof s.homeBannerUrl === 'string') setHomeBannerUrl(s.homeBannerUrl);
        if (typeof s.welcomeSplashUrl === 'string') setWelcomeSplashUrl(s.welcomeSplashUrl);
        if (typeof s.welcomeSplashEnabled === 'boolean') setWelcomeSplashEnabled(s.welcomeSplashEnabled);
        if (typeof s.welcomeSplashDurationSec === 'number') setWelcomeSplashDurationSec(s.welcomeSplashDurationSec);
      }
      void syncAdminConfigToCloud(['settings']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleUploadAvatar = useCallback(async (file: File): Promise<{ ok?: boolean; error?: string; avatarUrl?: string }> => {
    const user = auth.currentUser;
    if (!user) return { error: lang === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.' };
    if (file.type.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)$/i.test(file.name || '')) {
      return {
        error: lang === 'ar'
          ? 'مقاطع الفيديو غير مدعومة كصورة شخصية. يرجى اختيار صورة ثابتة أو متحركة (GIF / WebP).'
          : 'Videos are not supported for profile avatars.',
      };
    }
    if (file.size > 7 * 1024 * 1024) {
      return {
        error: lang === 'ar'
          ? 'حجم الصورة كبير جداً. الحد الأقصى هو 7 ميجابايت.'
          : 'Avatar must be smaller than 7 MB.',
      };
    }
    try {
      const idToken = await user.getIdToken();
      const slot = activeAccountSlotRef.current;
      const resp = await fetch('/api/profile/upload-avatar', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          ...(slot > 1 ? { 'X-Tafran-Account-Slot': String(slot) } : {}),
          'Content-Type': file.type || (file.name.toLowerCase().endsWith('.gif') ? 'image/gif' : file.name.toLowerCase().endsWith('.webp') ? 'image/webp' : 'application/octet-stream'),
          'X-File-Name': encodeURIComponent(file.name || 'avatar.jpg'),
        },
        body: file,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.avatarUrl) {
        return { error: data.error || (lang === 'ar' ? 'تعذر رفع الصورة. حاول مرة أخرى.' : 'Avatar upload failed.') };
      }
      setProfile((p) => (p ? { ...p, avatarUrl: String(data.avatarUrl) } : p));
      void fetchPhoneAccounts();
      return { ok: true, avatarUrl: String(data.avatarUrl) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : (lang === 'ar' ? 'خطأ في الاتصال بالخادم.' : 'Network error.') };
    }
  }, [fetchPhoneAccounts, lang]);

  const handleSyncIdentity = useCallback(async (patch: { displayName?: string; avatarUrl?: string }): Promise<{ ok?: boolean; error?: string; avatarUrl?: string; displayName?: string }> => {
    try {
      const resp = await authedFetch('/api/profile/update', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر حفظ البيانات.' };
      const resolvedAvatar = typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined;
      const resolvedName = typeof data.displayName === 'string' && data.displayName ? data.displayName : undefined;
      setProfile((p) =>
        p
          ? {
              ...p,
              ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
              ...(resolvedName ? { displayName: resolvedName } : {}),
            }
          : p,
      );
      if (activeAccountSlotRef.current > 1 && (resolvedName || patch.displayName)) {
        await authedFetch('/api/accounts/update', {
          method: 'POST',
          body: JSON.stringify({ slot: activeAccountSlotRef.current, displayName: resolvedName || patch.displayName }),
        }).catch(() => {});
      }
      void fetchPhoneAccounts();
      return { ok: true, avatarUrl: resolvedAvatar, displayName: resolvedName };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  }, [authedFetch, fetchPhoneAccounts]);

  const handleSaveCustomGift = async (gift: {
    nameAr: string;
    priceCoins: string | number;
    imageUrl?: string;
    videoUrl?: string;
    designedForId?: string;
    vipLevel?: number;
    videoDurationDays?: 10 | 20 | 30;
  }) => {
    try {
      const resp = await authedFetch('/api/admin/custom-gifts', {
        method: 'POST',
        body: JSON.stringify({
          nameAr: gift.nameAr,
          nameEn: gift.nameAr,
          price: String(gift.priceCoins),
          imageUrl: gift.imageUrl || '',
          videoUrl: gift.videoUrl || '',
          designedForId: gift.designedForId || '',
          vipLevel: gift.vipLevel || 1,
          videoDurationDays: gift.videoDurationDays || 10,
          category: 'vip',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر إضافة الهدية.' };
      void fetchLiveGifts();
      void syncAdminConfigToCloud(['gifts']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleDeleteCustomGift = async (giftId: string) => {
    try {
      const resp = await authedFetch(`/api/admin/custom-gifts/${encodeURIComponent(giftId)}`, {
        method: 'DELETE',
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر حذف الهدية.' };
      void fetchLiveGifts();
      void syncAdminConfigToCloud(['gifts']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSaveDiscoverItem = async (payload: {
    kind: 'agency' | 'activity';
    title: string;
    description: string;
    imageUrl: string;
    roomId: string;
    badge?: string;
  }) => {
    try {
      const resp = await authedFetch('/api/admin/discover', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر الحفظ.' };
      if (Array.isArray(data.items)) setDiscoverItems(data.items as DiscoverCard[]);
      void syncAdminConfigToCloud(['discover']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleDeleteDiscoverItem = async (id: string) => {
    try {
      const resp = await authedFetch(`/api/admin/discover/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر الحذف.' };
      if (Array.isArray(data.items)) setDiscoverItems(data.items as DiscoverCard[]);
      void syncAdminConfigToCloud(['discover']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSaveInitialName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameSetupDraft.trim().slice(0, 40);
    if (clean.length < 2) {
      showLiveToast(lang === 'ar' ? 'أدخل اسماً لا يقل عن حرفين.' : 'Enter at least 2 characters.');
      return;
    }
    setNameSetupSaving(true);
    try {
      await handleSyncIdentity({ displayName: clean });
      if (profile?.uid) {
        await updateDoc(doc(db, 'profiles', profile.uid), {
          displayName: clean,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      setProfile((p) => (p ? { ...p, displayName: clean } : p));
      setShowNameSetupModal(false);
      showLiveToast(lang === 'ar' ? `أهلاً بك يا ${clean} في طفران شات!` : `Welcome, ${clean}!`);
    } finally {
      setNameSetupSaving(false);
    }
  };

  const handleSaveRoomSettings = async (
    roomId: string,
    patch: RoomSettingsPatch,
  ) => {
    try {
      const resp = await authedFetch(`/api/rooms/${encodeURIComponent(roomId)}/settings`, {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر حفظ إعدادات الغرفة.' };
      if (data.room) voice.setActiveRoomDirect(data.room);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSendGlobalBroadcast = async (roomId: string, text: string) => {
    try {
      const resp = await authedFetch('/api/room/broadcast', {
        method: 'POST',
        body: JSON.stringify({ roomId, text }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر إرسال الإذاعة.' };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSendGatherUsers = async (roomId: string) => {
    try {
      const resp = await authedFetch('/api/room/gather', {
        method: 'POST',
        body: JSON.stringify({ roomId }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر إرسال التجميع.' };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSendLuckyBag = async (roomId: string, scope: 'world' | 'room', amount: string, count: number) => {
    try {
      const resp = await authedFetch('/api/room/lucky-bag', {
        method: 'POST',
        body: JSON.stringify({ roomId, scope, amount, count }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر إرسال حقيبة الحظ.' };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleClaimLuckyBag = async (bagId: string) => {
    try {
      const resp = await authedFetch('/api/room/lucky-bag/claim', {
        method: 'POST',
        body: JSON.stringify({ bagId }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر فتح حقيبة الحظ.' };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true, claimed: data.claimed };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleClaimDaily = async () => {
    try {
      const resp = await authedFetch('/api/economy/daily-reward', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      setWallet(data.wallet);
      mirrorWalletToCloud(data.wallet);
      fetchEconomyOverview();
      return { claimed: data.claimed };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleLookupId = async (id: string) => {
    try {
      const resp = await authedFetch(`/api/economy/lookup?id=${encodeURIComponent(id.trim())}`);
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      return {
        found: true,
        uid: String(data.uid),
        tafranId: String(data.tafranId),
        displayName: String(data.displayName),
        isOnline: Boolean(data.isOnline),
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleTransfer = async (toUid: string, toName: string, amount: string, note: string) => {
    try {
      const resp = await authedFetch('/api/economy/transfer', {
        method: 'POST',
        body: JSON.stringify({
          toUid,
          toName,
          amount,
          note,
          idempotencyKey: `tr_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      setWallet(data.wallet);
      mirrorWalletToCloud(data.wallet);
      if (auth.currentUser?.uid && data.recipient?.uid && data.recipient.uid !== auth.currentUser.uid) {
        void createCloudEvent({
          kind: 'coin_transfer',
          fromUid: auth.currentUser.uid,
          fromName: profileRef.current?.displayName || 'مستخدم طفران',
          toUid: String(data.recipient.uid),
          toTafranId: String(data.recipient.tafranId || ''),
          amount: String(amount).replace(/[^0-9]/g, ''),
          note,
        });
      }
      fetchEconomyOverview();
      return {
        recipientName: data.recipient?.displayName ? String(data.recipient.displayName) : undefined,
        recipientId: data.recipient?.tafranId ? String(data.recipient.tafranId) : undefined,
        deliveredLive: Boolean(data.deliveredLive),
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleExchangeSupport = async (amount: string) => {
    try {
      const resp = await authedFetch('/api/economy/exchange', {
        method: 'POST',
        body: JSON.stringify({ amount }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      if (auth.currentUser?.uid) {
        void recordCloudGiftLedger({
          id: data.transaction?.id,
          kind: 'exchange',
          fromUid: auth.currentUser.uid,
          fromName: profileRef.current?.displayName || 'مستخدم طفران',
          toUid: auth.currentUser.uid,
          toName: profileRef.current?.displayName || 'مستخدم طفران',
          amount: String(data.credited || '0'),
          note: `استبدال دعم ${data.exchanged || amount} بنسبة 50%`,
        });
      }
      fetchEconomyOverview();
      return {
        ok: true,
        exchanged: String(data.exchanged || amount),
        credited: String(data.credited || '0'),
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleToggleFollowRoom = async (roomId: string) => {
    if (!profile) {
      void handleSignIn();
      return;
    }
    sfx.tap();
    const current = profile.followedRoomIds || [];
    const exists = current.includes(roomId);
    const next = exists
      ? current.filter((id) => id !== roomId)
      : [roomId, ...current].slice(0, 50);
    setProfile((prev) => (prev ? { ...prev, followedRoomIds: next } : prev));
    if (activeAccountSlotRef.current === 1) {
      try {
        await updateDoc(doc(db, 'profiles', profile.uid), {
          followedRoomIds: next,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore transient network error
      }
    }
  };

  const handleBoostRocket = async (roomId: string) => {
    if (!profile) {
      void handleSignIn();
      return { error: lang === 'ar' ? 'سجّل الدخول أولاً.' : 'Please sign in first.' };
    }
    try {
      const resp = await authedFetch(`/api/rooms/${encodeURIComponent(roomId)}/rocket-launch`, {
        method: 'POST',
        body: JSON.stringify({ boost: 35 }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error || 'تعذر دفع الصاروخ.' };
      return {
        ok: true,
        rocketProgress: Number(data.rocketProgress ?? 0),
        launched: Boolean(data.launched),
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleGreedyCatBet = async (bets: Record<string, number>, playerName: string, roomId?: string) => {
    try {
      const resp = await authedFetch('/api/games/greedy-cat/bet', {
        method: 'POST',
        body: JSON.stringify({
          bets,
          playerName,
          roomId: roomId || voice.activeRoom?.id || '',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleGreedyCatClear = async () => {
    try {
      const resp = await authedFetch('/api/games/greedy-cat/clear', {
        method: 'POST',
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.wallet) {
        setWallet(data.wallet);
        mirrorWalletToCloud(data.wallet);
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleGreedyCatSaveName = async (playerName: string) => {
    try {
      const resp = await authedFetch('/api/games/greedy-cat/name', {
        method: 'POST',
        body: JSON.stringify({ playerName }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminRecharge = async (targetId: string, amount: string | number, note: string) => {
    try {
      const exactAmount = String(amount).replace(/[,\s_]/g, '').trim();
      const resp = await authedFetch('/api/economy/admin/recharge', {
        method: 'POST',
        body: JSON.stringify({ targetId, amount: exactAmount, note }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.overview) setEconomy(data.overview);
      if (auth.currentUser?.uid && data.target?.uid && data.target.uid !== auth.currentUser.uid) {
        void createCloudEvent({
          kind: 'admin_recharge',
          fromUid: auth.currentUser.uid,
          fromName: 'إدارة طفران',
          toUid: String(data.target.uid),
          toTafranId: String(data.target.tafranId || targetId),
          amount: exactAmount,
          note: note || 'شحن إداري مباشر',
        });
      }
      if (profile?.tafranId) void initWallet(profile.tafranId);
      const deliveredId = data.target?.tafranId || targetId;
      return {
        ok: true,
        message: lang === 'ar'
          ? data.deliveredLive
            ? `تم شحن +${formatCoins(exactAmount)} كونز وإضافتها فوراً لرصيد العميل ${deliveredId} (متصل الآن ✓)!`
            : `تم شحن +${formatCoins(exactAmount)} كونز مباشرة إلى رصيد الآيدي ${deliveredId} وستُضاف تلقائياً فور دخوله!`
          : `Recharged +${formatCoins(exactAmount)} COINS to ${deliveredId}!`,
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleSaveVipTier = async (tier: VipTierConfig) => {
    try {
      const resp = await authedFetch('/api/admin/vip-config', {
        method: 'POST',
        body: JSON.stringify(tier),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (Array.isArray(data.tiers)) setVipTiers(data.tiers);
      void syncAdminConfigToCloud(['vipTiers']);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAssignVip = async (
    targetId: string,
    vipLevel: number,
    frameId: string,
    entranceId: string,
    avatarUrl?: string,
    coinsAmount?: string,
  ) => {
    try {
      const resp = await authedFetch('/api/admin/assign-vip', {
        method: 'POST',
        body: JSON.stringify({ targetId, vipLevel, frameId, entranceId, avatarUrl, coinsAmount }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (targetId === profile?.tafranId || targetId === profile?.uid) {
        setProfile((p) => (p ? { ...p, vipLevel, frameId, entranceId, ...(avatarUrl ? { avatarUrl } : {}) } : p));
        if (wallet) mirrorWalletToCloud(wallet, { vipLevel, frameId, entranceId, avatarUrl });
      } else if (auth.currentUser?.uid && data.targetUid) {
        void createCloudEvent({
          kind: 'vip_grant',
          fromUid: auth.currentUser.uid,
          fromName: 'إدارة طفران',
          toUid: String(data.targetUid),
          toTafranId: targetId,
          amount: String(data.creditedCoins || '0'),
          vipLevel,
          frameId,
          entranceId,
          avatarUrl: avatarUrl || undefined,
          note: `ترقية VIP ${vipLevel}`,
        });
      }
      if (data.creditedCoins && data.creditedCoins !== '0') void fetchEconomyOverview();
      return {
        ok: true,
        message: lang === 'ar'
          ? `تم تحديث الآيدي ${targetId} إلى VIP ${vipLevel}${data.creditedCoins && data.creditedCoins !== '0' ? ` وإضافة ${formatCoins(data.creditedCoins)} كونز` : ''} بنجاح!`
          : `Updated ${targetId} to VIP ${vipLevel}!`,
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAdminEconomyAdjust = async (payload: {
    targetUid?: string;
    targetName?: string;
    amount?: number;
    note?: string;
    dailyRewardAmount?: number;
    transferLimit?: number;
  }) => {
    try {
      const resp = await authedFetch('/api/economy/admin/adjust', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.overview) setEconomy(data.overview);
      if (profile?.tafranId) initWallet(profile.tafranId);
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleFetchMembers = useCallback(async () => {
    try {
      const resp = await authedFetch('/api/admin/members');
      const data = await resp.json();
      if (!resp.ok) return { error: data.error, members: [] };
      return {
        members: Array.isArray(data.members)
          ? (data.members as Array<{
              uid: string;
              tafranId: string;
              displayName: string;
              balance: string;
              vipLevel: number;
              isOnline: boolean;
              isPending?: boolean;
            }>)
          : [],
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error', members: [] };
    }
  }, [authedFetch]);

  const handleAdminChangeMemberId = async (targetId: string, newId: string, autoGenerate = false) => {
    try {
      const resp = await authedFetch('/api/admin/change-id', {
        method: 'POST',
        body: JSON.stringify({ targetId, newId, autoGenerate }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      const updatedMember = data.member as { uid: string; tafranId: string; displayName: string; balance: string } | undefined;
      const claimedPending = String(data.claimedPending || '0');
      if (updatedMember?.uid) {
        updateDoc(doc(db, 'profiles', updatedMember.uid), {
          tafranId: updatedMember.tafranId,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        if (updatedMember.uid === profile?.uid) {
          setProfile((p) => (p ? { ...p, tafranId: updatedMember.tafranId } : p));
          void refreshWallet();
        }
      }
      void fetchEconomyOverview();
      const pendingNote = BigInt(claimedPending) > 0n
        ? (lang === 'ar'
            ? ` وتم دمج +${formatCoins(claimedPending)} كونز معلّقة تلقائياً!`
            : ` (+${formatCoins(claimedPending)} pending COINS merged!)`)
        : '';
      return {
        ok: true,
        member: updatedMember,
        message: lang === 'ar'
          ? `تم تغيير آيدي العضو إلى «${updatedMember?.tafranId || newId}» بنجاح!${pendingNote}`
          : `Member ID updated to ${updatedMember?.tafranId || newId}!${pendingNote}`,
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch {
      // ignore
    }
  };

  const handleSendWhisper = async (text: string) => {
    try {
      const resp = await authedFetch('/api/whispers', {
        method: 'POST',
        body: JSON.stringify({
          text,
          authorName: profile?.displayName,
          authorAvatar: profile?.avatarUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.wallet) setWallet(data.wallet);
      if (data.moment) {
        setMoments((prev) => (prev.some((x) => x.id === data.moment.id) ? prev : [data.moment, ...prev]));
      }
      showLiveToast(
        lang === 'ar'
          ? `💌 وصلت همستك إلى جميع الغرف (${data.roomsReached ?? 0})!`
          : `💌 Whisper reached all rooms (${data.roomsReached ?? 0})!`,
      );
      return { ok: true, roomsReached: data.roomsReached };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleCreateMoment = async (payload: { text: string; imageUrl?: string; mood?: string }) => {
    try {
      const resp = await authedFetch('/api/moments', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          authorName: profile?.displayName,
          authorAvatar: profile?.avatarUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.moment) {
        setMoments((prev) => (prev.some((x) => x.id === data.moment.id) ? prev : [data.moment, ...prev]));
      }
      return { ok: true };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleToggleMomentLike = async (momentId: string) => {
    try {
      const resp = await authedFetch(`/api/moments/${encodeURIComponent(momentId)}/like`, { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.moment) setMoments((prev) => prev.map((x) => (x.id === momentId ? data.moment : x)));
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleAddMomentComment = async (momentId: string, text: string) => {
    try {
      const resp = await authedFetch(`/api/moments/${encodeURIComponent(momentId)}/comment`, {
        method: 'POST',
        body: JSON.stringify({
          text,
          authorName: profile?.displayName,
          authorAvatar: profile?.avatarUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      if (data.moment) setMoments((prev) => prev.map((x) => (x.id === momentId ? data.moment : x)));
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const handleDeleteMoment = async (momentId: string) => {
    try {
      const resp = await authedFetch(`/api/moments/${encodeURIComponent(momentId)}`, { method: 'DELETE' });
      const data = await resp.json();
      if (!resp.ok) return { error: data.error };
      setMoments((prev) => prev.filter((x) => x.id !== momentId));
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Error' };
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const bottomNavItems: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    icon: React.ReactNode;
    active: boolean;
    activePillClass: string;
    activeTextClass: string;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      labelAr: 'الرئيسية',
      labelEn: 'Home',
      icon: <Home className="h-[20px] w-[20px]" />,
      active: !subView && (activeTab === 'home' || activeTab === 'maflasit'),
      activePillClass: 'bg-gradient-to-b from-[#FFE68C] via-[#F2C344] to-[#D4971B] text-[#4A0B1C] shadow-[0_6px_16px_rgba(212,151,27,0.42)] border border-[#FFF5CB]',
      activeTextClass: 'text-[#4A0B1C]',
      onClick: () => {
        sfx.tap();
        setSubView(null);
        setActiveTab('home');
      },
    },
    {
      id: 'discover',
      labelAr: 'يكتشف',
      labelEn: 'Discover',
      icon: <Compass className="h-[20px] w-[20px]" />,
      active: !subView && activeTab === 'discover',
      activePillClass: 'bg-gradient-to-b from-[#2DD4BF] via-[#0EA5A4] to-[#0B7F82] text-white shadow-[0_6px_16px_rgba(14,165,164,0.4)] border border-[#A7F3D0]/80',
      activeTextClass: 'text-white',
      onClick: () => {
        sfx.tap();
        setSubView(null);
        setActiveTab('discover');
      },
    },
    {
      id: 'moments',
      labelAr: 'لحظة',
      labelEn: 'Moments',
      icon: <Clock className="h-[20px] w-[20px]" />,
      active: !subView && activeTab === 'moments',
      activePillClass: 'bg-gradient-to-b from-[#B2223F] via-[#7A1429] to-[#520918] text-white shadow-[0_6px_16px_rgba(122,20,41,0.45)] border border-[#FFE28A]/70',
      activeTextClass: 'text-white',
      onClick: () => {
        sfx.tap();
        setSubView(null);
        setActiveTab('moments');
      },
    },
    {
      id: 'messages',
      labelAr: 'الرسائل',
      labelEn: 'Messages',
      icon: <Mail className="h-[20px] w-[20px]" />,
      active: subView === 'messages',
      activePillClass: 'bg-gradient-to-b from-[#C82348] via-[#8B1631] to-[#5A0C1D] text-white shadow-[0_6px_16px_rgba(139,22,49,0.42)] border border-[#FFE28A]/65',
      activeTextClass: 'text-white',
      badge: unreadCount > 0 ? unreadCount : undefined,
      onClick: () => {
        sfx.tap();
        setSubView('messages');
      },
    },
    {
      id: 'profile',
      labelAr: 'أنا',
      labelEn: 'Me',
      icon: <User className="h-[20px] w-[20px]" />,
      active: subView === 'profile',
      activePillClass: 'bg-gradient-to-b from-[#F5C74B] via-[#D49A21] to-[#A66F0E] text-[#4A0B1C] shadow-[0_6px_16px_rgba(212,154,33,0.4)] border border-[#FFF4C4]',
      activeTextClass: 'text-[#4A0B1C]',
      onClick: () => {
        sfx.tap();
        setSubView('profile');
      },
    },
  ];

  const isAr = lang === 'ar';

  return (
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden flex flex-col bg-[#FCF6EE] text-[#35111B]">
      {showSplash && (
        <SplashScreen
          lang={lang}
          welcomeImageUrl={welcomeSplashEnabled ? welcomeSplashUrl : undefined}
          durationSec={welcomeSplashDurationSec}
          onFinish={() => setShowSplash(false)}
        />
      )}

      {/* Global Broadcast Floating Banner (إذاعة عالمية) */}
      {globalBroadcast && (
        <div className="fixed top-20 inset-x-4 z-50 flex justify-center pointer-events-none">
          <div className="max-w-lg w-full rounded-2xl border border-[#FDE68A]/70 bg-gradient-to-l from-[#9A6B16]/95 via-[#C58E22]/95 to-[#B45309]/95 px-4 py-2.5 shadow-2xl flex items-center gap-3 text-white pointer-events-auto">
            <span className="text-xl shrink-0">📢</span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-black text-[#FDE68A] truncate">{globalBroadcast.senderName} · إذاعة عالمية</p>
              <p className="text-xs font-bold truncate">{globalBroadcast.text}</p>
            </div>
            <button onClick={() => setGlobalBroadcast(null)} className="text-xs text-white/80 hover:text-white px-1">✕</button>
          </div>
        </div>
      )}

      {/* Global Gather Users Invite Banner (تجميع المستخدمون) */}
      {globalGather && (
        <div className="fixed top-36 inset-x-4 z-50 flex justify-center pointer-events-none">
          <div className="max-w-md w-full rounded-2xl border border-emerald-400/60 bg-[#120E09]/95 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3 text-white pointer-events-auto">
            <div className="min-w-0">
              <p className="text-[11px] font-black text-emerald-300">👥 {globalGather.senderName} يجمعكم الآن!</p>
              <p className="text-xs font-bold truncate">{globalGather.roomTitle}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  voice.joinRoom(globalGather.roomId);
                  setSubView('room-detail');
                  setGlobalGather(null);
                }}
                className="rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-[#060504]"
              >
                {isAr ? 'دخول' : 'Join'}
              </button>
              <button onClick={() => setGlobalGather(null)} className="text-xs text-slate-300 px-1">✕</button>
            </div>
          </div>
        </div>
      )}

      {/* Global Whisper Floating Banner (همسة لكل الغرف - حركة أفقية سلسة من اليمين إلى اليسار) */}
      {globalWhisper && (
        <div className="fixed top-20 inset-x-3 z-50 flex justify-center pointer-events-none">
          <div className="max-w-lg w-full overflow-hidden rounded-full border border-[#FDE68A]/75 bg-gradient-to-l from-[#7C1D42]/95 via-[#4A1228]/95 to-[#9A6B16]/95 px-3.5 py-2 shadow-[0_0_24px_rgba(212,175,55,0.45)] flex items-center gap-2.5 text-white pointer-events-auto">
            <span className="text-base shrink-0">💌</span>
            <div className="min-w-0 flex-1 overflow-hidden" dir="ltr">
              <div className="animate-whisper-marquee inline-flex items-center gap-2 whitespace-nowrap text-xs font-extrabold" dir={isAr ? 'rtl' : 'ltr'}>
                <span className="text-[#FDE68A]">{globalWhisper.senderName}:</span>
                <span>{globalWhisper.text}</span>
              </div>
            </div>
            <button onClick={() => setGlobalWhisper(null)} className="text-xs text-white/80 hover:text-white px-1 shrink-0">✕</button>
          </div>
        </div>
      )}

      {/* Automatic 1 Billion Daily Login Reward Popup — shows ONLY AFTER passing splash screen */}
      {(() => {
        const todayIso = new Date().toISOString().slice(0, 10);
        const canClaimDaily = Boolean(
          !showSplash &&
          authReady &&
          fbUser &&
          profile &&
          wallet &&
          wallet.lastDailyClaim !== todayIso &&
          dailyPopupDismissedFor !== todayIso,
        );
        if (!canClaimDaily) return null;
        return (
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-4" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="relative w-full max-w-sm rounded-3xl border-2 border-[#D4AF37]/80 bg-white p-6 text-center shadow-[0_24px_64px_rgba(82,13,32,0.32)] space-y-4">
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Close'}
                onClick={() => setDailyPopupDismissedFor(todayIso)}
                className="absolute top-3 end-3 h-8 w-8 rounded-full bg-[#F8F1F3] text-[#6E142C] hover:bg-[#EFE0E5] flex items-center justify-center text-sm"
              >
                ✕
              </button>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E8C56E] bg-gradient-to-br from-[#6E142C] to-[#4A0B1C] text-4xl shadow-lg">
                🎁
              </div>
              <div className="space-y-1.5">
                <p className="text-lg font-black text-[#6E142C]">
                  {isAr ? 'مبروك! 🎉' : 'Congratulations! 🎉'}
                </p>
                <p className="text-sm font-bold text-[#1E1115]">
                  {isAr ? 'استلم مكافأتك اليومية' : 'Claim your daily reward'}
                </p>
                <p className="text-3xl font-black text-gold-gradient font-mono tabular-nums pt-1">
                  1,000,000,000
                </p>
                <p className="text-xs font-extrabold text-[#8A5B09]">
                  {isAr ? 'كونز' : 'COINS'}
                </p>
              </div>
              <button
                type="button"
                disabled={dailyRewardClaiming}
                onClick={async () => {
                  setDailyRewardClaiming(true);
                  const res = await handleClaimDaily();
                  setDailyRewardClaiming(false);
                  if (!res.error) {
                    sfx.bigWin();
                    setDailyPopupDismissedFor(todayIso);
                    showLiveToast(
                      isAr
                        ? '🎉 تم استلام 1,000,000,000 كونز وإضافتها إلى محفظتك بنجاح!'
                        : '🎉 Claimed 1,000,000,000 COINS added to your wallet!',
                    );
                  } else {
                    setDailyPopupDismissedFor(todayIso);
                    showLiveToast(res.error);
                  }
                }}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#4A0B1C] via-[#6E142C] to-[#8B1E3B] text-sm font-black text-white shadow-[0_8px_24px_rgba(110,20,44,0.32)] hover:brightness-110 transition disabled:opacity-60"
              >
                {dailyRewardClaiming
                  ? (isAr ? 'جاري الاستلام...' : 'Claiming...')
                  : (isAr ? 'استلام المكافأة' : 'Claim Reward')}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="shrink-0 bg-amber-600/90 text-white text-xs font-semibold px-4 py-1.5 flex items-center justify-center gap-2">
          <WifiOff className="h-3.5 w-3.5" />
          {isAr ? 'لا يوجد اتصال بالإنترنت — يتم عرض البيانات المؤقتة.' : 'Offline mode — showing cached content.'}
        </div>
      )}

      {/* Royal Ivory-Cream & Gold Top Header (Matches All 6 Palace Mockups) */}
      <header className="shrink-0 z-30 border-b tafran-cream-header shadow-[0_4px_18px_rgba(122,24,48,0.08)]">
        <div dir="ltr" className="mx-auto max-w-7xl px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Top-Left: Gift/Tasks, Messages, Search — crisp white-gold rounded pills */}
          <div className="shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSubView(null);
                setActiveTab('activities');
              }}
              aria-label={isAr ? 'صندوق المهام' : 'Tasks Box'}
              title={isAr ? 'صندوق المهام' : 'Tasks Box'}
              className="h-9 min-w-[36px] rounded-xl border border-[#D4AF37]/55 bg-white px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] font-black text-[#7A1830] shadow-[0_2px_10px_rgba(212,175,55,0.18)] hover:bg-[#FFF6E5] transition"
            >
              <Gift className="h-4 w-4 text-[#C58A1B] shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'المهام' : 'Tasks'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSubView('messages');
              }}
              aria-label={isAr ? 'الرسائل' : 'Messages'}
              className="relative h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#D4AF37]/45 bg-white text-[#7A1830] shadow-[0_2px_10px_rgba(122,24,48,0.07)] hover:bg-[#FFF6E5] transition shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#B2223F] text-[9px] font-black text-white flex items-center justify-center shadow">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setSocialTargetId(null);
                setShowSocialModal(true);
              }}
              aria-label={isAr ? 'بحث' : 'Search'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#D4AF37]/45 bg-white text-[#7A1830] shadow-[0_2px_10px_rgba(122,24,48,0.07)] hover:bg-[#FFF6E5] transition shrink-0"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {/* Center: Desktop Nav OR Mobile Luxury Coins & Diamonds Pill */}
          <div className="flex items-center gap-3 min-w-0">
            <nav className="hidden lg:flex items-center gap-4 text-xs font-bold me-3">
              {bottomNavItems.map((item) => (
                <button
                  key={item.id}
                  onClick={item.onClick}
                  className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                    item.active
                      ? `${item.activePillClass} font-black`
                      : 'text-[#5C2332] hover:text-[#7A1830] hover:bg-[#FFF1D6]'
                  }`}
                >
                  <span>{isAr ? item.labelAr : item.labelEn}</span>
                </button>
              ))}
            </nav>

            {profile ? (
              <button
                type="button"
                onClick={() => setSubView('wallet')}
                className="min-h-[34px] inline-flex items-center gap-2.5 rounded-full border border-[#D4AF37]/65 bg-white px-3.5 text-[11px] font-mono font-black shadow-[0_3px_12px_rgba(212,175,55,0.2)] hover:bg-[#FFF9ED] transition whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-1 text-[#6B1528]">
                  <Coins className="h-3.5 w-3.5 text-[#D49A1D] shrink-0" />
                  <span>{wallet ? formatCompactCoins(wallet.balance) : '0'}</span>
                </span>
                <span className="h-3.5 w-px bg-[#D4AF37]/40" />
                <span className="inline-flex items-center gap-1 text-[#0F766E]">
                  <Gem className="h-3.5 w-3.5 text-[#0EA5A4] shrink-0" />
                  <span>{wallet ? formatCompactCoins(wallet.earningsBalance || '0') : '0'}</span>
                </span>
              </button>
            ) : (
              <button
                onClick={handleSignIn}
                className="min-h-[34px] rounded-full royal-gold-btn px-4 text-xs font-black transition whitespace-nowrap hover:brightness-105"
              >
                {isAr ? 'دخول Google' : 'Sign In'}
              </button>
            )}
          </div>

          {/* Top-Right: Profile Avatar Drawer Trigger with VIP Frame */}
          <div className="shrink-0 flex items-center gap-1.5">
            <PWAInstallButton lang={lang} variant="header" />
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setShowDrawer(true);
              }}
              aria-label={isAr ? 'الحساب والإعدادات' : 'Account & Settings'}
              className="relative h-9 w-9 rounded-full shrink-0 hover:scale-105 transition flex items-center justify-center"
            >
              <MediaAvatar
                src={profile?.avatarUrl || '/default-avatar.svg'}
                alt={profile?.displayName || 'Account'}
                frameId={profile?.frameId}
                vipLevel={profile?.vipLevel}
                className="h-9 w-9 rounded-full object-cover border border-[#D4AF37]/70 bg-[#FFF3E2]"
              />
              <span className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
            </button>
          </div>
        </div>
      </header>

      {authError && (
        <div className="shrink-0 mx-auto max-w-7xl w-full px-4 pt-3">
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800">
            {authError}
          </div>
        </div>
      )}

      {profile?.isBanned && (
        <div className="shrink-0 mx-auto max-w-7xl w-full px-4 pt-3">
          <div className="rounded-xl border border-rose-400 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-900 flex items-center justify-between gap-2">
            <span>
              {isAr
                ? '⚠️ حسابك موقوف مؤقتاً من قِبل الإدارة — تواصل مع مالك طفران شات أو بدّل إلى حساب آخر.'
                : '⚠️ Your account is temporarily suspended by admin — contact Tafran Chat owner or switch accounts.'}
            </span>
          </div>
        </div>
      )}

      {liveToast && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div className="rounded-2xl border border-[#FFE28A] bg-[#5C0D22]/96 backdrop-blur-md px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_30px_rgba(74,11,28,0.38)]">
            {liveToast}
          </div>
        </div>
      )}

      {/* Royal Ivory-Cream Palace Scrollable Viewport */}
      <main
        className={`flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden overscroll-y-contain app-scroll text-[#35111B] ${
          subView === 'room-detail' || subView === 'settings'
            ? 'p-0 sm:px-4 sm:py-3 max-w-none'
            : 'mx-auto max-w-7xl px-3.5 sm:px-6 pt-3 pb-6'
        }`}
      >
        {subView === 'room-detail' && voice.activeRoom ? (
          <LiveRoomStage
            lang={lang}
            room={voice.activeRoom}
            profile={profile}
            wallet={wallet}
            micEnabled={voice.micEnabled}
            voiceEffect={voice.voiceEffect}
            echoLevel={voice.echoLevel}
            micError={voice.micError}
            roomError={voice.roomError}
            activeGiftEvent={voice.activeGiftEvent}
            onDismissGiftEvent={voice.dismissGiftEvent}
            activeEntranceEvent={voice.activeEntranceEvent}
            onLeave={() => {
              setIsRoomMinimized(false);
              voice.leaveRoom();
              goBack();
            }}
            onMinimize={() => {
              setIsRoomMinimized(true);
              goBack();
            }}
            onToggleMic={voice.toggleMic}
            onSetVoiceEffect={voice.setVoiceEffect}
            onSetEchoLevel={voice.setEchoLevel}
            onSendChat={voice.sendChat}
            onUpdateRoomImage={voice.updateRoomImage}
            onSetRoomNowPlaying={voice.setRoomNowPlaying}
            onRequestMic={voice.requestMic}
            onTakeSeat={voice.takeSeat}
            onLeaveSeat={voice.leaveSeat}
            onAcceptMic={voice.acceptMic}
            onRejectMic={voice.rejectMic}
            onToggleSeatLock={voice.toggleSeatLock}
            onMuteUser={voice.muteUser}
            onKickUser={voice.kickUser}
            onAssignMod={voice.assignMod}
            onSendGift={handleSendGift}
            greedyState={voice.greedyState}
            greedyClockOffset={voice.greedyClockOffset}
            greedyLatestResult={voice.greedyLatestResult}
            onPlaceGreedyBet={handleGreedyCatBet}
            onClearGreedyBet={handleGreedyCatClear}
            onSaveGreedyName={handleGreedyCatSaveName}
            onSyncGreedy={voice.syncGreedyState}
            onSignIn={handleSignIn}
            seatStickers={seatStickers}
            onSaveRoomSettings={handleSaveRoomSettings}
            onSendGlobalBroadcast={handleSendGlobalBroadcast}
            onSendGatherUsers={handleSendGatherUsers}
            onSendLuckyBag={handleSendLuckyBag}
            onClaimLuckyBag={handleClaimLuckyBag}
            appPrefs={appPrefs}
            onUpdateAppPrefs={handleUpdateAppPrefs}
            onOpenUserProfile={(uid) => {
              setSocialTargetId(uid);
              setShowSocialModal(true);
            }}
            wsConnected={voice.wsConnected}
            voiceStatus={voice.voiceStatus}
            connectedPeersCount={voice.connectedPeersCount}
            audioBlocked={voice.audioBlocked}
            roomAudioMuted={voice.roomAudioMuted}
            roomVolume={voice.roomVolume}
            localMicLevel={voice.localMicLevel}
            onToggleRoomMute={voice.toggleRoomMute}
            onSetRoomVolume={voice.setRoomVolume}
            onUnlockRoomAudio={voice.unlockRoomAudio}
            onReconnectVoice={voice.reconnectVoice}
            monitorSelf={voice.monitorSelf}
            onToggleMonitorSelf={voice.toggleMonitorSelf}
            rocketLaunchEvent={voice.rocketLaunchEvent}
            onBoostRocket={handleBoostRocket}
            gifts={liveGifts}
            unreadMessagesCount={notifications.filter((n) => !n.read).length}
            onOpenMessages={() => {
              setIsRoomMinimized(true);
              setSubView('messages');
            }}
            onOpenGamesHub={() => {
              setIsRoomMinimized(true);
              setSubView(null);
              setActiveTab('games');
            }}
            miniGamesState={miniGamesState}
            onPlayMiniGame={handlePlayMiniGame}
            onRefreshMiniGames={() => void fetchMiniGamesState()}
            carromMatch={voice.carromMatch}
            onCarromAction={voice.sendCarromAction}
            authedFetch={authedFetch}
            onWalletUpdated={(w) => setWallet(w)}
          />
        ) : subView === 'super-admin' ? (
          <SuperAdminPanel
            idToken={superAdminToken}
            isOwner={Boolean(profile?.isAdmin || profile?.isOwner || profile?.tafranId === '100001')}
            onBack={() => goBack()}
            onSyncSuperAdminsSnapshot={(snap) => {
              if (auth.currentUser?.uid && profileRef.current?.isAdmin) {
                void saveAppConfig('superAdmins', snap, auth.currentUser.uid);
              }
            }}
          />
        ) : subView === 'admin' ? (
          <AdminPanel
            lang={lang}
            profile={profile}
            economy={economy}
            vipTiers={vipTiers}
            onlineCount={voice.onlineCount}
            roomCount={voice.roomSummaries.length}
            agencies={agencies}
            hostApps={hostApps}
            onBack={() => goBack()}
            onAdminEconomyAdjust={handleAdminEconomyAdjust}
            onAdminRecharge={handleAdminRecharge}
            onSaveVipTier={handleSaveVipTier}
            onAssignVip={handleAssignVip}
            onFetchMembers={handleFetchMembers}
            onChangeMemberId={handleAdminChangeMemberId}
            onAdminBalance={handleAdminBalance}
            onAdminBan={handleAdminBan}
            adminGames={miniGamesState?.gameConfigs || []}
            onAdminUpdateGame={handleAdminUpdateGame}
            adminGifts={liveGifts.map((g) => ({
              id: g.id,
              nameAr: g.nameAr,
              priceCoins: (g as { priceCoinsStr?: string }).priceCoinsStr || String(g.priceCoins),
              enabled: g.enabled !== false,
              category: g.category,
              imageUrl: g.imageUrl,
              designedForId: g.designedForId,
              vipLevel: g.vipLevel,
            }))}
            onAdminUpdateGift={handleAdminUpdateGift}
            onSaveCustomGift={handleSaveCustomGift}
            onDeleteCustomGift={handleDeleteCustomGift}
            onAdminFetchRooms={handleAdminFetchRooms}
            onAdminRoomAction={handleAdminRoomAction}
            onAdminFetchTransactions={handleAdminFetchTransactions}
            welcomeSplashUrl={welcomeSplashUrl}
            welcomeSplashEnabled={welcomeSplashEnabled}
            welcomeSplashDurationSec={welcomeSplashDurationSec}
            homeBannerUrl={homeBannerUrl}
            discoverItems={discoverItems}
            roomsList={voice.roomSummaries}
            onSaveDiscoverItem={handleSaveDiscoverItem}
            onDeleteDiscoverItem={handleDeleteDiscoverItem}
            onAdminSaveSettings={handleAdminSaveSettings}
            onUploadMedia={handleUploadMedia}
            authedFetch={authedFetch}
            onRefreshGames={() => void fetchMiniGamesState()}
            loanRefreshTick={loanRefreshTick}
            onLoanResolvedRefresh={() => void fetchEconomyOverview()}
          />
        ) : subView === 'messages' ? (
          <div className="space-y-4">
            <button
              onClick={() => goBack()}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#E5D5DA] bg-[#FBF6F8] px-4 text-xs font-bold text-[#520D20] hover:bg-[#F3E6EB]"
            >
              <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
              {isAr ? 'رجوع' : 'Back'}
            </button>
            <MessagesView
              lang={lang}
              profile={profile}
              wallet={wallet}
              whispers={moments.filter((m) => m.isWhisper || m.mood === 'همسة 300K')}
              roomsCount={voice.roomSummaries.length}
              notifications={notifications}
              authedFetch={authedFetch}
              initialFriendUid={dmFriendUid}
              incomingDm={incomingDm}
              onMarkNotifRead={handleMarkNotifRead}
              onSendWhisper={handleSendWhisper}
              onOpenMoments={() => {
                setSubView(null);
                setActiveTab('moments');
              }}
              onOpenAnonymousChat={() => setSubView('anonymous-chat')}
              onOpenSearchFriends={() => {
                setSocialTargetId(null);
                setShowSocialModal(true);
              }}
              onToast={showLiveToast}
              onSignIn={handleSignIn}
            />
          </div>
        ) : subView === 'aristocracy' ? (
          <AristocracyView lang={lang} profile={profile} onBack={() => goBack()} />
        ) : subView === 'svip' ? (
          <SvipView
            lang={lang}
            profile={profile}
            wallet={wallet}
            vipTiers={vipTiers}
            onBack={() => goBack()}
            onOpenWallet={() => setSubView('wallet')}
            onSignIn={handleSignIn}
            onPurchaseVip={handlePurchaseVip}
            onClaimVipDaily={handleClaimVipDaily}
          />
        ) : subView === 'match' ? (
          <MatchHubView lang={lang} onlineCount={voice.onlineCount} onBack={() => goBack()} onOpenSubView={(v) => setSubView(v)} />
        ) : subView === 'family' ? (
          <FamilyView lang={lang} onBack={() => goBack()} onOpenFirstRecharge={() => setSubView('first-recharge')} />
        ) : subView === 'medals' ? (
          <MedalsView lang={lang} onBack={() => goBack()} />
        ) : subView === 'first-recharge' ? (
          <FirstRechargeView lang={lang} onBack={() => goBack()} onOpenWallet={() => setSubView('wallet')} />
        ) : subView === 'anonymous-chat' ? (
          <AnonymousChatView lang={lang} onBack={() => goBack()} />
        ) : subView === 'settings' ? (
          <AppSettingsView
            lang={lang}
            profile={profile}
            prefs={appPrefs}
            onUpdatePrefs={handleUpdateAppPrefs}
            onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            onOpenProfile={() => setSubView('profile')}
            onBack={() => goBack()}
            onSignOut={handleSignOut}
            onToast={(m) => {
              setLiveToast(m);
              window.setTimeout(() => setLiveToast(null), 2600);
            }}
          />
        ) : subView === 'cp-space' ? (
          <CpSpaceView
            lang={lang}
            profile={profile}
            onBack={() => goBack()}
            onOpenStore={() => setSubView('store')}
          />
        ) : subView === 'profile' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => goBack()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#E5D5DA] bg-[#FBF6F8] px-3.5 text-xs font-bold text-[#520D20] hover:bg-[#F3E6EB]"
              >
                <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
                {isAr ? 'رجوع' : 'Back'}
              </button>
              <button
                onClick={() => setSubView(null)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#6E142C]/25 bg-[#6E142C] px-3.5 text-xs font-bold text-white hover:bg-[#520D20]"
              >
                {isAr ? 'الرئيسية' : 'Home'}
              </button>
            </div>
            <ProfileView
              lang={lang}
              onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              profile={profile}
              wallet={wallet}
              moments={moments}
              allRooms={voice.roomSummaries}
              followedRoomIds={profile?.followedRoomIds || []}
              recentRoomIds={profile?.recentRoomIds || []}
              joinedRoomIds={profile?.joinedRoomIds || []}
              onToggleFollowRoom={(rid) => void handleToggleFollowRoom(rid)}
              onJoinRoom={(rid) => voice.joinRoom(rid)}
              onOpenExchange={handleExchangeSupport}
              onProfileUpdated={(patch) => setProfile((p) => (p ? { ...p, ...patch } : p))}
              onSyncIdentity={handleSyncIdentity}
              onUploadAvatar={handleUploadAvatar}
              onOpenSubView={(v) => setSubView(v)}
              onOpenMoments={() => {
                setSubView(null);
                setActiveTab('moments');
              }}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              phoneAccounts={phoneAccounts}
              activeAccountSlot={activeAccountSlot}
              onSwitchAccountSlot={handleSwitchAccountSlot}
              onCreateAccountSlot={handleCreateAccountSlot}
              onDeleteAccountSlot={handleDeleteAccountSlot}
            />
          </div>
        ) : subView === 'gift-history' ? (
          <GiftHistoryView
            lang={lang}
            authedFetch={authedFetch}
            isSignedIn={Boolean(profile)}
            onSignIn={handleSignIn}
            onBack={() => goBack()}
          />
        ) : subView === 'store' ? (
          <CosmeticsStoreView
            lang={lang}
            profile={profile}
            wallet={wallet}
            onBack={() => goBack()}
            onTransfer={async (targetId, amount, note) => {
              const r = await handleTransfer(targetId, targetId, amount, note);
              return r.error ? { error: String(r.error) } : { ok: true };
            }}
            onSignIn={handleSignIn}
          />
        ) : subView && subView !== 'notifications' && subView !== 'room-detail' ? (
          <EcosystemViews
            view={subView}
            lang={lang}
            profile={profile}
            wallet={wallet}
            economy={economy}
            agencies={agencies}
            hostApps={hostApps}
            competitions={competitions}
            vipTiers={vipTiers}
            liveGifts={liveGifts}
            leaderboards={leaderboards}
            onRefreshLeaderboards={() => void fetchLeaderboards()}
            onBack={() => goBack()}
            onClaimDaily={handleClaimDaily}
            onTransfer={handleTransfer}
            onLookupId={handleLookupId}
            onExchangeSupport={handleExchangeSupport}
            onPurchaseVip={handlePurchaseVip}
            onClaimVipDaily={handleClaimVipDaily}
            onOpenWallet={() => setSubView('wallet')}
            onSignIn={handleSignIn}
            authedFetch={authedFetch}
          />
        ) : activeTab === 'home' ? (
          <HomeView
            lang={lang}
            profile={profile}
            wallet={wallet}
            rooms={voice.roomSummaries}
            onlineCount={voice.onlineCount}
            announcements={announcements}
            onOpenRoom={(id) => voice.joinRoom(id)}
            onCreateRoom={voice.createRoom}
            onOpenSubView={(v) => setSubView(v)}
            onOpenWhispers={() => {
              sfx.tap();
              setSubView('messages');
            }}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'discover' ? (
          <DiscoverView
            lang={lang}
            profile={profile}
            items={discoverItems}
            rooms={voice.roomSummaries}
            onOpenRoom={(id) => {
              voice.joinRoom(id);
              setIsRoomMinimized(false);
              setSubView('room-detail');
            }}
            onSaveItem={handleSaveDiscoverItem}
            onDeleteItem={handleDeleteDiscoverItem}
            onToast={showLiveToast}
          />
        ) : activeTab === 'games' ? (
          <GamesHubView
            lang={lang}
            profile={profile}
            wallet={wallet}
            liveState={voice.greedyState}
            miniGamesState={miniGamesState}
            clockOffsetMs={voice.greedyClockOffset}
            latestResult={voice.greedyLatestResult}
            onPlaceBet={handleGreedyCatBet}
            onClearBet={handleGreedyCatClear}
            onSavePlayerName={handleGreedyCatSaveName}
            onRequestSync={voice.syncGreedyState}
            onPlayMiniGame={handlePlayMiniGame}
            onRefreshMiniGames={() => void fetchMiniGamesState()}
            onOpenSubView={(v) => setSubView(v)}
            onNavigateTab={(t) => {
              setSubView(null);
              setActiveTab(t);
            }}
            onSignIn={handleSignIn}
            roomId={voice.activeRoom?.id}
            carromMatch={voice.carromMatch}
            onCarromAction={voice.sendCarromAction}
            authedFetch={authedFetch}
            onWalletUpdated={(w) => setWallet(w)}
          />
        ) : activeTab === 'moments' ? (
          <MomentsView
            lang={lang}
            profile={profile}
            wallet={wallet}
            moments={moments}
            roomsCount={voice.roomSummaries.length}
            homeBannerUrl={homeBannerUrl}
            onOpenSubView={(v) => setSubView(v)}
            onNavigateTab={(t) => {
              setSubView(null);
              setActiveTab(t);
            }}
            onSendWhisper={handleSendWhisper}
            onCreateMoment={handleCreateMoment}
            onToggleLike={handleToggleMomentLike}
            onAddComment={handleAddMomentComment}
            onDeleteMoment={handleDeleteMoment}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'activities' ? (
          <ActivitiesView
            lang={lang}
            profile={profile}
            economy={economy}
            competitions={competitions}
            announcements={announcements}
            onClaimDaily={handleClaimDaily}
            onNavigateTab={(t) => {
              setSubView(null);
              setActiveTab(t);
            }}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'sections' ? (
          <SectionsView
            lang={lang}
            profile={profile}
            wallet={wallet}
            economy={economy}
            onOpenSubView={(v) => setSubView(v)}
            onNavigateTab={(t) => {
              setSubView(null);
              setActiveTab(t);
            }}
          />
        ) : activeTab === 'maflasit' ? (
          <HomeView
            lang={lang}
            profile={profile}
            wallet={wallet}
            rooms={voice.roomSummaries}
            onlineCount={voice.onlineCount}
            announcements={announcements}
            onOpenRoom={(id) => voice.joinRoom(id)}
            onCreateRoom={voice.createRoom}
            onOpenSubView={(v) => setSubView(v)}
            onOpenWhispers={() => {
              sfx.tap();
              setSubView(null);
              setActiveTab('moments');
            }}
            onSignIn={handleSignIn}
          />
        ) : (
          <ProfileView
            lang={lang}
            onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            profile={profile}
            wallet={wallet}
            moments={moments}
            allRooms={voice.roomSummaries}
            followedRoomIds={profile?.followedRoomIds || []}
            recentRoomIds={profile?.recentRoomIds || []}
            joinedRoomIds={profile?.joinedRoomIds || []}
            onToggleFollowRoom={(rid) => void handleToggleFollowRoom(rid)}
            onJoinRoom={(rid) => voice.joinRoom(rid)}
            onOpenExchange={handleExchangeSupport}
            onProfileUpdated={(patch) => setProfile((p) => (p ? { ...p, ...patch } : p))}
            onSyncIdentity={handleSyncIdentity}
            onUploadAvatar={handleUploadAvatar}
            onOpenSubView={(v) => setSubView(v)}
            onOpenMoments={() => {
              setSubView(null);
              setActiveTab('moments');
            }}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            phoneAccounts={phoneAccounts}
            activeAccountSlot={activeAccountSlot}
            onSwitchAccountSlot={handleSwitchAccountSlot}
            onCreateAccountSlot={handleCreateAccountSlot}
            onDeleteAccountSlot={handleDeleteAccountSlot}
          />
        )}
      </main>

      {/* Floating Minimized Room Bubble (مجموعة) */}
      {voice.activeRoom && isRoomMinimized && subView !== 'room-detail' && (
        <div
          className="fixed bottom-[86px] lg:bottom-6 start-3 z-40 flex items-center gap-2 rounded-2xl border border-[#E8C56E]/60 bg-gradient-to-l from-[#6E142C] to-[#4A0B1C] p-1.5 pe-2.5 shadow-[0_10px_28px_rgba(74,11,28,0.42)] backdrop-blur-md"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setIsRoomMinimized(false);
              setSubView('room-detail');
            }}
            className="flex items-center gap-2 text-start"
          >
            <div className="relative h-11 w-11 shrink-0">
              <img
                src={voice.activeRoom.customImageUrl || BRAND_ASSETS.logo}
                alt={voice.activeRoom.title}
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full object-cover ring-2 ring-[#F7DF9B]"
              />
              <span className="absolute -bottom-0.5 inset-x-0 mx-auto w-fit rounded-full bg-[#C89222] px-1.5 py-0 text-[8px] font-black text-white">
                {isAr ? 'مجموعة' : 'LIVE'}
              </span>
            </div>
            <div className="max-w-[110px] min-w-0">
              <p className="text-[11px] font-black text-white truncate">{voice.activeRoom.title}</p>
              <p className="text-[9px] font-mono text-[#F7DF9B]">
                {voice.activeRoom.memberCount} {isAr ? 'متواجد' : 'online'}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setIsRoomMinimized(false);
              voice.leaveRoom();
            }}
            aria-label={isAr ? 'مغادرة الغرفة' : 'Leave room'}
            className="h-6 w-6 rounded-full bg-white/15 hover:bg-rose-500/60 flex items-center justify-center text-white shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Password Prompt Modal for Locked Voice Rooms */}
      {voice.passwordPromptRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              voice.joinRoom(voice.passwordPromptRoom!.roomId, roomPassInput);
              setRoomPassInput('');
            }}
            className="w-full max-w-sm rounded-3xl border border-[#EADFE2] bg-white p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-[#6E142C]">
              <Lock className="h-5 w-5" />
              <h2 className="text-base font-bold text-[#1E1115]">{isAr ? 'غرفة مقفلة بكلمة مرور' : 'Password Protected Room'}</h2>
            </div>
            <p className="text-xs text-[#5E464E]">{voice.passwordPromptRoom.title}</p>
            <input
              autoFocus
              type="password"
              value={roomPassInput}
              onChange={(e) => setRoomPassInput(e.target.value)}
              placeholder={isAr ? 'أدخل كلمة المرور...' : 'Enter password...'}
              className="w-full min-h-[44px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-sm text-[#1E1115] focus:border-[#6E142C] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  voice.setPasswordPromptRoom(null);
                  setRoomPassInput('');
                }}
                className="min-h-[40px] rounded-xl border border-[#DECED3] px-4 text-xs font-bold text-[#5E464E]"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="submit" className="min-h-[40px] rounded-xl bg-[#6E142C] px-5 text-xs font-bold text-white hover:bg-[#520D20]">
                {isAr ? 'دخول' : 'Enter'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Luxury Sliding Profile Drawer (Avatar Menu) */}
      <ProfileDrawer
        open={showDrawer}
        lang={lang}
        profile={profile}
        wallet={wallet}
        onClose={() => setShowDrawer(false)}
        onOpenSubView={(v) => setSubView(v)}
        onNavigateTab={(t) => {
          setSubView(null);
          setActiveTab(t);
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
      />

      {/* Auto-Discovery User Search by ID, Friends & Live Room Tracking */}
      <UserSocialModal
        open={showSocialModal}
        initialTargetId={socialTargetId}
        lang={lang}
        isSignedIn={Boolean(profile)}
        authedFetch={authedFetch}
        onClose={() => {
          setShowSocialModal(false);
          setSocialTargetId(null);
        }}
        onJoinRoom={(roomId) => {
          voice.joinRoom(roomId);
          setIsRoomMinimized(false);
          setSubView('room-detail');
        }}
        onOpenDm={(targetUid) => {
          setDmFriendUid(targetUid);
          setShowSocialModal(false);
          setSubView('messages');
        }}
        onVideoCall={(target) => startVideoCall(target)}
        onSendVideoGift={(target) => setVideoGiftTarget(target)}
        onSignIn={handleSignIn}
        onToast={(m) => {
          setLiveToast(m);
          window.setTimeout(() => setLiveToast(null), 2600);
        }}
      />

      {/* Video Gift Picker Modal (Send by ID, Preview, Upload <= 10s & Delete!) */}
      {videoGiftTarget && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-3"
          onClick={() => {
            setVideoGiftTarget(null);
            setShowAddVideoGift(false);
          }}
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-[#D4AF37]/60 bg-[#FFFBF5] p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#6E142C]">{isAr ? 'هدايا الفيديو (الحد الأقصى 10 ثوانٍ)' : 'Video Gifts (Max 10s)'}</h3>
                <p className="text-[11px] text-[#5E464E]">
                  {videoGiftTarget.displayName} · <span className="font-mono text-[#6E142C] font-bold">{videoGiftTarget.tafranId}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {profile && (
                  <button
                    type="button"
                    onClick={() => setShowAddVideoGift((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full royal-gold-btn px-2.5 py-1.5 text-[10px] font-black"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showAddVideoGift ? (isAr ? 'القائمة' : 'List') : (isAr ? 'إضافة فيديو' : 'Add Video')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setVideoGiftTarget(null);
                    setShowAddVideoGift(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6ECEF] text-[#6E142C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showAddVideoGift ? (
              <VideoGiftUploadForm
                isAr={isAr}
                authedFetch={authedFetch}
                onCreated={async () => {
                  await fetchLiveGifts();
                  setShowAddVideoGift(false);
                  showLiveToast(isAr ? 'تم رفع هدية الفيديو بنجاح!' : 'Video gift uploaded!');
                }}
                onCancel={() => setShowAddVideoGift(false)}
              />
            ) : (
              <div className="max-h-[55vh] overflow-y-auto">
                {liveGifts.filter((g) => Boolean(g.videoUrl) || g.category === 'video').length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D4AF37]/60 bg-[#FFF5E6] p-6 text-center space-y-2">
                    <p className="text-xs font-black text-[#6E142C]">
                      {isAr ? 'لا توجد هدايا فيديو مضافة حالياً' : 'No custom video gifts uploaded yet'}
                    </p>
                    <p className="text-[11px] text-[#6E4D57]">
                      {isAr ? 'تم حذف هدايا الفيديو القديمة — أضف هدية فيديو جديدة لا تتجاوز 10 ثوانٍ.' : 'Legacy video gifts were removed. Upload a new video gift (max 10s).'}
                    </p>
                    {profile && (
                      <button
                        type="button"
                        onClick={() => setShowAddVideoGift(true)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full royal-crimson-btn px-4 py-2 text-xs font-black"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isAr ? 'إضافة هدية فيديو (≤ 10 ثوانٍ)' : 'Upload Video Gift (≤ 10s)'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {liveGifts
                      .filter((g) => Boolean(g.videoUrl) || g.category === 'video')
                      .map((g) => {
                        const canDelete = Boolean(profile?.isAdmin || (g.ownerUid && profile?.uid && g.ownerUid === profile.uid));
                        return (
                          <div key={g.id} className="relative rounded-2xl border border-[#D4AF37]/45 bg-white p-3 flex flex-col items-center text-center gap-1.5 shadow-sm">
                            {canDelete && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const resp = await authedFetch(`/api/video-gifts/${encodeURIComponent(g.id)}`, { method: 'DELETE' });
                                  if (resp.ok) {
                                    await fetchLiveGifts();
                                    showLiveToast(isAr ? 'تم حذف هدية الفيديو.' : 'Video gift deleted.');
                                  }
                                }}
                                aria-label={isAr ? 'حذف' : 'Delete'}
                                className="absolute top-2 end-2 h-6 w-6 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                            {g.videoUrl ? (
                              <video
                                src={g.videoUrl}
                                muted
                                loop
                                playsInline
                                autoPlay
                                className="h-16 w-full rounded-xl object-cover border border-[#D4AF37]/30 bg-black"
                              />
                            ) : (
                              <span className="text-4xl">{g.emoji || '🎬'}</span>
                            )}
                            <div className="text-xs font-black text-[#35111B] truncate w-full">{isAr ? g.nameAr : g.nameEn}</div>
                            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-[#8A5B09]">
                              <span>{formatCoins(g.priceCoins)}</span>
                              {g.videoDurationSec ? (
                                <span className="rounded bg-[#FFF1D6] px-1 text-[9px] text-[#6E142C]">{Math.min(10, Math.round(g.videoDurationSec))}s</span>
                              ) : null}
                            </div>
                            <div className="flex gap-1.5 w-full pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveVideoGift({
                                    id: `prev_${g.id}_${Date.now()}`,
                                    giftName: isAr ? g.nameAr : g.nameEn,
                                    emoji: g.emoji,
                                    accentHex: g.accentHex,
                                    videoUrl: g.videoUrl,
                                    imageUrl: g.imageUrl,
                                    senderName: profile?.displayName || 'معاينة',
                                    recipientName: videoGiftTarget.displayName,
                                    priceCoins: g.priceCoins,
                                    durationSec: Math.min(10, Math.max(3, g.videoDurationSec || 5)),
                                    isPreview: true,
                                  })
                                }
                                className="flex-1 rounded-lg border border-[#0EA5A4]/40 bg-[#ECFEFF] py-1.5 text-[10px] font-bold text-[#0F766E]"
                              >
                                {isAr ? 'معاينة' : 'Preview'}
                              </button>
                              <button
                                type="button"
                                disabled={videoGiftSending}
                                onClick={() => void sendVideoGiftById(g.id)}
                                className="flex-1 rounded-lg royal-crimson-btn py-1.5 text-[10px] font-black disabled:opacity-50"
                              >
                                {isAr ? 'إرسال' : 'Send'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Live 1-to-1 WebRTC Video Call Overlay */}
      <VideoCallOverlay
        call={activeVideoCall}
        incomingSignal={incomingVideoSignal}
        sendSignal={voice.sendVideoSignal}
        onStatusChange={(status) => setActiveVideoCall((curr) => (curr ? { ...curr, status } : curr))}
        onClose={() => {
          setActiveVideoCall(null);
          setIncomingVideoSignal(null);
        }}
      />

      {/* Global Video Gift Playback Overlay (in-room, outside-room push, & preview) */}
      <VideoGiftPlayer event={activeVideoGift} onDismiss={() => setActiveVideoGift(null)} />

      {/* First-Time Google Sign-In Custom Name Modal (removes Google display name for privacy) */}
      {showNameSetupModal && profile && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2A0610]/75 backdrop-blur-md p-4">
          <form
            onSubmit={handleSaveInitialName}
            className="w-full max-w-sm rounded-3xl border border-[#EADFE2] bg-white p-6 space-y-4 shadow-2xl"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="text-center space-y-1.5">
              <Sparkles className="h-8 w-8 text-[#6E142C] mx-auto" />
              <h2 className="text-lg font-black text-[#1E1115]">
                {isAr ? 'اختر اسمك الجديد في طفران شات' : 'Choose Your Tafran Chat Name'}
              </h2>
              <p className="text-xs text-[#5E464E] leading-relaxed">
                {isAr
                  ? 'تم إخفاء اسمك في جوجل لحماية خصوصيتك. اكتب الاسم الذي سيظهر لجميع الأعضاء داخل التطبيق.'
                  : 'Your Google name is hidden for privacy. Pick a display name visible to everyone.'}
              </p>
            </div>
            <input
              autoFocus
              required
              minLength={2}
              maxLength={40}
              value={nameSetupDraft}
              onChange={(e) => setNameSetupDraft(e.target.value)}
              placeholder={isAr ? 'مثال: صقر اليمن أو ملك السهرة' : 'Your new display name'}
              className="w-full min-h-[46px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-4 text-sm font-bold text-[#1E1115] text-center focus:border-[#6E142C] focus:outline-none"
            />
            <button
              type="submit"
              disabled={nameSetupSaving || nameSetupDraft.trim().length < 2}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-l from-[#4A0B1C] via-[#6E142C] to-[#8B1E3B] text-sm font-black text-white disabled:opacity-50"
            >
              {nameSetupSaving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ الاسم ودخول التطبيق' : 'Save Name & Enter')}
            </button>
          </form>
        </div>
      )}

      {/* Exit Confirmation Modal when pressing Back on the Main Home Screen */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-4"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-xs rounded-3xl border border-[#EADFE2] bg-white p-6 text-center space-y-4 shadow-2xl">
            <h2 className="text-base font-black text-[#1E1115]">
              {isAr ? 'هل تريد الخروج من طفران شات؟' : 'Exit Tafran Chat?'}
            </h2>
            <p className="text-xs text-[#5E464E] leading-relaxed">
              {isAr
                ? 'يمكنك البقاء للاستمرار في الدردشة الصوتية والغرف المباشرة.'
                : 'Stay to continue enjoying live voice rooms and chat.'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] hover:bg-[#F3E6EB] text-xs font-bold text-[#520D20]"
              >
                {isAr ? 'إلغاء' : 'Stay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  try {
                    window.history.go(-2);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[42px] rounded-xl bg-[#6E142C] text-xs font-black text-white hover:bg-[#520D20]"
              >
                {isAr ? 'خروج' : 'Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Royal Ivory-Cream Mobile 5-Tab Bottom Navigation Bar (الرئيسية • يكتشف • لحظة • الرسائل • أنا) */}
      {subView !== 'room-detail' && (
        <nav className="lg:hidden shrink-0 z-40 border-t tafran-burgundy-bar-bottom pb-safe">
          <div className="grid grid-cols-5 h-[66px] items-center px-1.5 gap-1">
            {bottomNavItems.map((item) => (
              <button
                key={item.id}
                onClick={item.onClick}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[50px] rounded-2xl transition-all duration-200 ${
                  item.active
                    ? `${item.activePillClass} ${item.activeTextClass} -translate-y-0.5`
                    : 'text-[#6A2838] hover:text-[#4A0B1C] hover:bg-[#FFF0D8]/70'
                }`}
              >
                <span className={`relative transition ${item.active ? 'scale-105' : ''}`}>
                  {item.icon}
                  {item.badge ? (
                    <span className="absolute -top-1.5 -end-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B2223F] border border-white text-[9px] font-black text-white flex items-center justify-center shadow">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                </span>
                <span className={`text-[10px] whitespace-nowrap leading-tight ${item.active ? 'font-black' : 'font-bold'}`}>
                  {isAr ? item.labelAr : item.labelEn}
                </span>
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TafranApp />
    </ErrorBoundary>
  );
}
