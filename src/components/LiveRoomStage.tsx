import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  AudioLines,
  Check,
  Clock,
  Crown,
  Disc3,
  Feather,
  Flag,
  Gamepad2,
  Gift,
  Hand,
  Headphones,
  ImagePlus,
  Link2,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  Palette,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Send,
  Settings,
  Share2,
  Shield,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Trophy,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AVATAR_FRAMES,
  BRAND_ASSETS,
  ENTRANCE_EFFECTS,
  formatCoins,
  formatCompactCoins,
  GIFTS_CATALOG,
  ROOM_MINI_GAMES,
  ROOM_MUSIC_TRACKS,
  ROOM_THEMES,
  VOICE_EFFECTS,
} from '../data/catalog';
import { auth, db } from '../lib/firebase';
import { compressRoomImage } from '../lib/imageUtils';
import { getStickerKind, isSfxEnabled, musicEngine, setSfxEnabled, sfx } from '../lib/sound';
import { GreedyCatGame } from './GreedyCatGame';
import { CarromGame } from './games/CarromGame';
import { FruitGame } from './games/FruitGame';
import { CarsGame } from './games/CarsGame';
import { MiniGameArena, type MiniGameHistoryEntry, type MiniGamesServerState } from './games/MiniGameArena';
import { GiftIcon } from './GiftIcon';
import { MediaAvatar } from './MediaAvatar';
import {
  LayoutGrid,
  Minimize2,
  Power,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { AppPreferences } from './AppSettingsView';
import {
  BasicToolsDrawer,
  EffectsToggleModal,
  GatherUsersModal,
  GlobalBroadcastModal,
  InviteFriendsModal,
  LuckyBagModal,
  RocketEventModal,
  RoomProfileCardModal,
  RoomSettingsModal,
  StickerDrawerModal,
} from './RoomExtrasModals';
import type {
  EntranceEventPayload,
  GiftEventPayload,
  GiftItem,
  GreedyCatLiveState,
  GreedyCatRoundResult,
  Language,
  LiveRoom,
  RoomSettingsPatch,
  UserProfile,
  VoiceEffectMode,
  WalletSummary,
} from '../types';

interface LiveRoomStageProps {
  lang: Language;
  room: LiveRoom;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  micEnabled: boolean;
  voiceEffect: VoiceEffectMode;
  echoLevel: number;
  micError: string | null;
  roomError: string | null;
  activeGiftEvent: GiftEventPayload | null;
  activeEntranceEvent: EntranceEventPayload | null;
  onLeave: () => void;
  onMinimize?: () => void;
  onToggleMic: () => void;
  onSetVoiceEffect: (mode: VoiceEffectMode) => void;
  onSetEchoLevel: (amt: number) => void;
  onSendChat: (text: string, extra?: { imageUrl?: string; sticker?: string }) => void;
  onUpdateRoomImage: (customImageUrl: string) => void;
  onSetRoomNowPlaying: (nowPlaying: string) => void;
  onRequestMic: () => void;
  onTakeSeat: (idx: number) => void;
  onLeaveSeat: () => void;
  onAcceptMic: (uid: string) => void;
  onRejectMic: (uid: string) => void;
  onToggleSeatLock: (idx: number) => void;
  onMuteUser: (uid: string, isMuted?: boolean) => void;
  onKickUser: (uid: string, ban?: boolean, kickFromRoom?: boolean) => void;
  onAssignMod: (uid: string, role: 'mod' | 'co-owner', action?: 'assign' | 'remove') => void;
  onSendGift: (gift: GiftItem, recipientUid: string, recipientName: string, isGroupGift: boolean, count?: number) => Promise<void>;
  greedyState: GreedyCatLiveState | null;
  greedyClockOffset: number;
  greedyLatestResult: GreedyCatRoundResult | null;
  onPlaceGreedyBet: (bets: Record<string, number>, playerName: string, roomId?: string) => Promise<{ ok?: boolean; error?: string }>;
  onClearGreedyBet: () => Promise<{ ok?: boolean; error?: string }>;
  onSaveGreedyName: (playerName: string) => Promise<{ ok?: boolean; error?: string }>;
  onSyncGreedy: () => void;
  onSignIn: () => void;
  seatStickers?: Record<string, string>;
  onSaveRoomSettings?: (roomId: string, patch: RoomSettingsPatch) => Promise<{ ok?: boolean; error?: string }>;
  onSendGlobalBroadcast?: (roomId: string, text: string) => Promise<{ ok?: boolean; error?: string }>;
  onSendGatherUsers?: (roomId: string) => Promise<{ ok?: boolean; error?: string }>;
  onSendLuckyBag?: (roomId: string, scope: 'world' | 'room', amount: string, count: number) => Promise<{ ok?: boolean; error?: string }>;
  onClaimLuckyBag?: (bagId: string) => Promise<{ ok?: boolean; error?: string; claimed?: string }>;
  appPrefs?: AppPreferences;
  onUpdateAppPrefs?: (patch: Partial<AppPreferences>) => void;
  onOpenUserProfile?: (userId: string) => void;
  wsConnected?: boolean;
  voiceStatus?: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';
  connectedPeersCount?: number;
  audioBlocked?: boolean;
  roomAudioMuted?: boolean;
  roomVolume?: number;
  localMicLevel?: number;
  onToggleRoomMute?: () => void;
  onSetRoomVolume?: (vol: number) => void;
  onUnlockRoomAudio?: () => void;
  onReconnectVoice?: () => void;
  monitorSelf?: boolean;
  onToggleMonitorSelf?: () => void;
  rocketLaunchEvent?: { senderName: string; at: number } | null;
  carromMatch?: import('../types').CarromRoomMatch | null;
  onCarromAction?: (payload: Record<string, unknown>) => void;
  onBoostRocket?: (roomId: string) => Promise<{ ok?: boolean; rocketProgress?: number; launched?: boolean; error?: string }>;
  gifts?: GiftItem[];
  onDismissGiftEvent?: () => void;
  unreadMessagesCount?: number;
  onOpenMessages?: () => void;
  onOpenGamesHub?: () => void;
  miniGamesState?: MiniGamesServerState | null;
  onPlayMiniGame?: (gameId: string, bet: string, choice?: string) => Promise<{
    ok?: boolean;
    error?: string;
    result?: MiniGameHistoryEntry & { outcomeId?: string; rawLabel?: string; reels?: string[] };
  }>;
  onRefreshMiniGames?: () => void;
  authedFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  onWalletUpdated?: (wallet: WalletSummary) => void;
}

const VipGiftCelebrationOverlay: React.FC<{
  event: GiftEventPayload;
  isAr: boolean;
  onClose?: () => void;
}> = ({ event, isAr, onClose }) => {
  const hasVideo = Boolean(
    event.gift.videoUrl &&
      (/^https:\/\//i.test(event.gift.videoUrl) || /^\/api\/uploads\/[a-zA-Z0-9._-]+\.(mp4|webm)$/i.test(event.gift.videoUrl)),
  );
  // Non-video gifts strictly disappear after 3s; uploaded video gifts strictly capped at 10s
  const durationMs = hasVideo
    ? Math.min(10000, Math.max(2000, Number(event.durationMs) || 10000))
    : 3000;

  useEffect(() => {
    try {
      sfx.bigWin();
    } catch {
      // ignore audio autoplay restriction
    }
    const timer = window.setTimeout(() => onClose?.(), durationMs);
    return () => window.clearTimeout(timer);
  }, [event.id, durationMs, onClose]);

  // Compact, transparent floating effect — entire room & ALL mics remain 100% visible!
  return (
    <div className="pointer-events-none fixed inset-x-0 top-24 z-[60] flex flex-col items-center justify-center px-4">
      <div className="relative flex items-center gap-3 rounded-2xl border border-[#D4AF37]/50 bg-[#120D18]/45 px-4 py-2.5 backdrop-blur-[2px] shadow-[0_8px_28px_rgba(0,0,0,0.35)] animate-gift-fly max-w-xs w-full">
        {hasVideo ? (
          <video
            src={event.gift.videoUrl}
            autoPlay
            playsInline
            onEnded={() => onClose?.()}
            className="h-16 w-16 rounded-xl object-cover border border-[#D4AF37]/50 shrink-0 pointer-events-none"
          />
        ) : (
          <div className="shrink-0">
            <GiftIcon gift={event.gift} size="sm" animated />
          </div>
        )}
        <div className="min-w-0 flex-1 text-right">
          <p className="text-xs font-black text-[#FDE68A] truncate drop-shadow">
            {isAr ? event.gift.nameAr : event.gift.nameEn}
          </p>
          <p className="text-[11px] font-bold text-white truncate drop-shadow">
            {event.senderName}{' '}
            <span className="text-[#E8C56E]">→</span>{' '}
            {event.recipientName}
          </p>
          <p className="font-mono text-[10px] font-bold text-[#FDE68A]/90 tabular-nums">
            {formatCoins(event.gift.priceCoins)} {isAr ? 'كونز' : 'COINS'}
          </p>
        </div>
      </div>
    </div>
  );
};

export const LiveRoomStage: React.FC<LiveRoomStageProps> = ({
  lang,
  room,
  profile,
  wallet,
  micEnabled,
  voiceEffect,
  echoLevel,
  micError,
  roomError,
  activeGiftEvent,
  activeEntranceEvent,
  onLeave,
  onMinimize,
  onToggleMic,
  onSetVoiceEffect,
  onSetEchoLevel,
  onSendChat,
  onUpdateRoomImage,
  onSetRoomNowPlaying,
  onRequestMic,
  onTakeSeat,
  onLeaveSeat,
  onAcceptMic,
  onRejectMic,
  onToggleSeatLock,
  onMuteUser,
  onKickUser,
  onAssignMod,
  onSendGift,
  greedyState,
  greedyClockOffset,
  greedyLatestResult,
  onPlaceGreedyBet,
  onClearGreedyBet,
  onSaveGreedyName,
  onSyncGreedy,
  onSignIn,
  seatStickers,
  onSaveRoomSettings,
  onSendGlobalBroadcast,
  onSendGatherUsers,
  onSendLuckyBag,
  onClaimLuckyBag,
  appPrefs,
  onUpdateAppPrefs,
  onOpenUserProfile,
  wsConnected = true,
  voiceStatus = 'idle',
  connectedPeersCount = 0,
  audioBlocked = false,
  roomAudioMuted = false,
  roomVolume = 1,
  localMicLevel = 0,
  onToggleRoomMute,
  onSetRoomVolume,
  onUnlockRoomAudio,
  onReconnectVoice,
  monitorSelf = false,
  onToggleMonitorSelf,
  rocketLaunchEvent,
  onBoostRocket,
  gifts,
  onDismissGiftEvent,
  unreadMessagesCount = 0,
  onOpenMessages,
  onOpenGamesHub,
  miniGamesState,
  onPlayMiniGame,
  onRefreshMiniGames,
  carromMatch,
  onCarromAction,
  authedFetch,
  onWalletUpdated,
}) => {
  const isAr = lang === 'ar';
  const myUid = profile?.uid || '';
  const isOwner = myUid === room.ownerId;
  const myMember = room.members.find((m) => m.userId === myUid);
  const isPrivileged = isOwner || myMember?.role === 'co-owner' || myMember?.role === 'mod';
  const mySeat = room.seats.find((s) => s.userId === myUid);

  const [panelTab, setPanelTab] = useState<'chat' | 'members' | 'requests' | 'music' | 'games'>('chat');
  const [showRoomSheet, setShowRoomSheet] = useState(false);
  const [showThemeBar, setShowThemeBar] = useState(false);
  const [mySentByUser, setMySentByUser] = useState<Record<string, number>>({});
  const [chatFilter, setChatFilter] = useState<'all' | 'chat' | 'gift'>('all');
  const [roomNowMs, setRoomNowMs] = useState(() => Date.now() + greedyClockOffset);
  const [chatInput, setChatInput] = useState('');
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [giftTab, setGiftTab] = useState<'bag' | 'gift' | 'cp' | 'discount' | 'vip' | 'video' | 'country' | 'special'>('gift');
  const [giftQty, setGiftQty] = useState<number>(1);
  const [selectedGiftId, setSelectedGiftId] = useState<string>(GIFTS_CATALOG[0].id);
  const [showMiniGamesDrawer, setShowMiniGamesDrawer] = useState(false);
  const [activeRoomGameId, setActiveRoomGameId] = useState<string | null>(null);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
  const [micActionSeatIdx, setMicActionSeatIdx] = useState<number | null>(null);
  const [showVoiceDock, setShowVoiceDock] = useState(false);
  const [showAudioPanel, setShowAudioPanel] = useState(false);
  const [showChatInputBar, setShowChatInputBar] = useState(false);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [selectedRecipient, setSelectedRecipient] = useState<string>('ROOM_HOST');
  const [isGroupGift, setIsGroupGift] = useState(false);
  const [giftSending, setGiftSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [showImageModal, setShowImageModal] = useState(false);
  const [roomImgUrlInput, setRoomImgUrlInput] = useState('');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [showGatherModal, setShowGatherModal] = useState(false);
  const [showLuckyBagModal, setShowLuckyBagModal] = useState(false);
  const [showRocketModal, setShowRocketModal] = useState(false);
  const [showTrophyModal, setShowTrophyModal] = useState(false);
  const [showStickerDrawer, setShowStickerDrawer] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showRoomProfileCard, setShowRoomProfileCard] = useState(false);
  const [showToolsDrawer, setShowToolsDrawer] = useState(false);
  const [showEffectsModal, setShowEffectsModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [chatClearedAt, setChatClearedAt] = useState<string>('');
  const [localPrefsFallback, setLocalPrefsFallback] = useState<AppPreferences>({
    giftBannerEnabled: true,
    messageNotifEnabled: true,
    entranceEffectEnabled: true,
    giftEffectEnabled: true,
    rocketEffectEnabled: true,
    noiseSuppressionEnabled: true,
  });
  const effectivePrefs = appPrefs || localPrefsFallback;
  const updatePrefs = (patch: Partial<AppPreferences>) => {
    if (onUpdateAppPrefs) onUpdateAppPrefs(patch);
    else setLocalPrefsFallback((prev) => ({ ...prev, ...patch }));
  };

  // Music player state (supports built-in procedural tracks + uploaded audio playlist + direct URL + scrubber)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const localAudioUrlRef = useRef<string | null>(null);
  const [musicMode, setMusicMode] = useState<'none' | 'builtin' | 'audio'>('none');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [customAudioUrl, setCustomAudioUrl] = useState('');
  const [audioLabel, setAudioLabel] = useState('');
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.45);
  const [musicSearch, setMusicSearch] = useState('');
  const [musicLoop, setMusicLoop] = useState(true);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [localPlaylist, setLocalPlaylist] = useState<Array<{ id: string; name: string; url: string; cloud?: boolean }>>([]);
  const [pendingLocalFiles, setPendingLocalFiles] = useState<Array<{ id: string; name: string; url: string; selected: boolean }>>([]);

  // Load user's cloud-persisted Music Studio songs automatically (never disappears on logout/reinstall!)
  useEffect(() => {
    let cancelled = false;
    const loadCloudTracks = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const resp = await fetch('/api/music/tracks', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { tracks?: Array<{ id: string; name: string; url: string }> };
        if (!cancelled && Array.isArray(data.tracks)) {
          setLocalPlaylist((prev) => {
            const localOnly = prev.filter((t) => !t.cloud && t.url.startsWith('blob:'));
            const cloudTracks = data.tracks!.map((t) => ({ id: t.id, name: t.name, url: t.url, cloud: true }));
            return [...cloudTracks, ...localOnly];
          });
        }
      } catch {
        // ignore transient error
      }
    };
    void loadCloudTracks();
    return () => {
      cancelled = true;
    };
  }, [profile?.uid]);

  const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.royal;
  const stageBgImage = room.customImageUrl || theme.bgImage || BRAND_ASSETS.heroLounge;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  // Cleanup music when leaving room
  useEffect(() => {
    return () => {
      musicEngine.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (localAudioUrlRef.current) {
        URL.revokeObjectURL(localAudioUrlRef.current);
        localAudioUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    musicEngine.setVolume(musicVolume);
    if (audioRef.current) {
      audioRef.current.volume = musicVolume;
    }
  }, [musicVolume]);

  useEffect(() => {
    if (panelTab !== 'games') return;
    const id = window.setInterval(() => setRoomNowMs(Date.now() + greedyClockOffset), 250);
    return () => window.clearInterval(id);
  }, [panelTab, greedyClockOffset]);

  // Auto-scroll room chat to newest message cleanly
  useEffect(() => {
    if (panelTab !== 'chat') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [room.messages.length, panelTab, chatFilter]);

  useEffect(() => {
    if (showChatInputBar) {
      window.setTimeout(() => chatInputRef.current?.focus(), 40);
    }
  }, [showChatInputBar]);

  const stopAllMusic = (broadcast = true) => {
    musicEngine.stop();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setMusicPlaying(false);
    setMusicMode('none');
    setActiveTrackId(null);
    setAudioLabel('');
    if (broadcast) onSetRoomNowPlaying('');
  };

  const playBuiltInTrack = (trackId: string, label: string) => {
    if (musicMode === 'builtin' && activeTrackId === trackId && musicPlaying) {
      stopAllMusic(true);
      return;
    }
    if (audioRef.current) audioRef.current.pause();
    musicEngine.setVolume(musicVolume);
    musicEngine.start(trackId);
    setMusicMode('builtin');
    setActiveTrackId(trackId);
    setAudioLabel(label);
    setMusicPlaying(true);
    onSetRoomNowPlaying(label);
  };

  const playAudioSource = (src: string, label: string, trackId?: string | null) => {
    musicEngine.stop();
    if (trackId !== undefined) setActiveTrackId(trackId);
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener('timeupdate', () => {
        setAudioCurrentTime(audioRef.current?.currentTime || 0);
      });
      audioRef.current.addEventListener('loadedmetadata', () => {
        setAudioDuration(audioRef.current?.duration || 0);
      });
    }
    audioRef.current.loop = musicLoop;
    audioRef.current.src = src;
    audioRef.current.volume = musicVolume;
    setAudioCurrentTime(0);
    audioRef.current
      .play()
      .then(() => {
        setMusicMode('audio');
        setAudioLabel(label);
        setMusicPlaying(true);
        onSetRoomNowPlaying(label);
      })
      .catch(() => {
        showToast(isAr ? 'تعذر تشغيل الرابط الصوتي. تأكد أن الرابط مباشر لصوت MP3/OGG.' : 'Could not play audio source.');
      });
  };

  const togglePlayPause = () => {
    if (musicMode === 'builtin' && activeTrackId) {
      if (musicPlaying) {
        musicEngine.stop();
        setMusicPlaying(false);
      } else {
        musicEngine.start(activeTrackId);
        setMusicPlaying(true);
      }
    } else if (musicMode === 'audio' && audioRef.current) {
      if (musicPlaying) {
        audioRef.current.pause();
        setMusicPlaying(false);
      } else {
        audioRef.current.play().catch(() => {});
        setMusicPlaying(true);
      }
    }
  };

  const handleLocalAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added = files.map((file) => ({
      id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.slice(0, 60),
      url: URL.createObjectURL(file),
      selected: true,
    }));
    if (added.length === 1) {
      setLocalPlaylist((prev) => [...prev, { id: added[0].id, name: added[0].name, url: added[0].url }]);
      playAudioSource(added[0].url, added[0].name);
    } else {
      setPendingLocalFiles((prev) => [...prev, ...added]);
    }
    e.target.value = '';
  };

  const formatMmSs = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const skipTrack = (dir: -1 | 1) => {
    const allTracks: Array<{ kind: 'builtin' | 'local'; id: string; label: string; url?: string }> = [
      ...ROOM_MUSIC_TRACKS.map((t) => ({ kind: 'builtin' as const, id: t.id, label: isAr ? t.nameAr : t.nameEn })),
      ...localPlaylist.map((t) => ({ kind: 'local' as const, id: t.id, label: t.name, url: t.url })),
    ];
    if (allTracks.length === 0) return;
    const curIdx = allTracks.findIndex((t) => t.id === activeTrackId || t.label === audioLabel);
    const nextIdx = (curIdx + dir + allTracks.length) % allTracks.length;
    const next = allTracks[nextIdx];
    if (next.kind === 'builtin') playBuiltInTrack(next.id, next.label);
    else if (next.url) {
      setActiveTrackId(next.id);
      playAudioSource(next.url, next.label);
    }
  };

  const handleRoomImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressRoomImage(file);
      onUpdateRoomImage(dataUrl);
      setShowImageModal(false);
      showToast(isAr ? 'تم تحديث صورة الغرفة بنجاح!' : 'Room image updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : isAr ? 'تعذر رفع الصورة.' : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRoomImageUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const url = roomImgUrlInput.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      showToast(isAr ? 'أدخل رابط صورة يبدأ بـ https://' : 'Enter a valid https:// image URL.');
      return;
    }
    onUpdateRoomImage(url);
    setRoomImgUrlInput('');
    setShowImageModal(false);
    showToast(isAr ? 'تم تحديث صورة الغرفة بنجاح!' : 'Room image updated!');
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = chatInput.trim();
    if (!val) return;
    onSendChat(val);
    setChatInput('');
    setShowChatInputBar(false);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?room=${room.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(isAr ? 'تم نسخ رابط الغرفة بنجاح.' : 'Room link copied.');
    } catch {
      showToast(shareUrl);
    }
  };

  const handleGiftClick = async (gift: GiftItem, count = giftQty) => {
    if (!profile) {
      showToast(isAr ? 'سجّل دخولك أولاً لإرسال الهدايا.' : 'Sign in first to send gifts.');
      return;
    }
    setGiftSending(true);
    try {
      const targetSeat = room.seats.find((s) => s.userId === selectedRecipient);
      const recName = isGroupGift
        ? isAr ? 'جميع أعضاء الغرفة' : 'All Room Members'
        : targetSeat?.displayName || room.ownerName;
      await onSendGift(gift, isGroupGift ? 'ROOM_HOST' : selectedRecipient, recName, isGroupGift, count);
      const targetUid = isGroupGift ? '' : (selectedRecipient === 'ROOM_HOST' ? room.ownerId : selectedRecipient);
      const sentValue = Math.max(0, Number(gift.priceCoins) || 0) * Math.max(1, count);
      if (isGroupGift) {
        setMySentByUser((prev) => {
          const next = { ...prev };
          for (const s of room.seats) {
            if (s.userId && s.userId !== myUid) next[s.userId] = (next[s.userId] || 0) + sentValue;
          }
          return next;
        });
      } else if (targetUid) {
        setMySentByUser((prev) => ({ ...prev, [targetUid]: (prev[targetUid] || 0) + sentValue }));
      }
      setShowGiftDrawer(false);
      showToast(isAr ? `تم إرسال ${gift.nameAr}${count > 1 ? ` ×${count}` : ''} بنجاح!` : `Sent ${gift.nameEn}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : isAr ? 'تعذر إرسال الهدية.' : 'Gift failed.');
    } finally {
      setGiftSending(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || reportReason.trim().length < 3) return;
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: profile.uid,
        targetType: 'room',
        targetId: room.id,
        reason: reportReason.trim().slice(0, 400),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setShowReportModal(false);
      setReportReason('');
      showToast(isAr ? 'تم إرسال البلاغ للإدارة بنجاح.' : 'Report submitted.');
    } catch {
      showToast(isAr ? 'تعذر إرسال البلاغ. تأكد من تسجيل الدخول.' : 'Failed to submit report.');
    }
  };

  const seatGridCols = 'grid-cols-5';
  const activeEntranceObj = activeEntranceEvent
    ? ENTRANCE_EFFECTS.find((e) => e.id === activeEntranceEvent.entranceId) || ENTRANCE_EFFECTS[1]
    : null;
  const activeVoiceEffectObj = VOICE_EFFECTS.find((v) => v.id === voiceEffect) || VOICE_EFFECTS[0];
  const otherMembersCount = Math.max(0, room.memberCount - 1);
  const audioHealthLabel = !wsConnected || voiceStatus === 'error'
    ? (isAr ? 'الصوت منقطع' : 'Offline')
    : voiceStatus === 'reconnecting'
      ? (isAr ? 'إعادة الربط...' : 'Reconnecting')
      : voiceStatus === 'connecting'
        ? (isAr ? 'جاري الربط...' : 'Connecting')
        : connectedPeersCount > 0
          ? (isAr ? `متصل · ${connectedPeersCount}` : `Live · ${connectedPeersCount}`)
          : otherMembersCount > 0
            ? (isAr ? 'جاري الربط...' : 'Linking')
            : (isAr ? 'صوت جاهز' : 'Ready');
  const audioHealthDot = !wsConnected || voiceStatus === 'error'
    ? 'bg-rose-500'
    : voiceStatus === 'connecting' || voiceStatus === 'reconnecting' || (otherMembersCount > 0 && connectedPeersCount === 0)
      ? 'bg-amber-400 animate-pulse'
      : 'bg-emerald-400';

  const seenMsgIds = new Set<string>();
  const visibleMessages = room.messages
    .filter((m) => {
      if (!m || !m.id || m.sticker || seenMsgIds.has(m.id)) return false;
      seenMsgIds.add(m.id);
      return true;
    })
    .filter((m) => (chatFilter === 'all' ? true : chatFilter === 'gift' ? m.kind === 'gift' : m.kind === 'chat' || m.kind === 'whisper'))
    .filter((m) => (!chatClearedAt ? true : m.createdAt > chatClearedAt));

  return (
    <div
      className={`fixed inset-0 z-40 h-[100dvh] w-full max-w-full flex flex-col overflow-hidden bg-[#060504] transition-colors duration-300`}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Room Custom Image / Theme Background Color Gradient */}
      {stageBgImage && (
        <img
          src={stageBgImage}
          alt={room.title}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
      )}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${theme.overlayClass} transition-all duration-300`} />

      {/* Dramatic Full-Screen Entrance Effect (دخولية) */}
      {effectivePrefs.entranceEffectEnabled && activeEntranceEvent && activeEntranceObj && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex items-center justify-center px-4">
          <div
            className="animate-entrance-banner flex items-center gap-3 rounded-2xl border-2 px-4 py-2.5 shadow-[0_0_50px_rgba(212,175,55,0.5)] backdrop-blur-xl max-w-sm w-full"
            style={{
              borderColor: activeEntranceObj.accentHex,
              background: `linear-gradient(120deg, ${activeEntranceObj.secondaryHex}EE 0%, #060504F0 65%, ${activeEntranceObj.accentHex}33 100%)`,
            }}
          >
            <div className="relative h-11 w-11 rounded-xl overflow-hidden ring-2 ring-[#FDE68A] shrink-0 bg-[#060504]">
              <img
                src={activeEntranceObj.imageUrl || activeEntranceEvent.avatarUrl || BRAND_ASSETS.logo}
                alt={activeEntranceEvent.displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10px] font-bold" style={{ color: activeEntranceObj.accentHex }}>
                <Sparkles className="h-3 w-3 shrink-0" />
                <span className="truncate">{isAr ? activeEntranceObj.nameAr : activeEntranceObj.nameEn}</span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                {activeEntranceEvent.displayName}
                {activeEntranceEvent.vipLevel > 0 ? ` · VIP ${activeEntranceEvent.vipLevel}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Compact Transparent Floating Animated Gift Effect (Room & ALL Mics stay 100% visible, auto-hides after 3s) */}
      {effectivePrefs.giftEffectEnabled && activeGiftEvent && (
        activeGiftEvent.gift.videoUrl ? (
          <VipGiftCelebrationOverlay
            event={activeGiftEvent}
            isAr={isAr}
            onClose={onDismissGiftEvent}
          />
        ) : (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-40 flex items-center justify-center px-4">
            <div className="animate-gift-fly flex items-center gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[#120D18]/40 px-4 py-2 backdrop-blur-[2px] shadow-[0_6px_22px_rgba(0,0,0,0.3)] max-w-xs">
              <GiftIcon gift={activeGiftEvent.gift} size="sm" animated />
              <div className="min-w-0 text-right">
                <p className="text-xs font-extrabold text-[#FDE68A] truncate drop-shadow">
                  {isAr ? activeGiftEvent.gift.nameAr : activeGiftEvent.gift.nameEn}
                </p>
                <p className="text-[11px] font-bold text-white truncate drop-shadow">
                  {activeGiftEvent.senderName}{' '}
                  <span className="text-[#E8C56E]">→</span>{' '}
                  {activeGiftEvent.recipientName}
                </p>
                <p className="font-mono text-[9.5px] font-bold text-[#FDE68A]/90 tabular-nums">
                  {formatCoins(activeGiftEvent.gift.priceCoins)} {isAr ? 'كونز' : 'COINS'}
                </p>
              </div>
            </div>
          </div>
        )
      )}

      {/* 1. Reference-Matched Compact Two-Row Room Header */}
      <header className="relative z-20 shrink-0 px-3 sm:px-5 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1 space-y-1">
        {/* Top Row: Power Exit (Left) | Room Title + ID + Thumbnail (Right) */}
        <div className="mx-auto max-w-lg flex items-center justify-between gap-2" dir="ltr">
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              if (onMinimize) setShowExitConfirm(true);
              else onLeave();
            }}
            className="h-8 w-8 shrink-0 flex items-center justify-center rounded-full text-white/95 hover:bg-white/10 active:scale-95 transition"
            title={isAr ? 'مغادرة أو تصغير' : 'Exit or minimize'}
            aria-label={isAr ? 'مغادرة أو تصغير' : 'Exit or minimize'}
          >
            <Power className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setShowRoomProfileCard(true);
            }}
            className="flex items-center gap-2.5 min-w-0 text-right hover:opacity-90 transition"
          >
            <div className="min-w-0">
              <div className="flex items-center justify-end gap-1">
                {room.isGolden && <Crown className="h-3.5 w-3.5 text-[#FDE68A] shrink-0" />}
                <h1 className="text-sm sm:text-[15px] font-black text-white truncate max-w-[180px] sm:max-w-[260px] leading-tight drop-shadow">
                  {room.title}
                </h1>
              </div>
              <p className="text-[10px] font-mono font-bold text-[#7DD3FC] truncate leading-tight">
                ID: {room.id.slice(0, 7)}
              </p>
            </div>
            <img
              src={room.customImageUrl || BRAND_ASSETS.logo}
              alt={room.title}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover ring-1 ring-[#D4AF37]/55 shrink-0 shadow-md"
            />
          </button>
        </div>

        {/* Second Slim Row: Clean Reference Layout (احصل على القمة + Members Left | Trophy Pill Right — NO settings clutter) */}
        <div className="mx-auto max-w-lg flex items-center justify-between gap-2" dir="ltr">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setShowRocketModal(true);
              }}
              className="h-7 inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/55 bg-black/45 px-2.5 text-[10px] font-black text-[#FDE68A] backdrop-blur-sm hover:bg-black/60 active:scale-95 transition shrink-0"
              title={isAr ? 'دعم الغرفة للوصول للقمة' : 'Reach the Top'}
            >
              <span>🛋️</span>
              <span>{isAr ? 'احصل على القمة' : 'Top Room'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setPanelTab('members');
                setShowRoomSheet(true);
              }}
              className="h-7 min-w-[38px] inline-flex items-center justify-center gap-1 rounded-full bg-black/40 border border-white/12 px-2 text-[11px] font-bold text-white backdrop-blur-sm hover:bg-black/55 transition shrink-0"
              title={isAr ? 'الأعضاء المتواجدون' : 'Members'}
            >
              <Users className="h-3.5 w-3.5 text-white/90" />
              <span>{room.memberCount}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setShowTrophyModal(true);
            }}
            className="h-7 inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-black/45 px-2.5 text-[11px] font-mono font-black text-[#FDE68A] backdrop-blur-sm shrink-0"
            title={isAr ? 'كؤوس وداعمي الروم' : 'Room Trophies'}
          >
            <span>{formatCompactCoins(room.trophyTotal || String(room.groupSupportTotal || 0))}</span>
            <Trophy className="h-3.5 w-3.5 text-[#FDE68A]" />
          </button>
        </div>
      </header>

      {/* Live Quick Room Colors Bar (تغيير ألوان الروم من داخل الروم نفسه) */}
      {showThemeBar && (
        <div className="relative z-30 shrink-0 px-3 py-2 bg-black/65 backdrop-blur-xl border-b border-white/12 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-[#FDE68A] shrink-0 flex items-center gap-1">
            <Palette className="h-3 w-3" />
            {isAr ? 'ألوان الروم:' : 'Colors:'}
          </span>
          {Object.values(ROOM_THEMES).map((th) => {
            const active = room.theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={async () => {
                  if (!isPrivileged) {
                    showToast(isAr ? 'تغيير لون الغرفة للمالك والمشرفين فقط.' : 'Owner/Mod only.');
                    return;
                  }
                  if (!onSaveRoomSettings) return;
                  sfx.tap();
                  const res = await onSaveRoomSettings(room.id, { theme: th.id });
                  if (res.error) showToast(res.error);
                  else showToast(isAr ? `تم تغيير لون الروم إلى ${th.nameAr} 🎨` : `Color set to ${th.nameEn}`);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold border transition ${
                  active ? 'border-[#FDE68A] bg-white/20 text-white' : 'border-white/15 bg-black/45 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/50 shrink-0"
                  style={{ backgroundColor: th.swatchHex }}
                />
                <span>{isAr ? th.nameAr : th.nameEn}</span>
              </button>
            );
          })}
          {isPrivileged && (
            <button
              type="button"
              onClick={() => {
                setShowThemeBar(false);
                setShowImageModal(true);
              }}
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-[10px] font-bold text-[#FDE68A]"
            >
              <ImagePlus className="h-3 w-3" />
              {isAr ? 'صورة خلفية' : 'BG Image'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowThemeBar(false)}
            className="shrink-0 ms-auto text-slate-400 hover:text-white p-0.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Compact Audio Status + Autoplay Unlock Strip */}
      {(audioBlocked || !wsConnected || voiceStatus === 'error' || voiceStatus === 'reconnecting' || micError || roomError || toast) && (
        <div className="relative z-20 shrink-0 px-2.5 pt-1.5 flex flex-wrap items-center justify-center gap-1.5">
          {audioBlocked && (
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                onUnlockRoomAudio?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-gradient-to-l from-[#B45309] to-[#9A6B16] px-3 py-1 text-[10px] font-black text-white shadow-lg animate-pulse"
            >
              <Volume2 className="h-3 w-3" />
              <span>{isAr ? 'اضغط هنا لسماع صوت الأعضاء 🔊' : 'Tap to hear room audio'}</span>
            </button>
          )}
          {(micError || roomError || toast) && (
            <div className="rounded-full border border-[#D4AF37]/40 bg-black/75 px-3 py-0.5 text-[10px] font-bold text-[#FDE68A] backdrop-blur-md">
              {micError || roomError || toast}
            </div>
          )}
        </div>
      )}

      {/* Active Lucky Bags Strip */}
      {(room.activeLuckyBags || []).length > 0 && (
        <div className="relative z-20 shrink-0 px-2.5 pt-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(room.activeLuckyBags || []).map((bag) => {
            const alreadyClaimed = bag.claimedUids.includes(myUid);
            return (
              <button
                key={bag.id}
                disabled={alreadyClaimed}
                onClick={async () => {
                  if (!profile) { onSignIn(); return; }
                  if (!onClaimLuckyBag) return;
                  const res = await onClaimLuckyBag(bag.id);
                  if (res.error) showToast(res.error);
                  else {
                    sfx.win();
                    showToast(isAr ? `مبروك! ربحت ${formatCompactCoins(res.claimed || '0')} كونز 🧧` : `Won ${res.claimed}!`);
                  }
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${
                  alreadyClaimed ? 'border-white/15 bg-black/40 text-slate-300' : 'border-[#FDE68A] bg-gradient-to-l from-[#B91C1C] to-[#7F1D1D] text-[#FDE68A] animate-pulse'
                }`}
              >
                <span>🧧</span>
                <span>{bag.senderName}</span>
                <span className="font-mono">({bag.claimedCount}/{bag.totalCount})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Global Gift Broadcast Ribbon */}
      {effectivePrefs.giftBannerEnabled && activeGiftEvent && (
        <div className="relative z-20 shrink-0 mx-2.5 mt-1.5 rounded-full border border-pink-400/45 bg-gradient-to-l from-[#9A6B16]/90 via-[#EC4899]/80 to-[#B45309]/90 px-3 py-1 flex items-center justify-between gap-2 text-[10px] text-white shadow-md">
          <span className="truncate font-extrabold">
            ✨ {activeGiftEvent.senderName} → {activeGiftEvent.recipientName} · {activeGiftEvent.gift.nameAr}
          </span>
          <button
            onClick={() => setShowGiftDrawer(true)}
            className="shrink-0 rounded-full bg-black/35 px-2 py-0.5 text-[9px] font-black text-[#FDE68A]"
          >
            + {isAr ? 'هدية' : 'Gift'}
          </button>
        </div>
      )}

      {/* 2. Compact Reference-Matched 5-Column Voice Seat Grid */}
      <section className="relative z-10 shrink-0 w-full px-2 sm:px-5 pt-1.5 pb-1">
        <div className={`mx-auto max-w-lg grid ${seatGridCols} gap-x-1 gap-y-2 sm:gap-x-2.5 sm:gap-y-2.5`} dir="ltr">
          {room.seats.map((seat) => {
            const occupied = Boolean(seat.userId);
            const frame = AVATAR_FRAMES.find((f) => f.id === seat.frameId) || AVATAR_FRAMES[0];
            const serverSupport = Number((seat.userId && room.seatSupport?.[seat.userId]) || 0);
            const localExtra = seat.userId ? (mySentByUser[seat.userId] || 0) : 0;
            const totalGiftShown = Math.max(serverSupport, localExtra);
            return (
              <button
                key={seat.index}
                type="button"
                onClick={() => {
                  sfx.tap();
                  onUnlockRoomAudio?.();
                  setMicActionSeatIdx(seat.index);
                }}
                className="group min-w-0 flex flex-col items-center text-center focus:outline-none"
              >
                <div className="relative">
                  {/* Speaking Pulse Ring */}
                  {occupied && seat.isSpeaking && !seat.isMuted && (
                    <span className="absolute -inset-1 rounded-full border-2 border-[#D4AF37] animate-voice-ring pointer-events-none" />
                  )}

                  {/* Royal Crimson-Burgundy & Gold VIP Mic Circle (Matches mockup) */}
                  <div
                    className={`relative h-[44px] w-[44px] min-[390px]:h-[46px] min-[390px]:w-[46px] sm:h-[50px] sm:w-[50px] rounded-full flex items-center justify-center transition group-active:scale-95 backdrop-blur-sm ${
                      occupied
                        ? `bg-gradient-to-br from-[#6E142C] to-[#360714] shadow-[0_4px_16px_rgba(212,175,55,0.45)] ${frame.ringClass}`
                        : seat.isLocked
                          ? 'bg-gradient-to-b from-[#7A1830]/90 to-[#4A0B1C]/95 border-2 border-[#E8C56E]/75 text-[#FFE28A] shadow-[0_4px_14px_rgba(74,11,28,0.4)]'
                          : 'bg-gradient-to-b from-[#8E1833]/88 to-[#520918]/94 border-2 border-[#E8C56E]/80 text-[#FFE89A] shadow-[0_4px_14px_rgba(212,175,55,0.3)] hover:border-[#FFF3B8] hover:text-white'
                    }`}
                  >
                    {occupied ? (() => {
                      const seatAvatar =
                        seat.avatarUrl ||
                        (seat.userId ? room.members.find((m) => m.userId === seat.userId)?.avatarUrl : '') ||
                        (seat.userId && seat.userId === myUid ? profile?.avatarUrl : '') ||
                        '';
                      return seatAvatar ? (
                        <MediaAvatar
                          src={seatAvatar}
                          alt={seat.displayName || ''}
                          frameId={seat.frameId}
                          vipLevel={seat.vipLevel}
                          showCrown={Boolean((seat.vipLevel || 0) > 0)}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-sm font-black text-white">
                          {(seat.displayName || 'م').slice(0, 1)}
                        </span>
                      );
                    })() : seat.isLocked ? (
                      <Lock className="h-[17px] w-[17px] stroke-[2.2]" />
                    ) : (
                      <Mic className="h-[17px] w-[17px] stroke-[2.2]" />
                    )}

                    {/* Funny Animated Emoji STRICTLY INSIDE the Mic Circle */}
                    {seat.userId && seatStickers?.[seat.userId] && (() => {
                      const rawSt = seatStickers[seat.userId];
                      const kind = getStickerKind(rawSt);
                      const animClass =
                        kind === 'kiss'
                          ? 'animate-mic-kiss'
                          : kind === 'fart'
                            ? 'animate-mic-fart'
                            : kind === 'poof'
                              ? 'animate-mic-poof'
                              : kind === 'hearts'
                                ? 'animate-mic-hearts'
                                : 'animate-mic-jelly';
                      const bgTint =
                        kind === 'fart'
                          ? 'bg-lime-950/80'
                          : kind === 'poof'
                            ? 'bg-emerald-950/75'
                            : kind === 'kiss'
                              ? 'bg-pink-950/70'
                              : kind === 'hearts'
                                ? 'bg-rose-950/70'
                                : 'bg-black/65';
                      return (
                        <span
                          key={`${seat.userId}_${rawSt}`}
                          className={`pointer-events-none absolute inset-0 z-20 rounded-full overflow-hidden flex items-center justify-center ${bgTint} backdrop-blur-[1px]`}
                        >
                          <span className={`${animClass} ${rawSt.length > 4 ? 'text-[8px] font-black text-[#FDE68A] px-0.5 text-center leading-tight' : 'text-xl sm:text-2xl leading-none drop-shadow'}`}>
                            {rawSt}
                          </span>
                        </span>
                      );
                    })()}

                    {/* Corner Mic Status Badge matching reference screenshot */}
                    {occupied ? (
                      <span
                        className={`absolute -bottom-0.5 -left-0.5 z-30 h-4 w-4 rounded-full flex items-center justify-center border border-[#060504] shadow ${
                          seat.isMuted ? 'bg-[#121618] text-white/90' : 'bg-emerald-500 text-white'
                        }`}
                      >
                        {seat.isMuted ? <MicOff className="h-2.5 w-2.5" /> : <Mic className="h-2.5 w-2.5" />}
                      </span>
                    ) : seat.isLocked ? (
                      <span className="absolute -bottom-0.5 -left-0.5 z-30 h-4 w-4 rounded-full bg-black/75 border border-white/15 flex items-center justify-center text-white/80">
                        <MicOff className="h-2.5 w-2.5" />
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Seat Number / Name directly below circle */}
                <p className={`mt-1 w-full max-w-[66px] truncate leading-tight ${occupied ? 'text-[10px] font-bold text-white drop-shadow' : 'text-[10px] font-mono font-semibold text-white/60'}`}>
                  {occupied ? seat.displayName : `${seat.index + 1}`}
                </p>

                {/* Live Gift / Support Counter directly under occupied mic */}
                {occupied && (
                  <span
                    className={`mt-0.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-[1px] text-[8px] font-mono font-black tabular-nums leading-none border ${
                      totalGiftShown > 0
                        ? 'border-[#D4AF37]/60 bg-[#D4AF37]/25 text-[#FDE68A]'
                        : 'border-white/10 bg-black/40 text-slate-300'
                    }`}
                  >
                    <Gift className="h-2 w-2 text-[#D4AF37] shrink-0" />
                    <span>{formatCompactCoins(totalGiftShown)}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Transparent Live Chat Area Stacked Cleanly Above Bottom Bar */}
      <section className="relative z-10 flex-1 min-h-0 flex flex-col justify-end px-2.5 sm:px-5 pt-1 overflow-hidden">
        <div className="mx-auto w-full max-w-lg flex flex-col min-h-0 flex-1 justify-end">
          {/* Filter Tabs aligned like reference screenshot (الكل | محادثة | هدايا) */}
          <div className="shrink-0 flex items-center justify-end gap-2 pb-1.5" dir="ltr">
            {[
              { id: 'gift' as const, ar: 'هدايا', en: 'Gifts' },
              { id: 'chat' as const, ar: 'محادثة', en: 'Chat' },
              { id: 'all' as const, ar: 'الكل', en: 'All' },
            ].map((cf) => (
              <button
                key={cf.id}
                type="button"
                onClick={() => setChatFilter(cf.id)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-black transition ${
                  chatFilter === cf.id
                    ? 'text-white bg-black/35 border border-[#D4AF37]/45'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {isAr ? cf.ar : cf.en}
              </button>
            ))}
          </div>

          {/* Flowing Messages Stream (zero overlap with bottom bar or icons) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1.5 pb-1.5">
            {room.pinnedNotice && (
              <div className="w-fit max-w-[92%] rounded-xl bg-black/50 border border-[#D4AF37]/35 px-2.5 py-1.5 text-[11px] text-[#FDE68A] backdrop-blur-sm">
                📢 {room.pinnedNotice}
              </div>
            )}

            {visibleMessages.length === 0 ? (
              <div className="flex justify-start">
                <div className="rounded-xl bg-black/45 border border-white/10 px-3 py-1.5 text-[11px] font-bold text-[#6EE7B7] backdrop-blur-sm">
                  {isAr ? `مرحباً بك في ${room.title}!` : `Welcome to ${room.title}!`}
                </div>
              </div>
            ) : (
              visibleMessages.map((m) => (
                <div
                  key={m.id}
                  className={`w-fit max-w-[92%] rounded-xl px-2.5 py-1.5 text-[11px] leading-snug break-words backdrop-blur-sm ${
                    m.kind === 'whisper'
                      ? 'bg-gradient-to-l from-[#7C1D42]/90 via-[#4A1228]/90 to-[#9A6B16]/80 border border-[#FDE68A]/70 text-[#FFF4D6] shadow-[0_0_16px_rgba(212,175,55,0.3)]'
                      : m.kind === 'gift'
                        ? 'bg-gradient-to-l from-[#B45309]/65 to-[#5C3B08]/65 border border-[#D4AF37]/50 text-[#FDE68A]'
                        : m.kind === 'entrance'
                          ? 'bg-[#5C3B08]/55 border border-[#D4AF37]/40 text-[#FDE68A]'
                          : m.kind === 'game'
                            ? 'bg-[#9A6B16]/50 border border-[#D4AF37]/40 text-[#FDE68A]'
                            : m.kind === 'system'
                              ? 'bg-black/40 text-white/75 text-[10px]'
                              : 'bg-black/52 border border-white/10 text-white'
                  }`}
                >
                  {m.kind !== 'system' && (
                    <span className="font-extrabold text-[#FDE68A] me-1">
                      {m.senderName}
                      {m.senderVip > 0 ? ` [V${m.senderVip}]` : ''}:
                    </span>
                  )}
                  {m.imageUrl ? (
                    <img
                      src={m.imageUrl}
                      alt="chat attachment"
                      referrerPolicy="no-referrer"
                      className="mt-1 max-h-36 rounded-xl border border-white/10 object-cover"
                    />
                  ) : (
                    <span>{m.text}</span>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </section>

      {/* Expandable Royal Crimson-Gold Audio & Volume Panel */}
      {(showAudioPanel || (showVoiceDock && mySeat)) && (
        <div className="relative z-30 shrink-0 mx-2.5 sm:mx-auto sm:w-full sm:max-w-lg mb-1.5 rounded-[24px] border-2 border-[#E8C56E]/80 bg-gradient-to-b from-[#4A0B1C]/96 via-[#320612]/97 to-[#1F030B]/98 backdrop-blur-xl p-3.5 space-y-3 shadow-[0_14px_40px_rgba(0,0,0,0.65),0_0_24px_rgba(212,175,55,0.22)]">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E8C56E]/25">
            <button
              type="button"
              aria-label="Close"
              onClick={() => {
                setShowAudioPanel(false);
                setShowVoiceDock(false);
              }}
              className="h-8 w-8 rounded-full border border-[#FFE28A]/65 bg-[#6E142C]/90 text-[#FFE28A] flex items-center justify-center hover:brightness-110 transition"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#FFE28A]">
              <span>{isAr ? 'الصوت ومستوى المايك والصدى' : 'Audio, Volume & Mic FX'}</span>
              <SlidersHorizontal className="h-4 w-4 text-[#E8C56E]" />
            </div>
          </div>

          {/* Room Output Volume */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#E8C56E]/35 bg-black/35 px-3 py-2.5">
            <div className="flex-1 min-w-0">
              <div className="flex justify-between text-[11px] font-bold mb-1">
                <span className="text-[#FFF3DB]">{isAr ? 'صوت المتحدثين' : 'Speakers'}</span>
                <span className="font-mono font-black text-[#FFE28A]">{roomAudioMuted ? '0%' : `${Math.round(roomVolume * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={roomAudioMuted ? 0 : Math.round(roomVolume * 100)}
                onChange={(e) => {
                  onUnlockRoomAudio?.();
                  onSetRoomVolume?.(Number(e.target.value) / 100);
                }}
                className="w-full accent-[#F2C344] cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                onUnlockRoomAudio?.();
                onToggleRoomMute?.();
              }}
              className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 shadow-md transition ${
                roomAudioMuted
                  ? 'border-rose-300/70 bg-rose-700 text-white'
                  : 'border-[#FFE28A]/80 bg-gradient-to-b from-[#FFE68C] to-[#C89222] text-[#4A0B1C]'
              }`}
            >
              {roomAudioMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          {/* Live Mic Meter & FX (when seated) */}
          {mySeat && (
            <>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-300">
                  <span>{isAr ? 'التقاط المايك' : 'Mic Input'}</span>
                  <span className={`font-mono font-bold ${micEnabled ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {micEnabled ? `${localMicLevel}%` : (isAr ? 'مكتوم' : 'Muted')}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#D4AF37] via-[#D4AF37] to-emerald-400 transition-all duration-100"
                    style={{ width: `${micEnabled ? Math.max(4, localMicLevel) : 0}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                {VOICE_EFFECTS.map((fx) => (
                  <button
                    key={fx.id}
                    onClick={() => onSetVoiceEffect(fx.id)}
                    className={`min-h-[32px] rounded-lg border px-1.5 text-[10px] font-bold ${
                      voiceEffect === fx.id ? 'border-[#D4AF37] bg-[#9A6B16] text-white' : 'border-white/10 bg-black/40 text-slate-300'
                    }`}
                  >
                    {isAr ? fx.nameAr : fx.nameEn}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-300">
                <span className="shrink-0">{isAr ? 'الصدى:' : 'Echo:'} {Math.round(echoLevel * 100)}%</span>
                <input
                  type="range"
                  min={0}
                  max={85}
                  value={Math.round(echoLevel * 100)}
                  onChange={(e) => onSetEchoLevel(Number(e.target.value) / 100)}
                  className="flex-1 accent-[#D4AF37]"
                />
              </div>

              {/* Hear-Self Sidetone Toggle (local-only, does NOT affect remote listeners) */}
              <button
                type="button"
                onClick={() => onToggleMonitorSelf?.()}
                className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition ${
                  monitorSelf
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#FDE68A]'
                    : 'border-white/12 bg-black/40 text-slate-200 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2 text-start">
                  <Headphones className="h-4 w-4 shrink-0" />
                  <div>
                    <p className="text-[11px] font-extrabold">{isAr ? 'سماع صوتي بنفسي' : 'Hear Myself (Monitor)'}</p>
                    <p className="text-[9px] text-slate-400">
                      {isAr ? 'يظهر لك فقط ولا يؤثر على صوت الآخرين (يُفضل السماعات)' : 'Local only — does not affect room members'}
                    </p>
                  </div>
                </div>
                <span
                  className={`relative h-5 w-10 rounded-full shrink-0 transition ${
                    monitorSelf ? 'bg-[#D4AF37]' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      monitorSelf ? 'end-0.5' : 'start-0.5'
                    }`}
                  />
                </span>
              </button>
            </>
          )}

          {/* Sound Effects Toggle & Visual FX (moved here from main room stage) */}
          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                setSfxEnabled(next);
                if (next) sfx.tap();
              }}
              className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-white/5 transition"
            >
              <span className="inline-flex items-center gap-2 font-bold text-slate-100">
                <Sparkles className="h-4 w-4 text-[#FDE68A]" />
                <span>{isAr ? 'تأثيرات الصوت في الغرفة' : 'Room Sound Effects'}</span>
              </span>
              <span className={`relative h-5 w-10 rounded-full shrink-0 transition ${sfxOn ? 'bg-[#D4AF37]' : 'bg-white/20'}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${sfxOn ? 'end-0.5' : 'start-0.5'}`} />
              </span>
            </button>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-300 flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${audioHealthDot}`} />
                {audioHealthLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.tap();
                  setShowAudioPanel(false);
                  setShowEffectsModal(true);
                }}
                className="text-[10px] font-bold text-[#FDE68A] hover:underline"
              >
                {isAr ? 'تأثيرات الدخول والهدايا' : 'Visual Effects'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extra floating strip removed: all controls now live cleanly inside the unified 8-button bottom toolbar */}

      {/* Inline Chat Composer Drawer when 'قل مرحبا' pill is tapped */}
      {showChatInputBar && (
        <div className="relative z-30 shrink-0 px-2.5 sm:px-5 pb-1.5">
          <form
            onSubmit={handleChatSubmit}
            className="mx-auto max-w-lg flex items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#121619]/95 backdrop-blur-xl ps-3 pe-1.5 h-11 shadow-2xl"
          >
            <input
              ref={chatInputRef}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={500}
              disabled={!isPrivileged && room.roomSettings?.allowGuestChat === false}
              placeholder={
                !isPrivileged && room.roomSettings?.allowGuestChat === false
                  ? isAr ? 'الدردشة مقفلة' : 'Chat locked'
                  : isAr ? 'قل مرحباً...' : 'Say hi...'
              }
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder:text-white/50 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              className="h-8 px-3 shrink-0 rounded-full bg-gradient-to-l from-[#B45309] to-[#D4AF37] text-[#060504] font-black text-xs flex items-center gap-1 hover:brightness-110 transition"
              aria-label="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowChatInputBar(false)}
              className="h-8 w-8 shrink-0 rounded-full bg-white/10 text-slate-300 hover:text-white flex items-center justify-center"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Rocket Launch Celebration Overlay */}
      {rocketLaunchEvent && (
        <div className="pointer-events-none fixed inset-0 z-[58] flex flex-col items-center justify-center bg-black/35 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-3 animate-bounce">
            <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-tr from-[#9A6B16] via-[#D4AF37] to-[#FDE68A] shadow-[0_0_90px_rgba(253,230,138,0.9)]">
              <span className="text-6xl">🚀</span>
            </div>
            <div className="rounded-full border border-[#FDE68A]/80 bg-[#120822]/90 px-5 py-2 text-center shadow-2xl">
              <p className="text-sm font-black text-[#FDE68A]">
                {isAr ? '🔥 انطلق الصاروخ الملكي إلى القمة! 🔥' : '🔥 Royal Rocket Launched! 🔥'}
              </p>
              <p className="text-[11px] font-bold text-white/90">
                {isAr ? `بدفع من: ${rocketLaunchEvent.senderName}` : `Boosted by: ${rocketLaunchEvent.senderName}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Royal Crimson-Gold Glowing 8-Button Bottom Toolbar */}
      <footer
        dir="ltr"
        className="relative z-20 shrink-0 w-full px-1.5 sm:px-5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#26040D] via-[#4A0B1C]/96 to-[#6E142C]/88 border-t-2 border-[#E8C56E]/70 backdrop-blur-md shadow-[0_-10px_30px_rgba(38,4,13,0.65)]"
      >
        <div className="mx-auto max-w-lg flex items-center justify-between gap-1 sm:gap-2">
          {/* 1. Gift & Bag */}
          <button
            type="button"
            onClick={() => { sfx.tap(); setShowGiftDrawer(true); }}
            className="h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full p-[2px] bg-gradient-to-tr from-[#FF4D6D] via-[#FFE28A] to-[#DC2626] shadow-[0_0_16px_rgba(255,77,109,0.55)] active:scale-95 transition"
            title={isAr ? 'الهدايا والحقيبة' : 'Gifts & Bag'}
            aria-label={isAr ? 'الهدايا والحقيبة' : 'Gifts & Bag'}
          >
            <span className="h-full w-full rounded-full bg-[#3A0816]/95 flex items-center justify-center">
              <Gift className="h-[19px] w-[19px] text-[#FF8BA0]" />
            </span>
          </button>

          {/* 2. Games Bottom Sheet (محظوظ) */}
          <button
            type="button"
            onClick={() => { sfx.tap(); onRefreshMiniGames?.(); setShowMiniGamesDrawer(true); }}
            className="h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full p-[2px] bg-gradient-to-tr from-[#38BDF8] via-[#22D3EE] to-[#A78BFA] shadow-[0_0_16px_rgba(56,189,248,0.5)] active:scale-95 transition"
            title={isAr ? 'الألعاب (محظوظ)' : 'Games'}
            aria-label={isAr ? 'الألعاب' : 'Games'}
          >
            <span className="h-full w-full rounded-full bg-[#131C2B]/95 flex items-center justify-center">
              <Gamepad2 className="h-[19px] w-[19px] text-[#7DD3FC]" />
            </span>
          </button>

          {/* 3. Menu (4-Dot Grid — Room Tools Drawer) */}
          <button
            type="button"
            onClick={() => { sfx.tap(); setShowToolsDrawer(true); }}
            className="h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full bg-[#3A0816]/90 border border-[#E8C56E]/55 hover:border-[#FFE28A] text-[#FFE28A] flex items-center justify-center shadow-md active:scale-95 transition"
            title={isAr ? 'أدوات الغرفة' : 'Room Tools'}
            aria-label={isAr ? 'أدوات الغرفة' : 'Room Tools'}
          >
            <LayoutGrid className="h-[19px] w-[19px]" />
          </button>

          {/* 4. Messages + Unread Dot */}
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              if (onOpenMessages) onOpenMessages();
              else { setPanelTab('members'); setShowRoomSheet(true); }
            }}
            className="relative h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full bg-[#3A0816]/90 border border-[#E8C56E]/55 hover:border-[#FFE28A] text-[#FFE28A] flex items-center justify-center shadow-md active:scale-95 transition"
            title={isAr ? 'الرسائل' : 'Messages'}
            aria-label={isAr ? 'الرسائل' : 'Messages'}
          >
            <Mail className="h-[19px] w-[19px]" />
            {unreadMessagesCount > 0 && (
              <span className="absolute top-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#3A0816]" />
            )}
          </button>

          {/* 5. Mic Toggle / Request Mic */}
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              onUnlockRoomAudio?.();
              if (mySeat) onToggleMic();
              else { onRequestMic(); showToast(isAr ? 'تم إرسال طلب الصعود للمايك.' : 'Mic request sent.'); }
            }}
            className={`h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full border-2 flex items-center justify-center shadow-lg active:scale-95 transition ${
              mySeat && micEnabled
                ? 'bg-emerald-600/90 border-[#A7F3D0] text-white shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                : mySeat && !micEnabled
                  ? 'bg-rose-900/95 border-rose-400/75 text-rose-200'
                  : 'bg-gradient-to-b from-[#6E142C] to-[#3A0816] border-[#E8C56E]/75 text-[#FFE28A]'
            }`}
            title={mySeat ? (micEnabled ? (isAr ? 'كتم المايك' : 'Mute') : (isAr ? 'فتح المايك' : 'Unmute')) : (isAr ? 'طلب المايك' : 'Request Mic')}
            aria-label={isAr ? 'الميكروفون' : 'Microphone'}
          >
            {mySeat && !micEnabled ? <MicOff className="h-[19px] w-[19px]" /> : <Mic className="h-[19px] w-[19px]" />}
          </button>

          {/* 6. Speaker / Audio Panel */}
          <button
            type="button"
            onClick={() => { sfx.tap(); onUnlockRoomAudio?.(); setShowAudioPanel((v) => !v); }}
            className={`h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full border-2 flex items-center justify-center shadow-md active:scale-95 transition ${
              showAudioPanel
                ? 'bg-gradient-to-b from-[#FFE68C] to-[#C89222] border-[#FFF5CB] text-[#4A0B1C] shadow-[0_0_20px_rgba(255,226,138,0.75)]'
                : roomAudioMuted
                  ? 'bg-rose-950/90 border-rose-400/65 text-rose-200'
                  : 'bg-[#3A0816]/90 border-[#E8C56E]/65 text-[#FFE28A]'
            }`}
            title={isAr ? 'الصوت ومستوى المايك والصدى' : 'Audio Settings'}
            aria-label={isAr ? 'إعدادات الصوت' : 'Audio Settings'}
          >
            {roomAudioMuted ? <VolumeX className="h-[19px] w-[19px]" /> : <Volume2 className="h-[19px] w-[19px]" />}
          </button>

          {/* 7. Emoji / Sound Stickers */}
          <button
            type="button"
            onClick={() => { sfx.tap(); setShowStickerDrawer(true); }}
            className="h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full bg-[#3A0816]/90 border border-[#E8C56E]/55 hover:border-[#FFE28A] text-[#FFE28A] flex items-center justify-center shadow-md active:scale-95 transition"
            title={isAr ? 'إيموجي وصوتية' : 'Emoji'}
            aria-label={isAr ? 'الإيموجي' : 'Emoji'}
          >
            <Smile className="h-[19px] w-[19px]" />
          </button>

          {/* 8. Chat Bubble Toggle */}
          <button
            type="button"
            onClick={() => { sfx.tap(); setShowChatInputBar((v) => !v); }}
            className={`h-10 w-10 min-[410px]:h-11 min-[410px]:w-11 shrink-0 rounded-full border-2 flex items-center justify-center shadow-md active:scale-95 transition ${
              showChatInputBar
                ? 'bg-gradient-to-b from-[#FFE68C] to-[#C89222] border-[#FFF5CB] text-[#4A0B1C]'
                : 'bg-[#3A0816]/90 border-[#E8C56E]/65 text-[#FFE28A]'
            }`}
            title={isAr ? 'المحادثة' : 'Chat'}
            aria-label={isAr ? 'المحادثة' : 'Chat'}
          >
            <MessageCircle className="h-[19px] w-[19px] fill-current" />
          </button>
        </div>
      </footer>

      {/* Slide-up Sheet for Music / Members / Mic Requests / Games (keeps main room clean & full-screen) */}
      {showRoomSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowRoomSheet(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#D4AF37]/35 bg-[#120E09] overflow-hidden flex flex-col max-h-[78dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center border-b border-white/10 bg-[#180E27] p-2 gap-1 shrink-0">
              {[
                { id: 'music' as const, label: isAr ? 'الموسيقى' : 'Music', icon: <Disc3 className={`h-3.5 w-3.5 ${musicPlaying ? 'animate-spin' : ''}`} /> },
                { id: 'members' as const, label: `${isAr ? 'الأعضاء' : 'Users'} (${room.memberCount})`, icon: <Users className="h-3.5 w-3.5" /> },
                { id: 'requests' as const, label: `${isAr ? 'الطلبات' : 'Req'} (${room.micRequests.length})`, icon: <Hand className="h-3.5 w-3.5" /> },
                { id: 'games' as const, label: isAr ? 'الألعاب' : 'Games', icon: <Gamepad2 className="h-3.5 w-3.5 text-[#FDE68A]" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setPanelTab(t.id)}
                  className={`flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl text-[10px] sm:text-[11px] font-bold transition whitespace-nowrap px-1 ${
                    panelTab === t.id ? 'bg-[#9A6B16] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
              <button
                onClick={() => setShowRoomSheet(false)}
                className="h-9 w-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

          {panelTab === 'members' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {room.members.map((m) => (
                <div key={m.peerId} className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#140D21] p-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile?.(m.userId)}
                    className="min-w-0 flex-1 text-start hover:opacity-85 transition"
                  >
                    <p className="text-xs font-bold text-white truncate">{m.displayName}</p>
                    <p className="text-[11px] text-slate-400">
                      {m.role} · Lv.{m.level} {m.vipLevel > 0 ? `· VIP ${m.vipLevel}` : ''}
                    </p>
                  </button>
                  {isPrivileged && m.userId !== myUid && m.userId !== room.ownerId && (isOwner || (m.role !== 'mod' && m.role !== 'co-owner')) && (
                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onAssignMod(m.userId, 'mod', m.role === 'mod' || m.role === 'co-owner' ? 'remove' : 'assign')}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                            m.role === 'mod' || m.role === 'co-owner'
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                              : 'bg-white/10 text-slate-200 hover:bg-purple-600'
                          }`}
                        >
                          <Shield className="h-3 w-3 inline ml-0.5" />
                          {m.role === 'mod' || m.role === 'co-owner'
                            ? isAr ? 'إلغاء مسؤول' : 'Unmod'
                            : isAr ? 'تعيين مسؤول' : 'Mod'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onMuteUser(m.userId, true)}
                        className="rounded-lg bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-200"
                      >
                        {isAr ? 'كتم' : 'Mute'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onKickUser(m.userId, false, true)}
                        className="rounded-lg bg-orange-500/20 px-2 py-1 text-[10px] font-semibold text-orange-200"
                      >
                        {isAr ? 'طرد' : 'Kick'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onKickUser(m.userId, true, true)}
                        className="rounded-lg bg-rose-600/30 border border-rose-500/40 px-2 py-1 text-[10px] font-semibold text-rose-200"
                      >
                        {isAr ? 'طرد أبدي' : 'Ban'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {panelTab === 'requests' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {room.micRequests.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-400">{isAr ? 'لا توجد طلبات صعود حالياً.' : 'No pending mic requests.'}</p>
              ) : (
                room.micRequests.map((req) => (
                  <div key={req.userId} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#140D21] p-3">
                    <div>
                      <p className="text-xs font-bold text-white">{req.displayName}</p>
                      <p className="text-[10px] text-slate-400">VIP {req.vipLevel}</p>
                    </div>
                    {isPrivileged && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onAcceptMic(req.userId)}
                          className="rounded-lg bg-emerald-600/25 px-2.5 py-1.5 text-xs font-semibold text-emerald-300"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onRejectMic(req.userId)}
                          className="rounded-lg bg-rose-600/25 px-2.5 py-1.5 text-xs font-semibold text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {panelTab === 'music' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              {/* Now Playing Bar */}
              <div className="rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-l from-[#2B1F0E] to-[#110A1D] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Disc3 className={`h-8 w-8 text-[#FDE68A] shrink-0 ${musicPlaying ? 'animate-spin' : ''}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {audioLabel || room.nowPlaying || (isAr ? 'اختر مقطوعة أو ارفع أغنية' : 'Pick a track or upload audio')}
                      </p>
                      <p className="text-[10px] text-slate-300">
                        {musicPlaying ? (isAr ? 'قيد التشغيل الآن في الغرفة' : 'Now Playing') : isAr ? 'متوقف' : 'Stopped'}
                      </p>
                    </div>
                  </div>
                  {musicMode !== 'none' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={togglePlayPause}
                        className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#D4AF37] text-[#060504]"
                      >
                        {musicPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => stopAllMusic(true)}
                        className="h-9 w-9 flex items-center justify-center rounded-xl bg-white/10 text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-slate-300 shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicVolume * 100)}
                    onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-[#D4AF37] cursor-pointer"
                  />
                  <span className="font-mono text-[10px] text-slate-300 w-8 text-end">{Math.round(musicVolume * 100)}%</span>
                </div>

                {/* Progress Scrubber & Transport Controls */}
                <div className="space-y-1 pt-1">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(audioDuration || 100))}
                    value={Math.floor(audioCurrentTime)}
                    disabled={musicMode !== 'audio'}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (audioRef.current) audioRef.current.currentTime = val;
                      setAudioCurrentTime(val);
                    }}
                    className="w-full accent-[#9A6B16] cursor-pointer disabled:opacity-40"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>{formatMmSs(audioCurrentTime)}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => skipTrack(-1)} className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white" aria-label="Prev">
                        <SkipBack className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          const next = !musicLoop;
                          setMusicLoop(next);
                          if (audioRef.current) audioRef.current.loop = next;
                        }}
                        className={`h-7 w-7 rounded-lg flex items-center justify-center ${musicLoop ? 'bg-[#D4AF37]/25 text-[#FDE68A]' : 'bg-white/10 text-slate-400'}`}
                        aria-label="Loop"
                      >
                        <Repeat className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => skipTrack(1)} className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white" aria-label="Next">
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span>{formatMmSs(audioDuration)}</span>
                  </div>
                </div>
              </div>

              {/* Search Bar (ابحث عن الأغاني) */}
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  value={musicSearch}
                  onChange={(e) => setMusicSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث عن الأغاني...' : 'Search tracks...'}
                  className="w-full min-h-[38px] rounded-xl border border-white/10 bg-[#060504] ps-9 pe-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {/* Built-in Procedural Arabic Lounge Tracks */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FDE68A]">{isAr ? 'موسيقاي (مقاطع السهرة)' : 'My Music'}</p>
                {ROOM_MUSIC_TRACKS.filter((t) =>
                  !musicSearch.trim() ||
                  t.nameAr.toLowerCase().includes(musicSearch.trim().toLowerCase()) ||
                  t.nameEn.toLowerCase().includes(musicSearch.trim().toLowerCase()),
                ).map((track) => {
                  const active = musicMode === 'builtin' && activeTrackId === track.id && musicPlaying;
                  return (
                    <button
                      key={track.id}
                      onClick={() => playBuiltInTrack(track.id, isAr ? track.nameAr : track.nameEn)}
                      className={`w-full rounded-xl border px-3 py-2.5 flex items-center justify-between text-xs transition ${
                        active
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#FDE68A]'
                          : 'border-white/8 bg-[#140D21] text-slate-200 hover:border-[#9A6B16]'
                      }`}
                    >
                      <span className="font-semibold truncate">{isAr ? track.nameAr : track.nameEn}</span>
                      {active ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0 text-[#FDE68A]" />}
                    </button>
                  );
                })}
                {localPlaylist
                  .filter((t) => !musicSearch.trim() || t.name.toLowerCase().includes(musicSearch.trim().toLowerCase()))
                  .map((track) => (
                    <div
                      key={track.id}
                      className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition ${
                        activeTrackId === track.id && musicPlaying
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#FDE68A]'
                          : 'border-white/8 bg-[#140D21] text-slate-200 hover:border-[#9A6B16]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTrackId(track.id);
                          playAudioSource(track.url, track.name, track.id);
                        }}
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-start"
                      >
                        <span className="font-semibold truncate">
                          {track.cloud ? '☁️ ' : '🎵 '}
                          {track.name}
                        </span>
                        {activeTrackId === track.id && musicPlaying ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0 text-[#FDE68A]" />}
                      </button>
                      <button
                        type="button"
                        aria-label={isAr ? 'حذف الأغنية' : 'Delete track'}
                        onClick={async () => {
                          if (activeTrackId === track.id) stopAllMusic(true);
                          if (track.cloud && auth.currentUser) {
                            const token = await auth.currentUser.getIdToken();
                            await fetch(`/api/music/tracks/${encodeURIComponent(track.id)}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` },
                            }).catch(() => {});
                          }
                          setLocalPlaylist((prev) => prev.filter((x) => x.id !== track.id));
                          showToast(isAr ? 'تم حذف الأغنية.' : 'Track deleted.');
                        }}
                        className="p-1.5 rounded-lg text-rose-300/80 hover:bg-rose-500/20 hover:text-rose-200 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
              </div>

              {/* Multi-Select Pending Local Files (الموسيقى المحلية) */}
              {pendingLocalFiles.length > 0 && (
                <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#140D21] p-3 space-y-2">
                  <p className="text-[11px] font-bold text-[#FDE68A]">{isAr ? 'الموسيقى المحلية' : 'Local Music'}</p>
                  {pendingLocalFiles.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setPendingLocalFiles((prev) =>
                          prev.map((x) => (x.id === f.id ? { ...x, selected: !x.selected } : x)),
                        )
                      }
                      className="w-full rounded-xl bg-[#060504] px-3 py-2 flex items-center justify-between gap-2 text-xs text-white"
                    >
                      <span className="truncate">{f.name}</span>
                      <span className={`h-4 w-4 rounded-md border flex items-center justify-center ${f.selected ? 'bg-[#9A6B16] border-[#D4AF37]' : 'border-white/30'}`}>
                        {f.selected && <Check className="h-3 w-3 text-white" />}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = pendingLocalFiles.filter((f) => f.selected);
                      if (chosen.length > 0) {
                        setLocalPlaylist((prev) => [...prev, ...chosen.map(({ id, name, url }) => ({ id, name, url }))]);
                        setActiveTrackId(chosen[0].id);
                        playAudioSource(chosen[0].url, chosen[0].name);
                      }
                      setPendingLocalFiles([]);
                    }}
                    className="w-full min-h-[38px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] text-xs font-black text-white"
                  >
                    {isAr ? 'أضف الكل' : 'Add All'}
                  </button>
                </div>
              )}

              {/* Upload Local Audio File(s) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-[11px] font-bold text-white">{isAr ? 'إضافة أغاني من جهازك' : 'Add Local Audio Files'}</p>
                <label className="w-full min-h-[42px] rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#9A6B16]/10 hover:bg-[#9A6B16]/20 flex items-center justify-center gap-2 text-xs font-semibold text-[#FDE68A] cursor-pointer transition">
                  <Upload className="h-4 w-4" />
                  <span>{isAr ? '+ اختر ملفات صوت (MP3 / WAV / M4A)' : '+ Choose audio files'}</span>
                  <input type="file" accept="audio/*" multiple onChange={handleLocalAudioUpload} className="hidden" />
                </label>
              </div>

              {/* Play & Save Direct Audio URL to Cloud Account */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const u = customAudioUrl.trim();
                  if (!u.startsWith('http://') && !u.startsWith('https://')) return;
                  const label = isAr ? `أغنية محفوظة (${localPlaylist.length + 1})` : `Saved Track ${localPlaylist.length + 1}`;
                  let savedId = `url_${Date.now()}`;
                  let isCloud = false;
                  if (auth.currentUser) {
                    try {
                      const token = await auth.currentUser.getIdToken();
                      const resp = await fetch('/api/music/tracks', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({ name: label, url: u }),
                      });
                      if (resp.ok) {
                        const data = (await resp.json()) as { track?: { id: string; name: string; url: string } };
                        if (data.track) {
                          savedId = data.track.id;
                          isCloud = true;
                        }
                      }
                    } catch {
                      // still play locally
                    }
                  }
                  setLocalPlaylist((prev) => [{ id: savedId, name: label, url: u, cloud: isCloud }, ...prev]);
                  playAudioSource(u, label, savedId);
                  setCustomAudioUrl('');
                  if (isCloud) showToast(isAr ? 'تم حفظ الأغنية في حسابك للأبد ☁️' : 'Track saved to your account!');
                }}
                className="flex items-center gap-1.5"
              >
                <div className="relative flex-1">
                  <Link2 className="h-3.5 w-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 right-2.5" />
                  <input
                    value={customAudioUrl}
                    onChange={(e) => setCustomAudioUrl(e.target.value)}
                    placeholder={isAr ? 'رابط صوت مباشر https://...' : 'Direct MP3 URL...'}
                    className="w-full min-h-[38px] rounded-xl border border-white/10 bg-[#060504] pr-8 pl-2.5 text-[11px] text-white"
                  />
                </div>
                <button type="submit" className="min-h-[38px] rounded-xl bg-[#9A6B16] px-3 text-[11px] font-bold text-white">
                  {isAr ? 'تشغيل' : 'Play'}
                </button>
              </form>
            </div>
          )}

          {panelTab === 'games' && (() => {
            const gPhase = greedyState?.phase || 'betting';
            const gEnds = greedyState?.endsAt || roomNowMs + 20_000;
            const gRemSec = Math.max(0, Math.ceil((gEnds - roomNowMs) / 1000));
            const lastRes = greedyLatestResult || greedyState?.lastResult || null;
            return (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                <div className="rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#2B144D] via-[#150C26] to-[#0A0805] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-12 w-12 rounded-2xl border border-[#D4AF37]/50 bg-[#060504] flex items-center justify-center text-2xl shrink-0">
                        🐱
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-gold-gradient truncate">
                          {isAr ? 'القط الجشع (لعبة المزرعة)' : 'Greedy Cat'}
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {isAr ? `جولة #${greedyState?.round || 1001} · 20 ثانية متزامنة` : `Round #${greedyState?.round || 1001} · 20s synced`}
                        </p>
                      </div>
                    </div>
                    <div className="min-w-[52px] h-10 rounded-xl border border-[#D4AF37]/60 bg-[#060504] px-2 flex items-center justify-center gap-1 font-mono text-sm font-black text-[#FDE68A] tabular-nums shrink-0">
                      <Clock className="h-3.5 w-3.5 text-[#FDE68A]" />
                      {gRemSec}s
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl bg-black/35 border border-white/8 py-2 px-2">
                      <p className="text-[10px] text-slate-400">{isAr ? 'اللاعبون الآن' : 'Active Players'}</p>
                      <p className="font-mono text-sm font-extrabold text-white">{greedyState?.activePlayers.length || 0}</p>
                    </div>
                    <div className="rounded-xl bg-black/35 border border-white/8 py-2 px-2">
                      <p className="text-[10px] text-slate-400">{isAr ? 'حالة الجولة' : 'Status'}</p>
                      <p className="text-xs font-bold text-[#FDE68A]">
                        {gPhase === 'betting' ? (isAr ? 'الرهان مفتوح' : 'Betting Open') : (isAr ? 'عرض النتيجة' : 'Revealing')}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      sfx.tap();
                      setShowRoomSheet(false);
                      onRefreshMiniGames?.();
                      setShowMiniGamesDrawer(true);
                    }}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#9A6B16] via-[#C58E22] to-[#D4AF37] text-xs sm:text-sm font-extrabold text-white shadow-[0_6px_22px_rgba(212,175,55,0.4)] hover:brightness-110 transition active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    {isAr ? 'فتح قائمة الألعاب (محظوظ)' : 'Open Games Sheet'}
                  </button>
                </div>

                {lastRes && (
                  <div className="rounded-2xl border border-white/10 bg-[#140D21] p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl">{lastRes.emoji}</span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">
                          {isAr ? `آخر نتيجة (جولة #${lastRes.round}): ${lastRes.nameAr}` : `Last (#${lastRes.round}): ×${lastRes.multiplier}`}
                        </p>
                        <p className="text-[10px] text-[#FDE68A]">×{lastRes.multiplier} · {lastRes.rankings.length} {isAr ? 'لاعب' : 'players'}</p>
                      </div>
                    </div>
                    <Trophy className="h-4 w-4 text-[#D4AF37] shrink-0" />
                  </div>
                )}

                <div className="rounded-2xl border border-white/10 bg-[#140D21] p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FDE68A]">
                    <Crown className="h-3.5 w-3.5" />
                    <span>{isAr ? 'أفضل اللاعبين بالريش' : 'Top Feathers Leaders'}</span>
                  </div>
                  {(greedyState?.leaderboard.length || 0) === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2 text-center">
                      {isAr ? 'كن أول من يشارك في الجولة الحالية!' : 'Be the first to join!'}
                    </p>
                  ) : (
                    greedyState!.leaderboard.slice(0, 3).map((entry, idx) => (
                      <div key={entry.uid} className="flex items-center justify-between gap-2 text-xs rounded-lg bg-black/25 px-2.5 py-1.5">
                        <span className="truncate font-semibold text-white">
                          #{idx + 1} · {entry.displayName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#FDE68A] shrink-0">
                          <Feather className="h-3 w-3" />
                          {entry.totalFeathers.toLocaleString('en-US')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
          </div>
        </div>
      )}

      {/* Greedy Cat / Farm Wheel moved to bottom-nav Games Hub */}

      {/* Room Custom Image Upload Modal */}
      {showImageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#D4AF37]/40 bg-[#120E09] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">{isAr ? 'تحديث صورة وخلفية الغرفة' : 'Update Room Cover Image'}</h2>
              <button onClick={() => setShowImageModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="w-full min-h-[88px] rounded-2xl border-2 border-dashed border-[#D4AF37]/60 bg-[#9A6B16]/10 hover:bg-[#9A6B16]/20 flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#FDE68A] cursor-pointer p-4 text-center">
              <ImagePlus className="h-6 w-6 text-[#FDE68A]" />
              <span>{isAr ? 'اضغط لاختيار صورة من هاتفك أو جهازك' : 'Tap to upload image from device'}</span>
              <input type="file" accept="image/*" onChange={handleRoomImageFile} className="hidden" />
            </label>

            <form onSubmit={handleRoomImageUrlSubmit} className="space-y-2">
              <label className="block text-[11px] text-slate-400">{isAr ? 'أو الصق رابط صورة مباشر (https://)' : 'Or paste direct image URL'}</label>
              <div className="flex gap-2">
                <input
                  value={roomImgUrlInput}
                  onChange={(e) => setRoomImgUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-h-[40px] rounded-xl border border-white/12 bg-[#060504] px-3 text-xs text-white"
                />
                <button type="submit" className="min-h-[40px] rounded-xl bg-[#D4AF37] px-4 text-xs font-extrabold text-[#060504]">
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mic Seat Profile Card & Action Sheet (عند الضغط على شخص يظهر ملفه الشخصي داخل الميك وزر الهدية ومقدار الدعم) */}
      {micActionSeatIdx !== null && (() => {
        const seat = room.seats.find((s) => s.index === micActionSeatIdx);
        if (!seat) return null;
        const occupied = Boolean(seat.userId);
        const isMe = seat.userId === myUid;
        const frame = AVATAR_FRAMES.find((f) => f.id === seat.frameId) || AVATAR_FRAMES[0];
        const serverSup = Number((seat.userId && room.seatSupport?.[seat.userId]) || 0);
        const sentByMe = seat.userId ? (mySentByUser[seat.userId] || 0) : 0;
        const displaySup = Math.max(serverSup, sentByMe);
        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4" onClick={() => setMicActionSeatIdx(null)}>
            <div className="w-full max-w-sm rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#1C150C] to-[#0A0805] p-5 space-y-4 shadow-[0_0_50px_rgba(0,0,0,0.65)]" onClick={(e) => e.stopPropagation()}>
              {occupied && seat.userId ? (
                <>
                  {/* In-Room Member Mini-Profile Header */}
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className={`relative h-20 w-20 rounded-full ${frame.ringClass} bg-[#060504] p-0.5`}>
                      {(() => {
                        const modalAvatar =
                          seat.avatarUrl ||
                          (seat.userId ? room.members.find((m) => m.userId === seat.userId)?.avatarUrl : '') ||
                          (seat.userId && seat.userId === myUid ? profile?.avatarUrl : '') ||
                          '';
                        return modalAvatar ? (
                          <MediaAvatar
                            src={modalAvatar}
                            alt={seat.displayName || ''}
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full rounded-full bg-gradient-to-br from-[#9A6B16] to-[#281B09] flex items-center justify-center text-2xl font-black text-white">
                            {(seat.displayName || 'م').slice(0, 1)}
                          </div>
                        );
                      })()}
                      <span
                        className={`absolute bottom-0 end-0 h-6 w-6 rounded-full border-2 border-[#0A0805] flex items-center justify-center ${
                          seat.isMuted ? 'bg-rose-600 text-white' : 'bg-emerald-500 text-white'
                        }`}
                      >
                        {seat.isMuted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white">{seat.displayName}</h3>
                      <p className="text-[11px] text-[#FDE68A] font-bold">
                        {seat.role === 'owner' ? (isAr ? 'مالك الروم' : 'Owner') : seat.role === 'mod' ? (isAr ? 'مشرف' : 'Mod') : (isAr ? 'عضو' : 'Member')}
                        {' · '}Lv.{seat.level}
                        {seat.vipLevel > 0 ? ` · VIP ${seat.vipLevel}` : ''}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {isAr ? `المقعد #${seat.index + 1}` : `Seat #${seat.index + 1}`} · ID: {seat.userId.slice(0, 10)}
                      </p>
                    </div>

                    {/* Support & Gifts Received Badges */}
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-mono font-black text-[#FDE68A]">
                        <Trophy className="h-3.5 w-3.5 text-[#D4AF37]" />
                        {isAr ? `الدعم: ${formatCompactCoins(displaySup)}` : `Support: ${formatCompactCoins(displaySup)}`}
                      </span>
                      {sentByMe > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/50 bg-pink-500/15 px-3 py-1 text-[11px] font-mono font-black text-pink-200">
                          <Gift className="h-3 w-3" />
                          {isAr ? `أرسلت له: ${formatCompactCoins(sentByMe)}` : `You sent: ${formatCompactCoins(sentByMe)}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Primary Action Row: Send Gift + Open Full Profile */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.tap();
                        setIsGroupGift(false);
                        setSelectedRecipient(seat.userId!);
                        setMicActionSeatIdx(null);
                        setShowGiftDrawer(true);
                      }}
                      className="min-h-[44px] rounded-2xl bg-gradient-to-l from-[#B45309] to-[#D4AF37] text-[#060504] text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-lg hover:brightness-110 transition"
                    >
                      <Gift className="h-4 w-4" />
                      <span>{isAr ? 'إرسال هدية' : 'Send Gift'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.tap();
                        const uid = seat.userId!;
                        setMicActionSeatIdx(null);
                        onOpenUserProfile?.(uid);
                      }}
                      className="min-h-[44px] rounded-2xl border border-[#D4AF37]/50 bg-[#281B09]/80 hover:bg-[#5C3B08] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <UserCheck className="h-4 w-4 text-[#FDE68A]" />
                      <span>{isAr ? 'الملف الشخصي' : 'Profile'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-center text-sm font-black text-[#FDE68A] pb-1">
                  {isAr ? `مقعد المايك #${seat.index + 1}` : `Mic Seat #${seat.index + 1}`}
                </p>
              )}

              {/* Contextual Controls */}
              <div className="space-y-2">
                {!occupied && !seat.isLocked && (
                  <button
                    onClick={() => {
                      onTakeSeat(seat.index);
                      setMicActionSeatIdx(null);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-[#9A6B16] hover:bg-[#C58E22] text-xs font-extrabold text-white transition"
                  >
                    {isAr ? 'صعود المايك' : 'Take Mic'}
                  </button>
                )}
                {(isMe || (isPrivileged && occupied)) && (
                  <button
                    onClick={() => {
                      if (isMe) onToggleMic();
                      else if (seat.userId) onMuteUser(seat.userId, !seat.isMuted);
                      setMicActionSeatIdx(null);
                    }}
                    className="w-full min-h-[42px] rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition"
                  >
                    {seat.isMuted
                      ? isAr ? 'فتح الميكروفون' : 'Unmute Mic'
                      : isAr ? 'كتم الميكروفون' : 'Mute Mic'}
                  </button>
                )}
                {isMe && (
                  <button
                    onClick={() => {
                      onLeaveSeat();
                      setMicActionSeatIdx(null);
                    }}
                    className="w-full min-h-[42px] rounded-2xl bg-rose-500/20 hover:bg-rose-500/35 text-xs font-bold text-rose-200 transition"
                  >
                    {isAr ? 'نزول من المايك' : 'Leave Seat'}
                  </button>
                )}
                {isPrivileged && occupied && !isMe && seat.userId && seat.userId !== room.ownerId && (isOwner || (seat.role !== 'mod' && seat.role !== 'co-owner')) && (
                  <div className="space-y-2">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          const isAlreadyMod = seat.role === 'mod' || seat.role === 'co-owner';
                          onAssignMod(seat.userId!, 'mod', isAlreadyMod ? 'remove' : 'assign');
                          setMicActionSeatIdx(null);
                        }}
                        className="w-full min-h-[40px] rounded-2xl bg-purple-600/30 border border-purple-400/40 hover:bg-purple-600/50 text-xs font-bold text-purple-100 transition"
                      >
                        {seat.role === 'mod' || seat.role === 'co-owner'
                          ? isAr ? 'إلغاء صلاحية المسؤول' : 'Remove Moderator'
                          : isAr ? 'تعيين كمسؤول للغرفة' : 'Assign Moderator'}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onKickUser(seat.userId!, false, false);
                        setMicActionSeatIdx(null);
                      }}
                      className="w-full min-h-[40px] rounded-2xl bg-amber-500/20 hover:bg-amber-500/35 text-xs font-bold text-amber-200 transition"
                    >
                      {isAr ? 'إنزال من المايك' : 'Remove from Seat'}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          onKickUser(seat.userId!, false, true);
                          setMicActionSeatIdx(null);
                        }}
                        className="min-h-[40px] rounded-2xl bg-orange-500/20 hover:bg-orange-500/35 text-xs font-bold text-orange-200 transition"
                      >
                        {isAr ? 'طرد من الروم' : 'Kick Room'}
                      </button>
                      <button
                        onClick={() => {
                          onKickUser(seat.userId!, true, true);
                          setMicActionSeatIdx(null);
                        }}
                        className="min-h-[40px] rounded-2xl bg-rose-600/30 border border-rose-500/40 hover:bg-rose-600/50 text-xs font-bold text-rose-200 transition"
                      >
                        {isAr ? 'طرد أبدي' : 'Permanent Ban'}
                      </button>
                    </div>
                  </div>
                )}
                {isPrivileged && (
                  <button
                    onClick={() => {
                      onToggleSeatLock(seat.index);
                      setMicActionSeatIdx(null);
                    }}
                    className="w-full min-h-[42px] rounded-2xl bg-white/8 hover:bg-[#D4AF37]/25 text-xs font-bold text-[#FDE68A] transition"
                  >
                    {seat.isLocked ? (isAr ? 'فتح قفل الميك' : 'Unlock Seat') : isAr ? 'قفل الميك' : 'Lock Seat'}
                  </button>
                )}
                <button
                  onClick={() => setMicActionSeatIdx(null)}
                  className="w-full min-h-[40px] rounded-2xl border border-white/10 bg-black/40 text-xs font-bold text-slate-300 hover:bg-white/5"
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* In-Room Lucky Mini-Games Bottom Sheet (محظوظ — Royal Ivory-Crimson-Gold matching mockup) */}
      {showMiniGamesDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#2A0610]/45"
          onClick={() => setShowMiniGamesDrawer(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[28px] bg-gradient-to-b from-[#FFFDF8]/96 via-[#FCEFD8]/96 to-[#F5DEC0]/98 backdrop-blur-md px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[58dvh] flex flex-col border-t-2 border-[#E8C56E] shadow-[0_-14px_40px_rgba(74,11,28,0.45)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-[#C89222]/55 shrink-0" />
            <div className="flex items-center justify-between pb-3 px-1 shrink-0 border-b border-[#D4AF37]/30 mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-[#5C0D22] tracking-wide">
                  {isAr ? 'محظوظ' : 'Lucky'}
                </h2>
                <span className="rounded-full bg-gradient-to-b from-[#8E1833] to-[#520918] border border-[#FFE28A]/70 px-2 py-0.5 text-[9px] font-black text-[#FFE89A]">
                  8 ITEMS
                </span>
              </div>
              <div className="flex items-center gap-2">
                {onOpenGamesHub && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.tap();
                      setShowMiniGamesDrawer(false);
                      onOpenGamesHub();
                    }}
                    className="rounded-full border border-[#D4AF37]/60 bg-white px-2.5 py-1 text-[11px] font-black text-[#6E142C] hover:bg-[#FFF5E2]"
                  >
                    {isAr ? 'المزيد' : 'More'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMiniGamesDrawer(false)}
                  className="h-8 w-8 rounded-full border border-[#D4AF37]/50 bg-white flex items-center justify-center text-[#6E142C] hover:bg-[#FFF5E2]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain grid grid-cols-4 gap-x-2.5 gap-y-4 pb-2" dir="ltr">
              {ROOM_MINI_GAMES.map((mg, idx) => (
                <button
                  key={`${mg.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setShowMiniGamesDrawer(false);
                    if (mg.id === 'greedy-cat') {
                      onSyncGreedy();
                      setActiveRoomGameId('greedy-cat');
                    } else if (mg.id === 'carrom') {
                      setActiveRoomGameId('carrom');
                    } else if (onPlayMiniGame) {
                      onRefreshMiniGames?.();
                      setActiveRoomGameId(mg.id);
                    } else {
                      onOpenGamesHub?.();
                    }
                  }}
                  className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition focus:outline-none"
                >
                  <div
                    className={`relative h-[60px] w-[60px] min-[390px]:h-[64px] min-[390px]:w-[64px] ${
                      mg.roundedSquare ? 'rounded-[18px]' : 'rounded-2xl'
                    } border-2 border-[#E8C56E]/80 bg-gradient-to-br ${mg.tileBg} flex items-center justify-center shadow-[0_6px_18px_rgba(74,11,28,0.28)] group-hover:scale-105 transition overflow-hidden`}
                  >
                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent" />
                    {mg.accentEmoji && (
                      <span className="pointer-events-none absolute top-1 right-1 text-xs leading-none drop-shadow">
                        {mg.accentEmoji}
                      </span>
                    )}
                    <span className="relative text-[30px] leading-none drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]">
                      {mg.emoji}
                    </span>
                    {mg.tagText && (
                      <span className="pointer-events-none absolute bottom-0.5 inset-x-1 rounded bg-[#4A0B1C]/85 border border-[#FFE28A]/45 px-1 text-[7.5px] font-black tracking-tight text-[#FFE89A] leading-tight truncate uppercase">
                        {mg.tagText}
                      </span>
                    )}
                  </div>
                  <span className="w-full px-0.5 text-[11px] font-black text-[#4A0B1C] leading-tight truncate">
                    {isAr ? mg.nameAr : mg.nameEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active In-Room Game Overlay (closing returns directly to the exact same room!) */}
      {activeRoomGameId && (
        <div
          className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setActiveRoomGameId(null)}
        >
          <div
            className="w-full max-w-[420px] max-h-[90dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            {activeRoomGameId === 'lucky-box' && (
              <div className="mb-2 mx-2 flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/40 bg-[#120D0A]/92 px-3 py-2 text-xs">
                <span className="font-bold text-[#FDE68A]">
                  {isAr ? 'صندوق الحظ · أرسل حقيبة حظ للغرفة' : 'Lucky Box · Room Bag'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoomGameId(null);
                    setShowLuckyBagModal(true);
                  }}
                  className="rounded-xl bg-gradient-to-l from-[#B91C1C] to-[#D4AF37] px-3 py-1 text-[11px] font-black text-white shrink-0"
                >
                  🧧 {isAr ? 'إرسال حقيبة' : 'Drop Bag'}
                </button>
              </div>
            )}

            {activeRoomGameId === 'greedy-cat' ? (
              <GreedyCatGame
                lang={lang}
                profile={profile}
                wallet={wallet}
                liveState={greedyState}
                clockOffsetMs={greedyClockOffset}
                latestResult={greedyLatestResult}
                roomId={room.id}
                compactModal
                onClose={() => setActiveRoomGameId(null)}
                onPlaceBet={onPlaceGreedyBet}
                onClearBet={onClearGreedyBet}
                onSavePlayerName={onSaveGreedyName}
                onRequestSync={onSyncGreedy}
                onSignIn={onSignIn}
              />
            ) : activeRoomGameId === 'fruit' ? (
              <FruitGame
                compactModal
                lang={lang}
                profile={profile}
                wallet={wallet}
                authedFetch={authedFetch}
                onWalletUpdated={onWalletUpdated}
                onClose={() => setActiveRoomGameId(null)}
                onSignIn={onSignIn}
              />
            ) : activeRoomGameId === 'cars' ? (
              <CarsGame
                compactModal
                lang={lang}
                profile={profile}
                wallet={wallet}
                authedFetch={authedFetch}
                onWalletUpdated={onWalletUpdated}
                onClose={() => setActiveRoomGameId(null)}
                onSignIn={onSignIn}
              />
            ) : activeRoomGameId === 'carrom' ? (
              <div className="rounded-3xl border border-amber-400/35 bg-[#081120] p-3">
                <CarromGame
                  lang={lang}
                  roomId={room.id}
                  currentUid={profile?.uid}
                  activeMatch={carromMatch}
                  onCarromAction={onCarromAction}
                />
              </div>
            ) : onPlayMiniGame ? (
              <MiniGameArena
                gameId={activeRoomGameId}
                lang={lang}
                profile={profile}
                wallet={wallet}
                serverState={miniGamesState || null}
                compactModal
                onExit={() => setActiveRoomGameId(null)}
                onPlay={onPlayMiniGame}
                onSignIn={onSignIn}
                onRefreshState={() => onRefreshMiniGames?.()}
              />
            ) : null}
          </div>
        </div>
      )}

      {/* Translucent Dark Gift & Bag Bottom Sheet (الحقيبة / هدية / VIP / CP / خصم / بلد / خاص — 4 columns matching reference) */}
      {showGiftDrawer && (() => {
        const legacyDeletedVideoIds = new Set(['vid-dragon', 'vid-palace', 'vid-car', 'vid-fireworks']);
        const mergedMap = new Map<string, GiftItem>();
        for (const g of [...(gifts || []), ...GIFTS_CATALOG]) {
          if (legacyDeletedVideoIds.has(g.id)) continue;
          if (!mergedMap.has(g.id)) mergedMap.set(g.id, g);
        }
        const allGifts = Array.from(mergedMap.values());
        const tabs: Array<{ id: typeof giftTab; ar: string; en: string }> = [
          { id: 'gift', ar: 'هدية', en: 'Gift' },
          { id: 'cp', ar: 'CP', en: 'CP' },
          { id: 'discount', ar: 'هدية الحظ', en: 'Lucky' },
          { id: 'vip', ar: 'VIP', en: 'VIP' },
          { id: 'video', ar: 'فيديو', en: 'Video' },
          { id: 'bag', ar: 'الحقيبة', en: 'Bag' },
          { id: 'country', ar: 'بلد', en: 'Country' },
          { id: 'special', ar: 'خاص', en: 'Special' },
        ];
        const bagItems: Array<{ id: string; name: string; sub: string; emoji: string; gift?: GiftItem }> = [
          ...(AVATAR_FRAMES || []).slice(0, 6).map((f) => ({
            id: `frame-${f.id}`,
            name: isAr ? f.nameAr : f.nameEn,
            sub: profile?.frameId === f.id ? (isAr ? 'مُجهّز' : 'Equipped') : (isAr ? 'إطار' : 'Frame'),
            emoji: '💠',
          })),
          ...(ENTRANCE_EFFECTS || []).slice(0, 4).map((e) => ({
            id: `entry-${e.id}`,
            name: isAr ? e.nameAr : e.nameEn,
            sub: profile?.entranceId === e.id ? (isAr ? 'مُفعّل' : 'Active') : (isAr ? 'دخولية' : 'Entry'),
            emoji: '✨',
          })),
          ...allGifts.slice(0, 6).map((g) => ({
            id: `bag-gift-${g.id}`,
            name: isAr ? g.nameAr : g.nameEn,
            sub: formatCompactCoins(g.priceCoins),
            emoji: g.emoji || '🎁',
            gift: g,
          })),
        ];
        const filteredGifts = allGifts.filter((g) => {
          if (giftTab === 'gift') return ['classic', 'royal', 'luxury', 'legendary', 'romantic', 'occasion'].includes(g.category);
          if (giftTab === 'vip') return g.category === 'vip' || Boolean(g.designedForId) || (g.vipLevel || 0) > 0;
          if (giftTab === 'video') return g.category === 'video';
          return g.category === giftTab;
        });
        const selectedGiftObj = filteredGifts.find((g) => g.id === selectedGiftId) || filteredGifts[0] || allGifts[0];
        const qtyOptions = [1, 10, 66, 99, 188, 520];
        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35" onClick={() => setShowGiftDrawer(false)}>
            <div
              className="w-full max-w-lg rounded-t-[26px] border-t border-[#D4AF37]/35 bg-[#0A1324]/95 backdrop-blur-md px-3.5 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] max-h-[62dvh] flex flex-col gap-2.5 shadow-[0_-12px_40px_rgba(0,0,0,0.7)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto h-1 w-9 rounded-full bg-[#D4AF37]/40 shrink-0" />
              {/* Header: VIP + Balance + Close */}
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full border border-[#D4AF37]/55 bg-[#1B2542] px-2.5 py-0.5 font-mono text-[10px] font-black text-[#FDE68A]">
                    VIP{Math.min(9, Math.max(1, profile?.vipLevel || 1))}
                  </span>
                  <span className="text-xs font-mono font-bold text-[#FDE68A] tabular-nums">
                    💎 {wallet ? formatCompactCoins(wallet.balance) : '0'}
                  </span>
                </div>
                <button
                  onClick={() => setShowGiftDrawer(false)}
                  className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-white/10 text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Tabs including الحقيبة / فيديو / هدية الحظ */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
                {tabs.map((tb) => (
                  <button
                    key={tb.id}
                    onClick={() => {
                      sfx.tap();
                      setGiftTab(tb.id);
                    }}
                    className={`min-h-[34px] shrink-0 rounded-full px-3 text-[11px] font-extrabold transition whitespace-nowrap ${
                      giftTab === tb.id
                        ? 'bg-gradient-to-l from-[#D4AF37] to-[#B45309] text-[#070D19]'
                        : 'text-white/80 hover:text-white bg-white/8'
                    }`}
                  >
                    {isAr ? tb.ar : tb.en}
                  </button>
                ))}
              </div>

              {/* 4-Column Translucent Grid (Bag OR Gifts) */}
              {giftTab === 'bag' ? (
                <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-4 gap-x-2 gap-y-3.5 pb-1">
                  {bagItems.map((item) => {
                    const bagGift = item.gift;
                    const active = Boolean(bagGift && selectedGiftObj?.id === bagGift.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          sfx.tap();
                          if (bagGift) {
                            setSelectedGiftId(bagGift.id);
                            setGiftTab('gift');
                          } else {
                            showToast(isAr ? `${item.name} · ${item.sub}` : `${item.name}`);
                          }
                        }}
                        className="flex flex-col items-center gap-1 text-center active:scale-95 transition"
                      >
                        <div
                          className={`h-[56px] w-[56px] rounded-2xl border flex items-center justify-center ${
                            active
                              ? 'border-[#FDE68A] bg-[#D4AF37]/20'
                              : 'border-white/12 bg-white/8'
                          }`}
                        >
                          {bagGift ? (
                            <GiftIcon gift={bagGift} size="sm" />
                          ) : (
                            <span className="text-2xl leading-none">{item.emoji}</span>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-white truncate max-w-full leading-tight">
                          {item.name}
                        </p>
                        <p className="text-[9px] font-mono text-[#FDE68A] truncate max-w-full leading-none">
                          {item.sub}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-4 gap-x-2 gap-y-3 pb-0.5">
                    {filteredGifts.map((gift) => {
                      const active = selectedGiftObj?.id === gift.id;
                      return (
                        <button
                          key={gift.id}
                          onClick={() => {
                            sfx.tap();
                            setSelectedGiftId(gift.id);
                          }}
                          className="flex flex-col items-center gap-1 text-center active:scale-95 transition"
                        >
                          <div
                            className={`h-[56px] w-[56px] rounded-2xl border flex items-center justify-center transition ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37]/20 shadow-[0_0_14px_rgba(212,175,55,0.35)]'
                                : 'border-white/10 bg-white/6 hover:border-[#D4AF37]/45'
                            }`}
                          >
                            <GiftIcon gift={gift} size="sm" />
                          </div>
                          <p className="text-[10px] font-bold text-white truncate max-w-full leading-tight">
                            {isAr ? gift.nameAr : gift.nameEn}
                          </p>
                          <p className="font-mono text-[9px] text-[#FDE68A] tabular-nums leading-none">
                            {formatCompactCoins(gift.priceCoins)} 💎
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Send Bar */}
                  <div className="pt-2 border-t border-white/10 space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={isGroupGift ? '__ALL__' : selectedRecipient}
                        onChange={(e) => {
                          if (e.target.value === '__ALL__') {
                            setIsGroupGift(true);
                          } else {
                            setIsGroupGift(false);
                            setSelectedRecipient(e.target.value);
                          }
                        }}
                        className="flex-1 min-w-0 min-h-[34px] rounded-xl border border-white/15 bg-black/55 px-2.5 text-[11px] text-white"
                      >
                        <option value="ROOM_HOST">{isAr ? `المضيف (${room.ownerName})` : `Host (${room.ownerName})`}</option>
                        <option value="__ALL__">{isAr ? 'الكل على الميكروفون' : 'All on Mic'}</option>
                        {room.seats
                          .filter((s) => s.userId && s.userId !== myUid)
                          .map((s) => (
                            <option key={s.index} value={s.userId!}>
                              {s.displayName} ({isAr ? 'مقعد' : 'Seat'} {s.index + 1})
                            </option>
                          ))}
                      </select>

                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                        {qtyOptions.slice(0, 4).map((q) => (
                          <button
                            key={q}
                            onClick={() => setGiftQty(q)}
                            className={`min-h-[30px] rounded-lg px-2 font-mono text-[10px] font-bold border ${
                              giftQty === q ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#FDE68A]' : 'border-white/12 bg-black/45 text-slate-300'
                            }`}
                          >
                            ×{q}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      disabled={giftSending || !selectedGiftObj}
                      onClick={() => selectedGiftObj && handleGiftClick(selectedGiftObj, giftQty)}
                      className="w-full min-h-[40px] rounded-xl bg-gradient-to-l from-[#9A6B16] via-[#C58E22] to-[#D4AF37] text-xs font-black text-white hover:brightness-110 transition disabled:opacity-50"
                    >
                      {giftSending
                        ? isAr ? 'جاري الإرسال...' : 'Sending...'
                        : `${isAr ? 'إرسال' : 'Send'} ${selectedGiftObj?.nameAr || ''} ×${giftQty} (${formatCompactCoins((selectedGiftObj?.priceCoins || 0) * giftQty)})`}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form onSubmit={handleReportSubmit} className="w-full max-w-md rounded-3xl border border-white/12 bg-[#120E09] p-6 space-y-4">
            <h2 className="text-base font-bold text-white">{isAr ? 'إرسال بلاغ عن الغرفة' : 'Report Room'}</h2>
            <textarea
              required
              minLength={3}
              maxLength={400}
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={isAr ? 'اشرح سبب البلاغ للإدارة...' : 'Describe the issue...'}
              className="w-full rounded-xl border border-white/12 bg-[#060504] p-3 text-sm text-white focus:border-rose-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="min-h-[40px] rounded-xl border border-white/12 px-4 text-xs text-slate-300"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-rose-600 px-5 text-xs font-bold text-white"
              >
                {isAr ? 'إرسال البلاغ' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Room Settings Modal (إعدادات المجموعة) */}
      {showSettingsModal && (
        <RoomSettingsModal
          lang={lang}
          room={room}
          isPrivileged={isPrivileged}
          onClose={() => setShowSettingsModal(false)}
          onSaveSettings={async (patch) => {
            if (!onSaveRoomSettings) return { error: 'غير متاح حالياً.' };
            return onSaveRoomSettings(room.id, patch);
          }}
          onToast={showToast}
        />
      )}

      {/* Global Broadcast Modal (إذاعة عالمية) */}
      {showBroadcastModal && (
        <GlobalBroadcastModal
          lang={lang}
          onClose={() => setShowBroadcastModal(false)}
          onSend={async (text) => {
            if (!profile) { onSignIn(); return { error: 'سجّل الدخول أولاً.' }; }
            if (!onSendGlobalBroadcast) return { error: 'غير متاح حالياً.' };
            return onSendGlobalBroadcast(room.id, text);
          }}
          onToast={showToast}
        />
      )}

      {/* Gather Users Modal (تجميع المستخدمون) */}
      {showGatherModal && (
        <GatherUsersModal
          lang={lang}
          roomTitle={room.title}
          onClose={() => setShowGatherModal(false)}
          onSend={async () => {
            if (!profile) { onSignIn(); return { error: 'سجّل الدخول أولاً.' }; }
            if (!onSendGatherUsers) return { error: 'غير متاح حالياً.' };
            return onSendGatherUsers(room.id);
          }}
          onToast={showToast}
        />
      )}

      {/* Lucky Bag Modal (حقيبة الحظ) */}
      {showLuckyBagModal && (
        <LuckyBagModal
          lang={lang}
          wallet={wallet}
          onClose={() => setShowLuckyBagModal(false)}
          onSend={async (scope, amount, count) => {
            if (!profile) { onSignIn(); return { error: 'سجّل الدخول أولاً.' }; }
            if (!onSendLuckyBag) return { error: 'غير متاح حالياً.' };
            return onSendLuckyBag(room.id, scope, amount, count);
          }}
          onToast={showToast}
        />
      )}

      {/* Rocket Event Modal (الصاروخ) */}
      {showRocketModal && (
        <RocketEventModal
          lang={lang}
          progress={room.rocketProgress || 0}
          onClose={() => setShowRocketModal(false)}
          onBoost={() => {
            setShowRocketModal(false);
            setShowGiftDrawer(true);
          }}
          onQuickBoost={
            onBoostRocket
              ? async () => {
                  const res = await onBoostRocket(room.id);
                  if (res.error) showToast(res.error);
                  else if (res.launched) {
                    setShowRocketModal(false);
                    showToast(isAr ? '🚀 تم إطلاق الصاروخ الملكي بنجاح!' : '🚀 Rocket Launched!');
                  } else {
                    showToast(isAr ? `ارتفع الصاروخ إلى ${res.rocketProgress ?? 0}%!` : `Rocket at ${res.rocketProgress ?? 0}%!`);
                  }
                }
              : undefined
          }
        />
      )}

      {/* Room Trophy & Supporters Leaderboard Modal (كؤوس الغرفة) */}
      {showTrophyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setShowTrophyModal(false)}
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#D4AF37]/45 bg-[#130F0A] p-5 space-y-4 shadow-[0_0_50px_rgba(212,175,55,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#FDE68A]" />
                <h3 className="text-base font-black text-white">
                  {isAr ? 'كؤوس وداعمي الغرفة' : 'Room Trophies & Supporters'}
                </h3>
              </div>
              <button onClick={() => setShowTrophyModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-l from-[#2A1846] to-[#110D08] p-4 text-center">
              <p className="text-xs text-[#FDE68A]">{isAr ? 'إجمالي كؤوس الدعم داخل هذه الغرفة' : 'Total Room Trophy Coins'}</p>
              <p className="mt-1 font-mono text-2xl font-black text-white tabular-nums">
                {formatCompactCoins(room.trophyTotal || String(room.groupSupportTotal || 0))}
              </p>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(!room.supporters || room.supporters.length === 0) ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  {isAr ? 'لم يتم إرسال دعم داخل هذه الغرفة بعد. كن أول داعم!' : 'No support sent in this room yet.'}
                </p>
              ) : (
                room.supporters.map((s, idx) => (
                  <div
                    key={s.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#090705] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                          idx === 0
                            ? 'bg-[#D4AF37] text-[#060504]'
                            : idx === 1
                              ? 'bg-slate-300 text-[#060504]'
                              : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{s.displayName}</span>
                    </div>
                    <span className="font-mono text-xs font-black text-[#FDE68A] shrink-0">
                      🏆 {formatCompactCoins(s.total)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowTrophyModal(false);
                setShowGiftDrawer(true);
              }}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-l from-[#B45309] to-[#D4AF37] text-xs font-black text-[#060504]"
            >
              {isAr ? 'أرسل هدية لدعم الغرفة' : 'Send Gift to Support Room'}
            </button>
          </div>
        </div>
      )}

      {/* Categorized Emoji & Sticker Drawer */}
      {showStickerDrawer && (
        <StickerDrawerModal
          lang={lang}
          onClose={() => setShowStickerDrawer(false)}
          onPick={(sticker) => {
            if (!profile) { onSignIn(); return; }
            onSendChat(sticker, { sticker });
          }}
        />
      )}

      {/* Invite Friends Sheet (ادعو أصدقاء) */}
      {showInviteModal && (
        <InviteFriendsModal
          lang={lang}
          room={room}
          onClose={() => setShowInviteModal(false)}
          onToast={showToast}
        />
      )}

      {/* Room Profile Card Sheet (بطاقة المجموعة — تفتح عند الضغط على اسم الغرفة أو صورتها) */}
      {showRoomProfileCard && (
        <RoomProfileCardModal
          lang={lang}
          room={room}
          userRole={isOwner ? 'owner' : myMember?.role === 'co-owner' ? 'co-owner' : myMember?.role === 'mod' ? 'mod' : 'member'}
          isPrivileged={isPrivileged}
          onClose={() => setShowRoomProfileCard(false)}
          onOpenSettings={() => setShowSettingsModal(true)}
          onOpenColors={() => setShowThemeBar(true)}
          onOpenInvite={() => setShowInviteModal(true)}
          onOpenBoost={() => setShowRocketModal(true)}
        />
      )}

      {/* Basic Tools Drawer (الأدوات الأساسية) */}
      {showToolsDrawer && (
        <BasicToolsDrawer
          lang={lang}
          noiseSuppression={effectivePrefs.noiseSuppressionEnabled}
          onClose={() => setShowToolsDrawer(false)}
          onGather={() => setShowGatherModal(true)}
          onBroadcast={() => setShowBroadcastModal(true)}
          onMusic={() => {
            setPanelTab('music');
            setShowRoomSheet(true);
          }}
          onInvite={() => setShowInviteModal(true)}
          onEffects={() => setShowEffectsModal(true)}
          onClearChat={() => {
            setChatClearedAt(new Date().toISOString());
            showToast(isAr ? 'تم تنظيف المحادثة على شاشتك.' : 'Chat cleared locally.');
          }}
          onToggleNoise={() => {
            const next = !effectivePrefs.noiseSuppressionEnabled;
            updatePrefs({ noiseSuppressionEnabled: next });
            showToast(isAr ? (next ? 'تم تفعيل تخفيض الضوضاء' : 'تم إيقاف تخفيض الضوضاء') : next ? 'Noise cut ON' : 'Noise cut OFF');
          }}
          onRocket={() => setShowRocketModal(true)}
          onLuckyBag={() => setShowLuckyBagModal(true)}
          onColors={() => setShowThemeBar(true)}
          onSettings={() => setShowSettingsModal(true)}
        />
      )}

      {/* Effects Toggle Panel (تأثير) */}
      {showEffectsModal && (
        <EffectsToggleModal
          lang={lang}
          prefs={effectivePrefs}
          onUpdatePrefs={updatePrefs}
          onClose={() => setShowEffectsModal(false)}
        />
      )}

      {/* Minimize / Exit Room 2-Circle Dialog (يحفظ / مخرج) */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6"
          onClick={() => setShowExitConfirm(false)}
        >
          <div className="flex flex-col items-center gap-7" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setShowExitConfirm(false);
                if (onMinimize) onMinimize();
              }}
              className="flex flex-col items-center gap-2.5 group"
            >
              <span className="h-20 w-20 rounded-full bg-gradient-to-br from-[#D4AF37] to-[#9A6B16] border-2 border-[#FDE68A]/60 shadow-[0_0_40px_rgba(212,175,55,0.65)] flex items-center justify-center text-white group-hover:scale-105 transition">
                <Minimize2 className="h-8 w-8" />
              </span>
              <span className="text-base font-black text-white">{isAr ? 'يحفظ' : 'Minimize'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.tap();
                setShowExitConfirm(false);
                onLeave();
              }}
              className="flex flex-col items-center gap-2.5 group"
            >
              <span className="h-20 w-20 rounded-full bg-gradient-to-br from-[#C58E22] to-[#581C87] border-2 border-white/25 shadow-[0_0_30px_rgba(245,184,46,0.45)] flex items-center justify-center text-white group-hover:scale-105 transition">
                <Power className="h-8 w-8" />
              </span>
              <span className="text-base font-black text-white">{isAr ? 'مخرج' : 'Exit'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
