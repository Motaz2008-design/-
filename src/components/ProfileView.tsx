import React, { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Check,
  Copy,
  Crown,
  Edit3,
  Globe,
  Heart,
  ImagePlus,
  Lock,
  LogOut,
  MessageCircle,
  Radio,
  Save,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  AVATAR_FRAMES,
  BRAND_ASSETS,
  COUNTRIES,
  ENTRANCE_EFFECTS,
  formatCoins,
  MEDALS_CATALOG,
} from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressRoomImage } from '../lib/imageUtils';
import { isSfxEnabled, setSfxEnabled, sfx } from '../lib/sound';
import { getEffectiveVipLevel, getVipRemainingLabel, getVipTierMeta } from '../lib/vip';
import { CustomProfileEntrance } from './CustomProfileEntrance';
import { LevelsProgressView } from './LevelsProgressView';
import { MediaAvatar } from './MediaAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import { RoyalBadgesModal } from './RoyalBadgesModal';
import type { RoomSummary } from '../hooks/useVoiceRoom';
import type { CustomCosmeticItem, Language, MomentPost, PhoneAccountSlot, SubView, UserProfile, WalletSummary } from '../types';

interface ProfileViewProps {
  lang: Language;
  onToggleLang: () => void;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  moments?: MomentPost[];
  allRooms?: RoomSummary[];
  followedRoomIds?: string[];
  recentRoomIds?: string[];
  joinedRoomIds?: string[];
  phoneAccounts?: PhoneAccountSlot[];
  activeAccountSlot?: 1 | 2 | 3;
  onSwitchAccountSlot?: (slot: 1 | 2 | 3) => Promise<void>;
  onCreateAccountSlot?: (displayName: string) => Promise<{ ok?: boolean; error?: string }>;
  onDeleteAccountSlot?: (slot: 2 | 3) => Promise<{ ok?: boolean; error?: string }>;
  onToggleFollowRoom?: (roomId: string) => void;
  onJoinRoom?: (roomId: string) => void;
  onOpenExchange?: (amount: string) => Promise<{ ok?: boolean; error?: string; credited?: string }>;
  onProfileUpdated: (patch: Partial<UserProfile>) => void;
  onSyncIdentity?: (patch: { displayName?: string; avatarUrl?: string }) => Promise<{ ok?: boolean; error?: string; avatarUrl?: string; displayName?: string }>;
  onUploadAvatar?: (file: File) => Promise<{ ok?: boolean; error?: string; avatarUrl?: string }>;
  onOpenSubView: (view: SubView) => void;
  onOpenMoments?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const MOUNTS_SHOWCASE = [
  { id: 'mount-bugatti', nameAr: 'بوغاتي الأسطورة', nameEn: 'Mythic Bugatti', emoji: '🏎️', tag: 'VIP 5', gradient: 'from-[#1E3A8A] to-[#0B1224]' },
  { id: 'mount-lion', nameAr: 'الأسد الذهبي', nameEn: 'Golden Lion', emoji: '🦁', tag: 'LEGEND', gradient: 'from-[#92400E] to-[#1F1006]' },
  { id: 'mount-tiger', nameAr: 'النمر الأبيض', nameEn: 'White Tiger', emoji: '🐯', tag: 'VIP 4', gradient: 'from-[#334155] to-[#0F172A]' },
  { id: 'mount-phoenix-bike', nameAr: 'دراجة اللهب', nameEn: 'Flame Superbike', emoji: '🏍️', tag: 'RARE', gradient: 'from-[#9A3412] to-[#1C0B06]' },
  { id: 'mount-pegasus', nameAr: 'عربة الملوك', nameEn: 'Royal Carriage', emoji: '🐎', tag: 'ROYAL', gradient: 'from-[#581C87] to-[#140821]' },
  { id: 'mount-knight', nameAr: 'فارس الذهب المجنح', nameEn: 'Golden Knight', emoji: '🛡️', tag: 'VIP 4', gradient: 'from-[#713F12] to-[#190F05]' },
  { id: 'mount-lamborghini', nameAr: 'لامبورغيني ذهبية', nameEn: 'Gold Hypercar', emoji: '✨', tag: 'VIP 5', gradient: 'from-[#854D0E] to-[#1A1205]' },
  { id: 'mount-bear', nameAr: 'دب الجليد الخارق', nameEn: 'Frost Titan', emoji: '🐻‍❄️', tag: 'EPIC', gradient: 'from-[#075985] to-[#081A29]' },
  { id: 'mount-mech', nameAr: 'روبوت الصاعقة', nameEn: 'Thunder Mech', emoji: '🤖', tag: 'EVENT', gradient: 'from-[#5C3B08] to-[#120726]' },
  { id: 'mount-rolls', nameAr: 'رولز رويس القصر', nameEn: 'Palace Limo', emoji: '🚘', tag: 'VIP 3', gradient: 'from-[#1E293B] to-[#0A0F1A]' },
  { id: 'mount-jet', nameAr: 'مركبة المجرة', nameEn: 'Cosmos Cruiser', emoji: '🛸', tag: 'MYTHIC', gradient: 'from-[#312E81] to-[#0C0B22]' },
  { id: 'mount-heli', nameAr: 'هليكوبتر كبار الشخصيات', nameEn: 'VIP Helicopter', emoji: '🚁', tag: 'VIP 2', gradient: 'from-[#0F766E] to-[#06211F]' },
  { id: 'mount-falcon', nameAr: 'الصقر الذهبي', nameEn: 'Golden Falcon', emoji: '🦅', tag: 'ROYAL', gradient: 'from-[#B45309] to-[#231004]' },
  { id: 'mount-dragon', nameAr: 'تنين العاصفة', nameEn: 'Storm Dragon', emoji: '🐉', tag: 'VIP 5', gradient: 'from-[#881337] to-[#1F050D]' },
  { id: 'mount-range', nameAr: 'رينج روفر الوردية', nameEn: 'Rose Edition SUV', emoji: '🚙', tag: 'CP', gradient: 'from-[#9D174D] to-[#220612]' },
  { id: 'mount-pumpkin', nameAr: 'عربة السهرة الملكية', nameEn: 'Magic Coach', emoji: '🎃', tag: 'LIMITED', gradient: 'from-[#C2410C] to-[#240B03]' },
];

const EXTRA_PROFILE_MEDALS = [
  { id: 'dinner-500m', title: 'Dinner For All', badge: '500M', emoji: '🍽️', tone: 'from-amber-400 to-yellow-700' },
  { id: 'first-49', title: 'First Supporter', badge: 'VIP', emoji: '🦁', tone: 'from-[#D4AF37] to-[#8C5E12]' },
  { id: 'golden-lion', title: 'Golden Lion', badge: '1B', emoji: '👑', tone: 'from-emerald-400 to-amber-600' },
  { id: 'cup-champ', title: 'Cup Champion', badge: 'TOP', emoji: '🏆', tone: 'from-pink-400 to-rose-700' },
  { id: 'kiss-vip', title: 'Kiss Royal', badge: 'CP', emoji: '💋', tone: 'from-emerald-500 to-green-800' },
  { id: 'eagle-pro', title: 'Golden Eagle', badge: 'PRO', emoji: '🦅', tone: 'from-amber-500 to-red-800' },
  { id: 'candy-star', title: 'Candy Star', badge: 'FUN', emoji: '🍬', tone: 'from-yellow-400 to-orange-700' },
  { id: 'slot-hero', title: 'Game Legend', badge: 'WIN', emoji: '🎰', tone: 'from-sky-400 to-blue-800' },
  { id: 'boom-rocket', title: 'Boom Rocket', badge: 'MAX', emoji: '🚀', tone: 'from-emerald-400 to-teal-800' },
  { id: 'wedding-car', title: 'Wedding Car', badge: 'LOVE', emoji: '🚗', tone: 'from-rose-400 to-amber-600' },
  { id: 'fruit-200m', title: 'Fruit 200M', badge: '200M', emoji: '🍒', tone: 'from-orange-400 to-red-700' },
  { id: 'first-rech', title: 'First Recharge', badge: '$', emoji: '💎', tone: 'from-emerald-400 to-yellow-600' },
  { id: 'shine-50', title: 'Tafran Shine', badge: '50', emoji: '⭐', tone: 'from-[#FDE68A] to-[#9A6B16]' },
  { id: 'marry-me', title: 'Marry Me', badge: 'CP', emoji: '💍', tone: 'from-blue-400 to-indigo-800' },
];

function getCountryFlag(country: string): string {
  const c = country || '';
  if (c.includes('اليمن') || c.toLowerCase().includes('yemen')) return '🇾🇪';
  if (c.includes('السعودية') || c.toLowerCase().includes('saudi')) return '🇸🇦';
  if (c.includes('الإمارات') || c.toLowerCase().includes('uae')) return '🇦🇪';
  if (c.includes('مصر') || c.toLowerCase().includes('egypt')) return '🇪🇬';
  if (c.includes('العراق') || c.toLowerCase().includes('iraq')) return '🇮🇶';
  if (c.includes('الأردن') || c.toLowerCase().includes('jordan')) return '🇯🇴';
  if (c.includes('الكويت') || c.toLowerCase().includes('kuwait')) return '🇰🇼';
  if (c.includes('قطر') || c.toLowerCase().includes('qatar')) return '🇶🇦';
  if (c.includes('عمان') || c.toLowerCase().includes('oman')) return '🇴🇲';
  if (c.includes('البحرين') || c.toLowerCase().includes('bahrain')) return '🇧🇭';
  if (c.includes('المغرب') || c.toLowerCase().includes('morocco')) return '🇲🇦';
  return '🌍';
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  lang,
  onToggleLang,
  profile,
  wallet,
  moments = [],
  allRooms = [],
  followedRoomIds = [],
  recentRoomIds = [],
  joinedRoomIds = [],
  phoneAccounts = [],
  activeAccountSlot = 1,
  onSwitchAccountSlot,
  onCreateAccountSlot,
  onDeleteAccountSlot,
  onToggleFollowRoom,
  onJoinRoom,
  onOpenExchange,
  onProfileUpdated,
  onSyncIdentity,
  onUploadAvatar,
  onOpenSubView,
  onOpenMoments,
  onSignIn,
  onSignOut,
}) => {
  const isAr = lang === 'ar';
  const [sfxOn, setSfxOn] = useState(isSfxEnabled());
  const [profileTab, setProfileTab] = useState<'profile' | 'props' | 'moments'>('profile');
  const [roomListTab, setRoomListTab] = useState<'followed' | 'recent' | 'unfollowed' | 'joined'>('followed');
  const [exchanging, setExchanging] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showRoyalBadges, setShowRoyalBadges] = useState(false);
  const [showLevelsView, setShowLevelsView] = useState(false);
  const [newAccountName, setNewAccountName] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [avatarUrlDraft, setAvatarUrlDraft] = useState(profile?.avatarUrl || '');
  const [country, setCountry] = useState(profile?.country || 'اليمن');
  const [bio, setBio] = useState(profile?.bio || '');
  const [statusText, setStatusText] = useState(profile?.statusText || '');
  const [gender, setGender] = useState<'male' | 'female' | 'hidden'>(profile?.gender || 'hidden');
  const [age, setAge] = useState<number>(profile?.age || 24);
  const [showAge, setShowAge] = useState<boolean>(profile?.showAge ?? true);
  const [frameId, setFrameId] = useState(profile?.frameId || 'royal-purple');
  const [entranceId, setEntranceId] = useState(profile?.entranceId || 'none');
  const [showLastSeen, setShowLastSeen] = useState(profile?.showLastSeen ?? true);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>(() => {
    if (profile?.galleryPhotos && profile.galleryPhotos.length > 0) return profile.galleryPhotos;
    try {
      return JSON.parse(localStorage.getItem(`tafran_gallery_${profile?.uid || 'guest'}`) || '[]');
    } catch {
      return [];
    }
  });
  const [selectedMountId, setSelectedMountId] = useState<string>(() => {
    try {
      return localStorage.getItem('tafran_selected_mount') || MOUNTS_SHOWCASE[0].id;
    } catch {
      return MOUNTS_SHOWCASE[0].id;
    }
  });

  const [copiedId, setCopiedId] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [customFrame, setCustomFrame] = useState<CustomCosmeticItem | null>(null);
  const [activeEntrance, setActiveEntrance] = useState<CustomCosmeticItem | null>(null);

  useEffect(() => {
    const tid = profile?.tafranId;
    if (!tid) return;
    let cancelled = false;
    fetch(`/api/cosmetics/custom/${encodeURIComponent(tid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { entrance?: CustomCosmeticItem | null; frame?: CustomCosmeticItem | null } | null) => {
        if (cancelled || !data) return;
        setCustomFrame(data.frame || null);
        if (data.entrance) setActiveEntrance(data.entrance);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile?.tafranId]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setAvatarUrlDraft(profile.avatarUrl || '');
      setCountry(profile.country);
      setBio(profile.bio);
      setStatusText(profile.statusText);
      setGender(profile.gender);
      setAge(profile.age || 24);
      setShowAge(profile.showAge ?? true);
      setFrameId(profile.frameId);
      setEntranceId(profile.entranceId || 'none');
      setShowLastSeen(profile.showLastSeen);
      if (profile.galleryPhotos && profile.galleryPhotos.length > 0) {
        setGalleryPhotos(profile.galleryPhotos);
      } else {
        try {
          const cached = JSON.parse(localStorage.getItem(`tafran_gallery_${profile.uid}`) || '[]');
          if (Array.isArray(cached) && cached.length > 0) setGalleryPhotos(cached);
        } catch {
          // ignore
        }
      }
    }
  }, [profile]);

  const myMoments = useMemo(
    () => (profile ? moments.filter((m) => m.authorUid === profile.uid) : []),
    [moments, profile],
  );

  const toggleSound = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
  };

  const handleGalleryUpload = async (slotIdx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;
    try {
      const compressed = await compressRoomImage(file, 640, 0.72);
      setGalleryPhotos((prev) => {
        const next = [...prev];
        while (next.length < 9) next.push('');
        next[slotIdx] = compressed;
        const clean = next.slice(0, 9);
        try {
          localStorage.setItem(`tafran_gallery_${profile.uid}`, JSON.stringify(clean));
        } catch {
          // ignore quota
        }
        return clean;
      });
      sfx.tap();
      flash(isAr ? 'تمت إضافة الصورة إلى الألبوم. اضغط حفظ لتثبيت التعديلات.' : 'Photo added!');
    } catch {
      flash(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Could not load image.');
    }
  };

  const removeGalleryPhoto = (slotIdx: number) => {
    if (!profile) return;
    setGalleryPhotos((prev) => {
      const next = [...prev];
      next[slotIdx] = '';
      try {
        localStorage.setItem(`tafran_gallery_${profile.uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const cleanedGallery = galleryPhotos.filter(Boolean).slice(0, 9);
    const patch: Partial<UserProfile> = {
      displayName: displayName.trim().slice(0, 60) || profile.displayName,
      avatarUrl: avatarUrlDraft.trim() || profile.avatarUrl,
      country: country.slice(0, 60),
      bio: bio.trim().slice(0, 280),
      statusText: statusText.trim().slice(0, 120),
      gender,
      age: Math.min(99, Math.max(13, Number(age) || 24)),
      showAge,
      frameId,
      entranceId,
      showLastSeen,
      galleryPhotos: cleanedGallery,
    };
    try {
      let resolvedAvatarUrl = patch.avatarUrl || '';
      if (onSyncIdentity) {
        const cleanDraft = avatarUrlDraft.trim();
        const syncRes = await onSyncIdentity({
          displayName: patch.displayName,
          ...(cleanDraft ? { avatarUrl: cleanDraft } : {}),
        });
        if (syncRes.error) {
          flash(syncRes.error);
          setSaving(false);
          return;
        }
        if (typeof syncRes.avatarUrl === 'string' && syncRes.avatarUrl) {
          resolvedAvatarUrl = syncRes.avatarUrl;
          patch.avatarUrl = syncRes.avatarUrl;
          setAvatarUrlDraft(syncRes.avatarUrl);
        }
        if (syncRes.displayName) {
          patch.displayName = syncRes.displayName;
        }
      }
      const fsAvatar =
        resolvedAvatarUrl && !resolvedAvatarUrl.startsWith('data:') && resolvedAvatarUrl.length <= 500
          ? resolvedAvatarUrl
          : undefined;
      await updateDoc(doc(db, 'profiles', profile.uid), {
        displayName: patch.displayName,
        ...(fsAvatar ? { avatarUrl: fsAvatar } : {}),
        country: patch.country,
        bio: patch.bio,
        statusText: patch.statusText,
        gender: patch.gender,
        frameId: patch.frameId,
        entranceId: patch.entranceId,
        showLastSeen: patch.showLastSeen,
        updatedAt: serverTimestamp(),
      });
      onProfileUpdated(patch);
      sfx.win();
      flash(isAr ? 'تم حفظ تعديلات ملفك الشخصي وظهور الصورة لجميع المستخدمين!' : 'Profile saved!');
      setShowEditor(false);
    } catch (error) {
      // Save locally so user doesn't lose changes even if offline
      onProfileUpdated(patch);
      flash(isAr ? 'تم تحديث ملفك الشخصي.' : 'Profile updated.');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyId = async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.tafranId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  const frameObj = AVATAR_FRAMES.find((f) => f.id === frameId) || AVATAR_FRAMES[0];
  const heroCover = galleryPhotos.find(Boolean) || profile?.coverUrl || BRAND_ASSETS.heroLounge;
  const visitorsCount = profile?.visitorsCount ?? Math.max(profile?.followersCount || 0, 99);

  if (!profile) {
    return (
      <div className="space-y-5 pb-10">
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-8 text-center space-y-4 shadow-sm">
          <span className="mx-auto h-16 w-16 rounded-2xl tafran-burgundy-bar flex items-center justify-center shadow-md">
            <Crown className="h-8 w-8 text-[#FFE28A]" />
          </span>
          <h2 className="text-lg font-black text-[#1E1115]">{isAr ? 'سجّل دخولك لإنشاء ملفك الملكي' : 'Sign in to create your profile'}</h2>
          <p className="text-sm text-[#6A4F58] max-w-md mx-auto">
            {isAr
              ? 'احصل على رقم ID تلقائي وفريد، محفظة كونز، ألبوم صور، ميداليات، وحفظ دائم لحسابك.'
              : 'Get a unique Tafran ID, virtual COINS wallet, photo album, medals, and cloud sync.'}
          </p>
          <button
            onClick={onSignIn}
            className="min-h-[46px] rounded-xl tafran-burgundy-bar px-7 text-sm font-black text-[#FFE28A] shadow-md hover:brightness-110 transition"
          >
            {isAr ? 'تسجيل الدخول بحساب Google' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Dedicated Profile Editor View (9-Photo Album + معلومات أساسية)       */
  /* ------------------------------------------------------------------ */
  if (showEditor) {
    const slots = Array.from({ length: 9 }, (_, i) => galleryPhotos[i] || '');
    return (
      <form onSubmit={handleSave} className="max-w-2xl mx-auto space-y-4 pb-12" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[#EADFE2] bg-white flex items-center justify-center text-[#6E142C] hover:bg-[#FDF4F6]"
            >
              <X className="h-4 w-4" />
            </button>
            <h1 className="text-lg sm:text-xl font-black text-[#1E1115]">{isAr ? 'تعديل الملف الشخصي' : 'Edit Profile'}</h1>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl tafran-burgundy-bar px-4 text-xs font-black text-[#FFE28A] disabled:opacity-50 shadow-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '...' : isAr ? 'حفظ' : 'Save'}
          </button>
        </div>

        {/* Static & Animated Profile Avatar Picker */}
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className={`h-20 w-20 rounded-full overflow-hidden bg-[#FDF4F6] shrink-0 ${frameObj.ringClass}`}>
              <MediaAvatar src={avatarUrlDraft || profile.avatarUrl} alt={displayName || profile.displayName} className="h-full w-full object-cover" />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-xs font-black text-[#1E1115]">
                {isAr ? 'الصورة الشخصية (ثابتة أو متحركة GIF / WebP)' : 'Profile Avatar (Static or Animated GIF/WebP)'}
              </p>
              <label className={`min-h-[38px] w-full rounded-xl border border-dashed border-[#6E142C]/45 bg-[#FDF4F6] hover:bg-[#F6E4EA] px-3 inline-flex items-center justify-center gap-2 text-xs font-bold text-[#6E142C] cursor-pointer ${uploadingAvatar ? 'opacity-60 pointer-events-none' : ''}`}>
                <ImagePlus className="h-4 w-4" />
                <span>
                  {uploadingAvatar
                    ? (isAr ? 'جاري رفع الصورة وتحديثها...' : 'Uploading...')
                    : (isAr ? 'رفع صورة / GIF / WebP متحرك' : 'Upload Image / GIF / WebP')}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const nameLower = file.name.toLowerCase();
                    if (file.type.startsWith('video/') || /\.(mp4|webm|mov|avi|mkv)$/i.test(nameLower)) {
                      flash(isAr ? 'مقاطع الفيديو غير مدعومة — استخدم صورة أو GIF أو WebP متحرك.' : 'Video files are not supported.');
                      return;
                    }
                    if (file.size > 7 * 1024 * 1024) {
                      flash(isAr ? 'حجم الصورة كبير جداً. الحد الأقصى المسموح هو 7 ميجابايت.' : 'Max file size is 7MB.');
                      return;
                    }
                    if (onUploadAvatar) {
                      setUploadingAvatar(true);
                      try {
                        const res = await onUploadAvatar(file);
                        if (res.error || !res.avatarUrl) {
                          flash(res.error || (isAr ? 'تعذر رفع الصورة. حاول مجدداً.' : 'Upload failed.'));
                          return;
                        }
                        setAvatarUrlDraft(res.avatarUrl);
                        onProfileUpdated({ avatarUrl: res.avatarUrl });
                        await updateDoc(doc(db, 'profiles', profile.uid), {
                          avatarUrl: res.avatarUrl,
                          updatedAt: serverTimestamp(),
                        }).catch(() => {});
                        sfx.win();
                        flash(isAr ? 'تم رفع الصورة وتحديثها مباشرة عند جميع المستخدمين!' : 'Avatar updated live for everyone!');
                      } finally {
                        setUploadingAvatar(false);
                      }
                      return;
                    }
                    // Fallback if no direct uploader prop
                    const reader = new FileReader();
                    reader.onload = () => {
                      setAvatarUrlDraft(String(reader.result || ''));
                      flash(isAr ? 'تم اختيار الصورة! اضغط حفظ لتثبيتها.' : 'Avatar ready! Tap Save.');
                    };
                    reader.onerror = () => flash(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Could not read image.');
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              <div className="flex items-center gap-2">
                <input
                  value={avatarUrlDraft.startsWith('data:') ? '' : avatarUrlDraft}
                  onChange={(e) => setAvatarUrlDraft(e.target.value)}
                  placeholder={avatarUrlDraft.startsWith('data:') ? (isAr ? 'تم اختيار الصورة — اضغط حفظ' : 'Selected — tap Save') : (isAr ? 'أو الصق رابط صورة/GIF مباشر...' : 'Or paste image/GIF URL...')}
                  className="flex-1 min-h-[36px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-[11px] text-[#1E1115] placeholder:text-[#8E757E]"
                />
                <button
                  type="button"
                  onClick={() => setAvatarUrlDraft('/default-avatar.svg')}
                  className="min-h-[36px] rounded-xl border border-[#EADFE2] bg-[#FBF8F9] hover:bg-[#F6EEF1] px-2.5 text-[10px] font-bold text-[#6E142C] whitespace-nowrap"
                >
                  {isAr ? 'افتراضية' : 'Default'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Content Safety Notice */}
        <div className="rounded-2xl border border-[#C89222]/40 bg-[#FFF8E6] p-3.5 flex items-start gap-2.5 text-[11px] leading-relaxed text-[#6E142C]">
          <AlertTriangle className="h-4 w-4 text-[#C89222] shrink-0 mt-0.5" />
          <p>
            {isAr
              ? 'لا تقم برفع محتوى غير لائق أو معلومات شخصية خاصة (رقم الهاتف، العنوان، رقم الحساب). تُراجع جميع الصور حفاظاً على أمان مجتمع طفران شات.'
              : 'Do not upload inappropriate content or private personal information (phone, address, account numbers).'}
          </p>
        </div>

        {/* 3x3 (9-Slot) Photo Album Grid */}
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-[#1E1115] inline-flex items-center gap-1.5">
              <ImagePlus className="h-4 w-4 text-[#6E142C]" />
              {isAr ? 'ألبوم صور الملف الشخصي (9 صور)' : 'Photo Album (9 Slots)'}
            </p>
            <span className="font-mono text-[10px] font-bold text-[#6A4F58]">
              {slots.filter(Boolean).length}/9
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {slots.map((src, idx) => (
              <div
                key={idx}
                className="relative aspect-[3/4] rounded-2xl border border-dashed border-[#DECED3] bg-[#FBF8F9] overflow-hidden flex items-center justify-center group"
              >
                {src ? (
                  <>
                    <img src={src} alt={`Album ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeGalleryPhoto(idx)}
                      className="absolute top-1.5 start-1.5 h-6 w-6 rounded-full bg-[#4A0B1C]/85 text-white flex items-center justify-center hover:bg-rose-600 transition"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                    <label className="absolute bottom-1.5 end-1.5 h-6 w-6 rounded-full bg-[#4A0B1C]/85 text-[#FFE28A] flex items-center justify-center cursor-pointer">
                      <Edit3 className="h-3 w-3" />
                      <input type="file" accept="image/*" onChange={(e) => void handleGalleryUpload(idx, e)} className="hidden" />
                    </label>
                  </>
                ) : (
                  <label className="h-full w-full flex flex-col items-center justify-center gap-1 cursor-pointer text-[#8E757E] hover:text-[#6E142C] transition">
                    <span className="text-2xl font-light">+</span>
                    {idx === 0 && <span className="text-[9px] font-bold">{isAr ? 'الغلاف' : 'Cover'}</span>}
                    <input type="file" accept="image/*" onChange={(e) => void handleGalleryUpload(idx, e)} className="hidden" />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Basic Info (معلومات أساسية) */}
        <div className="rounded-3xl border border-[#EADFE2] bg-white divide-y divide-[#F0E8EB] overflow-hidden shadow-xs">
          <div className="px-4 py-3 text-xs font-black text-[#6E142C] bg-[#FDF4F6]">
            {isAr ? 'معلومات أساسية' : 'Basic Info'}
          </div>
          <label className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E] shrink-0">{isAr ? 'اسم الكنية' : 'Nickname'}</span>
            <input
              value={displayName}
              maxLength={60}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 bg-transparent text-end text-xs font-bold text-[#1E1115] focus:outline-none"
            />
          </label>
          <label className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E] shrink-0">{isAr ? 'بلد' : 'Country'}</span>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="bg-[#FBF8F9] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#1E1115] border border-[#DECED3]"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{getCountryFlag(c)} {c}</option>
              ))}
            </select>
          </label>
          <div className="px-4 py-3 space-y-1.5">
            <span className="text-xs font-bold text-[#5E464E]">{isAr ? 'التوقيع' : 'Signature / Bio'}</span>
            <textarea
              rows={2}
              maxLength={280}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={isAr ? 'اكتب توقيعك المميز...' : 'Your bio...'}
              className="w-full rounded-xl border border-[#DECED3] bg-[#FBF8F9] p-2.5 text-xs text-[#1E1115] placeholder:text-[#8E757E] focus:border-[#6E142C] focus:outline-none"
            />
          </div>
          <label className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E] shrink-0">{isAr ? 'جنس' : 'Gender'}</span>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'hidden')}
              className="bg-[#FBF8F9] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#1E1115] border border-[#DECED3]"
            >
              <option value="male">{isAr ? 'الذكر' : 'Male'}</option>
              <option value="female">{isAr ? 'الأنثى' : 'Female'}</option>
              <option value="hidden">{isAr ? 'مخفي' : 'Hidden'}</option>
            </select>
          </label>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E]">{isAr ? 'إظهار العمر' : 'Show Age'}</span>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={13}
                max={99}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-16 rounded-lg border border-[#DECED3] bg-[#FBF8F9] px-2 py-1 text-center font-mono text-xs text-[#1E1115]"
              />
              <button
                type="button"
                onClick={() => setShowAge((v) => !v)}
                className={`relative w-11 h-6 rounded-full transition ${showAge ? 'bg-[#6E142C]' : 'bg-[#DECED3]'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${showAge ? 'end-0.5' : 'start-0.5'}`} />
              </button>
            </div>
          </div>
          <label className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E] shrink-0">{isAr ? 'الحالة الشخصية' : 'Status'}</span>
            <input
              value={statusText}
              maxLength={120}
              onChange={(e) => setStatusText(e.target.value)}
              placeholder={isAr ? 'متاح للدردشة...' : 'Online...'}
              className="flex-1 bg-transparent text-end text-xs text-[#1E1115] placeholder:text-[#8E757E] focus:outline-none"
            />
          </label>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#5E464E]">{isAr ? 'إظهار آخر ظهور للأصدقاء' : 'Show Last Seen'}</span>
            <button
              type="button"
              onClick={() => setShowLastSeen((v) => !v)}
              className={`relative w-11 h-6 rounded-full transition ${showLastSeen ? 'bg-[#6E142C]' : 'bg-[#DECED3]'}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${showLastSeen ? 'end-0.5' : 'start-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Frames & Entrance Effects */}
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
          <p className="text-xs font-black text-[#1E1115]">{isAr ? 'إطار الصورة الشخصية' : 'Avatar Frame'}</p>
          <div className="flex flex-wrap gap-2">
            {AVATAR_FRAMES.map((f) => (
              <button
                type="button"
                key={f.id}
                onClick={() => setFrameId(f.id)}
                className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition ${
                  frameId === f.id ? 'border-[#6E142C] bg-[#FDF4F6] text-[#6E142C]' : 'border-[#EADFE2] bg-[#FBF8F9] text-[#5E464E]'
                }`}
              >
                {isAr ? f.nameAr : f.nameEn}
              </button>
            ))}
          </div>

          <p className="text-xs font-black text-[#1E1115] pt-2 inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#C89222]" />
            {isAr ? 'تأثير الدخولية للغرف' : 'Room Entrance Effect'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ENTRANCE_EFFECTS.map((ent) => (
              <button
                type="button"
                key={ent.id}
                onClick={() => setEntranceId(ent.id)}
                className={`min-h-[46px] rounded-xl border px-3 py-2 text-start flex items-center gap-2.5 transition ${
                  entranceId === ent.id ? 'border-[#6E142C] bg-[#FDF4F6] text-[#6E142C]' : 'border-[#EADFE2] bg-[#FBF8F9] text-[#5E464E]'
                }`}
              >
                <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: ent.accentHex }} />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{isAr ? ent.nameAr : ent.nameEn}</p>
                  <p className="text-[10px] text-[#6A4F58] truncate">{isAr ? ent.taglineAr : ent.taglineEn}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-2xl tafran-burgundy-bar text-sm font-black text-[#FFE28A] shadow-md hover:brightness-110 transition"
        >
          {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ جميع التعديلات' : 'Save Changes'}
        </button>
      </form>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Main Royal "أنا" View — 7 Independent Scrollable Cards             */
  /* ------------------------------------------------------------------ */
  const isOwnerOrAdmin = Boolean(profile.isOwner || profile.isAdmin || profile.tafranId === '100001');
  const isSuperAdmin = Boolean(
    profile.isSuperAdmin || (wallet as (WalletSummary & { isSuperAdmin?: boolean }) | null)?.isSuperAdmin,
  );
  const canAccessAdmin = isOwnerOrAdmin || isSuperAdmin;
  const effVip = getEffectiveVipLevel(profile);
  const vipMeta = getVipTierMeta(effVip);
  const vipRem = getVipRemainingLabel(profile.vipExpiresAt, isAr);
  const xp = wallet?.xp ?? profile.xp ?? 0;
  const lvl = wallet?.level || profile.level || 1;
  const curFloor = Math.pow(lvl - 1, 2) * 100;
  const nextCeil = Math.pow(lvl, 2) * 100;
  const xpPct = nextCeil > curFloor ? Math.min(100, Math.max(5, ((xp - curFloor) / (nextCeil - curFloor)) * 100)) : 100;
  const earnedBadges = wallet?.badges || profile.badges || ['عضو طفران'];

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-12" dir={isAr ? 'rtl' : 'ltr'}>
      {toast && (
        <div className="rounded-2xl border border-[#0F766E]/35 bg-[#EFFAF8] px-4 py-2.5 text-xs font-bold text-[#0F766E] text-center shadow-sm">
          {toast}
        </div>
      )}

      {/* Card 1: الملف الشخصي */}
      <section className="rounded-[26px] border-2 border-[#E8C56E]/65 bg-white overflow-hidden shadow-[0_10px_28px_rgba(74,11,28,0.12)]">
        <div className="relative h-36 sm:h-40">
          <img src={heroCover} alt={profile.displayName} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#4A0B1C] via-[#4A0B1C]/65 to-black/25" />

          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
            <PWAInstallButton lang={lang} variant="compact" />
            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-full royal-gold-btn px-3.5 text-[11px] font-black shadow"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#4A0B1C]" />
              {isAr ? 'تعديل الملف الشخصي' : 'Edit Profile'}
            </button>
          </div>

          <div className="absolute bottom-3 inset-x-4 flex items-end gap-3">
            <div
              className={`relative h-[76px] w-[76px] rounded-full shrink-0 ${customFrame ? '' : `overflow-hidden bg-[#4A0B1C] ${frameObj.ringClass}`}`}
              style={
                customFrame
                  ? {
                      border: `3px solid ${customFrame.borderColor}`,
                      boxShadow: `0 0 20px ${customFrame.glowColor}aa`,
                      backgroundColor: '#4A0B1C',
                    }
                  : undefined
              }
            >
              <MediaAvatar
                src={profile.avatarUrl}
                alt={profile.displayName}
                frameId={customFrame ? undefined : profile.frameId}
                vipLevel={customFrame ? undefined : profile.vipLevel}
                vipExpiresAt={customFrame ? undefined : profile.vipExpiresAt}
                showCrown={Boolean(effVip > 0 || canAccessAdmin)}
                customFrameMediaUrl={customFrame?.mediaUrl}
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1 pb-0.5">
              <h1 className="text-lg sm:text-xl font-black text-white truncate drop-shadow">{profile.displayName}</h1>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-[#FFE28A]/65 px-2.5 py-0.5 text-[10.5px] font-mono font-black text-[#FFE28A]"
                >
                  <Crown className="h-3 w-3" />
                  <span>ID: {profile.tafranId}</span>
                  {copiedId ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                </button>
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  {isAr ? 'متصل' : 'Online'}
                </span>
                <span className="rounded-full bg-black/45 border border-white/25 px-2 py-0.5 text-[10px] text-white">
                  {getCountryFlag(country)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3 bg-gradient-to-b from-[#FDF4F6] to-white">
          <div className="flex items-center justify-between gap-2 text-xs font-black text-[#6E142C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-6 w-6 rounded-lg bg-[#6E142C] text-[#FFE28A] flex items-center justify-center text-xs">★</span>
              {isAr ? `المستوى ${lvl} · ${xp} XP` : `Lv.${lvl} · ${xp} XP`}
            </span>
            <span className="font-mono text-[10.5px] text-[#6A4F58]">{xp}/{nextCeil} XP</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EADFE2] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#6E142C] via-[#9D2459] to-[#D4971B] transition-all"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isOwnerOrAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FFE28A] bg-gradient-to-l from-[#C89222] to-[#E8C56E] px-2.5 py-0.5 text-[10px] font-black text-[#4A0B1C]">
                <Crown className="h-2.5 w-2.5" />
                {isAr ? 'مالك التطبيق' : 'App Owner'}
              </span>
            )}
            {isSuperAdmin && !isOwnerOrAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-gradient-to-l from-sky-500 to-teal-400 px-2.5 py-0.5 text-[10px] font-black text-white">
                <Shield className="h-2.5 w-2.5" />
                {isAr ? 'سوبر أدمن' : 'Super Admin'}
              </span>
            )}
            {vipMeta && (
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black inline-flex items-center gap-1 ${vipMeta.badgeClass}`}>
                👑 {vipMeta.label}{vipRem ? ` · ${vipRem}` : ''}
              </span>
            )}
            {showAge && (
              <span className="rounded-full bg-[#9D2459] px-2 py-0.5 text-[10px] font-black text-white">
                {gender === 'female' ? '♀' : '♂'} {age}
              </span>
            )}
            {earnedBadges.slice(0, 4).map((b, i) => (
              <span
                key={`${b}_${i}`}
                className="rounded-full border border-[#C89222]/45 bg-[#FFF8E6] px-2.5 py-0.5 text-[10px] font-black text-[#8A5B09]"
              >
                🏅 {b}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE5E8] text-center">
            <div>
              <p className="font-mono text-base font-black text-[#1E1115] tabular-nums">{profile.followingCount}</p>
              <p className="text-[10px] font-bold text-[#6A4F58]">{isAr ? 'متابَع' : 'Following'}</p>
            </div>
            <div>
              <p className="font-mono text-base font-black text-[#1E1115] tabular-nums">{profile.followersCount}</p>
              <p className="text-[10px] font-bold text-[#6A4F58]">{isAr ? 'متابع' : 'Followers'}</p>
            </div>
            <div>
              <p className="font-mono text-base font-black text-[#1E1115] tabular-nums">{visitorsCount}</p>
              <p className="text-[10px] font-bold text-[#6A4F58]">{isAr ? 'زائر' : 'Visitors'}</p>
            </div>
          </div>

          {profile.bio && (
            <p className="text-center text-xs text-[#5E464E] leading-relaxed">{profile.bio}</p>
          )}
        </div>
      </section>

      {/* Card 2: إعداد الإدارة العامة (يظهر فقط للحسابات المخولة) */}
      {canAccessAdmin && (
        <section
          aria-label={isAr ? 'إعداد الإدارة العامة' : 'General Admin Control'}
          className="rounded-[24px] border-2 border-[#E8C56E]/75 bg-gradient-to-l from-[#3A0816] via-[#5A0E24] to-[#3B0764] p-4 space-y-3 text-white shadow-[0_10px_28px_rgba(74,11,28,0.28)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#FFE28A] to-[#C89222] text-[#4A0B1C] flex items-center justify-center shrink-0">
                <Shield className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-black text-[#FFE28A]">
                  {isAr ? 'إعداد الإدارة العامة' : 'General Administration'}
                </h2>
                <p className="text-[10px] text-[#F5D6DE]">
                  {isOwnerOrAdmin
                    ? (isAr ? 'صلاحيات مالك التطبيق الكاملة' : 'Full Owner Access')
                    : (isAr ? 'صلاحيات السوبر أدمن المفعّلة' : 'Super Admin Access')}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#FFE28A]/60 bg-black/30 px-2.5 py-0.5 text-[9.5px] font-black text-[#FFE28A]">
              {isAr ? 'مخوّل فقط' : 'Authorized'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {isOwnerOrAdmin && (
              <button
                type="button"
                onClick={() => onOpenSubView('admin')}
                className="min-h-[44px] rounded-xl border border-[#FFE28A]/60 bg-white/12 hover:bg-white/22 px-3 flex items-center justify-center gap-2 text-xs font-black transition"
              >
                <Crown className="h-4 w-4 text-[#FFE28A]" />
                <span>{isAr ? 'الإدارة العامة' : 'General Admin'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenSubView('super-admin')}
              className="min-h-[44px] rounded-xl border border-sky-300/60 bg-sky-500/20 hover:bg-sky-500/32 px-3 flex items-center justify-center gap-2 text-xs font-black transition"
            >
              <Shield className="h-4 w-4 text-sky-200" />
              <span>{isAr ? 'السوبر أدمن' : 'Super Admin'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSubView('settings')}
              className="min-h-[44px] rounded-xl border border-[#FFE28A]/45 bg-white/12 hover:bg-white/22 px-3 flex items-center justify-center gap-2 text-xs font-black transition"
            >
              <Settings className="h-4 w-4 text-[#FFE28A]" />
              <span>{isAr ? 'إعدادات النظام' : 'System Settings'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Card 3: العضويات */}
      <section className="rounded-[24px] border border-[#E8C56E]/60 bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-xl tafran-burgundy-bar flex items-center justify-center text-[#FFE28A]">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#6E142C]">{isAr ? 'العضويات' : 'Memberships'}</h2>
              <p className="text-[10px] text-[#6A4F58]">
                {effVip > 0
                  ? (isAr ? `VIP ${effVip} نشط${vipRem ? ` · المتبقي: ${vipRem}` : ''}` : `VIP ${effVip} Active${vipRem ? ` · ${vipRem}` : ''}`)
                  : (isAr ? 'ترقية الحساب للحصول على إطارات وشارات ودخوليات' : 'Upgrade for frames, badges & entrances')}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenSubView('vip')}
            className="rounded-2xl border border-[#E8C56E]/70 tafran-burgundy-bar p-3 text-start space-y-1 shadow hover:brightness-110 transition"
          >
            <p className="text-xs font-black text-[#FFE28A]">👑 {isAr ? 'عضوية VIP' : 'VIP Membership'}</p>
            <p className="text-[10px] text-[#F5D6DE]">
              {effVip > 0 ? (isAr ? `المستوى الحالي: VIP ${effVip}` : `Current: VIP ${effVip}`) : (isAr ? 'عرض المزايا 1–15' : 'Explore VIP 1–15')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('svip')}
            className="rounded-2xl border border-[#C89222]/50 bg-gradient-to-br from-[#FFF9ED] to-[#FDE7B2] p-3 text-start space-y-1 shadow-xs hover:brightness-98 transition"
          >
            <p className="text-xs font-black text-[#4A0B1C]">💎 {isAr ? 'العضويات الملكية' : 'Royal SVIP'}</p>
            <p className="text-[10px] text-[#6E4A12]">
              {isAr ? 'ألقاب، دخوليات، وشارات ملكية' : 'Royal titles & perks'}
            </p>
          </button>
        </div>
      </section>

      {/* Card 4: الأرصدة والمحفظة */}
      <section className="rounded-[24px] border border-[#EADFE2] bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-xl bg-[#FFF8E6] border border-[#C89222]/40 flex items-center justify-center text-[#8A5B09]">
              <Wallet className="h-5 w-5" />
            </span>
            <h2 className="text-sm font-black text-[#6E142C]">{isAr ? 'الأرصدة والمحفظة' : 'Balances & Wallet'}</h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenSubView('wallet')}
            className="text-[11px] font-black text-[#6E142C] hover:underline"
          >
            {isAr ? 'إدارة المحفظة ‹' : 'Open Wallet ›'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenSubView('wallet')}
            className="rounded-2xl border border-[#C89222]/45 bg-[#FFF8E6] px-3.5 py-3 flex items-center justify-between gap-2 hover:border-[#C89222] transition"
          >
            <div className="text-start min-w-0">
              <p className="text-[10px] font-bold text-[#8A5B09]">{isAr ? 'رصيد الكونز' : 'Coins'}</p>
              <p className="font-mono text-sm font-black text-[#1E1115] tabular-nums truncate" dir="ltr">
                {wallet ? formatCoins(wallet.balance) : '0'}
              </p>
            </div>
            <span className="text-2xl shrink-0">🪙</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('wallet')}
            className="rounded-2xl border border-[#0F766E]/35 bg-[#EFFAF8] px-3.5 py-3 flex items-center justify-between gap-2 hover:border-[#0F766E] transition"
          >
            <div className="text-start min-w-0">
              <p className="text-[10px] font-bold text-[#0F766E]">{isAr ? 'رصيد الألماس' : 'Diamonds'}</p>
              <p className="font-mono text-sm font-black text-[#1E1115] tabular-nums truncate" dir="ltr">
                {wallet ? formatCoins(wallet.earningsBalance || '0') : '0'}
              </p>
            </div>
            <span className="text-2xl shrink-0">💎</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenSubView('wallet')}
            className="min-h-[38px] rounded-xl border border-[#EADFE2] bg-[#FBF8F9] hover:bg-[#FDF4F6] text-[11px] font-black text-[#6E142C]"
          >
            {isAr ? 'سجل المعاملات والتحويل' : 'Transactions'}
          </button>
          <button
            type="button"
            onClick={() => onOpenSubView('gift-history')}
            className="min-h-[38px] rounded-xl border border-[#EADFE2] bg-[#FBF8F9] hover:bg-[#FDF4F6] text-[11px] font-black text-[#6E142C]"
          >
            {isAr ? 'سجل الهدايا' : 'Gift History'}
          </button>
        </div>
      </section>

      {/* Card 5: ممتلكاتي */}
      <section className="rounded-[24px] border border-[#EADFE2] bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="h-9 w-9 rounded-xl bg-[#FDF4F6] border border-[#6E142C]/20 flex items-center justify-center text-lg">
            🎒
          </span>
          <h2 className="text-sm font-black text-[#6E142C]">{isAr ? 'ممتلكاتي' : 'My Assets'}</h2>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            { id: 'agency', label: isAr ? 'الوكالة' : 'Agency', icon: '🏢', grad: 'bg-[#FDF4F6] border-[#6E142C]/20', action: () => onOpenSubView('agencies') },
            { id: 'store', label: isAr ? 'المتجر' : 'Store', icon: '🛍️', grad: 'bg-[#FFF8E6] border-[#C89222]/30', action: () => onOpenSubView('store') },
            { id: 'bag', label: isAr ? 'حقيبتي' : 'My Bag', icon: '🎒', grad: 'bg-[#FCF1F6] border-[#9D2459]/25', action: () => onOpenSubView('store') },
            { id: 'family', label: isAr ? 'العائلة' : 'Family', icon: '🏰', grad: 'bg-[#FDF4F6] border-[#6E142C]/20', action: () => onOpenSubView('family') },
            { id: 'badge', label: isAr ? 'الشارة' : 'Badge', icon: '👑', grad: 'bg-[#FFF8E6] border-[#C89222]/35', action: () => { sfx.tap(); setShowRoyalBadges(true); } },
            { id: 'checkin', label: isAr ? 'تسجيل الحضور' : 'Check-in', icon: '📅', grad: 'bg-[#FCF1F6] border-[#9D2459]/25', action: () => onOpenSubView('first-recharge') },
            { id: 'level', label: isAr ? 'الدرجة' : 'Rank', icon: '🛡️', grad: 'bg-[#EFFAF8] border-[#0F766E]/25', action: () => { sfx.tap(); setShowLevelsView(true); } },
            { id: 'special-id', label: isAr ? 'المعرف الخاص' : 'Special ID', icon: '🪪', grad: 'bg-[#EFFAF8] border-[#0F766E]/25', action: () => { void handleCopyId(); flash(isAr ? `تم نسخ الآيدي: ${profile.tafranId}` : `Copied ID: ${profile.tafranId}`); } },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-2xl hover:bg-[#FDF4F6] active:scale-95 transition min-h-[68px]"
            >
              <span className={`h-11 w-11 rounded-2xl border ${item.grad} flex items-center justify-center text-xl shadow-xs`}>
                {item.icon}
              </span>
              <span className="text-[10px] font-extrabold text-[#1E1115] leading-tight">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Card 6: الدعم والمكافآت */}
      <section className="rounded-[24px] border border-[#0F766E]/35 bg-gradient-to-l from-[#EFFAF8] to-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center">
              <ArrowLeftRight className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#0F766E]">{isAr ? 'الدعم والمكافآت' : 'Support & Rewards'}</h2>
              <p className="text-[10px] text-[#456D69]">
                {isAr ? 'استبدال رصيد الدعم إلى كونز (50%)' : 'Exchange support balance to coins (50%)'}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white border border-[#0F766E]/30 px-2.5 py-1 font-mono text-[11px] font-black text-[#8A5B09]" dir="ltr">
            {wallet ? formatCoins(wallet.earningsBalance || '0') : '0'} 💎
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={exchanging || !wallet || BigInt(wallet.earningsBalance || '0') < 2n}
            onClick={async () => {
              if (!wallet) return;
              if (!onOpenExchange) {
                onOpenSubView('wallet');
                return;
              }
              const amt = wallet.earningsBalance || '0';
              if (BigInt(amt) < 2n) {
                flash(isAr ? 'لا يوجد دعم كافٍ للاستبدال حالياً.' : 'Insufficient support balance.');
                return;
              }
              setExchanging(true);
              try {
                const res = await onOpenExchange(amt);
                if (res.error) flash(res.error);
                else {
                  sfx.win();
                  flash(isAr ? `تم استبدال الدعم وإضافة ${formatCoins(res.credited || '0')} كونز!` : `Exchanged ${res.credited} coins!`);
                }
              } finally {
                setExchanging(false);
              }
            }}
            className="min-h-[42px] rounded-xl bg-[#0F766E] text-white text-xs font-black hover:brightness-110 disabled:opacity-45 transition"
          >
            {exchanging ? '...' : (isAr ? 'استبدال الدعم إلى كونز' : 'Exchange All')}
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('first-recharge')}
            className="min-h-[42px] rounded-xl border border-[#C89222]/50 bg-[#FFF8E6] text-[#6E142C] text-xs font-black hover:bg-[#FDEFC8] transition"
          >
            {isAr ? 'المكافآت والهدايا' : 'Rewards & Gifts'}
          </button>
        </div>
      </section>

      {/* Card 7: العلاقات والإنجازات */}
      <section className="rounded-[24px] border border-[#EADFE2] bg-white p-4 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="h-9 w-9 rounded-xl bg-[#FCF1F6] border border-[#9D2459]/25 flex items-center justify-center text-[#9D2459]">
            <Award className="h-5 w-5" />
          </span>
          <h2 className="text-sm font-black text-[#6E142C]">{isAr ? 'العلاقات والإنجازات' : 'Social & Achievements'}</h2>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { id: 'friends', label: isAr ? 'الأصدقاء' : 'Friends', value: String(profile.followingCount), emoji: '🤝', action: () => onOpenSubView('messages') },
            { id: 'cp', label: isAr ? 'العلاقات' : 'Relations', value: 'CP', emoji: '💞', action: () => onOpenSubView('cp-space') },
            { id: 'followers', label: isAr ? 'المتابعون' : 'Followers', value: String(profile.followersCount), emoji: '👥', action: () => onOpenSubView('messages') },
            { id: 'game-level', label: isAr ? 'مستوى اللعبة' : 'Game Level', value: `Lv.${lvl}`, emoji: '🎮', action: () => setShowLevelsView(true) },
            { id: 'supporters', label: isAr ? 'الداعمين' : 'Supporters', value: 'TOP', emoji: '🏆', action: () => onOpenSubView('leaderboards') },
            { id: 'achievements', label: isAr ? 'الإنجازات' : 'Achievements', value: String(MEDALS_CATALOG.length + EXTRA_PROFILE_MEDALS.length), emoji: '🏅', action: () => onOpenSubView('medals') },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                sfx.tap();
                item.action();
              }}
              className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] hover:border-[#6E142C]/35 hover:bg-[#FDF4F6] p-2.5 flex flex-col items-center gap-1 transition"
            >
              <span className="text-xl leading-none">{item.emoji}</span>
              <span className="text-[11px] font-black text-[#1E1115]">{item.label}</span>
              <span className="font-mono text-[10px] font-bold text-[#8A5B09]">{item.value}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Extra Sub-Tabs: حساباتي والغرف | الدعائم | منشوراتي */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#EADFE2] bg-[#F6EEF1] p-1.5">
        {([
          { id: 'profile' as const, label: isAr ? 'حساباتي والغرف' : 'Accounts & Rooms' },
          { id: 'props' as const, label: isAr ? 'الدعائم' : 'Mounts' },
          { id: 'moments' as const, label: isAr ? 'منشوراتي' : 'My Posts' },
        ]).map((t) => (
          <button
            key={t.id}
            onClick={() => {
              sfx.tap();
              setProfileTab(t.id);
            }}
            className={`min-h-[38px] rounded-xl text-[11px] font-black transition ${
              profileTab === t.id
                ? 'tafran-burgundy-bar text-[#FFE28A] shadow-sm'
                : 'text-[#6A4F58] hover:text-[#6E142C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Accounts Manager & Room Lists */}
      {profileTab === 'profile' && (
        <div className="space-y-4">
          {(onSwitchAccountSlot || phoneAccounts.length > 0) && (
            <div className="rounded-3xl border border-[#EADFE2] bg-[#FDF4F6] p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-[#1E1115] inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#6E142C]" />
                    {isAr ? `حساباتي على هذا الجوال (${phoneAccounts.length || 1}/3)` : `My Phone Accounts (${phoneAccounts.length || 1}/3)`}
                  </h3>
                  <p className="text-[10px] text-[#6A4F58]">
                    {isAr ? 'يمكنك إنشاء والتبديل بين حتى 3 حسابات مستقلة بأرقام ID وأرصدة خاصة.' : 'Up to 3 independent accounts.'}
                  </p>
                </div>
                <span className="rounded-full border border-[#C89222]/45 bg-[#FFF8E6] px-2.5 py-0.5 font-mono text-[10px] font-black text-[#8A5B09]">
                  #{activeAccountSlot}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {phoneAccounts.map((acc) => {
                  const isActive = acc.slot === activeAccountSlot;
                  return (
                    <div
                      key={acc.uid}
                      className={`rounded-2xl border p-3 space-y-2 transition ${
                        isActive ? 'border-[#6E142C] bg-white shadow-sm' : 'border-[#EADFE2] bg-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black text-[#1E1115] truncate">{acc.displayName}</span>
                        <span className="text-[9px] font-mono font-bold text-[#8A5B09]">
                          {acc.isPrimary ? (isAr ? 'رئيسي' : 'Main') : `#${acc.slot}`}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-[#6A4F58] truncate">ID: {acc.tafranId} · Lv.{acc.level}</p>
                      <p className="text-[10px] font-mono font-bold text-[#0F766E] truncate">💰 {formatCoins(acc.balance)}</p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={isActive || accountBusy || !onSwitchAccountSlot}
                          onClick={async () => {
                            if (!onSwitchAccountSlot) return;
                            setAccountBusy(true);
                            try {
                              await onSwitchAccountSlot(acc.slot);
                              flash(isAr ? `تم التبديل إلى حساب «${acc.displayName}»` : `Switched to ${acc.displayName}`);
                            } finally {
                              setAccountBusy(false);
                            }
                          }}
                          className={`flex-1 min-h-[30px] rounded-lg text-[10px] font-black transition ${
                            isActive ? 'bg-[#EFFAF8] text-[#0F766E] border border-[#0F766E]/30 cursor-default' : 'bg-[#6E142C] text-white hover:bg-[#520D20]'
                          }`}
                        >
                          {isActive ? (isAr ? 'الحالي ✓' : 'Active ✓') : (isAr ? 'تبديل' : 'Switch')}
                        </button>
                        {!acc.isPrimary && onDeleteAccountSlot && (
                          <button
                            type="button"
                            disabled={accountBusy}
                            onClick={async () => {
                              setAccountBusy(true);
                              try {
                                const res = await onDeleteAccountSlot(acc.slot as 2 | 3);
                                if (res.error) flash(res.error);
                                else flash(isAr ? 'تم حذف الحساب الإضافي.' : 'Account deleted.');
                              } finally {
                                setAccountBusy(false);
                              }
                            }}
                            className="min-h-[30px] px-2 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100"
                            title={isAr ? 'حذف الحساب' : 'Delete'}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {onCreateAccountSlot && phoneAccounts.length < 3 && (
                <div className="flex gap-2 pt-1">
                  <input
                    value={newAccountName}
                    onChange={(e) => setNewAccountName(e.target.value)}
                    maxLength={40}
                    placeholder={isAr ? `اسم الحساب الجديد (#${phoneAccounts.length + 1})...` : 'New account name...'}
                    className="flex-1 min-h-[38px] rounded-xl border border-[#DECED3] bg-white px-3 text-xs text-[#1E1115] placeholder:text-[#8E757E]"
                  />
                  <button
                    type="button"
                    disabled={accountBusy}
                    onClick={async () => {
                      const clean = newAccountName.trim() || `حساب طفران ${phoneAccounts.length + 1}`;
                      setAccountBusy(true);
                      try {
                        const res = await onCreateAccountSlot(clean);
                        if (res.error) flash(res.error);
                        else {
                          setNewAccountName('');
                          flash(isAr ? `تم إنشاء حساب «${clean}» بنجاح!` : `Account ${clean} created!`);
                        }
                      } finally {
                        setAccountBusy(false);
                      }
                    }}
                    className="min-h-[38px] rounded-xl tafran-burgundy-bar px-4 text-xs font-black text-[#FFE28A] disabled:opacity-50 whitespace-nowrap"
                  >
                    {accountBusy ? '...' : isAr ? '+ إنشاء حساب' : '+ Create'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Room Lists */}
          <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#1E1115] inline-flex items-center gap-1.5">
                <Radio className="h-4 w-4 text-[#6E142C]" />
                {isAr ? 'غرفي وقوائم الرومات' : 'My Room Lists'}
              </h3>
              <span className="text-[10px] font-bold text-[#6A4F58]">{allRooms.length} {isAr ? 'غرفة' : 'rooms'}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {([
                { id: 'followed' as const, label: isAr ? 'المتابَعة' : 'Followed', count: followedRoomIds.length },
                { id: 'recent' as const, label: isAr ? 'الأخيرة' : 'Recent', count: recentRoomIds.length },
                { id: 'unfollowed' as const, label: isAr ? 'غير متابَعة' : 'Unfollowed', count: allRooms.filter((r) => !followedRoomIds.includes(r.id)).length },
                { id: 'joined' as const, label: isAr ? 'انضم إليها' : 'Joined', count: joinedRoomIds.length },
              ]).map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => { sfx.tap(); setRoomListTab(rt.id); }}
                  className={`min-h-[34px] rounded-xl px-2 text-[10px] font-black border transition ${
                    roomListTab === rt.id ? 'border-[#6E142C] bg-[#6E142C] text-white' : 'border-[#EADFE2] bg-[#FBF8F9] text-[#5E464E]'
                  }`}
                >
                  {rt.label} ({rt.count})
                </button>
              ))}
            </div>

            {(() => {
              const roomMap = new Map(allRooms.map((r) => [r.id, r]));
              let list: RoomSummary[] = [];
              if (roomListTab === 'followed') list = followedRoomIds.map((id) => roomMap.get(id)).filter((r): r is RoomSummary => Boolean(r));
              else if (roomListTab === 'recent') list = recentRoomIds.map((id) => roomMap.get(id)).filter((r): r is RoomSummary => Boolean(r));
              else if (roomListTab === 'joined') list = joinedRoomIds.map((id) => roomMap.get(id)).filter((r): r is RoomSummary => Boolean(r));
              else list = allRooms.filter((r) => !followedRoomIds.includes(r.id));

              if (list.length === 0) {
                return <p className="py-5 text-center text-[11px] text-[#6A4F58]">{isAr ? 'لا توجد غرف في هذه القائمة حالياً.' : 'No rooms yet.'}</p>;
              }
              return (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {list.map((rm) => {
                    const isFollowed = followedRoomIds.includes(rm.id);
                    return (
                      <div key={rm.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-2.5">
                        <button type="button" onClick={() => onJoinRoom?.(rm.id)} className="flex items-center gap-2.5 min-w-0 flex-1 text-start">
                          <img src={rm.customImageUrl || BRAND_ASSETS.logo} alt={rm.title} className="h-10 w-10 rounded-xl object-cover ring-1 ring-[#6E142C]/25 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#1E1115] truncate">{rm.title}</p>
                            <p className="text-[10px] text-[#6A4F58] font-mono truncate">ID: {rm.id} · {rm.memberCount}</p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onToggleFollowRoom && (
                            <button
                              type="button"
                              onClick={() => onToggleFollowRoom(rm.id)}
                              className={`min-h-[30px] rounded-lg px-2.5 text-[10px] font-bold border ${isFollowed ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-[#C89222]/45 bg-[#FFF8E6] text-[#8A5B09]'}`}
                            >
                              {isFollowed ? (isAr ? 'إلغاء' : 'Unfollow') : (isAr ? 'متابعة' : 'Follow')}
                            </button>
                          )}
                          <button type="button" onClick={() => onJoinRoom?.(rm.id)} className="min-h-[30px] rounded-lg bg-[#6E142C] px-2.5 text-[10px] font-black text-white">
                            {isAr ? 'دخول' : 'Join'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {galleryPhotos.filter(Boolean).length > 0 && (
            <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#1E1115]">{isAr ? 'ألبوم الصور' : 'Photo Album'}</h3>
                <button onClick={() => setShowEditor(true)} className="text-[11px] font-bold text-[#6E142C]">{isAr ? 'تعديل' : 'Edit'}</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {galleryPhotos.filter(Boolean).map((p, idx) => (
                  <img key={idx} src={p} alt={`Gallery ${idx + 1}`} className="aspect-[3/4] rounded-xl object-cover border border-[#EADFE2]" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {profileTab === 'props' && (
        <div className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#1E1115]">{isAr ? 'الدعائم والمركبات' : 'Mounts & Props'}</h3>
            <button onClick={() => onOpenSubView('store')} className="text-[11px] font-bold text-[#6E142C] hover:underline">
              {isAr ? 'المتجر ‹' : 'Store ›'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {MOUNTS_SHOWCASE.map((mount) => {
              const active = selectedMountId === mount.id;
              return (
                <button
                  key={mount.id}
                  onClick={() => {
                    sfx.tap();
                    setSelectedMountId(mount.id);
                    try { localStorage.setItem('tafran_selected_mount', mount.id); } catch { /* ignore */ }
                    flash(isAr ? `تم اختيار «${mount.nameAr}»!` : `Equipped ${mount.nameEn}!`);
                  }}
                  className={`relative rounded-2xl border p-3 text-center space-y-1.5 bg-gradient-to-b ${mount.gradient} transition ${
                    active ? 'border-[#C89222] ring-2 ring-[#6E142C] scale-[1.02]' : 'border-white/20'
                  }`}
                >
                  <span className="absolute top-1.5 start-1.5 rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-black text-[#FFE28A]">{mount.tag}</span>
                  {active && (
                    <span className="absolute top-1.5 end-1.5 h-4 w-4 rounded-full bg-emerald-500 flex items-center justify-center">
                      <Check className="h-2.5 w-2.5 text-white" />
                    </span>
                  )}
                  <div className="pt-3 text-4xl drop-shadow">{mount.emoji}</div>
                  <p className="text-[11px] font-extrabold text-white truncate">{isAr ? mount.nameAr : mount.nameEn}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {profileTab === 'moments' && (
        <div className="space-y-3">
          {myMoments.length === 0 ? (
            <div className="rounded-3xl border border-[#EADFE2] bg-[#FCF1F6] p-8 text-center space-y-3">
              <p className="text-3xl">📸</p>
              <p className="text-sm font-black text-[#1E1115]">{isAr ? 'لا توجد منشورات بعد' : 'No posts yet'}</p>
              {onOpenMoments && (
                <button onClick={onOpenMoments} className="min-h-[40px] rounded-xl bg-[#6E142C] px-5 text-xs font-black text-white">
                  {isAr ? 'نشر لحظة جديدة' : 'Post a Moment'}
                </button>
              )}
            </div>
          ) : (
            myMoments.map((m) => (
              <div key={m.id} className="rounded-3xl border border-[#EADFE2] bg-white p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <img src={m.authorAvatar || profile.avatarUrl || BRAND_ASSETS.logo} alt={m.authorName} className="h-9 w-9 rounded-full object-cover ring-1 ring-[#9D2459]/40" />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#1E1115] truncate">{m.authorName}</p>
                    <p className="text-[10px] text-[#6A4F58]">{new Date(m.createdAt).toLocaleDateString(isAr ? 'ar' : 'en')}</p>
                  </div>
                </div>
                {m.text && <p className="text-xs text-[#1E1115] leading-relaxed">{m.text}</p>}
                {m.imageUrl && <img src={m.imageUrl} alt="Moment" className="w-full max-h-80 rounded-2xl object-cover border border-[#EADFE2]" />}
                <div className="flex items-center gap-4 text-[11px] text-[#6A4F58] pt-1 border-t border-[#F0E8EB]">
                  <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5 text-[#9D2459]" /> {m.likes.length}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 text-[#0F766E]" /> {m.comments.length}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* App Preferences Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <button
          onClick={onToggleLang}
          className="min-h-[46px] rounded-2xl border border-[#EADFE2] bg-white px-4 flex items-center justify-between text-xs font-bold text-[#1E1115] hover:bg-[#FDF4F6] shadow-xs"
        >
          <span className="inline-flex items-center gap-2"><Globe className="h-4 w-4 text-[#6E142C]" />{isAr ? 'اللغة' : 'Language'}</span>
          <span className="text-[#8A5B09]">{isAr ? 'العربية' : 'English'}</span>
        </button>

        <button
          onClick={toggleSound}
          className="min-h-[46px] rounded-2xl border border-[#EADFE2] bg-white px-4 flex items-center justify-between text-xs font-bold text-[#1E1115] hover:bg-[#FDF4F6] shadow-xs"
        >
          <span className="inline-flex items-center gap-2">
            {sfxOn ? <Volume2 className="h-4 w-4 text-[#6E142C]" /> : <VolumeX className="h-4 w-4 text-[#8E757E]" />}
            {isAr ? 'الصوت' : 'Sound'}
          </span>
          <span className="text-[#8A5B09]">{sfxOn ? (isAr ? 'مفعّل' : 'On') : isAr ? 'صامت' : 'Off'}</span>
        </button>

        <button
          onClick={onSignOut}
          className="min-h-[46px] rounded-2xl border border-rose-200 bg-rose-50 px-4 inline-flex items-center justify-center gap-2 text-xs font-black text-rose-700 hover:bg-rose-100"
        >
          <LogOut className="h-4 w-4" />
          {isAr ? 'تسجيل الخروج' : 'Sign Out'}
        </button>
      </div>

      <CustomProfileEntrance
        entrance={activeEntrance}
        displayName={profile.displayName}
        avatarUrl={profile.avatarUrl}
        lang={lang}
        onDone={() => setActiveEntrance(null)}
      />

      {showRoyalBadges && (
        <RoyalBadgesModal
          lang={lang}
          profile={profile}
          onClose={() => setShowRoyalBadges(false)}
        />
      )}

      {showLevelsView && (
        <LevelsProgressView
          lang={lang}
          profile={profile}
          wallet={wallet}
          onClose={() => setShowLevelsView(false)}
        />
      )}
    </div>
  );
};
