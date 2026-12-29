import React, { useMemo, useState } from 'react';
import { Heart, ImagePlus, Lock, Mic, Plus, Search, Users, X } from 'lucide-react';
import { BRAND_ASSETS } from '../data/catalog';
import { compressRoomImage } from '../lib/imageUtils';
import type { RoomSummary } from '../hooks/useVoiceRoom';
import type { Language, RoomCategory } from '../types';

interface VoiceRoomsViewProps {
  lang: Language;
  rooms: RoomSummary[];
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
  showCreateModal: boolean;
  setShowCreateModal: (v: boolean) => void;
}

const FAV_KEY = 'tafran_fav_rooms';

export const VoiceRoomsView: React.FC<VoiceRoomsViewProps> = ({
  lang,
  rooms,
  onOpenRoom,
  onCreateRoom,
  showCreateModal,
  setShowCreateModal,
}) => {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'fav' | RoomCategory>('all');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Create form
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (filter === 'fav' && !favorites.includes(r.id)) return false;
      if (filter !== 'all' && filter !== 'fav' && r.category !== filter) return false;
      return !q || r.title.toLowerCase().includes(q) || r.ownerName.toLowerCase().includes(q);
    });
  }, [favorites, filter, rooms, search]);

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

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{isAr ? 'الغرف الصوتية المباشرة' : 'Live Voice Rooms'}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isAr ? 'صوت مباشر حقيقي عبر WebRTC · من 8 إلى 12 مقعداً قابلاً للتوسيع' : 'Real WebRTC live audio · 8–12 expandable seats'}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#C58E22] px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 transition whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'إنشاء غرفة جديدة' : 'Create Room'}
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className={`h-4 w-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث باسم الغرفة أو المضيف...' : 'Search room or host...'}
            className={`w-full min-h-[44px] rounded-xl border border-white/10 bg-[#120E09] text-sm text-white placeholder:text-slate-500 focus:border-[#9A6B16] focus:outline-none ${
              isAr ? 'pr-10 pl-4' : 'pl-10 pr-4'
            }`}
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {[
            { id: 'all' as const, ar: 'الكل', en: 'All' },
            { id: 'fav' as const, ar: 'المفضلة', en: 'Favorites' },
            { id: 'golden' as const, ar: 'الذهبية', en: 'Golden' },
            { id: 'popular' as const, ar: 'الشعبية', en: 'Popular' },
            { id: 'games' as const, ar: 'الألعاب', en: 'Games' },
            { id: 'agency' as const, ar: 'الوكالات', en: 'Agencies' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                filter === t.id ? 'bg-[#9A6B16] text-white' : 'bg-[#120E09] text-slate-400 hover:text-white'
              }`}
            >
              {isAr ? t.ar : t.en}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#120E09] p-10 text-center">
          <Mic className="h-8 w-8 text-slate-500 mx-auto" />
          <p className="mt-3 text-sm text-slate-300">{isAr ? 'لا توجد غرف مطابقة لبحثك حالياً.' : 'No matching rooms found.'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((room) => {
            const bg =
              room.customImageUrl ||
              (room.theme === 'palace' ? BRAND_ASSETS.palaceBg : room.theme === 'desert' ? BRAND_ASSETS.desertBg : room.theme === 'royal' ? BRAND_ASSETS.heroLounge : '');
            const isFav = favorites.includes(room.id);
            return (
              <div
                key={room.id}
                onClick={() => onOpenRoom(room.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onOpenRoom(room.id)}
                className={`group relative overflow-hidden rounded-2xl border p-5 cursor-pointer transition min-h-[164px] flex flex-col justify-between bg-[#120E09] ${
                  room.isGolden ? 'border-[#D4AF37]/40 hover:border-[#D4AF37]' : 'border-white/10 hover:border-[#9A6B16]'
                }`}
              >
                {bg && (
                  <>
                    <img
                      src={bg}
                      alt={room.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover opacity-28 transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060504] via-[#060504]/82 to-[#060504]/50" />
                  </>
                )}

                <div className="relative flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span>{room.ownerName}</span>
                      <span>·</span>
                      <span>{room.seatCount} {isAr ? 'مقعداً' : 'seats'}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-white truncate">{room.title}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {room.isLocked && <Lock className="h-4 w-4 text-[#FDE68A]" />}
                    <button
                      onClick={(e) => toggleFav(e, room.id)}
                      aria-label={isAr ? 'إضافة للمفضلة' : 'Toggle favorite'}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-black/40 hover:bg-black/60 transition"
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}`} />
                    </button>
                  </div>
                </div>

                <p className="relative mt-2 text-xs text-slate-300 line-clamp-2">{room.description}</p>

                <div className="relative mt-4 flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-200 font-mono tabular-nums">
                    <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
                    {room.memberCount} {isAr ? 'مستمع' : 'members'} · {room.occupiedSeats}/{room.seatCount} {isAr ? 'مايك' : 'mics'}
                  </span>
                  <span className="font-semibold text-[#FDE68A]">{isAr ? 'انضمام' : 'Join'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-white/12 bg-[#120E09] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">{isAr ? 'إنشاء غرفة صوتية جديدة' : 'Create a New Voice Room'}</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'اسم الغرفة' : 'Room Title'}</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: سهرة طفران المسائية' : 'e.g. Evening Royal Lounge'}
                  className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#060504] px-3.5 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'وصف الغرفة' : 'Description'}</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={isAr ? 'اكتب موضوع الغرفة أو الترحيب...' : 'Topic or welcome note...'}
                  className="w-full rounded-xl border border-white/12 bg-[#060504] p-3 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'التصنيف' : 'Category'}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RoomCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#060504] px-3 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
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
                  <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'عدد المقاعد الصوتية' : 'Voice Seats'}</label>
                  <select
                    value={seatCount}
                    onChange={(e) => setSeatCount(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#060504] px-3 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
                  >
                    <option value={8}>8 {isAr ? 'مقاعد' : 'Seats'}</option>
                    <option value={10}>10 {isAr ? 'مقاعد' : 'Seats'}</option>
                    <option value={12}>12 {isAr ? 'مقعداً' : 'Seats'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'خلفية الغرفة' : 'Room Theme'}</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'royal' as const, ar: 'ملكية', en: 'Royal' },
                    { id: 'palace' as const, ar: 'القصر', en: 'Palace' },
                    { id: 'desert' as const, ar: 'المجلس', en: 'Desert' },
                    { id: 'obsidian' as const, ar: 'أوبسيديان', en: 'Obsidian' },
                  ].map((th) => (
                    <button
                      type="button"
                      key={th.id}
                      onClick={() => setTheme(th.id)}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                        theme === th.id ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#FDE68A]' : 'border-white/10 bg-[#060504] text-slate-400'
                      }`}
                    >
                      {isAr ? th.ar : th.en}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'صورة مخصصة للغرفة (اختياري)' : 'Custom Room Image (optional)'}</label>
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 rounded-2xl overflow-hidden border border-white/15 bg-[#060504] shrink-0 flex items-center justify-center">
                    {customImageUrl ? (
                      <img src={customImageUrl} alt="preview" className="h-full w-full object-cover" />
                    ) : (
                      <img src={BRAND_ASSETS.logo} alt="default" className="h-full w-full object-cover opacity-60" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="min-h-[40px] w-full rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#9A6B16]/10 hover:bg-[#9A6B16]/20 px-3 inline-flex items-center justify-center gap-2 text-xs font-semibold text-[#FDE68A] cursor-pointer">
                      <ImagePlus className="h-4 w-4 text-[#FDE68A]" />
                      <span>{isAr ? 'رفع صورة من جهازك' : 'Upload room image'}</span>
                      <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                    </label>
                    {customImageUrl && (
                      <button
                        type="button"
                        onClick={() => setCustomImageUrl('')}
                        className="text-[11px] text-rose-300 hover:underline"
                      >
                        {isAr ? 'إزالة الصورة المخصصة' : 'Remove custom image'}
                      </button>
                    )}
                    {imgError && <p className="text-[11px] text-rose-400">{imgError}</p>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="h-4 w-4 accent-[#9A6B16]"
                  />
                  {isAr ? 'غرفة خاصة' : 'Private Room'}
                </label>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{isAr ? 'كلمة مرور الغرفة (اختياري)' : 'Password Lock (optional)'}</label>
                <input
                  type="password"
                  maxLength={32}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'اتركه فارغاً لغرفة مفتوحة' : 'Leave blank for open access'}
                  className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#060504] px-3.5 text-sm text-white focus:border-[#9A6B16] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-[44px] rounded-xl border border-white/12 px-5 text-sm font-medium text-slate-300 hover:bg-white/5"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#C58E22] px-6 text-sm font-bold text-white hover:brightness-110"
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
