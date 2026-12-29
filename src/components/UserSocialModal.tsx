import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Crown,
  Eye,
  Gift,
  Lock,
  MessageCircle,
  Radio,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { sfx } from '../lib/sound';
import { CustomProfileEntrance } from './CustomProfileEntrance';
import { MediaAvatar } from './MediaAvatar';
import type { CustomCosmeticItem, Language } from '../types';

export interface DirectoryUser {
  uid: string;
  tafranId: string;
  displayName: string;
  avatarUrl: string;
  vipLevel: number;
  level: number;
  isOnline: boolean;
  currentRoomId: string | null;
  currentRoomTitle: string | null;
  isFriend: boolean;
  isFollowing: boolean;
  isSelf: boolean;
  isOwner?: boolean;
  isSuperAdmin?: boolean;
  friendsCount: number;
  followersCount: number;
  totalReceived?: string;
}

interface UserSocialModalProps {
  open: boolean;
  initialTargetId?: string | null;
  lang: Language;
  isSignedIn: boolean;
  authedFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onClose: () => void;
  onJoinRoom: (roomId: string) => void;
  onOpenDm?: (targetUid: string, targetName: string) => void;
  onVideoCall?: (target: { uid: string; tafranId: string; displayName: string; avatarUrl?: string }) => void;
  onSendVideoGift?: (target: { uid: string; tafranId: string; displayName: string }) => void;
  onSignIn: () => void;
  onToast: (msg: string) => void;
}

