import React, { useState } from 'react';
import {
  Building2,
  Compass,
  ImagePlus,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND_ASSETS } from '../data/catalog';
import { compressRoomImage } from '../lib/imageUtils';
import { sfx } from '../lib/sound';
import type { RoomSummary } from '../hooks/useVoiceRoom';
import type { DiscoverCard, Language, UserProfile } from '../types';

interface DiscoverViewProps {
  lang: Language;
  profile: UserProfile | null;
  items: DiscoverCard[];
  rooms: RoomSummary[];
  onOpenRoom: (roomId: string) => void;
  onSaveItem: (payload: {
    kind: 'agency' | 'activity';
    title: string;
    description: string;
    imageUrl: string;
    roomId: string;
    badge?: string;
  }) => Promise<{ ok?: boolean; error?: string }>;
  onDeleteItem: (id: string) => Promise<{ ok?: boolean; error?: string }>;
  onToast: (msg: string) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  lang,
  profile,
  items,
  rooms,
  onOpenRoom,
  onSaveItem,
  onDeleteItem,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [section, setSection] = useState<'all' | 'agency' | 'activity'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [kind, setKind] = useState<'agency' | 'activity'>('agency');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roomId, setRoomId] = useState('');
  const [badge, setBadge] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const agencies = items.filter((i) => i.kind === 'agency');
  const activities = items.filter((i) => i.kind === 'activity');

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressRoomImage(file, 960, 0.8);
      setImageUrl(dataUrl);
    } catch {
      onToast(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Could not load image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await onSaveItem({
      kind,
      title: title.trim(),
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      roomId: roomId.trim() || rooms[0]?.id || '',
      badge: badge.trim(),
    });
    setSaving(false);
    if (res.error) {
      onToast(res.error);
      return;
    }
    sfx.win();
    onToast(isAr ? 'تمت إضافة البطاقة إلى يكتشف بنجاح!' : 'Added to Discover!');
    setTitle('');
    setDescription('');
    setRoomId('');
    setBadge('');
    setImageUrl('');
    setShowAdd(false);
  };

  const handleCardClick = (item: DiscoverCard) => {
    sfx.tap();
    if (item.roomId) {
      onOpenRoom(item.roomId);
      return;
    }
    if (rooms.length > 0) {
      onOpenRoom(rooms[0].id);
      return;
    }
    onToast(isAr ? 'لا توجد غرفة مرتبطة بهذه البطاقة حالياً.' : 'No room linked yet.');
  };

  return (
    <div className="space-y-6 pb-8" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Golden Lion Palace Hero Banner (Matches IMG-20261225-WA4214_a22a7f39.jpg) */}
      <div className="relative overflow-hidden rounded-[26px] border-2 border-[#E8C56E] bg-gradient-to-l from-[#3E091A] via-[#6E142C] to-[#9E5A14] p-4 sm:p-5 shadow-[0_14px_34px_rgba(74,11,28,0.28)]">
        <div className="pointer-events-none absolute -top-10 -start-10 h-36 w-36 rounded-full bg-[#FFE28A]/25 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -end-10 h-32 w-32 rounded-full bg-[#14B8A6]/30 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-14 w-14 rounded-2xl border-2 border-[#FFE28A]/80 bg-gradient-to-br from-[#14B8A6] to-[#0F766E] flex items-center justify-center shadow-[0_0_22px_rgba(45,212,191,0.55)] shrink-0">
              <Compass className="h-8 w-8 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-black text-[#FFF7E2] flex items-center gap-2">
                <span>{isAr ? 'يكتشف' : 'Discover'}</span>
                <span className="rounded-full border border-[#FFE28A]/70 bg-black/30 px-2 py-0.5 text-[10px] font-black text-[#FFE28A]">
                  👑 {isAr ? 'شات طفران' : 'Tafran Chat'}
                </span>
              </h1>
              <p className="text-[11px] font-bold text-[#FBE9C2] mt-0.5">
                {isAr
                  ? 'اضغط على أي صورة وكالة أو نشاط للدخول إلى الغرفة تلقائياً'
                  : 'Tap any agency or activity image to enter its room instantly'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profile?.isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full royal-crimson-btn px-4 text-xs font-black hover:brightness-110"
              >
                <Plus className="h-4 w-4 text-[#FFE28A]" />
                {isAr ? 'إضافة وكالة / نشاط' : 'Add Card'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Royal Gold / Ivory Pill Filters */}
      <div className="flex items-center gap-2">
        {[
          { id: 'all' as const, ar: 'الكل', en: 'All' },
          { id: 'agency' as const, ar: `الوكالات (${agencies.length})`, en: `Agencies (${agencies.length})` },
          { id: 'activity' as const, ar: `الأنشطة (${activities.length})`, en: `Activities (${activities.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              sfx.tap();
              setSection(t.id);
            }}
            className={`min-h-[38px] rounded-full px-5 text-xs font-black transition ${
              section === t.id
                ? 'royal-gold-btn'
                : 'bg-white text-[#5C2332] border border-[#D4AF37]/50 hover:bg-[#FFF6E5]'
            }`}
          >
            {isAr ? t.ar : t.en}
          </button>
        ))}
      </div>

      {/* Agencies Section */}
      {(section === 'all' || section === 'agency') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-[#1E1115] flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#0F766E]" />
              {isAr ? 'الوكالات والغرف المميزة' : 'Featured Agencies'}
            </h2>
          </div>

          {agencies.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#9BD2CB] bg-[#F5FBFA] p-8 text-center space-y-2">
              <Building2 className="h-8 w-8 text-[#0F766E]/60 mx-auto" />
              <p className="text-xs font-bold text-[#456D69]">
                {isAr
                  ? 'لا توجد وكالات مضافة بعد. يمكن للإدارة إضافة صورة باسم كل وكالة مرتبطة بغرفتها مباشرة.'
                  : 'No agencies added yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {agencies.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleCardClick(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleCardClick(item)}
                  className="group relative rounded-2xl border border-[#CFE7E3] bg-white overflow-hidden cursor-pointer hover:border-[#0F766E] transition shadow-sm hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#EFFAF8]">
                    <img
                      src={item.imageUrl || BRAND_ASSETS.heroLounge}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    {item.badge && (
                      <span className="absolute top-2 start-2 rounded-full bg-[#0F766E] px-2 py-0.5 text-[9px] font-black text-white">
                        {item.badge}
                      </span>
                    )}
                    {profile?.isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteItem(item.id).then((r) => {
                            if (r.error) onToast(r.error);
                            else onToast(isAr ? 'تم حذف البطاقة.' : 'Deleted.');
                          });
                        }}
                        className="absolute top-2 end-2 h-7 w-7 rounded-full bg-black/70 text-rose-200 hover:bg-rose-600 hover:text-white flex items-center justify-center"
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <div className="absolute bottom-2 inset-x-2.5">
                      <p className="text-xs sm:text-sm font-black text-white truncate drop-shadow">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-[#A7F3D0] font-bold inline-flex items-center gap-1">
                        <Radio className="h-3 w-3" />
                        {isAr ? 'اضغط لدخول الغرفة' : 'Tap to enter room'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Activities Section */}
      {(section === 'all' || section === 'activity') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-[#1E1115] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#6E142C]" />
              {isAr ? 'الأنشطة والفعاليات المصورة' : 'Activities & Events'}
            </h2>
          </div>

          {activities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#DFB2C6] bg-[#FCF4F7] p-8 text-center space-y-2">
              <Sparkles className="h-8 w-8 text-[#6E142C]/55 mx-auto" />
              <p className="text-xs font-bold text-[#6E4753]">
                {isAr
                  ? 'لا توجد أنشطة منشورة حالياً. أضف صورة ووصفاً مرتبطاً بالغرفة ليصل الجميع إليها بنقرة واحدة.'
                  : 'No activities yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activities.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleCardClick(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleCardClick(item)}
                  className="group relative rounded-3xl border border-[#EADFE2] bg-white overflow-hidden cursor-pointer hover:border-[#0F766E] transition shadow-sm hover:shadow-md"
                >
                  <div className="relative h-44 sm:h-52 w-full bg-[#FBF8F9]">
                    <img
                      src={item.imageUrl || BRAND_ASSETS.heroLounge}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                    {item.badge && (
                      <span className="absolute top-3 start-3 rounded-full bg-[#6E142C] px-2.5 py-0.5 text-[10px] font-black text-white">
                        {item.badge}
                      </span>
                    )}
                    {profile?.isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteItem(item.id).then((r) => {
                            if (r.error) onToast(r.error);
                            else onToast(isAr ? 'تم حذف النشاط.' : 'Deleted.');
                          });
                        }}
                        className="absolute top-3 end-3 h-8 w-8 rounded-full bg-black/70 text-rose-200 hover:bg-rose-600 hover:text-white flex items-center justify-center"
                        aria-label="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="text-sm sm:text-base font-black text-[#1E1115]">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs text-[#5E464E] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    )}
                    <p className="pt-1 text-[11px] font-black text-[#0F766E] inline-flex items-center gap-1">
                      <Radio className="h-3.5 w-3.5" />
                      {isAr ? 'اضغط للانتقال إلى الغرفة تلقائياً' : 'Tap to jump into room'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Owner Quick Add Modal */}
      {showAdd && profile?.isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A0610]/65 backdrop-blur-sm p-4"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#CFE7E3] bg-white p-5 space-y-3.5 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#0F766E]">
                {isAr ? 'إضافة إلى قسم يكتشف' : 'Add to Discover'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-8 w-8 rounded-full bg-[#EFFAF8] flex items-center justify-center text-[#0F766E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setKind('agency')}
                className={`min-h-[40px] rounded-xl border text-xs font-black ${
                  kind === 'agency'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#DECED3] bg-[#FBF8F9] text-[#5E464E]'
                }`}
              >
                🏢 {isAr ? 'وكالة / غرفة' : 'Agency'}
              </button>
              <button
                type="button"
                onClick={() => setKind('activity')}
                className={`min-h-[40px] rounded-xl border text-xs font-black ${
                  kind === 'activity'
                    ? 'border-[#6E142C] bg-[#6E142C] text-white'
                    : 'border-[#DECED3] bg-[#FBF8F9] text-[#5E464E]'
                }`}
              >
                🎉 {isAr ? 'نشاط / فعالية' : 'Activity'}
              </button>
            </div>

            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === 'agency' ? 'اسم الوكالة (مثال: وكالة الملوك)' : 'عنوان النشاط أو الفعالية'}
              className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115]"
            />

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? 'الكلام أو الوصف الذي يظهر على البطاقة...' : 'Card description...'}
              className="w-full rounded-xl border border-[#DECED3] bg-[#FBF8F9] p-3 text-xs text-[#1E1115]"
            />

            <div>
              <label className="block text-[11px] font-bold text-[#5E464E] mb-1">
                {isAr ? 'الغرفة المرتبطة (ينتقل إليها تلقائياً عند الضغط)' : 'Target Room'}
              </label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115]"
              >
                <option value="">{isAr ? '-- اختر غرفة --' : '-- Choose room --'}</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.ownerName})
                  </option>
                ))}
              </select>
            </div>

            <input
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder={isAr ? 'شارة اختيارية (مثال: رسمي / مباشر / VIP)' : 'Badge (optional)'}
              className="w-full min-h-[40px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-xs text-[#1E1115]"
            />

            <div className="space-y-2">
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="preview"
                  className="h-28 w-full rounded-xl object-cover border border-[#DECED3]"
                />
              )}
              <label className="min-h-[40px] w-full rounded-xl border border-dashed border-[#0F766E]/60 bg-[#EFFAF8] inline-flex items-center justify-center gap-2 text-xs font-bold text-[#0F766E] cursor-pointer">
                <ImagePlus className="h-4 w-4" />
                {isAr ? 'رفع صورة من جهازك' : 'Upload Image'}
                <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
              </label>
              <input
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={imageUrl.startsWith('data:') ? 'تم اختيار صورة جاهزة للرفع' : 'أو الصق رابط الصورة https://...'}
                className="w-full min-h-[38px] rounded-xl border border-[#DECED3] bg-[#FBF8F9] px-3 text-[11px] text-[#1E1115]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-[#0F766E] text-xs font-black text-white disabled:opacity-50 hover:bg-[#0B5A54]"
            >
              {saving ? (isAr ? 'جاري النشر...' : 'Saving...') : isAr ? 'حفظ ونشر في يكتشف' : 'Publish to Discover'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
