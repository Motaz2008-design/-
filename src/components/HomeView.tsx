import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Crown,
  Gem,
  Gift,
  Heart,
  ImagePlus,
  Lock,
  Megaphone,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BRAND_ASSETS, getRoomCoverImage } from '../data/catalog';
import { compressRoomImage } from '../lib/imageUtils';
import type { RoomSummary } from '../hooks/useVoiceRoom';
import type {
  AnnouncementRecord,
  Language,
  RoomCategory,
  SubView,
  UserProfile,
  WalletSummary,
} from '../types';

interface HomeViewProps {
  lang: Language;
  profile: UserProfile | null;
  wallet: WalletSummary | null;
  rooms: RoomSummary[];
  onlineCount: number;
  announcements: AnnouncementRecord[];
  onOpenRoom: (roomId: string) => void;
  onCreateRoom: (payload: {
    title: string;
    description: string;
    category: RoomCategory;
    theme: 'royal' | 'palace' | 'desert' | 'obsidian';
    customImageUrl?: string;
    seatCount: number;
    isPrivate: boolean;
    password?: string;
  }) => void;
  onOpenSubView: (view: SubView) => void;
  onOpenWhispers?: () => void;
  onSignIn: () => void;
}

const FAV_KEY = 'tafran_fav_rooms';

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  profile,
  rooms,
  onlineCount,
  announcements,
  onOpenRoom,
  onCreateRoom,
  onOpenSubView,
  onOpenWhispers,
  onSignIn,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Create Room Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RoomCategory>('new');
  const [theme, setTheme] = useState<'royal' | 'palace' | 'desert' | 'obsidian'>('royal');
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [imgError, setImgError] = useState<string | null>(null);
  const [seatCount, setSeatCount] = useState(8);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');

  const toggleFav = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    try {
      const dataUrl = await compressRoomImage(file);
      setCustomImageUrl(dataUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : isAr ? 'تعذر معالجة الصورة.' : 'Image failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return;
    onCreateRoom({
      title: title.trim(),
      description: description.trim() || (isAr ? 'غرفة صوتية مباشرة في طفران شات' : 'Live voice room on Tafran Chat'),
      category,
      theme,
      customImageUrl: customImageUrl.trim() || undefined,
      seatCount,
      isPrivate,
      password: password.trim() || undefined,
    });
    setTitle('');
    setDescription('');
    setCustomImageUrl('');
    setImgError(null);
    setPassword('');
    setShowCreateModal(false);
  };

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...rooms].sort((a, b) => {
      if (a.isGolden !== b.isGolden) return a.isGolden ? -1 : 1;
      return (b.memberCount || 0) - (a.memberCount || 0);
    });
    return sorted.filter((r) => {
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [query, rooms]);

  const top1 = filteredRooms[0] || null;
  const top2 = filteredRooms[1] || null;
  const top3 = filteredRooms[2] || null;

  const allCovers = useMemo(() => {
    const list = rooms.map((r) => getRoomCoverImage(r)).filter(Boolean);
    return list.length > 0 ? list : [BRAND_ASSETS.heroLounge, BRAND_ASSETS.vipClubBg, BRAND_ASSETS.oudMusicBg];
  }, [rooms]);

  return (
    <div className="space-y-4 pb-6 max-w-lg mx-auto" dir={isAr ? 'rtl' : 'ltr'}>
      {/* 1. Royal Palace Welcome Hero Banner ("مرحباً بك في عالم الملوك") */}
      <div className="relative overflow-hidden rounded-[26px] border-2 border-[#E8C56E]/75 shadow-[0_14px_34px_rgba(122,24,48,0.16)] bg-gradient-to-l from-[#FFFDF7] via-[#FCEBD2] to-[#F5D6A8]">
        <img
          src={BRAND_ASSETS.heroLounge}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-y-0 start-0 h-full w-[55%] object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#FFFDF7] via-[#FFF6E5]/85 to-transparent" />
        <div className="relative p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 text-right space-y-1">
            <p className="text-[13px] font-black text-[#6E142C]">
              {isAr ? 'مرحباً بك في' : 'Welcome to'}
            </p>
            <h1 className="text-[28px] sm:text-[32px] font-black leading-none bg-gradient-to-b from-[#9E6B12] via-[#D4AF37] to-[#7A4A06] bg-clip-text text-transparent drop-shadow-[0_2px_4px_rgba(255,255,255,0.85)]">
              {isAr ? 'عالم الملوك' : 'Royal World'}
            </h1>
            <p className="text-[11px] font-bold text-[#5C2332] pt-1">
              {isAr ? 'حيث يجتمع النخبة في أجواء تليق بالملوك' : 'Where elites gather in royal style'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!profile) {
                    onSignIn();
                    return;
                  }
                  setShowCreateModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-full royal-gold-btn px-2.5 py-1 text-[10px] font-black shadow-sm hover:brightness-105 transition"
              >
                <Plus className="h-3 w-3 text-[#4A0B1C]" />
                <span>{isAr ? 'إنشاء غرفة' : 'New Room'}</span>
              </button>
              {onOpenWhispers && (
                <button
                  type="button"
                  onClick={onOpenWhispers}
                  className="inline-flex items-center gap-1 rounded-full royal-crimson-btn px-2.5 py-1 text-[10px] font-black"
                >
                  <Sparkles className="h-3 w-3 text-[#FFE28A]" />
                  {isAr ? 'الهمسات' : 'Whispers'}
                </button>
              )}
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/50 bg-white/85 px-2 py-1 text-[10px] font-black text-[#6E142C]">
                {onlineCount} {isAr ? 'متصل' : 'online'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenSubView('wallet')}
            className="shrink-0 flex flex-col items-center gap-1 group"
          >
            <span className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#DC2626] via-[#9E142C] to-[#6E0D1F] border-2 border-[#FFE28A] shadow-[0_8px_20px_rgba(122,24,48,0.4)] flex items-center justify-center group-hover:scale-105 transition">
              <Gift className="h-7 w-7 text-[#FFE28A]" />
            </span>
            <span className="rounded-full border border-[#D4AF37]/75 bg-gradient-to-b from-[#FFF9EB] to-[#FDE7B2] px-2.5 py-0.5 text-[9.5px] font-black text-[#6E142C] shadow whitespace-nowrap">
              {isAr ? 'هدية يومية مجانية' : 'Daily Free Gift'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Three Metallic Wreath Podium Circles (2 Silver • 1 Gold Center • 3 Bronze) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-black text-[#6E142C]">
            {isAr ? 'فرسان القمة' : 'Top Podium'}
          </span>
          <button
            type="button"
            onClick={() => onOpenSubView('leaderboards')}
            className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#7A1830] hover:underline"
          >
            <span>{isAr ? 'عرض الكل' : 'View all'}</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 items-end gap-2 pt-2 pb-1">
          {/* Rank 2 - Silver */}
          <button
            type="button"
            onClick={() => top2 ? onOpenRoom(top2.id) : onOpenSubView('leaderboards')}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="relative flex flex-col items-center">
              <Crown className="h-4 w-4 text-[#94A3B8] fill-[#E2E8F0] -mb-1 z-10 drop-shadow" />
              <div className="h-[74px] w-[74px] rounded-full p-[4px] bg-gradient-to-b from-[#F8FAFC] via-[#94A3B8] to-[#475569] shadow-[0_6px_16px_rgba(71,85,105,0.3)] group-hover:scale-105 transition">
                <img
                  src={top2 ? getRoomCoverImage(top2) : allCovers[1 % allCovers.length]}
                  alt={top2?.title || 'TOP 2'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover border-2 border-white"
                />
              </div>
              <span className="absolute -bottom-2 h-6 w-6 rounded-full bg-gradient-to-b from-[#E2E8F0] to-[#64748B] border-2 border-white text-[11px] font-black text-white flex items-center justify-center shadow">
                2
              </span>
            </div>
            <span className="mt-2 max-w-full truncate text-[10px] font-black text-[#475569]">
              {top2?.title || 'TOP 2'}
            </span>
          </button>

          {/* Rank 1 - Gold (Larger Center) */}
          <button
            type="button"
            onClick={() => top1 ? onOpenRoom(top1.id) : onOpenSubView('leaderboards')}
            className="flex flex-col items-center gap-1 group -mt-2"
          >
            <div className="relative flex flex-col items-center">
              <Crown className="h-6 w-6 text-[#FFE28A] fill-[#D4AF37] -mb-1.5 z-10 drop-shadow-[0_2px_8px_rgba(212,175,55,0.8)]" />
              <div className="h-[96px] w-[96px] rounded-full p-[5px] bg-gradient-to-b from-[#FFF3B8] via-[#E5B83C] to-[#9E6B12] shadow-[0_8px_24px_rgba(212,175,55,0.5)] animate-top1-glow group-hover:scale-105 transition">
                <img
                  src={top1 ? getRoomCoverImage(top1) : allCovers[0]}
                  alt={top1?.title || 'TOP 1'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover border-2 border-[#FFFBEB]"
                />
              </div>
              <span className="absolute -bottom-2.5 h-7 w-7 rounded-full bg-gradient-to-b from-[#FFE68C] to-[#B7791F] border-2 border-white text-xs font-black text-[#4A0B1C] flex items-center justify-center shadow">
                1
              </span>
            </div>
            <span className="mt-2.5 max-w-full truncate text-[11px] font-black text-[#7A1830]">
              {top1?.title || 'TOP 1'}
            </span>
          </button>

          {/* Rank 3 - Bronze */}
          <button
            type="button"
            onClick={() => top3 ? onOpenRoom(top3.id) : onOpenSubView('leaderboards')}
            className="flex flex-col items-center gap-1 group"
          >
            <div className="relative flex flex-col items-center">
              <Crown className="h-4 w-4 text-[#FDBA74] fill-[#C2784A] -mb-1 z-10 drop-shadow" />
              <div className="h-[74px] w-[74px] rounded-full p-[4px] bg-gradient-to-b from-[#FED7AA] via-[#C2784A] to-[#7C2D12] shadow-[0_6px_16px_rgba(124,45,18,0.28)] group-hover:scale-105 transition">
                <img
                  src={top3 ? getRoomCoverImage(top3) : allCovers[2 % allCovers.length]}
                  alt={top3?.title || 'TOP 3'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover border-2 border-white"
                />
              </div>
              <span className="absolute -bottom-2 h-6 w-6 rounded-full bg-gradient-to-b from-[#FDBA74] to-[#9A3412] border-2 border-white text-[11px] font-black text-white flex items-center justify-center shadow">
                3
              </span>
            </div>
            <span className="mt-2 max-w-full truncate text-[10px] font-black text-[#7C2D12]">
              {top3?.title || 'TOP 3'}
            </span>
          </button>
        </div>
      </div>

      {/* 3. White-Gold Search Pill */}
      <div className="relative rounded-full royal-silk-card p-1 flex items-center gap-2">
        <span className="h-9 w-9 rounded-full royal-crimson-btn flex items-center justify-center shrink-0">
          <Search className="h-4 w-4" />
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isAr ? 'ابحث عن غرفة...' : 'Search a room...'}
          className="flex-1 bg-transparent text-xs font-bold text-[#35111B] placeholder:text-[#8E6D76] focus:outline-none pe-2"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="h-7 w-7 rounded-full hover:bg-[#F5E7D2] flex items-center justify-center text-[#7A1830] me-1"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Optional Announcement Ticker */}
      {announcements.length > 0 && (
        <section className="rounded-2xl border border-[#D4AF37]/45 bg-[#FFF9ED] px-3 py-2 flex items-center gap-2">
          <Megaphone className="h-3.5 w-3.5 text-[#7A1830] shrink-0" />
          <p className="min-w-0 flex-1 text-[11px] truncate">
            <span className="font-black text-[#7A1830]">{announcements[0].title}: </span>
            <span className="text-[#5C2332]">{announcements[0].body}</span>
          </p>
        </section>
      )}

      {/* 4. Horizontal Royal Silk Room Cards (Right-side cover image, LIVE + TOP 1/2/3, title + crown + avatars + heart) */}
      {filteredRooms.length === 0 ? (
        <div className="royal-silk-card rounded-3xl p-8 text-center space-y-3">
          <Crown className="h-8 w-8 text-[#C89222] mx-auto" />
          <p className="text-xs font-bold text-[#6A3846]">
            {isAr ? 'لا توجد غرف مطابقة حالياً.' : 'No matching rooms found.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRooms.map((room, idx) => {
            const rank = idx + 1;
            const cover = getRoomCoverImage(room);
            const isFav = favorites.includes(room.id);
            const occupied = room.occupiedSeats || 0;
            const seatTotal = room.seatCount || 8;
            return (
              <div
                key={room.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenRoom(room.id)}
                onKeyDown={(e) => e.key === 'Enter' && onOpenRoom(room.id)}
                className="group relative flex items-stretch gap-3 rounded-[22px] royal-silk-card p-2.5 cursor-pointer hover:border-[#D4AF37] transition"
              >
                {/* Right-side Cover Image (first in RTL flex) */}
                <div className="relative h-[96px] w-[142px] sm:w-[156px] shrink-0 overflow-hidden rounded-[16px] border border-[#D4AF37]/55 bg-[#4A0B1C]">
                  <img
                    src={cover}
                    alt={room.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
                  {/* LIVE red pill + TOP badge */}
                  <div className="absolute top-1.5 inset-x-1.5 flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[9px] font-black text-white shadow">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      LIVE
                    </span>
                    <span className="rounded-full bg-gradient-to-b from-[#6B3E07] to-[#2B1502] border border-[#FFE28A]/80 px-2 py-0.5 text-[9px] font-black text-[#FFE28A] shadow">
                      TOP {rank}
                    </span>
                  </div>
                  {room.isLocked && (
                    <span className="absolute bottom-1.5 start-1.5 h-5 w-5 rounded-full bg-black/70 flex items-center justify-center text-[#FFE28A]">
                      <Lock className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>

                {/* Left-side Room Info */}
                <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-[16px] font-black text-[#5C0D22] truncate">{room.title}</h3>
                      <Crown className="h-3.5 w-3.5 text-[#D4AF37] fill-[#FFE28A] shrink-0" />
                    </div>
                    <p className="text-[11px] font-bold text-[#7A515E] truncate">
                      {room.description || room.ownerName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="flex items-center -space-x-2 rtl:space-x-reverse shrink-0">
                        {[0, 1, 2, 3].map((i) => (
                          <img
                            key={`${room.id}-m-${i}`}
                            src={allCovers[(idx + i) % allCovers.length]}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-6 w-6 rounded-full object-cover border-2 border-white shadow-sm"
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#0F766E] tabular-nums">
                        <Gem className="h-3 w-3 text-[#0EA5A4]" />
                        {occupied}/{seatTotal}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleFav(e, room.id)}
                      aria-label={isAr ? 'مفضلة' : 'Favorite'}
                      className="h-8 w-8 rounded-full border border-[#D4AF37]/45 bg-white shadow-sm flex items-center justify-center hover:bg-[#FFF1F2] shrink-0"
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#8B1631]'}`} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Room button moved compactly to the top hero bar */}

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A0610]/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border-2 border-[#D4AF37]/60 bg-[#FFFBF5] p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-[#6E142C]">{isAr ? 'إنشاء غرفة صوتية جديدة' : 'Create a New Voice Room'}</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#F5E7D2] text-[#6E142C]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'اسم الغرفة' : 'Room Title'}</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: سهرة طفران المسائية' : 'e.g. Evening Royal Lounge'}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/50 bg-white px-3.5 text-sm text-[#35111B] focus:border-[#7A1830] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'وصف الغرفة' : 'Description'}</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={isAr ? 'اكتب موضوع الغرفة أو الترحيب...' : 'Topic or welcome note...'}
                  className="w-full rounded-xl border border-[#D4AF37]/50 bg-white p-3 text-sm text-[#35111B] focus:border-[#7A1830] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'التصنيف' : 'Category'}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RoomCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/50 bg-white px-3 text-sm text-[#35111B] focus:border-[#7A1830] focus:outline-none"
                  >
                    <option value="new">{isAr ? 'جديدة' : 'New'}</option>
                    <option value="popular">{isAr ? 'شعبية' : 'Popular'}</option>
                    <option value="golden">{isAr ? 'غرفة ذهبية' : 'Golden'}</option>
                    <option value="games">{isAr ? 'ألعاب ومسابقات' : 'Games'}</option>
                    <option value="agency">{isAr ? 'وكالة' : 'Agency'}</option>
                    <option value="featured">{isAr ? 'مميزة' : 'Featured'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'عدد المقاعد الصوتية' : 'Voice Seats'}</label>
                  <select
                    value={seatCount}
                    onChange={(e) => setSeatCount(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4AF37]/50 bg-white px-3 text-sm text-[#35111B] focus:border-[#7A1830] focus:outline-none"
                  >
                    <option value={8}>8 {isAr ? 'مقاعد' : 'Seats'}</option>
                    <option value={10}>10 {isAr ? 'مقاعد' : 'Seats'}</option>
                    <option value={12}>12 {isAr ? 'مقعداً' : 'Seats'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'صورة الغلاف' : 'Room Cover Image'}</label>
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 rounded-xl overflow-hidden border border-[#D4AF37]/50 bg-white shrink-0">
                    <img
                      src={customImageUrl || getRoomCoverImage({ id: title || 'new', category, theme })}
                      alt="preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="min-h-[40px] w-full rounded-xl border border-dashed border-[#D4AF37] bg-[#FFF5E2] hover:bg-[#FDEBC8] px-3 inline-flex items-center justify-center gap-2 text-xs font-bold text-[#6E142C] cursor-pointer">
                      <ImagePlus className="h-4 w-4" />
                      <span>{isAr ? 'رفع صورة من جهازك' : 'Upload image'}</span>
                      <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                    </label>
                    {customImageUrl && (
                      <button
                        type="button"
                        onClick={() => setCustomImageUrl('')}
                        className="text-[11px] text-rose-600 hover:underline font-semibold"
                      >
                        {isAr ? 'إزالة الصورة المخصصة' : 'Remove custom image'}
                      </button>
                    )}
                    {imgError && <p className="text-[11px] text-rose-600">{imgError}</p>}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C2332] mb-1.5">{isAr ? 'الخلفية' : 'Theme'}</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'royal' as const, ar: 'ملكية' },
                    { id: 'palace' as const, ar: 'القصر' },
                    { id: 'desert' as const, ar: 'الصحراء' },
                    { id: 'obsidian' as const, ar: 'أوبسيديان' },
                  ].map((th) => (
                    <button
                      type="button"
                      key={th.id}
                      onClick={() => setTheme(th.id)}
                      className={`min-h-[38px] rounded-xl border text-xs font-bold transition ${
                        theme === th.id
                          ? 'royal-crimson-btn'
                          : 'border-[#D4AF37]/40 bg-white text-[#5C2332]'
                      }`}
                    >
                      {th.ar}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#35111B] cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="h-4 w-4 accent-[#7A1830]"
                  />
                  {isAr ? 'غرفة خاصة' : 'Private Room'}
                </label>
                <input
                  type="password"
                  maxLength={32}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة مرور (اختياري)' : 'Password (optional)'}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4AF37]/50 bg-white px-3 text-xs text-[#35111B] focus:border-[#7A1830] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#D4AF37]/45 px-5 text-sm font-bold text-[#5C2332] hover:bg-[#FFF3E2]"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl royal-crimson-btn px-6 text-sm font-black hover:brightness-110"
                >
                  {isAr ? 'إنشاء ودخول الغرفة' : 'Create & Join'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