export const UserSocialModal: React.FC<UserSocialModalProps> = ({
  open,
  initialTargetId,
  lang,
  isSignedIn,
  authedFetch,
  onClose,
  onJoinRoom,
  onOpenDm,
  onVideoCall,
  onSendVideoGift,
  onSignIn,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<DirectoryUser | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [selectedCustomFrame, setSelectedCustomFrame] = useState<CustomCosmeticItem | null>(null);
  const [selectedEntrance, setSelectedEntrance] = useState<CustomCosmeticItem | null>(null);

  useEffect(() => {
    const tid = selectedUser?.tafranId;
    if (!tid) {
      setSelectedCustomFrame(null);
      setSelectedEntrance(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/cosmetics/custom/${encodeURIComponent(tid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { entrance?: CustomCosmeticItem | null; frame?: CustomCosmeticItem | null } | null) => {
        if (cancelled || !data) return;
        setSelectedCustomFrame(data.frame || null);
        if (data.entrance) setSelectedEntrance(data.entrance);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedUser?.tafranId]);

  const loadDirectory = useCallback(
    async (searchText: string) => {
      if (!isSignedIn) return;
      setLoading(true);
      setError(null);
      try {
        const qs = searchText.trim() ? `?q=${encodeURIComponent(searchText.trim())}` : '';
        const resp = await authedFetch(`/api/users/directory${qs}`);
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to load users');
        setUsers(Array.isArray(data.users) ? data.users : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل المستخدمين' : 'Failed to load');
      } finally {
        setLoading(false);
      }
    },
    [authedFetch, isAr, isSignedIn],
  );

  const openProfile = useCallback(
    async (targetId: string) => {
      if (!isSignedIn) return;
      setLoading(true);
      setError(null);
      try {
        const resp = await authedFetch(`/api/users/${encodeURIComponent(targetId)}/profile`);
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Profile not found');
        if (data.user) setSelectedUser(data.user as DirectoryUser);
      } catch (err) {
        setError(err instanceof Error ? err.message : isAr ? 'تعذر فتح الملف الشخصي' : 'Could not load profile');
      } finally {
        setLoading(false);
      }
    },
    [authedFetch, isAr, isSignedIn],
  );

  useEffect(() => {
    if (!open) return;
    if (!isSignedIn) return;
    setSelectedUser(null);
    void loadDirectory('');
    if (initialTargetId) {
      void openProfile(initialTargetId);
    }
  }, [open, isSignedIn, initialTargetId, loadDirectory, openProfile]);

  useEffect(() => {
    if (!open || !isSignedIn) return;
    const t = window.setTimeout(() => {
      void loadDirectory(query);
    }, 260);
    return () => window.clearTimeout(t);
  }, [query, open, isSignedIn, loadDirectory]);

  const toggleRelation = async (target: DirectoryUser, action: 'add' | 'remove' | 'follow' | 'unfollow') => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    sfx.tap();
    setBusyUid(target.uid);
    try {
      const resp = await authedFetch('/api/friends/toggle', {
        method: 'POST',
        body: JSON.stringify({ targetId: target.uid, action }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        onToast(data.error || (isAr ? 'تعذر تنفيذ الإجراء.' : 'Action failed.'));
        return;
      }
      const patch = {
        isFriend: Boolean(data.isFriend),
        isFollowing: Boolean(data.isFollowing),
        friendsCount: Number(data.friendsCount ?? target.friendsCount),
        followersCount: Number(data.followersCount ?? target.followersCount),
      };
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, ...patch } : u)));
      setSelectedUser((prev) => (prev && prev.uid === target.uid ? { ...prev, ...patch } : prev));
      if (action === 'add') onToast(isAr ? `تمت إضافة ${target.displayName} كصديق وتفعّلت متابعته!` : `Added ${target.displayName} as friend!`);
      if (action === 'remove') onToast(isAr ? `تمت إزالة ${target.displayName} من الأصدقاء.` : `Removed friend.`);
      if (action === 'follow') onToast(isAr ? `بدأت تتبع ${target.displayName} الآن!` : `Following ${target.displayName}!`);
      if (action === 'unfollow') onToast(isAr ? `تم إلغاء التتبع.` : `Unfollowed.`);
    } catch {
      onToast(isAr ? 'حدث خطأ في الاتصال.' : 'Network error.');
    } finally {
      setBusyUid(null);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-3xl border border-[#6E142C]/25 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — Unified Burgundy */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#E8C56E]/35 tafran-burgundy-bar px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedUser ? (
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0"
                aria-label={isAr ? 'رجوع' : 'Back'}
              >
                <ArrowRight className={`h-4 w-4 ${isAr ? '' : 'rotate-180'}`} />
              </button>
            ) : (
              <Users className="h-5 w-5 text-[#FFE28A] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {selectedUser
                  ? selectedUser.displayName
                  : isAr
                    ? 'البحث بالآيدي · الأصدقاء والتتبع'
                    : 'Search by ID · Friends & Track'}
              </h2>
              <p className="text-[11px] text-white/80 truncate">
                {selectedUser
                  ? `ID: ${selectedUser.tafranId}`
                  : isAr
                    ? 'يظهر لك جميع أعضاء Tafran Chat تلقائياً مع موقع الغرفة المباشر'
                    : 'All Tafran Chat members with live room tracking'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!selectedUser && isSignedIn && (
              <button
                type="button"
                onClick={() => void loadDirectory(query)}
                className="h-9 w-9 rounded-xl bg-white/12 hover:bg-white/22 flex items-center justify-center text-white"
                title={isAr ? 'تحديث القائمة' : 'Refresh'}
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-xl bg-white/12 hover:bg-white/22 flex items-center justify-center text-white"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center space-y-4 bg-white">
            <Users className="h-12 w-12 text-[#6E142C]" />
            <p className="text-sm font-bold text-[#1E1115]">
              {isAr ? 'سجّل دخولك للبحث عن الأعضاء وإضافة الأصدقاء وتتبع الغرف' : 'Sign in to search members, add friends, and track live rooms'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignIn();
              }}
              className="min-h-[44px] rounded-2xl bg-[#6E142C] hover:bg-[#520D20] px-6 text-sm font-black text-[#FFE28A] transition"
            >
              {isAr ? 'تسجيل الدخول عبر Google' : 'Sign In with Google'}
            </button>
          </div>
        ) : selectedUser ? (
          /* User Profile & Live Room Tracking View */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-white">
            <div className="rounded-3xl border border-[#C89222]/40 bg-gradient-to-b from-[#7A1832] via-[#5B1024] to-[#3B0816] p-5 flex flex-col items-center text-center space-y-3 shadow-md">
              <div
                className="relative rounded-full p-0.5"
                style={
                  selectedCustomFrame
                    ? {
                        border: `3px solid ${selectedCustomFrame.borderColor}`,
                        boxShadow: `0 0 24px ${selectedCustomFrame.glowColor}aa`,
                      }
                    : undefined
                }
              >
                <MediaAvatar
                  src={selectedUser.avatarUrl}
                  alt={selectedUser.displayName}
                  className={`h-24 w-24 rounded-full object-cover ${selectedCustomFrame ? '' : 'ring-2 ring-[#FFE28A]'}`}
                />
                {selectedCustomFrame?.mediaUrl && (
                  <img
                    src={selectedCustomFrame.mediaUrl}
                    alt={selectedCustomFrame.name}
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] object-contain"
                  />
                )}
                <span
                  className={`absolute bottom-1 end-1 h-4 w-4 rounded-full border-2 border-[#3B0816] ${
                    selectedUser.isOnline ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
              </div>
              <CustomProfileEntrance
                entrance={selectedEntrance}
                displayName={selectedUser.displayName}
                avatarUrl={selectedUser.avatarUrl}
                lang={lang}
                onDone={() => setSelectedEntrance(null)}
              />
              <div>
                <h3 className="text-xl font-black text-white flex items-center justify-center gap-1.5">
                  <span>{selectedUser.displayName}</span>
                  {selectedUser.vipLevel > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-white/15 border border-[#FFE28A]/55 px-2 py-0.5 text-[10px] font-black text-[#FFE28A]">
                      <Crown className="h-3 w-3" />
                      VIP {selectedUser.vipLevel}
                    </span>
                  )}
                </h3>
                <p className="mt-1 flex items-center justify-center gap-1.5 font-mono text-xs text-[#FFE28A]">
                  <span>ID: {selectedUser.tafranId}</span>
                  {(selectedUser.isOwner || selectedUser.tafranId === '100001') && (
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-300/70 bg-amber-400/20 px-2 py-0.5 font-sans text-[10px] font-black text-[#FFE28A] shadow">
                      <Crown className="h-2.5 w-2.5 text-[#FFE28A]" />
                      مالك التطبيق
                    </span>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 w-full max-w-sm pt-2">
                <div className="rounded-2xl bg-white/12 border border-white/15 py-2.5">
                  <p className="font-mono text-base font-black text-white">{selectedUser.level}</p>
                  <p className="text-[10px] text-white/80">{isAr ? 'المستوى' : 'Level'}</p>
                </div>
                <div className="rounded-2xl bg-white/12 border border-white/15 py-2.5">
                  <p className="font-mono text-base font-black text-white">{selectedUser.friendsCount}</p>
                  <p className="text-[10px] text-white/80">{isAr ? 'الأصدقاء' : 'Friends'}</p>
                </div>
                <div className="rounded-2xl bg-white/12 border border-white/15 py-2.5">
                  <p className="font-mono text-base font-black text-white">{selectedUser.followersCount}</p>
                  <p className="text-[10px] text-white/80">{isAr ? 'المتابعون' : 'Followers'}</p>
                </div>
              </div>
            </div>

            {/* Live Location / Tracking Card */}
            <div className="rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#1E1115] flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-[#6E142C]" />
                  {isAr ? 'تتبع التواجد المباشر' : 'Live Location Tracking'}
                </span>
                <span className={`text-[11px] font-bold ${selectedUser.isOnline ? 'text-emerald-700' : 'text-[#6A4F58]'}`}>
                  {selectedUser.isOnline ? (isAr ? 'متصل الآن' : 'Online now') : (isAr ? 'غير متصل حالياً' : 'Offline')}
                </span>
              </div>

              {selectedUser.currentRoomId ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-emerald-800 flex items-center gap-1.5 truncate">
                      <Radio className="h-3.5 w-3.5 shrink-0" />
                      {selectedUser.currentRoomTitle || (isAr ? 'غرفة صوتية نشطة' : 'Active Room')}
                    </p>
                    <p className="text-[10px] text-emerald-700 mt-0.5">
                      {isAr ? 'العضو متواجد داخل هذه الغرفة الآن' : 'Currently inside this room'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.tap();
                      onJoinRoom(selectedUser.currentRoomId!);
                      onClose();
                    }}
                    className="shrink-0 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 text-xs font-black text-white transition"
                  >
                    {isAr ? 'انضمام لغرفته' : 'Join Room'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#6A4F58] rounded-xl bg-white border border-[#EADFE2] px-3 py-2.5">
                  {selectedUser.isOnline
                    ? (isAr ? 'العضو متصل داخل التطبيق لكنه ليس داخل أي غرفة صوتية حالياً.' : 'Online in the app, not in a room right now.')
                    : (isAr ? 'العضو غير متصل حالياً. يمكنك متابعته لتتبعه عند دخوله.' : 'Currently offline. Follow to track when active.')}
                </p>
              )}
            </div>

            {!selectedUser.isSelf && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busyUid === selectedUser.uid}
                    onClick={() => void toggleRelation(selectedUser, selectedUser.isFriend ? 'remove' : 'add')}
                    className={`min-h-[46px] rounded-2xl text-xs font-black inline-flex items-center justify-center gap-2 transition disabled:opacity-50 ${
                      selectedUser.isFriend
                        ? 'border border-[#DECED3] bg-[#FBF8F9] text-[#5E464E] hover:bg-rose-50 hover:text-rose-700'
                        : 'bg-[#6E142C] text-[#FFE28A] hover:bg-[#520D20]'
                    }`}
                  >
                    {selectedUser.isFriend ? <UserMinus className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    {selectedUser.isFriend
                      ? (isAr ? 'إزالة الصديق' : 'Remove Friend')
                      : (isAr ? 'إضافة صديق' : 'Add Friend')}
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === selectedUser.uid}
                    onClick={() => void toggleRelation(selectedUser, selectedUser.isFollowing ? 'unfollow' : 'follow')}
                    className={`min-h-[46px] rounded-2xl border text-xs font-black inline-flex items-center justify-center gap-2 transition disabled:opacity-50 ${
                      selectedUser.isFollowing
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-[#6E142C]/25 bg-[#FDF4F6] text-[#6E142C] hover:bg-[#F7E5EA]'
                    }`}
                  >
                    {selectedUser.isFollowing ? <UserCheck className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {selectedUser.isFollowing
                      ? (isAr ? 'تتابعه الآن' : 'Following')
                      : (isAr ? 'متابعة' : 'Follow')}
                  </button>
                </div>

                {/* Real 1-to-1 Video Call + Video Gift directly by ID */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.tap();
                      onVideoCall?.({
                        uid: selectedUser.uid,
                        tafranId: selectedUser.tafranId,
                        displayName: selectedUser.displayName,
                        avatarUrl: selectedUser.avatarUrl,
                      });
                      onClose();
                    }}
                    className="min-h-[44px] rounded-2xl border border-[#0F766E]/30 bg-[#EFFAF8] text-xs font-black text-[#0F766E] hover:bg-[#DEF3EF] inline-flex items-center justify-center gap-2 transition"
                  >
                    <Video className="h-4 w-4" />
                    <span>{isAr ? 'اتصال فيديو' : 'Video Call'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.tap();
                      onSendVideoGift?.({
                        uid: selectedUser.uid,
                        tafranId: selectedUser.tafranId,
                        displayName: selectedUser.displayName,
                      });
                    }}
                    className="min-h-[44px] rounded-2xl border border-[#C89222]/45 bg-[#FFF7E2] text-xs font-black text-[#8A5B09] hover:brightness-97 inline-flex items-center justify-center gap-2 transition"
                  >
                    <Gift className="h-4 w-4" />
                    <span>{isAr ? 'هدية فيديو' : 'Video Gift'}</span>
                  </button>
                </div>

                {/* Private Message (strictly Friends Only) */}
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedUser.isFriend) {
                      onToast(isAr ? 'لا يمكنك إرسال رسالة خاصة إلا للأصدقاء فقط! أضفه كصديق أولاً.' : 'Friends only! Add as friend first.');
                      return;
                    }
                    sfx.tap();
                    if (onOpenDm) {
                      onOpenDm(selectedUser.uid, selectedUser.displayName);
                      onClose();
                    }
                  }}
                  className={`w-full min-h-[44px] rounded-2xl border text-xs font-black inline-flex items-center justify-center gap-2 transition ${
                    selectedUser.isFriend
                      ? 'border-[#6E142C]/30 bg-[#FDF4F6] text-[#6E142C] hover:bg-[#F7E5EA]'
                      : 'border-[#EADFE2] bg-[#FBF8F9] text-[#6A4F58]'
                  }`}
                >
                  {selectedUser.isFriend ? <MessageCircle className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {selectedUser.isFriend
                    ? (isAr ? 'إرسال رسالة خاصة' : 'Send Private Message')
                    : (isAr ? 'الرسائل الخاصة للأصدقاء فقط (أضف كصديق أولاً)' : 'Direct messages are friends only')}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Automatic Directory + Search by ID */
          <>
            <div className="shrink-0 p-3.5 border-b border-[#EADFE2] bg-[#FBF8F9]">
              <div className="relative">
                <Search className="h-4 w-4 text-[#6E142C] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث بالآيدي (ID) أو اسم العضو...' : 'Search by ID or name...'}
                  className="w-full min-h-[44px] rounded-2xl border border-[#DECED3] bg-white ps-10 pe-4 text-xs sm:text-sm font-bold text-[#1E1115] placeholder:text-[#8E757E] focus:border-[#6E142C] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 bg-white">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              {loading && users.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#6A4F58]">
                  {isAr ? 'جاري تحميل الأعضاء...' : 'Loading members...'}
                </p>
              ) : users.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#6A4F58]">
                  {isAr ? 'لا يوجد أعضاء مطابقون لبحثك.' : 'No matching members found.'}
                </p>
              ) : (
                users.map((u) => (
                  <div
                    key={u.uid}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#EADFE2] bg-[#FBF8F9] p-2.5 sm:p-3 hover:border-[#6E142C]/35 transition"
                  >
                    <button
                      type="button"
                      onClick={() => void openProfile(u.uid)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start"
                    >
                      <div className="relative shrink-0">
                        <MediaAvatar
                          src={u.avatarUrl}
                          alt={u.displayName}
                          className="h-11 w-11 rounded-full object-cover ring-2 ring-[#6E142C]/15"
                        />
                        <span
                          className={`absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-white ${
                            u.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-black text-[#1E1115] truncate flex items-center gap-1.5">
                          <span className="truncate">{u.displayName}</span>
                          {u.isSelf && (
                            <span className="rounded bg-[#EADFE2] px-1.5 py-0.5 text-[9px] text-[#5E464E] shrink-0">
                              {isAr ? 'أنت' : 'You'}
                            </span>
                          )}
                          {u.vipLevel > 0 && (
                            <span className="rounded bg-[#FFF7E2] border border-[#C89222]/35 px-1.5 py-0.5 text-[9px] text-[#8A5B09] shrink-0">
                              VIP {u.vipLevel}
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] font-mono font-bold text-[#6E142C] truncate flex items-center gap-1.5">
                          <span>ID: {u.tafranId}</span>
                          {(u.isOwner || u.tafranId === '100001') && (
                            <span className="rounded bg-[#6E142C] px-1.5 py-0.5 font-sans text-[9px] font-black text-[#FFE28A] shrink-0">
                              مالك التطبيق
                            </span>
                          )}
                        </p>
                        <p className={`text-[10px] font-semibold truncate ${u.currentRoomId ? 'text-emerald-700' : 'text-[#6A4F58]'}`}>
                          {u.currentRoomId
                            ? `🎙️ ${u.currentRoomTitle || (isAr ? 'داخل غرفة الآن' : 'In room')}`
                            : u.isOnline
                              ? (isAr ? 'متصل الآن' : 'Online')
                              : (isAr ? 'غير متصل' : 'Offline')}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {u.currentRoomId && !u.isSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.tap();
                            onJoinRoom(u.currentRoomId!);
                            onClose();
                          }}
                          className="min-h-[34px] rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 text-[10px] font-black text-emerald-700 hover:bg-emerald-100"
                        >
                          {isAr ? 'تتبع' : 'Join'}
                        </button>
                      )}
                      {!u.isSelf && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void toggleRelation(u, u.isFriend ? 'remove' : 'add')}
                          className={`min-h-[34px] rounded-xl px-2.5 text-[10px] font-black inline-flex items-center gap-1 transition disabled:opacity-50 ${
                            u.isFriend
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'bg-[#6E142C] text-[#FFE28A] hover:bg-[#520D20]'
                          }`}
                        >
                          {u.isFriend ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                          <span className="hidden sm:inline">
                            {u.isFriend ? (isAr ? 'صديق' : 'Friend') : (isAr ? 'إضافة' : 'Add')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
